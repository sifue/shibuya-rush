import * as T from './vendor/three.js';
import {addSurfaces,addLandmarks} from './street-render.js';

export function seeded(seed) {
  return () => ((seed = (Math.imul(seed,1664525) + 1013904223) >>> 0) / 4294967296);
}
const pick = (rng, a) => a[Math.floor(rng()*a.length)];
const signs = ['映画 CINEMA','カラオケ','古着屋','COFFEE','喫茶 青空','RECORDS','本と音楽','ゲーム','渋谷書店','写真館','TOKYO','喫茶店','雑貨','レコード','SOUND','ラーメン'];
const ink = ['#cf443f','#166c76','#34415a','#d86a38','#873e62','#405b84','#3a7762'];
const shell = ['#ddc9b8','#c9bbab','#c6d1ce','#c9bcad','#c9c1c0','#b5c7c9','#dbc6a4'];
const dummy = new T.Object3D();
export function buildStreet(scene, city,streets) {
  const rng = seeded(71);
  scene.background = new T.Color(0xa1d5e7);
  scene.fog = new T.FogExp2(0xc9dde1, 0.0033);
  scene.add(new T.HemisphereLight(0xfff6de,0xa0b1bb,1.8));
  const sun = new T.DirectionalLight(0xffe5bd,1.75);
  sun.position.set(-70,130,68); scene.add(sun);
  addSurfaces(scene,streets);addLandmarks(scene,window.LANDMARKS);
  const items=[],positions=[],uvs=[],colors=[];
  const put=(x,y,z,w,h,d,color,angle=0)=>items.push({x,y:y+streets.heightAt(x,z),z,w,h,d,color,angle});
  const atlas = document.createElement('canvas');atlas.width=2048;atlas.height=1024;
  const ctx=atlas.getContext('2d'), tiles=16, tw=256,th=512;
  for(let i=0;i<tiles;i++){
    const ox=(i%8)*tw,oy=Math.floor(i/8)*th;
    ctx.save();ctx.translate(ox,oy);ctx.fillStyle=pick(rng,shell);ctx.fillRect(0,0,tw,th);
    const glass=pick(rng,['#58798a','#71939e','#506675','#758b96','#728c8c']);
    for(let floor=0;floor<6;floor++){
      const y=16+floor*62;ctx.fillStyle='#abb1ac';ctx.fillRect(0,y-6,tw,4);
      for(let col=0;col<4;col++){
        const x=8+62*col;ctx.fillStyle='#dfdacf';ctx.fillRect(x-2,y-2,55,43);
        ctx.fillStyle=glass;ctx.fillRect(x,y,51,38);ctx.fillStyle='rgba(225,240,229,.25)';ctx.fillRect(x+1,y+1,49,8);
        ctx.fillStyle='#b3babb';ctx.fillRect(x+24,y,2,38);
        if(rng()<0.25){ctx.fillStyle='#cfccc0';ctx.fillRect(x+2,y+2,20,20);}
      }
    }
    ctx.fillStyle=ink[i%ink.length];ctx.fillRect(0,387,256,47);
    ctx.fillStyle='#fff3d4';ctx.textAlign='center';ctx.font='bold 31px sans-serif';ctx.fillText(signs[i],128,421,243);
    ctx.fillStyle='#e6d8c3';ctx.fillRect(0,434,256,78);
    for(let n=0;n<4;n++){ctx.fillStyle=glass;ctx.fillRect(6+63*n,442,52,65);ctx.fillStyle='#d0b580';ctx.fillRect(6+63*n,485,52,7);}
    ctx.restore();
  }
  const tex = new T.CanvasTexture(atlas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=2;
  const foundationPos=[],foundationColors=[];
  function panel(a,b,roof,tile){
    const width=Math.hypot(b[0]-a[0],b[1]-a[1]);
    if(width<.1)return;
    const repeats=Math.max(1,Math.round(width/11));
    const u0=(tile%8)/8+.0005,u1=(tile%8+1)/8-.0005, v0=1-(Math.floor(tile/8)+1)/2+.001,v1=1-Math.floor(tile/8)/2-.001;
    const shade=.74+.23*Math.abs((b[1]-a[1])/width);
    for(let j=0;j<repeats;j++){
      const at=t=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
      for(const {left:[x0,z0],right:[x1,z1],t0,t1,sill,foundation} of streets.wallSections(at(j/repeats),at((j+1)/repeats))){
        const base=Math.min(sill,roof);
        if(base>foundation){
          foundationPos.push(x0,foundation,z0,x1,foundation,z1,x1,base,z1,x0,foundation,z0,x1,base,z1,x0,base,z0);
          for(let i=0;i<6;i++)foundationColors.push(.47*shade,.39*shade,.32*shade);
        }
        if(roof<=sill)continue;
        const levels=Math.max(1,Math.ceil((roof-sill)/27));
        for(let k=0;k<levels;k++){
          const lo=sill+k*(roof-sill)/levels,hi=sill+(k+1)*(roof-sill)/levels;
          positions.push(x0,lo,z0,x1,lo,z1,x1,hi,z1,x0,lo,z0,x1,hi,z1,x0,hi,z0);
          const bottom=k?v0+(v1-v0)*.28:v0,ul=u0+(u1-u0)*t0,ur=u0+(u1-u0)*t1;
          uvs.push(ul,bottom,ur,bottom,ur,v1,ul,bottom,ur,v1,ul,v1);
          for(let i=0;i<6;i++)colors.push(shade,shade,shade);
        }
      }
    }
  }
  // Street width in the same metre coordinates as the navigation and minimap.
  city.edges.forEach(([s,e,width],i)=>{
    const a=city.nodes[s],b=city.nodes[e],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz),ang=Math.atan2(dx,dz);
    const at=(t,off)=>[a[0]+dx*t+dz/l*off,a[1]+dz*t-dx/l*off];
    let x,z;
    if(l>20)for(let p=11;p<l;p+=28){
      const off=(rng()<.5?1:-1)*(width/2+.6);[x,z]=at(p/l,off);
      put(x,2.15,z,.12,4.3,.12,'#49585e');put(x,4.3,z,1.15,.15,.3,'#899394');put(x,4.2,z,.88,.06,.23,'#fff4cf');
      if(width>8 && rng()<.74){
        [x,z]=at(Math.min((p+5)/l,.95),off);put(x,.8,z,.33,1.6,.32,'#806754');
        put(x,2.3,z,1.75,1.6,1.55,'#70865c',rng()*2);put(x+.45,2.63,z-.15,1.3,1.25,1.25,'#839667',rng()*2);
      }
    }
  });
  const roofPos=[],roofCol=[];
  for(const [idx,b] of city.buildings.entries()){
    if(window.LANDMARKS?.replaced?.has(idx))continue;
    const poly=b.poly;
    if(!poly||poly.length<3)continue;
    const elev=poly.reduce((v,[x,z])=>v+streets.heightAt(x,z),0)/poly.length;
    const h=Math.min(145,Math.max(4,b.height||8)),tile=Math.floor(rng()*tiles);
    for(let i=0;i<poly.length;i++)panel(poly[i],poly[(i+1)%poly.length],elev+h,tile);
    const flat=poly.map(([x,z])=>new T.Vector2(x,z));
    const tris=T.ShapeUtils.triangulateShape(flat,[]);
    for(const face of tris)for(const j of face){roofPos.push(poly[j][0],elev+h,poly[j][1]);roofCol.push(.65,.65,.61);}
  }
  function geometry(p,c,uv,mat){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));if(uv)g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));scene.add(new T.Mesh(g,mat));}
  geometry(positions,colors,uvs,new T.MeshBasicMaterial({map:tex,vertexColors:true,side:T.DoubleSide}));
  geometry(foundationPos,foundationColors,null,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
  geometry(roofPos,roofCol,null,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
  const blocks=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial(),items.length);
  items.forEach(({x,y,z,w,h,d,color,angle},i)=>{dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.set(0,angle,0);dummy.updateMatrix();blocks.setMatrixAt(i,dummy.matrix);blocks.setColorAt(i,new T.Color(color));});
  scene.add(blocks);
  const [gx,gz]=city.nodes[city.goal];
  const goal=new T.Group();goal.position.set(gx,streets.heightAt(gx,gz)+.09,gz);scene.add(goal);
  const ring=new T.Mesh(new T.RingGeometry(2.15,2.42,48),new T.MeshBasicMaterial({color:'#ffe397',side:T.DoubleSide}));ring.rotation.x=-Math.PI/2;ring.position.y=.095;goal.add(ring);
  const card=document.createElement('canvas');card.width=512;card.height=168;const p=card.getContext('2d');p.fillStyle='#202d3f';p.fillRect(0,0,512,168);p.fillStyle='#ffdc87';p.fillRect(0,0,512,9);p.textAlign='center';p.font='bold 35px sans-serif';p.fillText('待ち合わせ場所',256,60);p.fillStyle='#fff9eb';p.font='bold 46px sans-serif';p.fillText('HUMAX CINEMA',256,126);
  const ct=new T.CanvasTexture(card);ct.colorSpace=T.SRGBColorSpace;
  const flag=new T.Sprite(new T.SpriteMaterial({map:ct}));flag.position.set(0,4.2,0);flag.scale.set(5.4,1.8,1);goal.add(flag);
  return goal;
}
