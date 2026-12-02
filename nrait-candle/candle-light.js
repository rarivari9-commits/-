import * as T from './vendor/three.module.js';

const clamp = T.MathUtils.clamp;
const fade = t => t*t*t*(t*(t*6-15)+10);
const hash = n => {
  const x = Math.sin(n*127.1+311.7)*43758.5453123;
  return (x-Math.floor(x))*2-1;
};
// Smooth deterministic value noise: no random frame jumps, synchronized sine
// pulses or frame-rate dependence. Different phases give each wick its own air.
const noise = x => {
  const i = Math.floor(x), a=hash(i), b=hash(i+1);
  return T.MathUtils.lerp(a,b,fade(x-i));
};

/**
 * A candle-sized source, not a room-wide pulsing fill.
 * base is the wick tip in flame.parent coordinates. Prefer sharing that parent
 * with the halo/light (the lamp group for a lantern). Separate parents also work.
 * The sprite's opaque tip moves while its bottom remains fixed at the wick.
 */
export function createCandleMotion({
  flame, halo, light, base,
  width=.13, height=.28, power=6,
  phase=0, glowSize=1.15, glowOpacity=.20,
  sourceOffset=new T.Vector3(0,0,.018),
  sheltered=false, reducedMotion=false,
}={}) {
  if (!flame || !light || !base) throw new Error('Candle motion needs flame, light and wick base');
  const anchor=base.clone(), offset=sourceOffset.clone();
  const source=new T.Vector3(), glow=new T.Vector3(), world=new T.Vector3();
  const warm=new T.Color(0xffb466), pale=new T.Color(0xffcb88);
  const state={energy:0,brightness:1,sway:0,height:height};
  flame.center.set(.5,.07);
  flame.position.copy(anchor);
  flame.material.depthWrite=false;
  flame.material.toneMapped=false;
  light.decay=2;
  // No artificial circular pool/cutoff: actual inverse-square falloff.
  light.distance=0;
  if(halo) {
    halo.material.depthWrite=false;
    halo.material.toneMapped=false;
    halo.center.set(.5,.5);
  }
  function placeFromFlameParent(object,position) {
    if(object.parent===flame.parent) object.position.copy(position);
    else {
      world.copy(position);
      flame.parent?.localToWorld(world);
      object.parent?.worldToLocal(world);
      object.position.copy(world);
    }
  }
  function update(time,burning=1) {
    const strength=clamp(Number(burning)||0,0,1);
    const t=(Number(time)||0)+phase*19.371;
    const motion=reducedMotion?.20:1;
    const shelter=sheltered?.55:1;
    const slow=noise(t*.43+11.9), air=noise(t*1.65+56.1), fine=noise(t*4.7+104.3);
    // Infrequent broad drafts, with continuous onset and recovery, not flashes.
    const draft=Math.pow(Math.max(0,noise(t*.19+207.7)),3)*noise(t*.67+36.5);
    const sway=(slow*.115+air*.043+fine*.010+draft*.18)*motion*shelter;
    const stretch=1+(slow*.063+air*.048+fine*.016-Math.abs(draft)*.10)*motion;
    const breadth=1+(air*.038-slow*.04+Math.abs(draft)*.08)*motion;
    const brightness=clamp(1+(slow*.065+air*.043+fine*.012-Math.abs(draft)*.075)*motion,.83,1.13);
    // A dying wick contracts into itself; its base never levitates upwards.
    const ignitionScale=.18+.82*Math.sqrt(strength);
    const h=height*stretch*ignitionScale;
    flame.visible=strength>.002;
    flame.position.copy(anchor);
    flame.scale.set(width*breadth*(.4+.6*Math.sqrt(strength)),h,1);
    flame.material.rotation=sway;
    flame.material.opacity=Math.min(1,strength*1.8);
    // The luminous zone moves with the bending flame. Millimetre-scale movement
    // shifts penumbrae on the desk and the lantern bars without jittering them.
    source.copy(anchor).add(offset);
    source.x-=Math.sin(sway)*h*.34;
    source.y+=Math.cos(sway)*h*.34;
    source.z+=noise(t*.73+74.2)*.006*motion;
    placeFromFlameParent(light,source);
    light.color.copy(warm).lerp(pale,clamp(.45+(brightness-1)*1.6,0,1));
    light.intensity=power*strength*brightness;
    if(halo) {
      halo.visible=flame.visible;
      glow.copy(anchor);glow.x-=Math.sin(sway)*h*.38;glow.y+=h*.40;
      placeFromFlameParent(halo,glow);
      halo.scale.setScalar(glowSize*(.97+.03*brightness));
      halo.material.opacity=glowOpacity*strength*brightness;
    }
    state.energy=strength*brightness;state.brightness=brightness;state.sway=sway;state.height=h;
    return state;
  }
  return {update,base:anchor,state};
}
