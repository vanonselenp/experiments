import * as T from './three-0.180.0/three.module.min.js'
import {at,X,Y,W,H,home,dock,mast,weather,dirs,near} from './sim.mjs'

const {sin,cos,PI,abs,max,min}=Math, clamp=(v,a,b)=>max(a,min(b,v))
const rand=n=>{const v=sin(n*813.79+53.17)*18946;return v-Math.floor(v)}
const bone=0xfff1cf, steel=0x354047, ink=0x22292b, brass=0xff941e, red=0xe65725, blue=0x349bad
const V=T.Vector3
export function landscape(canvas){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false})
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  renderer.shadowMap.autoUpdate=false
  const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.1,130)
  scene.background=new T.Color(0xe7b477)
  const sun=new T.DirectionalLight(0xfff2db,2.38)
  sun.position.set(-9,9,-10);sun.castShadow=true
  sun.shadow.mapSize.set(2048,2048)
  sun.shadow.bias=-.0003;sun.shadow.normalBias=.012
  scene.add(sun,sun.target,new T.HemisphereLight(0xfff8f2,0xe6af93,1.77))
  const focus=new V(12.7,0,15.4),ray=new T.Raycaster(),flat=new T.Plane(new V(0,1,0),0)
  const cameraOffset=new V(-.39,1.02,1).normalize()
  let span=15,world,ship,dirty=true,scale=1
  function camera(){
    const w=innerWidth,h=innerHeight
    scale=span/Math.max(w,h*1.15)
    cam.left=-w*scale/2;cam.right=-cam.left;cam.top=h*scale/2;cam.bottom=-cam.top
    cam.position.copy(focus).addScaledVector(cameraOffset,75)
    cam.lookAt(focus);cam.updateProjectionMatrix();cam.updateMatrixWorld()
    const r=max(10,span*.68)
    sun.position.copy(focus).add(new V(-24,24,-26));sun.target.position.copy(focus)
    Object.assign(sun.shadow.camera,{left:-r,right:r,top:r,bottom:-r,far:100})
    sun.shadow.camera.updateProjectionMatrix()
    dirty=true
  }
  function resize(){
    renderer.setPixelRatio(min(devicePixelRatio,1.75))
    renderer.setSize(innerWidth,innerHeight,false);camera()
  }
  resize()
  function centre(i,arrival=false){
    focus.set(X(i),0,Y(i))
    if(arrival){
      const wide=innerWidth>innerHeight
      focus.x+=wide?1.85:.64;focus.z-=wide?.59:.3
    }
    camera()
  }
  function zoom(f){
    span=clamp(span*f,8,Math.max(60,64*innerHeight/innerWidth*1.15,46*innerWidth/innerHeight))
    if(span>=55)focus.set(23.5,0,15.5)
    camera()
  }
  function pan(dx,dy){
    const v=new V(-dx,dy,0).applyQuaternion(cam.quaternion)
    const dz=v.z-v.y/cameraOffset.y*cameraOffset.z,dx1=v.x-v.y/cameraOffset.y*cameraOffset.x
    focus.x=clamp(focus.x+dx1*scale,0,47);focus.z=clamp(focus.z+dz*scale,0,31);camera()
  }
  const surface=(x,z)=>at(clamp(Math.round(x),0,W-1),clamp(Math.round(z),0,H-1))
  function point(x,y){
    ray.setFromCamera({x:x*2/innerWidth-1,y:1-y*2/innerHeight},cam)
    const p=new V()
    flat.constant=0
    for(let k=0;k<3;k++){ray.ray.intersectPlane(flat,p);flat.constant=-height(p.x,p.z)}
    return p.x<-.5||p.z<-.5||p.x>=47.5||p.z>=31.5?null:surface(p.x,p.z)
  }
  function screen(i,h=0){
    const v=new V(X(i),height(X(i),Y(i))+h,Y(i)).project(cam)
    return [(1+v.x)*innerWidth/2,(1-v.y)*innerHeight/2]
  }
  // Asymmetric slopes give each dune a long shoulder and a steep slip face.
  function dune(x,z){
    const phase=x+1.52*sin(.48*z+.14*x)+.36*sin(z*.94+x*.54)
    const a=phase*1.14-1.7
    const ridge=(.5+.5*cos(a+.78*sin(a-1.7)))**2
    const small=.028*sin(x*3+z*.9)+.07*sin(z*1.52-x*.23)
    return .09+ridge*(.77+.67*sin(z*.57+x*.34)**2)+small
  }
  function height(x,z){
    const c=world.cells[surface(x,z)]
    const apron=max(abs(x-12),abs(z-16))
    const lift=clamp((apron-2.58)*.72,0,1)
    const pad=c.base!=='Raw'&&c.d<2
    const f=clamp((.5-max(abs(x-Math.round(x)),abs(z-Math.round(z))))*3,0,1)
    const d=c.d
    const drift=pad?d*f:(2+(d-2)*f)*clamp((apron-2.5)*4,0,1)+
      (apron<2.5?d*f:0)
    return dune(x,z)*lift*(pad?1-f:1)+.082*drift-(pad?0:.08*f*(2-min(d,2)))
  }
  const grain=document.createElement('canvas');grain.width=grain.height=512
  const ctx=grain.getContext('2d'),img=ctx.createImageData(512,512)
  for(let j=0;j<img.data.length;j+=4){
    const x=(j/4%512)*PI/256,y=Math.floor(j/2048)*PI/256
    const v=245+rand(j)*10-(.5+.5*sin(21*x+3*sin(y*2)+sin(4*x+3*y)+.45*sin(7*y)))**4*14*(.5+.5*cos(3*y+x))
    img.data.set([v,v,v,255],j)
  }
  ctx.putImageData(img,0,0)
  const tex=new T.CanvasTexture(grain);tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.colorSpace=T.SRGBColorSpace
  const resolution=7,cols=W*resolution+1,rows=H*resolution+1
  const ground=new T.PlaneGeometry(W,H,cols-1,rows-1).rotateX(-PI/2).translate(23.5,0,15.5)
  const attr=ground.attributes
  ground.setAttribute('color',new T.BufferAttribute(new Float32Array(cols*rows*3),3))
  const sand=new T.Mesh(ground,new T.MeshLambertMaterial({vertexColors:true,map:tex}))
  sand.receiveShadow=true;scene.add(sand)
  const tint=new T.Color()
  function terrain(){
    for(let j=0;j<cols*rows;j++){
      let x=(j%cols)/resolution-.5,z=Math.floor(j/cols)/resolution-.5
      if(j%cols&&j%cols!==cols-1)x+=.065*(rand(j)-.5)
      if(j>=cols&&j<cols*(rows-1))z+=.065*(rand(-j)-.5)
      const h=height(x,z),c=world.cells[surface(x,z)]
      attr.position.setXYZ(j,x,h,z)
      attr.uv.setXY(j,x/3.3,z/3.3)
      tint.setHex(c.d?0xe7ad69:c.base==='Raw'?0xb7784d:0xd29c65)
      const slope=height(x-.16,z-.1)-h
      tint.g*=1.04-clamp(slope*1.2,0,.28)
      tint.b*=1.09-clamp(slope*.8,0,.2)
      tint.multiplyScalar(.91+h*.137+rand(j+9)*.025)
      attr.color.setXYZ(j,tint.r,tint.g,tint.b)
    }
    for(const key of ['position','color','uv'])attr[key].needsUpdate=true
    ground.computeVertexNormals()
  }
  const shapes=[new T.BoxGeometry(),new T.CylinderGeometry(.5,.5,1,12),new T.DodecahedronGeometry(.55),new T.CylinderGeometry(.28,.55,1,8)]
  const mat=new T.MeshStandardMaterial({roughness:.93,flatShading:true})
  const obj=new T.Object3D()
  function batch(parent){
    const meshes=shapes.map((geo,k)=>{
      const m=new T.InstancedMesh(geo,mat,parent===scene?[12500,1500,4500,1600][k]:160)
      m.frustumCulled=false;m.castShadow=m.receiveShadow=true;m.count=0;parent.add(m);return m
    })
    return {
      begin(){for(const m of meshes)m.count=0},
      put(k,x,h,z,w,b,d,color,rot=0,tilt=0){
        const m=meshes[k]
        obj.position.set(x,h,z);obj.scale.set(w,b,d);obj.rotation.set(0,rot,tilt,'YXZ');obj.updateMatrix()
        m.setMatrixAt(m.count,obj.matrix);m.setColorAt(m.count++,tint.setHex(color))
      },
      end(){for(const m of meshes){m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true}}
    }
  }
  const land=batch(scene)
  ship=new T.Group();scene.add(ship)
  const hull=batch(ship)
  function pioneer(){
    const b=(...p)=>hull.put(0,...p)
    hull.begin()
    b(0,.19,0,1.08,.23,.59,steel)
    b(-.05,.33,0,1.04,.14,.65,bone)
    for(const s of [-1,1]){
      for(const k of [-.31,.29]){
        b(k,.15,.36*s,.54,.23,.19,ink)
        for(let j=-2;j<=2;j++)b(k+j*.105,.163,.36*s,.077,.235,.205,steel)
        b(k,.3,.36*s,.54,.07,.215,bone)
        b(k+.17,.342,.36*s,.067,.02,.21,brass)
      }
      b(.52,.29,s*.245,.44,.25,.16,bone,0,-.23)
      b(.57,.186,s*.19,.36,.06,.04,brass)
      b(.73,.145,s*.32,.22,.25,.04,brass)
      b(-.23,.385,s*.28,.45,.034,.045,red)
    }
    b(.72,.12,0,.13,.24,.63,steel,0,.3);b(.8,.045,0,.08,.055,.73,brass)
    b(.37,.346,0,.39,.026,.28,ink)
    for(let i=0;i<5;i++)b(.22+i*.073,.367,0,.031,.018,.265,0x829495)
    b(-.13,.48,-.07,.36,.19,.41,bone)
    b(-.08,.562,-.07,.345,.105,.43,0x213940)
    b(-.09,.64,-.07,.39,.06,.46,bone)
    b(-.22,.68,-.07,.075,.02,.44,brass)
    b(-.34,.6,.22,.024,.51,.024,ink);b(-.34,.856,.22,.042,.044,.042,red)
    b(-.48,.416,0,.2,.04,.51,steel)
    for(let i=-3;i<=3;i++)b(-.48,.445,i*.07,.19,.025,.031,0x98a7a6)
    hull.end()
  }
  pioneer()
  const streamers=new T.Group();scene.add(streamers)
  const fabric=batch(streamers)
  function rebuild(){
    land.begin();fabric.begin()
    const C=world.cells
    for(const c of C){
      const i=c.i,x=X(i),z=Y(i),y=height(x,z),m=c.m,t=m?.type
      const add=(k,u,h,v,w,b,d,col,r,l)=>land.put(k,x+u,y+h,z+v,w,b,d,col,r,l)
      const box=(...p)=>add(0,...p),drum=(h,w,b,col)=>add(1,0,h,0,w,b,w,col)
      if(c.rock){
        for(let j=0;j<5;j++){
          const n=i*7+j
          add(3,rand(n)-.5,.26,rand(-n)-.5,.6+rand(n)*.8,1.3+rand(n+6)*2,1.2,[0x51423d,0x654f43,0x473e3c][j%3],n,.21)
        }
        continue
      }
      if(c.base==='Raw'&&!c.bank&&rand(i)<.087){
        for(let j=1;j<=7;j++){
          const k=i*17+j,u=rand(k)-.5,v=rand(-k)*.55-.2,size=.045+rand(k+3)**4*.21
          add(2,u,height(x+u,z+v)-y,v,size*1.5,size*.84,size,j%2?0x986742:0xb88351,k)
        }
      }
      if(c.base!=='Raw'&&c.d<2){
        const col=c.base==='Pad'?0xdac7a7:c.base==='Firm'?0xc38e59:0x8d5838
        box(0,.002,0,.984,.08,.984,col)
        if(c.base==='Pad'){
          for(const s of [-1,1])for(const q of [-1,1])box(.405*s,.045,q*.415,.046,.009,.046,0x9f8b72)
          if(x===10||x===14)box(x===10?-.45:.45,.047,0,.05,.01,.74,0xf9e3bc)
        }
      }
      if(c.track!=null&&c.d<3)for(const s of [-1,1]){
        const a=c.track%2
        box(a?s*.32:0,.055,a?0:s*.32,.97,.008,.075,0xb48a60,a*PI/2)
      }
      if(c.bank)add(3,0,.16,0,1.2,c.d<4?.69:.28,1.2,0xc38447,PI/8)
      if(c.bore&&!m){
        drum(.08,.71,.14,steel);drum(.16,.59,.075,blue);drum(.204,.41,.04,ink)
        for(const s of [-1,1]){box(.35*s,.29,0,.056,.58,.056,bone);box(.35*s,.55,0,.072,.17,.072,blue)}
      }
      if(c.cache)box(0,.15,0,.4,.29,.4,brass)
      if(c.Belt){
        const r=-c.facing*PI/2
        box(0,.13,0,.99,.12,.34,ink,r)
        for(let j=-3;j<=3;j++)box(.14*j*cos(r),.2,-.14*j*sin(r),.045,.025,.31,steel,r)
        if(c.item!=null)box(0,.28,0,.27,.15,.27,c.item?.block?bone:brass)
      }
      for(const key of ['Pipe','Cable'])if(c[key]){
        const o=key==='Pipe'?.27:-.27,color=c.broken?red:key==='Pipe'?c.wet?0x8eeef4:blue:steel
        box(o,.12,o,.16,.14,.16,color)
        for(const j of near(i))if(C[j][key]||C[j].m||key==='Pipe'&&C[j].tree){
          const a=X(j)-x,b=Y(j)-z
          box(o+a*.5,.12,o+b*.5,abs(a)+.09,.085,abs(b)+.09,color)
        }
      }
      if(c.water)drum(.05,.46+.1*c.water,.03,0x514638)
      if(c.tree){
        const p=c.tree,h=.17+min(1,p.age/60)*.91
        box(0,h*.43,0,.074,h*.8,.074,0x594234)
        for(let j=0;j<6;j++){
          const r=j*2.4+i
          add(2,cos(r)*h*.21+.07,h*(.72+rand(r)*.4),sin(r)*h*.24,h*.5,h*(p.wilt?.18:.57),h*.55,
            p.wilt?0x999780:[0x427753,0x659448,0x305c42][j%3],r)
        }
      }
      if(!m)continue
      if(t==='Mast'||t==='Tower'){
        const main=t==='Tower'
        drum(.12,1.08,.19,steel);drum(.235,.98,.11,bone)
        add(3,0,.54,0,.78,.59,.78,bone,PI/8)
        drum(.84,.58,.14,steel);drum(.942,.67,.08,brass)
        drum(1.1,.42,.26,bone);drum(1.24,.49,.07,ink)
        drum(1.85,.095,1.24,steel);drum(2.48,.128,.12,red)
        for(let j=0;j<4;j++){
          const r=j*PI/2
          box(cos(r)*.36,.51,-sin(r)*.36,.11,.72,.14,steel,r,.28)
        }
        if(main){
          streamers.position.set(x,y,z)
          for(let j=0;j<3;j++)for(let k=0;k<10;k++){
            const u=k*.077*(1-j*.13)
            fabric.put(0,.055+u,2.33-j*.22-u*.12,.05*sin(k*.7+j),.09,.16-k*.008,.039,k===1?bone:j===1?brass:red)
          }
          for(let j=0;j<3;j++){
            box(.57,.31,j*.245-.25,.28,.4,.206,steel)
            box(.57,.516,j*.245-.25,.29,.043,.22,bone)
          }
          box(0,.36,.46,.4,.25,.21,ink);box(0,.39,.574,.31,.053,.02,m.progress?red:brass)
          for(const a of [-1,1])for(const b of [-1,1]){
            if(C[at(x+a*2,z+b*2)].d)continue
            box(2.39*a,.16,2.39*b,.063,.32,.063,steel);box(2.39*a,.33,2.39*b,.076,.11,.076,brass)
          }
        }
        continue
      }
      box(0,.16,0,.76,.22,.76,steel)
      if(t==='Pump'){drum(.34,.66,.28,bone);drum(.52,.72,.12,blue);drum(.63,.41,.12,steel)}
      if(t==='Solar')for(const a of [-1,1]){
        box(.24*a,.53,0,.47,.07,.88,0x263e54,0,a*.24)
        for(let j=-2;j<=2;j++)box(.24*a,.572,j*.18,.475,.012,.015,0x91bbca,0,a*.24)
      }
      if(t==='Collector'){
        drum(.4,.54,.29,brass)
        const r=-m.dir*PI/2
        box(.41*cos(r),.32,-.41*sin(r),.56,.19,.53,bone,r,-.4)
        box(.69*cos(r),.15,-.69*sin(r),.19,.2,.64,ink,r)
      }
      if(t==='Kiln'){drum(.49,.72,.49,bone);drum(.63,.74,.089,m.progress?red:steel);drum(.8,.53,.17,steel)}
      if(t==='Store'||t==='Battery'){
        box(0,.49,0,.68,.49,.61,bone)
        for(let j=-2;j<=2;j++)box(.12*j,.745,0,.08,.03,.51,t==='Store'?brass:m.energy>(j+2)*24?blue:steel)
      }
    }
    land.end();fabric.end()
    dirty=true
  }
  let last=''
  function hullScreen(h=0){
    const v=ship.position.clone()
    v.y+=h;v.project(cam)
    return [(1+v.x)*innerWidth/2,(1-v.y)*innerHeight/2]
  }
  function position(){
    if(world.pilot)return world.pilot
    const i=world.ship,j=world.path[0]??i,f=world.motion||0
    return {x:X(i)+(X(j)-X(i))*f,y:Y(i)+(Y(j)-Y(i))*f}
  }
  function update(g,snap=false){
    world=g
    const key=g.cells.map(c=>c.base+c.d).join('')
    if(key!==last){terrain();last=key}
    rebuild()
    if(snap){
      const {x,y}=position()
      ship.position.set(x,height(x,y)+.066,y)
      ship.rotation.y=-g.dir*PI/2
    }
    streamers.rotation.y=weather(g.t).north?-PI/2:0
  }
  function draw(dt,time,reduce,follow,animate){
    const p=ship.position
    const {x,y}=position(),groundY=height(x,y)+.066
    const angle=-world.dir*PI/2-ship.rotation.y
    const turn=Math.atan2(sin(angle),cos(angle))
    if(animate&&(abs(p.x-x)+abs(p.z-y)+abs(p.y-groundY)+abs(turn)>.0001)){
      const blend=reduce?1:1-Math.exp(-dt*24)
      p.x+=(x-p.x)*blend;p.z+=(y-p.z)*blend;p.y+=(groundY-p.y)*blend
      ship.rotation.y+=turn*(reduce?1:1-Math.exp(-dt*14))
      if(follow){
        const [sx,sy]=hullScreen()
        const dx=clamp(sx,innerWidth*.29,innerWidth*.71)-sx
        const dy=clamp(sy,innerHeight*.32,innerHeight*.62)-sy
        const gain=1-Math.exp(-dt*6)
        if(dx||dy)pan(dx*gain,dy*gain)
      }
      dirty=true
    }
    if(!reduce)streamers.rotation.y=(weather(world.t).north?-PI/2:0)+.1*sin(time*4)
    renderer.shadowMap.needsUpdate=dirty;dirty=false
    renderer.render(scene,cam)
  }
  return {resize,point,screen,hullScreen,pan,zoom,centre,update,draw,get unit(){return 1/scale},get span(){return span}}
}
