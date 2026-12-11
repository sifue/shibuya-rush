import * as T from './vendor/three.js';
import {seeded} from './scenery.js';
const coats=['#d36b52','#9974a5','#62a48b','#eca64f','#5a9aaa','#ca8081','#edbd6a','#e0a36d','#57a4ba','#5d916c','#a54c63','#efbaa1','#bf8a8b','#53617f','#d98766','#a5a980','#6685a1','#e0cda6','#ac728e','#718553'];
const skins=['#efd0ac','#d8ab85','#a97958','#f2c6a1','#b98765'];
const hair=['#483830','#342827','#725344','#39333b','#9b7353'];
const pants=['#574b4c','#59645f','#3c3e3c','#675350','#9c907a'];
const rng=seeded(1033);
function one(a){return a[Math.floor(rng()*a.length)];}
export function pedestrians(scene,city,streets,vehicles) {
  const traffic=city.edges.map(([a,b,w],i)=>({a,b,w,i,len:Math.hypot(city.nodes[a][0]-city.nodes[b][0],city.nodes[a][1]-city.nodes[b][1]),density:0}));
  // Sample the pavement width, since the centreline can sit well away from one curb.
  for(const e of traffic){
    const [ax,az]=city.nodes[e.a],[bx,bz]=city.nodes[e.b];
    const nx=(bz-az)/e.len,nz=(ax-bx)/e.len;
    const samples=Math.max(2,Math.ceil(e.len/1.8)),limit=Math.min(4.8,e.w*.85+.65);
    e.shoulders=Array.from({length:samples+1},(_,i)=>{
      const t=i/samples,x=ax+(bx-ax)*t,z=az+(bz-az)*t;
      return [1,-1].map(sign=>{
        let setback=.25;
        for(let span=.25;span<=limit;span+=.25){
          const xx=x+nx*span*sign,zz=z+nz*span*sign;
          if(!streets.walkable(xx,zz)||streets.surfaceAt(xx,zz)==='crossing')break;
          setback=span;
        }
        return Math.max(.12,setback-.28);
      });
    });
  }
  const neighbors=city.nodes.map(()=>[]);for(const e of traffic){neighbors[e.a].push(e);neighbors[e.b].push(e);}
  const [startX,startZ]=city.nodes[city.start];
  const inStart=(x,z)=>Math.hypot(x-startX,z-startZ)<7.2;
  // Route each commuter to the Hachikō approach or to a distinct shopping street.
  const destinations=[[startX,startZ],[-77,-45],[-42,-133],city.nodes[city.goal]];
  const hubs=destinations.map(([x,z])=>city.nodes.reduce((best,[nx,nz],id)=>{
    const dist=Math.hypot(x-nx,z-nz);
    return neighbors[id].length&&!inStart(nx,nz)&&dist<best.dist?{id,dist}:best;
  },{id:city.start,dist:Infinity}).id);
  const distances=hubs.map(hub=>{
    const cost=city.nodes.map(()=>Infinity),unvisited=new Set(city.nodes.keys());
    cost[hub]=0;
    while(unvisited.size){
      let node=-1,min=Infinity;
      for(const candidate of unvisited)if(cost[candidate]<min){node=candidate;min=cost[candidate];}
      if(node<0)break;
      unvisited.delete(node);
      for(const edge of neighbors[node]){
        const next=edge.a===node?edge.b:edge.a;
        // Prefer routes which leave the initial waiting area clear.
        if(inStart(...city.nodes[next]))continue;
        cost[next]=Math.min(cost[next],min+edge.len);
      }
    }
    return cost;
  });
  const crowd=[],companions=[];
  function setTrip(p,node){
    const hub=p.toStation?0:p.hub;
    const cost=distances[hub];
    const choices=neighbors[node].filter(edge=>cost[edge.a===node?edge.b:edge.a]<cost[node]);
    if(!choices.length)return false;
    p.edge=choices.reduce((best,edge)=>{
      const score=e=>e.len+cost[e.a===node?e.b:e.a];
      return score(edge)<score(best)?edge:best;
    });
    p.dir=p.edge.a===node?1:-1;p.t=p.dir===1?0:1;
    return true;
  }
  function person(edge,t,type='walker',offset=0) {
    const age=type==='walker'?rng():1;
    const profile=age<.12?'child':age<.25?'senior':'adult';
    const scale=profile==='child'?.64+rng()*.15:profile==='senior'?.85+rng()*.08:type==='tall'?1.17:type==='bump'?1.10:.94+rng()*.13;
    const person={edge,t,profile,shape:.85+rng()*.30,speed:type==='couple'?0:type==='row'?.74:profile==='senior'?.58+rng()*.27:.90+rng()*.65,dir:rng()<.5?-1:1,offset,scale,style:Math.floor(rng()*6),skin:one(skins),hair:one(hair),coat:one(coats),pants:one(pants),bag:one(['#bd7957','#4a5965','#b8a176','#8a6562']),phase:rng()*6.28,type,x:0,z:0,yaw:0,away:0,close:false,scored:false};
    if(profile==='senior'){person.hair=one(['#adaba3','#c0b7a8','#8f857e']);person.style=6;}
    if(profile==='child'){person.style=7;person.bag=one(['#d89061','#b96e58','#758d79']);}
    if(type==='tissue')person.coat='#789e93';if(type==='catch')person.coat='#59414a';if(type==='bump')person.coat='#7d685a';
    return person;
  }
  function position(p){
    const e=p.edge,[ax,az]=e.points?.[0]||city.nodes[e.a],[bx,bz]=e.points?.[1]||city.nodes[e.b],dx=(bx-ax)/e.len,dz=(bz-az)/e.len;
    const baseX=ax+(bx-ax)*p.t,baseZ=az+(bz-az)*p.t;
    const merge=e.points?1:Math.min(1,Math.min(p.t,1-p.t)*e.len/2.4);
    let offset=p.offset;
    if(p.shoulder&&e.shoulders){
      const index=Math.max(0,Math.min(e.shoulders.length-1,p.t*(e.shoulders.length-1)));
      const left=Math.floor(index),right=Math.ceil(index),side=p.dir>0?0:1;
      const width=e.shoulders[left][side]+(e.shoulders[right][side]-e.shoulders[left][side])*(index-left);
      offset=width*p.shoulder;
    }
    let lane=(Math.cos(p.phase)*.055+offset*p.dir)*merge;
    let found=false;
    for(let attempt=0;attempt<6;attempt++){
      const x=baseX+dz*lane,z=baseZ-dx*lane;
      if(streets.walkable(x,z)){p.x=x;p.z=z;found=true;break;}
      lane=attempt<4?lane*.48:0;
    }
    p.y=streets.heightAt(p.x,p.z);p.yaw=Math.atan2(dx*p.dir,dz*p.dir);return found;
  }
  for(const e of traffic){
    const [x,z]=city.nodes[e.a],nearStation=Math.hypot(x-startX,z-startZ)<67;
    const nearCinema=Math.hypot(x-city.nodes[city.goal][0],z-city.nodes[city.goal][1])<38;
    const dense=nearStation||nearCinema||e.i%5===0;
    const mall=streets.centerMainNodes.has(e.a)&&streets.centerMainNodes.has(e.b);
    const eachWay=Math.max(1,Math.min(3,Math.floor(e.w/1.55)));
    for(const heading of [1,-1]){
      // Looser spaces follow a few close rows, and the other direction is staggered.
      const stagger=(e.i*.618+(heading<0?.42:0))%1;
      for(let row=0,along=.34+stagger*(dense?1.64:2.85);along<e.len-.42;row++){
        for(let lane=0;lane<eachWay;lane++){
          const outer=lane===eachWay-1;
          if(rng()<(outer?.11:dense?.21:.30))continue;
          const depth=(along+rng()*.37)/e.len,t=heading>0?depth:1-depth;
          const offset=mall&&lane===0?.18+rng()*.47:.32+lane*.65;
          const p=person(e,t,rng()<.11?'tall':'walker',offset);
          p.hub=1+(e.i+row)%3;p.wait=0;p.column=lane;
          if(outer)p.shoulder=.88+rng()*.12;
          const cost=distances[p.hub];
          p.toStation=heading===1?cost[e.a]<cost[e.b]:cost[e.b]<cost[e.a];
          p.dir=heading;
          if(dense)p.speed*=.79+rng()*.11;
          if(position(p))crowd.push(p);
        }
        along+=dense?(row%3===2?3.02:1.14):(row%2?4.11:2.40);
      }
    }
  }
  const groupStyles={
    couple:[[1,'#b96e57'],[4,'#deb589']],
    men:[[2,'#849183'],[3,'#717d87'],[1,'#d6ad76']],
    women:[[4,'#ba7764'],[0,'#a37d81'],[5,'#95a184']],
  };
  function groupPosition(member){
    const p=member.leader;
    member.edge=p.edge;member.dir=p.dir;
    member.t=Math.max(.01,Math.min(.99,p.t-member.follow*p.dir/p.edge.len));
    member.offset=Math.max(-p.edge.w*.39,Math.min(p.edge.w*.39,p.offset+member.spread*Math.min(1,p.edge.w/3.1)));
    return position(member);
  }
  let groupIndex=0;
  const centerNodes=new Set(city.centerRoute);
  for(const e of traffic){
    const center=centerNodes.has(e.a)&&centerNodes.has(e.b);
    if(e.len<(center?6:8)||e.w<(center?2.65:3.05)||(!center&&e.i%4===1))continue;
    const kind=['couple','men','women'][groupIndex++%3];
    const styles=groupStyles[kind],group=styles.map(([style,coat],i)=>{
      const p=person(e,.35+(e.i%4)*.085,'row');
      p.style=style;p.coat=coat;p.group=kind;p.hub=1+e.i%3;p.toStation=e.i%2===0;p.wait=0;
      p.speed=kind==='couple'?1.06:1.15;p.spread=(i-(styles.length-1)/2)*.71;p.follow=i===2?.15:.07;
      return p;
    });
    const [leader,...others]=group;
    const cost=distances[leader.toStation?0:leader.hub];
    leader.dir=cost[e.a]>cost[e.b]?1:-1;
    leader.offset=leader.spread+.15;
    if(!position(leader)||inStart(leader.x,leader.z))continue;
    for(const member of others){
      member.leader=leader;member.spread-=leader.spread;
      if(groupPosition(member)&&!inStart(member.x,member.z)){companions.push(member);crowd.push(member);}
    }
    crowd.push(leader);
  }
  // Queues build at both curbs instead of spawning a column across a red light.
  for(const walk of streets.openingCrossings){
    const l=Math.hypot(walk.a[0]-walk.b[0],walk.a[1]-walk.b[1]);
    const edge={points:[walk.a,walk.b],len:l,w:walk.width,density:0};
    for(const dir of [1,-1])for(let row=0;row<4;row++)for(let column=0;column<4;column++){
      if(column>0&&column<3&&(row+column+(dir>0?1:0))%4===0)continue;
      const t=(.45+row*.87+(row>=2?.8:0))/l;
      const p=person(edge,dir===1?t:1-t,'walker',.42+column*(walk.width/2-.76)/3);
      p.dir=dir;p.column=column;p.wait=0;p.queued=true;
      if(position(p))crowd.push(p);
    }
  }
  const specials=[];
  // Omit station-side slots in the waiting area; keep the rest of the scramble populated.
  for(let i=crowd.length-1;i>=0;i--)if(inStart(crowd[i].x,crowd[i].z))crowd.splice(i,1);
  for(const p of crowd)p.initial={t:p.t,dir:p.dir,edge:p.edge,offset:p.offset,phase:p.phase,x:p.x,z:p.z,yaw:p.yaw,toStation:p.toStation,wait:p.wait,queued:p.queued};
  function reset(){
    specials.length=0;for(const p of crowd){
      Object.assign(p,p.initial,{close:false,scored:false,contacted:false,away:0});position(p);
    }
  }
  function spawn(type,x,z,yaw,randSide) {
    const p=person(traffic[0],0,type);p.yaw=yaw+Math.PI;p.x=x;p.z=z;p.spawnX=x;p.spawnZ=z;p.life=0;p.side=randSide;p.moveYaw=yaw;p.y=streets.heightAt(x,z);p.special=true;specials.push(p);return p;
  }
  let updateNumber=0;
  function update(dt,px=startX,pz=startZ){
    const current=updateNumber++%4,lanes=new Map();
    traffic.forEach(e=>e.density=0);
    for(const p of crowd){
      if(!p.edge.points)p.edge.density++;
      p.gap=Infinity;
      if(p.leader||p.away||p.column===undefined||(p.x-px)**2+(p.z-pz)**2>60**2)continue;
      if(!lanes.has(p.edge))lanes.set(p.edge,[]);
      const slots=lanes.get(p.edge),slot=p.column+(p.dir>0?0:6);
      (slots[slot]??=[]).push(p);
    }
    for(const slots of lanes.values())for(const line of slots){
      if(!line)continue;
      line.sort((a,b)=>(a.t-b.t)*a.dir);
      for(let i=0;i<line.length-1;i++)line[i].gap=Math.abs(line[i+1].t-line[i].t)*line[i].edge.len;
    }
    for(const [index,p] of crowd.entries()){
      p.away=Math.max(0,p.away-dt);
      if(p.leader)continue;
      const distant=(p.x-px)**2+(p.z-pz)**2>62**2;
      if(distant&&index%4!==current)continue;
      const step=distant?dt*4:dt;
      if(!p.speed||p.away){p.walking=false;continue;}
      p.wait=Math.max(0,p.wait-dt);
      if(p.wait>0){p.walking=false;continue;}
      const before={t:p.t,x:p.x,z:p.z,edge:p.edge,dir:p.dir,yaw:p.yaw};
      const endsAt=p.dir>0?1:0;
      if(p.queued&&!vehicles.walk){p.walking=false;continue;}
      const pace=Math.max(.06,Math.min(1,(p.gap-.51)/.84));
      p.t+=p.speed*p.dir*step*pace/p.edge.len;
      if(p.queued)p.queued=false;
      if(p.t<0||p.t>1){
        p.t=endsAt;
        if(p.edge.points){
          if(vehicles.walk){p.dir=-p.dir;p.wait=2.2+p.offset*.42;p.queued=true;}
        }else{
          const node=endsAt===0?p.edge.a:p.edge.b;
          if(!setTrip(p,node)){
            p.toStation=!p.toStation;
            if(!setTrip(p,node))p.dir=-p.dir;
            p.wait=.35+Math.abs(p.offset)*.22;
          }
          if(p.edge!==before.edge){p.scored=false;p.close=false;p.contacted=false;}
        }
      }
      const onCrossing=!vehicles.walk&&streets.surfaceAt(p.x,p.z)==='crossing';
      const placed=position(p),intoStart=inStart(p.x,p.z);
      if(!placed||intoStart||(!vehicles.walk&&!onCrossing&&streets.surfaceAt(p.x,p.z)==='crossing')){
        Object.assign(p,before);
        p.y=streets.heightAt(p.x,p.z);
        p.walking=false;
        if(intoStart&&!p.edge.points){p.dir=-p.dir;p.toStation=false;}
        continue;
      }
      p.walking=Math.hypot(p.x-before.x,p.z-before.z)>.001;
      if(p.walking)p.phase+=step*pace*(p.profile==='child'?9:p.speed*6.7);
    }
    for(const member of companions){
      const movedEdge=member.edge!==member.leader.edge;
      if(movedEdge){member.scored=false;member.close=false;member.contacted=false;}
      member.walking=member.leader.walking&&!member.away;
      if(member.walking)member.phase+=dt*7;
      if(!member.away)groupPosition(member);
    }
    for(let i=specials.length-1;i>=0;i--){
      const p=specials[i];p.life+=dt;p.phase+=dt*9;p.away=Math.max(0,p.away-dt);
      if(p.target && !p.scored && !p.away){
        const dx=p.target[0]-p.x,dz=p.target[1]-p.z,len=Math.hypot(dx,dz);
        p.walking=len>.35;
        if(p.walking){
          const stride=Math.min(len,dt*2.0),x=p.x+dx/len*stride,z=p.z+dz/len*stride;
          if(streets.walkable(x,z)){p.x=x;p.z=z;p.yaw=Math.atan2(dx,dz);}
        }
        p.y=streets.heightAt(p.x,p.z);
        if(p.life>11)specials.splice(i,1);
        continue;
      }
      if(p.target){if(p.away===0)specials.splice(i,1);continue;}
      const side=p.side*Math.max(0,1-p.life/(p.type==='catch'?1.15:1.6));
      let offset=side;for(let attempt=0;attempt<5;attempt++){
        const x=p.spawnX+Math.cos(p.moveYaw)*offset,z=p.spawnZ-Math.sin(p.moveYaw)*offset;
        if(streets.walkable(x,z)){p.x=x;p.z=z;break;}offset=attempt<3?offset*.48:0;
      }
      p.y=streets.heightAt(p.x,p.z);
      if(p.life>(p.target?11:5))specials.splice(i,1);
    }
  }
  const cap=250, dummy=new T.Object3D(),colors=new Map();
  const mats=new T.MeshLambertMaterial({flatShading:true});
  const body=new T.InstancedMesh(new T.BoxGeometry(),mats,cap*35);
  const round=new T.InstancedMesh(new T.CylinderGeometry(.5,.5,1,7),mats,cap*7);
  const shadow=new T.InstancedMesh(new T.CircleGeometry(1,10),new T.MeshBasicMaterial({color:0x40505d,transparent:true,opacity:.25,depthWrite:false}),cap);
  for(const m of [body,round,shadow]){m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.frustumCulled=false;scene.add(m);}
  const ink=new T.MeshBasicMaterial({color:0xff273f,side:T.BackSide});
  const warningBox=new T.InstancedMesh(body.geometry,ink,140),warningRound=new T.InstancedMesh(round.geometry,ink,52);
  for(const m of [warningBox,warningRound]){m.frustumCulled=false;m.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(m);}
  let bi=0,ri=0,si=0,wi=0,wri=0;
  const color=s=>{if(!colors.has(s))colors.set(s,new T.Color(s));return colors.get(s);};
  function draw(list,px,pz,yaw){
    bi=ri=si=wi=wri=0;
    const fx=Math.sin(yaw),fz=Math.cos(yaw);
    const nearby=list.filter(p=>{
      const dx=p.x-px,dz=p.z-pz;
      return dx*dx+dz*dz<90**2 && dx*fx+dz*fz>-3;
    });
    if(nearby.length>cap)nearby.sort((a,b)=>(a.x-px)**2+(a.z-pz)**2-((b.x-px)**2+(b.z-pz)**2));
    for(let i=0;i<Math.min(nearby.length,cap);i++){
      const p=nearby[i],s=p.scale,sn=Math.sin(p.yaw),cs=Math.cos(p.yaw),wave=p.walking?Math.sin(p.phase):0;
      const hop=p.away?Math.sin((1-p.away/1.1)*Math.PI)*1.4:0,side=p.away?(1-p.away/1.1)*2.4:0;
      const rootX=p.x+cs*side,rootZ=p.z-sn*side,baseY=(p.y||0)+.09;
      const part=(x,y,z,w,h,d,cl,rot=0,rounded=false)=>{
        const obj=rounded?round:body,idx=rounded?ri++:bi++;
        dummy.position.set(rootX+(x*p.shape*cs+z*sn)*s,baseY+hop+y*s,rootZ+(-x*p.shape*sn+z*cs)*s);dummy.scale.set(w*s*p.shape,h*s,d*s);
        dummy.rotation.order='YXZ';dummy.rotation.set(rot,p.yaw,p.away?-.2:0,'YXZ');dummy.updateMatrix();
        obj.setMatrixAt(idx,dummy.matrix);obj.setColorAt(idx,color(cl));
        if(p.special && w>.09 && h>.09){
          const halo=rounded?warningRound:warningBox,oi=rounded?wri++:wi++;
          dummy.scale.addScalar(.052);dummy.updateMatrix();halo.setMatrixAt(oi,dummy.matrix);
        }
      };
      dummy.position.set(rootX,baseY+.025,rootZ);dummy.scale.set(.37*s,.25*s,1);dummy.rotation.set(-Math.PI/2,0,p.yaw,'XYZ');dummy.updateMatrix();shadow.setMatrixAt(si++,dummy.matrix);
      const bob=Math.abs(wave)*.025;
      for(const sign of [-1,1]){
        const swing=wave*sign*(p.profile==='senior'?.19:.36);
        const hip=.72+bob,length=.65,down=Math.cos(swing)*length,forward=-Math.sin(swing)*length;
        part(sign*.115,hip-down/2,forward/2,.175,length+.05,.19,p.pants,swing);
        part(sign*.115,hip-down+.007,forward+.055,.20,.14,.29,p.profile==='child'?'#efe2c5':'#3f3739');

      }
      part(0,1.00+bob,0,.48,.60,.29,p.coat);
      if(p.style%3===0)part(0,1.02+bob,.151,.34,.07,.022,'#f7d38d');
      if(p.style%3===1)part(.13,1.13+bob,.154,.065,.065,.025,'#cbe0c1');
      if(p.style%3===2)part(-.12,1.11+bob,.154,.11,.115,.023,'#efd2af');
      part(0,.73+bob,0,.45,.12,.27,p.style===1?p.bag:p.coat);
      part(0,1.345+bob,.012,.16,.15,.16,p.skin,0,true);
      part(0,1.52+bob,0,.349,.315,.305,p.skin,0,true);
      part(0,1.659+bob,-.015,.342,.145,.317,p.hair,0,true);
      part(0,1.552+bob,-.12,.304,.205,.115,p.hair);
      if(p.style===0||p.style===4){part(0,1.44+bob,-.14,.32,.24,.12,p.hair);part(-.133,1.52+bob,.01,.065,.20,.17,p.hair);}
      if(p.style===2){part(0,1.717+bob,0,.365,.10,.35,p.coat,0,true);part(0,1.675+bob,.15,.32,.036,.18,p.coat);}
      if(p.style===3){part(0,1.55+bob,.14,.27,.04,.025,'#343942');}
      else for(const sign of [-1,1])part(sign*.074,1.55+bob,.141,.025,.031,.019,'#584a46');
      if(p.style%2===0||p.profile==='child'){
        part(0,1.037+bob,-.179,.34,.37,.19,p.bag);
        for(const sign of [-1,1])part(sign*.133,1.14+bob,.147,.038,.29,.035,p.bag);
      }
      if(p.profile==='senior'){
        part(0,1.55+bob,.142,.29,.045,.027,'#5a5149');
        part(.33,.41,.18,.045,.72,.045,'#795d48',-.13);
        part(.33,.77,.19,.095,.05,.055,'#795d48');
      }
      if(p.profile==='child'){
        part(0,1.66+bob,0,.38,.13,.335,p.coat,0,true);
        part(0,1.62+bob,.16,.31,.032,.19,p.coat);
      }
      if(p.style===5)part(0,1.279+bob,.037,.53,.10,.31,p.bag);
      for(const sign of [-1,1]){
        const reach=p.special && sign===1 && (p.type==='catch'||p.type==='tissue'),step=wave*sign*.10;
        part(sign*.283,1.11+bob,reach?.14:-step*.5,.145,.30,.16,p.coat,reach?-.94:-step*2);
        part(sign*.288,.912+bob+(reach?.18:0),reach?.32:-step,.12,.19,.13,p.skin,reach?-1.17:-step*2);
        if(reach && p.type==='tissue')part(sign*.29,1.10,.43,.16,.06,.12,'#f4e4e1');
      }
      if(p.special && p.type==='vape'){
        part(.29,1.17,.22,.035,.12,.03,'#ece6d6');
        for(let n=0;n<3;n++)part(.25+n*.06,1.52+n*.13+Math.sin(p.life*4+n)*.04,.24+n*.09,.11+n*.04,.105,.12+n*.04,'#d8e3e2',0,true);
      }
    }
    for(const [m,n] of [[body,bi],[round,ri],[shadow,si],[warningBox,wi],[warningRound,wri]]){m.count=n;m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;}
  }
  return {crowd,specials,traffic,neighbors,spawn,update,draw,reset};
}
