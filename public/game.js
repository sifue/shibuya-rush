import {createFriendChat} from './friend-chat.js';
import * as T from './vendor/three.js';
import {buildStreet} from './scenery.js';
import {pedestrians} from './people.js';
import {createTraffic} from './traffic-model.js';
import {createTrafficModels} from './street-render.js';
import {LiteRenderer} from './lite.js';
import {arrivalRadius,createSouvenirs,createWorldGuide,prizePlacements,createPrizeModels,prizeMotion,drawDestination,drawGiftPins} from './prizes.js';

const actionStyle=document.createElement('link');actionStyle.rel='stylesheet';actionStyle.href='/action.css';document.head.append(actionStyle);
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const notify=(name,detail)=>window.dispatchEvent(new CustomEvent(name,{detail}));
let world=document.getElementById('world');
const mapCanvas=document.getElementById('map'), city=window.CITY;
const limit=150, immunity=1.05, walkSpeed=2.85;
let renderer,lite=false;
try{renderer=new T.WebGLRenderer({canvas:world,antialias:false,powerPreference:'high-performance',alpha:false});}
catch(e){
  const replacement=world.cloneNode(false);world.replaceWith(replacement);world=replacement;
  try{renderer=new LiteRenderer(world,city);lite=true;}
  catch{notify('gameerror',{message:'3D描画を開始できません。ブラウザの描画設定をご確認ください。'});}
}
if(renderer && city)initialize();
else if(!city)notify('gameerror',{message:'街のデータを読み込めませんでした。ページを再読み込みしてください。'});

function initialize(){
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(69,1,.10,465);
  const streets=window.STREETS,traffic=createTraffic(streets);
  const goalMarker=lite?null:buildStreet(scene,city,streets),actors=pedestrians(scene,city,streets,traffic);
  const drawVehicles=lite?null:createTrafficModels(scene,traffic);
  renderer.setTraffic?.(traffic);renderer.setVehicles?.(traffic.cars);
  const limits=city.nodes.reduce((b,[x,z])=>[Math.min(x,b[0]),Math.max(x,b[1]),Math.min(z,b[2]),Math.max(z,b[3])],[Infinity,-Infinity,Infinity,-Infinity]);
  const [sx,sz]=city.nodes[city.start],[gx,gz]=city.nodes[city.goal];
  const prizes=createSouvenirs(city);
  const placements=prizePlacements(prizes.items,streets);
  const drawPrizes=lite?[]:createPrizeModels(scene,placements);
  renderer.setPrizes?.(placements);
  const drawGuide=createWorldGuide(world,city,streets);
  const focus=streets.openingCrossings[0].b;
  const initialYaw=Math.atan2(focus[0]-sx,focus[1]-sz);
  const keys=new Set(), joy={x:0,y:0},p={x:sx,z:sz,yaw:initialYaw,pitch:0};
  const mode={active:false,paused:false,ended:false,map:false,mute:false};
  const state={};
  const motion=window.matchMedia?.("(prefers-reduced-motion: reduce)");
  let audio, message='',messageUntil=0,frame=0,prev=performance.now(),lastW=0,lastH=0,accum=0,damageOverlay=0;
  function sound(f,len=.10,type='sine',vol=.035,glide=1,delay=0){
    if(mode.mute||!audio)return;
    const t=audio.currentTime+delay,osc=audio.createOscillator(),amp=audio.createGain();osc.type=type;osc.frequency.setValueAtTime(f,t);osc.frequency.exponentialRampToValueAtTime(Math.max(15,f*glide),t+len);
    amp.gain.setValueAtTime(.0001,t);amp.gain.exponentialRampToValueAtTime(vol,t+.01);amp.gain.exponentialRampToValueAtTime(.0001,t+len);
    osc.connect(amp);amp.connect(audio.destination);osc.start(t);osc.stop(t+len+.025);
  }
  function combo(){state.combo=state.comboTTL>0?Math.min(5,state.combo+1):1;state.comboTTL=3.6;return state.combo;}
  function tell(s,t=2){message=s;messageUntil=state.time+t;}
  function takeHit(hp,x,z,strength,label){
    state.hp=Math.max(0,state.hp-hp);
    state.inv=immunity;state.boost=0;state.comboTTL=0;
    const dx=p.x-x,dz=p.z-z,len=Math.hypot(dx,dz);
    state.knockX=strength*(len>.025?dx/len:-Math.sin(p.yaw));
    state.knockZ=strength*(len>.025?dz/len:-Math.cos(p.yaw));
    state.stagger=hp>=20?.26:.18;state.hitTime=.70;state.impact=.36;damageOverlay=.48;
    tell(label+'  −'+hp+' HP',1.65);
    sound(hp>=20?83:108,.17,'triangle',.09,.42);
    navigator.vibrate?.(hp>=20?65:30);
    if(!state.hp){mode.falling=true;state.fall=.48;clearKeys();}
    emitHUD();
  }
  function clearKeys(){keys.clear();joy.x=joy.y=0;look=null;stickId=null;const stick=document.querySelector('#stick');if(stick)stick.style.transform='translate(0,0)';}
  const statue=streets.landmarks.hachiko;
  const nearRoad=(x,z)=>streets.walkable(x,z)&&Math.hypot(x-statue[0],z-statue[1])>1;
  const say=(speaker,text)=>notify('speech',{speaker,text});
  const friendChat=createFriendChat(city,streets,prizes.items,say);
  function start(){
    mode.active=true;mode.paused=false;mode.ended=false;mode.falling=false;mode.map=false;mapCanvas.classList.remove('expanded');
    Object.assign(state,{hp:100,time:0,score:0,souvenirScore:0,boost:0,cooldown:0,inv:1.7,moved:0,combo:0,comboTTL:0,walkPhase:0,runBounce:0,impact:0,foot:0,next:11,hazard:0,beat:0,safeX:sx,safeZ:sz,atCrossing:false,stagger:0,knockX:0,knockZ:0,hitTime:0,boundaryHint:0});
    Object.assign(p,{x:sx,z:sz,yaw:initialYaw,pitch:.12});clearKeys();damageOverlay=0;camera.fov=69;
    actors.reset();traffic.reset();prizes.reset();
    try{audio??=new (window.AudioContext||window.webkitAudioContext)();audio.resume().catch(()=>{});}catch{}
    tell('歩道を進み、横断歩道で通りを渡ろう',4);friendChat.reset();emitHUD();prev=performance.now();frame=0;
  }
  function pause(){mode.paused=true;clearKeys();if(document.pointerLockElement===world)document.exitPointerLock?.();}
  function resume(){if(mode.ended)return;mode.paused=false;prev=performance.now();}
  function dash(){
    if(!mode.active||mode.ended||mode.paused||state.cooldown>0||state.stagger>0||mode.falling)return;
    state.boost=.58;state.cooldown=4.2;state.bx=Math.sin(p.yaw);state.bz=Math.cos(p.yaw);
    tell('ダッシュ！',.65);navigator.vibrate?.(22);sound(155,.27,'sawtooth',.036,3.1);sound(380,.17,'triangle',.024,1.8,.06);emitHUD();
  }
  function toggleMap(){mode.map=!mode.map;mapCanvas.classList.toggle('expanded',mode.map);drawMap();}
  function emitHUD(){notify('hud',{remaining:Math.max(0,limit-state.time),hp:state.hp,score:state.score,cooldown:Math.max(0,state.cooldown),distance:Math.ceil(Math.hypot(gx-p.x,gz-p.z)),message:state.time<=messageUntil?message:'',dashing:state.boost>0,dashReady:state.cooldown<=0&&state.stagger<=0,hit:state.hitTime>0,moving:state.runBounce>.17});}
  function finish(win,reason){
    mode.ended=true;mode.active=false;clearKeys();if(document.pointerLockElement===world)document.exitPointerLock?.();
    const bonus={hp:state.hp,health:state.hp*5,time:Math.round((limit-state.time)*14),full:state.hp===100?600:0,souvenirs:state.souvenirScore};
    if(win)state.score+=bonus.health+bonus.time+bonus.full;
    else{sound(180,.4,'triangle',.06,.36);}
    emitHUD();notify('finish',{win,time:Math.round(state.time*1000)/1000,score:state.score,reason,bonus,timedOut:!win&&state.time>=limit});
  }
  window.Game={start,pause,resume,dash,map:toggleMap,setSteadyCamera(value){mode.steadyCamera=value;},mute(value){mode.mute=typeof value==='boolean'?value:!mode.mute;return mode.mute;}};
  const aim=(dx,dy,rate)=>{p.yaw-=dx*rate;p.pitch=clamp(p.pitch-dy*rate,-.65,.65);};
  let look=null,lookX=0,lookY=0,stickId=null,ox=0,oy=0;
  world.style.touchAction='none';
  world.addEventListener('contextmenu',e=>{e.preventDefault();dash();});
  world.addEventListener('pointerdown',e=>{
    if(!mode.active||mode.paused)return;
    if(e.button===2){e.preventDefault();dash();return;}
    if(e.pointerType==='mouse' && document.pointerLockElement!==world){
      try {const r=world.requestPointerLock?.();if(r?.catch)r.catch(()=>{});} catch {}
    }
    look=e.pointerId;lookX=e.clientX;lookY=e.clientY;try{world.setPointerCapture(e.pointerId);}catch{}
  });
  window.addEventListener('pointermove',e=>{
    if(!mode.active||mode.paused)return;
    if(document.pointerLockElement===world && e.pointerType==='mouse'){aim(e.movementX,e.movementY,.0021);return;}
    if(e.pointerId===look){aim(e.clientX-lookX,e.clientY-lookY,e.pointerType==='mouse'?.003:.0054);lookX=e.clientX;lookY=e.clientY;}
  });
  function up(e){if(e.pointerId===look)look=null;if(e.pointerId===stickId){stickId=null;joy.x=joy.y=0;const stick=document.getElementById('stick');if(stick)stick.style.transform='translate(0,0)';}}
  window.addEventListener('pointerup',up);window.addEventListener('pointercancel',up);
  const joystick=document.getElementById('joystick');
  function stickAt(e){
    const dx=e.clientX-ox,dy=e.clientY-oy,r=Math.max(17,joystick.clientWidth*.32),k=Math.max(1,Math.hypot(dx,dy)/r);joy.x=dx/(r*k);joy.y=-dy/(r*k);
    document.getElementById('stick').style.transform='translate('+dx/k+'px,'+dy/k+'px)';
  }
  joystick?.addEventListener('pointerdown',e=>{if(stickId!==null)return;e.preventDefault();joystick.setPointerCapture(e.pointerId);stickId=e.pointerId;const rect=joystick.getBoundingClientRect();ox=rect.left+rect.width/2;oy=rect.top+rect.height/2;stickAt(e);});
  joystick?.addEventListener('pointermove',e=>{if(e.pointerId===stickId)stickAt(e);});
  window.addEventListener('keydown',e=>{if(!mode.active||mode.paused||e.target?.matches?.('input,textarea'))return;
    if(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','ShiftLeft','ShiftRight','KeyM'].includes(e.code)){e.preventDefault();keys.add(e.code);if(!e.repeat){if(e.code==='KeyM')toggleMap();if(e.code==='Space'||e.code.startsWith('Shift'))dash();}}
  });window.addEventListener('keyup',e=>keys.delete(e.code));
  window.addEventListener('blur',clearKeys);
  document.addEventListener('visibilitychange',()=>{if(document.hidden && mode.active && !mode.paused){pause();notify('pausegame',{});}});
  const labels={
    tissue:['ティッシュ配り','よかったらどうぞ！','差し出す手をかわそう'],
    bump:['急ぐ男性','おっと、通るよ！','肩をかわして横へ'],
    vape:['通行人','あ、ごめんなさい、煙が……','煙から離れよう'],
    catch:['呼び込み','ねえ、ちょっとだけ！','回り込まれる前に横へ']
  };
  function encounter(){
    const types=['tissue','bump','vape','catch'],type=types[state.hazard%4];
    const fx=Math.sin(p.yaw),fz=Math.cos(p.yaw);
    for(const d of [17,15,13,11]){
      for(const side of [1,-1,0]){
        const x=p.x+fx*d+fz*side,z=p.z+fz*d-fx*side;
        if(!nearRoad(x,z)||streets.surfaceAt(x,z)==='crossing')continue;
        let clear=true;
        for(let i=2;i<d;i+=1.5){
          const t=i/d;
          if(!nearRoad(p.x+(x-p.x)*t,p.z+(z-p.z)*t)){clear=false;break;}
        }
        if(!clear)continue;
        const actor=actors.spawn(type,x,z,p.yaw,0);
        actor.target=[p.x+fx*2,p.z+fz*2];state.hazard++;
        friendChat.encounter(type,x,z,state.time,()=>!actor.away && !actor.announced && actors.specials.includes(actor));
        tell('前方に赤い通行人。進路を選ぼう',2);
        return true;
      }
    }
    return false;
  }
  function update(dt,elapsed){
    const cooldown=state.cooldown;
    state.time=Math.min(limit,state.time+elapsed);state.cooldown=Math.max(0,cooldown-dt);
    if(cooldown>0&&state.cooldown===0){sound(630,.10,'triangle',.035,1.55);sound(920,.11,'sine',.025,1.09,.065);}
    state.inv=Math.max(0,state.inv-dt);state.comboTTL-=dt;
    state.stagger=Math.max(0,state.stagger-dt);state.hitTime=Math.max(0,state.hitTime-dt);
    damageOverlay=Math.max(0,damageOverlay-dt);state.impact=Math.max(0,state.impact-dt);
    if(state.time>=limit)return finish(false,'上映時間に間に合わなかった……');
    const remain=limit-state.time;
    if(remain<26 && Math.floor(remain)!==state.beat){state.beat=Math.floor(remain);sound(remain<10?920:450,.07,'square',.014);}
    let forward=joy.y+Number(keys.has('KeyW')||keys.has('ArrowUp'))-Number(keys.has('KeyS')||keys.has('ArrowDown'));
    let side=joy.x+Number(keys.has('KeyD'))-Number(keys.has('KeyA'));
    p.yaw+=(Number(keys.has('ArrowLeft'))-Number(keys.has('ArrowRight')))*dt*1.95;
    const mag=Math.max(1,Math.hypot(side,forward));forward/=mag;side/=mag;
    const fx=Math.sin(p.yaw),fz=Math.cos(p.yaw);let boost=state.boost>0;
    const ahead=forward>.2&&actors.crowd.some(a=>{
      if(a.away||!a.walking)return false;
      const x=a.x-p.x,z=a.z-p.z,along=x*fx+z*fz,cross=-x*fz+z*fx;
      return along>.15&&along<1.15&&Math.abs(cross)<.35&&Math.sin(a.yaw)*fx+Math.cos(a.yaw)*fz>.55;
    });
    const recovery=state.stagger>0?.17:ahead?.56:1;
    const dx=(boost?state.bx*10.4:(fx*forward-fz*side)*walkSpeed*recovery+state.knockX)*dt;
    const dz=(boost?state.bz*10.4:(fz*forward+fx*side)*walkSpeed*recovery+state.knockZ)*dt;
    const drag=Math.exp(-dt*10);
    state.knockX*=drag;state.knockZ*=drag;
    const oldX=p.x,oldZ=p.z;
    const targetSurface=streets.surfaceAt(p.x+dx,p.z+dz);
    if((dx||dz)&&!nearRoad(p.x+dx,p.z+dz)){
      if(boost){
        state.boost=0;state.impact=.32;boost=false;
        tell(targetSurface==='road'?'車道には入れない。横断歩道へ！':'ダッシュ失敗！ 通路の端にぶつかった',1.8);
        sound(132,.20,'triangle',.095,.39);
        navigator.vibrate?.(45);
      }else{
        if(nearRoad(p.x+dx,p.z))p.x+=dx;
        if(nearRoad(p.x,p.z+dz))p.z+=dz;
        if(targetSurface==='road'&&state.time>=state.boundaryHint&&!state.hitTime){
          tell('車道には入れない。横断歩道へ！',1.4);
          state.boundaryHint=state.time+2.2;
        }
      }
    }else{p.x+=dx;p.z+=dz;}
    let surface=streets.surfaceAt(p.x,p.z);
    const car=traffic.hitCar(p.x,p.z);
    if(car){
      if(car.velocity>.35){
        const canDamage=state.inv<=0;
        if(canDamage){
          takeHit(22,car.x,car.z,7.8,'車に接触！');
          say('運転手','危ないよ！');
        }
        // Return to the last sidewalk so the next vehicle cannot trap the player.
        p.x=state.safeX;p.z=state.safeZ;state.boost=0;boost=false;
        if(mode.falling)return;
      }else{p.x=oldX;p.z=oldZ;}
      surface=streets.surfaceAt(p.x,p.z);
    }else if(surface==='sidewalk'||surface==='plaza'||surface==='pedestrian'){state.safeX=p.x;state.safeZ=p.z;}
    if(surface==='crossing'&&!state.atCrossing&&!state.hitTime){
      tell(traffic.walk?'青信号。横断できるよ':'赤信号！　車に注意',1.7);
    }
    state.atCrossing=surface==='crossing';
    const moved=Math.hypot(p.x-oldX,p.z-oldZ);state.moved+=moved;state.walkPhase+=moved*3.25;state.runBounce+=(Math.min(1,moved/(walkSpeed*Math.max(dt,.001)))-state.runBounce)*Math.min(1,dt*11);state.foot+=moved;
    if(state.foot>.96){state.foot%=.96;sound(99,.079,'triangle',.034,.47);}
    if(state.time>state.next && state.moved>22 && Math.hypot(p.x-sx,p.z-sz)>17){state.next=state.time+(encounter()?10+Math.random()*3:1.2);}
    for(const a of [...actors.crowd,...actors.specials]){
      if(a.away>0)continue;
      const dist=Math.hypot(p.x-a.x,p.z-a.z);
      if(a.special && !a.announced && dist<7 && a.life>.55){
        a.announced=true;const [speaker,quote,instruction]=labels[a.type];
        say(speaker,quote);tell(instruction,2.35);sound(550,.14,'triangle',.045,1.4);
      }
      const radius=a.special?(a.type==='vape'?.83:.72):.32+.30*a.scale*a.shape;
      if(dist>radius+.65)a.contacted=false;
      if(dist<radius){
        if(boost){a.away=1.1;a.scored=true;a.close=false;const mult=combo();const pts=(a.special?150:65)*mult;state.score+=pts;tell('突破！  +'+pts+(mult>1?'　×'+mult:''),1.15);sound(420,.12,'triangle',.05,1.8);}
        else if(state.inv<=0&&!a.contacted&&(!ahead||a.special||Math.abs(side)>.28)){
          a.contacted=true;a.scored=true;
          takeHit(a.special?16:9,a.x,a.z,a.special?9.2:7.4,a.type==='vape'?'煙で足が止まった…':'ぶつかった！');
          if(mode.falling)return;
        }
      }else if(!a.scored && !boost){
        if(dist<radius+.61 && moved>.005)a.close=true;
        if(dist>radius+1.13 && a.close && moved>.005){a.close=false;a.scored=true;const mult=combo();state.score+=35*mult;tell('ひらり回避  +'+35*mult,1.15);sound(650,.12,'sine',.03,1.5);}
      }
    }
    state.boost=Math.max(0,state.boost-dt);
    const prize=prizes.collect(p.x,p.z);
    if(prize){
      friendChat.pickup(prize,state.time);
      state.score+=prize.points;state.souvenirScore+=prize.points;notify('pickup',{name:prize.name,points:prize.points});
      sound(680,.12,'triangle',.045,1.3);sound(990,.21,'sine',.04,1.2,.1);emitHUD();
    }
    friendChat.tick({now:state.time,remaining:remain,x:p.x,z:p.z,hp:state.hp});
    if(Math.hypot(p.x-gx,p.z-gz)<arrivalRadius)return finish(true,'待ち合わせに間に合った！');
  }
  const mapCtx=mapCanvas.getContext('2d');
  // 地形は一度だけラスタライズし、毎回の地図更新は混雑と現在位置に絞る。
  const mapBase=document.createElement('canvas'),mapOrigin=[-280,-345],mapRes=2;
  mapBase.width=950;mapBase.height=940;
  {
    const ctx=mapBase.getContext('2d');
    ctx.setTransform(mapRes,0,0,mapRes,-mapOrigin[0]*mapRes,-mapOrigin[1]*mapRes);
    function ring(poly){poly.forEach(([x,z],i)=>i?ctx.lineTo(x,z):ctx.moveTo(x,z));ctx.closePath();}
    for(const kind of ['road','plaza','sidewalk','alley','seihoRoad','seihoWalk']){
      ctx.fillStyle={road:'#91816c',sidewalk:'#686d59',plaza:'#827861',alley:'#b68577',seihoRoad:'#91816c',seihoWalk:'#686d59'}[kind];
      for(const area of streets.surfaces){if((area.renderKind||area.kind)!==kind)continue;ctx.beginPath();ring(area.poly);for(const hole of area.holes||[])ring(hole);ctx.fill('evenodd');}
    }
    ctx.fillStyle='#504944';ctx.strokeStyle='#6b5c4f';ctx.lineWidth=.43;
    for(const b of city.buildings){if(b.poly.some(([x,z])=>Math.abs(x+66.5)<.2&&Math.abs(z+131.6)<.2))continue;ctx.beginPath();ring(b.poly);ctx.fill();ctx.stroke();}
  }
  const crossStatus=document.getElementById('cross-status');
  function drawMap(){
    const approaching=streets.playableCrossings.some(({a,b})=>Math.min(Math.hypot(p.x-a[0],p.z-a[1]),Math.hypot(p.x-b[0],p.z-b[1]))<13);
    crossStatus.hidden=!state.atCrossing&&!approaching;
    if(!crossStatus.hidden){
      crossStatus.dataset.walk=String(traffic.walk);
      crossStatus.textContent=traffic.walk?'青　横断できる':'赤　車に注意';
    }
    const rect=mapCanvas.getBoundingClientRect(),w=Math.max(100,Math.round(rect.width||160)),h=Math.max(90,Math.round(rect.height||145));
    const dpr=Math.min(2,devicePixelRatio||1);
    if(mapCanvas.width!==Math.round(w*dpr)||mapCanvas.height!==Math.round(h*dpr)){mapCanvas.width=Math.round(w*dpr);mapCanvas.height=Math.round(h*dpr);}
    const c=mapCtx;c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,w,h);
    const cx=mode.map?(limits[0]+limits[1])/2:p.x,cz=mode.map?(limits[2]+limits[3])/2:p.z;
    const scale=mode.map?Math.min((w-30)/(limits[1]-limits[0]+15),(h-30)/(limits[3]-limits[2]+15)):Math.min(w,h)/98;
    const X=x=>w/2+(x-cx)*scale,Y=z=>h/2+(z-cz)*scale;
    c.fillStyle='#3c3534';c.fillRect(0,0,w,h);
    c.drawImage(mapBase,X(mapOrigin[0]),Y(mapOrigin[1]),mapBase.width*scale/mapRes,mapBase.height*scale/mapRes);
    c.lineCap='round';
    for(const cross of streets.crossings){
      c.strokeStyle='#c0c4bb';c.lineWidth=Math.max(1.1,cross.width*scale*.55);c.setLineDash([Math.max(1,scale*.65),Math.max(1,scale*.6)]);
      c.beginPath();c.moveTo(X(cross.a[0]),Y(cross.a[1]));c.lineTo(X(cross.b[0]),Y(cross.b[1]));c.stroke();
    }
    c.setLineDash([]);
    for(const e of actors.traffic){
      const [a,b]=[city.nodes[e.a],city.nodes[e.b]],pop=e.density/e.len;
      c.beginPath();c.moveTo(X(a[0]),Y(a[1]));c.lineTo(X(b[0]),Y(b[1]));c.strokeStyle=pop>.36?'#f28b70':pop>.25?'#dbbd78':'#7bb7a3';c.lineWidth=Math.max(2.4,e.w*scale*.55);c.stroke();
    }
    if(mode.map){
      const labels=[['ハチ公像',streets.landmarks.hachiko],['センター街',city.nodes[city.centerRoute[5]]],['西歩連絡橋下',city.nodes[city.underpassRoute[3]]],['QFLOOR',streets.landmarks.qfloor],['公園通り',city.nodes[city.goal]]];
      c.font='bold '+(w>230?12:10)+'px sans-serif';c.textAlign='center';c.lineWidth=3;c.strokeStyle='#19262a';c.fillStyle='#efe7d5';
      for(const [name,[x,z]] of labels){
        const xx=clamp(X(x),26,w-26),yy=clamp(Y(z)-9,15,h-7);c.strokeText(name,xx,yy);c.fillText(name,xx,yy);
      }
    }
    for(const {a,b,width} of streets.playableCrossings){
      c.strokeStyle=traffic.walk?'#b1ddbd':'#f2c083';c.lineWidth=Math.max(2,width*scale*.52);c.lineCap='round';
      c.beginPath();c.moveTo(X(a[0]),Y(a[1]));c.lineTo(X(b[0]),Y(b[1]));c.stroke();
    }
    drawGiftPins(c,prizes.items,X,Y,w,h,mode.map);
    const px=X(p.x),pz=Y(p.z);c.save();c.translate(px,pz);c.rotate(-p.yaw);c.fillStyle='rgba(147,242,223,.19)';c.beginPath();c.moveTo(0,1);c.arc(0,0,19,Math.PI*.30,Math.PI*.70);c.closePath();c.fill();
    c.fillStyle='#bce6d3';c.strokeStyle='#284748';c.lineWidth=1.6;c.beginPath();c.moveTo(0,7.5);c.lineTo(5,-5);c.lineTo(0,-3);c.lineTo(-5,-5);c.closePath();c.fill();c.stroke();c.restore();
    c.fillStyle='rgba(59,43,41,.91)';c.beginPath();c.roundRect(4,4,16,17,8);c.fill();c.fillStyle='#d7ece4';c.font='bold 10px sans-serif';c.textAlign='center';c.fillText('N',12,16);
    drawDestination(c,px,pz,X(gx),Y(gz),w,h,Math.ceil(Math.hypot(gx-p.x,gz-p.z)));
  }
  function tick(now){
    requestAnimationFrame(tick);
    if(document.hidden || world.closest('[hidden]')){prev=now;return;}
    const elapsed=Math.max(0,(now-prev)/1000),dt=Math.min(elapsed,.24);prev=now;
    if(mode.paused)return;
    const rect=world.getBoundingClientRect(),w=Math.max(1,Math.round(rect.width||innerWidth)),h=Math.max(1,Math.round(rect.height||innerHeight));
    if(w!==lastW||h!==lastH){lastW=w;lastH=h;renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.4));renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
    if(mode.active){
      const steps=Math.max(1,Math.ceil(dt/.065)),step=dt/steps;
      for(let i=0;i<steps&&mode.active;i++){
        traffic.update(step);actors.update(step,p.x,p.z);
        if(mode.falling){
          state.fall=Math.max(0,state.fall-step);
          if(state.fall===0)finish(false,'人波に押されて転んでしまった……');
        }else update(step,elapsed/steps);
      }
    }else if(!mode.ended){traffic.update(dt*.65);actors.update(dt*.65,p.x,p.z);}
    const steadyCamera=mode.steadyCamera || motion?.matches;
    const boost=state.boost>0,bob=mode.active&&!steadyCamera?(state.runBounce||0)*(boost?.73:1):0;
    const gait=state.walkPhase||0, walk=Math.sin(gait*2)*.052*bob, sway=Math.cos(gait)*.031*bob;
    const recoil=steadyCamera?0:(state.impact||0)/.32;
    camera.fov+=( (boost&&!steadyCamera?86:69)-camera.fov)*Math.min(1,dt*13);camera.updateProjectionMatrix();
    const fall=mode.falling&&!steadyCamera?1-(state.fall||0)/.48:0;
    camera.position.set(p.x+Math.cos(p.yaw)*sway,streets.heightAt(p.x,p.z)+1.15+walk-fall*.74,p.z-Math.sin(p.yaw)*sway);
    camera.rotation.order='YXZ';camera.rotation.set(p.pitch-fall*.4+Math.sin(gait*2)*.011*bob+recoil*.045,Math.PI+p.yaw,Math.cos(gait)*.016*bob+fall*.29+(!steadyCamera&&damageOverlay>.18?Math.sin(now*.03)*damageOverlay*.04:0),'YXZ');
    const visibleActors=[...actors.crowd,...actors.specials];
    if(lite)renderer.setActors(visibleActors);
    else{
      drawPrizes.forEach((draw,i)=>draw(prizeMotion(traffic.elapsed,i)));
      drawVehicles(camera);actors.draw(visibleActors,p.x,p.z,p.yaw);
      goalMarker.children[1].position.y=4.25+Math.sin(now*.002)*.13;
    }
    const arena=world.parentElement;
    arena.classList.toggle('boosting',boost && mode.active);
    arena.classList.toggle('impact',state.impact>0 && mode.active);
    arena.classList.toggle('running',bob>.25);
    arena.classList.toggle('hurt',damageOverlay>.24 && mode.active);
    if(!mode.paused)renderer.render(scene,camera);
    drawGuide(camera,p,now,mode.active&&!mode.ended);accum+=dt;
    if(accum>.09){drawMap();if(mode.active && !mode.paused)emitHUD();accum=0;}
  }
  requestAnimationFrame(tick);
}
