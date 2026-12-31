// Draws Quillby at sprite resolution, then scales it up with outlines. Reads the sim, never changes it.
import * as T from './three-0.180.0/three.module.min.js';
import { Builder, person, poseWalk, gooseFig, catFig, pigeonFig, hideFig, chair } from './figures.mjs';
import { M, G, top, support, march, clamp, lerp, angDiff } from './world.mjs';
import { RANGE, HALF, indoors, ACORNS, HATCHES, secondHome } from './sim.mjs';
import { ITEMS, NOTES } from './story.mjs';
const PI = Math.PI, PPU = 18, PITCH = .8;

const COMMON = `
uniform highp sampler3D uGrid; uniform vec3 uP, uToCam, uRight, uUp; uniform vec4 uRect; uniform vec3 uCut; uniform vec2 uSide; uniform vec4 uLan[6]; uniform float uTime, uDawn, uStatic, uLift;
varying vec3 vW, vN; varying float vMat;
float b2(vec2 a){ a=floor(a); return fract(a.x/2.+a.y*a.y*.75); }
float bayer(vec2 p){ return b2(.5*floor(p))*.25+b2(p)+.03; }
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float gridLight(vec3 w, vec3 n){ return texture(uGrid,(w+n*.32)/vec3(${(G.nx * G.s).toFixed(1)},${(G.ny * G.s).toFixed(1)},${(G.nz * G.s).toFixed(1)})).r; }
`;
const PATTERN = `
{ int m=int(vMat+.5); vec3 an=abs(vN); vec2 uv = an.y>.5 ? vW.xz : (an.x>an.z ? vW.zy : vW.xy); float k=1.; bool flat_=an.y>.5;
 if(m==1){ float row=floor(uv.y/.4); vec2 c=vec2(uv.x/.46+mod(row,2.)*.5, uv.y/.4); vec2 f=fract(c), i=floor(c); k=.93+hash(i)*.14; if(f.x<.13||f.y<.14) k*=.86; if(!flat_) k*=.8; }
 else if(m==2){ float s=flat_?uv.x:uv.y; float i=floor(s/.28); k=.9+hash(vec2(i,floor((flat_?uv.y:uv.x)/2.1+hash(vec2(i,3.))*2.)))*.18; if(fract(s/.28)<.17) k*=.8; }
 else if(m==3){ float row=floor(uv.y/.2); vec2 c=vec2(uv.x/.42+mod(row,2.)*.5,uv.y/.2); k=.9+hash(floor(c))*.2; if(fract(c.y)<.24||fract(c.x)<.12) k*=.87; }
 else if(m==4){ if(vN.y>.3){ float row=floor(uv.y/.36); vec2 c=vec2(uv.x/.34+mod(row,2.)*.5,uv.y/.36); k=.88+hash(floor(c))*.22; if(fract(c.y)<.18||fract(c.x)<.14) k*=.78; } }
 else if(m==5){ k=hash(floor(uv*9.))<.05?.93:1.; if(!flat_){ float b=mod(uv.x+.12,2.); if(b<.2) diffuseColor.rgb=vec3(.2,.1,.065); } }
 else if(m==6){ float h=hash(floor(uv*8.)); k=h<.14?.82:h>.93?1.22:1.; }
 else if(m==9){ float h=hash(floor(uv*7.)+floor(vW.y*7.)); k=h<.3?.8:h>.82?1.22:1.; }
 else if(m==11){ float row=floor(uv.y/.34); vec2 c=vec2(uv.x/.72+mod(row,2.)*.5,uv.y/.34); k=.94+hash(floor(c))*.12; if(!flat_&&(fract(c.y)<.15||fract(c.x)<.08)) k*=.86; }
 else if(m==12){ k=mod(floor((an.x>an.z?uv.x:vW.x)/.32),2.)<1.?1.:.84; }
 else if(m==10){ k=fract((uv.x+uv.y)*1.1)<.16?1.7:1.; }
 else if(m==8){ float a=sin(uv.x*2.1+uTime*.8+sin(uv.y*1.7+uTime*.5)*1.6)+sin(uv.y*3.3-uTime*.7); k=a>1.35?1.7:a<-1.2?.84:1.; }
 diffuseColor.rgb*=k; }`;
const CUTAWAY = `
if(uStatic>.5){ vec3 d=vW-uP; bool house=uCut.z>.5 && vW.x>uRect.x-.7&&vW.x<uRect.z+.7&&vW.z>uRect.y-.7&&vW.z<uRect.w+.7;
 if(house){ if(vW.y>uCut.x) discard; bool nx=uSide.x>0.?vW.x>uRect.z-.3:vW.x<uRect.x+.3, nz=uSide.y>0.?vW.z>uRect.w-.3:vW.z<uRect.y+.3; if((nx||nz)&&vW.y>uCut.y) discard; }
 float al=dot(d,uToCam); vec2 s=vec2(dot(d,uRight),dot(d,uUp)-.5); float r=length(s); if(al>.75&&d.y>.35&&r<2.5&&(r-1.5)<bayer(gl_FragCoord.xy)) discard; }`;

export class View {
  constructor(cv) {
    const r = this.r = new T.WebGLRenderer({ canvas: cv, powerPreference: 'high-performance' }); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.outputColorSpace = T.LinearSRGBColorSpace; r.info.autoReset = false;
    this.cam = new T.OrthographicCamera(-1, 1, 1, -1, 1, 140); this.yaw = PI / 4; this.yawTo = PI / 4; this.at = new T.Vector3(6, 3, 27); this.dawn = 0; this.t = 0; this.shake = 0;
    this.u = { uGrid: { value: null }, uP: { value: new T.Vector3() }, uToCam: { value: new T.Vector3() }, uRight: { value: new T.Vector3() }, uUp: { value: new T.Vector3() }, uRect: { value: new T.Vector4() }, uCut: { value: new T.Vector3() }, uSide: { value: new T.Vector2(1, 1) }, uLan: { value: Array.from({ length: 6 }, () => new T.Vector4(0, -99, 0, 0)) }, uTime: { value: 0 }, uDawn: { value: 0 } };
    this.rt = new T.WebGLRenderTarget(64, 64, { type: T.HalfFloatType, minFilter: T.NearestFilter, magFilter: T.NearestFilter, depthTexture: new T.DepthTexture(64, 64, T.UnsignedIntType) });
    this.post = new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { tC: { value: this.rt.texture }, tD: { value: this.rt.depthTexture }, uRes: { value: new T.Vector2() }, uPx: { value: 1 }, uOff: { value: new T.Vector2() }, uFade: { value: 0 }, uSeen: { value: 0 }, uDawn: this.u.uDawn }, vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `
      uniform sampler2D tC; uniform highp sampler2D tD; uniform vec2 uRes, uOff; uniform float uPx, uFade, uSeen, uDawn;
      float D(ivec2 p){ return texelFetch(tD,clamp(p,ivec2(0),ivec2(uRes)-1),0).r*139.; }
      void main(){ ivec2 p=ivec2(floor(gl_FragCoord.xy/uPx+uOff)); vec3 c=texelFetch(tC,clamp(p,ivec2(0),ivec2(uRes)-1),0).rgb;
        float d=D(p), l=D(p-ivec2(1,0)), r=D(p+ivec2(1,0)), b=D(p-ivec2(0,1)), t=D(p+ivec2(0,1));
        float away=max(max(l-d,r-d),max(b-d,t-d)); float crease=max(l+r-2.*d,b+t-2.*d);
        if(away>.75) c*=.34; else if(crease>.055&&crease<.6) c=c*1.28+.008; else if(min(l+r-2.*d,b+t-2.*d)<-.06) c*=.8;
        c=pow(max(c,0.),vec3(.4545)); c=mix(c,c*c*(3.-2.*c),.28); vec2 q=gl_FragCoord.xy/(uRes*uPx)-.5; float v=dot(q,q); c*=1.-v*mix(.55,.2,uDawn); c=mix(c,vec3(.95,.62,.25),smoothstep(.16,.5,v)*uSeen*.45); gl_FragColor=vec4(mix(c,vec3(.05,.06,.12),uFade),1.); }` });
    this.quad = new T.Mesh(new T.PlaneGeometry(2, 2), this.post); this.quad.frustumCulled = false; this.qs = new T.Scene(); this.qs.add(this.quad);
    this.mStatic = this.material(1, 0); this.mFig = this.material(0, .3); this.resize(); addEventListener('resize', () => this.resize());
  }
  material(isStatic, lift) {
    const m = new T.MeshLambertMaterial({ vertexColors: true }), u = this.u; m.onBeforeCompile = s => {
      Object.assign(s.uniforms, u, { uStatic: { value: isStatic }, uLift: { value: lift } });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aMat; varying vec3 vW, vN; varying float vMat;').replace('#include <project_vertex>', '#include <project_vertex>\nvec4 ww=modelMatrix*vec4(transformed,1.); vW=ww.xyz; vN=normalize(mat3(modelMatrix)*objectNormal); vMat=aMat;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + COMMON).replace('#include <color_fragment>', '#include <color_fragment>\n' + CUTAWAY + PATTERN).replace('#include <opaque_fragment>', `
        float B=bayer(gl_FragCoord.xy); float L=gridLight(vW,vN); for(int i=0;i<6;i++){ vec3 q=uLan[i].xyz-vW; float d=length(q); L+=uLan[i].w*max(0.,1.-d/2.9)*.75*(.55+.45*max(0.,dot(vN,q/max(d,.01)))); }
        L=floor(clamp(L,0.,1.25)*6.+B*.95)/6.; vec3 warm=mix(vec3(1.55,.92,.42),vec3(1.5,1.15,.7),clamp(L,0.,1.)); L*=1.-uDawn*.85;
        outgoingLight+=diffuseColor.rgb*(warm*L*1.25+uLift*vec3(.5,.52,.72)); if(int(vMat+.5)==7) outgoingLight=diffuseColor.rgb*mix(1.6,.9,uDawn);
        #include <opaque_fragment>`);
    }; m.customProgramCacheKey = () => 'q' + isStatic + lift; return m;
  }
  resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2), W = Math.round(innerWidth * dpr), H = Math.round(innerHeight * dpr), px = this.px = Math.max(1, Math.round(Math.min(W / 195, H / 268))); this.r.setPixelRatio(1); this.r.setSize(W, H, false);
    this.lw = Math.ceil(W / px) + 2; this.lh = Math.ceil(H / px) + 2; this.rt.setSize(this.lw, this.lh); this.post.uniforms.uRes.value.set(this.lw, this.lh); this.post.uniforms.uPx.value = px; const c = this.cam, w = this.lw / PPU / 2, h = this.lh / PPU / 2; c.left = -w; c.right = w; c.top = h; c.bottom = -h; c.updateProjectionMatrix(); this.dpr = dpr;
  }
  load(g) {
    this.g = g; const s = this.scene = new T.Scene(); s.background = new T.Color(0x0d1a30); this.hemi = new T.HemisphereLight(0x7f9be0, 0x3a3f6a, 1.15); this.sun = new T.DirectionalLight(0x9db8ff, 1.35); this.sun.position.set(38, 46, 34); this.sun.target.position.set(20, 2, 18); this.sun.castShadow = true; const sc = this.sun.shadow.camera; sc.left = sc.bottom = -34; sc.right = sc.top = 34; sc.near = 1; sc.far = 110; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.normalBias = .06; s.add(this.hemi, this.sun, this.sun.target);
    const tex = this.grid = new T.Data3DTexture(new Uint8Array(G.nx * G.ny * G.nz), G.nx, G.ny, G.nz); tex.format = T.RedFormat; tex.type = T.UnsignedByteType; tex.minFilter = tex.magFilter = T.LinearFilter; tex.unpackAlignment = 1; this.u.uGrid.value = tex; this.rev = -1;
    s.add(this.town(g.w)); const add = m => (s.add(m), m), F = this.mFig;
    this.doors = g.w.doors.map(d => { const q = d.solid, b = new Builder(), w = d.axis === 'x' ? q.x1 - q.x0 : q.z1 - q.z0, h = q.y1 - q.y0; b.box(0, -.06, w, .06, 0, h, M.PLANK, q.col); b.box(w - .18, .06, w - .1, .1, h * .45, h * .45 + .08, M.PLAIN, 0xf0c860); const m = add(new T.Mesh(b.build(), this.mStatic)); m.castShadow = true; m.position.set(d.axis === 'x' ? q.x0 : (q.x0 + q.x1) / 2, q.y0, d.axis === 'x' ? (q.z0 + q.z1) / 2 : q.z1); m.userData = { r: d.axis === 'x' ? 0 : PI / 2, o: 0 }; m.rotation.y = m.userData.r; return m; });
    this.lamps = g.w.lamps.map(l => { const mk = on => { const b = new Builder(); if (l.kind !== 'oven') { b.b(0, 0, 0, .24, .3, .24, on ? 0xffd88a : 0x3a4658, on ? 7 : 10); b.b(0, .19, 0, .32, .08, .32, 0x3b4a52); b.b(0, -.17, 0, .28, .06, .28, 0x3b4a52); if (l.kind === 'table') b.b(0, -.4, 0, .06, .42, .06, 0x3b4a52); } else b.b(0, 0, 0, .01, .01, .01, 0); const m = add(new T.Mesh(b.build(), this.mStatic)); m.position.set(l.x, l.y, l.z); return m; }; return [mk(true), mk(false)]; });
    this.pip = person('pip', F); add(this.pip.root); this.people = new Map(); for (const n of g.npcs) { const f = person(n.d.look, F); add(f.root); this.people.set(n.id, f); }
    for (const [x, z, y, a] of [[4.9, 25.2, 2.8, .35], [30.3, 30, 0, PI / 2]]) { const c = add(chair(this.mStatic)); c.position.set(x, y, z); c.rotation.y = a; }
    this.goose = gooseFig(F); add(this.goose.root); this.cats = g.w.cats.map(c => { const f = catFig(c.col, F); f.root.position.set(c.x, c.y, c.z); f.root.rotation.y = PI / 4; add(f.root); return f; });
    this.birds = g.pigeons.flatMap((p, i) => [[0, 0], [.4, .2], [-.3, .3], [.1, -.35], [-.45, -.15]].map(([dx, dz], j) => { const m = add(pigeonFig(F)); m.userData = { i, dx, dz, a: j * 2.1, j }; return m; }));
    this.hideM = g.w.hides.map(h => { const m = add(hideFig(h.kind, this.mStatic)); m.position.set(h.x, h.y, h.z); m.userData.jig = 0; return m; });
    const acorn = () => { const b = new Builder(); b.ball(0, 0, 0, .1, 0xc98a3c, 1.2); b.tub(0, .08, 0, .11, .07, 0x6b4a2a); return b.build(); }, ag = acorn(); for (const a of ACORNS) for (const [x, z] of [[.1, .1], [-.2, .15], [.25, -.15]]) { const m = add(new T.Mesh(ag, F)); m.position.set(a.x + x, a.y + .1, a.z + z); }
    this.shots = Array.from({ length: 4 }, () => { const m = add(new T.Mesh(ag, F)); m.visible = false; return m; });
    // Sight cones, sound rings and markers
    this.cones = g.npcs.filter(n => n.d.route).map(n => { const geo = new T.BufferGeometry(), N = 26, K = 5, idx = []; geo.setAttribute('position', new T.Float32BufferAttribute((N + 1) * (K + 1) * 3, 3)); for (let i = 0; i < N; i++) for (let k = 0; k < K; k++) { const a = i * (K + 1) + k, b = a + K + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); } geo.setIndex(idx); const m = add(new T.Mesh(geo, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { ...this.u, uC: { value: new T.Color() }, uN: { value: new T.Vector3() }, uStatic: { value: 0 }, uLift: { value: 0 } }, vertexShader: 'varying vec3 vW,vN;varying float vMat;void main(){vW=position;vN=vec3(0.,1.,0.);vMat=0.;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fragmentShader: COMMON + 'uniform vec3 uC,uN; void main(){ if(uCut.z>.5&&vW.x>uRect.x&&vW.x<uRect.z&&vW.z>uRect.y&&vW.z<uRect.w&&vW.y>uCut.x) discard; float L=gridLight(vW,vec3(0.,1.6,0.)); float d=distance(vW.xz,uN.xz); L=max(L,max(0.,1.-d/2.8)*.6); float a=L<.17&&d>1.8?.0:.42+L*.12; if(mod(gl_FragCoord.x+gl_FragCoord.y,4.)<1.) a=max(a,.2); if(a<.01) discard; gl_FragColor=vec4(uC,a); }' }))); m.frustumCulled = false; m.renderOrder = 2; return { n, m, N, K }; });
    this.rings = Array.from({ length: 14 }, () => { const m = add(new T.Mesh(new T.RingGeometry(.94, 1, 40), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, depthTest: false }))); m.rotation.x = -PI / 2; m.visible = false; m.renderOrder = 4; m.userData = { t: 9 }; return m; }); this.ri = 0;
    const star = new T.OctahedronGeometry(.17, 0); this.marks = []; const mark = (o, col, show) => { const m = add(new T.Mesh(star, new T.MeshBasicMaterial({ color: col }))); m.userData = { o, show }; this.marks.push(m); };
    for (const [k, it] of Object.entries(ITEMS)) for (const sp of Object.values(it.spots)) mark(sp, 0xffd35a, () => !g.placed[k] && (!sp.needs || secondHome(g, k))); for (const n of NOTES) mark(n, 0xf4efe0, () => !g.clues.has(n.id));
    const pg = new T.BoxGeometry(.09, .09, .09); this.bits = Array.from({ length: 60 }, () => { const m = add(new T.Mesh(pg, new T.MeshBasicMaterial({ color: 0xffffff }))); m.visible = false; m.userData = { t: 0, v: new T.Vector3() }; return m; }); this.bi = 0; this.at.set(g.p.x, g.p.y, g.p.z);
  }
  town(w) {
    const b = new Builder();
    for (const s of w.solids) {
      if (s.door) continue; if (s.steps) { const along = s.ax === 'x' ? s.x1 - s.x0 : s.z1 - s.z0, n = Math.round(Math.abs(s.ya - s.yb) / .25); for (let i = 0; i < n; i++) { const a = i / n, c = (i + 1) / n, y = Math.max(lerp(s.ya, s.yb, a), lerp(s.ya, s.yb, c)) - .06; if (s.ax === 'x') b.box(s.x0 + along * a, s.z0, s.x0 + along * c, s.z1, s.y0, y, s.mat, s.col); else b.box(s.x0, s.z0 + along * a, s.x1, s.z0 + along * c, s.y0, y, s.mat, s.col); } continue; }
      const t = [top(s, s.x0, s.z0), top(s, s.x1, s.z0), top(s, s.x1, s.z1), top(s, s.x0, s.z1)]; b.hexa(s.x0, s.z0, s.x1, s.z1, s.rope ? Math.min(...t) - .1 : s.y0, t, s.mat, s.col);
      if (s.crate) { const y = s.y1; b.box(s.x0 - .03, s.z0 - .03, s.x1 + .03, s.z1 + .03, y - .12, y + .01, M.PLAIN, 0x8a5c32); b.box(s.x0 - .03, s.z0 - .03, s.x1 + .03, s.z1 + .03, s.y0, s.y0 + .12, M.PLAIN, 0x8a5c32); }
      if (s.rope && s.ax === 'x') for (let i = 0; i < 6; i++) { const x = s.x0 + .3 + i * .55, y = top(s, x, 0); b.box(x, 6.2, x + .3, 6.23, y - .45, y - .05, M.PLAIN, [0xd9705f, 0xe7b04b, 0x5a9a86][i % 3]); }
    }
    for (const s of w.deco) { if (s.mat === M.LEAF) { const x = (s.x0 + s.x1) / 2, z = (s.z0 + s.z1) / 2, r = (s.x1 - s.x0) / 2; b.ball(x, (s.y0 + s.y1) / 2, z, r, s.col, (s.y1 - s.y0) / (r * 2), M.LEAF); } else b.box(s.x0, s.z0, s.x1, s.z1, s.y0, s.y1, s.mat, s.col); }
    for (const c of w.climbs) {
      const tx = -c.nz, tz = c.nx, at = (a, o, y0, y1, w2, d, col, mat) => { const x = c.x + tx * a + c.nx * o, z = c.z + tz * a + c.nz * o, hx = Math.abs(tx) * w2 / 2 + Math.abs(c.nx) * d / 2, hz = Math.abs(tz) * w2 / 2 + Math.abs(c.nz) * d / 2; b.box(x - hx, z - hz, x + hx, z + hz, y0, y1, mat || 0, col); };
      if (c.kind === 'ladder') { at(-.24, .1, c.y0, c.y1 + .3, .08, .08, 0xb98a55); at(.24, .1, c.y0, c.y1 + .3, .08, .08, 0xb98a55); for (let y = c.y0 + .25; y < c.y1; y += .32) at(0, .1, y, y + .07, .46, .06, 0xd3a56c); }
      else if (c.kind === 'pipe') { at(0, .08, c.y0, c.y1, .13, .13, 0x6f8f96); for (let y = c.y0 + .4; y < c.y1; y += .9) at(0, .07, y, y + .12, .26, .16, 0x9db7ba); }
      else { let i = 0; for (let y = c.y0; y < c.y1 + .1; y += .22) for (const a of [-.32, 0, .3]) { const j = Math.sin(++i * 12.9) * .1; at(a + j, .05, y, y + .24, .34, .12 + Math.abs(j), i % 3 ? 0x4f9250 : 0x74b35c, M.LEAF); } }
    }
    for (const h of HATCHES) { b.box(h.x - .5, h.z - .5, h.x + .5, h.z + .5, h.y, h.y + .06, M.PLANK, 0x7a4b34); b.box(h.x - .1, h.z + .25, h.x + .1, h.z + .33, h.y + .06, h.y + .12, 0, 0xf0c860); }
    // The desk, the shelves and other small comforts
    for (const [x, z, y, n, dx] of [[2.5, 20.7, 2.5, 8, .25], [34.45, 18.7, 4.95, 6, 0]]) for (let r = 0; r < 2; r++) for (let i = 0; i < n; i++) { const c = [0xd9705f, 0x5a9a86, 0xe7b04b, 0x7f5fae, 0xeadfc2][(i * 3 + r) % 5]; dx ? b.box(x + i * dx, z - .08, x + i * dx + .15, z + .05, y + r * .5, y + r * .5 + .3, 0, c) : b.box(x - .1, z + i * .23, x + .03, z + i * .23 + .14, y + r * .45, y + r * .45 + .28, 0, c); }
    b.tub(33.1, 1, 27.6, .22, .3, 0xc99a3e); b.box(32.6, 27.45, 32.9, 27.75, .8, .83, 0, 0xeadfc2); b.box(8.9, 19, 9.6, 20, 5, 5.2, 0, 0xf4efe0);
    // Boats, then the rest of Quillby, close enough to look inhabited and too far to visit
    for (const [x, z, c] of [[16.2, 34, 0xc4573f], [9.6, 36, 0x5a9a86], [27, 34.4, 0xe7b04b], [35, 36.4, 0x7f5fae]]) { b.hexa(x - .7, z - 1.4, x + .7, z + 1.4, -1.5, [-.75, -.75, -.75, -.75], M.PLANK, c); b.box(x - .5, z - 1.2, x + .5, z + 1.2, -.75, -.72, M.PLANK, 0x6b4a34); b.box(x - .05, z - .3, x + .05, z - .2, -.7, 1.7, 0, 0x6b4a34); b.box(x - .02, z - .2, x + .02, z + .8, .1, 1.4, M.CLOTH, 0xe9e1cf); }
    const far = [0xb0705a, 0xe9c9a4, 0x8c7f8d, 0xa9c4c9, 0xc08a76]; for (const [x0, x1] of [[-22, 0], [40, 62]]) { b.box(x0, 24, x1, 32, -2, -.02, M.COBBLE, 0x7f7b78); b.box(x0, 12, x1, 24, -2, 1.98, M.COBBLE, 0x8f8878); b.box(x0, -22, x1, 12, -2, 3.98, M.GRASS, 0x4f7a48); }
    b.box(0, -22, 40, 0, -2, 3.98, M.GRASS, 0x4f7a48); b.box(-22, 32, 62, 66, -3, -1.21, M.WATER, 0x2d6f86); let k = 0;
    for (const [x0, dir] of [[-3, -1], [43, 1]]) for (let j = 0; j < 7; j++) for (let i = 0; i < 3; i++) { const z = -4 + j * 5.2 + (i % 2) * 1.3, x = x0 + dir * (i * 5.4 + 2), y = z > 24 ? 0 : z > 11.5 ? 2 : 4; if (z > 28) continue; const h = 2.4 + (++k * 7 % 5) * .5, r = [0xc96a4a, 0x4f8c8a, 0x5d5f86, 0x8c5870][k % 4]; b.box(x - 2, z - 1.6, x + 2, z + 1.6, y, y + h, M.PLASTER, far[k % 5]); b.hexa(x - 2.2, z - 1.8, x + 2.2, z, y + h - .1, [y + h, y + h, y + h + 1.2, y + h + 1.2], M.TILE, r); b.hexa(x - 2.2, z, x + 2.2, z + 1.8, y + h - .1, [y + h + 1.2, y + h + 1.2, y + h, y + h], M.TILE, r); if (k % 3) for (const o of [-1, .8]) { b.box(x + o - .3, z + 1.6, x + o + .3, z + 1.65, y + .9, y + 1.7, k % 2 ? M.GLOW : M.GLASS, k % 2 ? 0xffc766 : 0x35506b); b.box(x - dir * 2 - .05, z + o - .3, x - dir * 2 + .05, z + o + .3, y + .9, y + 1.7, k % 2 ? M.GLOW : M.GLASS, k % 2 ? 0xffc766 : 0x35506b); } }
    for (let i = 0; i < 46; i++) { const x = -4 + (i * 7.7) % 48, z = -2.2 - (i * 3.1) % 13, h = 1.6 + (i * 5 % 7) * .25; b.box(x - .12, z - .12, x + .12, z + .12, 3.9, 5, 0, 0x5a3f2c); b.cone(x, 4.8 + h / 2, z, .95, h, 0x3b6e52, M.LEAF); b.cone(x, 5.6 + h / 2, z, .65, h, 0x4a8460, M.LEAF); }
    const m = new T.Mesh(b.build(), this.mStatic); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m;
  }
  turn(d = 1) { this.yawTo += d * PI / 2; }
  // Screen direction to world direction, for the stick
  dir(x, y) { const c = Math.cos(this.yaw), s = Math.sin(this.yaw); return { mx: x * c + y * s, mz: -x * s + y * c }; }
  project(x, y, z) { const v = new T.Vector3(x, y, z).project(this.cam); return { x: (v.x * .5 + .5) * innerWidth, y: (-v.y * .5 + .5) * innerHeight }; }
  // What did a tap land on? A lamp if one is close, otherwise the first surface.
  pick(px, py) {
    const g = this.g; let best = null, bd = 30; for (const l of g.w.lamps) { if (!l.on || l.kind === 'oven' || Math.hypot(l.x - g.p.x, l.z - g.p.z) > 14) continue; const s = this.project(l.x, l.y, l.z), d = Math.hypot(s.x - px, s.y - py); if (d < bd) { bd = d; best = { x: l.x, y: l.y, z: l.z, lamp: l.id }; } } if (best) return best;
    const o = new T.Vector3(px / innerWidth * 2 - 1, 1 - py / innerHeight * 2, -1).unproject(this.cam), d = this.u.uToCam.value.clone().negate(), cut = this.u.uCut.value, r = this.u.uRect.value; let last = null;
    for (let i = 0; i < 1000; i++) { o.addScaledVector(d, .1); if (o.y > 14 || o.x < 0 || o.z < 0 || o.x > 40 || o.z > 40) continue; if (cut.z && o.y > cut.x && o.x > r.x && o.x < r.z && o.z > r.y && o.z < r.w) continue; const e = { x: o.x - g.p.x, y: o.y - g.p.y, z: o.z - g.p.z }; if (o.y > g.p.y + .6 && Math.hypot(e.x, e.z) < 2.2) continue; const y = support(g.w, o.x, o.z, o.y + .12, 0); if (y > o.y - .02) { last = { x: o.x, y, z: o.z }; break; } } return last;
  }
  ring(x, y, z, r, col) { const m = this.rings[this.ri++ % this.rings.length]; m.position.set(x, y + .08, z); m.userData = { t: 0, r }; m.material.color.set(col); m.visible = true; }
  burst(x, y, z, n, col, v = 2) { for (let i = 0; i < n; i++) { const m = this.bits[this.bi++ % this.bits.length], a = Math.random() * PI * 2; m.position.set(x, y, z); m.userData.v.set(Math.sin(a) * v * Math.random(), 1 + Math.random() * v, Math.cos(a) * v * Math.random()); m.userData.t = .5 + Math.random() * .4; m.visible = true; m.material.color.set(col); } }
  event(e) {
    const p = this.g.p; if (e.k === 'noise') this.ring(e.x, e.y, e.z, e.r, e.kind === 'step' ? 0x9fc4ff : e.kind === 'acorn' ? 0xffd35a : 0xff9a5a);
    else if (e.k === 'land') { this.pip.squash = 1; this.burst(e.x, e.y + .1, e.z, e.soft ? 3 : 6, 0xd9cfb8, 1.4); } else if (e.k === 'leap' || e.k === 'mantle') this.burst(p.x, p.y + .1, p.z, 3, 0xd9cfb8, 1);
    else if (e.k === 'grip' && e.kind === 'ivy') this.burst(p.x, p.y + .8, p.z, 2, 0x74b35c, 1); else if (e.k === 'plink') this.burst(e.x, e.y + .1, e.z, 5, 0xc98a3c, 1.6); else if (e.k === 'lamp') this.burst(e.x, e.y, e.z, 9, e.on ? 0xffd88a : 0xcfe6ff, 2);
    else if (e.k === 'splash') this.burst(e.x, -1, e.z, 24, 0xbfe6f2, 4); else if (e.k === 'placed' || e.k === 'keys') this.burst(p.x, p.y + 1.2, p.z, 20, 0xffd35a, 3); else if (e.k === 'cat') this.burst(p.x, p.y + 1.1, p.z, 9, 0xf28a9a, 1.6); else if (e.k === 'honk') this.goose.up = 1; else if (e.k === 'rustle') this.hideM.forEach((m, i) => { const h = this.g.w.hides[i]; if (Math.hypot(h.x - p.x, h.z - p.z) < 1.3) m.userData.jig = 1; });
  }
  draw(dt, focus) {
    const g = this.g, p = g.p, u = this.u, t = this.t += dt; u.uTime.value = t; u.uDawn.value = this.dawn;
    if (this.rev !== g.light.rev) { this.rev = g.light.rev; const a = this.grid.image.data, s = g.light.sum; for (let i = 0; i < a.length; i++) a[i] = Math.min(255, s[i] * 255); this.grid.needsUpdate = true; }
    this.hemi.color.set(0x7f9be0).lerp(new T.Color(0xffe2c4), this.dawn); this.hemi.groundColor.set(0x3a3f6a).lerp(new T.Color(0xb08a86), this.dawn); this.hemi.intensity = lerp(1.15, 1.7, this.dawn); this.sun.color.set(0x9db8ff).lerp(new T.Color(0xffc890), this.dawn); this.sun.intensity = lerp(1.35, 3, this.dawn); this.scene.background.set(0x0d1a30).lerp(new T.Color(0xf0b890), this.dawn);
    // Camera, snapped to whole sprite pixels so nothing shimmers
    const f = focus || { x: p.x + Math.sin(p.a) * Math.min(1.2, p.speed * .35), y: p.y + .5, z: p.z + Math.cos(p.a) * Math.min(1.2, p.speed * .35) }, k = 1 - Math.exp(-dt * (focus ? 1.6 : 4.5)); if (this.at.distanceTo(f) > 14) this.at.copy(f); this.at.lerp(f, k); this.yaw += angDiff(this.yaw, this.yawTo) * (1 - Math.exp(-dt * 9)); if (Math.abs(angDiff(this.yaw, this.yawTo)) < .002) this.yaw = this.yawTo;
    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), cp = Math.cos(PITCH), sp = Math.sin(PITCH), to = u.uToCam.value.set(sy * cp, sp, cy * cp), R = u.uRight.value.set(cy, 0, -sy), U = u.uUp.value.set(-sy * sp, cp, -cy * sp), c = this.at, a = c.dot(R) * PPU, b = c.dot(U) * PPU, ra = Math.round(a), rb = Math.round(b);
    this.cam.position.copy(c).addScaledVector(R, (ra - a) / PPU).addScaledVector(U, (rb - b) / PPU).addScaledVector(to, 60); this.cam.up.set(0, 1, 0); this.cam.lookAt(this.cam.position.clone().sub(to)); this.cam.updateMatrixWorld(); this.post.uniforms.uOff.value.set(1 + a - ra, 1 + b - rb);
    // Open up whichever building we are in
    const q = focus || p; let room = indoors(g.w, q); if (g.staged && room?.h.id === 'tower') room = null; u.uP.value.set(q.x, g.staged ? 99 : q.y, q.z); if (room) { const h = room.h; u.uRect.value.set(h.x0, h.z0, h.x1, h.z1); u.uCut.value.set(Math.max(room.floor + 1.95, q.y + 1.5), Math.max(room.floor + .5, q.y + .1), 1); } else u.uCut.value.z = 0; u.uSide.value.set(Math.sign(sy) || 1, Math.sign(cy) || 1);
    const hidden = o => room && o.y + .3 > u.uCut.value.x && o.x > room.h.x0 && o.x < room.h.x1 && o.z > room.h.z0 && o.z < room.h.z1;
    this.pip.root.visible = p.state !== 'hide'; this.pip.root.position.set(p.x, p.y, p.z); this.pip.root.rotation.y = p.a; const run = p.speed / 2.4; poseWalk(this.pip, { moving: run, phase: p.phase, crouch: p.creep && p.state === 'ground' ? 1 : 0, climb: p.state === 'climb', air: p.state === 'air' }, t, dt); if (p.state === 'pick') { this.pip.J.a1.rotation.x = this.pip.J.a2.rotation.x = -1.3 + Math.sin(t * 20) * .1; }
    let li = 0; for (const n of g.npcs) { const m = this.people.get(n.id), sit = !(g.staged && n.id === 'bram') && (n.kind === 'fisher' || n.kind === 'nan' || n.id === 'bram'); m.root.position.set(n.x, n.y + (sit && n.kind !== 'fisher' ? .15 : 0), n.z); m.root.rotation.y = n.a; m.root.visible = !hidden(n); if (n.id === 'oswin' && g.staged && !m.up) { m.up = 1; m.root.rotation.set(0, n.a, 0); m.J.l1.visible = m.J.l2.visible = true; } if (n.id === 'oswin' && !g.staged) { m.root.rotation.set(-PI / 2, 0, 0); m.root.rotation.z = PI / 2; m.root.position.set(9, 5.08, 19.5); m.J.l1.visible = m.J.l2.visible = false; }
      poseWalk(m, { moving: n.moving / 1.8, phase: n.phase, sit, look: n.state === 'curious' || n.state === 'search' ? Math.sin(t * 2.5) * .5 : 0, nod: n.kind === 'sleeper' && n.state !== 'awake' && !g.staged ? .35 + Math.sin(t * 1.4) * .06 : 0 }, t, dt); if (n.state === 'chase') m.J.a1.rotation.x = -2.4; if (n.kind === 'guard' && li < 6) u.uLan.value[li++].set(n.x + Math.sin(n.a + .5) * .4, n.y + .55, n.z + Math.cos(n.a + .5) * .4, 1); }
    const o = g.goose, gm = this.goose; gm.root.position.set(o.x, o.y + Math.abs(Math.sin(o.phase)) * .04, o.z); gm.root.rotation.y = o.a; gm.up = Math.max(0, (gm.up || 0) - dt); gm.body.rotation.z = Math.sin(o.phase) * .1; gm.neck.rotation.x = o.eat ? 2 + Math.sin(t * 12) * .25 : gm.up > 0 ? .7 : 0; this.cats.forEach((m, i) => { m.tail.rotation.z = Math.sin(t * 1.6 + i) * .5; m.root.visible = !hidden(m.root.position); });
    for (const m of this.birds) { const d = m.userData, q2 = g.pigeons[d.i], fly = q2.gone > 0 ? 40 - q2.gone : 0; m.visible = fly < 3 && q2.gone < 38 ? fly > 0 || q2.gone <= 0 : fly < 3; m.position.set(q2.x + d.dx + Math.sin(d.a) * fly * 4, support(g.w, q2.x + d.dx, q2.z + d.dz, q2.y + 1) + fly * (3 + d.j * .4) + (fly ? 0 : Math.max(0, Math.sin(t * 3 + d.a) - .9) * .5), q2.z + d.dz + Math.cos(d.a) * fly * 4); m.rotation.y = d.a; if (hidden(m.position)) m.visible = false; }
    this.hideM.forEach((m, i) => { m.userData.jig = Math.max(0, m.userData.jig - dt * 2); const me = p.state === 'hide' && p.hide === g.w.hides[i]; m.rotation.z = Math.sin(t * 40) * m.userData.jig * .06; m.scale.y = 1 + (me ? Math.sin(t * 4) * .03 : 0); });
    this.doors.forEach((m, i) => { const d = g.w.doors[i], s = m.userData; s.o += ((d.open ? 1 : 0) - s.o) * Math.min(1, dt * 12); m.rotation.y = s.r + s.o * 1.75; }); this.lamps.forEach(([on, off], i) => { on.visible = g.w.lamps[i].on; off.visible = !on.visible; });
    this.shots.forEach((m, i) => { const s = g.throws[i]; m.visible = !!s; if (s) { m.position.set(lerp(s.fx, s.x, s.t), lerp(s.fy, s.y, s.t) + Math.sin(s.t * PI) * 1.2 * (s.lamp != null ? .3 : 1), lerp(s.fz, s.z, s.t)); m.rotation.x = t * 14; } });
    for (const m of this.rings) if (m.visible) { const d = m.userData; d.t += dt * 1.7; const e = 1 - (1 - Math.min(1, d.t)) ** 2; m.scale.setScalar(Math.max(.01, d.r * e)); m.material.opacity = Math.max(0, .55 * (1 - d.t)); if (d.t > 1) m.visible = false; }
    for (const m of this.bits) if (m.visible) { const d = m.userData; d.t -= dt; d.v.y -= dt * 7; m.position.addScaledVector(d.v, dt); m.rotation.x += dt * 8; if (d.t <= 0) m.visible = false; }
    for (const m of this.marks) { const { o: s, show } = m.userData; m.visible = !g.over && show() && !hidden({ x: s.x, y: s.y, z: s.z }); m.position.set(s.x, s.y + 1.75 + Math.sin(t * 2.4 + s.x) * .08, s.z); m.rotation.y = t * 1.8; }
    for (const { n, m, N, K } of this.cones) { m.visible = !focus && !g.over && !g.fade && Math.hypot(n.x - p.x, n.z - p.z) < 15 && !hidden(n) && !(n.kind === 'resident' && Math.abs(n.y - p.y) > 1.5); if (!m.visible) continue; m.material.uniforms.uC.value.set(n.state === 'chase' || n.state === 'yelp' ? 0xff5340 : n.state !== 'patrol' || n.sus > .3 ? 0xff9f3c : 0xffe27a); m.material.uniforms.uN.value.set(n.x, n.y, n.z); const P = m.geometry.attributes.position; for (let i = 0; i <= N; i++) { const a2 = n.a - HALF + i / N * HALF * 2, dx = Math.sin(a2), dz = Math.cos(a2); let d = march(g.w, n.x, n.y + 1.05, n.z, n.x + dx * RANGE, n.y + .55, n.z + dz * RANGE, 0, .2); d = Math.min(RANGE, d); for (let j = 0; j <= K; j++) { const e = d * j / K, x = n.x + dx * e, z = n.z + dz * e, y = support(g.w, x, z, n.y + .5, 0); P.setXYZ(i * (K + 1) + j, x, Math.max(y, n.y - 2.2) + .05, z); } } P.needsUpdate = true; }
    const seen = this.post.uniforms.uSeen; seen.value += (Math.min(1, p.seen) - seen.value) * Math.min(1, dt * 6); this.post.uniforms.uFade.value = g.fade > 0 ? clamp(1.2 - Math.abs(g.fade - .8) * 1.5, 0, 1) : this.black || 0;
    this.r.info.reset(); this.r.setRenderTarget(this.rt); this.r.render(this.scene, this.cam); this.r.setRenderTarget(null); this.r.render(this.qs, this.cam);
  }
}
