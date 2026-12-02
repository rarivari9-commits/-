import * as T from './vendor/three.module.js';

// A self-contained, opaque tabletop record player. Model coordinates are in
// scene units, with its four feet on y=0; the front is +z. No DOM or audio here.
const V = (x=0,y=0,z=0) => new T.Vector3(x,y,z);
function canvasMap(draw, size=512) {
  if (typeof document === 'undefined') return null;
  const canvas=document.createElement('canvas');canvas.width=canvas.height=size;
  draw(canvas.getContext('2d'),size);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=4;return map;
}
function woodMap() {
  return canvasMap((g,s)=>{
    g.fillStyle='#67472f';g.fillRect(0,0,s,s);
    for(let i=0;i<320;i++) {
      const y=i*s/320;
      g.beginPath();g.moveTo(0,y);
      for(let x=0;x<=s;x+=16)g.lineTo(x,y+Math.sin(x*.013+i*.83)*2.2+Math.sin(x*.026+i)*.7);
      g.lineWidth=.55;g.strokeStyle=i%3?'rgba(28,16,9,.20)':'rgba(204,155,96,.13)';g.stroke();
    }
    const data=g.getImageData(0,0,s,s);
    for(let i=0;i<data.data.length;i+=4){const n=Math.sin(i*1.379)*4;for(let k=0;k<3;k++)data.data[i+k]+=n;}
    g.putImageData(data,0,0);
  });
}
function vinylMap() {
  return canvasMap((g,s)=>{
    const c=s/2;
    g.fillStyle='#131519';g.fillRect(0,0,s,s);
    for(let r=c*.32;r<c*.99;r+=1.7) {
      g.strokeStyle=Math.round(r)%3?'#1d2024':'#292b30';g.lineWidth=.65;
      g.beginPath();g.arc(c,c,r,0,Math.PI*2);g.stroke();
    }
    // Broad, restrained light bands make the grooves legible as the disc turns.
    for(const a of [.25,3.55]) {
      const gradient=g.createConicGradient(a,c,c);
      gradient.addColorStop(0,'rgba(156,148,125,0)');
      gradient.addColorStop(.055,'rgba(156,148,125,.12)');
      gradient.addColorStop(.11,'rgba(156,148,125,0)');
      gradient.addColorStop(1,'rgba(156,148,125,0)');
      g.fillStyle=gradient;g.beginPath();g.arc(c,c,c,0,Math.PI*2);g.fill();
    }
  });
}
function labelMap() {
  return canvasMap((g,s)=>{
    g.fillStyle='#887b59';g.fillRect(0,0,s,s);
    g.strokeStyle='#3b3526';g.lineWidth=3;
    for(const r of [.39,.43]){g.beginPath();g.arc(s/2,s/2,s*r,0,Math.PI*2);g.stroke();}
    g.save();g.translate(s/2,s/2);g.rotate(-.14);
    // A small abstract stamped ornament, with no new visible UI text.
    for(let i=0;i<4;i++){g.rotate(Math.PI/2);g.beginPath();g.moveTo(0,-s*.23);g.lineTo(s*.04,-s*.11);g.lineTo(0,-s*.06);g.lineTo(-s*.04,-s*.11);g.closePath();g.fillStyle='#3b3526';g.fill();}
    g.restore();
    g.fillStyle='#161611';g.beginPath();g.arc(s/2,s/2,s*.055,0,Math.PI*2);g.fill();
  },256);
}
function add(parent,geometry,mat,x=0,y=0,z=0) {
  const mesh=new T.Mesh(geometry,mat);mesh.position.set(x,y,z);
  mesh.castShadow=mesh.receiveShadow=true;parent.add(mesh);return mesh;
}
function box(parent,w,h,d,mat,x=0,y=0,z=0) {return add(parent,new T.BoxGeometry(w,h,d),mat,x,y,z);}
function cylinder(parent,r,h,mat,x,y,z,segments=24) {return add(parent,new T.CylinderGeometry(r,r,h,segments),mat,x,y,z);}
function tube(parent,points,radius,mat,segments=14) {return add(parent,new T.TubeGeometry(new T.CatmullRomCurve3(points),segments,radius,6,false),mat);}

function brassMap(inner=false) {
  return canvasMap((g,s)=>{
    const a=g.createLinearGradient(0,0,0,s);
    a.addColorStop(0,inner?'#d6ac64':'#c4934c');
    a.addColorStop(.42,inner?'#a97532':'#ac7836');
    a.addColorStop(.78,inner?'#67451e':'#88602e');
    a.addColorStop(1,inner?'#1c180f':'#5f4526');
    g.fillStyle=a;g.fillRect(0,0,s,s);
    // Quiet longitudinal hammer marks and twelve shallow formed brass panels.
    for(let x=0;x<s;x++) {
      const shade=Math.cos(x/s*Math.PI*24)*.07;
      g.fillStyle=shade>0?`rgba(255,220,147,${shade})`:`rgba(32,20,7,${-shade})`;
      g.fillRect(x,0,1,s);
    }
    const pixels=g.getImageData(0,0,s,s);
    for(let y=0;y<s;y++)for(let x=0;x<s;x++) {
      const n=Math.sin(x*13.7+y*3.17)*2.4+Math.sin(x*.17+y*.53)*1.4;
      const i=(y*s+x)*4;
      for(let c=0;c<3;c++)pixels.data[i+c]+=n;
    }
    g.putImageData(pixels,0,0);
  },256);
}
function hornRadius(t,angle) {
  const flare=.052+.668*Math.pow(t,2.18);
  return flare*(1+.013*Math.cos(angle*12)*Math.pow(t,1.4))+.009*Math.cos(angle*12)*Math.pow(t,8);
}
function hornSurface(inner) {
  const radial=48,longitudinal=16,positions=[],uv=[],indices=[];
  for(let j=0;j<=longitudinal;j++) {
    const t=j/longitudinal;
    for(let i=0;i<=radial;i++) {
      const angle=i/radial*Math.PI*2;
      const radius=hornRadius(t,angle)-(inner?.012:0);
      positions.push(Math.cos(angle)*radius,Math.sin(angle)*radius,t*.92);
      uv.push(i/radial,t);
    }
  }
  for(let j=0;j<longitudinal;j++)for(let i=0;i<radial;i++) {
    const a=j*(radial+1)+i,b=a+1,c=a+radial+1,d=c+1;
    if(inner)indices.push(a,c,b,b,c,d);else indices.push(a,b,c,b,d,c);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(indices);geo.computeVertexNormals();return geo;
}

export function createTurntable({wood,brass,volume=.22}={}) {
  const group=new T.Group();group.name='walnut-and-brass-gramophone';
  const grain=woodMap();
  const woodMat=new T.MeshStandardMaterial({color:0xc9a17b,map:grain,roughness:.66});
  const rim=new T.MeshStandardMaterial({color:0x372419,map:grain,roughness:.69});
  const trim=new T.MeshStandardMaterial({color:0x80603a,metalness:.55,roughness:.46});
  const metal=brass?.isMaterial?brass.clone():new T.MeshStandardMaterial({color:0x99815a,metalness:.72,roughness:.49});
  metal.color.set(0xaf8b4a);metal.roughness=.42;
  const black=new T.MeshStandardMaterial({color:0x121313,roughness:.73});
  const leather=new T.MeshStandardMaterial({color:0x9b714c,roughness:.93});
  const felt=new T.MeshStandardMaterial({color:0x25291e,roughness:1});
  const disc=new T.MeshStandardMaterial({color:0xffffff,map:vinylMap(),roughness:.40,metalness:.16});
  const label=new T.MeshStandardMaterial({color:0xffffff,map:labelMap(),roughness:.96});

  // Four visible turned feet raise the front control above the nearby book.
  const footProfile=[[0,0],[.063,0],[.086,.017],[.092,.047],[.077,.078],[.059,.11],[.066,.16],[.094,.195],[.095,.24],[0,.24]].map(([r,y])=>new T.Vector2(r,y));
  const footGeo=new T.LatheGeometry(footProfile,16);
  for(const x of[-.65,.65])for(const z of[-.43,.43]) {
    const foot=add(group,footGeo,rim,x,0,z);foot.name='turned-wood-foot';
    cylinder(group,.094,.018,trim,x,.201,z,16);
  }
  box(group,1.64,.065,1.22,rim,0,.268,0);
  box(group,1.56,.30,1.14,woodMat,0,.448,0);
  box(group,1.615,.026,1.196,trim,0,.591,0);
  box(group,1.65,.045,1.225,rim,0,.622,0);
  box(group,1.55,.022,1.125,woodMat,0,.652,0);
  // Applied frames are actual solids, not intersecting coplanar line decals.
  for(const x of[-.707,.707]) {
    box(group,.045,.253,.025,rim,x,.443,.583);
    box(group,.012,.243,.01,trim,x,.443,.600);
  }
  for(const y of[.333,.553])box(group,1.43,.021,.025,rim,0,y,.585);
  for(const x of[-.785,.785])for(const y of[.333,.553])box(group,.021,.021,1.08,trim,x,y,0);
  for(const x of[-.748,.748])for(const z of[-.52,.52]) {
    box(group,.074,.008,.014,metal,x,.670,z);
    box(group,.014,.008,.074,metal,x+(x>0?.03:-.03),.670,z+(z>0?-.03:.03));
  }

  const platter=new T.Group();platter.name='spinning-vinyl';platter.position.set(-.10,.678,.045);group.add(platter);
  cylinder(platter,.458,.022,metal,0,-.006,0,48);
  cylinder(platter,.449,.016,black,0,.011,0,48);
  const top=add(platter,new T.CircleGeometry(.448,64),disc,0,.020,0);top.rotation.x=-Math.PI/2;
  const recordLabel=add(platter,new T.CircleGeometry(.135,32),label,0,.022,0);recordLabel.rotation.x=-Math.PI/2;
  cylinder(platter,.014,.05,metal,0,.025,0,10);

  // Independent tonearm leaves both the head and lift handle accessible in front.
  const armBaseY=.705;
  const tonearm=new T.Group();tonearm.name='record-player-tonearm';tonearm.position.set(.51,armBaseY,-.31);group.add(tonearm);
  cylinder(group,.072,.075,black,.51,.704,-.31,16);
  cylinder(tonearm,.045,.10,metal,0,.04,0,16);
  tube(tonearm,[V(0,.072,0),V(.015,.078,.15),V(.025,.074,.38),V(.025,.065,.60)],.019,metal,14);
  cylinder(tonearm,.04,.028,black,0,.092,0,16);
  const balance=cylinder(tonearm,.038,.105,metal,0,.075,-.075,12);balance.rotation.x=Math.PI/2;
  const needleHit=box(tonearm,.108,.049,.135,black,.025,.050,.635);needleHit.name='needle-head';
  box(tonearm,.115,.010,.078,metal,.025,.079,.622);
  const needle=add(tonearm,new T.ConeGeometry(.008,.040,5),metal,.025,.013,.674);needle.rotation.z=Math.PI;
  tube(tonearm,[V(.065,.072,.62),V(.13,.10,.62),V(.145,.09,.65)],.008,metal,5);
  box(group,.13,.036,.14,felt,.535,.691,.335);
  cylinder(group,.018,.065,metal,.56,.71,.27,8);
  const armRest=0,armPlay=-.55;tonearm.rotation.y=armRest;

  // The hollow flared bell has inner and outer skins, an open dark throat,
  // twelve formed ribs and a rolled rim. Its opening points toward the viewer.
  const throat=V(-.49,1.08,-.46),axis=V(.38,.44,.81).normalize();
  const horn=new T.Group();horn.name='open-brass-horn';horn.position.copy(throat);horn.quaternion.setFromUnitVectors(V(0,0,1),axis);group.add(horn);
  const outerGold=new T.MeshStandardMaterial({color:0xf2cf91,map:brassMap(false),metalness:.58,roughness:.47,side:T.FrontSide});
  const innerGold=new T.MeshStandardMaterial({color:0xffdda2,map:brassMap(true),metalness:.50,roughness:.53,side:T.FrontSide});
  const ribMetal=new T.MeshStandardMaterial({color:0x694a27,metalness:.65,roughness:.48});
  add(horn,hornSurface(false),outerGold).name='horn-outer-shell';
  add(horn,hornSurface(true),innerGold).name='horn-inner-shell';
  const rimPoints=[];
  for(let i=0;i<48;i++){const a=i/48*Math.PI*2,r=hornRadius(1,a)-.003;rimPoints.push(V(Math.cos(a)*r,Math.sin(a)*r,.92));}
  const rolledLip=add(horn,new T.TubeGeometry(new T.CatmullRomCurve3(rimPoints,true),72,.013,6,true),metal);rolledLip.name='rolled-horn-rim';
  for(let i=0;i<12;i++) {
    const a=i/12*Math.PI*2,points=[];
    for(let j=0;j<=12;j++){const t=.12+j/12*.88,r=hornRadius(t,a)-.016;points.push(V(Math.cos(a)*r,Math.sin(a)*r,t*.92));}
    tube(horn,points,.0065,ribMetal,12).name='formed-horn-rib';
  }
  const collar=add(horn,new T.CylinderGeometry(.061,.061,.064,20,1,true),metal,0,0,.015);collar.rotation.x=Math.PI/2;
  // The neck disappears into the throat, and is held by a rear cast bracket.
  tube(group,[V(-.58,.70,-.43),V(-.58,.86,-.48),V(-.55,.99,-.49),throat.clone().addScaledVector(axis,.018)],.044,metal,16);
  cylinder(group,.102,.037,rim,-.58,.681,-.43,20);
  cylinder(group,.075,.055,metal,-.58,.716,-.43,20);
  tube(group,[V(-.70,.69,-.48),V(-.73,.84,-.52),V(-.69,1.03,-.54),V(-.49,1.08,-.46)],.017,ribMetal,12);
  // A restrained spring crank on the outer side completes the cabinet volume.
  const crank=cylinder(group,.032,.14,metal,-.88,.43,.08,12);crank.rotation.z=Math.PI/2;
  tube(group,[V(-.95,.43,.08),V(-1.00,.43,.08),V(-1.00,.35,.13)],.014,metal,5);
  cylinder(group,.029,.09,rim,-1.00,.315,.13,12);

  // Elevated front fader, deliberately separate from the timber surface.
  const volumeTrack=new T.Group();volumeTrack.name='volume-rail';group.add(volumeTrack);
  box(volumeTrack,1.02,.085,.025,black,0,.438,.592);
  box(volumeTrack,.94,.018,.021,metal,0,.438,.613);
  for(const x of[-.49,.49]) {
    box(volumeTrack,.026,.072,.025,metal,x,.438,.615);
    const screw=cylinder(volumeTrack,.008,.008,black,x,.46,.633,8);screw.rotation.x=Math.PI/2;
  }
  const volumeTab=new T.Group();volumeTab.name='leather-volume-tab';group.add(volumeTab);
  box(volumeTab,.095,.057,.032,metal,0,.438,.636);
  const tabShape=new T.Shape();
  tabShape.moveTo(-.060,.453);tabShape.lineTo(.060,.453);tabShape.lineTo(.060,.294);
  tabShape.quadraticCurveTo(.060,.241,0,.241);tabShape.quadraticCurveTo(-.060,.241,-.060,.294);tabShape.closePath();
  add(volumeTab,new T.ExtrudeGeometry(tabShape,{depth:.031,bevelEnabled:false,curveSegments:5,steps:1}),leather,0,0,.633);
  const stud=cylinder(volumeTab,.014,.009,metal,0,.432,.674,10);stud.rotation.x=Math.PI/2;
  const volumeStart=V(-.44,.345,.665),volumeEnd=V(.44,.345,.665),volumeHitPoint=V(0,.345,.665);
  function setVolume(value){const x=T.MathUtils.lerp(volumeStart.x,volumeEnd.x,T.MathUtils.clamp(value,0,1));volumeTab.position.x=x;volumeHitPoint.x=x;}
  setVolume(volume);

  return {
    group,platter,tonearm,needleHit,volumeTab,volumeTrack,volumeStart,volumeEnd,volumeHitPoint,horn,
    armRest,armPlay,armBaseY,needlePoint:V(.025,-.007,.674),setVolume,
    materials:{wood:woodMat,metal,black,leather,disc,label,innerGold,outerGold},
  };
}
