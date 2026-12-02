import * as T from './vendor/three.module.js';

// All props are closed, opaque volumes, measured in scene units. The hinge is
// the only moving part; its quill never sits on the outside of a closed lid.
let state = 58271;
const random = () => ((state = (state * 16807) % 2147483647) - 1) / 2147483646;
const V = (x, y, z) => new T.Vector3(x, y, z);

function texture(kind) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = kind === 'leather' ? '#463024' : kind === 'wood' ? '#73503a' : '#b9a681';
  g.fillRect(0, 0, 512, 512);
  if (kind === 'wood') {
    for (let i = 0; i < 560; i++) {
      g.beginPath();
      const x = random() * 512;
      for (let y = 0; y <= 512; y += 16) {
        const a = x + Math.sin(y * .013 + i) * 2.4 + Math.sin(y * .031 + i * 4) * .6;
        y ? g.lineTo(a, y) : g.moveTo(a, y);
      }
      g.strokeStyle = i % 3 ? 'rgba(21,9,3,.19)' : 'rgba(220,163,86,.12)';
      g.lineWidth = .4 + random() * 1.2; g.stroke();
    }
  }
  const data = g.getImageData(0, 0, 512, 512);
  for (let i = 0; i < data.data.length; i += 4) {
    const a = (random() - .5) * (kind === 'leather' ? 32 : 14);
    data.data[i] += a; data.data[i + 1] += a; data.data[i + 2] += a;
  }
  g.putImageData(data, 0, 0);
  if (kind === 'leather') {
    for (let i = 0; i < 2500; i++) {
      g.fillStyle = i % 2 ? 'rgba(0,0,0,.16)' : 'rgba(231,185,119,.1)';
      g.fillRect(random() * 512, random() * 512, .8 + random() * 2, .7);
    }
    for (let i = 0; i < 34; i++) {
      g.strokeStyle = 'rgba(203,161,103,.16)'; g.lineWidth = .6;
      g.beginPath(); const x = random() * 512, y = random() * 512;
      g.moveTo(x, y); g.lineTo(x + random() * 14, y + random() * 9); g.stroke();
    }
  }
  const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace;
  map.wrapS = map.wrapT = T.RepeatWrapping; map.anisotropy = 4;
  return map;
}

function surfaceTexture(kind) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d');
  // Near-neutral maps preserve the material's own ivory / brass colour.
  g.fillStyle = kind === 'brass' ? '#eeece6' : '#faf8f0';
  g.fillRect(0, 0, 512, 512);
  if (kind === 'brass') {
    // Soft hand marks and tarnish islands, rather than an even gold coating.
    for (let i = 0; i < 28; i++) {
      const x = random() * 512, y = random() * 512, r = 18 + random() * 85;
      const grad = g.createRadialGradient(x, y, 0, x, y, r);
      grad.addColorStop(0, `rgba(73,75,66,${.025 + random() * .075})`);
      grad.addColorStop(.55, 'rgba(99,97,79,.025)');
      grad.addColorStop(1, 'rgba(99,97,79,0)');
      g.fillStyle = grad; g.fillRect(x-r, y-r, r*2, r*2);
    }
    for (let i = 0; i < 460; i++) {
      const y = random() * 512;
      g.strokeStyle = i % 3 ? 'rgba(43,40,32,.025)' : 'rgba(255,255,255,.06)';
      g.lineWidth = .45;
      g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(130, y + 3, 380, y - 3, 512, y); g.stroke();
    }
    for (let i = 0; i < 19; i++) {
      const x = random()*512, y = random()*512;
      g.strokeStyle = 'rgba(51,44,30,.045)'; g.lineWidth = .7;
      g.beginPath(); g.moveTo(x,y); g.lineTo(x+3+random()*18,y+random()*4); g.stroke();
    }
  } else {
    // Very faint dip layers and vertical cooled-wax streaks. No smooth plastic
    // sheen: the physical material remains rough, with a tiny relief scale.
    for (let i = 0; i < 90; i++) {
      const x=random()*512, width=2+random()*12;
      const grad=g.createLinearGradient(x,0,x+width,0);
      grad.addColorStop(0,'rgba(116,103,78,0)');
      grad.addColorStop(.5,'rgba(116,103,78,.024)');
      grad.addColorStop(1,'rgba(116,103,78,0)');
      g.fillStyle=grad; g.fillRect(x,0,width,512);
    }
    for (let i = 0; i < 18; i++) {
      const y=random()*512;
      g.strokeStyle='rgba(105,95,72,.018)'; g.lineWidth=1.5;
      g.beginPath();g.moveTo(0,y);g.bezierCurveTo(170,y-2,350,y+3,512,y);g.stroke();
    }
  }
  const data=g.getImageData(0,0,512,512);
  for(let i=0;i<data.data.length;i+=4){const n=(random()-.5)*(kind==='brass'?8:5);for(let j=0;j<3;j++)data.data[i+j]+=n;}
  g.putImageData(data,0,0);
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
  map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4;
  return map;
}

function material(input, options) {
  if (input?.isMaterial) return input;
  return new T.MeshStandardMaterial({...options, ...(input?.isTexture ? {map: input} : {})});
}
function mesh(parent, geometry, mat, x = 0, y = 0, z = 0) {
  const m = new T.Mesh(geometry, mat); m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true; parent.add(m); return m;
}
function box(parent, w, h, d, mat, x = 0, y = 0, z = 0) {
  return mesh(parent, new T.BoxGeometry(w, h, d), mat, x, y, z);
}
function roundSlab(parent, w, h, d, radius, mat, x = 0, y = 0, z = 0) {
  const a = w / 2, b = d / 2, r = radius;
  const s = new T.Shape();
  s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.quadraticCurveTo(a, -b, a, -b + r);
  s.lineTo(a, b - r); s.quadraticCurveTo(a, b, a - r, b);
  s.lineTo(-a + r, b); s.quadraticCurveTo(-a, b, -a, b - r);
  s.lineTo(-a, -b + r); s.quadraticCurveTo(-a, -b, -a + r, -b);
  const geo = new T.ExtrudeGeometry(s, {depth: h, bevelEnabled: true, bevelThickness: .008, bevelSize: .008, bevelSegments: 1, curveSegments: 2, steps: 1});
  geo.rotateX(-Math.PI / 2);
  return mesh(parent, geo, mat, x, y, z);
}
function tube(parent, points, radius, mat, segments = 12, radial = 5) {
  return mesh(parent, new T.TubeGeometry(new T.CatmullRomCurve3(points), segments, radius, radial, false), mat);
}

function makeBook(leather, pages, worn, gold) {
  const book = new T.Group(); book.name = 'bound-leather-book';
  roundSlab(book, 1.12, .035, 1.53, .045, leather, 0, .017, 0);
  // Uneven signatures create a readable page block from all viewing angles.
  for (let i = 0; i < 16; i++) {
    const p = pages.clone(); p.color.multiplyScalar(.78 + random() * .17);
    box(book, 1.015 - random() * .014, .011, 1.425 - random() * .018, p, .025, .063 + i * .0117, .006);
  }
  roundSlab(book, 1.12, .038, 1.53, .045, leather, 0, .257, 0);
  const spine = mesh(book, new T.CylinderGeometry(.145, .145, 1.47, 12), leather, -.512, .157, 0);
  spine.rotation.x = Math.PI / 2; spine.scale.x = .6;
  for (const z of [-.57, -.37, .37, .57]) {
    const band = mesh(book, new T.CylinderGeometry(.151, .151, .035, 12), worn, -.512, .157, z);
    band.rotation.x = Math.PI / 2; band.scale.x = .62;
  }
  // Shallow tooling sunk into the cover, with worn gold rather than neon trim.
  for (const x of [-.435, .435]) box(book, .006, .002, 1.275, gold, x, .304, 0);
  for (const z of [-.637, .637]) box(book, .875, .002, .006, gold, 0, .304, z);
  for (const x of [-.458, .458]) box(book, .004, .002, 1.32, worn, x, .304, 0);
  for (const z of [-.66, .66]) box(book, .92, .002, .004, worn, 0, .304, z);
  const stamp = box(book, .135, .003, .135, worn, .015, .305, -.02); stamp.rotation.y = Math.PI / 4;
  const stampInset = box(book, .104, .004, .104, leather, .015, .307, -.02); stampInset.rotation.y = Math.PI / 4;
  // A fabric bookmark exits the page block and curls on the tabletop.
  const ribbon = new T.MeshStandardMaterial({color: 0x5b2722, roughness: 1, side: T.DoubleSide});
  const bookmark = box(book, .08, .004, .29, ribbon, .19, .073, .76); bookmark.rotation.x = -.18;
  return book;
}

// The second visit reveals a real spread. It shares the book's transform, so
// switching variants never moves the binding across the tabletop.
function makeOpenBook(leather, pages, worn, gold) {
  const spread=new T.Group();spread.name='opened-bound-book';
  const pageMap=(()=>{
    if(typeof document==='undefined')return null;
    const c=document.createElement('canvas');c.width=384;c.height=512;
    const g=c.getContext('2d');
    g.fillStyle='#d4c5a2';g.fillRect(0,0,c.width,c.height);
    const aging=g.createLinearGradient(0,0,c.width,0);
    aging.addColorStop(0,'#72583466');aging.addColorStop(.14,'#a18c5422');
    aging.addColorStop(.8,'#f5e4b00a');aging.addColorStop(1,'#79603f35');
    g.fillStyle=aging;g.fillRect(0,0,c.width,c.height);
    // Loose manuscript strokes evoke notes, without inventing readable content.
    g.strokeStyle='#68573b8c';g.lineWidth=1.1;g.lineCap='round';
    for(let row=0;row<21;row++){
      const y=66+row*18;
      for(let word=0;word<5;word++){
        const x=48+word*55+(row%3)*2;
        const count=4+(row+word)%4;g.beginPath();g.moveTo(x,y);
        for(let k=0;k<count;k++){
          const px=x+k*5;
          g.bezierCurveTo(px+2,y-7-((row+word+k)%3),px+3,y+3,px+5,y-1);
        }
        g.stroke();
      }
    }
    g.strokeStyle='#79623f66';g.lineWidth=.8;
    g.strokeRect(31,37,322,433);
    const data=g.getImageData(0,0,c.width,c.height);
    for(let i=0;i<data.data.length;i+=4){const n=Math.sin(i*1.73)*3;for(let k=0;k<3;k++)data.data[i+k]+=n;}
    g.putImageData(data,0,0);
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;return map;
  })();
  const paperTop=new T.MeshStandardMaterial({color:0xe7d7b5,map:pageMap,roughness:1,side:T.DoubleSide});
  const lineMat=new T.MeshStandardMaterial({color:0x8c7651,roughness:1});
  const edgeMat=pages.clone();edgeMat.color.setHex(0xaa9571);
  const topY=(t,z)=>.11+.105*Math.sin(Math.PI*t)+.018*(1-t)+.008*Math.sin(z*3.7)*t*t;
  for(const side of[-1,1]){
    const cover=roundSlab(spread,.84,.033,1.55,.035,leather,side*.434,.022,0);
    cover.rotation.z=side*.014;
    const nx=12,nz=8,positions=[],uvs=[],indices=[];
    for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
      const t=i/nx,z=-.715+j/nz*1.43;
      positions.push(side*(.025+.755*t),topY(t,z),z);uvs.push(side<0?1-t:t,1-j/nz);
    }
    for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
      const a=j*(nx+1)+i,b=a+1,c=a+nx+1,d=c+1;
      if(side>0)indices.push(a,c,b,b,c,d);else indices.push(a,b,c,b,d,c);
    }
    const pageGeo=new T.BufferGeometry();pageGeo.setAttribute('position',new T.Float32BufferAttribute(positions,3));pageGeo.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));pageGeo.setIndex(indices);pageGeo.computeVertexNormals();
    mesh(spread,pageGeo,paperTop);
    // Closed side faces give the spread thickness under its curved top leaf.
    const sides=[];
    for(const z of[-.715,.715])for(let i=0;i<nx;i++){
      const t=i/nx,u=(i+1)/nx,x=side*(.025+.755*t),xx=side*(.025+.755*u),y=topY(t,z),yy=topY(u,z);
      sides.push(x,.059,z,xx,.059,z,xx,yy,z,x,.059,z,xx,yy,z,x,y,z);
    }
    for(const t of[0,1])for(let j=0;j<nz;j++){
      const z=-.715+j/nz*1.43,zz=z+1.43/nz,x=side*(.025+.755*t),y=topY(t,z),yy=topY(t,zz);
      sides.push(x,.059,z,x,.059,zz,x,yy,zz,x,.059,z,x,yy,zz,x,y,z);
    }
    const sideGeo=new T.BufferGeometry();sideGeo.setAttribute('position',new T.Float32BufferAttribute(sides,3));sideGeo.computeVertexNormals();
    const sideMat=edgeMat.clone();sideMat.side=T.DoubleSide;mesh(spread,sideGeo,sideMat);
    // Signatures follow the page curve at both ends; they are physical lines.
    for(const z of[-.717,.717])for(let layer=1;layer<=6;layer++){
      const points=[];
      for(let i=0;i<=8;i++){const t=i/8;points.push(V(side*(.025+.755*t),.059+(topY(t,z)-.059)*layer/7,z));}
      tube(spread,points,.00135,lineMat,8,3);
    }
    for(const z of[-.751,.751])box(spread,.76,.003,.005,gold,side*.435,.066,z);
    box(spread,.005,.003,1.40,gold,side*.817,.069,0);
  }
  const binding=mesh(spread,new T.CylinderGeometry(.044,.044,1.50,10),leather,0,.065,0);binding.rotation.x=Math.PI/2;
  // Exposed stitches sit in the narrow shadowed gutter between the two leaves.
  for(const z of[-.53,-.27,0,.27,.53])tube(spread,[V(-.025,.123,z-.012),V(0,.114,z+.012),V(.025,.123,z-.012)],.0022,worn,3,3);
  const ribbon=new T.MeshStandardMaterial({color:0x582d28,roughness:1,side:T.DoubleSide});
  const bookmark=box(spread,.055,.004,.31,ribbon,.065,.074,.77);bookmark.rotation.x=-.10;
  spread.visible=false;return spread;
}

function makeCase(wood, brass, dark, ivory) {
  const penCase = new T.Group(); penCase.name = 'solid-wood-quill-case';
  const inner = new T.MeshStandardMaterial({color: 0x192423, roughness: 1});
  roundSlab(penCase, 1.75, .045, .67, .035, wood, 0, .018, 0);
  box(penCase, 1.60, .022, .52, inner, 0, .08, 0);
  for (const x of [-.835, .835]) box(penCase, .08, .175, .64, wood, x, .135, 0);
  for (const z of [-.295, .295]) box(penCase, 1.60, .175, .075, wood, 0, .135, z);
  for (const x of [-.81, .81]) box(penCase, .012, .012, .63, brass, x, .228, 0);
  for (const z of [-.307, .307]) box(penCase, 1.63, .012, .012, brass, 0, .228, z);
  // Solid bottom and raised lips keep the lid visually opaque in both renderers.
  const lid = new T.Group(); lid.name = 'case-hinge'; lid.position.set(0, .245, -.325); penCase.add(lid);
  roundSlab(lid, 1.77, .075, .68, .035, wood, 0, 0, .325);
  box(lid, 1.59, .012, .50, inner, 0, -.009, .325);
  // The bevel reaches y=.083. The old .084-centred strips overlapped that
  // surface and produced dark broken lines in the depth buffer. A single
  // continuous raised brass frame now clears the wood by .005 scene units;
  // its short end rails meet (rather than overlap) the longitudinal rails.
  for (const x of [-.80, .80]) box(lid, .010, .008, .53, brass, x, .092, .325);
  for (const z of [.055, .595]) box(lid, 1.61, .008, .010, brass, 0, .092, z);
  for (const x of [-.54, .54]) {
    const hinge = mesh(penCase, new T.CylinderGeometry(.025, .025, .15, 8), brass, x, .242, -.33);
    hinge.rotation.z = Math.PI / 2;
    box(penCase, .13, .05, .012, brass, x, .208, -.34);
  }
  box(penCase, .14, .09, .024, brass, 0, .205, .344);
  box(lid, .11, .05, .027, brass, 0, .002, .67);
  box(penCase, .023, .027, .006, dark, 0, .208, .359);
  // Felt saddles hold a slim ebony dip pen with a metal nib.
  for (const x of [-.47, .38]) {
    const saddle = box(penCase, .07, .05, .19, inner, x, .107, -.04); saddle.rotation.z = .03;
  }
  const quill = new T.Group(); quill.position.set(.015, .137, .015); quill.rotation.y = -.07; penCase.add(quill);
  tube(quill, [V(-.65,0,.015), V(-.25,.005,0), V(.26,.008,-.025), V(.61,.022,-.055)], .012, ivory, 14, 5);
  const penBody = mesh(quill, new T.CylinderGeometry(.018, .025, .41, 8), dark, -.44, -.003, .016);
  penBody.rotation.z = Math.PI / 2;
  const nib = mesh(quill, new T.ConeGeometry(.027, .16, 5), brass, -.71, -.003, .016); nib.rotation.z = Math.PI / 2;
  // Feather vanes are actual ridged surfaces, split into naturally ragged barbs.
  const featherMat = ivory.clone(); featherMat.side = T.DoubleSide; featherMat.color.setHex(0xc0aa84);
  for (let side of [-1, 1]) {
    const positions = [], normals = [];
    for (let i = 0; i < 15; i++) {
      const t = i / 15, t2 = (i + .83) / 15;
      const x = -.22 + t * .84, x2 = -.22 + t2 * .84;
      const width = Math.pow(Math.sin(Math.PI * t), .75) * (side < 0 ? .14 : .115);
      const width2 = Math.pow(Math.sin(Math.PI * t2), .75) * (side < 0 ? .14 : .115);
      const z = -.014 - t * .045, z2 = -.014 - t2 * .045;
      const center = [x, .012 + t * .015, z];
      const a = [x + .10, .018 + t * .012, z + side * width];
      const b = [x2 + .095, .018 + t2 * .012, z2 + side * width2];
      const end = [x2, .012 + t2 * .015, z2];
      positions.push(...center,...a,...b,...center,...b,...end);
    }
    const geom = new T.BufferGeometry(); geom.setAttribute('position', new T.Float32BufferAttribute(positions, 3)); geom.computeVertexNormals();
    mesh(quill, geom, featherMat);
  }
  return {penCase, lid, quill};
}

function makeCandle(brass, dark) {
  const candle = new T.Group(); candle.name = 'hand-dipped-beeswax-candle';
  const waxMap = surfaceTexture('wax');
  const wax = new T.MeshStandardMaterial({color: 0xdac79d, map: waxMap, bumpMap: waxMap, bumpScale: .0025, roughness: .83, metalness: 0});
  const waxShade = new T.MeshStandardMaterial({color: 0xa58b5a, roughness: .5});
  // A spun brass saucer: concave bowl, raised lip and hollow-looking socket.
  const profile = [[.01,.015],[.29,.015],[.39,.035],[.455,.07],[.465,.095],[.45,.108],[.41,.085],[.31,.055],[.16,.045],[.105,.07],[.10,.15],[.14,.19],[.195,.20],[.20,.23],[.165,.245]];
  mesh(candle, new T.LatheGeometry(profile.map(([x,y]) => new T.Vector2(x,y)), 32), brass);
  const socket = mesh(candle, new T.CylinderGeometry(.182,.16,.135,24,1,true), brass,0,.225,0);
  const loop = mesh(candle, new T.TorusGeometry(.155,.024,6,24), brass,.48,.20,.01); loop.rotation.y=.22;
  box(candle,.15,.025,.07,brass,.38,.075,.015);
  // Irregular cylinder rings preserve a hand-dipped silhouette; the top is
  // uneven and scalloped, not a perfect manufactured tube.
  const rings = 9, count = 28, positions = [], uvs = [], indices = [];
  const tops = Array.from({length:count},(_,i)=>1.385 + .021*Math.sin(i*1.9)+.011*Math.cos(i*.73));
  for(let j=0;j<=rings;j++)for(let i=0;i<=count;i++) {
    const k=i%count,a=i/count*Math.PI*2,t=j/rings;
    const y=.25+t*(tops[k]-.25);
    const r=.16-.012*t+.004*Math.sin(a*5+t*4)+.002*Math.sin(a*11-t*7);
    positions.push(Math.cos(a)*r,y,Math.sin(a)*r); uvs.push(i/count,t);
    if(j<rings&&i<count){const n=j*(count+1)+i;indices.push(n,n+count+1,n+1,n+1,n+count+1,n+count+2);}
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));geo.setIndex(indices);geo.computeVertexNormals();mesh(candle,geo,wax);
  // A toroidal, ragged melt rim and recessed wax pool make the top readable.
  const rim = mesh(candle,new T.TorusGeometry(.119,.027,5,28),wax,0,1.376,0);rim.rotation.x=Math.PI/2;rim.scale.z=.5;
  const pool=mesh(candle,new T.CircleGeometry(.119,28),waxShade,0,1.366,0);pool.rotation.x=-Math.PI/2;
  for(let i=0;i<9;i++) {
    const a=i*.73+.17, r=.15, length=.06+random()*.27;
    tube(candle,[V(Math.cos(a)*r,1.37,Math.sin(a)*r),V(Math.cos(a+.025)*(r+.008),1.31,Math.sin(a+.025)*(r+.008)),V(Math.cos(a+.03)*(r+.007),1.37-length,Math.sin(a+.03)*(r+.007))],.008+random()*.011,wax,6,5);
    const bead=mesh(candle,new T.SphereGeometry(.014,7,4),wax,Math.cos(a+.03)*(r+.007),1.37-length,Math.sin(a+.03)*(r+.007));bead.scale.y=1.4;
  }
  for(let i=0;i<5;i++) {
    const a=random()*Math.PI*2;
    const p=mesh(candle,new T.SphereGeometry(.056+random()*.035,10,5),wax,Math.cos(a)*.235,.064,Math.sin(a)*.235);p.scale.set(1,.13,.65);
  }
  const wickMat=new T.MeshStandardMaterial({color:0x160c07,emissive:0xb62e04,emissiveIntensity:0,roughness:1});
  const wick=tube(candle,[V(0,1.37,0),V(.007,1.411,0),V(.003,1.438,.003)],.009,wickMat,5,5);
  return {candle,wick,flamePosition:V(.003,1.465,.003),wax};
}

export function createProps({wood, leather, brass} = {}) {
  const woodMap = wood?.isTexture ? wood : !wood ? texture('wood') : null;
  const leatherMap = leather?.isTexture ? leather : !leather ? texture('leather') : null;
  const woodMat=material(wood,{map:woodMap,color:0x9d8168,roughness:.67,bumpMap:woodMap,bumpScale:.016});
  const leatherMat=material(leather,{map:leatherMap,color:0x85705b,roughness:.82,bumpMap:leatherMap,bumpScale:.012});
  // Clone supplied shared metal so the props' patina cannot alter the lantern.
  const brassMat=material(brass,{color:0x897049,metalness:.73,roughness:.43}).clone();
  if(!brassMat.map){
    const patina=surfaceTexture('brass');
    brassMat.map=patina;brassMat.bumpMap=patina;brassMat.bumpScale=.002;
    if(patina){const rough=patina.clone();rough.colorSpace=T.NoColorSpace;brassMat.roughnessMap=rough;brassMat.roughness=Math.max(brassMat.roughness,.54);}
  }
  const pages=new T.MeshStandardMaterial({color:0xc1ad85,roughness:1});
  const worn=new T.MeshStandardMaterial({color:0x6f5031,roughness:.9});
  const gold=new T.MeshStandardMaterial({color:0x76613b,metalness:.4,roughness:.7});
  const dark=new T.MeshStandardMaterial({color:0x1a130e,roughness:.75});
  const ivory=new T.MeshStandardMaterial({color:0xc8b48e,roughness:.88});
  const book=makeBook(leatherMat,pages,worn,gold);
  const closedBookChildren=[...book.children],openBook=makeOpenBook(leatherMat,pages,worn,gold);book.add(openBook);
  const setBookOpen=open=>{for(const child of closedBookChildren)child.visible=!open;openBook.visible=!!open;book.userData.open=!!open;};
  setBookOpen(false);
  const caseParts=makeCase(woodMat,brassMat,dark,ivory);
  const candleParts=makeCandle(brassMat,dark);
  return {book,setBookOpen,...caseParts,...candleParts,materials:{wood:woodMat,leather:leatherMat,brass:brassMat,pages,dark,ivory}};
}
