// 車体と広告面は両方の描画方式で同じ寸法を使う。
export function vehicleParts(car) {
  const {width:w,length:l,height:h,color,kind}=car;
  const parts=[];
  const add=(x,y,z,ww,hh,ll,paint)=>parts.push([x,y,z,ww,hh,ll,paint]);
  add(0,.52,0,w,.59,l,color);
  if(kind==='advert'){
    add(0,1.87,-l*.08,w,2.83,l*.69,'#d87351');
    add(0,3.32,-l*.08,w+.065,.10,l*.70,'#f5c55e');
    add(0,1.49,l*.35,w*.95,1.52,l*.27,'#bb664b');
    add(0,1.80,l*.487,w*.80,.46,.043,'#526d70');
    add(0,1.81,-l*.424,w*.87,2.45,.043,'#96503f');
  }else{
    add(0,.68,0,w+.01,.19,l+.03,color);
    add(0,(h+.78)/2,-.12,w*.85,h-.78,l*(kind==='van'?.75:.56),'#5c9ba0');
    add(0,h-.035,-.12,w*.84,.095,l*(kind==='van'?.74:.54),color);
    add(0,1.01,-.23,w*.87,.50,.12,color);
  }
  for(const sign of [-1,1]){
    const axles=kind==='advert'?[-.33,-.23,.31]:[-.31,.31];
    for(const axle of axles){
      add(sign*w*.46,.31,axle*l,.22,.52,.60,'#3d3434');
      if(kind==='advert')add(sign*w*.511,.31,axle*l,.018,.22,.25,'#c1af93');
    }
    add(sign*w*.32,.64,l*.505,.32,.14,.045,'#fff2ba');
    add(sign*w*.33,.68,-l*.505,.31,.16,.045,'#db5948');
  }
  if(kind==='taxi')add(0,h+.08,-.09,.43,.17,.26,'#f4dc72');
  return parts;
}

export function advertisement() {
  const cv=document.createElement('canvas');cv.width=512;cv.height=216;
  const c=cv.getContext('2d');
  const grad=c.createLinearGradient(0,0,512,216);
  grad.addColorStop(0,'#68372f');grad.addColorStop(.52,'#aa533d');grad.addColorStop(1,'#e48c4f');
  c.fillStyle=grad;c.fillRect(0,0,512,216);
  c.fillStyle='#d89565';
  for(let i=0;i<18;i++){c.beginPath();c.arc((i*107)%512,(i*61)%216,2+i%6,0,2*Math.PI);c.fill()}
  c.fillStyle='#ffdc9b';c.beginPath();c.arc(409,98,72,0,2*Math.PI);c.fill();
  c.fillStyle='#ce825c';c.beginPath();c.arc(409,98,54,0,2*Math.PI);c.fill();
  c.fillStyle='#874336';c.beginPath();c.arc(409,98,19,0,2*Math.PI);c.fill();
  c.fillStyle='#fff8ec';c.font='900 52px sans-serif';c.fillText('SHIBUYA',22,99,320);
  c.fillStyle='#ffdc9b';c.font='900 46px sans-serif';c.fillText('CINEMA FES',22,154,320);
  c.fillStyle='#fff8ec';c.font='700 17px sans-serif';c.fillText('SPECIAL SCREENING  •  TOKYO',24,185,330);
  return cv;
}

export const cloudShapes=[
  {x:-68,y:42,z:-125,size:49,style:0,wind:.65},
  {x:-184,y:57,z:-150,size:52,style:2,wind:.48},
  {x:-255,y:77,z:-247,size:80,style:1,wind:.26},
  {x:-17,y:80,z:-286,size:98,style:1,wind:.30},
  {x:64,y:62,z:-264,size:66,style:0,wind:.38},
  {x:113,y:47,z:-112,size:61,style:2,wind:.59},
  {x:-164,y:52,z:-14,size:51,style:2,wind:.56},
  {x:-86,y:105,z:-259,size:117,style:1,wind:.23},
  {x:-237,y:47,z:-305,size:70,style:0,wind:.43},
  {x:-10,y:53,z:82,size:62,style:2,wind:.53}
];
export function cloudPosition(index,seconds){
  const {x,y,z,wind}=cloudShapes[index];
  const drift=((seconds*wind+105)%300)-105;
  return [x+drift,y+drift*.018+Math.sin(seconds*.09+index)*.45,z+drift*.24];
}

export function cloudArtwork(){
  const paths=[
    'M14 102C17 89 34 84 52 86 61 67 81 61 95 65 105 30 153 22 174 51 195 40 222 52 228 71 250 62 274 73 278 86 296 84 310 92 311 104 301 120 276 125 240 125L76 128C38 127 16 121 14 102Z',
    'M8 99C54 86 96 91 139 77 165 68 176 56 201 58 222 60 227 71 240 73 271 72 297 80 316 91 289 101 253 102 216 101 174 114 114 113 81 113 47 113 24 111 8 99Z',
    'M16 106C25 93 38 90 51 89 69 70 88 71 102 76 126 41 161 39 181 63 202 55 227 65 235 82 269 73 288 87 299 93 317 97 317 110 301 119 263 133 220 126 191 128 153 137 107 129 80 130 50 130 29 122 16 106Z'
  ];
  return paths.map((svg,i)=>{
    const canvas=document.createElement('canvas');canvas.width=324;canvas.height=148;
    const c=canvas.getContext('2d'),shape=new Path2D(svg);
    const glow=c.createLinearGradient(0,39,0,134);
    glow.addColorStop(0,'#fffdf3');glow.addColorStop(.56,i===1?'#f6fcffeb':'#f4fbff');
    glow.addColorStop(1,i===1?'#deedf58a':'#c2ddeb');
    c.save();c.shadowColor='#e3f6f6a6';c.shadowBlur=i===1?10:5;c.fillStyle=glow;c.fill(shape);c.restore();
    if(i!==1){
      c.save();c.clip(shape);c.fillStyle='#b9d9eb70';
      c.beginPath();c.moveTo(0,113);c.bezierCurveTo(63,89,85,133,137,110);
      c.bezierCurveTo(175,95,212,124,247,110);c.quadraticCurveTo(285,110,330,97);
      c.lineTo(330,148);c.lineTo(0,148);c.fill();c.restore();
    }
    return canvas;
  });
}
export function flightPosition(seconds){
  const t=(seconds%72)/72;
  return [48-t*455,73+t*10,-232+t*43];
}
// 三つのローポリ平面で主翼、胴体、尾翼と垂直尾翼を表す。
export const airplaneFaces=[
  {paint:'#f9f4ff',vertices:[[7.2,0,0],[5.3,.18,-.43],[-5.7,.16,-.43],[-7.0,0,0],[-5.7,.16,.43],[5.3,.18,.43]]},
  {paint:'#deeeff',vertices:[[1.1,.03,0],[-4.4,.03,5.3],[-4.55,.03,4],[-1.8,.03,0],[-4.55,.03,-4],[-4.4,.03,-5.3]]},
  {paint:'#fff7ff',vertices:[[-4.1,.06,0],[-6.7,.06,2.32],[-7.1,.06,.3],[-7.1,.06,-.3],[-6.7,.06,-2.32]]},
  {paint:'#d85d8b',vertices:[[-4.8,.19,0],[-6.2,1.72,0],[-7.05,1.7,0],[-7,.19,0]]}
];
