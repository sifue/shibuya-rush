import * as T from './vendor/three.js';

export const arrivalRadius = 3.15;
export const pickupRadius=1.85;
const gifts = [
  {node:101,name:'ハチ公チャーム',mark:'犬',points:450,ink:'#ffd36c'},
  {node:67,name:'限定フィルムしおり',mark:'映',points:600,ink:'#abf2df'},
  {node:20,name:'ホログラム半券',mark:'券',points:950,ink:'#ffa9db'},
];

export function createSouvenirs(city) {
  const items = [...gifts,{node:city.centerRoute[5],name:'センター街チャーム',mark:'街',points:750,ink:'#f9a466'}].map(g => ({...g,position:city.nodes[g.node],taken:false}));
  return {
    items,
    reset(){for(const item of items)item.taken=false;},
    collect(x,z) {
      const item = items.find(g=>!g.taken && Math.hypot(x-g.position[0],z-g.position[1])<=pickupRadius);
      if(item)item.taken=true;
      return item;
    }
  };
}

function tag(ctx,text,x,y,color,size=11) {
  ctx.save();ctx.font='800 '+size+'px system-ui,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
  const w=ctx.measureText(text).width+10,h=size+7;
  ctx.beginPath();ctx.roundRect(x-w/2,y-h/2,w,h,h/2);
  ctx.fillStyle='#503433';ctx.fill();
  ctx.fillStyle=color;ctx.fillText(text,x,y+.5);ctx.restore();
}
function star(c,x,y,r,col){
  c.save();c.translate(x,y);c.fillStyle=col;c.beginPath();
  for(let i=0;i<8;i++){const v=i%2?r*.33:r,a=i*Math.PI/4; c.lineTo(Math.cos(a)*v,Math.sin(a)*v);}
  c.closePath();c.fill();c.restore();
}

export function drawGiftPins(c,items,X,Y,w,h,expanded) {
  for(const item of items){
    if(item.taken)continue;
    const x=X(item.position[0]),y=Y(item.position[1]);
    if(x<5||y<5||x>w-5||y>h-5)continue;
    const r=expanded?6:4.5;
    c.save();c.translate(x,y);c.rotate(Math.PI/4);c.fillStyle='#182431';c.strokeStyle=item.ink;c.lineWidth=2;
    c.fillRect(-r,-r,r*2,r*2);c.strokeRect(-r,-r,r*2,r*2);c.restore();
    star(c,x,y,r*.8,item.ink);
    if(expanded&&w>=220)tag(c,'+'+item.points,x,y+13,item.ink,10);
  }
}

// Intersect the bearing ray with the map frame. Independent x/y clamping skews diagonals.
export function goalOnMap(playerX,playerY,goalX,goalY,w,h) {
  const dx=goalX-playerX,dy=goalY-playerY;
  const pad=12,loX=pad,hiX=w-pad,loY=pad,hiY=h-pad;
  const tx=dx>0?(hiX-playerX)/dx:dx<0?(loX-playerX)/dx:Infinity;
  const ty=dy>0?(hiY-playerY)/dy:dy<0?(loY-playerY)/dy:Infinity;
  const t=Math.max(0,Math.min(1,tx,ty));
  return {x:playerX+dx*t,y:playerY+dy*t,angle:Math.atan2(dy,dx),outside:t<.999};
}

export function drawDestination(c,px,py,gx,gy,w,h,distance) {
  const g=goalOnMap(px,py,gx,gy,w,h);
  c.save();c.translate(g.x,g.y);c.strokeStyle='#142329';c.lineWidth=2.8;c.fillStyle='#ffe365';
  c.beginPath();
  if(g.outside){c.rotate(g.angle);c.moveTo(9,0);c.lineTo(-6,-6);c.lineTo(-3,0);c.lineTo(-6,6);}
  else {c.moveTo(0,7);c.bezierCurveTo(-14,-7,-5,-14,0,-12);c.bezierCurveTo(7,-14,13,-6,0,7);}
  c.closePath();c.fill();c.stroke();c.restore();
  const label='GOAL '+distance+'m',cx=Math.max(35,Math.min(w-35,g.x)),cy=g.y<26?g.y+18:g.y-18;
  tag(c,label,cx,cy,'#ffe365',w<100?9:10);
}

export function prizePlacements(items,streets){
  return items.map(item=>{
    const [x,z]=item.position,board=document.createElement('canvas');
    board.width=384;board.height=160;
    const c=board.getContext('2d');
    c.fillStyle='#503642';c.fillRect(0,0,384,160);
    c.strokeStyle=item.ink;c.lineWidth=9;c.strokeRect(6,6,372,148);
    c.textAlign='center';c.fillStyle='#fff1d2';c.font='900 31px system-ui,sans-serif';
    c.fillText(item.name,192,58,348);
    c.fillStyle=item.ink;c.font='900 46px system-ui,sans-serif';
    c.fillText('▼  +'+item.points+' pt  ▼',192,117,348);
    return {item,x,z,y:streets.heightAt(x,z),board};
  });
}
export function prizeMotion(time,slot){
  return {angle:time*1.9+slot,bob:Math.sin(time*3.5+slot)*.25,radius:pickupRadius-.13+.12*Math.sin(time*4.2+slot)};
}
export function createPrizeModels(scene,placements){
  const material=color=>new T.MeshBasicMaterial({color,side:T.DoubleSide});
  const base=new T.CylinderGeometry(.15,.31,.21,8);
  const crystal=new T.OctahedronGeometry(.60);
  return placements.map(({item,x,y,z,board})=>{
    const container=new T.Group();container.position.set(x,y,z);scene.add(container);
    const post=new T.Mesh(new T.CylinderGeometry(.075,.12,2.4,7),material('#92604b'));
    post.position.y=1.23;container.add(post);
    const plinth=new T.Mesh(base,material(item.ink));plinth.position.y=.14;container.add(plinth);
    const gem=new T.Mesh(crystal,new T.MeshLambertMaterial({color:item.ink,emissive:item.ink,emissiveIntensity:.36,flatShading:true}));container.add(gem);
    const ring=new T.Mesh(new T.RingGeometry(.925,1,36),material(item.ink));
    ring.rotation.x=-Math.PI/2;ring.position.y=.16;container.add(ring);
    const texture=new T.CanvasTexture(board);texture.colorSpace=T.SRGBColorSpace;
    const sign=new T.Sprite(new T.SpriteMaterial({map:texture,depthTest:true}));
    sign.position.y=2.69;sign.scale.set(2.85,1.18,1);container.add(sign);
    return (motion)=>{
      container.visible=!item.taken;
      if(item.taken)return;
      gem.position.y=3.91+motion.bob;gem.rotation.set(.14,motion.angle,.12);
      ring.scale.setScalar(motion.radius);
    };
  });
}
export function createWorldGuide(canvas,city,streets) {
  const ink=document.createElement('canvas');
  ink.setAttribute('aria-hidden','true');
  ink.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
  canvas.after(ink);
  const ctx=ink.getContext('2d'),v=new T.Vector3(),goal=city.nodes[city.goal];
  const gy=streets.heightAt(...goal);
  let w=1,h=1,ratio=1;
  function project(cam,x,y,z){
    v.set(x,y,z).project(cam);
    return v.z<1&&v.z>-1?[(v.x+1)*w/2,(1-v.y)*h/2]:null;
  }
  function path(points,color,width,fill=false){
    if(points.some(p=>!p))return;
    ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
    if(fill){ctx.closePath();ctx.fillStyle=color;ctx.fill();}else{ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke();}
  }
  return function draw(cam,player,now,enabled) {
    const cw=canvas.clientWidth,ch=canvas.clientHeight;
    const dpr=Math.min(1.5,window.devicePixelRatio||1);
    if(cw!==w||ch!==h||dpr!==ratio){w=cw;h=ch;ratio=dpr;ink.width=Math.max(1,Math.round(w*ratio));ink.height=Math.max(1,Math.round(h*ratio));}
    ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,w,h);
    if(!enabled||w<2||h<2)return;
    cam.updateMatrixWorld();
    const dist=Math.hypot(player.x-goal[0],player.z-goal[1]),phase=now*.0026;
    // A light above the cinema reaches over the roofs. Close to the entrance its base
    // becomes a striped arch and a ground ring with the same radius as the finish test.
    const [gx,gz]=goal,high=gy+Math.min(34,4.5+dist*.13),beacon=project(cam,gx,high,gz);
    if(dist>13 && beacon && beacon[0]>14 && beacon[0]<w-14){
      const bx=beacon[0],by=Math.max(h*.18,Math.min(h*.72,beacon[1]));
      const low=project(cam,gx,gy+2.5,gz);
      if(low){const line=ctx.createLinearGradient(0,by,0,Math.max(by+1,low[1]));line.addColorStop(0,'#fff084bd');line.addColorStop(1,'#ffe26005');path([[bx,by],[low[0],low[1]]],line,3);}
      star(ctx,bx,by,8+Math.sin(phase)*2,'#ffe667');
      tag(ctx,'GOAL  '+Math.ceil(dist)+'m',Math.max(42,Math.min(w-42,bx)),by-19,'#ffe667',12);
    }
    if(dist>42)return;
    const ring=[];
    for(let i=0;i<=48;i++){const a=i*Math.PI/24;const x=gx+arrivalRadius*Math.cos(a),z=gz+arrivalRadius*Math.sin(a);ring.push(project(cam,x,streets.heightAt(x,z)+.12,z));}
    for(let i=1;i<ring.length;i++)path([ring[i-1],ring[i]],'#ffe765',3);
    const [ax,az]=[.69,-.72],post=(k,y)=>project(cam,gx+ax*k,gy+y,gz+az*k);
    const width=Math.max(2,Math.min(14,h/Math.max(1,dist)/7));
    const corners=[post(-2.18,0),post(-2.18,3.55),post(2.18,3.55),post(2.18,0)];
    path(corners,'#252b39',width+3);path(corners,'#ffda66',width);
    for(let i=0;i<8;i+=2)path([post(-2.18+i*.545,3.55),post(-2.18+(i+1)*.545,3.55)],'#ff77ba',width);
    const top=post(0,3.8);
    if(top)tag(ctx,dist<12?'GOAL　待ち合わせ場所':'GOAL　渋谷HUMAX',top[0],top[1]-6,'#fff09a',Math.min(18,Math.max(11,h/(dist*2.2))));
  };
}
