const $=id=>document.getElementById(id);
const modal=$('dialog'), panel=$('body');
const gameVersion=document.querySelector('meta[name="rush-game-version"]')?.content;
function stored(key,value){
  try{if(value===undefined)return localStorage.getItem(key)||'';localStorage.setItem(key,value);}catch{}
  return '';
}
let mode='home',page='',muted=stored('rush-muted')==='1',loadPromise,run,ticket,rankOrder='score',runId;
let runnerToken=stored('rush-runner-token'),runnerName=stored('rush-runner-name');
let steadyCamera=stored('rush-steady-camera')==='1';
const prompts=[
['CHASE / 雑踏チェイス','Instrumental original arcade chase theme, 174 BPM in D minor, playful gothic carnival meets Tokyo electro-punk. Launch straight into a detuned calliope hook, snarling brass stabs, rubbery distorted bass, pizzicato strings and punchy breakbeats. Every 8 bars add a ticking clock, offbeat snare fill or a one-beat drop for a dash. In the last 16 bars accelerate the perceived pulse with double-time hats and rising chromatic runs. Keep the midrange clear for footsteps and alerts. Two-minute seamless loop, no vocals.'],
['CLEAR / 上映に間に合った！','Original instrumental arcade victory cue, 150 BPM, 25 seconds with a clean ending. Open with a relieved breath of silence, then a punchy four-note ascending brass fanfare. Turn a tense minor motif into bright D major with sparkling FM bells, handclaps, syncopated city-pop bass, warm strings and a big drum fill. Convey two friends meeting outside a Tokyo cinema just in time. End with a short held major-sixth chord and a tiny ticket-machine ding. No vocals.']];
const clock=s=>Math.floor(Math.max(0,s)/60).toString().padStart(2,'0')+':'+Math.floor(Math.max(0,s)%60).toString().padStart(2,'0');
const show=(name,kicker,html)=>{page=name;modal.classList.toggle('victory',name==='result'&&Boolean(run?.win));modal.classList.toggle('failure-result',name==='result'&&!run?.win);if(name!=='result')$('confetti').replaceChildren();$('kicker').textContent=kicker;panel.innerHTML=html;if(!modal.open)modal.showModal()};
function home(){audioStop();page='';mode='home';modal.close();$('confetti').replaceChildren();$('arena').hidden=true;$('lobby').hidden=false;if(document.pointerLockElement)document.exitPointerLock()}
function guide(){show('guide','遊びかた','<h2>人波を読んで、映画館へ。</h2><p><b>① 地図を見る</b><br>映画館の印を目指します。赤い混雑路を抜けるか、青緑の空いた通りへ回るかを選びましょう。QFLOOR左手のセンター街や、西歩の連絡橋下も通れます。黄色い矢印が映画館の方向、ひし形の印が寄り道ボーナスです。光るチャームの看板の真下を通ると獲得できます。地図をタップすると拡大できます。</p><p><b>② 体をすべらせてかわす</b><br>PCはWASDで移動、マウスで視点操作。スマホは左のスティックで移動し、右側をスワイプして振り向きます。</p><p><b>③ ここぞという瞬間にダッシュ</b><br>PCはスペースまたは右クリック、スマホはDASHボタンで一気に突破。赤い輪郭は危険な相手。左下にセリフ、中央に回避のヒントが出ます。接触は体力を削りますが、ダッシュ中に障害物を吹き飛ばすと加点。再使用まで少し待ちます。</p><button class="action" id="back">タイトルへ戻る</button>');$('back').onclick=home}
function credits(){show('credits','CITY DATA / SOUND','<h2>都市データ・サウンド</h2><p>国土交通省 Project PLATEAUの渋谷区建築物データを加工。道路は © OpenStreetMap contributors。混雑と通行人はゲーム内の演出です。</p><a href="/geo-sources.html" target="_blank">加工方法と出典</a> ／ <a href="/design.html" target="_blank">ステージの設計</a><h3>Suno用 BGMプロンプト</h3>'+prompts.map(([n,p])=>'<p>'+n+'</p><textarea readonly aria-label="'+n+'">'+p+'</textarea>').join('')+'<h3>作成した曲で遊ぶ</h3><p>ゲーム中は「Gothic Carnival Chase」、クリア時は「Victory Chime」が流れます。この端末の音声を選ぶと、今回のタブで曲を変更できます。</p><label>ゲーム中 <input type="file" id="chaseTrack" accept="audio/*"></label><br><label>クリア時 <input type="file" id="clearTrack" accept="audio/*"></label>');for(const id of ['chaseTrack','clearTrack'])$(id).onchange=e=>{const file=e.target.files[0];if(!file)return;if(tracks[id].startsWith('blob:'))URL.revokeObjectURL(tracks[id]);tracks[id]=URL.createObjectURL(file)}}
const tracks={chaseTrack:'/audio/gothic-carnival-chase.m4a',clearTrack:'/audio/victory-chime.m4a'};
const music=new Audio();
music.preload='none';
music.setAttribute('playsinline','');
let activeTrack=null, musicRequest=0, needsGesture=false;

function audioStop(){
  ++musicRequest;
  activeTrack=null;
  needsGesture=false;
  music.pause();
  if(music.readyState)music.currentTime=0;
}
function continueMusic(){
  if(!activeTrack||document.hidden)return;
  const request=++musicRequest;
  needsGesture=false;
  music.play().catch(error=>{
    if(request===musicRequest&&error.name==='NotAllowedError')needsGesture=true;
  });
}
function musicPlay(id){
  audioStop();
  activeTrack=id;
  music.src=tracks[id];
  music.loop=id==='chaseTrack';
  music.volume=.48;
  music.muted=muted;
  continueMusic();
}
function pauseMusic(){++musicRequest;needsGesture=false;music.pause();}
function recoverMusic(){
  if(needsGesture&&(mode==='playing'||mode==='finished'))continueMusic();
}
document.addEventListener('pointerup',recoverMusic,true);
document.addEventListener('keydown',recoverMusic,true);
document.addEventListener('visibilitychange',()=>{
  if(mode==='finished'&&activeTrack&&!music.ended){
    if(document.hidden)pauseMusic();else continueMusic();
  }
});
async function api(path,body){
  const headers=new Headers();
  if(runnerToken)headers.set('X-Rush-Runner',runnerToken);
  if(body)headers.set('Content-Type','application/json');
  const response=await fetch('/api/'+path,{credentials:'same-origin',headers,method:body?'POST':'GET',body:body?JSON.stringify(body):undefined});
  const data=await response.json().catch(()=>null);
  if(!response.ok||!data)throw Object.assign(Error(data?.error||'通信に失敗しました。'),{status:response.status});
  if(typeof data.runnerToken==='string'){
    runnerToken=data.runnerToken;stored('rush-runner-token',runnerToken);
  }
  return data;
}
function esc(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
const versionLabel=version=>version==='legacy'?'版番号の記録前':'Ver. '+version;
async function ranking(sort='score',version=mode==='finished'?run?.version:undefined){
  rankOrder=sort;
  show('ranking','スコアボード',`
    <h2>ランキング</h2>
    <div class="rank-filters">
      <label for="rank-version">ゲームのバージョン</label>
      <select id="rank-version" disabled><option>読み込み中…</option></select>
      <div><button type="button" id="scores" aria-pressed="${sort==='score'}">スコア順</button>
      <button type="button" id="times" aria-pressed="${sort==='time'}">タイム順</button></div>
    </div>
    <div id="rankdata" aria-live="polite">読み込み中…</div>
    <button id="rankback" class="sub">戻る</button>`);
  const target=$('rankdata'),select=$('rank-version');
  const args=new URLSearchParams({sort});if(version)args.set('version',version);
  $('scores').onclick=()=>ranking('score',select.disabled?version:select.value);
  $('times').onclick=()=>ranking('time',select.disabled?version:select.value);
  $('rankback').onclick=()=>mode==='finished'?result():home();
  select.onchange=()=>ranking(sort,select.value);
  try{
    const data=await api('ranks?'+args);
    if(!target.isConnected)return;
    select.replaceChildren(...data.versions.map(value=>new Option(versionLabel(value)+(value===data.currentVersion?'（現行）':''),value)));
    select.value=data.version;select.disabled=false;
    const own=data.mine?`<p class="my-rank"><b>${data.mine.rank}位</b>　${esc(data.mine.name)}<br>${data.mine.score} pt ／ ${Number(data.mine.time).toFixed(1)}秒</p>`:'<p>このバージョンのあなたの記録はまだありません。</p>';
    const rows=data.rows.map(r=>`<tr class="${r.mine?'own-record':''}"><td>${r.rank}</td><td>${esc(r.name)}</td><td>${Number(r.time).toFixed(1)}</td><td>${r.score}</td></tr>`).join('');
    target.innerHTML=own+(rows?`<table><thead><tr><th>順位</th><th>プレイヤー</th><th>秒</th><th>pt</th></tr></thead><tbody>${rows}</tbody></table>`:'<p>このバージョンにはまだ登録がありません。</p>');
  }catch{
    target.textContent='ランキングを取得できませんでした。再度お試しください。';
  }
}
function script(src){return new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=no;document.head.append(s)})}
function engine(){return loadPromise??=(async()=>{await script('/geo.js');await script('/streets.js');await script('/landmarks.js');await import('/game.js');if(!window.Game)throw Error()})().catch(e=>{loadPromise=null;throw e})}
async function start(){if(mode==='loading')return;mode='loading';$('pickup-toast').hidden=true;musicPlay('chaseTrack');modal.close();$('start').disabled=true;$('start').setAttribute('aria-busy','true');try{await engine();runId=crypto.randomUUID?.();ticket=beginTicket(runId);$('log').replaceChildren();$('arena').hidden=false;$('lobby').hidden=true;mode='playing';$('notice').textContent='';window.Game.mute(muted);window.Game.setSteadyCamera(steadyCamera);window.Game.start();if(document.hidden)pause()}catch(e){home();show('error','START ERROR','<h2>ゲームを開始できませんでした</h2><p>通信状態を確認し、ページを再読み込みしてください。</p>');console.error(e)}finally{$('start').disabled=false;$('start').removeAttribute('aria-busy')}}
async function beginTicket(id){
  for(let attempt=0;attempt<3;attempt++){
    try{return {session:await api('run',{id,version:gameVersion})};}
    catch(error){
      if(attempt===2||error.status===409)return {error};
      await new Promise(resolve=>setTimeout(resolve,550+attempt*850));
    }
  }
}
function pause(){if(mode!=='playing')return;mode='paused';Game.pause();pauseMusic();if(document.pointerLockElement)document.exitPointerLock();pauseMenu()}
function pauseMenu(){show('pause','一時停止','<h2>ちょっとひと休み</h2><p>タイマーを止めています。</p><button class="action" id="resume">ゲームに戻る</button><button class="sub" id="pause-options">オプション</button><button class="sub" id="quit">ロビーへ戻る</button>');$('resume').onclick=resume;$('pause-options').onclick=options;$('quit').onclick=home}
function options(){
  show('options','オプション','<h2>オプション</h2><label class="option-toggle"><input id="steady-camera" type="checkbox"> 揺れなし</label><p>走るときの視点の上下動、ダッシュ時のズーム、衝突や転倒時の画面揺れを抑えます。</p><button class="sub" id="options-back">戻る</button>');
  const input=$('steady-camera');input.checked=steadyCamera;
  input.onchange=()=>{steadyCamera=input.checked;stored('rush-steady-camera',steadyCamera?'1':'0');window.Game?.setSteadyCamera(steadyCamera);applyMotionOption()};
  $('options-back').onclick=()=>mode==='paused'?pauseMenu():home();
}
function applyMotionOption(){ $('arena').classList.toggle('steady-camera',steadyCamera); }
applyMotionOption();
function resume(){if(mode!=='paused')return;modal.close();mode='playing';Game.resume();continueMusic()}
function result(){
  const r=run,fmt=value=>Number(value||0).toLocaleString('ja-JP');
  const ending=r.win?`
    <figure class="ending-cut reunion-cut"><img src="/victory-reunion.webp" alt="昼の渋谷HULAXシネマの入口で、ふたりがハイタッチする">
      <figcaption>友達「来た！ 一緒に入ろう！」</figcaption>
    </figure>
    <div class="score-breakdown"><span>残りHP ${r.bonus.hp} × 5 <b>+${fmt(r.bonus.health)} pt</b></span>
      <span>時間ボーナス <b>+${fmt(r.bonus.time)} pt</b></span><span>寄り道特典 <b>+${fmt(r.bonus.souvenirs)} pt</b></span>
      <span class="${r.bonus.full?'perfect-bonus':''}">ノーダメージ特典 <b>+${fmt(r.bonus.full)} pt</b></span>
    </div>`:`
      <figure class="ending-cut timeout-cut"><img src="/timeout-friend.webp" alt="映画館の入口で腕時計を見てむっとする友達">
      <figcaption>${r.timedOut?'友達「もう上映、始まっちゃったよ！」':'友達「もう、心配したじゃん！」'}</figcaption></figure>`;
  show('result',r.win?'MISSION CLEAR':'GAME OVER',`
    <h2>${r.win?'<span class="victoryTitle">MISSION CLEAR!</span><span class="victoryCaption">上映に間に合った！</span>':esc(r.reason||'上映に間に合わなかった…')}</h2>
    ${ending}
    <div class="metrics"><div><small>タイム</small><b>${Number(r.time).toFixed(1)}秒</b></div><div><small>スコア</small><b>${fmt(r.score)} pt</b></div></div>
    ${r.win?`
      <form id="name-form">
        <p id="record-version"></p>
        <label for="runner-name">ランキングの表示名</label>
        <input id="runner-name" autocomplete="nickname" placeholder="名無し" maxlength="16">
        <div class="record-actions"><button type="submit" id="register-score">記録を登録</button><button type="button" id="save-name">名前を保存</button></div>
        <small id="saved" role="status">空欄で登録すると名無しになります。</small>
      </form>
      <section id="share-score" aria-label="成績をシェア"><b>成績をシェア</b>
        <div><a id="share-x" target="_blank" rel="noopener noreferrer">X</a><a id="share-line" target="_blank" rel="noopener noreferrer">LINE</a><a id="share-bluesky" target="_blank" rel="noopener noreferrer">Bluesky</a><button id="share-copy" type="button">コピー</button><button id="share-native" type="button" hidden>共有…</button></div>
        <small id="share-status" role="status"></small><textarea id="share-text" aria-label="共有用テキスト" readonly hidden></textarea>
      </section>`:''}
    <div class="result-actions"><button class="action" id="again">もう一度プレイ</button><button class="sub" id="ranks">ランキングを見る</button><button class="sub" id="return">ロビーへ戻る</button></div>`);
  $('again').onclick=start;$('ranks').onclick=()=>ranking();$('return').onclick=home;
  if(r.win){wireShare(r);wireRegistration(r);}
}
function wireRegistration(record){
  const form=$('name-form'),input=$('runner-name'),status=$('saved'),submit=$('register-score'),saveName=$('save-name');
  input.value=runnerName;submit.disabled=Boolean(record.registration);submit.textContent=record.registration?'登録済み':'記録を登録';
  const badge=$('record-version');
  const setVersion=version=>{
    record.version=version;
    badge.textContent=versionLabel(version);
  };
  if(record.version||gameVersion)setVersion(record.version||gameVersion);
  record.ticket.then(({session})=>{if(session?.version)setVersion(session.version);});
  if(record.registration)status.textContent=record.registration;
  function remember(){
    runnerName=input.value.normalize('NFKC').trim();
    stored('rush-runner-name',runnerName);
    input.value=runnerName;
    return runnerName;
  }
  saveName.onclick=async()=>{
    const name=remember();
    if(!record.registration){status.textContent='表示名を保存しました。「記録を登録」でランキングに送信できます。';return;}
    saveName.disabled=true;
    try{
      const data=await api('name',{name,version:record.version});
      record.registration='表示名を更新しました　'+(data.mine?.name||'名無し');
      status.textContent=record.registration;
    }catch(error){status.textContent='表示名の更新に失敗しました。 '+error.message;}
    finally{saveName.disabled=false;}
  };
  form.onsubmit=async event=>{
    event.preventDefault();if(submit.disabled)return;
    const name=remember();
    submit.disabled=saveName.disabled=input.disabled=true;status.textContent='ランキングへ送信中…';
    try{
      let {session,error}=await record.ticket;
      if(!session){record.ticket=beginTicket(record.id);({session,error}=await record.ticket);}
      if(!session?.id)throw Error(error?.message||'開始時の通信を確認できませんでした。');
      const data=await api('score',{id:session.id,time:record.time,score:record.score,name});
      setVersion(data.version);
      record.registration='登録しました　'+(data.mine?.name||'名無し')+(data.mine?' ／ 自己ベスト '+data.mine.rank+'位':'');
      status.textContent=record.registration;submit.textContent='登録済み';
    }catch(error){
      status.textContent='登録できませんでした。 '+error.message;submit.disabled=false;submit.textContent='再送信';
    }finally{saveName.disabled=input.disabled=false;}
  };
}
function wireShare(result){
  const url='https://shibuya-rush-cinema-run.sifue.chatgpt.site/';
  const message='SHIBUYA RUSH! クリア！ '+result.score.toLocaleString('ja-JP')+'点 / '+Number(result.time).toFixed(1)+'秒 #シブヤラッシュ';
  const text=message+'\n'+url;
  $('share-x').href='https://twitter.com/intent/tweet?'+new URLSearchParams({text:message,url});
  $('share-line').href='https://line.me/R/share?text='+encodeURIComponent(text);
  $('share-bluesky').href='https://bsky.app/intent/compose?'+new URLSearchParams({text});
  const status=$('share-status'),shareText=$('share-text');
  shareText.value=text;
  $('share-copy').onclick=async()=>{
    try{await navigator.clipboard.writeText(text);status.textContent='成績とリンクをコピーしました。';}
    catch{shareText.hidden=false;shareText.focus();shareText.select();status.textContent='共有用の文章を選択しました。'}
  };
  if(navigator.share){
    const button=$('share-native');button.hidden=false;
    button.onclick=()=>navigator.share({title:'SHIBUYA RUSH!',text:message,url}).catch(error=>{if(error.name!=='AbortError')status.textContent='コピーから共有できます。'});
  }
}
window.addEventListener('hud',({detail:d})=>{if(mode!=='playing')return;paintRunner(d);$('timer').textContent=clock(Math.ceil(d.remaining));$('timer').classList.toggle('urgent',d.remaining<25);$('points').textContent=d.score;$('health').value=d.hp;$('distance').textContent='直線 '+Math.round(d.distance)+' m';paintDash(d);$('notice').textContent=d.message||''});
window.addEventListener('finish',({detail:d})=>{if(mode!=='playing')return;mode='finished';run=d;if(d.win)musicPlay('clearTrack');else audioStop();if(document.pointerLockElement)document.exitPointerLock();if(d.win){run.ticket=ticket;run.id=runId;}result();if(d.win)celebrate()});
const dashButton=$('dash');
let dashPressedByTouch=false;
dashButton.addEventListener('pointerdown',event=>{
  dashPressedByTouch=event.pointerType==='touch';
  if(dashPressedByTouch)window.Game?.dash();
});
dashButton.addEventListener('click',event=>{
  // A touch may generate a click after release. Keyboard activation has detail 0.
  if(dashPressedByTouch&&(event.pointerType==='touch'||event.detail>0))return;
  window.Game?.dash();
});
document.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>({ranking,guide,credits,options}[b.dataset.open])());$('start').onclick=start;$('pause').onclick=pause;$('navbox').onclick=()=>Game.map();$('close').onclick=()=>mode==='paused'?(page==='options'?pauseMenu():resume()):mode==='finished'&&page==='ranking'?result():home();modal.oncancel=e=>{e.preventDefault();$('close').click()};document.addEventListener('keydown',e=>{if(e.code==='Escape'&&mode==='playing')pause()});document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});function setSound(){music.muted=muted;const b=$('sound');b.querySelector('span').textContent=muted?'OFF':'ON';b.setAttribute('aria-pressed',String(!muted));window.Game?.mute(muted)}$('sound').onclick=()=>{muted=!muted;stored('rush-muted',muted?'1':'0');setSound()};setSound();

window.addEventListener('pausegame',pause);

function addLine(speaker,text){
  const log=$('log'), line=document.createElement('li'), name=document.createElement('b');
  name.textContent=speaker;
  line.dataset.voice=speaker==='友達'?'friend':speaker==='わたし'?'player':'street';
  line.append(name, document.createTextNode(text));
  log.append(line);
  while(log.children.length>3)log.firstElementChild.remove();
}
window.addEventListener('speech',e=>{if(mode==='playing')addLine(e.detail.speaker,e.detail.text)});

let pickupTimer;
window.addEventListener('pickup',({detail:{name,points}})=>{
  if(mode!=='playing')return;
  const toast=$('pickup-toast'), label=document.createElement('span'),number=document.createElement('strong');
  label.textContent=name+' ゲット！';
  number.textContent='+'+points+' PT';
  toast.replaceChildren(label,number);
  toast.hidden=false;
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
    toast.getAnimations().forEach(animation=>animation.cancel());
    toast.animate([{opacity:0,transform:'translate(-50%,22px) scale(.74)'},{opacity:1,transform:'translate(-50%,0) scale(1.05)',offset:.52},{opacity:1,transform:'translate(-50%,0) scale(1)'}],{duration:330,easing:'ease-out'});
  }
  clearTimeout(pickupTimer);
  pickupTimer=setTimeout(()=>toast.hidden=true,2300);
});

function celebrate(){
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const confetti=$('confetti'),colors=['#f64f85','#ffd663','#79f2d1','#b09cff','#fff4db'];
  confetti.replaceChildren();
  for(let i=0;i<54;i++){
    const bit=document.createElement('i');
    const angle=i*Math.PI/27,r=90+Math.random()*280;
    bit.style.setProperty('--x',Math.cos(angle)*r+'px');
    bit.style.setProperty('--y',Math.sin(angle)*r+'px');
    bit.style.setProperty('--spin',(Math.random()*900-450)+'deg');
    bit.style.setProperty('--color',colors[i%colors.length]);
    bit.style.animationDelay=Math.random()*.21+'s';
    confetti.append(bit);
  }
  setTimeout(()=>confetti.replaceChildren(),2400);
}

const hello=$('hero-hello');
let reactionTimer;
hello.addEventListener('click',()=>{
  hello.classList.remove('cheer');
  window.requestAnimationFrame(()=>{
    hello.classList.add('cheer');
    clearTimeout(reactionTimer);
    reactionTimer=setTimeout(()=>hello.classList.remove('cheer'),760);
  });
});

function paintDash(detail){
  const dash=$('dash'),mode=detail.dashing?'active':detail.dashReady?'ready':'charging';
  dash.dataset.mode=mode;
  dash.style.setProperty('--dash-progress',Math.round(Math.max(0,1-detail.cooldown/4.2)*100)+'%');
  $('dash-state').textContent=mode==='charging'&&detail.cooldown>0?detail.cooldown.toFixed(1)+'s':'DASH';
  $('dash-caption').textContent=mode==='active'?'加速中！':mode==='ready'?'使用可':'チャージ';
}
function paintRunner(detail){
  const portrait=$('runner-hud'), mood=$('runner-mood');
  const low=detail.hp<=30;
  const pose=detail.hit?'hurt':detail.dashing?'dash':low?'hurt':'run';
  const label=detail.hit?'ダメージ！':detail.dashing?(low?'ダッシュ ／ 体力低下':'ダッシュ！'):low?'体力低下':'';
  if(portrait.dataset.pose!==pose)portrait.dataset.pose=pose;
  portrait.classList.toggle('low',low);
  portrait.classList.toggle('hit',detail.hit);
  portrait.classList.toggle('moving',detail.moving);
  if(mood.textContent!==label)mood.textContent=label;
  mood.hidden=!label;
}
