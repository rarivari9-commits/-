import * as T from './vendor/three.module.js';
const V = (x=0,y=0,z=0) => new T.Vector3(x,y,z);
const smooth = t => { t=T.MathUtils.clamp(t,0,1); return t*t*(3-2*t); };

export function createCardFlight({width,height,mount,wallPosition,wallQuaternion}) {
  const halfCard=V(width/2,-height/2,0);
  const restQuaternion=wallQuaternion.clone().multiply(mount.localQuaternion);
  const anchor=mount.localAnchor.clone().applyQuaternion(wallQuaternion).add(wallPosition);
  const insertion=mount.insertion.clone().applyQuaternion(wallQuaternion);
  const entryAnchor=anchor.clone().add(insertion);
  const entryCenter=halfCard.clone().applyQuaternion(restQuaternion).add(entryAnchor);
  const outward=mount.outward.clone().applyQuaternion(wallQuaternion);
  const launch=V(2.9,1.16,1.2);
  // Cross the FREE front of the desk, then round the cabinet's left side.
  // The horn reaches y=2.33 and z=.02: a direct diagonal would cut through it.
  // Two tangent-matched arcs keep the entire spinning card in open air; the
  // final straight run still arrives edge-first without easing to a hover.
  const turn=.63, split=.88, run=.5;
  const approachEnd=entryCenter.clone().addScaledVector(outward,run);
  const waypoint=V(-3.15,1.25,.55),turnVelocity=V(-4,-.4,-6);
  const frontCurve=new T.CubicBezierCurve3(launch,V(.70,1.30,1.60),waypoint.clone().addScaledVector(turnVelocity,-turn/3),waypoint);
  const sideCurve=new T.CubicBezierCurve3(waypoint,waypoint.clone().addScaledVector(turnVelocity,(split-turn)/3),approachEnd.clone().addScaledVector(outward,run*(split-turn)/(3*(1-split))),approachEnd);
  // A derivative bound lets the clearance test certify the complete swept
  // volume between samples, including any orientation of the spinning card.
  const curveSpeed=(c,duration)=>3*Math.max(c.v0.distanceTo(c.v1),c.v1.distanceTo(c.v2),c.v2.distanceTo(c.v3))/duration;
  const maxCenterSpeed=Math.max(curveSpeed(frontCurve,turn),curveSpeed(sideCurve,split-turn),run/(1-split));
  const launchQ=new T.Quaternion().setFromEuler(new T.Euler(Math.PI/2,.10,.22));
  function centerAt(progress) {
    const f=T.MathUtils.clamp(progress,0,1);
    return f<turn?frontCurve.getPoint(f/turn):f<split?sideCurve.getPoint((f-turn)/(split-turn)):entryCenter.clone().addScaledVector(outward,run*(1-f)/(1-split));
  }
  function sample(progress) {
    const f=T.MathUtils.clamp(progress,0,1);
    const quaternion=new T.Quaternion().slerpQuaternions(launchQ,restQuaternion,smooth((f-.12)/.60));
    quaternion.multiply(new T.Quaternion().setFromAxisAngle(V(0,0,1),4*Math.PI*(1-smooth(f/split))));
    const center=centerAt(f);
    const position=center.clone().sub(halfCard.clone().applyQuaternion(quaternion));
    return {position,quaternion,center};
  }
  function impact(seconds) {
    // 35 ms of penetration, then a short flex about the real cut, never a
    // pendulum about the whole long edge. Every point on the slit stays fixed.
    const seat=T.MathUtils.clamp(seconds/.035,0,1);
    const seatedAnchor=entryAnchor.clone().lerp(anchor,1-(1-seat)**2);
    const flexTime=Math.max(0,seconds-.035);
    const angle=seat>=1?Math.sin(flexTime*68)*Math.exp(-flexTime*22)*.024:0;
    const quaternion=restQuaternion.clone().multiply(new T.Quaternion().setFromAxisAngle(mount.hingeAxis,angle));
    const hinge=mount.hingeLocal.clone().applyQuaternion(restQuaternion).add(seatedAnchor);
    return {position:hinge.sub(mount.hingeLocal.clone().applyQuaternion(quaternion)),quaternion,seat};
  }
  return {sample,centerAt,impact,anchor,entryAnchor,restQuaternion,approachStart:split,turn,maxCenterSpeed};
}
