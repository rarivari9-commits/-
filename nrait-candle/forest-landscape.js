// Authored woodland silhouettes. Each depth is painted once, then placed
// beyond the actual window aperture; no photograph or live asset is fetched.
const TAU = Math.PI * 2;
function random(seed) {
  let n = seed >>> 0;
  return () => { n = (Math.imul(n, 1664525) + 1013904223) >>> 0; return n / 4294967296; };
}

/** Deterministic, curved branching with loose leaf masses rather than cones. */
function tree(g, r, {x, y, height, width, ink, leaves = true, lean = 0}) {
  const tips = [];
  function branch(x0, y0, length, angle, thickness, depth) {
    const bend = (r() - .5) * length * .45;
    const x1 = x0 + Math.sin(angle) * length, y1 = y0 - Math.cos(angle) * length;
    g.beginPath();
    g.moveTo(x0, y0);
    g.bezierCurveTo(x0 + Math.sin(angle) * length * .3 + bend, y0 - Math.cos(angle) * length * .30,
      x1 - Math.sin(angle) * length * .19 + bend * .4, y1 + Math.cos(angle) * length * .19, x1, y1);
    g.lineWidth = thickness; g.stroke();
    if (depth < 1 || length < 5) { tips.push([x1, y1, length]); return; }
    const split = .25 + r() * .55;
    branch(x1, y1, length * (.60 + r() * .15), angle - split, thickness * .58, depth - 1);
    branch(x1, y1, length * (.58 + r() * .17), angle + split * (.65 + r() * .65), thickness * .57, depth - 1);
    if (depth > 2 && r() > .22) {
      branch(x0 + (x1 - x0) * .62, y0 + (y1 - y0) * .62,
        length * (.47 + r() * .18), angle + (r() > .5 ? 1 : -1) * (.7 + r() * .35), thickness * .40, depth - 2);
    }
  }
  g.strokeStyle = ink; g.fillStyle = ink; g.lineCap = 'round';
  branch(x, y, height * .31, lean, width, 6);
  if (!leaves) return;
  // Separate ellipses keep the crown porous. Uneven clusters follow real
  // branch tips, with scattered leaves beyond them and no polygon outline.
  for (const [tx, ty] of tips) {
    if (r() < .12) continue;
    const spread = 18 + r() * 25, count = 80 + Math.floor(r() * 75);
    for (let j = 0; j < count; j++) {
      const a = r() * TAU, radius = Math.sqrt(r()) * spread;
      const px = tx + Math.cos(a) * radius, py = ty + Math.sin(a) * radius * .65;
      g.globalAlpha = .38 + r() * .52;
      g.beginPath();g.ellipse(px, py, 1.1 + r() * 2.9, .65 + r() * 1.4, r() * TAU, 0, TAU);g.fill();
    }
  }
  g.globalAlpha = 1;
}

function shrub(g, r, x, y, scale, ink) {
  g.strokeStyle = ink;g.fillStyle = ink;g.lineCap = 'round';
  for (let b = 0; b < 34; b++) {
    const baseX = x + (r() - .5) * 72 * scale;
    const endX = x + (r() - .5) * 165 * scale, endY = y - (20 + r() * 85) * scale;
    g.lineWidth = (.5 + r() * 1.2) * scale;
    g.beginPath();g.moveTo(baseX, y);g.quadraticCurveTo(baseX, endY + 25 * scale, endX, endY);g.stroke();
    for (let k = 0; k < 17; k++) {
      const t = .32 + r() * .68;
      const xx = baseX + (endX - baseX) * t + (r() - .5) * 21 * scale;
      const yy = y + (endY - y) * t + (r() - .5) * 15 * scale;
      g.globalAlpha = .30 + r() * .56;
      g.beginPath();g.ellipse(xx, yy, (1.5 + r() * 3) * scale, (.8 + r() * 1.8) * scale, r() * TAU, 0, TAU);g.fill();
    }
  }
  g.globalAlpha = 1;
}

/** Paint one of three aligned 1024-square woodland depth plates. */
export function paintForest(g, width, height, layer = 'far') {
  g.save();g.scale(width / 1024, height / 1024);
  const r = random(layer === 'far' ? 4061 : layer === 'middle' ? 7710 : 9821);
  if (layer === 'far') {
    g.fillStyle = '#34464b';g.fillRect(0, 0, 1024, 1024);
    const haze = g.createRadialGradient(574, 438, 12, 574, 438, 680);
    haze.addColorStop(0, '#627173');haze.addColorStop(.54, '#4a5d61');haze.addColorStop(1, '#25383e');
    g.fillStyle = haze;g.fillRect(0, 0, 1024, 1024);
    g.filter = 'blur(2.7px)';
    for (let i = 0; i < 16; i++) {
      const x = 65 + i * 61 + (r() - .5) * 45;
      tree(g, r, {x, y: 850 + r() * 150, height: 500 + r() * 330, width: 2.4 + r() * 2.4, ink: '#46595d', lean: (r() - .5) * .13});
    }
    g.filter = 'none';
    // Uneven broad fog banks erase distant trunks and hide the ground line.
    const lowFog = g.createLinearGradient(0, 260, 0, 1000);
    lowFog.addColorStop(0, 'rgba(91,109,111,0)');lowFog.addColorStop(.50, 'rgba(91,109,111,.20)');lowFog.addColorStop(1, 'rgba(91,109,111,.83)');
    g.fillStyle = lowFog;g.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 11; i++) {
      const x = r() * 1024, y = 260 + r() * 620;
      const cloud = g.createRadialGradient(x, y, 0, x, y, 140 + r() * 240);
      cloud.addColorStop(0, 'rgba(137,153,150,.035)');cloud.addColorStop(1, 'rgba(137,153,150,0)');
      g.fillStyle = cloud;g.fillRect(0, 0, 1024, 1024);
    }
  } else if (layer === 'middle') {
    g.clearRect(0, 0, 1024, 1024);g.filter = 'blur(1.15px)';
    for (const [x, y, h, w, lean] of [[190,1015,960,7,-.03],[330,950,760,5,.08],[790,1030,1060,7,-.08],[910,990,830,6,.04]]) {
      tree(g, r, {x, y, height:h, width:w, ink:'#354b50', lean});
    }
    for (const [x,y,s] of [[170,905,1.1],[290,950,1.4],[755,940,1.2],[875,900,1.35]]) shrub(g,r,x,y,s,'#3d5357');
    g.filter = 'none';
    // Dissolve the roots into the fog rather than placing a dark straight bank.
    const fade = g.createLinearGradient(0, 670, 0, 1024);
    fade.addColorStop(0, 'rgba(0,0,0,0)');fade.addColorStop(1, 'rgba(0,0,0,.88)');
    g.globalCompositeOperation='destination-out';g.fillStyle=fade;g.fillRect(0,670,1024,354);g.globalCompositeOperation='source-over';
  } else {
    g.clearRect(0, 0, 1024, 1024);g.filter = 'blur(.4px)';
    // Side trees frame an open pocket of mist around the lone streetlight.
    tree(g, r, {x:276,y:1080,height:1160,width:11,ink:'#273e43',lean:.045});
    tree(g, r, {x:857,y:1090,height:1180,width:9,ink:'#2d454a',lean:-.12});
    for (const [x,y,s] of [[252,823,.95],[346,915,1.1],[801,846,.85],[725,932,1.2]]) shrub(g,r,x,y,s,'#2e474a');
    g.filter = 'none';
    const fade = g.createLinearGradient(0, 750, 0, 1024);
    fade.addColorStop(0, 'rgba(0,0,0,0)');fade.addColorStop(1, 'rgba(0,0,0,.65)');
    g.globalCompositeOperation='destination-out';g.fillStyle=fade;g.fillRect(0,750,1024,274);g.globalCompositeOperation='source-over';
  }
  g.restore();
}
