// Post-produzione: occlusione ambientale, riflessi, qualità grafica
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import * as THREE from 'three';
import { paints, carMats } from './car.js';
import { $, Q, opt, app } from './state.js';

// Occlusione ambientale dallo z-buffer, a mezza risoluzione con sfocatura che rispetta i bordi
export class AO extends Pass {
  constructor() {
    super();
    const V = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
      D = `varying vec2 u;uniform sampler2D dp;uniform vec2 nf,px;uniform vec2 pj;float lz(vec2 p){float z=texture2D(dp,p).r*2.-1.;return 2.*nf.x*nf.y/(nf.y+nf.x-z*(nf.y-nf.x));}`;
    this.rt = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false });
    this.un = { dp: { value: null }, nf: { value: new THREE.Vector2() }, px: { value: new THREE.Vector2() }, pj: { value: new THREE.Vector2() } };
    this.a = new FullScreenQuad(
      new THREE.ShaderMaterial({
        uniforms: this.un,
        vertexShader: V,
        fragmentShader:
          D +
          `vec3 vp(vec2 p){p=(floor(clamp(p,px*.5,1.-px*.5)/px)+.5)*px;float z=lz(p);return vec3((p*2.-1.)*pj*z,z);}
      void main(){vec2 c0=(floor(gl_FragCoord.xy)*2.+.5)*px;vec3 P=vp(c0);if(P.z>170.){gl_FragColor=vec4(1.);return;}vec3 r=vp(c0+vec2(px.x,0.))-P,l=P-vp(c0-vec2(px.x,0.)),t=vp(c0+vec2(0.,px.y))-P,b=P-vp(c0-vec2(0.,px.y));vec3 dx=c0.x<px.x||(c0.x<1.-px.x&&abs(r.z)<abs(l.z))?r:l,dy=c0.y<px.y||(c0.y<1.-px.y&&abs(t.z)<abs(b.z))?t:b;vec3 n=normalize(cross(dy,dx));if(n.z>0.)n=-n;
      float rad=clamp(P.z*.16,.35,1.9),sr=min(.5*rad/(P.z*pj.y),.16);vec2 fc=mod(floor(gl_FragCoord.xy),4.);float j=fract(fc.x*.25+fc.y*.0625+.03),oc=0.;float an=j*6.2832;
      for(int i=0;i<12;i++){float f=(float(i)+.3+j*.7)/12.;an+=2.39996;vec2 o=vec2(cos(an),sin(an))*sr*sqrt(f)*vec2(pj.y/pj.x,1.);vec2 q=c0+o;if(q.x<0.||q.y<0.||q.x>1.||q.y>1.)continue;vec3 d=vp(q)-P;float m=length(d);oc+=max(0.,dot(d,n)/(m+.001)-.13)*smoothstep(rad*1.6,rad*.2,m);}
      float a=1.-min(1.,oc/12.*2.7);gl_FragColor=vec4(mix(a,1.,smoothstep(90.,170.,P.z)));}`,
      }),
    );
    this.cu = { ...this.un, tDiffuse: { value: null }, ao: { value: this.rt.texture } };
    this.b = new FullScreenQuad(
      new THREE.ShaderMaterial({
        uniforms: this.cu,
        vertexShader: V,
        fragmentShader:
          D +
          `uniform sampler2D tDiffuse,ao;void main(){float z=lz(u),s=0.,w=0.;for(int y=0;y<4;y++)for(int x=0;x<4;x++){vec2 p=u+(vec2(float(x),float(y))-1.5)*px*2.;float k=exp(-abs(lz(p)-z)/(z*.02+.02));s+=texture2D(ao,p).r*k;w+=k;}float a=w>.001?s/w:1.;vec4 c=texture2D(tDiffuse,u);gl_FragColor=vec4(c.rgb*mix(vec3(a),vec3(1.),min(.6,dot(c.rgb,vec3(.12)))*.6),c.a);}`,
      }),
    );
  }
  setSize(w, h) {
    this.rt.setSize(Math.ceil(w / 2), Math.ceil(h / 2));
    this.un.px.value.set(1 / w, 1 / h);
  }
  render(r, wb, rb) {
    this.un.dp.value = rb.depthTexture;
    this.un.nf.value.set(app.cam.near, app.cam.far);
    const t = Math.tan((app.cam.fov * Math.PI) / 360);
    this.un.pj.value.set(t * app.cam.aspect, t);
    r.setRenderTarget(this.rt);
    this.a.render(r);
    this.cu.tDiffuse.value = rb.texture;
    r.setRenderTarget(this.renderToScreen ? null : wb);
    this.b.render(r);
  }
}
/** Un solo pixel non valido (NaN o infinito) verrebbe spalmato dal bloom su mezzo schermo, nero: lo si scarta qui. */
export function guardBloom(bloom) {
  const m = bloom.materialHighPassFilter,
    read = 'vec4 texel = texture2D( tDiffuse, vUv );';
  if (!m.fragmentShader.includes(read)) throw new Error('bloom: shader cambiato, rivedere guardBloom');
  // confronto sui bit: isnan() può sparire con le ottimizzazioni del driver
  m.fragmentShader = m.fragmentShader.replace(
    read,
    read + 'uvec3 e=floatBitsToUint(texel.rgb)&0x7f800000u;if(e.r==0x7f800000u||e.g==0x7f800000u||e.b==0x7f800000u)texel=vec4(0.,0.,0.,1.);',
  );
  m.needsUpdate = true;
}
/** Le auto si riflettono nella mappa che le illumina: un pixel non valido si moltiplicherebbe a ogni giro. Lo si scarta prima del filtro. */
export function guardReflections(pm) {
  pm.compileCubemapShader();
  const m = pm._cubemapMaterial,
    read = /gl_FragColor = (textureCube\( envMap,[^;]*);/;
  if (!m || !read.test(m.fragmentShader)) throw new Error('riflessi: shader cambiato, rivedere guardReflections');
  m.fragmentShader = m.fragmentShader.replace(
    read,
    'vec4 q=$1;uvec3 e=floatBitsToUint(q.rgb)&0x7f800000u;if(e.r==0x7f800000u||e.g==0x7f800000u||e.b==0x7f800000u)q=vec4(0.);gl_FragColor=vec4(min(q.rgb,vec3(200.)),1.);',
  );
  m.needsUpdate = true;
}
// Riflessi veri: una faccia di cubemap per fotogramma attorno all'auto, poi prefiltrata
export const probe = {
  f: 0,
  init(sz) {
    this.rt?.dispose();
    this.sz = sz;
    const M = [...paints, carMats().visor, carMats().mirror, carMats().carbon, carMats().halo];
    if (!sz) {
      for (const m of M) {
        m.envMap = null;
        m.needsUpdate = true;
      }
      return;
    }
    this.rt = new THREE.WebGLCubeRenderTarget(sz, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    this.cc = new THREE.CubeCamera(0.2, 700, this.rt);
    if (!this.pm) guardReflections((this.pm = new THREE.PMREMGenerator(app.R)));
    this.M = M;
    this.f = 0;
    this.first = true;
  },
  step() {
    if (!this.sz) return;
    const n = this.first ? 6 : 1;
    if (this.cc.coordinateSystem !== app.R.coordinateSystem) {
      this.cc.coordinateSystem = app.R.coordinateSystem;
      this.cc.updateCoordinateSystem();
    }
    const au = app.R.shadowMap.autoUpdate,
      vis = app.view.root.visible;
    if (!this.first) app.R.shadowMap.autoUpdate = false;
    app.view.root.visible = false;
    for (let i = 0; i < n; i++) {
      if (this.f === 0) {
        this.cc.position.copy(app.view.root.position);
        this.cc.position.y += 0.95;
        this.cc.updateMatrixWorld(true);
      }
      app.R.setRenderTarget(this.rt, this.f);
      app.R.clear();
      app.R.render(app.scene, this.cc.children[this.f]);
      this.f = (this.f + 1) % 6;
    }
    app.R.setRenderTarget(null);
    app.view.root.visible = vis;
    app.R.shadowMap.autoUpdate = au;
    if (this.f === 0) {
      const o = this.pr;
      this.pr = this.pm.fromCubemap(this.rt.texture, this.p2 || null);
      this.p2 = o;
      for (const m of this.M) {
        if (!m.envMap) m.needsUpdate = true;
        m.envMap = this.pr.texture;
        m.envMapIntensity = 1;
      }
    }
    this.first = false;
  },
};
/** Aggiorna la barra e lascia alla pagina il tempo di disegnarla. */
export const step = async (p, m) => {
  $('bar').style.transform = `scaleX(${p})`;
  $('msg').textContent = m;
  // in una scheda nascosta requestAnimationFrame non arriva: si prosegue lo stesso
  await new Promise((r) => {
    requestAnimationFrame(() => setTimeout(r, 0));
    setTimeout(r, 60);
  });
};
export function quality() {
  const q = Q[opt.q];
  app.sun.shadow.mapSize.set(q.sh, q.sh);
  app.sun.shadow.map?.dispose();
  app.sun.shadow.map = null;
  const c = app.sun.shadow.camera;
  c.left = c.bottom = -q.ext;
  c.right = c.top = q.ext;
  c.updateProjectionMatrix();
  app.bloom.enabled = q.bloom;
  app.ao.enabled = q.ao;
  probe.init(q.probe);
  for (const t of [app.comp.renderTarget1, app.comp.renderTarget2]) {
    t.samples = q.aa;
    t.dispose();
  }
  app.adaptive = 1;
  size();
}
export function size() {
  // durante la clip si disegna in verticale, alla risoluzione del video
  const [w, h] = app.G.clipSize || [innerWidth, innerHeight],
    pr = app.G.clipSize ? 1 : Math.min(devicePixelRatio || 1, Q[opt.q].pr) * app.adaptive;
  app.R.setPixelRatio(pr);
  app.R.setSize(w, h, false);
  app.comp.setPixelRatio(pr);
  app.comp.setSize(w, h);
  app.cam.aspect = w / h;
  app.cam.updateProjectionMatrix();
}
