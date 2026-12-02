import * as T from './vendor/three.module.js';
import {createProps} from './props3d.js';
import {createTurntable} from './turntable3d.js';
import {createFlint3D} from './flint3d.js';
import {createCardMount} from './card-mount.js';
import {createCardFlight} from './card-flight.js';
import {createWindow3D} from './window3d.js';
import {createCandleMotion} from './candle-light.js';
import {SoftwareRenderer} from './software3d.js';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z), clamp=T.MathUtils.clamp, lerp=T.MathUtils.lerp;
const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
let seed=71;const rand=()=>{seed=(seed*16807)%2147483647;return(seed-1)/2147483646};
function texture(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t;}
function timber(){return texture(256,1024,(g,w,h)=>{g.fillStyle='#66513a';g.fillRect(0,0,w,h);for(let i=0;i<1200;i++){let x=rand()*w;g.beginPath();g.moveTo(x,0);for(let y=0;y<h;y+=20)g.lineTo(x+Math.sin(y*.008+i)*2.1+Math.sin(y*.019+i)*.5,y);g.strokeStyle=`rgba(${i%3?'15,9,4':'201,168,120'},${.025+rand()*.12})`;g.lineWidth=.3+rand()*1.4;g.stroke();}for(let i=0;i<5;i++){let x=rand()*w,y=rand()*h;for(let j=1;j<10;j++){g.beginPath();g.ellipse(x,y,j*1.4,j*5.6,0,0,Math.PI*2);g.strokeStyle='#20140920';g.stroke();}}const d=g.getImageData(0,0,w,h);for(let i=0;i<d.data.length;i+=4){let n=(rand()-.5)*14;d.data[i]+=n;d.data[i+1]+=n;d.data[i+2]+=n;}g.putImageData(d,0,0);});}
function radial(color){return texture(128,128,g=>{let a=g.createRadialGradient(64,64,1,64,64,64);a.addColorStop(0,color);a.addColorStop(.22,color.replace(/[^,]+\)$/,'0.12)'));a.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=a;g.fillRect(0,0,128,128);});}
function fireTexture(){return texture(96,192,g=>{g.clearRect(0,0,96,192);g.shadowColor='#ff9c2d';g.shadowBlur=12;let a=g.createLinearGradient(0,0,0,192);a.addColorStop(0,'#ffe5a4');a.addColorStop(.3,'#fff2bf');a.addColorStop(.72,'#ffce62');a.addColorStop(.89,'#df7d24');a.addColorStop(1,'#456ca9');g.fillStyle=a;g.beginPath();g.moveTo(49,7);g.bezierCurveTo(37,36,14,104,24,149);g.bezierCurveTo(30,181,66,181,72,146);g.bezierCurveTo(82,102,56,63,49,7);g.fill();g.shadowBlur=0;g.fillStyle='#fff6c7';g.beginPath();g.ellipse(47,133,14,30,0,0,Math.PI*2);g.fill();});}
function shadowTexture(){return texture(128,128,g=>{const a=g.createRadialGradient(64,64,0,64,64,64);a.addColorStop(0,'rgba(0,0,0,.8)');a.addColorStop(.45,'rgba(0,0,0,.45)');a.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=a;g.fillRect(0,0,128,128);});}
export async function createScene3D({canvas,config,onStage,onStrike,onHover,onCase,onVolume,onBookUnlocked,initialBookUnlocked=false,flameButton,cardButton,caseButton,igniteButton,needleButton,volumeControl,lanternButton,windowCardButton,returnFlintButton,bookButton,fadeElement,reducedMotion=false}) {
 let renderer,software=false;
 try {
  const gl=canvas.getContext('webgl2',{antialias:true,alpha:false});
  if(!gl)throw new Error('WebGL2 unavailable');
  renderer=new T.WebGLRenderer({canvas,context:gl,antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));
  renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.1;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
 } catch { renderer=new SoftwareRenderer({canvas});software=true; }
 document.body.dataset.renderer=software?'software-3d':'webgl-3d';renderer.setClearColor(0x030303);
 const scene=new T.Scene(),room=new T.Group();scene.add(room);
 const camera=new T.PerspectiveCamera(42,1,.05,60),look=V();
 const startPos=V(.3,3.2,4.8),startLook=V(0,2.92,.4),tablePos=V(.4,2.65,6.5),tableLook=V(-.55,.55,-.5);
 camera.position.copy(startPos);look.copy(startLook);
 const wood=timber();wood.anisotropy=4;
 const woodMat=new T.MeshStandardMaterial({map:wood,bumpMap:wood,bumpScale:.018,color:0xb9a58b,roughness:.88});
 const darkWood=new T.MeshStandardMaterial({map:wood,color:0x6d5034,roughness:.93});
 const iron=new T.MeshStandardMaterial({color:0x272520,metalness:.75,roughness:.65});
 const brass=new T.MeshStandardMaterial({color:0x876438,metalness:.75,roughness:.47});
 function box(parent,w,h,d,mat,x=0,y=0,z=0,seg=1){const m=new T.Mesh(new T.BoxGeometry(w,h,d,seg,seg,seg),mat);m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;parent.add(m);return m;}
 // The destination is a real perpendicular LEFT wall, across open floor from
 // the desk. Its own coordinates keep the embedded card and its scar together.
 const leftWall=new T.Group();leftWall.position.set(-4.35,0,-1.5);leftWall.rotation.y=Math.PI/2;room.add(leftWall);
 for(let i=-12;i<=7;i++){
  const mat=woodMat.clone();mat.color.multiplyScalar(.65+rand()*.25);
  // Real opening: wall planks are split around the recessed window.
  const lo=i*.75-.365,hi=i*.75+.365,holeLo=-3.94,holeHi=-2.36;
  if(hi<=holeLo||lo>=holeHi)box(leftWall,.73,5,.16,mat,i*.75,1.5,-.08,3);
  else {
   if(lo<holeLo)box(leftWall,holeLo-lo,5,.16,mat,(lo+holeLo)/2,1.5,-.08,3);
   if(hi>holeHi)box(leftWall,hi-holeHi,5,.16,mat,(hi+holeHi)/2,1.5,-.08,3);
   const a=Math.max(lo,holeLo),b=Math.min(hi,holeHi);
   box(leftWall,b-a,1.98,.16,mat,(a+b)/2,-.01,-.08,3);
   box(leftWall,b-a,1.32,.16,mat,(a+b)/2,3.34,-.08,3);
  }
  for(const y of[-.72,3.1]){const n=new T.Mesh(new T.SphereGeometry(.016,6,4),iron);n.scale.z=.35;n.position.set(i*.75,y,.026);leftWall.add(n);}
 }
 // Opaque backing seals the decorative gaps between the planks. Four
 // joined slabs preserve the actual window aperture and nothing else.
 const wallMin=-9.38,wallMax=5.63,holeLo=-3.94,holeHi=-2.36;
 box(leftWall,holeLo-wallMin,5,.08,darkWood,(wallMin+holeLo)/2,1.5,-.20,3);
 box(leftWall,wallMax-holeHi,5,.08,darkWood,(holeHi+wallMax)/2,1.5,-.20,3);
 box(leftWall,holeHi-holeLo,1.98,.08,darkWood,(holeLo+holeHi)/2,-.01,-.20,3);
 box(leftWall,holeHi-holeLo,1.32,.08,darkWood,(holeLo+holeHi)/2,3.34,-.20,3);
 box(room,11.5,5,.08,darkWood,.75,1.5,-3.95,3);
 box(leftWall,18,.12,.14,darkWood,-1.7,-.72,.04,3);box(leftWall,18,.14,.14,darkWood,-1.7,3.1,.04,3);
 for(let i=-6;i<=8;i++)box(room,.73,5,.16,darkWood,i*.75,1.5,-3.82,3);
 // A bounded desk, with a front edge and legs; it no longer fills the room.
 for(let i=-3;i<=3;i++)box(room,.69,.17,3.25,woodMat,i*.7,-.095,.1,3);
 box(room,4.9,.19,.12,darkWood,0,-.19,1.73,3);
 for(const x of[-2.1,2.1])for(const z of[-1.1,1.35])box(room,.15,1.25,.15,darkWood,x,-.77,z);
 for(let i=-8;i<=8;i++)box(room,.73,.12,11,darkWood,i*.75,-1.45,1,2);
 const props=createProps({wood:woodMat,brass});room.add(props.book,props.penCase,props.candle);
 const bookMaterials=new Map();
 props.book.traverse(object=>{if(!object.isMesh)return;
  const copy=mat=>{if(!bookMaterials.has(mat)){const copy=mat.clone();copy.emissive?.setHex(0x8a5d2c);bookMaterials.set(mat,copy);}return bookMaterials.get(mat);};
  object.material=Array.isArray(object.material)?object.material.map(copy):copy(object.material);
 });
 props.book.position.set(-1.33,.012,.67);props.book.rotation.y=-.24;props.book.scale.setScalar(.86);
 props.penCase.position.set(1.25,.008,.43);props.penCase.rotation.y=.14;
 props.candle.position.set(.05,0,-.20);
 const player=createTurntable({wood:woodMat,brass,volume:config.music?.volume??.22});player.group.position.set(-1.45,0,-.80);player.group.scale.setScalar(1.08);player.group.rotation.y=.08;room.add(player.group);
 const flamePoint=props.flamePosition.clone().add(props.candle.position),fireMap=fireTexture(),glowMap=radial('rgba(255,166,64,0.55)');
 const flame=new T.Sprite(new T.SpriteMaterial({map:fireMap,transparent:true,depthWrite:false}));flame.scale.set(.13,.28,1);flame.position.copy(flamePoint).add(V(0,.12,0));room.add(flame);
 const halo=new T.Sprite(new T.SpriteMaterial({map:glowMap,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));halo.position.copy(flame.position);halo.scale.set(1.6,1.6,1);room.add(halo);
 const candleLight=new T.PointLight(0xffbd76,8,7,2);candleLight.position.copy(flame.position);candleLight.castShadow=true;candleLight.shadow.mapSize.set(1024,1024);candleLight.shadow.bias=-.0006;candleLight.shadow.normalBias=.012;room.add(candleLight);
 const bounce=new T.AmbientLight(0xd2a06a,.015);room.add(bounce);
 const reflectedLight=new T.PointLight(0xf1cf9e,0,5,2);reflectedLight.position.set(.6,.8,1.2);room.add(reflectedLight);
 const deskMotion=createCandleMotion({flame,halo,light:candleLight,base:flamePoint.clone().add(V(0,-.025,0)),power:6,phase:1.7,glowSize:1.1,glowOpacity:.18,reducedMotion});
 candleLight.shadow.camera.near=.04;candleLight.shadow.camera.far=16;candleLight.shadow.normalBias=.007;candleLight.shadow.radius=2.5;
 const contact=shadowTexture();
 for(const [x,z,w,d] of[[-1.33,.67,1.25,1.5],[1.25,.43,2,.9],[.05,-.20,1.15,1],[-1.45,-.80,1.95,1.45]]){const sh=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map:contact,transparent:true,depthWrite:false,opacity:.85}));sh.rotation.x=-Math.PI/2;sh.position.set(x,.004,z);room.add(sh);}
 // Lantern is already burning far to the left while the desk is visible. On
 // arrival only its inner edge and the future leather pull remain in frame.
 const lamp=new T.Group();lamp.position.set(-.8,2.05,.25);leftWall.add(lamp);
 box(lamp,.6,.07,.45,iron,0,-.43,0);box(lamp,.64,.08,.48,iron,0,.5,0);
 const roof=new T.Mesh(new T.ConeGeometry(.46,.27,4),iron);roof.rotation.y=Math.PI/4;roof.position.y=.67;lamp.add(roof);
 for(const x of[-.27,.27])for(const z of[-.19,.19])box(lamp,.026,.93,.026,iron,x,.035,z);
 const loop=new T.Mesh(new T.TorusGeometry(.095,.015,6,20),iron);loop.position.y=.91;lamp.add(loop);
 const stub=new T.Mesh(new T.CylinderGeometry(.135,.16,.47,20),new T.MeshStandardMaterial({color:0xd1b887,roughness:.9,emissive:0x9b6a35,emissiveIntensity:0}));stub.position.y=-.16;lamp.add(stub);
 const lampFire=new T.Sprite(new T.SpriteMaterial({map:fireMap,transparent:true,depthWrite:false}));lampFire.position.set(0,.17,0);lampFire.scale.set(.15,.32,1);lamp.add(lampFire);
 const lampGlow=new T.Sprite(new T.SpriteMaterial({map:glowMap,blending:T.AdditiveBlending,transparent:true,depthWrite:false}));lampGlow.position.set(0,.18,.04);lampGlow.scale.set(1.35,1.35,1);lamp.add(lampGlow);
 const strapMat=new T.MeshStandardMaterial({color:0x926642,roughness:.9});
 const lampPull=box(lamp,.085,.42,.026,strapMat,.24,-.62,.19);lampPull.rotation.z=-.06;lampPull.name='future-window-pull';
 const pullRivet=new T.Mesh(new T.SphereGeometry(.012,6,4),brass);pullRivet.position.set(.24,-.45,.209);lamp.add(pullRivet);
 const lanternLight=new T.PointLight(0xffb86e,0,10,2);lanternLight.position.set(-.56,2.3,.66);lanternLight.castShadow=true;lanternLight.shadow.mapSize.set(1024,1024);lanternLight.shadow.bias=-.001;lamp.add(lanternLight);
 lanternLight.shadow.camera.near=.025;lanternLight.shadow.camera.far=14;lanternLight.shadow.normalBias=.006;lanternLight.shadow.radius=2;
 const lampMotion=createCandleMotion({flame:lampFire,halo:lampGlow,light:lanternLight,base:V(0,.082,0),width:.14,height:.29,power:5.5,phase:8.4,glowSize:.95,glowOpacity:.17,sheltered:true,reducedMotion});
 // Prime transforms so both geometric fallback shadows and GPU shadows use
 // the lantern's actual flame source inside its iron cage.
 lampMotion.update(0,1);
 const lanternBounce=new T.PointLight(0xd19a5b,0,1.8,2);lanternBounce.position.set(.12,-.18,.37);lamp.add(lanternBounce);
 // The first tableau remains isolated from the room until the striker moves.
 const flintModel=createFlint3D({reducedMotion}),flint=flintModel.group;flint.position.set(0,2.95,.55);scene.add(flint);
 const introLight=new T.PointLight(0xe7c998,3.5,2.7,2);introLight.position.set(-.45,3.45,1.6);scene.add(introLight);
 const loader=new T.TextureLoader();
 const [cardMap,backMap]=await Promise.all([loader.loadAsync(config.images.card),loader.loadAsync(config.images.cardBack||config.images.card)]);
 for(const map of[cardMap,backMap]){map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;}
 const windowScene=createWindow3D({wood:woodMat,iron,brass,cardMap,backMap,reducedMotion});
 windowScene.group.position.set(-3.15,1.8,0);leftWall.add(windowScene.group);windowScene.group.visible=false;
 const cardRig=new T.Group();room.add(cardRig);cardRig.visible=false;
 const cw=.408,ch=.62064;
 const cardMat=new T.MeshStandardMaterial({map:cardMap,roughness:.95,color:0xffffff,side:T.FrontSide,shadowSide:T.DoubleSide,emissive:0xd3ad78,emissiveMap:cardMap,emissiveIntensity:.025});
 const backMat=new T.MeshStandardMaterial({map:backMap,roughness:.95,color:0xffffff,side:T.FrontSide,shadowSide:T.DoubleSide,emissive:0xd3ad78,emissiveMap:backMap,emissiveIntensity:.025});
 const face=new T.Mesh(new T.PlaneGeometry(cw,ch,4,6),cardMat);face.position.set(cw/2,-ch/2,.0025);face.castShadow=true;cardRig.add(face);
 const back=new T.Mesh(new T.PlaneGeometry(cw,ch,4,6),backMat);back.position.set(cw/2,-ch/2,-.0025);back.rotation.y=Math.PI;cardRig.add(back);
 const stockMat=new T.MeshStandardMaterial({color:0xa58960,roughness:1}),hiddenStock=new T.MeshBasicMaterial({visible:false});
 const stock=new T.Mesh(new T.BoxGeometry(cw,ch,.004),[stockMat,stockMat,stockMat,stockMat,hiddenStock,hiddenStock]);
 stock.position.set(cw/2,-ch/2,0);stock.castShadow=true;cardRig.add(stock);
 const mount=createCardMount(cw,ch),{localAnchor,localRest}=mount;
 const sideRotation=new T.Quaternion().setFromAxisAngle(V(0,1,0),Math.PI/2);
 const flight=createCardFlight({width:cw,height:ch,mount,wallPosition:leftWall.position,wallQuaternion:sideRotation});
 const cut=new T.Group();leftWall.add(cut);cut.visible=false;
 const [cutA,cutB]=mount.contact,cutDelta=V().subVectors(cutB,cutA),cutLength=cutDelta.length();
 const cutMesh=new T.Mesh(new T.PlaneGeometry(.009,cutLength+.018),new T.MeshBasicMaterial({color:0x130c06,side:T.DoubleSide}));
 cutMesh.position.copy(cutA).add(cutB).multiplyScalar(.5);cutMesh.rotation.z=Math.atan2(-cutDelta.x,cutDelta.y);cut.add(cutMesh);
 // Fine exposed wood fibers follow the real slit rather than pinning a corner.
 for(const side of[-1,1]){
  const fiber=new T.Mesh(new T.PlaneGeometry(.002,cutLength*.97),new T.MeshStandardMaterial({color:side>0?0x97724b:0x3e2716,roughness:1,side:T.DoubleSide}));
  fiber.position.copy(cutMesh.position).add(V(Math.cos(cutMesh.rotation.z)*side*.005,Math.sin(cutMesh.rotation.z)*side*.005,.0004));fiber.rotation.z=cutMesh.rotation.z;cut.add(fiber);
 }
 // A depth-tested wall shadow is the software renderer's shadow-map substitute.
 const shadowPoints=[],localRestQ=new T.Quaternion().setFromEuler(localRest),lightLocal=lanternLight.position.clone().add(lamp.position);
 for(const vertex of mount.exposedPolygon){const p=vertex.clone();p.applyQuaternion(localRestQ).add(localAnchor);const k=(.007-lightLocal.z)/(p.z-lightLocal.z);shadowPoints.push(V(lightLocal.x+(p.x-lightLocal.x)*k,lightLocal.y+(p.y-lightLocal.y)*k,.007));}
 const shadowTriangles=[];for(let i=1;i<shadowPoints.length-1;i++)shadowTriangles.push(shadowPoints[0],shadowPoints[i],shadowPoints[i+1]);
 const shGeo=new T.BufferGeometry().setFromPoints(shadowTriangles);
 const cardShadow=new T.Mesh(shGeo,new T.MeshBasicMaterial({color:0x000000,transparent:true,opacity:.28,depthWrite:false,side:T.DoubleSide}));cardShadow.visible=false;leftWall.add(cardShadow);
 const smoke=[],smokeMap=radial('rgba(172,169,157,0.22)');for(let i=0;i<14;i++){const s=new T.Sprite(new T.SpriteMaterial({map:smokeMap,transparent:true,depthWrite:false}));s.visible=false;room.add(s);smoke.push(s);}
 let returnedOnce=!!initialBookUnlocked;
 props.setBookOpen?.(returnedOnce);
 let state='dark',time=0,t0=0,rest0=0,last=performance.now(),alive=true,frame=0,panel=false,caseOpen=false,lidAngle=0,hover=null,prevHover=null,slide=0,musicPlaying=false,needleDown=false,musicMix=0,struck=false,musicVolume=config.music?.volume??.22;
 const ray=new T.Raycaster(),pointer=new T.Vector2(20,20),mouse={x:0,y:0};
 const restPos=V(-.952,1.70,1.457).applyQuaternion(sideRotation).add(leftWall.position),restLook=V(-.342,1.903,.35).applyQuaternion(sideRotation).add(leftWall.position);
 const mobileRestPos=V(-.952,1.70,2.1).applyQuaternion(sideRotation).add(leftWall.position),mobileRestLook=V(-.02,1.903,.35).applyQuaternion(sideRotation).add(leftWall.position);
 const screenRight=V().subVectors(restLook,restPos).cross(V(0,1,0)).normalize();

 const windowLocalPosition=windowScene.group.position.clone().add(windowScene.camera.position),windowLocalLook=windowScene.group.position.clone().add(windowScene.camera.look);
 const windowPosition=windowLocalPosition.clone().applyQuaternion(sideRotation).add(leftWall.position),windowLook=windowLocalLook.clone().applyQuaternion(sideRotation).add(leftWall.position);
 const mobileWindowPosition=windowLocalPosition.clone().add(V(0,.08,.45)).applyQuaternion(sideRotation).add(leftWall.position);
 const windowRight=V().subVectors(windowLook,windowPosition).cross(V(0,1,0)).normalize();
 const travelFrom=V(),travelLookFrom=V();
 const setStage=s=>{state=s;t0=time;document.body.dataset.phase=s;onStage?.(s);};
 const ignite=()=>{if(state==='dark')setStage('ignition');};
 const start=()=>{if(state==='lit')setStage('smoke');};
 function goToWindow(){if(state!=='rest'||panel)return;travelFrom.copy(camera.position);travelLookFrom.copy(look);setStage('lamp-smoke');}
 function returnToStart(){if(state!=='window'||panel)return;returnedOnce=true;setStage('returning');}
 function openBook(){if(state==='lit'&&returnedOnce)setStage('book-fade');}
 function closeBook(){if(state==='book')setStage('book-return');}
 function resetJourney(){
  panel=false;slide=0;room.position.set(0,0,0);cardRig.visible=false;cut.visible=false;cardShadow.visible=false;
  struck=false;caseOpen=false;lidAngle=0;props.lid.rotation.x=0;caseButton.setAttribute('aria-expanded','false');caseButton.setAttribute('aria-label','Открыть футляр с пером');
  props.setBookOpen?.(returnedOnce);hover=prevHover=null;pointer.set(20,20);mouse.x=mouse.y=0;
  windowScene.group.visible=false;setStage('dark');
 }
 function toggleCase(){if(state!=='lit')return;caseOpen=!caseOpen;caseButton.setAttribute('aria-expanded',String(caseOpen));caseButton.setAttribute('aria-label',caseOpen?'Закрыть футляр с пером':'Открыть футляр с пером');onCase?.(caseOpen);}
 const setPanel=b=>{panel=b;};
 const setMusicPlaying=b=>{musicPlaying=!!b;};
 const setNeedleDown=b=>{needleDown=!!b;needleButton?.setAttribute('aria-pressed',String(needleDown));needleButton?.setAttribute('aria-label',needleDown?'Поднять иглу проигрывателя':'Опустить иглу на пластинку');};
 const setMusicVolume=value=>{musicVolume=clamp(Number(value)||0,0,1);player.setVolume(musicVolume);if(volumeControl){volumeControl.value=String(Math.round(musicVolume*100));volumeControl.setAttribute('aria-valuenow',String(Math.round(musicVolume*100)));}};
 function resize(){renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.fov=innerWidth<650?57:42;camera.updateProjectionMatrix();}resize();addEventListener('resize',resize);
 function move(e){pointer.set(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2);mouse.x=pointer.x;mouse.y=pointer.y;}
 function hit(){
  ray.setFromCamera(pointer,camera);
  if(state==='dark')return ray.intersectObject(flint,true).length?'ignite':null;
  if(state==='lit'){
   const f=ray.intersectObject(flame)[0];if(f&&f.uv.y>.08&&f.uv.y<.96&&Math.abs(f.uv.x-.5)<.12+.18*Math.sin(f.uv.y*Math.PI))return'flame';
   if(ray.intersectObject(player.volumeTab,true).length||ray.intersectObject(player.volumeTrack,true).length)return'volume';
   if(ray.intersectObject(player.tonearm,true).length)return'needle';
   if(ray.intersectObject(props.penCase,true).length)return'case';
   if(returnedOnce&&ray.intersectObject(props.book,true).length)return'book';
  }
  if(state==='rest'&&!panel){
   const f=ray.intersectObject(lampFire)[0];
   if(f&&f.uv.y>.07&&f.uv.y<.98&&Math.abs(f.uv.x-.5)<.29)return'lantern';
   if(ray.intersectObject(face).length)return'card';
  }
  if(state==='window'&&!panel){
   if(ray.intersectObject(windowScene.cardTarget).length)return'window-card';
   if(ray.intersectObject(windowScene.flintTarget,true).length)return'window-flint';
  }
  return null;
 }
 let down=null,dragId=null;
 function dragVolume(e){
  const a=player.group.localToWorld(player.volumeStart.clone()).project(camera),b=player.group.localToWorld(player.volumeEnd.clone()).project(camera);
  const ax=(a.x+1)*innerWidth/2,ay=(1-a.y)*innerHeight/2,bx=(b.x+1)*innerWidth/2,by=(1-b.y)*innerHeight/2,dx=bx-ax,dy=by-ay;
  const value=clamp(((e.clientX-ax)*dx+(e.clientY-ay)*dy)/(dx*dx+dy*dy),0,1);setMusicVolume(value);onVolume?.(value);
 }
 const pm=e=>{move(e);if(dragId===e.pointerId){e.preventDefault();dragVolume(e);}};
 const leave=()=>{if(dragId===null)pointer.set(20,20);};
 const pd=e=>{move(e);down=hit();if(down)e.preventDefault();if(down==='volume'){dragId=e.pointerId;canvas.setPointerCapture(e.pointerId);dragVolume(e);}};
 const pu=e=>{move(e);if(dragId===e.pointerId){dragVolume(e);if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId);dragId=null;down=null;return;}const h=hit();if(h&&h===down)({ignite:igniteButton,flame:flameButton,case:caseButton,card:cardButton,needle:needleButton,lantern:lanternButton,'window-card':windowCardButton,'window-flint':returnFlintButton,book:bookButton}[h])?.click();down=null;};
 const cancel=e=>{if(dragId===e.pointerId){if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId);dragId=null;}down=null;};
 canvas.addEventListener('pointermove',pm);canvas.addEventListener('pointerleave',leave);canvas.addEventListener('pointerdown',pd);canvas.addEventListener('pointerup',pu);canvas.addEventListener('pointercancel',cancel);
 function placeButton(el,point,w,h){if(!el)return;const p=point.clone().project(camera);el.style.left=`${(p.x+1)*innerWidth/2}px`;el.style.top=`${(1-p.y)*innerHeight/2}px`;el.style.width=`${w}px`;el.style.height=`${h}px`;}
 function update(){
  if(!alive)return;frame=requestAnimationFrame(update);
  const narrow=innerWidth<650,wallCamera=narrow?mobileRestPos:restPos,wallLook=narrow?mobileRestLook:restLook;
  const now=performance.now(),elapsed=(now-last)/1000,dt=Math.min(elapsed,.06);last=now;time+=elapsed;let t=time-t0;
  // Reset before lights and the rendered frame; never inherit smoke elapsed time.
  if(state==='smoke'&&t>=config.timings.smoke){setStage('flight');cardRig.visible=true;t=0;}
  if(state==='lamp-smoke'&&t>=.75){slide=0;setStage('window-travel');t=0;}
  if(state==='returning'&&t>=.65){resetJourney();t=0;}
  if(state==='book-fade'&&t>=(reducedMotion?.1:.7)){setStage('book');t=0;}
  if(state==='book-return'&&t>=(reducedMotion?.1:.7)){setStage('lit');t=0;}
  let burning=['lit','book-fade','book-return'].includes(state)?1:state==='ignition'?smooth((t-.9)/.8):0;if(state==='smoke')burning=Math.max(0,1-t*8);
  const deskEnergy=deskMotion.update(time,burning).energy;
  bounce.intensity=deskEnergy*.014;reflectedLight.intensity=deskEnergy*.27;
  const onWall=['flight','impact','rest'].includes(state),atWindow=['window-travel','window','returning'].includes(state),roomVisible=!['dark','book'].includes(state);
  // This fallback decal belongs only to the solid lit wall. It must never
  // project across the actual window opening after its lantern is put out.
  if(!onWall)cardShadow.visible=false;
  const lanternReveal=state==='ignition'?smooth((t-.65)/1.1):state==='lamp-smoke'?Math.max(0,1-t*7):atWindow?0:roomVisible?1:0;
  lamp.visible=roomVisible;const lampEnergy=lampMotion.update(time,lanternReveal).energy;
  lanternBounce.intensity=lampEnergy*.12;stub.material.emissiveIntensity=lampEnergy*.05;
  windowScene.update({time,visible:atWindow,light:state==='window-travel'?smooth(t/.9):state==='window'||state==='returning'?1:0,hovered:hover,focused:document.activeElement===windowCardButton?'window-card':document.activeElement===returnFlintButton?'window-flint':null});
  if(fadeElement)fadeElement.style.opacity=String(state==='book'?1:state==='book-fade'?smooth(t/(reducedMotion?.1:.65)):state==='book-return'?1-smooth(t/(reducedMotion?.1:.65)):state==='returning'?smooth(t/.45):state==='dark'?1-smooth(t/.4):0);
  introLight.intensity=state==='dark'?3.5:state==='ignition'?3.5*(1-smooth((t-.55)/.45)):0;room.visible=roomVisible;flint.visible=state==='dark'||(state==='ignition'&&t<1.05);
  flintModel.update({time,state,t,hovered:hover==='ignite',focused:document.activeElement===igniteButton});
  if(state==='dark'){camera.position.copy(startPos);look.copy(startLook);}
  if(state==='ignition'){
   if(!struck&&t>=flintModel.strikeDelay){struck=true;onStrike?.();}
   const k=smooth((t-.55)/(reducedMotion?.5:1.8));camera.position.lerpVectors(startPos,tablePos,k);look.lerpVectors(startLook,tableLook,k);
   if(t>(reducedMotion?1.25:2.45)){if(returnedOnce)onBookUnlocked?.();setStage('lit');}
  }
  if(state==='lit'){camera.position.lerp(tablePos.clone().add(V(mouse.x*.025,mouse.y*.015,0)),dt*4);look.lerp(tableLook,dt*4);}
  lidAngle=lerp(lidAngle,caseOpen?-1.8:0,1-Math.exp(-dt*7));props.lid.rotation.x=lidAngle;
  props.wick.material.emissiveIntensity=burning*.5+(state==='smoke'?.5*Math.exp(-t*3):0);
  musicMix=lerp(musicMix,needleDown?1:0,1-Math.exp(-dt*5));player.tonearm.rotation.y=lerp(player.armRest,player.armPlay,smooth(musicMix));player.tonearm.position.y=(player.armBaseY??.35)+Math.sin(musicMix*Math.PI)*.045;
  if(needleDown||musicMix>.005)player.platter.rotation.y+=dt*3.49*musicMix;
  for(let i=0;i<smoke.length;i++){
   const a=t-i*.045,s=smoke[i];s.visible=['smoke','lamp-smoke'].includes(state)&&a>0&&a<1.1;
   if(s.visible){const origin=state==='lamp-smoke'?lamp.position.clone().add(V(0,.10,0)).applyQuaternion(sideRotation).add(leftWall.position):flamePoint;
    s.position.copy(origin).add(V(Math.sin(a*3+i)*a*.035,a*.36,0));s.scale.setScalar(.055+a*.15);s.material.opacity=Math.sin(a/1.1*Math.PI)*.32;}
  }
  if(state==='flight'){
   const f=clamp(t/(reducedMotion?.4:config.timings.flight),0,1),pose=flight.sample(f);
   cardRig.position.copy(pose.position);cardRig.quaternion.copy(pose.quaternion);
   const follow=smooth((f-.05)/.95);camera.position.lerpVectors(tablePos,wallCamera,follow);
   const lagCenter=flight.centerAt(Math.max(0,f-.08));look.lerpVectors(tableLook,lagCenter,smooth(f*3));look.lerp(wallLook,smooth((f-.82)/.18));
   if(f>=1){cut.visible=true;cardShadow.visible=software;rest0=time;setStage('impact');}
  }
  if(state==='impact'||state==='rest'){
   const a=time-rest0,shake=Math.exp(-a*22),pose=flight.impact(a);
   cardRig.position.copy(pose.position);cardRig.quaternion.copy(pose.quaternion);
   cut.visible=pose.seat>.3;cardShadow.visible=software&&pose.seat>=1;
   slide=lerp(slide,panel?(narrow?.04:.85):0,1-Math.exp(-dt*4.5));room.position.copy(screenRight).multiplyScalar(-slide);
   camera.position.lerp(wallCamera,dt*5);look.lerp(wallLook,dt*5);
   if(!reducedMotion&&a<.24)camera.position.add(V(Math.sin(a*91)*shake*.018,Math.sin(a*73)*shake*.018,0));
   if(state==='impact'&&a>config.timings.settle)setStage('rest');
  }
  if(state==='window-travel'){
   const k=smooth(t/(reducedMotion?.45:2.15));
   camera.position.lerpVectors(travelFrom,narrow?mobileWindowPosition:windowPosition,k);
   look.lerpVectors(travelLookFrom,windowLook,k);
   if(k>=1)setStage('window');
  }
  if(state==='window'){
   slide=lerp(slide,panel?(narrow?.08:.82):0,1-Math.exp(-dt*4.5));
   room.position.copy(windowRight).multiplyScalar(slide);
   camera.position.lerp((narrow?mobileWindowPosition:windowPosition).clone().add(V(mouse.x*.008,mouse.y*.008,0)),1-Math.exp(-dt*4));
   look.lerp(windowLook,1-Math.exp(-dt*4));
  }
  if(!onWall&&state!=='window'){
   if(state==='lamp-smoke'||state==='returning')room.position.lerp(V(),1-Math.exp(-dt*5));
   else room.position.set(0,0,0);
  }
  camera.lookAt(look);scene.updateMatrixWorld(true);
  hover=hit();canvas.style.cursor=dragId!==null?'grabbing':hover==='volume'?'ew-resize':hover?'pointer':'default';if(hover!==prevHover){onHover?.(!!hover);prevHover=hover;}
  const cardGlow=(hover==='card'||document.activeElement===cardButton)?.36:state==='flight'?.06:.045;cardMat.emissiveIntensity=lerp(cardMat.emissiveIntensity,cardGlow,1-Math.exp(-dt*9));backMat.emissiveIntensity=state==='flight'?.06:.025;
  const bookGlow=(hover==='book'||document.activeElement===bookButton)&&state==='lit'&&returnedOnce?.14:0;
  for(const mat of bookMaterials.values())if(mat.emissive)mat.emissiveIntensity=lerp(mat.emissiveIntensity,bookGlow,1-Math.exp(-dt*8));
  if(bookButton)bookButton.hidden=state!=='lit'||!returnedOnce;
  placeButton(bookButton,props.book.getWorldPosition(V()).add(V(0,.15,0)),170,110);
  igniteButton.hidden=state!=='dark';flameButton.hidden=state!=='lit';caseButton.hidden=state!=='lit';cardButton.hidden=state!=='rest'||panel;
  if(needleButton)needleButton.hidden=state!=='lit';if(volumeControl)volumeControl.hidden=state!=='lit';
  if(lanternButton)lanternButton.hidden=state!=='rest'||panel;
  if(windowCardButton)windowCardButton.hidden=state!=='window'||panel;
  if(returnFlintButton)returnFlintButton.hidden=state!=='window'||panel;
  placeButton(lanternButton,lampFire.getWorldPosition(V()).add(V(0,.12,0)),38,68);
  placeButton(windowCardButton,windowScene.card.getWorldPosition(V()),100,145);
  placeButton(returnFlintButton,windowScene.flint.getWorldPosition(V()),100,60);
  placeButton(igniteButton,flint.getWorldPosition(V()),140,90);placeButton(flameButton,flame.getWorldPosition(V()),35,65);placeButton(caseButton,props.penCase.getWorldPosition(V()).add(V(0,.2,0)),180,95);placeButton(cardButton,cardRig.localToWorld(V(cw/2,-ch/2,.02)),170,270);
  placeButton(needleButton,player.needleHit.getWorldPosition(V()),28,28);placeButton(volumeControl,player.group.localToWorld(player.volumeHitPoint?.clone()??V(player.volumeTab.position.x,.12,.555)),100,24);
  renderer.render(scene,camera);
 }
 setMusicVolume(musicVolume);setMusicPlaying(false);setNeedleDown(false);
 if(initialBookUnlocked){camera.position.copy(tablePos);look.copy(tableLook);setStage('lit');}
 else setStage('dark');
 update();
 return {ignite,start,goToWindow,returnToStart,openBook,closeBook,toggleCase,setPanel,setMusicPlaying,setNeedleDown,setMusicVolume,get state(){return state;},get caseOpen(){return caseOpen;},get renderer(){return software?'software-3d':'webgl-3d';},dispose(){alive=false;cancelAnimationFrame(frame);removeEventListener('resize',resize);canvas.removeEventListener('pointermove',pm);canvas.removeEventListener('pointerleave',leave);canvas.removeEventListener('pointerdown',pd);canvas.removeEventListener('pointerup',pu);canvas.removeEventListener('pointercancel',cancel);scene.traverse(o=>{o.geometry?.dispose();for(const m of(o.material?(Array.isArray(o.material)?o.material:[o.material]):[]))m.dispose();});renderer.dispose();}};
}
