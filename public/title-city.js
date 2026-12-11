const lobby=document.getElementById('lobby');
const canvas=document.getElementById('title-crowd');
const c=canvas.getContext('2d');
const motion=matchMedia('(prefers-reduced-motion: reduce)');
const reactions=new Map(), timers=new WeakMap();
for(const spot of lobby.querySelectorAll('[data-reaction]')){
  spot.addEventListener('click',()=>{
    const kind=spot.dataset.reaction;
    reactions.set(kind,{from:elapsed,until:elapsed+(kind==='sign'?2350:1450)});
    spot.classList.remove('replaying');void spot.offsetWidth;spot.classList.add('replaying');
    clearTimeout(timers.get(spot));
    timers.set(spot,setTimeout(()=>{spot.classList.remove('replaying');reactions.delete(kind);if(motion.matches)draw(elapsed);},kind==='sign'?2350:1450));
    if(motion.matches)draw(elapsed);
  });
}
function reaction(kind){
  const trigger=reactions.get(kind);
  if(!trigger||elapsed>trigger.until)return 0;
  if(motion.matches)return 1;
  return Math.min(1,(elapsed-trigger.from)/180+0.12)*Math.min(1,(trigger.until-elapsed)/240);
}
const paint=['#d98761','#8ca66e','#72a2aa','#e0c08a','#bc756e','#957884','#a1a677','#e9b86f','#e3a78a'];
const skin=['#ffd3aa','#cd936e','#ab735a','#ebac88'];
const ink='#493031';
const wrap=(x,n)=>((x%n)+n)%n;
let seed=24061;
function random(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;}
const walkers=Array.from({length:80},(_,i)=>{
  const dir=i%2===0?1:-1, lane=i%8;
  return {dir,lane,phase:random(),speed:.6+random()*.65,side:random()-.5,size:.80+random()*.28,
    coat:paint[i%paint.length],skin:skin[i%skin.length],hair:i%3===0?'#6d4a40':ink,style:i%5,bag:paint[(i+3)%paint.length]};
});
const vehicles=[
  {color:'#ce7353',phase:.10,size:1.02,lane:0}, {color:'#7ca58f',phase:.41,size:.91,lane:0},
  {color:'#e7c78c',phase:.76,size:.85,lane:0}, {color:'#87999e',phase:.31,size:.92,lane:1},
  {color:'#c46d52',phase:.78,size:1.65,lane:1,truck:true}
];
function shape(points,color,line=1.4){
  c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();
  c.fillStyle=color;c.fill();if(line){c.lineWidth=line;c.strokeStyle=ink;c.stroke();}
}
function oval(x,y,rx,ry,color,line=0){
  c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fillStyle=color;c.fill();
  if(line){c.strokeStyle=ink;c.lineWidth=line;c.stroke();}
}
function person(item,x,y,s,t,wave){
  const stride=Math.sin(t*9+item.phase*21)*5,step=Math.abs(stride)*.18;
  c.save();c.translate(x,y);c.scale(item.dir*s,s);
  oval(1,0,10,2.6,'#50383560');
  c.translate(0,-step-wave*(2+Math.abs(stride)*.9));
  for(const sign of [-1,1]){
    const d=stride*sign;
    shape([[-4+sign*3,-14],[2+sign*3,-14],[d+2,-2],[d-3,-2]],sign<0?'#6d514b':'#4e4143');
    oval(d+.5,-1.2,3.6,1.7,item.style===1?'#fff3ca':ink);
  }
  shape([[-6,-30],[6,-31],[10,-15],[2,-11],[-9,-14]],item.coat,1.7);
  if(item.style<3)shape([[-9,-29],[-4,-28],[-4,-17],[-11,-15],[-13,-20]],item.bag);
  shape([[4,-27],[8,-28],[9+stride*.33,-18],[5+stride*.33,-16]],item.coat);
  oval(7+stride*.33,-16,2.2,2.7,item.skin,1);
  if(wave>.2){
    const up=Math.min(1,wave*2);
    shape([[3,-28],[8,-30],[12,-24-up*13],[9,-22-up*13]],item.coat);
    oval(11,-24-up*13,2.2,3,item.skin,1);
  }
  oval(-.2,-34,7,7.7,item.skin,1.6);
  shape([[-7,-34],[-8,-39],[-4,-43],[4,-43],[7,-39],[5,-36],[0,-38],[-2,-33]],item.hair);
  if(item.style===0)shape([[-8,-38],[-5,-44],[4,-44],[8,-39],[12,-39],[11,-36]],item.coat);
  if(item.style===4)shape([[-8,-39],[-3,-41],[-2,-31],[-4,-27],[-9,-28]],item.hair);
  oval(3.8,-34.8,.9,1.2,ink);
  if(item.style===2)shape([[5,-23],[12,-23],[14,-12],[4,-12]],'#ffe0a0',1);
  c.restore();
}
function vehicle(item,x,y,s,flash){
  c.save();c.translate(x,y);c.scale((item.lane?1:-1)*s,s);
  const front=item.truck?46:34;
  oval(0,0,front+5,4,'#513b3755');
  const body=item.truck ? [[-59,-6],[-59,-46],[20,-46],[21,-24],[34,-24],[front,-12],[front,-5]] :
    [[-32,-4],[-34,-12],[-25,-19],[-15,-31],[10,-31],[24,-18],[35,-13],[34,-5]];
  shape(body,item.color,2.5);
  if(item.truck){
    shape([[-55,-42],[16,-42],[16,-11],[-55,-11]],'#783f34',1.6);
    shape([[-54,-15],[-39,-39],[-24,-39],[-40,-15]],'#e3a45f',0);
    shape([[-24,-14],[-9,-39],[5,-39],[-11,-14]],'#d88567',0);
    c.save();c.scale(item.lane?1:-1,1);c.fillStyle='#fff1c6';c.font='900 9px sans-serif';c.textAlign='center';c.fillText('CINEMA',item.lane?-16:16,-24);c.restore();
    shape([[24,-21],[32,-21],[39,-14],[24,-14]],'#bcd7ca');
  }else{
    shape([[-22,-19],[-14,-28],[8,-28],[19,-19]],'#aecbc3');
    shape([[-3,-27],[0,-27],[1,-20],[-2,-20]],ink,0);
  }
  shape([[front-7,-13],[front,-12],[front,-8],[front-7,-9]],'#fff1ae',.8);
  if(flash>.05){
    c.globalAlpha=flash*.68;
    shape([[front-4,-12],[front+22,-20],[front+25,-7],[front-3,-7]],'#ffe593',0);
    c.globalAlpha=1;
  }
  for(const a of [-21,front-10]){oval(a,-4,6.5,6.5,ink);oval(a,-4,2.6,2.6,'#d1c7ba');}
  c.restore();
}
let width=0,height=0,job=0,elapsed=0,lastFrame=null;
function resize(){
  width=canvas.clientWidth;height=canvas.clientHeight;
  const density=Math.min(devicePixelRatio||1,1.5);
  canvas.width=Math.floor(width*density);canvas.height=Math.floor(height*density);
  c.setTransform(density,0,0,density,0,0);
}
function draw(time){
  if(!width||!height)return;
  c.clearRect(0,0,width,height);
  c.lineJoin='round';
  const t=motion.matches?0:time/1000;
  const backdropHeight=Math.max(height,width*1024/1536);
  const horizon=backdropHeight*.786+(height-backdropHeight)*(innerWidth<=760&&innerHeight>innerWidth?.50:.52),road=height-horizon;
  const mobile=width/height<.88,unit=Math.max(.75,height/680);
  const items=[],crossWave=reaction('crossing'),carFlash=reaction('cars');
  for(const a of walkers){
    const progress=wrap(a.phase+a.dir*t*a.speed*.028,1);
    const side=mobile?.05:.09;
    const x=(-.13+progress*1.26+a.side*side)*width;
    const near=a.lane===0||a.lane===1;
    const depth=near?.67+progress*.28:.08+a.lane*.064+(a.dir>0?progress:1-progress)*.14;
    const y=horizon+road*depth+(a.side*road*.12);
    const s=unit*(.34+depth*1.66)*a.size;
    const wave=a.lane<=3&&x>width*.23&&x<width*.72?crossWave:0;
    items.push({y,draw:()=>person(a,x,y,s,t*a.speed,wave)});
  }
  for(const v of vehicles){
    const path=wrap(v.phase+(v.lane?1:-1)*t*(v.truck?.036:.049),1);
    const margin=Math.max(width*.18,117*unit);
    const x=-margin+path*(width+2*margin);
    const y=horizon+road*(v.lane?.41:.24)+(path-.5)*road*.18;
    const s=unit*v.size*(v.lane?1:.77);
    items.push({y,draw:()=>vehicle(v,x,y,s,carFlash)});
  }
  items.sort((a,b)=>a.y-b.y);
  for(const item of items)item.draw();
}
function tick(now){
  job=0;
  if(lobby.hidden||document.hidden){lastFrame=null;return;}
  if(lastFrame!==null)elapsed+=Math.max(0,Math.min(now-lastFrame,65));
  lastFrame=now;
  draw(elapsed);
  if(!motion.matches)job=requestAnimationFrame(tick);
}
function refresh(){
  if(job)cancelAnimationFrame(job);
  job=0;
  if(lobby.hidden||document.hidden){lastFrame=null;return;}
  lastFrame=null;
  resize();job=requestAnimationFrame(tick);
}
new ResizeObserver(refresh).observe(lobby);
new MutationObserver(refresh).observe(lobby,{attributes:true,attributeFilter:['hidden']});
motion.addEventListener('change',refresh);
document.addEventListener('visibilitychange',refresh);
refresh();
