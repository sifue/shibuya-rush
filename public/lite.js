// GPUが使えない環境でも、同じ地形・建物・人・信号を透視投影する。
import { ShapeUtils, Vector2 } from './vendor/three.js';
import {vehicleParts, advertisement, cloudShapes, cloudArtwork, cloudPosition, flightPosition, airplaneFaces} from './traffic-art.js';
import {prizeMotion} from './prizes.js';
const palette = ['#e1d3ce','#b9c2cb','#cbb8af','#a7c4cf','#dccac3','#c8bbcb'];
const shops = ['COFFEE','レコード','BOOKS','シネマ','喫茶','書店','カメラ','雑貨','音楽','洋服'];
const accent = ['#cd4d68','#227a92','#80568a','#4b5785','#d47643'];
function storefront(i) {
  const cv=document.createElement('canvas'); cv.width=192;cv.height=256;
  const c=cv.getContext('2d');c.fillStyle=palette[i%palette.length];c.fillRect(0,0,192,256);
  for(let y=4;y<197;y+=23){
    c.fillStyle='#eee4d9';c.fillRect(0,y+19,192,3);
    for(let x=4;x<191;x+=24){c.fillStyle='#405768';c.fillRect(x,y,21,18);c.fillStyle='#8bb6c5';c.fillRect(x+2,y+2,17,12);c.fillStyle='#aecdd5';c.fillRect(x+2,y+2,6,12)}
  }
  c.fillStyle=accent[i%5];c.fillRect(0,198,192,29);
  c.textAlign='center';c.font='bold 21px sans-serif';c.fillStyle='#fff0dd';c.fillText(shops[i],96,219);
  c.fillStyle='#3d444e';c.fillRect(0,227,192,29);for(let x=3;x<192;x+=25){c.fillStyle='#93b1b9';c.fillRect(x,229,20,24)}
  return cv;
}
const mix=(a,b,t)=>a+(b-a)*t;
function span(a,b,width,start,end) {
  const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz)||1;
  const pt=(n,side)=>[a[0]+(dx*n-dz*side)/len,a[1]+(dz*n+dx*side)/len];
  return [pt(start,-width/2),pt(end,-width/2),pt(end,width/2),pt(start,width/2)];
}
function bounds(pts) {
 const xs=pts.map(p=>p[0]),zs=pts.map(p=>p[2]);return [Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)];
}
function shaded(hex,k){const n=parseInt(hex.slice(1),16);return 'rgb('+[(n>>16)&255,(n>>8)&255,n&255].map(v=>Math.min(255,Math.round(v*k))).join(',')+')'}
export class LiteRenderer {
 constructor(canvas,city){
   this.canvas=canvas;this.ctx=canvas.getContext('2d',{alpha:false});this.city=city;
   const streets=this.streets=window.STREETS, landmarks=window.LANDMARKS;
   this.height=streets.heightAt;this.faces=[];this.ground=[];this.clouds=cloudArtwork();
   const textures=shops.map((_,i)=>storefront(i));
   city.buildings.forEach((b,i)=>{
     if(landmarks.replaced.has(i))return;
     const y=b.poly.reduce((sum,pt)=>sum+this.height(...pt),0)/b.poly.length;
     const winding=Math.sign(b.poly.reduce((sum,p,j)=>{const q=b.poly[(j+1)%b.poly.length];return sum+p[0]*q[1]-q[0]*p[1]},0));
     b.poly.forEach((a,j)=>{
       const v=b.poly[(j+1)%b.poly.length];const len=Math.hypot(v[0]-a[0],v[1]-a[1]);
       if(len<.9)return;
       const top=y+Math.min(145,Math.max(4,b.height||8)),repeat=Math.max(1,Math.round(len/15));
       const pt=t=>[mix(a[0],v[0],t),mix(a[1],v[1],t)];
       for(let r=0;r<repeat;r++){
         for(const {left,right,sill,foundation,t0,t1} of streets.wallSections(pt(r/repeat),pt((r+1)/repeat))){
           const wall=(lo,hi)=>[[left[0],lo,left[1]],[right[0],lo,right[1]],[right[0],hi,right[1]],[left[0],hi,left[1]]];
           if(foundation<Math.min(top,sill))this.addFace(wall(foundation,Math.min(top,sill)),'#9b8978');
           if(sill<top)this.addWall(wall(sill,top),textures[i%10],t0,t1,1,false,0,1,winding);
         }
       }
     });
     this.addFace(b.poly.map(([x,z])=>[x,y+Math.min(145,Math.max(4,b.height||8)),z]),'#c3c3c5');
   });
   for(const face of landmarks.faces){
     if(face.texture && face.pts.length===4){
       const u0=face.uv?.[0]?.[0]??0,u1=face.uv?.[1]?.[0]??1;
       this.addWall(face.pts,face.texture,u0,u1,1,true,face.uv?.[0]?.[1]??0,face.uv?.[3]?.[1]??1);
     }else this.addFace(face.pts,face.color||'#9099a8');
   }
   const ground=(poly,color,offset=.015)=>{const pts=poly.map(([x,z])=>[x,this.height(x,z)+offset,z]);this.ground.push({pts,color,bb:bounds(pts)})};
   const colors={road:'#555965',sidewalk:'#d0c7bb',plaza:'#d9cbb8',pedestrian:'#d4c6bc',alley:'#c3a898',seihoRoad:'#555965',seihoWalk:'#d0c7bb'};
   for(const kind of ['road','plaza','pedestrian','sidewalk','alley','seihoRoad','seihoWalk']){
     for(const surface of streets.surfaces.filter(s=>(s.renderKind||s.kind)===kind)){
       const ring=points=>points.map(([x,z])=>new Vector2(x,z)),border=ring(surface.poly),holes=(surface.holes||[]).map(ring);
       const tris=ShapeUtils.triangulateShape(border,holes),verts=border.concat(...holes);
       for(const tri of tris)ground(tri.map(i=>[verts[i].x,verts[i].y]),colors[kind]);
     }
   }
   for(const road of streets.vehicleLines){
     for(let i=1;i<road.points.length;i++){
       const a=road.points[i-1],b=road.points[i],len=Math.hypot(b[0]-a[0],b[1]-a[1]);
       for(let t=2;t<len-2;t+=12)ground(span(a,b,.13,t,Math.min(t+4,len)), '#e3d6aa',.025);
     }
   }
   for(const crossing of streets.crossings){
     const {a,b,width}=crossing,len=Math.hypot(a[0]-b[0],a[1]-b[1]);
     for(let d=.3;d<len-.4;d+=1.3)ground(span(a,b,width,d,Math.min(d+.64,len-.12)),'#faf2df',.036);
   }
   for(const {a,b,width} of streets.playableCrossings){
     const dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz);
     for(const t of [0,length])ground(span(a,b,width,t-.32,t+.32),'#e7ad4e',.075);
     for(const sign of [-1,1]){
       const x=dz/length*width*.51*sign,z=-dx/length*width*.51*sign;
       ground(span([a[0]+x,a[1]+z],[b[0]+x,b[1]+z],.14,0,length),'#88bdab',.065);
     }
   }
   for(const {a,b} of streets.curbMarks)ground(span(a,b,.14,0,1.45),'#d7b59e',.055);
 }
 addFace(pts,color,texture=null,uv=null){if(pts.length>=3)this.faces.push({pts,color,texture,uv,bb:bounds(pts)})}
 addWall(pts,image,u0,u1,repeats,featured,v0=0,v1=1,winding=0){
   const [a,b,c,d]=pts,len=Math.hypot(b[0]-a[0],b[2]-a[2]);const sections=Math.max(1,Math.ceil(len/(featured?3.5:6)/repeats));
   const at=(p,q,t)=>p.map((v,k)=>mix(v,q[k],t));
   for(let n=0;n<repeats;n++)for(let j=0;j<sections;j++){
      const t0=(n+j/sections)/repeats,t1=(n+(j+1)/sections)/repeats,l=mix(u0,u1,j/sections),r=mix(u0,u1,(j+1)/sections);
      this.addFace([at(a,b,t0),at(a,b,t1),at(d,c,t1),at(d,c,t0)],'#adc1cb',image,[[l,v0],[r,v0],[r,v1],[l,v1]]);
      if(winding)this.faces[this.faces.length-1].backplane=[a[0],a[2],(b[0]-a[0])*winding,(b[2]-a[2])*winding];
   }
 }
 setActors(a){this.actors=a}
 setPrizes(p){this.prizes=p}
 pavingJoints(x,z){
   const size=9, bx=Math.floor(x/size),bz=Math.floor(z/size), key=bx+','+bz;
   if(this.pavingKey===key)return this.paving;
   const result=[],kind=(x,z)=>{const s=this.streets.surfaceAt(x,z);return s==='plaza'||s==='sidewalk'};
   for(let j=-15;j<16;j++){
     const zz=bz*size+j*.92;
     for(let i=-10;i<11;i++){
       const xx=bx*size+i*1.9+(j%2)*.95;
       if(!kind(xx,zz)||!kind(xx+1.88,zz)||!kind(xx,zz+.88))continue;
       result.push([[xx,zz],[xx+1.88,zz]],[[xx,zz],[xx,zz+.88]]);
     }
   }
   this.paving=result;this.pavingKey=key;return result;
 }
 setTraffic(model){
   this.traffic=model;
   this.vehicleParts=model.cars.map(vehicleParts);
   this.advertisement=model.cars.some(car=>car.kind==='advert')?advertisement():null;
 }
 setPixelRatio(){}
 setSize(w,h){const m=Math.min(1,1100/w,790/h);this.canvas.width=Math.round(w*m);this.canvas.height=Math.round(h*m)}
 render(scene,camera){
   const c=this.ctx,w=this.canvas.width,h=this.canvas.height,eye=camera.position.y;
   const f=h/(2*Math.tan(camera.fov*Math.PI/360)),horizon=h/2+Math.tan(camera.rotation.x)*f;
   const yaw=camera.rotation.y-Math.PI,s=Math.sin(yaw),k=Math.cos(yaw),cx=camera.position.x,cz=camera.position.z;
   const point=([x,z])=>({x:-k*(x-cx)+s*(z-cz),d:s*(x-cx)+k*(z-cz)});
   const px=p=>w/2+f*p.x/p.d,py=(p,y)=>horizon-f*(y-eye)/p.d;
   const poly=(pts,color)=>{c.fillStyle=color;c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fill()};
   const sky=c.createLinearGradient(0,Math.min(0,horizon-h*.68),0,Math.max(1,horizon));
   sky.addColorStop(0,'#43a7dc');sky.addColorStop(.55,'#83cbe7');sky.addColorStop(1,'#c8e9ef');
   c.fillStyle=sky;c.fillRect(0,0,w,h);
   const gleam=c.createRadialGradient(w*.78,h*.04,1,w*.78,h*.04,w*.43);
   gleam.addColorStop(0,'#fff5d878');gleam.addColorStop(1,'#fff5d800');
   c.fillStyle=gleam;c.fillRect(0,0,w,h);
   c.fillStyle='#bdafa1';c.fillRect(0,horizon,w,h-horizon);
   const seconds=this.traffic?.elapsed||0;
   c.save();c.beginPath();c.rect(0,0,w,Math.max(0,horizon));c.clip();
   for(const [i,{size,style}] of cloudShapes.entries()){
     const [x,y,z]=cloudPosition(i,seconds),p=point([x,z]);
     if(p.d<37)continue;
     const sx=px(p),sy=py(p,y),width=f*size/p.d,height=width*.457;
     if(sx+width*.52<0||sx-width*.52>w||sy+height*.5<0)continue;
     c.drawImage(this.clouds[style],sx-width/2,sy-height/2,width,height);
   }
   const [planeX,planeY,planeZ]=flightPosition(seconds);
   for(const {paint,vertices} of airplaneFaces){
     const spans=vertices.map(([x,y,z])=>[point([planeX-x,planeZ+z]),planeY+y]);
     if(spans.every(([p])=>p.d>18))poly(spans.map(([p,y])=>[px(p),py(p,y)]),paint);
   }
   c.restore();
   const items=[];
   const queue=(pts,color,texture,uv,ground=false)=>{
     let source=pts.map(([x,y,z],i)=>({...point([x,z]),y,u:uv?.[i]?.[0]||0,v:uv?.[i]?.[1]||0})), clipped=[];
     for(let i=0;i<source.length;i++){
       const a=source[(i+source.length-1)%source.length],b=source[i];
       if((a.d>.2)!==(b.d>.2)){const t=(.2-a.d)/(b.d-a.d);clipped.push({d:.2,x:mix(a.x,b.x,t),y:mix(a.y,b.y,t),u:mix(a.u,b.u,t),v:mix(a.v,b.v,t)})}
       if(b.d>.2)clipped.push(b);
     }
     if(clipped.length<3)return;
     const screen=clipped.map(p=>[px(p),py(p,p.y)]);
     if(screen.every(p=>p[0]<0)||screen.every(p=>p[0]>w)||screen.every(p=>p[1]<0)||screen.every(p=>p[1]>h))return;
     const draw=()=>{if(!texture){poly(screen,color);return}
       // 近クリップ後も画像座標を補間し、看板を建物面に貼る。
       for(let i=1;i<screen.length-1;i++){const ids=[0,i,i+1], ps=ids.map(n=>screen[n]),tx=ids.map(n=>[clipped[n].u*texture.width,(1-clipped[n].v)*texture.height]);mapTriangle(c,texture,ps,tx)}
     };
     if(ground)draw();else items.push({depth:clipped.reduce((sum,p)=>sum+p.d,0)/clipped.length,draw});
   };
   const onscreen=bb=>{
     const x0=bb[0]-cx,z0=bb[1]-cz,x1=bb[2]-cx,z1=bb[3]-cz;
     const far=(s>0?x1:x0)*s+(k>0?z1:z0)*k;
     if(far<.2||x0>215||x1< -215||z0>215||z1< -215)return false;
     const left=(k>0?x1:x0)*-k+(s>0?z0:z1)*s,right=(k>0?x0:x1)*-k+(s>0?z1:z0)*s;
     return left<far*w/(2*f)&&right> -far*w/(2*f);
   };
   for(const g of this.ground)if(onscreen(g.bb))queue(g.pts,g.color,null,null,true);
   c.beginPath();c.strokeStyle='#897e763e';c.lineWidth=.75;
   for(const [a,b] of this.pavingJoints(cx,cz)){const p=point(a),q=point(b);if(p.d<.45||q.d<.45)continue;c.moveTo(px(p),py(p,this.height(...a)+.09));c.lineTo(px(q),py(q,this.height(...b)+.09))}
   c.stroke();
   for(const o of this.faces){
     if(!onscreen(o.bb))continue;
     if(o.backplane){const [x,z,dx,dz]=o.backplane;if(dx*(cz-z)-dz*(cx-x)>0)continue}
     const [mx,mz]=[(o.bb[0]+o.bb[2])/2,(o.bb[1]+o.bb[3])/2];
     const near=(mx-cx)**2+(mz-cz)**2<105**2;
     queue(o.pts,near||!o.texture?o.color:'#87939f',near?o.texture:null,o.uv);
   }
   function box(x,y,z,width,height,length,angle,color){
      const cs=Math.cos(angle),sn=Math.sin(angle),world=(a,b,d)=>[x+a*cs+d*sn,y+b,z-a*sn+d*cs];
      const lo=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>world(a*width/2,0,b*length/2)),hi=lo.map(([x,y,z])=>[x,y+height,z]);
      for(let i=0;i<4;i++){const j=(i+1)%4;queue([lo[i],lo[j],hi[j],hi[i]],shaded(color,[.90,.82,1,.94][i]))}
      queue(hi,shaded(color,1.08));
   }
   for(const [i,car] of (this.traffic?.cars||[]).entries()){
     const {x,y,z,width,length,yaw:ang}=car,pos=point([x,z]);
     if(pos.d< -5||pos.d>155||Math.abs(pos.x)>Math.max(7,pos.d*w/(2*f)+8))continue;
     const sn=Math.sin(ang),cs=Math.cos(ang),loc=(a,b,d)=>[x+a*cs+d*sn,y+b,z-a*sn+d*cs];
     const model=this.vehicleParts[i];
     for(const [a,b,d,ww,hh,ll,color] of (pos.d<43?model:model.slice(0,4))){
       const [xx,yy,zz]=loc(a,b-hh/2,d);box(xx,yy,zz,ww,hh,ll,ang,color);
     }
     if(car.kind==='advert'&&pos.d<87){
       const side=Math.sign((cx-x)*cs-(cz-z)*sn)||1;
       const at=(b,d)=>loc(side*(width/2+.026),b,d);
       const half=length*.325,center=-length*.08;
       const a=center+side*half,b=center-side*half;
       queue([at(.6,a),at(.6,b),at(3.16,b),at(3.16,a)],'#b24fcf',this.advertisement,[[0,0],[1,0],[1,1],[0,1]]);
     }
   }
   for(const [i,{item,x,y,z,board}] of (this.prizes||[]).entries()){
     const pos=point([x,z]);
     if(item.taken||pos.d<-.7||pos.d>95)continue;
     const {angle,bob,radius}=prizeMotion(seconds,i);
     box(x,y+.08,z,.55,.21,.48,angle,item.ink);
     box(x,y+.23,z,.22,2.17,.22,0,'#92604b');
     const ring=t=>[x+Math.sin(t)*radius,y+.16,z+Math.cos(t)*radius];
     const inner=t=>[x+Math.sin(t)*(radius-.10),y+.16,z+Math.cos(t)*(radius-.10)];
     for(let n=0;n<20;n++){
       const a=n*Math.PI/10,b=(n+1)*Math.PI/10;
       queue([ring(a),ring(b),inner(b),inner(a)],item.ink,null,null,true);
     }
     const mid=y+3.92+bob,top=[x,mid+.64,z],bottom=[x,mid-.64,z];
     for(let n=0;n<4;n++){
       const vertex=j=>[x+.56*Math.cos(angle+j*Math.PI/2),mid,z+.56*Math.sin(angle+j*Math.PI/2)];
       queue([top,vertex(n),vertex(n+1)],shaded(item.ink,.82+n*.09));
       queue([bottom,vertex(n+1),vertex(n)],shaded(item.ink,.67+n*.09));
     }
     const at=(dx,height)=>[x-k*dx,y+height,z+s*dx];
     queue([at(-1.43,2.1),at(1.43,2.1),at(1.43,3.28),at(-1.43,3.28)],'#503642',board,[[0,0],[1,0],[1,1],[0,1]]);
   }
   for(const sig of this.traffic?.signals||[]){const {x,y,z,yaw:ang}=sig,p=point([x,z]);if(p.d<0||p.d>90)continue;
     box(x,y,z,.12,3.3,.12,ang,'#566673');box(x,y+2.68,z,.44,.65,.27,ang,'#344653');
     const sn=Math.sin(ang),cs=Math.cos(ang),front=Math.sign((cx-x)*sn+(cz-z)*cs)||1;
     const sy=sn*.17*front,sz=cs*.17*front;
     box(x+sy,y+(sig.walk?2.74:3.04),z+sz,.22,.16,.035,ang,sig.walk?'#62f0ba':'#ff5960');
   }
 const visiblePeople=[];
 for(const actor of this.actors||[]){
   const p=point([actor.x,actor.z]);
   if(p.d>.17&&p.d<78&&Math.abs(p.x)<p.d*w/(2*f)+.85)visiblePeople.push({actor,p});
 }
 visiblePeople.sort((a,b)=>a.p.d-b.p.d);
 for(const {actor:a,p} of visiblePeople.slice(0,320)){
   const unit=f*a.scale/p.d;let x=px(p),y=py(p,a.y??this.height(a.x,a.z)),jump=a.away?Math.sin((1-a.away/1.1)*Math.PI):0;if(x< -unit||x>w+unit)continue;items.push({depth:p.d,draw:()=>{c.save();c.translate(x,y);c.scale(unit*a.shape,-unit);
   if(p.d>31&&!a.special){
     c.fillStyle=a.pants;c.fillRect(-.19,.045,.15,.71);c.fillRect(.04,.045,.15,.71);
     c.fillStyle=a.coat;c.fillRect(-.24,.72,.48,.56);c.fillStyle=a.skin;c.fillRect(-.126,1.34,.25,.24);
     c.fillStyle=a.hair;c.fillRect(-.16,1.55,.32,.135);c.restore();return;
   }
c.fillStyle='#48414650';c.beginPath();c.ellipse(0,.012,.32,.055,0,0,Math.PI*2);c.fill();c.translate(jump*.55,jump*1.1);c.rotate(jump*.42);if(a.special){c.strokeStyle='#ff234b';c.lineWidth=Math.max(.032,2/unit);c.lineJoin='round';c.beginPath();for(const [j,[tx,ty]] of [[-.22,0],[-.22,.73],[-.35,.78],[-.37,1.29],[-.20,1.36],[-.18,1.62],[-.1,1.73],[.10,1.73],[.19,1.62],[.18,1.37],[.35,1.30],[.38,.83],[.22,.76],[.22,0],[.02,0],[0,.61],[-.02,0]].entries()){j?c.lineTo(tx,ty):c.moveTo(tx,ty)}c.closePath();c.stroke()}const step=a.walking?Math.sin(a.phase)*.105:0;const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};for(const sign of [-1,1]){
  const stride=step*sign*Math.abs(Math.sin(a.yaw-yaw)),y=Math.max(0,sign*step);
  const hip=sign*.118;
  poly([[hip-.084,.80],[hip+.084,.80],[hip+stride+.076,.055+y],[hip+stride-.076,.055+y]],a.pants);
  rect(hip+stride-.091,y,.19,.11,a.profile==='child'?'#efe2c5':'#3f3739');
}rect(-.224,.711,.448,.11,a.pants);poly([[-.23,.74],[.24,.74],[.27,1.24],[.18,1.32],[-.18,1.32],[-.27,1.23]],a.coat);for(const sign of [-1,1]){const reach=a.special&&sign===1?.13:0;rect(sign*.27-.07,.96+reach,.14,.29,a.coat);rect(sign*.27-.055,.79+reach,.11,.19,a.skin);if(reach&&a.type==='tissue')rect(.23,.94,.19,.06,'#fff5dc')}poly([[.17,1.29],[.27,1.24],[.23,.74],[.15,.74]],'#332a3826');rect(-.065,1.29,.13,.12,a.skin);poly([[-.15,1.43],[-.12,1.61],[0,1.68],[.14,1.59],[.15,1.42],[.075,1.36],[-.07,1.36]],a.skin);const back=Math.cos(a.yaw-yaw)>0;poly([[-.16,1.48],[-.17,1.61],[-.08,1.71],[.10,1.7],[.17,1.6],[.15,back?1.42:1.54],[-.11,back?1.42:1.57]],a.hair);if(!back){if(a.style%3===0)rect(-.17,1.00,.34,.07,'#ffe998');if(a.style%3===1)rect(.09,1.10,.072,.072,'#a6ffdf');if(a.style%3===2)rect(-.17,1.06,.099,.099,'#fbd8ff');poly([[-.14,1.31],[-.02,1.25],[-.09,1.20]],'#efdbce');poly([[.14,1.31],[.02,1.25],[.09,1.20]],'#efdbce');if(a.style%2===0){rect(-.172,1.03,.037,.23,a.bag);rect(.137,1.03,.037,.23,a.bag)}rect(-.073,1.51,.023,.023,'#493935');rect(.056,1.51,.023,.023,'#493935')}else if(a.style%2===0){rect(-.155,.88,.31,.34,a.bag);rect(-.13,.90,.26,.12,'#54465370');rect(-.11,1.19,.22,.025,'#ded3c175')}if(a.profile==='senior'){rect(-.123,1.515,.25,.036,'#5a5149');rect(.32,.04,.036,.68,'#795d48');rect(.288,.68,.108,.043,'#795d48');}if(a.style===2||a.profile==='child'){rect(-.18,1.63,.36,.09,a.coat);rect(-.16,1.62,.34,.035,a.bag)}if(a.style===0||a.style===4){rect(-.158,1.42,.055,.18,a.hair);if(back)rect(-.135,1.4,.27,.12,a.hair)}if(a.type==='vape'){rect(.25,1.03,.037,.14,'#f6e5cc');for(let j=0;j<3;j++)rect(.26+j*.09,1.42+j*.12,.12,.11,'#d9dfe2')}c.restore()}})}
   const goal=this.city.nodes[this.city.goal],g=point(goal);
   if(g.d>.3&&g.d<55){items.push({depth:g.d,draw:()=>{const x=px(g),y=py(g,3+this.height(...goal)),sw=Math.min(w,Math.max(24,4.8*f/g.d));c.fillStyle='#242238';c.fillRect(x-sw/2,y,sw,sw*.22);c.fillStyle='#ffdc85';c.font='bold '+Math.max(5,sw*.106)+'px sans-serif';c.textAlign='center';c.fillText('待ち合わせ場所',x,y+sw*.16)}})}
   items.sort((a,b)=>b.depth-a.depth);for(const item of items)item.draw();
 }
}
function mapTriangle(c,img,pts,tex){
  const [[x0,y0],[x1,y1],[x2,y2]]=pts,[[u0,v0],[u1,v1],[u2,v2]]=tex;
  const U=u1-u0,V=v1-v0,S=u2-u0,T=v2-v0,det=U*T-S*V;
  if(Math.abs(det)<1e-6 || Math.abs((x1-x0)*(y2-y0)-(x2-x0)*(y1-y0))<.2)return;
  const a=((x1-x0)*T-(x2-x0)*V)/det,b=((y1-y0)*T-(y2-y0)*V)/det;
  const cc=((x2-x0)*U-(x1-x0)*S)/det,d=((y2-y0)*U-(y1-y0)*S)/det;
  c.save();c.beginPath();const mx=(x0+x1+x2)/3,my=(y0+y1+y2)/3;
  pts.forEach(([x,y],i)=>{const dx=x-mx,dy=y-my,scale=.48/(Math.hypot(dx,dy)||1);i?c.lineTo(x+dx*scale,y+dy*scale):c.moveTo(x+dx*scale,y+dy*scale)});c.closePath();c.clip();
  c.transform(a,b,cc,d,x0-a*u0-cc*v0,y0-b*u0-d*v0);c.drawImage(img,0,0);c.restore();
}
