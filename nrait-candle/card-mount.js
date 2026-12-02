import * as T from './vendor/three.module.js';

// Only a small triangle at the upper-left edge enters the timber. Both card
// axes project out of the wall: the long lower body is free in the room.
export function createCardMount(width, height) {
  const localAnchor = new T.Vector3(0, 2.1, -.04);
  const localRest = new T.Euler(-.773, -.912, .562, 'ZYX');
  const localQuaternion = new T.Quaternion().setFromEuler(localRest);
  const right = new T.Vector3(1, 0, 0).applyQuaternion(localQuaternion);
  const up = new T.Vector3(0, 1, 0).applyQuaternion(localQuaternion);
  const cutTop = new T.Vector3(-localAnchor.z / right.z, 0, 0);
  const cutLeft = new T.Vector3(0, -localAnchor.z / up.z, 0);
  const hingeLocal = cutTop.clone().add(cutLeft).multiplyScalar(.5);
  const hingeAxis = cutLeft.clone().sub(cutTop).normalize();
  const contact = [cutTop, cutLeft].map(p => p.clone().applyQuaternion(localQuaternion).add(localAnchor));
  contact.forEach(p => { p.z = .003; });
  const exposedPolygon = [cutTop, new T.Vector3(width, 0, 0), new T.Vector3(width, -height, 0), new T.Vector3(0, -height, 0), cutLeft];
  // Entry travels in the plane of the card, toward the buried upper-left edge.
  const outward = new T.Vector3(width / 2, -height / 2, 0).applyQuaternion(localQuaternion).normalize();
  const insertion = outward.clone().multiplyScalar(-localAnchor.z / outward.z);
  return {localAnchor, localRest, localQuaternion, hingeLocal, hingeAxis, contact, exposedPolygon, insertion, outward};
}
