// Every structure is a handful of tinted primitives baked into one geometry.
import * as T from './three-0.180.0/three.module.min.js'
export const C = {bone:0xefe2c4, pale:0xd9c6a0, steel:0x3a444a, dark:0x23292d, orange:0xf08a24, red:0xc9492a,
  glass:0x1f4e66, cell:0x2b5f86, water:0x46c3cf, clay:0xb8693f, rust:0x8a4a2c, leaf:0x6f8f3a, deep:0x44692f, bark:0x6d4a30, glow:0xffb347}
const {PI, sin, cos} = Math
const S = {
  b:new T.BoxGeometry(), c:new T.CylinderGeometry(.5,.5,1,12), k:new T.CylinderGeometry(.32,.5,1,8),
  n:new T.ConeGeometry(.5,1,7), d:new T.IcosahedronGeometry(.5,0), s:new T.SphereGeometry(.5,12,6,0,PI*2,0,PI/2),
  t:new T.TorusGeometry(.42,.09,6,16), h:new T.CylinderGeometry(.5,.5,1,6), j:new T.CylinderGeometry(.46,.5,1,7),
}
// part: [shape, x,y,z, w,h,d, colour, rx,ry,rz, glow]
export function bake(parts){
  const pos=[],nor=[],col=[],m=new T.Matrix4(),q=new T.Quaternion(),e=new T.Euler(),c=new T.Color()
  for(const [s,x,y,z,w,h,d,color,rx=0,ry=0,rz=0,glow=1] of parts){
    if(!S[s])throw Error('Unknown shape '+s)
    const g=S[s].index?S[s].toNonIndexed():S[s].clone()
    g.applyMatrix4(m.compose(new T.Vector3(x,y,z),q.setFromEuler(e.set(rx,ry,rz)),new T.Vector3(w,h,d)))
    g.computeVertexNormals()
    c.setHex(color)
    for(const v of g.attributes.position.array)pos.push(v)
    for(const v of g.attributes.normal.array)nor.push(v)
    for(let i=0;i<g.attributes.position.count;i++)col.push(c.r*glow,c.g*glow,c.b*glow)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(nor,3))
  g.setAttribute('color',new T.Float32BufferAttribute(col,3))
  return g
}
const legs=(r,h,c=C.steel)=>[[-r,-r],[r,-r],[-r,r],[r,r]].map(([x,z])=>['b',x,h/2-.6,z,.1,h+1.2,.1,c])
// Skirts run below ground so eroded sand never exposes a floating base
export const PARTS = {
  core:[
    ['h',0,-.4,0,3,1.1,3,C.steel],['h',0,.2,0,2.7,.2,2.7,C.bone],['k',0,.75,0,1.9,1.1,1.9,C.bone],
    ['c',0,1.36,0,1.28,.14,1.28,C.orange],['c',0,1.55,0,1,.3,1,C.dark],['s',0,1.68,0,.86,.6,.86,C.glow,0,0,0,1.7],
    ...[0,1,2,3].flatMap(i=>{const a=i*PI/2+PI/4,x=cos(a),z=sin(a);return [['b',x*1.05,.55,z*1.05,.22,1.1,.5,C.steel,0,-a,.0],['b',x*1.2,.38,z*1.2,.36,.1,.7,C.orange,0,-a,0]]}),
    ['b',0,.62,.93,.5,.72,.16,C.dark],['b',0,.62,1.02,.34,.56,.04,C.glow,0,0,0,1.5],
    ['b',.72,2,-.55,.06,2.6,.06,C.steel],['b',.72,3.25,-.55,.14,.14,.14,C.red,0,0,0,1.8],
  ],
  turbine:[['h',0,-.3,0,.8,.9,.8,C.steel],['c',0,.2,0,.62,.14,.62,C.bone],['k',0,1.35,0,.24,2.3,.24,C.bone],['c',0,.62,0,.24,.12,.24,C.orange]],
  kiln:[
    ['b',0,-.35,0,1.8,1,1.8,C.steel],['k',-.12,.7,0,1.5,1.2,1.5,C.clay],['c',-.12,1.28,0,.8,.1,.8,C.dark],['c',-.12,.5,0,1.42,.1,1.42,C.bone],
    ['b',-.12,.48,.69,.44,.44,.14,C.dark],['b',-.12,.46,.75,.3,.28,.06,C.glow,0,0,0,2],
    ['c',.66,.9,-.5,.24,1.9,.24,C.bone],['c',.66,1.7,-.5,.27,.16,.27,C.orange],['b',.62,.32,.42,.4,.4,.7,C.pale],
  ],
  wall:[['b',0,.35,0,1,2.5,.98,C.pale],['b',0,1.63,0,1.04,.16,1.03,C.bone],['b',0,1.1,0,1.03,.08,1.01,C.clay],['b',0,.62,0,1.03,.05,1.01,C.clay]],
  depot:[
    ['b',0,-.35,0,1.9,1,1.9,C.steel],['b',0,.18,0,1.96,.1,1.96,C.bone],['b',-.45,.5,-.55,.9,.6,.7,C.bone],['b',-.45,.83,-.55,.94,.08,.74,C.orange],
    ['c',.45,.26,.4,.74,.06,.74,C.dark],['t',.45,.3,.4,.8,.8,.5,C.orange,PI/2],['c',-.45,.26,.4,.74,.06,.74,C.dark],['t',-.45,.3,.4,.8,.8,.5,C.orange,PI/2],
    ['b',.5,.45,-.55,.7,.5,.6,C.steel],['b',.5,.72,-.55,.6,.06,.5,C.clay],['b',.85,1,-.85,.05,1.6,.05,C.steel],['b',.85,1.8,-.85,.12,.1,.12,C.water,0,0,0,1.6],
  ],
  relay:[['h',0,-.3,0,.5,.9,.5,C.steel],['k',0,1,0,.16,1.9,.16,C.bone],['b',0,1.75,0,.62,.07,.07,C.steel],['b',0,1.75,0,.07,.07,.62,C.steel],['d',0,2.05,0,.24,.24,.24,C.water,0,0,0,1.5]],
  condenser:[...legs(.28,.6),['h',0,-.35,0,.7,.7,.7,C.steel],['c',0,.42,0,.5,.44,.5,C.water],['c',0,.67,0,.62,.08,.62,C.bone],
    ...[0,1,2,3,4].map(i=>['b',(i-2)*.16,1.08,0,.05,.75,.78,i%2?C.pale:C.bone]),['b',0,1.48,0,.82,.07,.84,C.steel]],
  irrigator:[['h',0,-.3,0,.64,.8,.64,C.steel],['c',0,.14,0,.5,.12,.5,C.bone],['c',0,.32,0,.18,.3,.18,C.water],['b',0,.5,0,1.1,.06,.09,C.steel],['b',.5,.45,0,.09,.1,.13,C.water],['b',-.5,.45,0,.09,.1,.13,C.water]],
  solar:[['c',0,-.1,0,.14,.6,.14,C.steel],['b',0,.3,0,.94,.06,.86,C.bone,-.32],['b',0,.34,.0,.86,.04,.78,C.cell,-.32],['b',0,.365,0,.03,.03,.78,C.pale,-.32],['b',0,.365,0,.86,.03,.03,C.pale,-.32]],
  battery:[['b',0,-.3,0,.86,.8,.86,C.steel],...[-.2,.2].flatMap(x=>[-.2,.2].map(z=>['c',x,.42,z,.32,.66,.32,C.bone])),['b',0,.48,0,.82,.08,.82,C.orange],['b',0,.8,0,.6,.08,.6,C.steel],['b',0,.86,0,.3,.05,.3,C.water,0,0,0,1.5]],
  habitat:[
    ['c',0,-.35,0,1.94,1,1.94,C.pale],['s',0,.12,0,1.84,2,1.84,C.bone],['t',0,.2,0,2.16,2.16,.9,C.clay,PI/2],
    ['s',-.6,.12,.62,.8,1,.8,C.pale],['s',.66,.12,.58,.7,.84,.7,C.pale],
    ['b',0,.4,.9,.36,.6,.24,C.bark],['b',.62,.68,.52,.24,.2,.24,C.glow,0,.8,0,1.6],['b',-.78,.7,-.1,.16,.2,.3,C.glow,0,0,0,1.6],
    ['c',0,1.16,0,.34,.2,.34,C.orange],['s',0,1.22,0,.3,.3,.3,C.glass],
  ],
  moon:[...[-5,-4,-3,-2,-1,0,1,2,3,4,5].map(i=>{const a=i*PI/11;return ['j',sin(a)*.82,.06,-cos(a)*.82+.12,.46-Math.abs(i)*.02,.5-Math.abs(i)*.045,.4,i%2?0xa8683a:0xb87642,0,-a,0]}),['c',0,-.06,.05,1.5,.1,1.4,0x6e4527]],
  fence:[['b',-.44,.42,0,.08,1.5,.08,C.bark],['b',.44,.42,0,.08,1.5,.08,C.bark],['b',0,.92,0,1,.05,.07,C.bark],['b',0,.42,0,1,.05,.07,C.bark],...[0,1,2,3,4,5].map(i=>['n',-.36+i*.145,.52+(i%2)*.06,(i%2-.5)*.07,.1,1.15,.05,i%2?0xcaa45c:0xb48d49,0,0,(i%3-1)*.09])],
  straw:[...[-.46,0].flatMap(o=>[['b',o,.05,0,.07,.22,1,0xd8b765],['b',0,.05,o,1,.22,.07,0xc9a553]]),...[0,1,2,3].map(i=>['n',i%2?-.23:.24,.12,i<2?-.23:.25,.1,.2,.1,0xe0c275,.3,i])],
  sifter:[['h',0,-.3,0,.7,.8,.7,C.steel],['c',0,.62,0,.6,.9,.6,C.steel,0,0,0],['t',0,.4,0,.82,.82,.8,C.orange,PI/2],['t',0,.72,0,.82,.82,.8,C.bone,PI/2],['k',0,1.24,0,.86,.36,.86,C.bone,PI],['b',.38,.16,.28,.34,.3,.34,C.pale],['b',.38,.33,.28,.22,.08,.22,C.steel]],
  study:[['b',0,-.35,0,1.86,1,1.86,C.pale],['b',-.2,.6,0,1.2,.95,1.5,C.bone],['b',-.2,1.1,0,1.3,.08,1.6,C.clay],['b',.62,.4,0,.5,.06,1.5,C.orange],['c',.8,.24,-.62,.07,.4,.07,C.bark],['c',.8,.24,.62,.07,.4,.07,C.bark],
    ['b',.42,.58,-.4,.05,.4,.32,C.glow,0,0,0,1.6],['b',.42,.58,.4,.05,.4,.32,C.glow,0,0,0,1.6],['s',-.25,1.13,-.25,.8,.8,.8,C.steel],['c',.0,1.5,-.1,.16,.7,.16,C.water,.7,0,-.6]],
  drill:[['b',0,-.35,0,1.8,1,1.8,C.steel],['b',0,.18,0,1.86,.08,1.86,C.bone],...[[-.6,-.6],[.6,-.6],[-.6,.6],[.6,.6]].map(([x,z])=>['b',x*.62,1.2,z*.62,.09,2.15,.09,C.bone,z*.36,0,-x*.36]),
    ['c',0,1,0,.14,2.2,.14,C.steel],['b',0,2.2,0,.5,.24,.5,C.orange],['c',.55,.45,.5,.5,.5,.5,C.water],['c',.55,.72,.5,.54,.06,.54,C.bone]],
  pave:[['b',0,-.2,0,.97,.5,.97,C.pale]],
  plant:[...[0,1,2,3,4].map(i=>['n',sin(i*2.4)*.16,.22,cos(i*2.4)*.16,.14,.5,.14,i%2?C.leaf:C.deep,cos(i*2.4)*.4,0,-sin(i*2.4)*.4])],
}
export const MODELS = {
  rotor:bake([['c',0,0,.12,.2,.2,.2,C.orange,PI/2],...[0,1,2].map(i=>{const a=i*PI*2/3;return ['b',sin(a)*.62,cos(a)*.62,.12,.13,1.15,.04,C.bone,0,0,-a]})]),
  drone:bake([['b',0,0,0,.42,.13,.3,C.bone],['b',.16,.05,0,.14,.1,.2,C.glass],['b',-.05,.08,0,.16,.05,.31,C.orange],...[[-.2,-.24],[.2,-.24],[-.2,.24],[.2,.24]].map(([x,z])=>['c',x,.06,z,.25,.03,.25,C.dark])]),
  load:bake([['d',0,-.16,0,.3,.24,.3,C.clay]]),
  tuft:bake([0,1,2,3].map(i=>['n',sin(i*1.9)*.13,.15,cos(i*1.9)*.13,.09,.36,.09,i%2?0x8da24a:0x718f3c,cos(i*1.9)*.45,0,-sin(i*1.9)*.45])),
  bush:bake([['d',0,.2,0,.62,.46,.58,C.deep],['d',.19,.33,.1,.42,.38,.42,C.leaf],['d',-.17,.28,-.13,.42,.34,.4,0x597b35]]),
  tree:bake([['c',0,.55,0,.11,1.3,.11,C.bark,0,0,.08],['c',.14,1.05,.05,.07,.6,.07,C.bark,0,0,-.5],['d',0,1.42,0,1.4,.46,1.3,C.deep],['d',.34,1.6,.16,.95,.36,.9,C.leaf],['d',-.32,1.57,-.2,.85,.34,.85,0x5f8138]]),
  wreck:bake([
    ['b',0,-.05,0,1.5,.5,.8,C.rust,.1,0,.16],['b',.1,.3,0,.9,.3,.66,C.steel,.1,0,.2],
    ...[0,1,2,3].map(i=>['t',-.55+i*.36,.12,0,1.25-i*.14,1.35-i*.16,.7,i%2?C.rust:C.steel,.06,PI/2,.1]),['b',.8,.24,.2,.6,.05,.36,C.bone,.4,.4,.5],['b',-.7,.5,-.3,.05,1.1,.05,C.steel,.3,0,.4]]),
  rock:bake([['j',0,-.55,0,1.5,1.5,1.4,0x8f4f2c],['j',.05,.28,.02,1.36,.2,1.3,0xb8703f,0,.2],['j',.02,.46,0,1.42,.2,1.36,0x9c5932,0,.5],['j',-.04,.66,.03,1.18,.24,1.14,0xc27c48,0,.9]]),
  cistern:bake([['c',0,-.4,0,3,1.1,3,0x8d8171],['t',0,.18,0,3.3,3.3,2,0xb5a88f,PI/2],['c',0,.14,0,2.3,.06,2.3,C.dark],
    ...[0,1,2,3,4,5].map(i=>{const a=i*PI/3;return ['b',cos(a)*1.36,.55+(i%3)*.16,sin(a)*1.36,.26,1.2+(i%3)*.32,.36,0xa3967f,0,-a,.05]})]),
  pool:bake([['c',0,.2,0,2.25,.06,2.25,C.water,0,0,0,1.25]]),
  person:bake([['k',0,.17,0,.17,.34,.15,0xffffff],['d',0,.41,0,.14,.15,.14,0x8a5a3c],['s',0,.42,0,.17,.12,.17,C.bone]]),
  bird:bake([['n',.02,0,0,.07,.3,.06,0x3d322c,0,0,-PI/2],['b',-.02,.02,.13,.09,.015,.26,0x54463c,.15,-.5],['b',-.02,.02,-.13,.09,.015,.26,0x54463c,-.15,.5]]),
  // Driftray: rides the storm front along the dune crests
  ray:bake([['n',0,0,.62,.8,1.3,.14,0x9d5b3b,PI/2,0,0],['n',0,0,-.62,.8,1.3,.14,0x9d5b3b,-PI/2,0,0],['d',0,.03,0,1.5,.26,.66,0xb77750],['n',-1.15,0,0,.14,1.5,.08,0x7d4730,0,0,PI/2],['b',.55,.1,.13,.08,.06,.08,C.glow,0,0,0,1.4],['b',.55,.1,-.13,.08,.06,.08,C.glow,0,0,0,1.4]]),
  hull:bake([['b',0,.42,0,1.15,.24,.6,C.bone],['b',.5,.4,0,.32,.2,.56,C.bone,0,0,-.35],['b',.2,.62,0,.46,.22,.44,C.bone],['b',.38,.64,0,.16,.15,.38,C.glass,0,0,-.3],
    ['b',-.32,.57,0,.42,.12,.5,C.steel],['b',-.32,.65,.12,.36,.06,.1,C.orange],['b',-.32,.65,-.12,.36,.06,.1,C.orange],['b',0,.31,0,1.02,.12,.44,C.dark],
    ['b',.1,.43,.31,.7,.07,.02,C.orange],['b',.1,.43,-.31,.7,.07,.02,C.orange],['b',-.5,.98,.2,.03,.7,.03,C.steel],['b',-.5,1.34,.2,.06,.06,.06,C.red,0,0,0,1.8],
    ['b',.68,.42,.18,.04,.07,.1,C.glow,0,0,0,2],['b',.68,.42,-.18,.04,.07,.1,C.glow,0,0,0,2]]),
  wheel:bake([['c',0,0,0,.36,.17,.36,C.dark,PI/2],['c',0,0,0,.18,.19,.18,C.pale,PI/2],['b',0,0,0,.34,.08,.18,C.steel]]),
  arm:bake([['c',0,0,0,.22,.12,.22,C.steel],['b',.2,.08,0,.42,.08,.1,C.orange],['b',.43,.06,0,.1,.13,.15,C.dark],['b',.49,.06,0,.03,.08,.1,C.water,0,0,0,1.8]]),
}
export const KIND = Object.fromEntries(Object.entries(PARTS).map(([k,p])=>[k,bake(p)]))
