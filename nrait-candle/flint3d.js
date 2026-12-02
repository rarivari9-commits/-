import * as T from './vendor/three.module.js';

// The contact point is shared by the stone tip, the striker's lower edge,
// the spark emitter and its brief point light. No screen-space effects here.
const STRIKE_DELAY=.38;
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const clamp=T.MathUtils.clamp;
const smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x);};
const mix=(a,b,t)=>T.MathUtils.lerp(a,b,t);

function add(parent,geometry,material) {
  const mesh=new T.Mesh(geometry,material);
  mesh.castShadow=mesh.receiveShadow=true;parent.add(mesh);return mesh;
}

export function createFlint3D({reducedMotion=false}={}) {
  const group=new T.Group();group.name='interactive-flint-and-steel';
  const steelMaterial=new T.MeshStandardMaterial({
    color:0x77736a,metalness:.88,roughness:.58,
    emissive:0x6c5135,emissiveIntensity:.075,
  });
  const stoneMaterial=new T.MeshStandardMaterial({
    color:0x5c5c56,roughness:1,metalness:0,flatShading:true,
    emissive:0x3b3429,emissiveIntensity:.055,
  });

  const striker=new T.Group();striker.name='forged-steel-striker';group.add(striker);
  const steelShape=new T.Group();steelShape.scale.set(1.35,.68,1);striker.add(steelShape);
  const radius=.25,tube=.036,arc=Math.PI*1.7;
  add(steelShape,new T.TorusGeometry(radius,tube,10,48,arc),steelMaterial);
  // Close the ends of the horseshoe; it is a solid piece of iron.
  for(const [angle,direction] of [[0,-1],[arc,1]]) {
    const cap=add(steelShape,new T.CircleGeometry(tube,10),steelMaterial);
    cap.position.set(Math.cos(angle)*radius,Math.sin(angle)*radius,0);
    cap.quaternion.setFromUnitVectors(V(0,0,1),V(-Math.sin(angle)*direction,Math.cos(angle)*direction,0));
  }

  // Bake the stone's irregular shape, then put its highest vertex at its local
  // origin. The mesh origin is therefore the actual striking tip, not its centre.
  const stoneGeometry=new T.DodecahedronGeometry(.145,0);
  stoneGeometry.applyMatrix4(new T.Matrix4().compose(V(),
    new T.Quaternion().setFromEuler(new T.Euler(.22,.37,.33)),V(1.25,.85,.85)));
  const vertices=stoneGeometry.attributes.position;
  let tip=V(0,-Infinity,0);
  for(let i=0;i<vertices.count;i++)if(vertices.getY(i)>tip.y)tip.set(vertices.getX(i),vertices.getY(i),vertices.getZ(i));
  stoneGeometry.translate(-tip.x,-tip.y,-tip.z);stoneGeometry.computeVertexNormals();
  const stone=add(group,stoneGeometry,stoneMaterial);stone.name='flint-stone';

  const contact=V(0,.11-(radius+tube)*.68,0);
  const steelContact=V(0,.11,0),stoneContact=contact.clone();
  const steelRest=V(.035,.155,-.012),stoneRest=V(-.025,contact.y-.045,.024);
  const steelHover=V(.13,.235,-.018),stoneHover=V(-.12,contact.y-.15,.03);
  striker.position.copy(steelRest);striker.rotation.z=-.08;
  stone.position.copy(stoneRest);stone.rotation.z=.08;

  // An invisible, non-rendered physical hit volume keeps hover stable when the
  // two pieces move apart. Explicit Raycaster.intersectObject(hitObject) works
  // on this mesh; no transparent surface is ever drawn over the real objects.
  const hitObject=new T.Mesh(new T.BoxGeometry(1.10,1.02,.46),new T.MeshBasicMaterial({visible:false}));
  hitObject.name='flint-hit-volume';hitObject.position.set(0,-.04,0);
  hitObject.visible=false;group.add(hitObject);

  const sparkRoot=new T.Group();sparkRoot.name='flint-contact-sparks';group.add(sparkRoot);
  let seed=28731;
  const random=()=>((seed=seed*16807%2147483647)-1)/2147483646;
  const sparkGeometry=new T.SphereGeometry(.007,4,3),sparks=[];
  for(let i=0;i<(reducedMotion?12:28);i++) {
    const material=new T.MeshBasicMaterial({color:i%4?0xffc06a:0xffeed1});
    const mesh=new T.Mesh(sparkGeometry,material);mesh.visible=false;sparkRoot.add(mesh);
    const direction=i%5===0?-1:1;
    sparks.push({mesh,velocity:V(direction*(.35+random()*1.1),.05+random()*.9,.12+random()*.65),
      delay:i===0?0:random()*.045,life:.19+random()*.25,size:.5+random()*.7});
  }
  const contactFlash=new T.PointLight(0xffcb7c,0,1.7,2);
  contactFlash.position.copy(contact).add(V(0,0,.025));group.add(contactFlash);
  const hotChip=new T.Mesh(new T.SphereGeometry(.014,6,4),new T.MeshBasicMaterial({color:0xffe9ba}));
  hotChip.position.copy(contact);hotChip.visible=false;sparkRoot.add(hotChip);

  let lastTime=null,lastState='',split=0;
  const fromSteel=steelRest.clone(),fromStone=stoneRest.clone();
  let fromSteelAngle=-.08,fromStoneAngle=.08;
  const windSteel=V(),windStone=V();

  function update({time=0,state='dark',t=0,hovered=false,focused=false}={}) {
    const dt=lastTime===null?1/60:clamp(time-lastTime,0,.1);lastTime=time;
    const enteringStrike=state==='ignition'&&lastState!=='ignition';
    if(enteringStrike) {
      // Preserve the exact visible pose, including a partly completed hover.
      fromSteel.copy(striker.position);fromStone.copy(stone.position);
      fromSteelAngle=striker.rotation.z;fromStoneAngle=stone.rotation.z;
      const movement=reducedMotion?.35:1;
      windSteel.copy(fromSteel).add(V(.045,.055,0).multiplyScalar(movement));
      windStone.copy(fromStone).add(V(-.018,-.026,0).multiplyScalar(movement));
    }
    group.visible=state==='dark'||(state==='ignition'&&t<.95);
    const pulse=(Math.sin(time*2.25)+1)*.5;
    if(state==='dark') {
      split=mix(split,hovered||focused?1:0,1-Math.exp(-dt*9));
      const separation=split*(reducedMotion?.55:1);
      striker.position.lerpVectors(steelRest,steelHover,separation);
      stone.position.lerpVectors(stoneRest,stoneHover,separation);
      striker.rotation.z=mix(-.08,-.19,separation);
      stone.rotation.z=mix(.08,.14,separation);
      group.scale.setScalar(1+(reducedMotion?.004:.014)*pulse);
      steelMaterial.emissiveIntensity=.065+pulse*.055+split*.055;
      stoneMaterial.emissiveIntensity=.045+pulse*.035+split*.03;
    } else if(state==='ignition') {
      group.scale.setScalar(1);
      steelMaterial.emissiveIntensity=.065;stoneMaterial.emissiveIntensity=.045;
      if(t<.14) {
        const k=smooth(t/.14);
        striker.position.lerpVectors(fromSteel,windSteel,k);
        stone.position.lerpVectors(fromStone,windStone,k);
        striker.rotation.z=mix(fromSteelAngle,reducedMotion?-.13:-.30,k);
        stone.rotation.z=mix(fromStoneAngle,.16,k);
      } else if(t<=STRIKE_DELAY) {
        // Accelerate into a single, geometrically shared contact at t=.38.
        const u=clamp((t-.14)/(STRIKE_DELAY-.14),0,1),k=u*u;
        striker.position.lerpVectors(windSteel,steelContact,k);
        stone.position.lerpVectors(windStone,stoneContact,k);
        striker.rotation.z=mix(reducedMotion?-.13:-.30,0,k);
        stone.rotation.z=mix(.16,0,k);
      } else {
        const k=smooth((t-STRIKE_DELAY)/.19),movement=reducedMotion?.4:1;
        striker.position.copy(steelContact).add(V(.075,.065,-.014).multiplyScalar(k*movement));
        stone.position.copy(stoneContact).add(V(-.025,-.038,.015).multiplyScalar(k*movement));
        striker.rotation.z=.18*k*movement;stone.rotation.z=-.06*k*movement;
      }
    }
    const age=state==='ignition'?t-STRIKE_DELAY:-1;
    contactFlash.intensity=age>=0&&age<.14?(reducedMotion?5:11)*Math.exp(-age*34):0;
    hotChip.visible=age>=0&&age<.065;
    hotChip.scale.setScalar(Math.max(.001,1-age/.065));
    for(const p of sparks) {
      const a=age-p.delay;
      p.mesh.visible=state==='ignition'&&t<.95&&a>=0&&a<p.life;
      if(p.mesh.visible) {
        const movement=reducedMotion?.55:1;
        p.mesh.position.copy(contact).addScaledVector(p.velocity,a*movement);
        p.mesh.position.y-=1.9*a*a*movement;
        p.mesh.scale.setScalar(p.size*(1-a/p.life));
      }
    }
    lastState=state;
  }
  update({time:0,state:'dark'});
  return {group,hitObject,update,strikeDelay:STRIKE_DELAY};
}
