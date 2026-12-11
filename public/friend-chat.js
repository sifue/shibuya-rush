// Keep the phone conversation paced independently of collision and control hints.
export function createFriendChat(city, streets, gifts, say) {
  const node = index => city.nodes[index];
  const zones = [
    {name:'ハチ公前', at:streets.landmarks.hachiko, radius:21, lines:[
      'ハチ公がいる広場がスタートだよ。交差点の向こう、丸いガラスのビルがQFLOOR！',
      'ハチ公の前、待ち合わせの人でいっぱいだよ。']},
    {name:'スクランブル交差点', at:streets.openingCrossings[0].b, radius:24, lines:[
      'QFLOORの左にセンター街の入口。広い通りを行くなら、地図の黄色い矢印を見てね。',
      '大きいビジョン、足元からだと見上げる角度がすごい。']},
    {name:'センター街', at:node(city.centerRoute[5]), radius:31, lines:[
      'センター街は道の真ん中も歩けるよ。人の切れ目を見ながら行こ。',
      '通りの真ん中まで使えるの、助かる！']},
    {name:'旧西歩の連絡橋', at:node(city.underpassRoute[3]), radius:29, lines:[
      '旧西歩の橋の下は井の頭通り。左右の歩道を使って、公園通りに抜けられるよ。',
      '橋、見えた。歩道から公園通りに抜けてみる！']},
    {name:'公園通り', at:node(city.goal), radius:37, lines:[
      '公園通りは駅前からゆるい上り坂。ピンクの小さな塔が見えたらHULAX！',
      'あの塔かな。あとちょっと！']},
  ];
  const reminders = [
    [120, '上映まであと2分！ 先にチケット出しておくね。', 'いま向かってる！'],
    [90, 'あと1分半。地図の黄色い矢印の先で待ってるよ。'],
    [60, 'あと1分。入口で合流したらすぐ入れるよ。', 'うん、地図見ながら行くね。'],
    [30, '上映まであと30秒！ 入口の歩道で待ってる！'],
    [15, 'あと15秒！ 光ってるGOALの印まで来て！'],
  ];
  const banter = [
    ['ポップコーン、塩とキャラメルどっちにする？','今日はキャラメルの気分。'],
    ['予告の曲、帰りに探そう。','いいね。忘れる前にメモしとこ。'],
    ['帰りにプリクラ寄らない？','いいけど、今の髪のままはやだよ。'],
  ];
  const warnings = {
    bump:'肩で人を押しのけながら歩いてる人がいるみたい。少し外側に避けてね。',
    catch:'前に回り込む呼び込みがいるみたい。横のすき間から抜けてね。',
    tissue:'ティッシュを渡そうと手が伸びてくるよ。すき間から通ろう。',
    vape:'煙が流れてくるよ。少し離れたところを通ってね。',
  };
  const distance = (at,x,z) => Math.hypot(at[0]-x,at[1]-z);
  let queue, seen, nextLine, nextBanter, chatter, reminder;
  function post(key, now, priority, lines, expiry=12, valid) {
    if (seen.has(key)) return;
    seen.add(key);
    queue.push({priority, until:now+expiry, lines, valid});
  }
  function reset() {
    queue=[];seen=new Set();nextLine=3.1;nextBanter=24;
    chatter=Math.floor(Math.random()*banter.length);reminder=0;
    say('友達','HULAXの入口で待ってるね。チケット、ふたり分あるよ！');
    post('hello',0,2,[['わたし','ハチ公前に着いたよ。今そっちに行くね！']]);
  }
  function tick({now,remaining,x,z,hp}) {
    while (reminder<reminders.length && remaining<=reminders[reminder][0]) {
      const [seconds, text, reply]=reminders[reminder++];
      post('time-'+seconds,now,4,[['友達',text],...(reply?[['わたし',reply]]:[])],8);
    }
    if(now<nextLine)return;
    for (const zone of zones) {
      if (remaining>20 && distance(zone.at,x,z)<zone.radius) {
        post(zone.name,now,2,[['友達',zone.lines[0]],['わたし',zone.lines[1]]],12);
      }
    }
    for(const gift of gifts) {
      if(remaining>25 && !gift.taken && distance(gift.position,x,z)<18) {
        post('near-'+gift.name,now,2,[['友達','近くに「'+gift.name+'」があるよ。光る看板の下を通ると+'+gift.points+'点！']],12,()=>!gift.taken);
      }
    }
    if (hp<=40) post('low-hp',now,3,[['友達','大丈夫？ すき間を待ってからでいいよ。'],['わたし','うん、無理せず行く。']]);
    if(now>=nextBanter && remaining>40) {
      const [message,reply]=banter[chatter++%banter.length];
      post('chat-'+chatter,now,1,[['友達',message],['わたし',reply]]);
      nextBanter=now+28;
    }
    queue=queue.filter(item=>item.until>=now && (!item.valid || item.valid()));
    queue.sort((a,b)=>b.priority-a.priority);
    if(queue.length) {
      const item=queue[0];
      say(...item.lines.shift());
      if(!item.lines.length)queue.shift();
      nextLine=now+3.6;
    }
  }
  return {
    reset,tick,
    encounter(type,x,z,now,stillAhead) {
      const area=zones.find(zone=>distance(zone.at,x,z)<zone.radius)?.name;
      post('warning-'+type+'-'+area,now,3,[['友達',(area?area+'の近く、':'その先、')+warnings[type]]],6,stillAhead);
    },
    pickup(gift,now) {
      post('got-'+gift.name,now,3,[['わたし','「'+gift.name+'」ゲット！'],['友達','＋'+gift.points+'点！ 映画の記念にしよ。']],20);
    },
  };
}
