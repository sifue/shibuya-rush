// Original low-poly interpretations of photographed architecture. See photo-guide.html.
(() => {
  const city=window.CITY;
  const faces=[], props=[], panels=[], replaced=new Set();
  const W=512,H=512, TAU=2*Math.PI;
  const ground=(p)=>window.STREETS?.heightAt(...p)||0;
  function paint(fn) {
    const canvas=document.createElement('canvas'); canvas.width=W;canvas.height=H;
    const c=canvas.getContext('2d');
    const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
    const poly=(points,color)=>{c.fillStyle=color;c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fill()};
    const text=(s,x,y,size,col='#fff',max=490,weight=800)=>{c.fillStyle=col;c.font=Math.min(900,weight)+' '+Math.round(size)+'px Arial, "Noto Sans CJK JP", sans-serif';c.textAlign='center';c.fillText(s,x,y,max)};
    const circle=(x,y,r,color)=>{c.beginPath();c.arc(x,y,r,0,TAU);c.fillStyle=color;c.fill()};
    const gr=(x,y,w,h,colors)=>{const grad=c.createLinearGradient(x,y,x+w,y+h*.15); colors.forEach((color,i)=>grad.addColorStop(i/(colors.length-1),color));rect(x,y,w,h,grad)};
    const glass=(x,y,w,h,cols,rows,base='#588796')=>{
      gr(x,y,w,h,[base,'#b5d8db','#618896','#33586c']);c.save();c.beginPath();c.rect(x,y,w,h);c.clip();
      poly([[x+w*.12,y],[x+w*.43,y],[x+w*.12,y+h],[x-w*.1,y+h]],'#c5dedd66');
      for(let j=0;j<=rows;j++){rect(x,y+h*j/rows,w,2.4,'#364e5a');rect(x,y+h*j/rows+3,w,1,'#dae2dc')}
      for(let j=0;j<=cols;j++){rect(x+w*j/cols,y,3,h,'#d6dee0');rect(x+w*j/cols-1,y,1,h,'#5f7280')} c.restore();
    };
    // Vector poster ads: a cropped disc, orbiting dot pattern and original gig lettering.
    const poster=(x,y,w,h,title,colors=['#202d51','#eb5069','#fff5c4'])=>{
      c.save();c.beginPath();c.rect(x,y,w,h);c.clip();rect(x,y,w,h,colors[0]);
      circle(x+w*.79,y+h*.35,w*.52,colors[1]);circle(x+w*.78,y+h*.32,w*.3,colors[0]);
      for(let i=0;i<9;i++)poly([[x-12+i*w*.07,y+h],[x+i*w*.07,y+h],[x+w*.77+i*w*.05,y]],colors[2]+'44');
      text(title,x+w/2,y+h*.7,h*.25,colors[2],w*.9,950);text('SHIBUYA  /  LIVE',x+w*.5,y+h*.88,h*.08,colors[2],w*.88);
      c.restore();
    };
    const shop=(y,label,base='#273c4b')=>{rect(0,y,W,H-y,base);glass(0,y+22,W,H-y-22,12,2,base);rect(0,y,W,22,'#2c3944');text(label,256,y+17,16,'#fff4da',446)};
    fn({c,rect,poly,text,circle,gr,glass,poster,shop});return canvas;
  }
  const plain=paint(({rect,glass})=>{glass(0,0,W,H,11,10);rect(0,0,W,9,'#c8d3d7')});
  const qArt=paint(({rect,glass,text,poster,shop})=>{
    glass(0,0,W,H,20,13);for(let i=0;i<17;i++)rect(5+i*31,0,2,H,'#c9d2d0');
    rect(0,12,W,6,'#445763');text('Q F L O O R',270,58,41,'#24394a',322,900);
    rect(77,102,370,218,'#313a55');poster(81,107,362,205,"Q's VIEW",['#382651','#fb5e55','#fff3ac']);
    glass(7,328,498,71,17,3);rect(0,407,W,30,'#e1e6df');text('S H I B U Y A   T S U T O R A',254,431,21,'#283843',466);
    shop(444,'SHIBUYA  POP  SQUARE');
    rect(320,445,188,21,'#216345');text('STARBEANS',413,461,16,'#fff',173);
  });
  const magnex=paint(({rect,glass,text,poster,shop})=>{
    rect(0,0,W,H,'#273643');glass(0,4,W,410,15,11,'#394256');
    poster(32,66,236,207,'TOKYO', ['#30265a','#f04768','#fff4ab']);rect(20,70,9,210,'#dbd0bc');
    rect(286,39,195,210,'#172432');text('MAG',381,148,72,'#fbf6e8',159);text('NEX',381,215,72,'#fbf6e8',155);
    poster(36,281,225,103,'LIVE!', ['#b71948','#ed5e35','#fff5cd']);
    rect(268,276,205,95,'#f1f1e9');text('渋谷',371,341,50,'#27323f',135);
    rect(0,395,W,32,'#222c3c');text('MAGNEX  by  SHIBUYA108',257,419,23,'#fff',480);shop(430,'MAGNEX   •   SHIBUYA');
    rect(18,453,172,22,'#cd2949');text('POP MARCHÉ',104,470,19,'#fff',155);
    rect(306,453,186,22,'#f0839f');text('Saniro',399,470,20,'#fff',161);
  });
  const magnexSide=paint(({rect,glass,text})=>{rect(0,0,W,H,'#eee9df');for(let y=41;y<350;y+=84){glass(0,y,W,20,15,1,'#465364');rect(0,y+20,W,5,'#adb6bc')}glass(0,364,W,148,11,3);text('MAGNEX',273,345,38,'#404a54',225)});
  const mall=paint(({rect,glass,shop})=>{rect(0,0,W,H,'#c7c7c5');for(let y=15;y<400;y+=58){rect(0,y,W,3,'#94999e');glass(0,y+9,W,12,13,1)}shop(427,'SHIBUYA 108')});
  const cylinder=paint(({rect,gr,text,poster,shop})=>{gr(0,0,W,H,['#aeb9c4','#e0e5e5','#8e9aaa']);for(let y=6;y<425;y+=26)rect(0,y,W,1,'#8796a6');for(let x=15;x<W;x+=34)rect(x,0,1,417,'#a6b1b8');text('108',256,89,96,'#ed2671',284,950);text('S H I B U Y A',256,115,22,'#44445b',205);poster(73,149,366,196,'NEW WAVE',['#241b53','#f47a3b','#fef1b4']);rect(164,372,184,7,'#777e8f');shop(449,'SHIBUYA 108')});
  const department=(letter,sign)=>paint(({rect,poly,glass,text,shop})=>{
    rect(0,0,W,H,'#c3c1b7');
    for(let f=0;f<7;f++) for(let k=0;k<11;k++){const x=k*47,y=8+55*f;rect(x+6,y+5,36,46,'#73818a');rect(x+9,y+9,29,39,'#56626a');rect(x+9,y+9,24,25,'#9dadad');poly([[x,y+1],[x+8,y+4],[x+6,y+50],[x+1,y+54]],'#e2e0cf');poly([[x+7,y],[x+48,y],[x+44,y+7],[x+7,y+9]],'#f1edde');rect(x+35,y+9,3,38,'#78838b')}
    rect(0,392,W,14,'#626871');rect(0,405,W,12,'#e6e0d3');
    if(sign){rect(103,367,306,43,'#dfdace');text('旧 西歩渋谷店',241,398,27,'#3d5572',227);text(letter,373,397,25,'#87663d',28)}
    rect(5,423,502,89,'#6c6d6b');
    for(let y=426;y<512;y+=6)rect(5,y,502,1.5,'#555658');
    for(let i=0;i<6;i++)rect(i*100,417,9,96,'#c2bdaf');
    if(sign){rect(212,447,88,39,'#efe6da');text('営業終了',256,472,16,'#434447',73)}
  });
  const modi=paint(({rect,poly,gr,text,poster,circle})=>{
    gr(0,0,W,H,['#aaaeb2','#f2e3d4','#d3c5b7','#aaa9a7']);for(let k=0;k<14;k++){rect(6+k*39,20,11,325,'#444a4e');rect(18+k*39,17,4,334,'#f4ecdc')}
    rect(39,112,434,147,'#191c25');poster(51,121,410,111,'MUSIC IN TOWN',['#33426c','#e3b5da','#ffeed7']);text('VISION',256,253,14,'#f7eeee');rect(0,347,512,160,'#275643');
    for(let i=0;i<1700;i++){const x=(i*313)%521,y=350+(i*59%160);circle(x,y,2+i%6,['#52794b','#638548','#2c513f','#698b52'][i%4])}
    for(let j=0;j<3;j++){let x=89+j*167;rect(x-42,476,84,43,'#273b38');circle(x,476,42,'#273b38');rect(x-28,478,56,36,'#4a6766')}
    text('M O D Y',256,413,52,'#f6f2e1',339);
    rect(118,423,276,23,'#222746');text('HMW & BOOKS',256,440,17,'#fff',250);
  });
  const modiCrown=paint(({gr,text,rect})=>{gr(0,0,W,H,['#a6a8a3','#f0e7d8','#cecabf']);rect(67,43,378,22,'#474d4f');text('M O D Y',256,300,113,'#3b4343',408);text('OIOY GROUP',256,381,40,'#394349',265)});
  const hulax=paint(({rect,poly,circle,gr,text,glass,poster})=>{
    gr(0,0,W,H,['#58636c','#d5d4cf','#a3a9ad','#59636c']);
    rect(0,4,W,34,'#27333d');rect(0,39,W,6,'#dbdcda');rect(0,68,W,16,'#4f5e66');
    for(let k=0;k<8;k++){const x=4+k*64;gr(x,92,55,175,['#71818a','#e1dcd2','#8b9499']);circle(x+26,101,25,'#58616a');circle(x+26,104,19,'#bfbed0');rect(x+7,155,42,73,'#71818c');rect(x+7,227,41,27,'#d9d8cb');}
    rect(0,273,W,24,'#293943');text('HULAX   PAVILION',256,292,21,'#fff4dc',354);
    poster(14,302,181,75,'CINEMA',['#67486b','#d05561','#fff4cb']);rect(5,382,215,32,'#313944');text('Pavilion',108,407,28,'#f5efe9',191);glass(6,416,210,96,6,2);
    rect(234,350,274,162,'#dfae9b');for(const x of [261,472]){rect(x-14,367,28,145,'#efc0a7');poly([[x-26,366],[x,319],[x+25,366]],'#565486');rect(x-26,364,51,9,'#b68e94');circle(x,384,8,'#755c71')}
    circle(367,481,48,'#735e64');rect(319,480,96,32,'#735e64');text('Dreamy Store',365,428,21,'#714b69',166);text('4F  HULAX CINEMA',256,333,17,'#fff',133);
  });
  const station=paint(({rect,glass,text,poly})=>{rect(0,0,W,H,'#bebdb3');for(let j=0;j<6;j++)rect(0,j*36,512,3,'#9b9e98');glass(0,0,W,57,18,2);rect(0,167,W,24,'#545a5b');rect(0,197,W,87,'#f4f1dc');rect(0,270,512,14,'#3a8f58');text('TR',53,252,58,'#399355',84);text('渋谷駅',197,250,44,'#343e42',169);text('ハチ公口',390,252,31,'#47585b',129);rect(0,286,W,226,'#263340');for(let j=0;j<5;j++){rect(9+j*110,289,7,224,'#b4bdba');rect(22+j*102,397,35,108,'#758c99');rect(18+j*102,389,39,18,'#329a66');rect(24+j*102,394,16,6,'#ddf4a7')}text('Shibuya Station  /  Hachikō Gate',255,319,15,'#dfdece',444)});
  const bridge=paint(({rect,glass})=>{rect(0,0,W,H,'#bfc4bd');rect(0,22,W,25,'#e1e0d5');glass(0,83,W,204,14,2,'#617984');rect(0,380,W,35,'#d8d8c9');rect(0,439,W,73,'#898f90')});
  function solid(pts,color){const f={pts,color};props.push(f);faces.push(f)}
  function panel(a,b,base,height,texture,u0=0,u1=1) {
    const top=base+height;
    const quad=(a,b,y,h)=>[[a[0],y,a[1]],[b[0],y,b[1]],[b[0],h,b[1]],[a[0],h,a[1]]];
    const sections=window.STREETS.wallSections(a,b);
    if(sections.every(s=>s.sill<=base)){
      const foundation=Math.min(...sections.map(s=>s.foundation));
      if(base-foundation<3)solid(quad(a,b,foundation,base),'#a59381');
      faces.push({pts:quad(a,b,base,top),color:'#ffffff',texture,uv:[[u0,0],[u1,0],[u1,1],[u0,1]]});
    }else for(const {left,right,sill,foundation,t0,t1} of sections){
      const lo=Math.max(base,sill),start=u0+(u1-u0)*t0,end=u0+(u1-u0)*t1;
      if(Math.min(lo,top)>foundation)solid(quad(left,right,foundation,Math.min(lo,top)),'#a59381');
      if(lo>=top)continue;
      const v=(lo-base)/height;
      faces.push({pts:quad(left,right,lo,top),color:'#ffffff',texture,uv:[[start,v],[end,v],[end,1],[start,1]]});
    }
    panels.push({a,b,base,height,texture,u0,u1});
  }
  function strip(points,y,h,t) {
    const lengths=points.slice(1).map((b,i)=>Math.hypot(b[0]-points[i][0],b[1]-points[i][1]));
    const length=lengths.reduce((a,b)=>a+b,0);let u=0;
    lengths.forEach((d,i)=>{panel(points[i],points[i+1],y,h,t,u/length,(u+d)/length);u+=d});
  }
  // Match by world-space source footprint, so changing tile order never reassigns a façade.
  function shell(anchor,side,frontEnds,front,round=false,minHeight=0){
    function inside(poly){
      let hit=false;
      for(let i=0;i<poly.length;i++){const [a,b]=poly[i],[c,d]=poly[(i+1)%poly.length];
        if((b>anchor[1])!==(d>anchor[1])&&anchor[0]<(c-a)*(anchor[1]-b)/(d-b)+a)hit=!hit}
      return hit;
    }
    const id=city.buildings.findIndex(b=>inside(b.poly));
    if(id<0)return ground(anchor);
    const b=city.buildings[id],p=b.poly,h=Math.max(b.height,minHeight),y=ground(anchor),indices=[];
    if(frontEnds.length){
      const nearest=pt=>p.reduce((best,v,i)=>Math.hypot(v[0]-pt[0],v[1]-pt[1])<Math.hypot(p[best][0]-pt[0],p[best][1]-pt[1])?i:best,0);
      const first=nearest(frontEnds[0]),last=nearest(frontEnds[1]);
      indices.push(first);while(indices.at(-1)!==last)indices.push((indices.at(-1)+1)%p.length);
    }
    replaced.add(id);const painted=new Set(indices.slice(0,-1));
    for(let j=0;j<p.length;j++)if(!painted.has(j))panel(p[j],p[(j+1)%p.length],y,h,side);
    let path=indices.map(j=>p[j]);
    if(round&&path.length>2){
      const smooth=[path[0]],blend=(a,b,t)=>[a[0]*(1-t)+b[0]*t,a[1]*(1-t)+b[1]*t];
      for(let i=1;i<path.length-1;i++){const left=blend(path[i],path[i-1],.24),right=blend(path[i],path[i+1],.24);
        for(let k=0;k<=4;k++){const t=k/4;smooth.push(blend(blend(left,path[i],t),blend(path[i],right,t),t))}}
      smooth.push(path.at(-1));path=smooth;
    }
    if(path.length>1)strip(path,y,h,front);
    let roof=p;
    if(round&&path.length)roof=[...path,...p.slice(indices.at(-1)+1),...p.slice(0,indices[0])];
    solid(roof.map(([x,z])=>[x,y+h,z]),'#97a3a4');return y;
  }
  function drum(x,z,r,y,h,frontAngle,art,back) {
    const n=16,pt=i=>[x+r*Math.sin(frontAngle+(i/n-.5)*TAU),z+r*Math.cos(frontAngle+(i/n-.5)*TAU)];
    // Viewed from outside the tower, left-to-right lettering follows the near semicircle.
    const near=[4,5,6,7,8,9,10,11,12].map(pt);strip(near,y,h,art);
    const far=[12,13,14,15,16,1,2,3,4].map(pt);strip(far,y,h,back);
    solid(Array.from({length:n},(_,i)=>{const [x,z]=pt(i);return [x,y+h,z]}),'#b5bcbd');
  }
  function cuboid(x,y,z,w,h,d,col,frontTex=null){
    const p=[[x-w/2,z+d/2],[x+w/2,z+d/2],[x+w/2,z-d/2],[x-w/2,z-d/2]];
    for(let j=0;j<4;j++){const a=p[j],b=p[(j+1)%4];if(frontTex)panel(a,b,y,h,frontTex);else solid([[a[0],y,a[1]],[b[0],y,b[1]],[b[0],y+h,b[1]],[a[0],y+h,a[1]]],col)}
    solid(p.map(([a,b])=>[a,y+h,b]),col);solid(p.map(([a,b])=>[a,y,b]),col);
  }
  shell([-59,-73],plain,[[-77,-73],[-42,-80]],qArt,true); // QFLOOR curtain wall curves around the crossing.
  shell([-7,-70],magnexSide,[[-22,-50],[2,-40]],magnex);
  const s109=shell([-214,-44],mall,[],mall); drum(-184,-38,8.8,s109,47,1.36,cylinder,mall);
  const aBase=shell([-58,-104],department('A',false),[[-42,-80],[-36,-128]],department('A',true));
  shell([-54,-177],department('B',false),[[-76,-153],[-31,-149]],department('B',true));
  // Skybridges sit back from the intersection, above Inokashira-dori.
  const connector=city.buildings.findIndex(({poly})=>poly.length===4&&poly.some(([x,z])=>Math.abs(x+66.5)<.2&&Math.abs(z+131.6)<.2));
  if(connector>=0)replaced.add(connector);
  for(const y of [10,17,27])cuboid(-63,aBase+y,-140,7.9,2.65,18.8,'#919c9d',bridge);
  const mBase=shell([-45,-266],plain,[[-62,-250],[-30,-236]],modi);
  drum(-42.3,-243.3,8.1,mBase+35.15,7.9,-.23,modiCrown,modiCrown);
  shell([-72,-216],plain,[[-60,-211],[-79,-230]],hulax);
  const stationY=shell([10,10],plain,[[0,-10],[5,34]],station,false,19.4);
  const spanY=ground([13,-23])+5.3;
  const girder=paint(({rect,glass,text,poly})=>{
    rect(0,0,W,H,'#50665e');rect(0,17,W,65,'#c4d2c8');glass(0,98,W,116,12,1,'#547c83');
    rect(0,240,W,190,'#426456');rect(0,431,W,32,'#8da399');rect(0,477,W,35,'#203836');
    for(let x=-35;x<W;x+=58)poly([[x,435],[x+20,435],[x+69,242],[x+49,242]],'#809d87');
    rect(143,260,237,110,'#d7e3d4');rect(157,279,209,70,'#397552');text('TR 渋谷駅',259,330,53,'#f7faf1',190);
  });
  // Railway deck over the eastbound road to Miyamasuzaka. Leave the road clear below.
  cuboid(11.6,spanY,-24.2,11.6,3.68,33,'#536762',girder);
  for(const z of [-41.5,-9.1])cuboid(11.6,ground([11.6,z]),z,10.7,5.4,1.55,'#878f85');
  cuboid(10.9,stationY+19.35,14.2,10,.42,32,'#a2aca5');

  const centerGate=paint(({rect,text})=>{
    rect(0,0,W,H,'#532e38');rect(12,66,488,382,'#dd794f');rect(20,79,472,350,'#5a3745');
    text('渋谷センター街',256,253,62,'#ffeabf',451);text('CENTER GAI',256,342,53,'#ffcc7c',392);
  });
  const gateX=-79.7,gateZ=-61.35,gateY=ground([gateX,gateZ]);
  const sides=[[gateX-2.1,gateZ-1.8],[gateX+2.1,gateZ+1.8]];
  for(const [x,z] of sides)cuboid(x,ground([x,z]),z,.20,3.98,.20,'#9e7e67');
  panel(sides[0],sides[1],gateY+3.47,.72,centerGate);
  const back=sides.map(([x,z])=>[x-.028,z+.032]);
  panel(back[1],back[0],gateY+3.47,.72,centerGate);

  // The low triangular building west of QFLOOR, across the mouth of Center-gai.
  const pharmacy=paint(({rect,glass,gr,text,shop})=>{
    gr(0,0,W,H,['#6b6b72','#ab9e99','#544d5a']);glass(0,7,512,133,8,3,'#56566a');
    rect(8,150,490,132,'#e34e3c');text('渋谷',245,248,87,'#ffe5a5',319);
    rect(0,293,512,103,'#3375c6');rect(12,307,488,72,'#fcf3b9');text('三百里薬品',256,365,57,'#c53647',469);
    shop(421,'三百里薬品　宇田川店');
  });
  const shibuyaRoof=paint(({rect,text,gr,poster})=>{
    rect(0,0,W,H,'#263849');rect(5,4,502,93,'#09538f');text('Hisamizu',256,74,57,'#fffae1',430);
    rect(5,101,502,118,'#179457');text('サロンピタ',256,184,67,'#fcffe7',468);
    gr(6,224,500,38,['#ebcd53','#ffda66','#f6b758']);
    rect(6,269,500,63,'#e42c54');text('TOKYO  NOW',256,316,45,'#fff2d7',419);
    poster(5,338,502,167,'NEON BEAT',['#482d55','#e57c38','#ffedba']);
  });
  const bookstore=paint(({rect,glass,poster,text,shop})=>{
    rect(0,0,W,H,'#cac9bd');glass(5,15,502,261,13,7,'#76929d');
    rect(17,67,210,191,'#26447a');text('BOOKS',119,161,51,'#ffe8a5',187);text('TAISEIYA',119,215,34,'#f9fcdd',194);
    poster(245,89,243,132,'READ!', ['#6e3559','#de7451','#f5e5ac']);
    rect(0,296,W,94,'#13588e');text('大 盛 屋 書 店',256,362,49,'#fff8df',462);shop(423,'BOOKS  TAISEIYA');
  });
  const narrow=paint(({rect,text})=>{rect(0,0,W,H,'#d8413b');rect(13,9,486,494,'#a02432');['三','百','里','薬','品'].forEach((s,i)=>text(s,256,100+i*96,84,'#ffe5a0',438,900))});
  const drugLevel=shell([-97,-66],plain,[[-115,-52],[-106,-84]],pharmacy);
  shell([-130,-67],plain,[[-142,-54],[-120,-51]],bookstore);
  // The real sign tower steps above the roof. Draw both faces on its corner for parallax.
  const roofA=[-99.9,-54.6],roofB=[-83.0,-56.6],roofC=[-84.5,-63.9];
  cuboid(-91.5,drugLevel+24,-59,12.6,1.4,5.2,'#59616a');
  panel(roofA,roofB,drugLevel+24.5,14.2,shibuyaRoof);panel(roofB,roofC,drugLevel+24.5,14.2,shibuyaRoof);
  solid([[roofA[0],drugLevel+38.7,roofA[1]],[roofB[0],drugLevel+38.7,roofB[1]],[roofC[0],drugLevel+38.7,roofC[1]]],'#a4a6a0');
  panel([-105.8,-52.65],[-102.4,-53.06],drugLevel+2.4,18.6,narrow);
  // The double posts frame the diagonal pedestrian alley. The sign is read from the crossing.
  const gate=paint(({rect,text,circle})=>{rect(0,0,W,H,'#344655');rect(4,10,504,492,'#dee6dc');rect(9,23,494,462,'#35445a');text('渋谷 センター街',231,278,114,'#fff2bd',389);text('BASKETBALL STREET',235,407,62,'#c5e7de',391);circle(450,187,40,'#f59b50');rect(445,149,6,77,'#71473a');rect(416,184,67,6,'#71473a')});
  const ga=[-78.5,-59.8],gb=[-71.5,-66.3],gY=ground([-75,-63]);
  for(const [x,z] of [ga,gb]){cuboid(x,gY,z,.19,4.7,.19,'#627277');cuboid(x,gY+4.6,z,.26,.12,.26,'#9eada8')}
  panel(ga,gb,gY+3.86,.83,gate);

  // A seated bronze Akita, built with tapered polygonal rings for the chest, head, tail and paws.
  const [dx,dz]=window.STREETS?.landmarks?.hachiko||[-35.8,18.2],dy=ground([dx,dz]);
  cuboid(dx,dy,dz,1.8,.16,1.34,'#9a9b98');cuboid(dx,dy+.16,dz,1.47,.9,1.05,'#878d8a');cuboid(dx,dy+1.06,dz,1.54,.12,1.11,'#aaaea4');
  const plaque=paint(({rect,text})=>{rect(0,0,W,H,'#515943');rect(10,10,492,492,'#a49d68');rect(20,20,472,472,'#444f42');text('忠犬ハチ公',256,318,122,'#e3cf8d',447)});
  panel([dx-.51,dz+.529],[dx+.51,dz+.529],dy+.54,.33,plaque);
  const bronze=['#395046','#435c50','#51685a','#56695b','#485c50','#3b5047','#34483f','#3b5147'];
  function rings(rows){
    const rings=rows.map(([x,y,z,rx,rz])=>Array.from({length:8},(_,k)=>[dx+x+rx*Math.cos(k*TAU/8),dy+1.18+y,dz+z+rz*Math.sin(k*TAU/8)]));
    for(let j=1;j<rings.length;j++)for(let k=0;k<8;k++)solid([rings[j-1][k],rings[j-1][(k+1)%8],rings[j][(k+1)%8],rings[j][k]],bronze[k]);
    solid(rings.at(-1),'#667263');
  }
  rings([[-.12,0,.05,.41,.24],[-.10,.30,.05,.42,.28],[.07,.72,0,.31,.22],[.18,1.01,0,.21,.19],[.19,1.09,.01,.18,.16]]);
  rings([[.18,.93,.01,.18,.16],[.22,1.10,.02,.27,.21],[.23,1.24,.03,.25,.21],[.19,1.33,.05,.18,.16]]);
  rings([[.38,1.02,-.04,.15,.125],[.44,1.13,-.04,.16,.12],[.40,1.18,-.03,.13,.11]]);
  for(const s of [-1,1]){
    rings([[.23,1.21,s*.145,.115,.09],[.18,1.35,s*.163,.09,.063],[.14,1.45,s*.19,.02,.015]]);
    rings([[.18,.02,s*.155,.16,.09],[.16,.095,s*.155,.12,.095],[.12,.44,s*.166,.07,.065],[.12,.65,s*.163,.095,.088]]);
  }
  rings([[-.32,.20,.10,.11,.09],[-.42,.34,.14,.13,.12],[-.43,.47,.18,.12,.105],[-.34,.57,.22,.12,.08],[-.24,.54,.24,.07,.065]]);
  // Individually placed at surveyed sidewalk or plaza margins. Tall clear trunks retain street-level sightlines.
  const trees=[
    [-40,20,1.14],[-31,24,1.04],[-23,22,.94],[-16,7,.88],[-6,-7,.95],
    [-81,-48,1.06],[-43,-75,.84],[-14,-38,.92],[-4,-37,1.04]
  ];
  const benches=[];
  function bench(x,z,angle) {
    const y=ground([x,z]),u=[Math.cos(angle),Math.sin(angle)],v=[-u[1],u[0]];
    const slab=(length,width,height,h,along,across,color)=>{
      const q=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>[
        x+u[0]*(a*length/2+along)+v[0]*(b*width/2+across),
        z+u[1]*(a*length/2+along)+v[1]*(b*width/2+across)]);
      solid(q.map(([x,z])=>[x,y+height+h,z]),color);
      for(let i=0;i<4;i++){const a=q[i],b=q[(i+1)%4];solid([[a[0],y+height,a[1]],[b[0],y+height,b[1]],[b[0],y+height+h,b[1]],[a[0],y+height+h,a[1]]],color)}
    };
    slab(.16,.45,0,.39,-.7,0,'#475b5c');slab(.16,.45,0,.39,.7,0,'#475b5c');
    for(let k=-1;k<=1;k++)slab(2.05,.144,.39,.08,0,k*.16,k?'#a9754d':'#bf8c59');
    benches.push([x,z,angle]);
  }
  function tree(x,z,scale,k){
    const y=ground([x,z]),turn=k*.91,sz=k<5?1.5:1.16;
    // Low curb frames an inset planting bed. Use a dark soil surface to anchor the trunk.
    cuboid(x,y+.015,z,sz,.11,sz,'#a9a7a0');cuboid(x,y+.126,z,sz-.17,.014,sz-.17,'#655f50');
    function stem(a,b,r1,r2){
      const slices=5,pts=(p,r)=>Array.from({length:slices},(_,j)=>[x+(p[0]+Math.cos(j*TAU/slices)*r)*scale,y+p[1]*scale,z+(p[2]+Math.sin(j*TAU/slices)*r)*scale]);
      const l=pts(a,r1),t=pts(b,r2);
      for(let j=0;j<slices;j++)solid([l[j],l[(j+1)%slices],t[(j+1)%slices],t[j]],['#746c58','#85745c','#645f51','#575747','#74684f'][j]);
    }
    stem([0,.12,0],[.09,2.9,0],.17,.115);stem([.08,2.05,0],[-.72,3.21,.19],.092,.048);stem([.08,2.4,0],[.77,3.45,-.2],.1,.052);
    function crown(cx,cz,bottom,rise,radius,phase,tone){
      const sides=6,ring=(fraction,rad,offset)=>Array.from({length:sides},(_,i)=>{
        const a=turn+phase+(i+offset)*TAU/sides,l=radius*rad*(.91+.10*Math.sin(i*7.31+k));
        return [x+(cx+Math.cos(a)*l)*scale,y+(bottom+fraction*rise+.08*Math.sin(a*2))*scale,z+(cz+Math.sin(a)*l)*scale]});
      const low=ring(0,.62,.05),mid=ring(.34,1,0),high=ring(.83,.73,.21);
      const top=[x+cx*scale,y+(bottom+rise)*scale,z+cz*scale],shades=[
        ['#55794e','#608959','#698f54','#71964d','#75994f','#608850','#567f50'],
        ['#719751','#81a454','#86a955','#88a853','#7fa353','#6f9454','#678e52']];
      solid(low,'#4e754a');for(let i=0;i<sides;i++){
        const j=(i+1)%sides,hue=(i+tone)%sides;
        solid([low[i],low[j],mid[j],mid[i]],shades[0][hue]);
        solid([mid[i],mid[j],high[j],high[i]],shades[1][hue]);
        solid([high[i],high[j],top],['#91ae5e','#89ac59','#9ab861'][hue%3]);
      }
    }
    crown(-.49,.1,2.72,2.34,1.40,.1,0);crown(.46,-.08,3.18,2.43,1.43,.67,1);
    const rim=Array.from({length:9},(_,j)=>{
      const a=j*TAU/9,r=1+.09*Math.sin(j*3.41+k);
      const sx=x+(.96+Math.cos(a)*1.58*r)*scale,sz=z+(-.67+Math.sin(a)*1.1*r)*scale;
      return [sx,ground([sx,sz])+.065,sz];
    });
    solid(rim,k<5?'#aaa99d':'#aead9f');
  }
  trees.forEach(([x,z,s],i)=>tree(x,z,s,i));
  bench(-38.5,22.1,.14);bench(-29.9,21.6,.17);bench(-19.7,21.4,-.42);

  window.LANDMARKS={faces,props,panels,replaced,trees,benches};
})();
