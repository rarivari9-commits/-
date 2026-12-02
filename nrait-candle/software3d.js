import * as T from './vendor/three.module.js';

/* A geometry renderer for devices where a WebGL context cannot be created.
 * Geometry, transforms, perspective and light positions are shared with Three.
 * It deliberately does not pretend to implement GPU shadow maps or PBR: large
 * receiving surfaces should be tessellated, and contact shadows use scene meshes.
 */
const clamp = (n, lo=0, hi=1) => Math.max(lo, Math.min(hi,n));
const srgb = n => n <= .0031308 ? 12.92*n : 1.055*Math.pow(n,1/2.4)-.055;
const color = (r,g,b) => `rgb(${Math.round(clamp(r)*255)},${Math.round(clamp(g)*255)},${Math.round(clamp(b)*255)})`;
const lightWorld = new T.Vector3();
const normalMatrix = new T.Matrix3();

export class SoftwareRenderer {
  constructor({canvas}) {
    this.domElement = canvas;
    this.context = canvas.getContext('2d', {alpha:false,willReadFrequently:true});
    if (!this.context) throw new Error('Canvas renderer unavailable');
    this.width=1; this.height=1; this.pixelRatio=1;this.requestedPixelRatio=1;
    this.clearColor = new T.Color(0x040302);
    this.toneMappingExposure=1;
    this.isSoftwareRenderer=true;
    this.shadowMap={enabled:false,type:null};
    this.capabilities={getMaxAnisotropy:()=>1};
    this.info={render:{calls:0,triangles:0,points:0}};
    this.cache=new WeakMap(); this.patterns=new WeakMap();this.pixels=new WeakMap();
    this.projection=new T.Matrix4();
  }
  setClearColor(value) { this.clearColor.set(value); }
  setPixelRatio(value) { this.requestedPixelRatio=Math.min(value||1,1.15); }
  setSize(w,h,updateStyle=false) {
    this.width=w;this.height=h;
    this.pixelRatio=Math.min(this.requestedPixelRatio,950/w,680/h);
    this.domElement.width=Math.max(1,Math.round(w*this.pixelRatio));
    this.domElement.height=Math.max(1,Math.round(h*this.pixelRatio));
    this.frame=this.context.createImageData(this.domElement.width,this.domElement.height);
    this.depth=new Float32Array(this.domElement.width*this.domElement.height);
    if(updateStyle){this.domElement.style.width=`${w}px`;this.domElement.style.height=`${h}px`;}
  }
  getContext(){return this.context;}
  dispose(){this.cache=new WeakMap();this.patterns=new WeakMap();this.pixels=new WeakMap();}

  geometry(geo) {
    let old=this.cache.get(geo),version=geo.attributes.position?.version;
    if(old&&old.version===version)return old;
    const pos=geo.attributes.position;if(!pos)return null;
    const idx=geo.index, count=idx?idx.count:pos.count, triangles=[];
    for(let i=geo.drawRange.start||0;i<Math.min(count,(geo.drawRange.start||0)+geo.drawRange.count);i+=3){
      let mi=0;
      for(const group of geo.groups)if(i>=group.start&&i<group.start+group.count){mi=group.materialIndex;break;}
      triangles.push([idx?idx.getX(i):i,idx?idx.getX(i+1):i+1,idx?idx.getX(i+2):i+2,mi]);
    }
    old={version,pos,uv:geo.attributes.uv,norm:geo.attributes.normal,triangles,world:new Float32Array(pos.count*3),screen:new Float32Array(pos.count*4)};
    this.cache.set(geo,old);return old;
  }

  render(scene,camera) {
    const ctx=this.context,ratio=this.pixelRatio,w=this.width,h=this.height;
    scene.updateMatrixWorld();camera.updateMatrixWorld();
    camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
    this.projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    const pm=this.projection.elements, lights=[], queue=[];
    let ambient=[0,0,0];
    scene.traverseVisible(o=>{
      if(!o.isLight)return;
      const c=o.color, intensity=o.intensity||0;
      if(o.isAmbientLight){ambient[0]+=c.r*intensity;ambient[1]+=c.g*intensity;ambient[2]+=c.b*intensity;return;}
      if(o.isHemisphereLight){ambient[0]+=c.r*intensity*.65;ambient[1]+=c.g*intensity*.65;ambient[2]+=c.b*intensity*.65;return;}
      lightWorld.setFromMatrixPosition(o.matrixWorld);
      let target=null;
      if(o.target){o.target.updateMatrixWorld();const te=o.target.matrixWorld.elements;target=[te[12],te[13],te[14]];}
      lights.push({x:lightWorld.x,y:lightWorld.y,z:lightWorld.z,c:[c.r,c.g,c.b],intensity,decay:o.decay??2,distance:o.distance||0,directional:o.isDirectionalLight,spot:o.isSpotLight,target,angle:o.angle,penumbra:o.penumbra});
    });
    const c=scene.background?.isColor?scene.background:this.clearColor;
    ctx.setTransform(ratio,0,0,ratio,0,0);ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
    ctx.fillStyle=color(srgb(c.r),srgb(c.g),srgb(c.b));ctx.fillRect(0,0,w,h);

    const project=(x,y,z)=>{
      const cw=pm[3]*x+pm[7]*y+pm[11]*z+pm[15];
      if(cw<=.015)return null;
      return [(pm[0]*x+pm[4]*y+pm[8]*z+pm[12])/cw*w*.5+w*.5,
        -(pm[1]*x+pm[5]*y+pm[9]*z+pm[13])/cw*h*.5+h*.5,
        (pm[2]*x+pm[6]*y+pm[10]*z+pm[14])/cw,cw];
    };
    scene.traverseVisible(o=>{
      if(o.userData?.skipSoftware)return;
      const mat=o.material;if(!mat)return;
      if(o.isSprite){
        const e=o.matrixWorld.elements,p=project(e[12],e[13],e[14]);if(!p)return;
        const sx=Math.hypot(e[0],e[1],e[2]),sy=Math.hypot(e[4],e[5],e[6]);
        queue.push({kind:'sprite',depth:p[3],order:o.renderOrder||0,p,sx,sy,mat,center:o.center});return;
      }
      if(o.isPoints){
        const pos=o.geometry.attributes.position,e=o.matrixWorld.elements;
        for(let i=0;i<pos.count;i++){
          const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i),p=project(e[0]*x+e[4]*y+e[8]*z+e[12],e[1]*x+e[5]*y+e[9]*z+e[13],e[2]*x+e[6]*y+e[10]*z+e[14]);
          if(p&&p[0]>0&&p[0]<w&&p[1]>0&&p[1]<h)queue.push({kind:'point',p,depth:p[3],order:o.renderOrder||0,mat});
        }return;
      }
      if(o.isLine){
        const pos=o.geometry.attributes.position,e=o.matrixWorld.elements;
        for(let i=0;i<pos.count-1;i+=o.isLineSegments?2:1){
          const pts=[];
          for(let j=i;j<=i+1;j++){const x=pos.getX(j),y=pos.getY(j),z=pos.getZ(j);pts.push(project(e[0]*x+e[4]*y+e[8]*z+e[12],e[1]*x+e[5]*y+e[9]*z+e[13],e[2]*x+e[6]*y+e[10]*z+e[14]));}
          if(pts.every(Boolean))queue.push({kind:'line',pts,depth:(pts[0][3]+pts[1][3])/2,order:o.renderOrder||0,mat});
        }return;
      }
      if(!o.isMesh||mat.isShaderMaterial)return;
      const g=this.geometry(o.geometry);if(!g)return;
      const e=o.matrixWorld.elements,world=g.world,sc=g.screen,pos=g.pos;
      for(let i=0;i<pos.count;i++){
        const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i),a=i*3,b=i*4;
        const wx=e[0]*x+e[4]*y+e[8]*z+e[12],wy=e[1]*x+e[5]*y+e[9]*z+e[13],wz=e[2]*x+e[6]*y+e[10]*z+e[14];
        world[a]=wx;world[a+1]=wy;world[a+2]=wz;
        const p=project(wx,wy,wz);if(!p){sc[b+3]=-1;continue;}
        sc[b]=p[0];sc[b+1]=p[1];sc[b+2]=p[2];sc[b+3]=p[3];
      }
      normalMatrix.getNormalMatrix(o.matrixWorld);const ne=normalMatrix.elements;
      for(const tri of g.triangles){
        const m=Array.isArray(mat)?mat[tri[3]]:mat;if(!m||m.visible===false||m.opacity===0)continue;
        const a=tri[0]*4,b=tri[1]*4,d=tri[2]*4;
        if(sc[a+3]<0||sc[b+3]<0||sc[d+3]<0)continue;
        if((sc[a+2]>1&&sc[b+2]>1&&sc[d+2]>1)||(sc[a+2]<-1&&sc[b+2]<-1&&sc[d+2]<-1))continue;
        const pts=[[sc[a],sc[a+1]],[sc[b],sc[b+1]],[sc[d],sc[d+1]]];
        if(Math.max(pts[0][0],pts[1][0],pts[2][0])<0||Math.min(pts[0][0],pts[1][0],pts[2][0])>w||Math.max(pts[0][1],pts[1][1],pts[2][1])<0||Math.min(pts[0][1],pts[1][1],pts[2][1])>h)continue;
        const area=(pts[1][0]-pts[0][0])*(pts[2][1]-pts[0][1])-(pts[1][1]-pts[0][1])*(pts[2][0]-pts[0][0]);
        if(Math.abs(area)<.025||(m.side===T.FrontSide&&area>0)||(m.side===T.BackSide&&area<0))continue;
        let nx=0,ny=0,nz=0;
        const ia=tri[0]*3,ib=tri[1]*3,ic=tri[2]*3;
        if(g.norm&&!m.flatShading){
          for(const j of tri.slice(0,3)){nx+=g.norm.getX(j);ny+=g.norm.getY(j);nz+=g.norm.getZ(j);}
          const xx=ne[0]*nx+ne[3]*ny+ne[6]*nz,yy=ne[1]*nx+ne[4]*ny+ne[7]*nz,zz=ne[2]*nx+ne[5]*ny+ne[8]*nz;nx=xx;ny=yy;nz=zz;
        }else{
          const ax=world[ib]-world[ia],ay=world[ib+1]-world[ia+1],az=world[ib+2]-world[ia+2],bx=world[ic]-world[ia],by=world[ic+1]-world[ia+1],bz=world[ic+2]-world[ia+2];
          nx=ay*bz-az*by;ny=az*bx-ax*bz;nz=ax*by-ay*bx;
        }
        const inv=1/(Math.hypot(nx,ny,nz)||1)*(area>0?-1:1);nx*=inv;ny*=inv;nz*=inv;
        const cx=(world[ia]+world[ib]+world[ic])/3,cy=(world[ia+1]+world[ib+1]+world[ic+1])/3,cz=(world[ia+2]+world[ib+2]+world[ic+2])/3;
        let rgb=[...ambient];
        if(m.isMeshBasicMaterial)rgb=[1,1,1];else for(const light of lights){
          let dx=light.x-cx,dy=light.y-cy,dz=light.z-cz;
          if(light.directional&&light.target){dx=light.x-light.target[0];dy=light.y-light.target[1];dz=light.z-light.target[2];}
          const len=Math.hypot(dx,dy,dz)||.01;
          const lambert=Math.max(0,(dx*nx+dy*ny+dz*nz)/len);
          const vx=camera.position.x-cx,vy=camera.position.y-cy,vz=camera.position.z-cz,vl=Math.hypot(vx,vy,vz)||1;
          const hx=dx/len+vx/vl,hy=dy/len+vy/vl,hz=dz/len+vz/vl,hl=Math.hypot(hx,hy,hz)||1;
          const rough=m.roughness??.8,metal=m.metalness??0;
          const gloss=Math.pow(Math.max(0,(nx*hx+ny*hy+nz*hz)/hl),8+Math.pow(1-rough,2)*160)*(1-rough)*(.15+metal*.9);
          let strength=light.intensity*(lambert+gloss);
          if(!light.directional){strength/=Math.max(.14,Math.pow(len,light.decay));if(light.distance)strength*=Math.pow(clamp(1-len/light.distance),2);}
          if(light.spot&&light.target){const tx=light.target[0]-light.x,ty=light.target[1]-light.y,tz=light.target[2]-light.z;const angle=(-dx*tx-dy*ty-dz*tz)/(len*Math.hypot(tx,ty,tz));strength*=clamp((angle-Math.cos(light.angle))/Math.max(.001,1-Math.cos(light.angle)));}
          strength*=.36;
          rgb[0]+=light.c[0]*strength;rgb[1]+=light.c[1]*strength;rgb[2]+=light.c[2]*strength;
        }
        const mc=m.color||new T.Color(0xffffff),em=m.emissive,ei=m.emissiveIntensity??1;
        // Exponential exposure is stable at high candle-light intensities.
        rgb=rgb.map((n,i)=>{const channel=i===0?'r':i===1?'g':'b';const linear=n*mc[channel]+(em?em[channel]*ei:0);return srgb(1-Math.exp(-Math.max(0,linear)*this.toneMappingExposure));});
        let uv=null;if(g.uv&&m.map)uv=tri.slice(0,3).map(j=>[g.uv.getX(j),g.uv.getY(j)]);
        queue.push({kind:'triangle',pts,zs:[sc[a+2],sc[b+2],sc[d+2]],ws:[sc[a+3],sc[b+3],sc[d+3]],depth:(sc[a+3]+sc[b+3]+sc[d+3])/3,order:o.renderOrder||0,mat:m,rgb,uv});
      }
    });
    queue.sort((a,b)=>(a.order-b.order)||(b.depth-a.depth));
    this.info.render={calls:queue.length,triangles:0,points:0};
    // Rasterize solid geometry with a depth buffer. A painter's algorithm cannot
    // reliably occlude intersecting triangles (a long table vs. a small lid).
    const data=this.frame.data,bg=[srgb(c.r)*255,srgb(c.g)*255,srgb(c.b)*255];
    for(let i=0;i<data.length;i+=4){data[i]=bg[0];data[i+1]=bg[1];data[i+2]=bg[2];data[i+3]=255;}
    this.depth.fill(Infinity);
    const triangles=queue.filter(f=>f.kind==='triangle');
    for(const f of triangles)if(!f.mat.transparent)this.rasterTriangle(f);
    for(const f of queue){
      if(f.kind==='triangle'&&f.mat.transparent)this.rasterTriangle(f);
      if(f.kind==='sprite'){
        const factor=h/(2*Math.tan(T.MathUtils.degToRad(camera.fov/2))*f.depth),sw=f.sx*factor,sh=f.sy*factor;
        const x=f.p[0]-sw*(f.center?.x??.5),y=f.p[1]-sh*(1-(f.center?.y??.5));
        const pts=[[x,y],[x+sw,y],[x+sw,y+sh],[x,y+sh]],uv=[[0,1],[1,1],[1,0],[0,0]],angle=-(f.mat.rotation||0);
        if(angle)for(const p of pts){const px=p[0]-f.p[0],py=p[1]-f.p[1];p[0]=f.p[0]+px*Math.cos(angle)-py*Math.sin(angle);p[1]=f.p[1]+px*Math.sin(angle)+py*Math.cos(angle);}
        for(const ids of[[0,1,2],[0,2,3]])this.rasterTriangle({pts:ids.map(i=>pts[i]),uv:ids.map(i=>uv[i]),zs:[f.p[2],f.p[2],f.p[2]],ws:[f.depth,f.depth,f.depth],rgb:[1,1,1],mat:f.mat});
      }
    }
    ctx.putImageData(this.frame,0,0);
    for(const f of queue){
      const m=f.mat;ctx.globalAlpha=m.opacity??1;
      ctx.globalCompositeOperation=m.blending===T.AdditiveBlending?'lighter':'source-over';
      if(f.kind==='triangle'){
        this.info.render.triangles++;
      }else if(f.kind==='sprite'){
        continue;
      }else if(f.kind==='line'){
        const c=m.color;ctx.strokeStyle=color(srgb(c.r),srgb(c.g),srgb(c.b));ctx.lineWidth=m.linewidth||1;ctx.beginPath();ctx.moveTo(...f.pts[0]);ctx.lineTo(...f.pts[1]);ctx.stroke();
      }else if(f.kind==='point'){
        this.info.render.points++;const c=m.color;ctx.fillStyle=color(srgb(c.r),srgb(c.g),srgb(c.b));const size=Math.max(.45,(m.size||.01)*h/f.depth);ctx.fillRect(f.p[0],f.p[1],size,size);
      }
    }
    ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
  }

  texturePixels(texture){
    const img=texture?.image;if(!img)return null;
    let cached=this.pixels.get(img);if(cached)return cached;
    const width=img.naturalWidth||img.width,height=img.naturalHeight||img.height;if(!width||!height)return null;
    const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    try{ctx.drawImage(img,0,0);cached={width,height,data:ctx.getImageData(0,0,width,height).data};this.pixels.set(img,cached);return cached;}catch{return null;}
  }

  rasterTriangle(f){
    const ratio=this.pixelRatio,p=f.pts.map(p=>[p[0]*ratio,p[1]*ratio]),[a,b,c]=p;
    const area=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);if(Math.abs(area)<.02)return;
    const W=this.domElement.width,H=this.domElement.height;
    const minx=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),maxx=Math.min(W-1,Math.ceil(Math.max(a[0],b[0],c[0])));
    const miny=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),maxy=Math.min(H-1,Math.ceil(Math.max(a[1],b[1],c[1])));
    const inv=1/area,mat=f.mat,rgb=f.rgb,depth=this.depth,d=this.frame.data,opacity=mat.opacity??1;
    const tex=f.uv?this.texturePixels(mat.map):null,iw=tex?.width||0,ih=tex?.height||0,td=tex?.data;
    let uv=null;if(tex){mat.map.updateMatrix();const e=mat.map.matrix.elements;uv=f.uv.map(([u,v])=>{let uu=e[0]*u+e[3]*v+e[6],vv=e[1]*u+e[4]*v+e[7];return[uu,mat.map.flipY?1-vv:vv];});}
    const iw0=1/f.ws[0],iw1=1/f.ws[1],iw2=1/f.ws[2],add=mat.blending===T.AdditiveBlending;
    for(let y=miny;y<=maxy;y++)for(let x=minx;x<=maxx;x++){
      const px=x+.5,py=y+.5;
      const u=((b[0]-px)*(c[1]-py)-(b[1]-py)*(c[0]-px))*inv;
      const v=((c[0]-px)*(a[1]-py)-(c[1]-py)*(a[0]-px))*inv;
      const w=1-u-v;if(u<-.000001||v<-.000001||w<-.000001)continue;
      const z=u*f.zs[0]+v*f.zs[1]+w*f.zs[2],index=y*W+x;
      if(mat.depthTest!==false&&z>depth[index]+.00000015)continue;
      let r=rgb[0]*255,g=rgb[1]*255,bv=rgb[2]*255,alpha=opacity;
      if(tex){
        const corr=1/(u*iw0+v*iw1+w*iw2);
        let tx=(u*uv[0][0]*iw0+v*uv[1][0]*iw1+w*uv[2][0]*iw2)*corr;
        let ty=(u*uv[0][1]*iw0+v*uv[1][1]*iw1+w*uv[2][1]*iw2)*corr;
        tx=mat.map.wrapS===T.RepeatWrapping?tx-Math.floor(tx):clamp(tx);ty=mat.map.wrapT===T.RepeatWrapping?ty-Math.floor(ty):clamp(ty);
        const ti=(Math.min(ih-1,Math.floor(ty*ih))*iw+Math.min(iw-1,Math.floor(tx*iw)))*4;
        r=td[ti]*rgb[0];g=td[ti+1]*rgb[1];bv=td[ti+2]*rgb[2];alpha*=td[ti+3]/255;
      }
      if(alpha<(mat.alphaTest||.003))continue;
      // Match opaque WebGL materials: an RGBA texture may carry alpha, but
      // transparent:false still covers the surface and writes its depth.
      if(!mat.transparent)alpha=1;
      const di=index*4;
      if(add){d[di]=Math.min(255,d[di]+r*alpha);d[di+1]=Math.min(255,d[di+1]+g*alpha);d[di+2]=Math.min(255,d[di+2]+bv*alpha);}
      else if(alpha>.995){d[di]=r;d[di+1]=g;d[di+2]=bv;}
      else{d[di]=r*alpha+d[di]*(1-alpha);d[di+1]=g*alpha+d[di+1]*(1-alpha);d[di+2]=bv*alpha+d[di+2]*(1-alpha);}
      if(mat.depthWrite!==false&&alpha>.95)depth[index]=z;
    }
  }

  textureTriangle(face,img,texture){
    const ctx=this.context,iw=img.naturalWidth||img.width,ih=img.naturalHeight||img.height;
    if(!iw||!ih)return false;
    texture.updateMatrix();const e=texture.matrix.elements;
    const uv=face.uv.map(([u,v])=>{const uu=e[0]*u+e[3]*v+e[6],vv=e[1]*u+e[4]*v+e[7];return [uu*iw,(texture.flipY?1-vv:vv)*ih];});
    const [a,b,c]=uv,[p,q,r]=face.pts;
    const den=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]);if(Math.abs(den)<1e-7)return false;
    const aa=((q[0]-p[0])*(c[1]-a[1])-(r[0]-p[0])*(b[1]-a[1]))/den;
    const bb=((q[1]-p[1])*(c[1]-a[1])-(r[1]-p[1])*(b[1]-a[1]))/den;
    const cc=((r[0]-p[0])*(b[0]-a[0])-(q[0]-p[0])*(c[0]-a[0]))/den;
    const dd=((r[1]-p[1])*(b[0]-a[0])-(q[1]-p[1])*(c[0]-a[0]))/den;
    ctx.save();ctx.clip();ctx.transform(aa,bb,cc,dd,p[0]-aa*a[0]-cc*a[1],p[1]-bb*a[0]-dd*a[1]);
    let pattern=this.patterns.get(img);if(!pattern){pattern=ctx.createPattern(img,'repeat');if(pattern)this.patterns.set(img,pattern);}
    if(pattern){ctx.fillStyle=pattern;const minx=Math.min(a[0],b[0],c[0])-.5,miny=Math.min(a[1],b[1],c[1])-.5;ctx.fillRect(minx,miny,Math.max(a[0],b[0],c[0])-minx+.5,Math.max(a[1],b[1],c[1])-miny+.5);}
    else ctx.drawImage(img,0,0);
    ctx.restore();return true;
  }
}
