// 車道中心線に沿って左側通行。停止線の位置は横断歩道と車線の交点から求める。
const shades=['#ffe1a6','#d35a42','#4d9ca6','#eda33f','#594865','#79ad86','#cb7960'];
function buildLane(points,offset){
  const lane=[],lengths=[0];
  for(let i=0;i<points.length;i++){
    const before=points[Math.max(0,i-1)],after=points[Math.min(points.length-1,i+1)];
    const dx=after[0]-before[0],dz=after[1]-before[1],len=Math.hypot(dx,dz)||1;
    const pt=[points[i][0]+offset*dz/len,points[i][1]-offset*dx/len];
    if(lane.length){const prev=lane[lane.length-1],len=Math.hypot(prev[0]-pt[0],prev[1]-pt[1]);if(len<.1)continue;lengths.push(lengths[lengths.length-1]+len);}
    lane.push(pt);
  }
  return {points:lane,lengths,total:lengths[lengths.length-1]};
}
function lanePoint(lane,s){
  const i=Math.min(lane.points.length-2,Math.max(0,lane.lengths.findIndex((d,n)=>n>0&&d>=s)-1));
  const a=lane.points[i],b=lane.points[i+1],len=lane.lengths[i+1]-lane.lengths[i],t=(s-lane.lengths[i])/len;
  const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len;
  return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,dx,dz];
}
function pose(car,streets){
  const [x,z,dx,dz]=lanePoint(car.lane,car.s);
  car.x=x;car.z=z;car.y=streets.heightAt(x,z);car.yaw=Math.atan2(dx,dz);
}
function crossingZones(lane,streets){
  const zones=[];
  for(let s=.25;s<lane.total;s+=.4){
    const [x,z,dx,dz]=lanePoint(lane,s);
    if(![-1.4,0,1.4].some(offset=>streets.isCrosswalk(x+dz*offset,z-dx*offset)))continue;
    const previous=zones.at(-1);
    if(previous&&s-previous.end<11)previous.end=s;
    else zones.push({start:s,end:s});
  }
  return zones.filter(z=>z.end-z.start>.45).map(z=>({start:Math.max(.2,z.start-1.65),end:Math.min(lane.total,z.end+1.4)}));
}
export function createTraffic(streets){
  const cars=[],signals=[],lanes=[];
  for(const r of streets.vehicleLines){
    if(r.points.length<2)continue;
    const dirs=r.oneWay?[r.points]:[r.points,[...r.points].reverse()];
    for(const points of dirs){
      const lane=buildLane(points,r.laneOffset??(r.oneWay?0:Math.min(2.6,r.width*.22)));
      if(lane.total<15)continue;
      lane.cars=[];lanes.push(lane);
      lane.zones=crossingZones(lane,streets);
      const n=Math.min(16,Math.max(1,Math.floor(lane.total/23)));
      for(let j=0;j<n;j++){
        const serial=cars.length,openingTruck=lanes.length===3&&j===Math.floor(n*.60);
        const origin=lanes.length===3?Math.min(206,lane.total*.60)-Math.floor(n*.60)*lane.total/n:lane.total*.18/n;
        const kind=openingTruck||(lanes.length===6&&j===2)?'advert':serial%9===3?'van':serial%5===1?'taxi':'sedan';
        const car={lane,s:origin+j*lane.total/n,speed:6.3+serial%4*.48,velocity:0,
          kind,length:kind==='advert'?8.8:kind==='van'?5.1:4.2,width:kind==='advert'?2.38:kind==='van'?1.9:1.76,height:kind==='advert'?3.39:kind==='van'?2.15:1.49,
          color:kind==='advert'?'#d76947':kind==='taxi'?'#503b56':shades[serial%shades.length]};
        car.initialS=car.s;pose(car,streets);cars.push(car);lane.cars.push(car);
      }
    }
  }
  for(const cross of streets.crossings){
    const dx=cross.b[0]-cross.a[0],dz=cross.b[1]-cross.a[1],len=Math.hypot(dx,dz)||1;
    for(const [end,s] of [[cross.a,1],[cross.b,-1]]){
      const lateral=cross.width/2+.25,x=end[0]+s*dz/len*lateral,z=end[1]-s*dx/len*lateral;
      if(signals.some(o=>Math.hypot(o.x-x,o.z-z)<3))continue;
      signals.push({x,z,y:streets.heightAt(x,z),yaw:Math.atan2(s*dx,s*dz),walk:false});
    }
  }
  const model={cars,signals,elapsed:0,walk:false,reset(){
    this.elapsed=0;this.walk=false;for(const s of signals)s.walk=false;
    for(const car of cars){car.s=car.initialS;car.velocity=0;pose(car,streets);}
  },update(dt){
    this.elapsed+=dt;const phase=(this.elapsed+4)%34;this.walk=phase>=14&&phase<29;
    for(const s of signals)s.walk=this.walk;
    const vehicleGreen=phase<11.5;
    for(const lane of lanes){
      for(const car of lane.cars){
        let move=dt*car.speed,free=Infinity;
        for(const other of lane.cars){
          if(other===car)continue;
          const ahead=(other.s-car.s+lane.total)%lane.total;
          if(ahead>0)free=Math.min(free,ahead-(car.length+other.length)/2-1.35);
        }
        move=Math.min(move,Math.max(0,free));
        const front=car.s+car.length/2;
        const zone=lane.zones.find(z=>z.start>=front-.06);
        // Once admitted, leave the entire crossing before queuing for the next one.
        if(zone&&(!vehicleGreen||free<zone.end-car.s+car.length/2))move=Math.min(move,Math.max(0,zone.start-front));
        car.velocity=dt>0?move/dt:0;car.s=(car.s+move)%lane.total;pose(car,streets);
      }
    }
  },hitCar(x,z){
    for(const car of cars){
      const bound=car.length/2+car.width/2+.2;
      if(Math.abs(x-car.x)>bound||Math.abs(z-car.z)>bound)continue;
      const dx=x-car.x,dz=z-car.z,s=Math.sin(car.yaw),c=Math.cos(car.yaw);
      if(Math.abs(dx*c-dz*s)<car.width/2+.18&&Math.abs(dx*s+dz*c)<car.length/2+.18)return car;
    }
    return null;
  }};
  return model;
}
