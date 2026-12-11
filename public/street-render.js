import * as T from './vendor/three.js';
import {vehicleParts, advertisement, cloudShapes, cloudArtwork, cloudPosition, flightPosition, airplaneFaces} from './traffic-art.js';

function groundBuffers(){
  return {p:[],uv:[]};
}
function landTriangle(out,a,b,c,height,lift,depth=0){
  const d=(p,q)=>(p[0]-q[0])**2+(p[1]-q[1])**2;
  let ab=d(a,b),bc=d(b,c),ca=d(c,a);
  if(Math.max(ab,bc,ca)>160&&depth<10){
    if(bc>ab&&bc>=ca){[a,b,c]=[b,c,a];}else if(ca>ab&&ca>bc){[a,b,c]=[c,a,b];}
    const mid=[(a[0]+b[0])/2,(a[1]+b[1])/2];
    landTriangle(out,a,mid,c,height,lift,depth+1);landTriangle(out,mid,b,c,height,lift,depth+1);return;
  }
  for(const [x,z] of [a,b,c]){out.p.push(x,height(x,z)+lift,z);out.uv.push(x/2.3,z/2.3);}
}
function streetTexture(tile){
  const c=document.createElement('canvas');c.width=c.height=64;const d=c.getContext('2d');
  d.fillStyle=tile?'#c5beb4':'#6b7276';d.fillRect(0,0,64,64);
  let seed=41;for(let j=0;j<250;j++){seed=(seed*1664525+1013904223)>>>0;const x=seed%64,y=(seed>>>11)%64;d.fillStyle=j%2?'#ffffff0c':'#0b13220c';d.fillRect(x,y,1.5,1);}
  if(tile){d.strokeStyle='#a6a59f';d.lineWidth=1.1;for(let j=0;j<=4;j++){d.beginPath();d.moveTo(0,j*16);d.lineTo(64,j*16);d.stroke();for(let i=0;i<=2;i++){const x=j%2?16+i*32:i*32;d.beginPath();d.moveTo(x,j*16);d.lineTo(x,j*16+16);d.stroke();}}}
  const tex=new T.CanvasTexture(c);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.colorSpace=T.SRGBColorSpace;return tex;
}
function renderBuffer(scene,buf,material){
  if(!buf.p.length)return;
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(buf.p,3));
  if(buf.uv?.length)g.setAttribute('uv',new T.Float32BufferAttribute(buf.uv,2));scene.add(new T.Mesh(g,material));
}
export function addSurfaces(scene,st){
  const buffers={road:groundBuffers(),sidewalk:groundBuffers(),plaza:groundBuffers(),alley:groundBuffers(),seibuRoad:groundBuffers(),seibuWalk:groundBuffers(),mark:groundBuffers(),line:groundBuffers(),tactile:groundBuffers(),crossEdge:groundBuffers(),curb:groundBuffers()};
  const H=(x,z)=>st.heightAt(x,z);
  for(const s of st.surfaces){
    const kind=s.renderKind||s.kind;
    if(!buffers[kind]||s.poly.length<3)continue;
    const ring=pts=>pts.map(([x,z])=>new T.Vector2(x,z));
    const contour=ring(s.poly),holes=(s.holes||[]).map(ring);
    const tris=T.ShapeUtils.triangulateShape(contour,holes),pts=contour.concat(...holes).map(v=>[v.x,v.y]);
    for(const [i,j,k] of tris)landTriangle(buffers[kind],pts[i],pts[j],pts[k],H,{road:.018,seibuRoad:.095,seibuWalk:.108}[kind]??.085);
  }
  function stripe(out,x,z,dx,dz,w,l,lift){
    const pts=[];for(const [along,across] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
      pts.push([x+dx*along*l/2+dz*across*w/2,z+dz*along*l/2-dx*across*w/2]);
    }
    landTriangle(out,pts[0],pts[1],pts[2],H,lift);landTriangle(out,pts[0],pts[2],pts[3],H,lift);
  }
  for(const c of st.crossings){
    const dx=c.b[0]-c.a[0],dz=c.b[1]-c.a[1],l=Math.hypot(dx,dz);
    if(l<1)continue;
    for(let p=.55;p<l-.25;p+=1.16)stripe(buffers.mark,c.a[0]+dx*p/l,c.a[1]+dz*p/l,dx/l,dz/l,c.width,.57,.115);
  }
  for(const {a,b,width} of st.playableCrossings){
    const dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz),ux=dx/length,uz=dz/length;
    for(const end of [a,b])stripe(buffers.tactile,...end,ux,uz,width,.64,.149);
    for(const side of [-1,1])stripe(buffers.crossEdge,(a[0]+b[0])/2+uz*side*width*.51,(a[1]+b[1])/2-ux*side*width*.51,ux,uz,.14,length,.143);
  }
  for(const {a,b} of st.curbMarks)stripe(buffers.curb,(a[0]+b[0])/2,(a[1]+b[1])/2,(b[0]-a[0])/1.45,(b[1]-a[1])/1.45,.14,1.45,.13);
  for(const r of st.vehicleLines){
    if(r.width<6)continue;
    for(let i=1;i<r.points.length;i++){
      const a=r.points[i-1],b=r.points[i],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);
      for(let t=4;t<l-2;t+=9){
        const x=a[0]+dx*t/l,z=a[1]+dz*t/l;
        if(st.surfaceAt(x,z)!=='road')continue;
        stripe(buffers.line,x,z,dx/l,dz/l,.12,2.8,.095);
      }
    }
  }
  const basic=o=>new T.MeshBasicMaterial({...o,side:T.DoubleSide});
  const asphalt=streetTexture(false),tiles=streetTexture(true);
  renderBuffer(scene,buffers.road,basic({map:asphalt}));
  renderBuffer(scene,buffers.sidewalk,basic({map:tiles}));renderBuffer(scene,buffers.plaza,basic({map:tiles,color:0xebdfd0}));renderBuffer(scene,buffers.alley,basic({map:tiles,color:0xd3ab9b}));
  renderBuffer(scene,buffers.seibuRoad,basic({map:asphalt}));
  renderBuffer(scene,buffers.seibuWalk,basic({map:tiles}));
  renderBuffer(scene,buffers.mark,basic({color:'#f0ecde'}));renderBuffer(scene,buffers.line,basic({color:'#e4dbc3'}));
  renderBuffer(scene,buffers.tactile,basic({color:'#e7ad4e'}));
  renderBuffer(scene,buffers.crossEdge,basic({color:'#88bdab'}));
  renderBuffer(scene,buffers.curb,basic({color:'#d7b59e'}));
  const ground=groundBuffers();
  for(let z=-360;z<155;z+=10)for(let x=-300;x<230;x+=10){
    const a=[x,z],b=[x+10,z],c=[x+10,z+10],d=[x,z+10];
    for(const pt of [a,b,c,a,c,d])ground.p.push(pt[0],H(...pt)-.46,pt[1]);
  }
  renderBuffer(scene,ground,basic({color:'#beb5a7'}));
}
export function addLandmarks(scene,lm){
  if(!lm)return;
  const byPaint=new Map();
  for(const face of lm.faces){
    if(face.pts.length<3)continue;
    const key=face.texture||face.color;
    if(!byPaint.has(key))byPaint.set(key,{p:[],uv:[],tex:face.texture,color:face.color});
    const buf=byPaint.get(key),defaults=[[0,0],[1,0],[1,1],[0,1]];
    for(let j=1;j<face.pts.length-1;j++)for(const k of [0,j,j+1]){
      buf.p.push(...face.pts[k]);buf.uv.push(...(face.uv?.[k]||defaults[k%4]));
    }
  }
  for(const b of byPaint.values()){
    const tex=b.tex?new T.CanvasTexture(b.tex):null;if(tex){tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;}
    renderBuffer(scene,b,new T.MeshBasicMaterial({map:tex,color:tex?'#ffffff':b.color,side:T.DoubleSide}));
  }
}
export function createTrafficModels(scene,traffic){
  const d=new T.Object3D(),cars=traffic.cars,signals=traffic.signals;
  const parts=cars.map(vehicleParts);
  const capacity=parts.reduce((total,list)=>total+list.length,0)+signals.length*6;
  const mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial(),Math.max(1,capacity));
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.frustumCulled=false;scene.add(mesh);
  const paint=new Map(),getColor=s=>{if(!paint.has(s))paint.set(s,new T.Color(s));return paint.get(s);};
  const advertCars=cars.filter(car=>car.kind==='advert'), posters=[];
  if(advertCars.length){
    const texture=new T.CanvasTexture(advertisement());texture.colorSpace=T.SRGBColorSpace;
    const material=new T.MeshBasicMaterial({map:texture});
    for(const car of advertCars){
      const group=new T.Group();
      for(const side of [-1,1]){
        const poster=new T.Mesh(new T.PlaneGeometry(car.length*.655,2.56),material);
        poster.rotation.y=side*Math.PI/2;
        poster.position.set(side*(car.width/2+.02),1.88,-car.length*.08);group.add(poster);
      }
      scene.add(group);posters.push(group);
    }
  }
  const drawSky=createSkyModels(scene);
  function draw(camera){
    let idx=0;
    function part(obj,x,y,z,w,h,l,color){
      const cs=Math.cos(obj.yaw),sn=Math.sin(obj.yaw);
      d.position.set(obj.x+x*cs+z*sn,obj.y+.025+y,obj.z+z*cs-x*sn);d.rotation.set(0,obj.yaw,0);d.scale.set(w,h,l);d.updateMatrix();
      mesh.setMatrixAt(idx,d.matrix);mesh.setColorAt(idx++,getColor(color));
    }
    for(const [i,car] of cars.entries())for(const item of parts[i])part(car,...item);
    for(const [i,car] of advertCars.entries()){
      const group=posters[i];group.position.set(car.x,car.y+.025,car.z);group.rotation.y=car.yaw;
    }
    drawSky(traffic.elapsed,camera);
    for(const s of signals){
      part(s,0,1.45,0,.105,2.9,.105,'#526266');part(s,0,2.65,0,.40,.83,.22,'#39484d');
      for(const face of [-1,1]){
        part(s,0,2.85,.13*face,.22,.23,.03,s.walk?'#523f3d':'#ff5f55');
        part(s,0,2.46,.13*face,.22,.23,.03,s.walk?'#54ffb0':'#35594d');
      }
    }
    mesh.count=idx;mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
  }
  draw();return draw;
}

function createSkyModels(scene){
  const sky=new T.Mesh(new T.SphereGeometry(390,28,18),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,fog:false,
    vertexShader:`varying vec3 direction;void main(){direction=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader:`varying vec3 direction;void main(){
      vec3 ray=normalize(direction);
      float high=smoothstep(-.06,.73,ray.y);
      vec3 skyColor=mix(vec3(.78,.92,.94),vec3(.24,.65,.88),high);
      float sun=pow(max(0.0,dot(ray,normalize(vec3(.70,.55,-.30)))),12.0);
      gl_FragColor=vec4(mix(skyColor,vec3(1.0,.965,.83),sun*.33),1.0);
    }`
  }));
  sky.renderOrder=-50;sky.frustumCulled=false;scene.add(sky);
  const materials=cloudArtwork().map(canvas=>{
    const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
    return new T.SpriteMaterial({map:texture,depthWrite:false,fog:false,transparent:true});
  });
  const clouds=cloudShapes.map(({size,style})=>{
    const cloud=new T.Sprite(materials[style]);
    cloud.scale.set(size,size*.457,1);scene.add(cloud);return cloud;
  });
  const plane=new T.Group();
  for(const {paint,vertices} of airplaneFaces){
    const buf={p:[]};
    for(let i=1;i<vertices.length-1;i++){
      for(const [x,y,z] of [vertices[0],vertices[i],vertices[i+1]])buf.p.push(-x,y,z);
    }
    renderBuffer(plane,buf,new T.MeshBasicMaterial({color:paint,side:T.DoubleSide,fog:false}));
  }
  scene.add(plane);
  return (seconds,camera)=>{
    if(camera)sky.position.copy(camera.position);
    for(const [i,cloud] of clouds.entries())cloud.position.set(...cloudPosition(i,seconds));
    plane.position.set(...flightPosition(seconds));
  };
}
