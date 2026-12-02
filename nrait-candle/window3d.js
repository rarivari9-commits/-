import * as T from './vendor/three.module.js';
import {createFlint3D} from './flint3d.js';

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const clamp=T.MathUtils.clamp;
function canvasTexture(size,draw){
  if(typeof document==='undefined')return null;
  const canvas=document.createElement('canvas');canvas.width=canvas.height=size;
  draw(canvas.getContext('2d'),size);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;return map;
}
function fogTexture(){
  return canvasTexture(256,(g,s)=>{
    g.fillStyle='#152025';g.fillRect(0,0,s,s);
    const haze=g.createRadialGradient(s*.54,s*.39,0,s*.54,s*.39,s*.76);
    haze.addColorStop(0,'#556064');haze.addColorStop(.47,'#303d43');haze.addColorStop(1,'#121c21');
    g.fillStyle=haze;g.fillRect(0,0,s,s);
    // Broad opaque fog sits behind the actual outdoor geometry. There are no
    // translucent screen-sized planes to leak across the room's timber.
    for(let i=0;i<16;i++){
      const x=(Math.sin(i*8.93)*.5+.5)*s,y=(Math.cos(i*4.71)*.5+.5)*s;
      const p=g.createRadialGradient(x,y,0,x,y,s*(.15+i%3*.04));
      p.addColorStop(0,'rgba(163,177,175,.035)');p.addColorStop(1,'rgba(95,115,120,0)');
      g.fillStyle=p;g.fillRect(0,0,s,s);
    }
  });
}
function haloTexture(){
  return canvasTexture(128,(g,s)=>{
    const a=g.createRadialGradient(s/2,s/2,0,s/2,s/2,s/2);
    a.addColorStop(0,'rgba(255,222,165,.85)');a.addColorStop(.06,'rgba(255,208,128,.65)');
    a.addColorStop(.18,'rgba(238,183,105,.16)');a.addColorStop(.55,'rgba(205,164,109,.035)');a.addColorStop(1,'rgba(190,160,120,0)');
    g.fillStyle=a;g.fillRect(0,0,s,s);
  });
}
function dustTexture(){
  return canvasTexture(256,(g,s)=>{
    g.clearRect(0,0,s,s);
    for(let i=0;i<165;i++){
      const x=(Math.sin(i*12.71)*.5+.5)*s,y=(Math.cos(i*8.17)*.5+.5)*s;
      g.fillStyle=`rgba(193,203,195,${.018+(i%7)*.004})`;
      g.fillRect(x,y,.6+(i%3)*.4,.7);
    }
    const border=g.createRadialGradient(s/2,s*.45,s*.28,s/2,s*.45,s*.70);
    border.addColorStop(0,'rgba(165,181,173,0)');border.addColorStop(1,'rgba(165,181,173,.11)');
    g.fillStyle=border;g.fillRect(0,0,s,s);
  });
}
function mesh(parent,geo,material,x=0,y=0,z=0){
  const m=new T.Mesh(geo,material);m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;parent.add(m);return m;
}
function box(parent,w,h,d,material,x=0,y=0,z=0){return mesh(parent,new T.BoxGeometry(w,h,d),material,x,y,z);}

function createFogGarden(parent){
  const garden=new T.Group();garden.name='natural-woodland-depths-in-fog';parent.add(garden);
  const loader=new T.TextureLoader();
  // Original raster plates authored by forest-landscape.js: curved tapering
  // branches and thousands of individual leaves. Each plate has a separate
  // physical distance and fog value. The centre remains open for the lamp.
  // Opaque timber still clips every pixel; no plane is drawn over the room.
  const plates=[
    {name:'far',size:10,z:-5.0,transparent:false},
    {name:'middle',size:8.7,z:-4.3,transparent:true},
    {name:'near',size:7.4,z:-2.8,transparent:true},
  ];
  for(const plate of plates){
    const material=new T.MeshBasicMaterial({color:0xffffff,transparent:plate.transparent,depthWrite:!plate.transparent,side:T.FrontSide});
    if(!plate.transparent)material.map=fogTexture();
    const layer=mesh(garden,new T.PlaneGeometry(plate.size,plate.size),material,0,.15,plate.z);
    layer.name=`woodland-${plate.name}`;layer.castShadow=layer.receiveShadow=false;
    layer.visible=!plate.transparent;
    loader.load(new URL(`./assets/environment/forest-${plate.name}.webp`,import.meta.url).href,map=>{
      map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
      material.map?.dispose();material.map=map;material.needsUpdate=true;layer.visible=true;
    },undefined,()=>{ /* Keep the opaque fog fallback if an image is unavailable. */ });
  }
  return garden;
}

// Local origin is the centre of the window; +z faces the room. Place the whole
// group on the left wall at (-3.15,1.8,0). The wall opening must remove timber in
// x[-.79,.79], y[-.82,.88] relative to that origin. Everything outside is fog.
export function createWindow3D({wood,iron,brass,cardMap,backMap,reducedMotion=false}={}){
  const group=new T.Group();group.name='fog-window-vignette';
  const timber=wood?.isMaterial?wood.clone():new T.MeshStandardMaterial({color:0x473b2e,roughness:.91});
  timber.color.multiplyScalar(.76);timber.roughness=.93;
  const edge=new T.MeshStandardMaterial({color:0x302b23,roughness:.97});
  const ironMat=iron?.isMaterial?iron.clone():new T.MeshStandardMaterial({color:0x272a28,metalness:.65,roughness:.73});
  const metal=brass?.isMaterial?brass.clone():new T.MeshStandardMaterial({color:0x80734e,metalness:.55,roughness:.65});
  const sillTop=-.84;

  // Deep joined timber, inner reveals and an overhanging solid sill.
  for(const x of[-.87,.87]){
    box(group,.16,1.98,.25,timber,x,.03,.035);
    box(group,.025,1.86,.035,edge,x+(x<0?.061:-.061),.03,.181);
  }
  box(group,1.90,.16,.25,timber,0,.94,.035);
  box(group,1.58,.12,.21,timber,0,-.86,.045);
  box(group,2.04,.10,.67,timber,0,sillTop-.05,.205);
  box(group,1.91,.045,.075,edge,0,sillTop-.115,.475);
  for(const x of[-.67,.67])box(group,.085,.25,.30,timber,x,-1.03,.10);
  // Deep solid returns overlap the wall backing, sash and sill. Their closed
  // corners prevent slivers of outdoor fog showing through an oblique view.
  for(const x of[-.79,.79])box(group,.07,1.82,.52,edge,x,.03,-.16);
  box(group,1.64,.08,.52,edge,0,.89,-.16);
  box(group,1.64,.08,.52,edge,0,-.85,-.16);
  const sash=new T.Group();sash.name='old-window-sash';group.add(sash);
  for(const x of[-.72,.72])box(sash,.042,1.66,.065,timber,x,.03,-.042);
  for(const y of[-.78,.84])box(sash,1.48,.045,.065,timber,0,y,-.042);
  box(sash,.046,1.62,.07,timber,0,.03,-.035);
  box(sash,1.46,.037,.07,timber,0,.25,-.035);
  for(const y of[-.60,.63]){
    const hinge=mesh(group,new T.CylinderGeometry(.016,.016,.09,8),ironMat,-.75,y,.019);hinge.name='window-hinge';
  }
  const latch=box(group,.06,.018,.024,metal,.027,-.56,.021);latch.rotation.z=-.2;
  const latchPin=mesh(group,new T.CylinderGeometry(.013,.013,.019,8),ironMat,.008,-.56,.028);latchPin.rotation.x=Math.PI/2;

  const outside=new T.Group();outside.name='fog-garden-and-one-distant-lantern';group.add(outside);
  createFogGarden(outside);
  // The lone streetlamp is actually beyond the opening. Its small distant
  // silhouette blends into the same opaque fog field. A separate translucent
  // mist rectangle is deliberately avoided: its edge can cross the opening
  // in the software renderer during the oblique camera move.
  const streetLamp=new T.Group();streetLamp.name='distant-street-lantern';streetLamp.position.set(.34,.10,-3.3);streetLamp.scale.setScalar(.74);outside.add(streetLamp);
  const distantIron=new T.MeshBasicMaterial({color:0x374348});
  const post=mesh(streetLamp,new T.CylinderGeometry(.018,.024,1.8,6),distantIron,0,-1.0,0);
  box(streetLamp,.20,.025,.15,distantIron,0,-.125,0);
  box(streetLamp,.19,.023,.15,distantIron,0,.115,0);
  const roof=mesh(streetLamp,new T.ConeGeometry(.15,.095,4),distantIron,0,.17,0);roof.rotation.y=Math.PI/4;
  for(const x of[-.078,.078])box(streetLamp,.012,.22,.012,distantIron,x,0,.052);
  const distantCore=mesh(streetLamp,new T.SphereGeometry(.036,8,6),new T.MeshBasicMaterial({color:0xffdda5}),0,0,.038);
  distantCore.scale.set(.68,1.85,.68);distantCore.castShadow=false;
  const glow=new T.Sprite(new T.SpriteMaterial({map:haloTexture(),transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:.65}));
  glow.name='distant-lantern-through-fog';glow.position.set(0,0,.12);glow.scale.set(.93,.93,1);streetLamp.add(glow);
  // Dust sits on glass; there is no opaque translucent rectangle over the card.
  const glass=mesh(group,new T.PlaneGeometry(1.42,1.59),new T.MeshBasicMaterial({map:dustTexture(),transparent:true,opacity:.6,depthWrite:false}),0,.03,-.014);
  glass.castShadow=false;glass.receiveShadow=false;

  // The card is the same physical stock and the same artwork as the wall card.
  const card=new T.Group();card.name='nrait-card-on-window-sill';group.add(card);
  const width=.408,height=.62064;
  card.rotation.set(-.14,-.03,-.035);
  const restQuat=card.quaternion.clone();
  const lower=Math.min(...[-width/2,width/2].map(x=>V(x,-height/2,0).applyQuaternion(restQuat).y));
  card.position.set(.26,sillTop-lower+.003,.245);
  const cardMaterial=new T.MeshStandardMaterial({map:cardMap,roughness:.96,color:0xd9d3bd,emissive:0xc0c6bb,emissiveMap:cardMap,emissiveIntensity:.055,side:T.FrontSide});
  const cardFace=mesh(card,new T.PlaneGeometry(width,height,2,3),cardMaterial,0,0,.0025);cardFace.name='window-card-face';
  const backMaterial=new T.MeshStandardMaterial({map:backMap||cardMap,roughness:1,color:0xc6bfa8,side:T.FrontSide});
  const back=mesh(card,new T.PlaneGeometry(width,height,2,3),backMaterial,0,0,-.0025);back.rotation.y=Math.PI;
  const paperEdge=new T.MeshStandardMaterial({color:0xa6a28d,roughness:1});
  const hidden=new T.MeshBasicMaterial({visible:false});
  mesh(card,new T.BoxGeometry(width,height,.004),[paperEdge,paperEdge,paperEdge,paperEdge,hidden,hidden]);
  // Discreet support behind the card, resting on the same sill surface.
  const support=box(group,.17,.022,.10,edge,.26,sillTop+.011,.14);support.name='card-rest-on-sill';

  // Reuse the original flint, laid flat on the sill; a wrapper owns its scale
  // because the reusable model animates its own group scale during hover.
  const flintModel=createFlint3D({reducedMotion});
  const flint=new T.Group();flint.name='same-flint-on-window-sill';flint.position.set(-.44,sillTop+.067,.30);flint.rotation.set(-Math.PI/2,0,-.20);flint.scale.setScalar(.53);flint.add(flintModel.group);group.add(flint);

  // Restrained room-side bounce from the fog-lit opening reaches the FRONT of
  // the card and the top of the flint. A source behind the card leaves these
  // interactive objects almost black; this local reflected fill preserves the
  // night palette without supplying daylight to the tabletop.
  const fogLight=new T.PointLight(0xa6b5b5,0,3.2,2);fogLight.position.set(-.20,-.27,.90);group.add(fogLight);
  const farLight=new T.PointLight(0xffcf8b,0,5,2);farLight.position.copy(streetLamp.position).add(V(0,0,.2));group.add(farLight);
  let lastTime=null,highlight=0;
  function update({time=0,visible=true,light=1,hovered=null,focused=null}={}){
    const dt=lastTime===null?1/60:clamp(time-lastTime,0,.10);lastTime=time;
    const amount=clamp(light,0,1);group.visible=visible;
    glow.material.opacity=.65+(reducedMotion?0:Math.sin(time*1.7)*.012);
    fogLight.intensity=amount*.95;farLight.intensity=amount*1.8;
    highlight=T.MathUtils.lerp(highlight,hovered==='window-card'||focused==='window-card'?1:0,1-Math.exp(-dt*8));
    // Only the printed material brightens; no sprite or overlay rectangle.
    cardMaterial.emissiveIntensity=.07+highlight*.34;
    flintModel.update({time,state:'dark',t:0,hovered:hovered==='window-flint',focused:focused==='window-flint'});
  }
  update({time:0,visible:true,light:0});
  return {
    group,card,cardFace,cardTarget:cardFace,flint,flintModel,flintTarget:flintModel.hitObject,
    update,lights:{fog: fogLight,distant:farLight},
    points:{card:card.position.clone(),flint:flint.position.clone(),look:V(0,-.10,.12)},
    opening:{minX:-.79,maxX:.79,minY:-.82,maxY:.88},
    camera:{position:V(.20,.05,2.55),look:V(0,-.10,.12)},
  };
}
