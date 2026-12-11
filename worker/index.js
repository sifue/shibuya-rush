// ビルド時に public 配下のデータを ASSETS として追加する。
const MAX_SESSION = 6 * 60 * 60 * 1000;
const COOKIE = 'rush_runner';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

function json(value, status = 200, headers = {}) {
  return Response.json(value, {status, headers: {'Cache-Control':'private, no-store', ...headers}});
}
function runner(request) {
  const cookie = (request.headers.get('Cookie') ?? '').split(';').map(s => s.trim()).find(s => s.startsWith(COOKIE + '='));
  const value = cookie?.slice(COOKIE.length + 1);
  if(value&&UUID.test(value))return value;
  const fallback=request.headers.get('X-Rush-Runner');
  return fallback&&UUID.test(fallback)?fallback:null;
}
async function key(token) {
  if (!token) return '';
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join('');
}
function entry(row, player) {
  const name = row.display_name || '名無し ' + row.player.slice(2,6).toUpperCase();
  return {name, displayName:row.display_name||'', time:row.time_ms/1000, score:row.score, rank:row.position, mine:row.player===player};
}
async function board(db, player, sort, requestedVersion) {
  const {results:history}=await db.prepare(`SELECT game_version AS version FROM runs
    WHERE finished_at IS NOT NULL AND game_version <> ? GROUP BY game_version ORDER BY MAX(started_at) DESC`).bind(GAME_VERSION).all();
  const versions=[...new Set([GAME_VERSION,...history.map(row=>row.version),'legacy'])];
  const version=versions.includes(requestedVersion)?requestedVersion:GAME_VERSION;
  const order = sort === 'time' ? 'time_ms ASC, score DESC' : 'score DESC, time_ms ASC';
  const query = `WITH personal AS (
    SELECT player, time_ms, score, ROW_NUMBER() OVER (PARTITION BY player ORDER BY ${order}, finished_at, id) AS attempt
    FROM runs WHERE finished_at IS NOT NULL AND game_version = ?
  ), ranked AS (
    SELECT personal.player, time_ms, score, runner_names.display_name, RANK() OVER (ORDER BY ${order}) AS position FROM personal LEFT JOIN runner_names ON runner_names.player=personal.player WHERE attempt = 1
  ), top_ten AS (SELECT * FROM ranked ORDER BY position, player LIMIT 10)
  SELECT *, 0 AS personal_row FROM top_ten UNION ALL
  SELECT *, 1 AS personal_row FROM ranked WHERE player = ?
  ORDER BY personal_row, position, player`;
  const {results} = await db.prepare(query).bind(version,player).all();
  const own = results.find(row => row.personal_row === 1);
  return {version,versions,currentVersion:GAME_VERSION,rows: results.filter(row => !row.personal_row).map(row => entry(row, player)), mine: own ? entry(own, player) : null};
}
function displayName(input){
  if(typeof input!=='string'||input.length>160)return null;
  const name=input.normalize('NFKC').trim();
  return [...name].length<=16&&!/[\p{C}]/u.test(name)?name:null;
}
function invalidName(){return json({error:'表示名は表示できる文字で16文字以内にしてください。'},400);}
function nameStatement(db,player,name){
  return name?db.prepare('INSERT INTO runner_names(player,display_name) VALUES (?,?) ON CONFLICT(player) DO UPDATE SET display_name=excluded.display_name').bind(player,name):
    db.prepare('DELETE FROM runner_names WHERE player=?').bind(player);
}
async function api(request, env, url) {
  const token = runner(request);
  if (request.method === 'GET' && url.pathname === '/api/ranks') {
    return json(await board(env.DB, await key(token), url.searchParams.get('sort'),url.searchParams.get('version')));
  }
  if (request.method !== 'POST') return json({error:'この操作には対応していません。'},405);
  const origin = request.headers.get('Origin');
  if (origin && origin !== url.origin && origin !== 'https://shibuya-rush-cinema-run.sifue.chatgpt.site') return json({error:'送信元を確認できません。'},403);
  const now = Date.now();
  if (url.pathname === '/api/run') {
    const session = token || crypto.randomUUID();
    const input=await request.json().catch(()=>null);
    const id=UUID.test(input?.id)?input.id:crypto.randomUUID();
    const player=await key(session);
    let run=await env.DB.prepare('SELECT player,game_version FROM runs WHERE id=?').bind(id).first();
    if(!run){
      if(input?.version&&input.version!==GAME_VERSION)return json({error:'ゲームが更新されました。ページを再読み込みしてから新しくプレイしてください。'},409);
      const version=input?.version===GAME_VERSION?GAME_VERSION:'legacy';
      await env.DB.batch([
        env.DB.prepare('DELETE FROM runs WHERE finished_at IS NULL AND started_at < ?').bind(now - MAX_SESSION),
        env.DB.prepare('INSERT INTO runs (id,player,started_at,game_version) VALUES (?,?,?,?) ON CONFLICT(id) DO NOTHING').bind(id,player,now,version)
      ]);
      run=await env.DB.prepare('SELECT player,game_version FROM runs WHERE id=?').bind(id).first();
    }
    if(run?.player!==player)return json({error:'このプレイを受け付けられませんでした。'},409);
    const secure = url.protocol === 'https:' ? '; Secure' : '';
    return json({id,version:run.game_version,runnerToken:session},201,{'Set-Cookie': COOKIE + '=' + session + '; Path=/; SameSite=Lax; HttpOnly; Max-Age=31536000' + secure});
  }
  if(url.pathname==='/api/name'){
    if(!token)return json({error:'クリアしたブラウザで登録してください。'},403);
    let input;
    try{input=await request.json();}catch{return json({error:'名前を読み取れませんでした。'},400);}
    const name=displayName(input?.name);
    if(name===null)return invalidName();
    const player=await key(token);
    const completed=await env.DB.prepare('SELECT game_version FROM runs WHERE player=? AND finished_at IS NOT NULL ORDER BY finished_at DESC LIMIT 1').bind(player).first();
    if(!completed)return json({error:'クリアすると名前を登録できます。'},409);
    await nameStatement(env.DB,player,name).run();
    return json(await board(env.DB,player,'score',input?.version||completed.game_version));
  }
  if (url.pathname !== '/api/score') return json({error:'ページがありません。'},404);
  if (!token) return json({error:'同じブラウザでゲームを開始してください。'},403);
  let payload;
  try { payload = await request.json(); } catch { return json({error:'記録の形式が不正です。'},400); }
  const {id,score,time,name:inputName} = payload || {};
  const name=inputName===undefined?undefined:displayName(inputName);
  if(name===null)return invalidName();
  if (!UUID.test(id) || !Number.isSafeInteger(score) || score < 0 || score > 1000000 || !Number.isFinite(time) || time < 1 || time > 181) return json({error:'記録の値を確認してください。'},400);
  const timeMs = Math.round(time * 1000);
  const player = await key(token);
  const run = await env.DB.prepare('SELECT started_at,finished_at,time_ms,score,game_version FROM runs WHERE id=? AND player=?').bind(id,player).first();
  if (!run) return json({error:'このプレイの記録が見つかりません。'},404);
  const statements=[];
  if(run.finished_at&&(run.time_ms!==timeMs||run.score!==score))return json({error:'このプレイの成績は登録済みです。'},409);
  if (!run.finished_at) {
    const elapsed = now - run.started_at;
    if (elapsed > MAX_SESSION || timeMs > elapsed + 8000) return json({error:'プレイ時間を確認できません。'},422);
    statements.push(env.DB.prepare('UPDATE runs SET finished_at=?,time_ms=?,score=? WHERE id=? AND player=? AND finished_at IS NULL').bind(now,timeMs,score,id,player));
  }
  if(name!==undefined){
    const eligible='EXISTS (SELECT 1 FROM runs WHERE id=? AND player=? AND time_ms=? AND score=?)';
    statements.push(name?env.DB.prepare('INSERT INTO runner_names(player,display_name) SELECT ?,? WHERE '+eligible+' ON CONFLICT(player) DO UPDATE SET display_name=excluded.display_name').bind(player,name,id,player,timeMs,score):
      env.DB.prepare('DELETE FROM runner_names WHERE player=? AND '+eligible).bind(player,id,player,timeMs,score));
  }
  if(statements.length)await env.DB.batch(statements);
  const recorded = await env.DB.prepare('SELECT time_ms,score FROM runs WHERE id=? AND player=?').bind(id,player).first();
  if (recorded.time_ms !== timeMs || recorded.score !== score) return json({error:'このプレイの成績は登録済みです。'},409);
  return json(await board(env.DB,player,'score',run.game_version));
}
// Safari は再生開始時に先頭 2 バイトだけをリクエストする。
function audioResponse(request, data, headers) {
  const size=data.length/4*3-(data.endsWith('==')?2:data.endsWith('=')?1:0);
  headers['Accept-Ranges']='bytes';
  let first=0, last=size-1, status=200;
  const range=request.headers.get('Range');
  const validator=request.headers.get('If-Range');
  if(range&&(!validator||validator===headers.ETag)){
    const match=/^bytes=(\d*)-(\d*)$/.exec(range);
    const invalid=()=>new Response(null,{status:416,headers:{...headers,'Content-Range':'bytes */'+size}});
    if(!match||(!match[1]&&!match[2]))return invalid();
    if(match[1]){first=Number(match[1]);if(match[2])last=Math.min(last,Number(match[2]));}
    else{const suffix=Number(match[2]);if(suffix===0)return invalid();first=Math.max(0,size-suffix);}
    if(first>last)return invalid();
    status=206;
    headers['Content-Range']='bytes '+first+'-'+last+'/'+size;
  }
  headers['Content-Length']=String(last-first+1);
  if(request.method==='HEAD')return new Response(null,{status,headers});
  // 要求範囲に重なる Base64 ブロックだけをデコードする。
  const group=Math.floor(first/3);
  const binary=atob(data.slice(group*4,(Math.floor(last/3)+1)*4));
  const offset=first-group*3;
  const bytes=new Uint8Array(last-first+1);
  for(let i=0;i<bytes.length;i++)bytes[i]=binary.charCodeAt(offset+i);
  return new Response(bytes,{status,headers});
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) {
      try { return await api(request,env,url); }
      catch (error) { console.error('ranking', String(error)); return json({error:'ランキングに接続できませんでした。'},503); }
    }
    if (!['GET','HEAD'].includes(request.method)) return new Response(null,{status:405});
    const path = url.pathname === '/' ? '/index.html' : url.pathname;
    const asset = Object.hasOwn(ASSETS, path) ? ASSETS[path] : null;
    if (!asset) return new Response('Not found',{status:404});
    const [mime,etag,encoding,data] = asset;
    const headers = {'Content-Type':mime,'Cache-Control':'public, max-age=0, must-revalidate',ETag:etag,'X-Content-Type-Options':'nosniff'};
    if (request.headers.get('If-None-Match') === etag) return new Response(null,{status:304,headers});
    if (mime.startsWith('audio/') && encoding === 'base64') return audioResponse(request,data,headers);
    if (request.method === 'HEAD') return new Response(null,{headers});
    const body = encoding === 'utf8' ? data : Uint8Array.from(atob(data), c => c.charCodeAt(0));
    return new Response(body,{headers});
  }
};
