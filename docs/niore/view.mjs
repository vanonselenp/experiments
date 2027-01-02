import * as T from './three-0.180.0/three.module.min.js'
import {W, N, KINDS, REACH, id, mid, clamp, daylight, why, isTree, sheltered, GOODS, HOLD, DUNE, ROVER, cargo, ready} from './sim.mjs'
import {KIND, MODELS} from './models.mjs'

const {sin, cos, PI, abs, max, min, floor, round, hypot} = Math
export const YAW = .42
// What each structure reaches, drawn while placing or inspecting it
const RADIUS = {irrigator:4,habitat:5,depot:9,relay:12,study:12,moon:8,drill:3}
// How far each building's paving reaches past its walls
const PADS = {core:.6,kiln:.85,smelter:.85,depot:.85,yard:.85,habitat:.8,study:.85,drill:.85,turbine:.25,solar:.3,battery:.32,condenser:.32,sifter:.35,relay:.2}
const WATERY = ['moon','drill','plant','irrigator','condenser','water'], WINDY = ['wall','fence','straw','shelter']
const V = T.Vector3
const rand = n => {const v=sin(n*127.1+311.7)*43758.5453;return v-floor(v)}

const GLSL = `
uniform highp sampler2D uMap; uniform vec2 uAt;
// Cubic B-spline: smooth height, slope, greenery and cover from 16 taps
void ground(vec2 p, out vec4 v, out vec2 slope){
  vec2 b=floor(p),f=p-b,g=1.-f;
  vec4 wx=vec4(g.x*g.x*g.x,3.*f.x*f.x*f.x-6.*f.x*f.x+4.,3.*g.x*g.x*g.x-6.*g.x*g.x+4.,f.x*f.x*f.x)/6.;
  vec4 wy=vec4(g.y*g.y*g.y,3.*f.y*f.y*f.y-6.*f.y*f.y+4.,3.*g.y*g.y*g.y-6.*g.y*g.y+4.,f.y*f.y*f.y)/6.;
  vec4 dx=vec4(-g.x*g.x,3.*f.x*f.x-4.*f.x,-3.*g.x*g.x+4.*g.x,f.x*f.x)/2.;
  vec4 dy=vec4(-g.y*g.y,3.*f.y*f.y-4.*f.y,-3.*g.y*g.y+4.*g.y,f.y*f.y)/2.;
  v=vec4(0.);slope=vec2(0.);
  for(int j=0;j<4;j++)for(int i=0;i<4;i++){
    ivec2 q=ivec2(b)+ivec2(i-1,j-1);q=(q%${W}+${W})%${W};
    vec4 t=texelFetch(uMap,q,0);
    v+=t*wx[i]*wy[j];slope+=t.r*vec2(dx[i]*wy[j],wx[i]*dy[j]);
  }
}
`

export function createView(canvas){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
  renderer.toneMapping=T.ACESFilmicToneMapping
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(30,1,1,220)
  scene.background=new T.Color();scene.fog=new T.Fog(0,30,90)
  const sun=new T.DirectionalLight(),sky=new T.HemisphereLight()
  sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.0006;sun.shadow.normalBias=.03
  scene.add(sun,sun.target,sky)

  // ── Terrain ──
  const data=new Float32Array(N*4),map=new T.DataTexture(data,W,W,T.RGBAFormat,T.FloatType)
  const uniforms={uMap:{value:map},uAt:{value:new T.Vector2()},uTime:{value:0},uWind:{value:new T.Vector2(1,0)},uPush:{value:new T.Vector2()},uGale:{value:0},uFlow:{value:new T.Vector2()},uWet:{value:0},uDamp:{value:0},uShade:{value:0},uPave:{value:null},uDrift:{value:null}}
  // Paving is painted as smooth strokes, then read by the ground itself. Sand hides it where it lies.
  const PX=innerWidth<700?1024:2048,sheet=document.createElement('canvas'),ink=sheet.getContext('2d');sheet.width=sheet.height=PX
  const paveTex=new T.CanvasTexture(sheet);paveTex.flipY=false;paveTex.wrapS=paveTex.wrapT=T.RepeatWrapping;paveTex.anisotropy=4
  const driftData=new Uint8Array(N*4),driftTex=new T.DataTexture(driftData,W,W,T.RGBAFormat);driftTex.magFilter=driftTex.minFilter=T.LinearFilter;driftTex.wrapS=driftTex.wrapT=T.RepeatWrapping
  uniforms.uPave.value=paveTex;uniforms.uDrift.value=driftTex
  function paint(g){
    const k=PX/W,at=v=>(v+.5)*k,stroke=(pts,w)=>{
      ink.lineWidth=w*k;ink.beginPath();ink.moveTo(at(pts[0][0]),at(pts[0][1]))
      for(let i=1;i<pts.length-1;i++)ink.quadraticCurveTo(at(pts[i][0]),at(pts[i][1]),at((pts[i][0]+pts[i+1][0])/2),at((pts[i][1]+pts[i+1][1])/2))
      ink.lineTo(at(pts.at(-1)[0]),at(pts.at(-1)[1]));ink.stroke()
    }
    ink.fillStyle='#000';ink.fillRect(0,0,PX,PX);ink.lineCap=ink.lineJoin='round'
    // Widest first: a soft gravel verge, then the stone
    for(const [grow,tone] of [[.42,'#505050'],[.2,'#8c8c8c'],[0,'#fff']]){
      ink.strokeStyle=ink.fillStyle=tone
      for(let i=0;i<N;i++)if(g.slab[i]){
        const x=i%W,y=floor(i/W);stroke([[x,y],[x+.01,y]],1.06+grow*2)
        for(const [a,b] of [[1,0],[0,1],[1,1],[-1,1]])if(g.slab[id(x+a,y+b)])stroke([[x,y],[x+a,y+b]],1.06+grow*2)
      }
      for(const w of g.roads)stroke(w.pts,1.3+grow*2)
      for(const b of g.buildings){
        if(!PADS[b.k])continue
        const [x,y]=mid(b),r=KINDS[b.k].size/2+PADS[b.k]+grow
        // A hand-laid edge: round, with a little wander
        ink.beginPath();for(let n=0;n<=24;n++){const a=n/24*2*PI,q=r*(1+.055*sin(a*3+b.id)+.035*sin(a*5+b.id*2));ink.lineTo(at(x+cos(a)*q),at(y+sin(a)*q))}ink.fill()
      }
    }
    paveTex.needsUpdate=true
  }
  const SPAN=92,RES=innerWidth<700?2.5:3
  const plane=new T.PlaneGeometry(SPAN,SPAN,SPAN*RES,SPAN*RES).rotateX(-PI/2)
  const terrainMat=new T.MeshLambertMaterial()
  terrainMat.onBeforeCompile=s=>{
    Object.assign(s.uniforms,uniforms)
    s.vertexShader=GLSL+'varying vec2 vP;varying vec4 vG;varying float vSlope;\n'+s.vertexShader
      .replace('#include <beginnormal_vertex>','vec4 gv;vec2 gs;ground(position.xz+uAt,gv,gs);vec3 objectNormal=normalize(vec3(-gs.x,1.,-gs.y));')
      .replace('#include <begin_vertex>','vec3 transformed=vec3(position.x,gv.r,position.z);vP=position.xz+uAt;vG=gv;vSlope=length(gs);')
    s.fragmentShader=`varying vec2 vP;varying vec4 vG;varying float vSlope;uniform sampler2D uPave,uDrift;uniform float uTime,uWet,uGale,uDamp,uShade;uniform vec2 uPush,uWind,uFlow;
      float hash(vec2 p){p=fract(p*vec2(.1031,.103));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
      float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
      // Irregular fitted stones: distance to the joints, and a shade for each stone
      vec3 stones(vec2 p){vec2 i=floor(p),f=fract(p);float a=9.,b=9.,k=0.;
        for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 o=vec2(x,y),h=vec2(hash(i+o),hash(i+o+37.)),r=o+.15+.7*h-f;float d=dot(r,r);if(d<a){b=a;a=d;k=h.x;}else if(d<b)b=d;}
        return vec3(sqrt(b)-sqrt(a),k,a);}
      float ripple(vec2 p){float w=noise(p*.55)*5.+noise(p*1.7)*1.3;return sin(dot(p,vec2(8.6,4.1))+w);}
      `+s.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
        float fine=noise(vP*3.1)*.6+noise(vP*9.)*.4, broad=noise(vP*.13);
        vec3 sand=mix(vec3(.60,.29,.115),vec3(.80,.46,.20),clamp(vG.r*.28+broad*.55,0.,1.));
        sand=mix(sand,vec3(.50,.20,.08),smoothstep(.3,.8,vSlope)*.6);
        sand*=.95+.09*fine;
        // Bedrock shows wherever the sand has thinned to nothing
        float strata=sin(vG.r*17.+noise(vP*1.3)*3.);
        vec3 rock=mix(vec3(.36,.215,.14),vec3(.47,.30,.20),fine)*(.93+.08*strata);
        float bare=1.-smoothstep(.02,.22,vG.b+(fine-.5)*.12);
        vec3 c=mix(sand,rock,bare);
        float g=vG.g+(fine-.5)*.35*step(.01,vG.g);
        vec3 grass=mix(vec3(.33,.32,.13),vec3(.21,.30,.10),fine);
        c=mix(c,vec3(.45,.29,.15),smoothstep(.03,.22,g)*.75);
        c=mix(c,grass,smoothstep(.22,.62,g));
        vec2 puv=(vP+.5)/96.;
        float laid=texture2D(uPave,puv).r,cover=texture2D(uDrift,puv).r;
        // Drifted sand closes over the stone raggedly, from the joints and edges inward
        float stoneK=smoothstep(.62,.8,laid+(fine-.5)*.10)*(1.-smoothstep(.10,.42,cover+(fine-.5)*.3))*(1.-smoothstep(.3,.6,vG.g));
        float verge=smoothstep(.08,.5,laid)*(1.-smoothstep(.2,.7,cover))*(1.-smoothstep(.2,.5,vG.g));
        c=mix(c,mix(vec3(.50,.33,.19),vec3(.66,.47,.29),hash(floor(vP*13.))),verge*.6);
        if(stoneK>.01){
          vec3 st=stones(vP*2.1);float joint=smoothstep(.03,.13,st.x);
          vec3 flag=mix(vec3(.58,.47,.33),vec3(.74,.63,.46),st.y)*(.93+.1*fine);
          c=mix(c,mix(vec3(.44,.29,.17),flag,joint),stoneK);
        }
        c*=1.-uWet*.22;
        // Wet ground is darker and cooler all the time, so water can be seen spreading
        float soaked=smoothstep(.30,.62,vG.a+(broad-.5)*.05)*(1.-uShade)*(1.-uDamp);
        c=mix(c,c*vec3(.56,.60,.62),soaked*.85);
        // Sheets of loose grains stream along the wind, close to the ground
        vec2 q=vec2(dot(vP,uWind)*.16-uFlow.x,dot(vP,vec2(-uWind.y,uWind.x))*2.1);
        q.y+=noise(q*vec2(1.,.3))*1.1;
        float sheet=smoothstep(.52,.86,noise(q)*.65+noise(q*vec2(2.1,2.7)+7.)*.35)*(.12+.75*uGale)*(1.-uWet)*(1.-stoneK*.5)*(1.-smoothstep(.1,.5,vG.g));
        diffuseColor.rgb=mix(c,vec3(.93,.68,.40),sheet);
        // Groundwater, shown while choosing where to trap, plant or pump
        vec3 dampInk=mix(mix(vec3(.60,.20,.07),vec3(.72,.55,.25),smoothstep(.02,.22,vG.a)),mix(vec3(.10,.42,.50),vec3(.01,.16,.50),smoothstep(.45,.85,vG.a)),smoothstep(.22,.42,vG.a));
        // A contour every tenth, creeping outward as water spreads
        float level=vG.a*10.,edge=fwidth(level)+.0001,line=1.-smoothstep(edge*.6,edge*1.7,min(fract(level),1.-fract(level)));
        dampInk=mix(dampInk,vec3(.75,.93,.95),line*.6*step(.06,vG.a));
        diffuseColor.rgb=mix(diffuseColor.rgb,dampInk,uDamp*.72);
        vec3 shadeInk=mix(vec3(.66,.22,.08),vec3(.10,.50,.38),smoothstep(.25,.75,vG.a));
        diffuseColor.rgb=mix(diffuseColor.rgb,shadeInk,uShade*.5);`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        {float loose=smoothstep(.05,.4,vG.b)*(1.-smoothstep(.1,.5,vG.g))*(1.-smoothstep(.6,1.1,vSlope))*(1.-stoneK);
        vec2 q=vP-uPush,e=vec2(.05,0.);float r=ripple(q);
        vec2 d=vec2(ripple(q+e.xy)-r,ripple(q+e.yx)-r)/.05;
        float far=1.-smoothstep(26.,58.,vFogDepth);
        normal=normalize(normal+(viewMatrix*vec4(-d.x,0.,-d.y,0.)).xyz*.019*loose*far);}`)
  }
  const terrain=new T.Mesh(plane,terrainMat);terrain.frustumCulled=false
  terrain.castShadow=terrain.receiveShadow=true
  terrain.customDepthMaterial=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking})
  terrain.customDepthMaterial.onBeforeCompile=s=>{
    Object.assign(s.uniforms,uniforms)
    s.vertexShader=GLSL+s.vertexShader.replace('#include <begin_vertex>','vec4 gv;vec2 gs;ground(position.xz+uAt,gv,gs);vec3 transformed=vec3(position.x,gv.r-.03,position.z);')
  }
  scene.add(terrain)
  // The same spline on the CPU, for standing things on the surface
  function ground(x,y){
    const bx=floor(x),by=floor(y),f=x-bx,h=y-by,w=t=>[(1-t)**3/6,(3*t**3-6*t*t+4)/6,(3*(1-t)**3-6*(1-t)**2+4)/6,t**3/6]
    const a=w(f),b=w(h);let v=0
    for(let j=0;j<4;j++)for(let i=0;i<4;i++)v+=data[id(bx+i-1,by+j-1)*4]*a[i]*b[j]
    return v
  }

  // ── Instancing ──
  const solid=new T.MeshLambertMaterial({vertexColors:true})
  const leafy=new T.MeshLambertMaterial({vertexColors:true})
  leafy.onBeforeCompile=s=>{
    Object.assign(s.uniforms,uniforms)
    s.vertexShader='uniform float uTime,uGale;uniform vec2 uWind;\n'+s.vertexShader.replace('#include <project_vertex>',`
      vec4 wp=instanceMatrix*vec4(transformed,1.);
      float sway=(.04+.16*uGale)*position.y*(1.+.7*sin(uTime*(1.8+3.*uGale)+wp.x*.8+wp.z*.6));
      wp.xz+=uWind*sway;vec4 mvPosition=modelViewMatrix*wp;gl_Position=projectionMatrix*mvPosition;`)
  }
  const ghostMat=new T.MeshBasicMaterial({color:0x9ff1ff,transparent:true,opacity:.42,depthWrite:false})
  const hint=new T.MeshBasicMaterial({transparent:true,opacity:.55,depthWrite:false})
  const o=new T.Object3D(),tint=new T.Color()
  function pool(geo,mat,cap,shadow=true){
    const p={n:0,mesh:null}
    const make=c=>{
      const m=new T.InstancedMesh(geo,mat,c);m.frustumCulled=false;m.castShadow=shadow;m.receiveShadow=shadow;m.count=0
      if(p.mesh){scene.remove(p.mesh);m.instanceMatrix.array.set(p.mesh.instanceMatrix.array);if(p.mesh.instanceColor){m.setColorAt(0,tint);m.instanceColor.array.set(p.mesh.instanceColor.array)}p.mesh.dispose()}
      p.mesh=m;scene.add(m)
    }
    make(cap)
    p.begin=()=>{p.n=0}
    p.put=(x,y,z,s=1,ry=0,rx=0,rz=0,color)=>{
      if(p.n>=p.mesh.instanceMatrix.count)make(p.n*2)
      o.position.set(x,y,z);o.scale.setScalar(s);o.rotation.set(rx,ry,rz,'YXZ');o.updateMatrix()
      p.mesh.setMatrixAt(p.n,o.matrix)
      if(color!==undefined)p.mesh.setColorAt(p.n,tint.setHex(color))
      p.n++
    }
    p.end=()=>{p.mesh.count=p.n;p.mesh.instanceMatrix.needsUpdate=true;if(p.mesh.instanceColor)p.mesh.instanceColor.needsUpdate=true}
    return p
  }
  const kinds={},ghosts={}
  for(const k in KIND){kinds[k]=pool(KIND[k],solid,k==='wall'?256:16);ghosts[k]=pool(KIND[k],ghostMat,8,false)}
  const rotors=pool(MODELS.rotor,solid,16),drones=pool(MODELS.drone,solid,16),loads=pool(MODELS.load,solid,16)
  const wrecks=pool(MODELS.wreck,solid,32),rocks=pool(MODELS.rock,solid,512),cisterns=pool(MODELS.cistern,solid,3),pools=pool(MODELS.pool,solid,3)
  const straws=pool(KIND.straw,solid,256),ponds=pool(MODELS.pool,solid,16)
  const piles=Object.fromEntries(GOODS.map(q=>[q,pool(MODELS[q],solid,q==='sand'?48:128)])),borne=Object.fromEntries(GOODS.map(q=>[q,pool(MODELS[q],solid,24)]))
  const porters=pool(MODELS.porter,solid,8)
  const people=pool(MODELS.person,solid,32),birds=pool(MODELS.bird,solid,40,false),rays=pool(MODELS.ray,solid,8)
  const tufts=pool(MODELS.tuft,leafy,2048),bushes=pool(MODELS.bush,leafy,1024),trees=pool(MODELS.tree,leafy,512)
  const tracks=pool(new T.PlaneGeometry(.2,.17).rotateX(-PI/2),new T.MeshBasicMaterial({color:0x5b2c12,transparent:true,opacity:.24,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}),420,false)
  const bed=Object.fromEntries(GOODS.map(q=>[q,new T.Mesh(MODELS[q],solid)]))
  const every=pools_=>pools_.forEach(p=>p.end())

  const rover=new T.Group(),hull=new T.Mesh(MODELS.hull,solid),arm=new T.Mesh(MODELS.arm,solid),wheels=[]
  arm.position.set(-.05,.78,0);rover.add(hull,arm)
  for(const x of [-.42,0,.42])for(const z of [-.36,.36]){const w=new T.Mesh(MODELS.wheel,solid);w.position.set(x,.18,z);rover.add(w);wheels.push(w)}
  for(const q of GOODS){bed[q].position.set(-.3,.66,0);bed[q].visible=false;rover.add(bed[q])}
  rover.traverse(m=>{m.castShadow=m.receiveShadow=true})
  scene.add(rover)
  const beam=new T.Mesh(new T.CylinderGeometry(.025,.07,1,6,1,true).translate(0,.5,0),new T.MeshBasicMaterial({color:0xffc36b,transparent:true,opacity:.75,depthWrite:false,blending:T.AdditiveBlending}))
  scene.add(beam)
  const ring=new T.LineLoop(new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(new Float32Array(96*3),3)),new T.LineBasicMaterial({color:0xfff0cf,transparent:true,opacity:.6}))
  ring.frustumCulled=false;scene.add(ring)
  const area=ring.clone();area.geometry=ring.geometry.clone();area.material=new T.LineBasicMaterial({color:0x9ff1ff,transparent:true,opacity:.8});scene.add(area)
  const cables=new T.LineSegments(new T.BufferGeometry(),new T.LineBasicMaterial({color:0x2a2420}));cables.frustumCulled=false;scene.add(cables)

  // ── Airborne sand ──
  const COUNT=innerWidth<700?900:1700,seedling=new Float32Array(COUNT*6),end=new Float32Array(COUNT*2)
  for(let i=0;i<COUNT;i++){const a=rand(i),b=rand(i+.3),c=rand(i+.7);for(let k=0;k<2;k++){seedling.set([a,b,c],(i*2+k)*3);end[i*2+k]=k}}
  const air=new T.BufferGeometry();air.setAttribute('position',new T.BufferAttribute(seedling,3));air.setAttribute('end',new T.BufferAttribute(end,1))
  const streakMat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{...uniforms,uFocus:{value:new T.Vector2()},uFly:{value:new T.Vector2()},uInk:{value:new T.Color()},uRain:{value:0},uFall:{value:0}},
    vertexShader:GLSL+`attribute float end;uniform vec2 uFocus,uFly,uWind;uniform float uGale,uRain,uFall;varying float vA;
      void main(){float box=46.;vec2 p=position.xy*box+uFly*(.7+.6*position.z);
        p=mod(p-uFocus+box*.5,box)-box*.5;vec2 side=vec2(-uWind.y,uWind.x);
        float wob=sin(dot(p,uWind)*.5+position.z*20.)*.35;
        p+=side*wob-uWind*end*(.2+1.1*uGale)*(1.-uRain*.9);
        vec4 g;vec2 s;ground(p+uFocus,g,s);
        float h=g.r+.06+position.z*position.z*(.3+1.5*uGale);
        if(uRain>.5)h=g.r+mod(position.z*9.-uFall,9.)+end*.55;
        vA=(1.-end*.9)*smoothstep(23.,15.,length(p))*step(position.y*.97,uRain>.5?.8:.1+uGale*1.5);
        gl_Position=projectionMatrix*viewMatrix*vec4(p.x+uFocus.x,h,p.y+uFocus.y,1.);}`,
    fragmentShader:'uniform vec3 uInk;uniform float uGale;varying float vA;void main(){gl_FragColor=vec4(uInk,vA*(.2+.24*uGale));\n#include <colorspace_fragment>\n}'})
  const streaks=new T.LineSegments(air,streakMat);streaks.frustumCulled=false;scene.add(streaks)

  // ── Camera ──
  const focus=new V(48,1,51),look=new V();let zoom=1,shake=0
  const off=()=>{const p=innerHeight>innerWidth,d=(p?53:37)*zoom,tilt=.86;return new V(sin(YAW)*cos(tilt)*d,sin(tilt)*d,cos(YAW)*cos(tilt)*d)}
  function resize(){
    renderer.setPixelRatio(min(devicePixelRatio||1,innerWidth<700?2:1.75))
    renderer.setSize(innerWidth,innerHeight,false)
    cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()
  }
  resize()
  const ray=new T.Raycaster(),flat=new T.Plane(new V(0,1,0),0),hit=new V()
  function pick(px,py){
    ray.setFromCamera({x:px*2/innerWidth-1,y:1-py*2/innerHeight},cam)
    let h=1
    for(let k=0;k<5;k++){flat.constant=-h;if(!ray.ray.intersectPlane(flat,hit))return null;h=(h+ground(hit.x,hit.z))/2}
    return [hit.x,hit.z]
  }
  function screen(x,y,h=0){const v=new V(x,ground(x,y)+h,y).project(cam);return [(v.x+1)*innerWidth/2,(1-v.y)*innerHeight/2,v.z]}

  const herd=[...Array(8)].map((_,i)=>({x:rand(i+.15)*80,y:rand(i+.85)*80}))
  // Planned and half-drawn roads: ribbons laid over the ground
  const ribbonMat=c=>new T.MeshBasicMaterial({color:c,transparent:true,opacity:.5,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-4})
  const planned=new T.Mesh(new T.BufferGeometry(),ribbonMat(0x9ff1ff)),sketch=new T.Mesh(new T.BufferGeometry(),ribbonMat(0xa9ffdc))
  for(const m of [planned,sketch]){m.frustumCulled=false;m.visible=false;scene.add(m)}
  let plannedKey=''
  function ribbon(mesh,lines){
    const v=[],ix=[]
    for(const pts of lines){
      const n0=v.length/3
      pts.forEach(([x,y],i)=>{
        const [ax,ay]=pts[max(0,i-1)],[bx,by]=pts[min(pts.length-1,i+1)],q=hypot(bx-ax,by-ay)||1,nx=-(by-ay)/q*.65,ny=(bx-ax)/q*.65
        for(const s of [-1,0,1])v.push(x+nx*s,ground(x+nx*s,y+ny*s)+.09,y+ny*s)
        if(i)for(const k of [0,1]){const a=n0+(i-1)*3+k,b=n0+i*3+k;ix.push(a,b,a+1,b,b+1,a+1)}
      })
    }
    mesh.geometry.dispose();mesh.geometry=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(v,3));mesh.geometry.setIndex(ix)
  }
  // What was touched, judged by what is drawn rather than the ground behind it
  function touch(g,px,py){
    let best=null,score=1
    const test=(o,x,y,size,tall)=>{
      const [ax,ay]=screen(x,y,.1),[bx]=screen(x+cos(YAW)*.5,y-sin(YAW)*.5,.1),tile=abs(bx-ax)*2,reach=max(20,tile*size*.62)
      const [,ty]=screen(x,y,tall),yy=clamp(py,min(ay,ty),max(ay,ty)),d=hypot(px-ax,py-yy)/reach
      if(d<score){score=d;best=o}
    }
    for(const b of g.buildings){const [x,y]=mid(b);test(b,x,y,KINDS[b.k].size,(mast[b.k]||1)*.8)}
    for(const p of g.plans)if(p.k!=='road'){const [x,y]=mid(p);test(p,x,y,KINDS[p.k].size,(mast[p.k]||1)*.8)}
    for(const w of g.wrecks)test(w,w.x,w.y,1.3,.6)
    return best
  }
  let shadeMap=null,shadeAge=0,mix=0,heaps=0
  let first=true,rev=-1,flora=0,spin=0,roll=0,last=null,trail=[],push=0,flash=0
  const mast={core:3.2,turbine:2.3,relay:2,condenser:1.5,drill:2.2,habitat:1.2,kiln:1.8,depot:1.7,battery:.9,irrigator:.5,solar:.4,cistern:1.2,study:1.4,sifter:1.3,smelter:2.2,yard:1.6}
  const floorAt=(g,b)=>g.floor[id(b.x,b.y)]
  function lay(g){
    for(const k in kinds)kinds[k].begin()
    paint(g)
    for(const b of g.buildings){const [x,y]=mid(b);kinds[b.k].put(x,floorAt(g,b),y)}
    for(const k in kinds)kinds[k].end()
    const p=[]
    for(let [ax,ay,ak,bx,by,bk] of g.links){
      if(ak==='core'){ax+=.72;ay-=.55}
      const ha=g.floor[id(round(ax),round(ay))]+mast[ak],hb=g.floor[id(round(bx),round(by))]+mast[bk],q=hypot(ax-bx,ay-by),P=t=>[ax+(bx-ax)*t,ha+(hb-ha)*t-sin(t*PI)*q*.06,ay+(by-ay)*t]
      for(let i=0;i<8;i++)p.push(...P(i/8),...P((i+1)/8))
    }
    cables.geometry.dispose();cables.geometry=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(p,3))
  }
  function plants(g){
    straws.begin()
    for(let i=0;i<N;i++)if(g.straw[i]>0)straws.put(i%W,g.floor[i]+g.sand[i]-.06*(1-g.straw[i]),floor(i/W),.8+.2*g.straw[i])
    straws.end()
    for(const p of [tufts,bushes,trees])p.begin()
    for(let i=0;i<N;i++){
      const v=g.green[i];if(v<.06)continue
      const x=i%W,y=floor(i/W),r=rand(i),h=g.floor[i],s=min(1,v*1.4)
      for(let k=0;k<(v>.5?3:2);k++){const a=rand(i+k*.37)-.5,b=rand(i+k*.71)-.5;tufts.put(x+a*.9,h,y+b*.9,(.5+rand(i+k)*.6)*s,r*6+k)}
      if(isTree(g,i))trees.put(x+(r-.06),h,y,(.85+rand(i+.5)*.6)*(v-.3)*1.4,r*50)
      else if(v>.45&&r<.55)bushes.put(x+(rand(i+.2)-.5)*.4,h,y+(rand(i+.6)-.5)*.4,(.6+rand(i+.4)*.7)*v,r*40)
    }
    every([tufts,bushes,trees])
  }
  // Every store has a place for each good, on the building itself: x, height, z, columns, rows, scale, most pieces
  const arc=(deg,...rest)=>[1.5*cos(deg*PI/180),.2,1.5*sin(deg*PI/180),...rest]
  const SLOT={
    core:{brick:arc(14,2,2,1.15,24),metal:arc(66,2,2,1.05,20),straw:arc(114,2,1,1.25,10),scrap:arc(166,2,2,1.15,12),sand:arc(212,.62)},
    yard:{brick:[-.46,.2,.46,3,3,1.2,45],metal:[.48,.2,.46,3,3,1.15,36],sand:[-.62,.2,-.45,.66],scrap:[.02,.2,-.45,2,3,1.2,18],straw:[.63,.2,-.45,2,3,1.25,18]},
    depot:{sand:[-.46,.22,-.5,.98],scrap:[.46,.22,-.5,3,3,1.25,27]},
    kiln:{brick:[.63,.36,.42,2,4,1.05,24],sand:[-.64,.22,.68,.52]},
    smelter:{metal:[.6,.43,.3,2,4,.95,16],scrap:[-.64,.22,.7,2,2,1,12]},
    sifter:{scrap:[.36,.1,.34,2,2,.95,12]},
    habitat:{straw:[.72,.14,.78,2,1,1.15,8]},
    fence:{sand:[0,-.05,.05,.95]},
  }
  function stacks(g){
    for(const q of GOODS)piles[q].begin()
    for(const b of g.buildings){
      const slots=b.store&&SLOT[b.k];if(!slots)continue
      const [x,y]=mid(b),h=floorAt(g,b)
      for(const q in slots){
        const n=b.store[q]||0,most=HOLD[b.k][q];if(n<.5)continue
        const [sx,sh,sz,...o]=slots[q]
        if(q==='sand'){piles.sand.put(x+sx,h+sh-.02,y+sz,o[0]*(.35+.65*Math.sqrt(min(1,n/most))),b.id);continue}
        // Pieces fill the floor first, then climb, each layer laid a little askew
        const [cols,rows,size,top]=o,count=Math.max(1,Math.ceil(min(1,n/most)*top)),dx=q==='straw'?.21:.25,dz=q==='straw'?.27:q==='scrap'?.22:.155
        for(let k=0;k<count;k++){
          const c=k%(cols*rows),layer=floor(k/(cols*rows))
          piles[q].put(x+sx+(c%cols-(cols-1)/2)*dx*size,h+sh+layer*(q==='straw'?.17:q==='scrap'?.12:.102)*size,y+sz+(floor(c/cols)-(rows-1)/2)*dz*size,size,(layer%2?.07:-.04)+(q==='scrap'?k*1.7:0))
        }
      }
    }
    for(const q of GOODS)piles[q].end()
  }
  function mesas(g){
    rocks.begin()
    for(let i=0;i<N;i++)if(g.rock[i]>1.5){
      const x=i%W,y=floor(i/W)
      rocks.put(x+(rand(i)-.5)*.3,g.rock[i]-.1+(rand(i+.4)-.5)*.5,y+(rand(i+.7)-.5)*.3,1+rand(i+.2)*.3,rand(i*3)*6)
      if(rand(i+.9)<.4)rocks.put(x+(rand(i+.1)-.5)*2.4,g.rock[i]*.45,y+(rand(i+.6)-.5)*2.4,.5+rand(i+.3)*.4,rand(i)*6,.2)
    }
    rocks.end()
  }
  const dawn=new T.Color(0xffa566),noon=new T.Color(0xfff0d6),moon=new T.Color(0x8fb0e8),haze=new T.Color(0xdca06a),night=new T.Color(0x35405a),storm=new T.Color(0xb5672f)
  const circle=(line,x,y,r)=>{
    const p=line.geometry.attributes.position
    for(let i=0;i<96;i++){const a=i/96*2*PI,u=x+cos(a)*r,v=y+sin(a)*r;p.setXYZ(i,u,ground(u,v)+.12,v)}
    p.needsUpdate=true
  }
  function draw(g,real,dt,ui){
    // dt is world time and is zero while paused; real always advances the camera
    if(first){mesas(g);rev=-1;flora=0;look.set(g.agent.x,1,g.agent.y);last=null;trail=[]}
    const k=first?1:1-Math.exp(-dt*5)
    const topic=ui.tool||ui.picked?.k||ui.map,windy=WINDY.includes(topic),watery=WATERY.includes(topic)
    if(windy){shadeAge-=real;if(!shadeMap||shadeAge<=0){shadeAge=1;shadeMap=sheltered(g,g.storm.a)}mix=.6}
    else{shadeMap=null;mix=max(0,mix-real)}
    for(let i=0;i<N;i++){
      const j=i*4
      data[j]+=(g.floor[i]+g.sand[i]-data[j])*k
      data[j+1]+=(g.green[i]-data[j+1])*k
      data[j+3]+=((shadeMap?shadeMap[i]:g.aqua[i])-data[j+3])*(shadeMap||mix>0?1-Math.exp(-real*9):k)
      data[j+2]+=((g.paved[i]?.5:g.sand[i]+max(0,g.floor[i]-g.rock[i]))-data[j+2])*k
    }
    for(let i=0;i<N;i++)if(g.paved[i]||g.occ[i]>0)driftData[i*4]=min(255,g.sand[i]*255);else driftData[i*4]=0
    driftTex.needsUpdate=true
    map.needsUpdate=true;first=false
    if(g.rev!==rev){rev=g.rev;lay(g)}
    flora-=dt;if(flora<=0){flora=.5;plants(g)}
    heaps-=real;if(heaps<=0){heaps=.3;stacks(g)}

    const a=g.agent,t=g.t,gale=clamp((g.wind-.3)/.75,0,1)
    // Light: low sun crosses the sky so that every crest keeps a long shadow
    const day=daylight(g),part=(((t+25)/180)%1+1)%1,arc=clamp((part+.07)/.64,0,1)
    const az=-2.5+arc*1.7,el=day>.02?.36+.3*sin(arc*PI):.7
    sun.position.set(cos(az)*cos(el),sin(el),sin(az)*cos(el))
    sun.color.copy(moon).lerp(tint.copy(dawn).lerp(noon,sin(arc*PI)**.6),day)
    sun.intensity=(2.1+1.7*day)*(1-.5*gale);sky.intensity=1.5-.4*day+.35*gale
    sky.color.setHex(0xaebfe0).lerp(tint.setHex(0xffe9cf),day);sky.groundColor.setHex(0x4a4350).lerp(tint.setHex(0xb8693f),day)
    scene.background.copy(night).lerp(haze,day).lerp(tint.copy(storm).multiplyScalar(.25+.75*day),gale*.85)
    if(g.rain)scene.background.lerp(tint.setHex(0x8b8d8c),.5)
    scene.fog.color.copy(scene.background)

    // Camera leads the agent slightly, and leans into storms
    const [px,py]=api.pan
    look.lerp(hit.set(a.x+a.vx*.25+px,ground(a.x+px,a.y+py),a.y+a.vy*.25+py),1-Math.exp(-real*6))
    const v=off(),far=v.length();focus.copy(look)
    shake+=dt*(9+gale*12)
    cam.position.copy(focus).add(v)
    cam.position.x+=sin(shake*.7)*gale*.06;cam.position.y+=sin(shake)*gale*.05
    cam.lookAt(focus);cam.updateMatrixWorld()
    scene.fog.near=far*(1-.35*gale)+4;scene.fog.far=far+44-22*gale
    const R=(innerHeight>innerWidth?25:27)*Math.sqrt(zoom)
    const sx=round(focus.x),sz=round(focus.z)
    sun.target.position.set(sx,0,sz);sun.position.multiplyScalar(60).add(sun.target.position)
    const sc=sun.shadow.camera;if(sc.right!==R){Object.assign(sc,{left:-R,right:R,top:R,bottom:-R,near:10,far:110});sc.updateProjectionMatrix()}
    terrain.position.set(sx,0,sz);uniforms.uAt.value.set(sx,sz)

    uniforms.uTime.value+=dt;uniforms.uGale.value=gale;uniforms.uWind.value.set(g.wx,g.wy)
    push=dt*(.02+gale*.5);uniforms.uPush.value.x+=g.wx*push;uniforms.uPush.value.y+=g.wy*push
    uniforms.uWet.value+=((g.rain?1:0)-uniforms.uWet.value)*min(1,dt*.7)
    const su=streakMat.uniforms;su.uFocus.value.set(focus.x,focus.z)
    const run=dt*(2.2+g.wind*g.wind*17);su.uFly.value.x+=g.wx*run;su.uFly.value.y+=g.wy*run
    uniforms.uFlow.value.x+=run*.16;su.uRain.value=g.rain?1:0;su.uFall.value+=dt*15
    su.uInk.value.setHex(g.rain?0xc9e4ee:0xffd193).multiplyScalar(.35+.65*day)

    // Agent, tilted to the ground beneath its wheels
    const h=ground(a.x,a.y),fx=cos(a.a),fy=sin(a.a),speed=hypot(a.vx,a.vy)
    const pitch=Math.atan2(ground(a.x+fx*.45,a.y+fy*.45)-ground(a.x-fx*.45,a.y-fy*.45),.9),bank=Math.atan2(ground(a.x-fy*.35,a.y+fx*.35)-ground(a.x+fy*.35,a.y-fx*.35),.7)
    rover.position.set(a.x,h+.05,a.y);rover.rotation.set(-bank,-a.a,pitch,'YZX')
    hull.position.y=sin(t*13)*.008*(1+speed)
    roll-=speed*dt/.18;for(const w of wheels)w.rotation.z=roll
    if(!last||hypot(a.x-last[0],a.y-last[1])>.24){
      last=[a.x,a.y]
      if(!g.paved[id(round(a.x),round(a.y))])trail.push([a.x,a.y,a.a,t]);if(trail.length>200)trail.shift()
    }
    const life=45-38*gale
    tracks.begin();for(const [x,y,r,b] of trail)if(t-b<life)for(const s of [-.36,.36]){const u=x-sin(r)*s,w=y+cos(r)*s;tracks.put(u,ground(u,w)+.035,w,1-(t-b)/life*.6,-r)};tracks.end()
    const most=GOODS.reduce((m,q)=>(a.hold[q]||0)>(a.hold[m]||0)?q:m,'sand'),full=cargo(a.hold)/ROVER
    for(const q of GOODS){bed[q].visible=q===most&&full>.02;bed[q].scale.setScalar(q==='sand'?.35+.45*Math.sqrt(full):1+1.5*full)}
    beam.visible=!!a.act
    if(a.act){
      const ty=ground(a.act.x,a.act.y)+(a.act.s==='build'?.5:.1),from=hit.set(a.x,h+.95,a.y),to=new V(a.act.x+sin(t*9)*.25,ty,a.act.y+cos(t*11)*.25)
      arm.rotation.y=a.a-Math.atan2(a.act.y-a.y,a.act.x-a.x)
      beam.position.copy(from);to.sub(from);beam.scale.set(1+.4*sin(t*40),to.length(),1+.4*sin(t*40));beam.quaternion.setFromUnitVectors(new V(0,1,0),to.normalize())
      beam.material.color.setHex(a.act.s==='build'?0x8feaff:a.act.s==='cut'?0xff7a3c:0xffc36b)
    } else arm.rotation.y*=.92

    // Machines and life
    for(const p of [rotors,drones,loads,wrecks,cisterns,pools,ponds,porters,...Object.values(borne),people,birds,rays])p.begin()
    spin+=dt*(1+g.wind*g.wind*16)
    const face=PI/2-g.wa+PI
    for(const b of g.buildings){
      if(b.k==='turbine')rotors.put(b.x+sin(face)*.05,floorAt(g,b)+2.45,b.y+cos(face)*.05,1,face,0,spin*(b.eff>0?(b.lee?.4:1)*(.4+.6*b.eff):0)+b.id)
    }
    for(const b of g.buildings)if(b.k==='moon'&&b.pool>.02)ponds.put(b.x+.5,floorAt(g,b)-.12+b.pool*.08,b.y+.55,.32+.36*Math.sqrt(b.pool))
    for(const [n,w] of g.hands.entries()){
      const inside=!w.bot&&w.s==='rest'&&(g.wind>.72||w.t>.9)
      if(w.fx===undefined){w.fx=w.x;w.fy=w.y;w.fa=0}
      const mx=w.x-w.fx,my=w.y-w.fy,going=hypot(mx,my)>.002&&dt>0
      if(going){const to=Math.atan2(my,mx);w.fa+=Math.atan2(sin(to-w.fa),cos(to-w.fa))*min(1,dt*9)}
      w.fx=w.x;w.fy=w.y
      if(inside)continue
      const y=ground(w.x,w.y)+(g.paved[id(round(w.x),round(w.y))]?.06:.02),busy=w.s==='work'
      if(w.bot)porters.put(w.x,y,w.y,1.15,-w.fa)
      else people.put(w.x,y+(going?abs(sin(t*9+n))*.05:0),w.y,1.35,-w.fa,busy?.35*abs(sin(t*6+n)):0,0,[0xd9583a,0x3f7f9c,0xe2a53a,0x7a5a9c][n%4])
      if(w.n)borne[w.good].put(w.x+cos(w.fa)*(w.bot?-.1:.17),y+(w.bot?.5:.3),w.y+sin(w.fa)*(w.bot?-.1:.17),w.good==='sand'?.42:w.bot?1.9:1.5,-w.fa)
    }
    for(const d of g.drones){
      const y=ground(d.x,d.y)+(d.s==='rest'?.45:d.s==='dig'?.6:1.5)+sin(t*4+d.n*2)*.05
      d.vh=d.vh===undefined?y:d.vh+(y-d.vh)*min(1,dt*4)
      const tx=d.s==='go'?d.tx:d.s==='back'?g.byId.get(d.home).x+.5:d.x+1,ty=d.s==='go'?d.ty:d.s==='back'?g.byId.get(d.home).y+.5:d.y
      drones.put(d.x,d.vh,d.y,1.15,-Math.atan2(ty-d.y,tx-d.x),0,d.s==='go'||d.s==='back'?-.12:0)
      if(d.load)d.what==='scrap'?borne.scrap.put(d.x,d.vh-.3,d.y,1.5):loads.put(d.x,d.vh,d.y)
    }
    for(const w of g.wrecks)wrecks.put(w.x,g.floor[id(w.x,w.y)]+g.sand[id(w.x,w.y)]*.75-.02-(1-w.metal/w.full)*.25,w.y,.95,rand(w.s)*6,0,(rand(w.s+1)-.5)*.3)
    for(const c of g.cisterns){cisterns.put(c.x,g.floor[id(c.x,c.y)]+.05,c.y);if(c.on)pools.put(c.x,g.floor[id(c.x,c.y)]+.05+sin(t*2)*.01,c.y)}
    if(g.greens>30&&g.wind<.7){
      const n=min(18,floor(g.greens/14))
      for(let i=0;i<n;i++){const w=t*.32+i*.21,r=7+3*sin(i*2.1+t*.1),x=48+cos(w)*r+sin(i)*1.5,y=52+sin(w)*r;birds.put(x,ground(x,y)+4.4+sin(i*3+t)*.5,y,.9,-w-PI/2,sin(t*9+i*2)*.35)}
    }
    // Driftrays fly through the world, not with the camera; they wrap beyond the haze
    const near=(v,c)=>c+((v-c+40)%80+80)%80-40
    for(const [i,r] of herd.entries()){
      const pace=dt*(4.4+rand(i+.5)*1.8),sway=sin(t*.6+i)*dt*1.2
      r.x=near(r.x+g.wx*pace-g.wy*sway,focus.x);r.y=near(r.y+g.wy*pace+g.wx*sway,focus.z)
      if(gale>.45)rays.put(r.x,ground(r.x,r.y)+.75+sin(t*1.7+i)*.3,r.y,1.2+rand(i)*.7,-g.wa,sin(t*2.3+i*2)*.28,.08*sin(t+i))
    }
    every([rotors,drones,loads,wrecks,cisterns,pools,ponds,porters,...Object.values(borne),people,birds,rays])

    // Plans and the cursor
    for(const q in ghosts)ghosts[q].begin()
    const lines=g.plans.filter(p=>p.k==='road'),key=lines.map(p=>p.id).join()+floor(t/3)
    planned.visible=lines.length>0;if(lines.length&&key!==plannedKey){plannedKey=key;ribbon(planned,lines.map(p=>p.pts))}
    sketch.visible=!!ui.sketch;if(ui.sketch&&ui.sketch!==sketch.userData.of){sketch.userData.of=ui.sketch;ribbon(sketch,[ui.sketch.pts]);sketch.material.color.setHex(ui.sketch.bad?0xff5a36:0xa9ffdc)}
    for(const p of g.plans)if(p.k!=='road'){const [x,y]=mid(p),i=id(p.x,p.y);ghosts[p.k].put(x,g.floor[i]+g.sand[i]+.03-(p.paid?(1-p.p)*.5:0),y,p.paid?.7+.3*p.p:.98)}
    for(const q in ghosts)ghosts[q].end()
    if(cursor){scene.remove(cursor);cursor=null}
    uniforms.uDamp.value+=((watery?1:0)-uniforms.uDamp.value)*(1-Math.exp(-real*6))
    uniforms.uShade.value+=((windy?1:0)-uniforms.uShade.value)*(1-Math.exp(-real*6))
    ring.visible=!!ui.tool;if(ring.visible)circle(ring,a.x,a.y,REACH)
    area.visible=false
    if(ui.tool&&ui.tool!=='road'&&ui.hover){
      const [x,y]=ui.hover,s=ui.tool==='erase'?1:KINDS[ui.tool].size,c=(s-1)/2
      const bad=ui.tool==='erase'?false:!!why(g,ui.tool,x,y)
      if(ui.tool==='erase')cursor=cursors.erase;else cursor=cursors[ui.tool]
      cursor.position.set(x+c,ground(x+c,y+c)+.05,y+c);hint.color.setHex(ui.tool==='erase'||bad?0xff5a36:0xa9ffdc)
      scene.add(cursor)
      const r=RADIUS[ui.tool]
      if(r){area.visible=true;circle(area,x+c,y+c,r)}
    } else if(a.order&&a.order.x!==undefined){
      const z=a.order.size||1,c=(z-1)/2;area.visible=true;circle(area,a.order.x+c,a.order.y+c,z/2+.5+.06*sin(real*0+performance.now()/180))
    } else if(ui.picked&&!ui.picked.got){
      const r=RADIUS[ui.picked.k]||KINDS[ui.picked.k].size*.8,[x,y]=mid(ui.picked)
      area.visible=true;circle(area,x,y,r)
    }
    renderer.render(scene,cam)
  }
  let cursor=null
  const cursors={erase:new T.Mesh(new T.BoxGeometry(1,.5,1),hint)}
  for(const k in KIND)cursors[k]=new T.Mesh(KIND[k],hint)

  // Toolbar pictures come from the real models
  function icons(size=112){
    const r=new T.Scene(),c=new T.OrthographicCamera(-1,1,1,-1,.1,30),l=new T.DirectionalLight(0xfff0d8,3.2),out={}
    l.position.set(-3,5,4);r.add(l,new T.HemisphereLight(0xffffff,0xb58a6a,1.9))
    renderer.setPixelRatio(1);renderer.setSize(size,size,false);renderer.setClearColor(0,0)
    for(const k in KIND){
      const m=new T.Mesh(KIND[k],solid);r.add(m)
      const s={turbine:1.75,relay:1.25,drill:1.45,core:2,solar:.72,irrigator:.68,condenser:.95,battery:.75,road:.72,plant:.42,wall:1.15,kiln:1.35,smelter:1.5,yard:1.35,depot:1.35,habitat:1.3,moon:1.15,fence:.85,straw:.75,sifter:.95,study:1.3}[k]
      const y={turbine:1.4,relay:.95,drill:1.05,core:1.2,solar:.2,irrigator:.12,condenser:.6,battery:.25,road:-.05,plant:.2,wall:.6,kiln:.7,depot:.45,habitat:.4,smelter:.75,yard:.55,moon:0,fence:.5,straw:0,sifter:.55,study:.5}[k]
      if(k==='turbine'){const q=new T.Mesh(MODELS.rotor,solid);q.position.set(.05,2.45,.05);q.rotation.y=.7;m.add(q)}
      Object.assign(c,{left:-s,right:s,top:s,bottom:-s});c.updateProjectionMatrix()
      c.position.set(4,y+4.2,7);c.lookAt(0,y,0)
      renderer.render(r,c)
      const d=document.createElement('canvas');d.width=d.height=size;d.getContext('2d').drawImage(canvas,0,0,size,size)
      out[k]=d.toDataURL();r.remove(m)
    }
    resize()
    return out
  }
  const api={pan:[0,0],draw,resize,pick,screen,icons,ground,touch,herd,reset(){first=true},cam,renderer,
    get zoom(){return zoom},set zoom(z){zoom=clamp(z,.55,1.7)}}
  return api
}
