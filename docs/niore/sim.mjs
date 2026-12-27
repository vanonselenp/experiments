// N!ore simulation. No DOM or rendering: runs unchanged in Node for tests.
// Tiles are centred on integer coordinates. Heights are in tile widths.
export const W = 96, N = W*W, HOME = 48, UNIT = .1, REACH = 5.5, HZ = 60
const {sin, cos, PI, abs, max, min, floor, round, hypot, sqrt} = Math
const REPOSE = .72, SHADE = .27, LINK = 6.5
export const clamp = (v,a,b) => max(a,min(b,v))
const wrap = v => ((v%W)+W)%W
export const id = (x,y) => wrap(y)*W+wrap(x)

// size, cost [brick, metal, water, sand, straw], h: height that shades wind, bury: depth that
// stops it, solid: blocks the agent, use: power per second, secs: build time
export const KINDS = {
  core:      {name:'Hearth', size:3, cost:[0,0,0], h:1.6, bury:2, solid:1, use:0, secs:0, text:'The last solid ground. Shares power, water and materials with everything linked to it.'},
  turbine:   {name:'Turbine', size:1, cost:[8,6,0], h:.2, bury:1.4, solid:1, use:0, secs:2, text:'Turns wind into power. Surges in storms. Dunes and walls upwind weaken it.'},
  kiln:      {name:'Kiln', size:2, cost:[10,4,0], h:1.1, bury:.8, solid:1, use:1, secs:3, text:'Fires 2 sand into 1 brick. Needs power.'},
  wall:      {name:'Wall', size:1, cost:[2,0,0], h:1.7, bury:9, solid:1, use:0, secs:.35, text:'Stops sand until the drift reaches its top. Angled lines steer sand aside. Shelters what is behind.'},
  pave:      {name:'Paving', size:1, cost:[1,0,0], h:0, bury:9, solid:0, use:0, secs:.2, text:'Locks the ground. Sand skates across and rarely settles.'},
  depot:     {name:'Depot', size:2, cost:[12,8,0], h:.9, bury:.9, solid:1, use:.4, secs:4, text:'Two drones clear buried structures first, then gather sand and metal nearby.'},
  relay:     {name:'Relay', size:1, cost:[3,1,0], h:.1, bury:1.8, solid:1, use:0, secs:1, text:'Carries power and water 12 tiles. Everything else links across 6.'},
  condenser: {name:'Condenser', size:1, cost:[8,5,0], h:.8, bury:.7, solid:1, use:.5, secs:2.5, text:'Draws water from the air. Works twice as well at night.'},
  irrigator: {name:'Irrigator', size:1, cost:[8,3,0], h:.2, bury:.5, solid:0, use:.2, secs:2, text:'Sows and waters land within 4 tiles. Roots lock the sand in place.'},
  plant:     {name:'Saltbush', size:1, cost:[0,0,4], h:0, bury:9, solid:0, use:0, secs:.35, text:'A hardy seedling. Slow without an irrigator, but it survives. Plant lines to break the wind.'},
  solar:     {name:'Solar', size:1, cost:[5,4,0], h:.2, bury:.35, solid:0, use:0, secs:1.5, text:'Steady power by day. Dust storms dim it and a thin drift covers it.'},
  battery:   {name:'Cell', size:1, cost:[8,6,0], h:.6, bury:1, solid:1, use:0, secs:2, text:'Stores 80 power. Bank the storm for the calm.'},
  habitat:   {name:'Habitat', size:2, cost:[25,10,0], h:1.1, bury:.9, solid:1, use:.5, secs:6, text:'Home for four people. Needs water, power and 10 green tiles within 5. People tend plants nearby.'},
  moon:      {name:'Half-moon', size:2, cost:[0,0,0,20], h:0, bury:.7, solid:0, use:0, secs:2.5, text:'An earth bank that traps rain and lets it soak underground. Catches most beside bare, hard ground, where rain runs off.'},
  fence:     {name:'Fence', size:1, cost:[1,0,0,0,1], h:1, bury:9, solid:0, use:0, secs:.6, text:'Lets wind through and drops its sand. Crews raise it as the drift climbs, building a dune that stays put.'},
  straw:     {name:'Straw grid', size:1, cost:[0,0,0,0,1], h:0, bury:9, solid:0, use:0, secs:.25, text:'Pins loose sand at once and shelters seedlings. It rots, so plant before it goes or let crews relay it.'},
  sifter:    {name:'Sifter', size:1, cost:[8,5,0], h:.3, bury:1.1, solid:1, use:.3, secs:2, text:'Magnets pull metal from sand blowing past. Put it in open, sandy wind. Storms are its harvest.'},
  study:     {name:'Study', size:2, cost:[18,6,0], h:1.1, bury:.9, solid:1, use:.3, secs:5, text:'People living within 12 tiles turn what they see into ideas. More kinds of living land teach more.'},
  drill:     {name:'Drill', size:2, cost:[15,10,0], h:1, bury:.8, solid:1, use:1.5, secs:4, text:'Pumps groundwater from beneath it. When your stores are nearly full, it sends the surplus back down.'},
}
export const BUILD = ['turbine','kiln','depot','wall','pave','relay','condenser','irrigator','plant','moon','fence','straw','sifter','solar','battery','habitat','study','drill']
// Ideas come only from people. Each unlocks a structure or changes the work.
export const TECHS = {
  fence: {name:'Living fences', cost:5, text:'Unlock the Fence. Crews raise it as sand climbs.'},
  straw: {name:'Straw grids', cost:5, text:'Unlock the Straw grid. Holds loose sand while plants take root.'},
  sifter:{name:'Magnet sifting', cost:8, text:'Unlock the Sifter. Metal from the wind, without wrecks.'},
  crews: {name:'Shared work', cost:14, text:'Crews travel and work half as fast again, and keep working in storms.'},
  weave: {name:'Tight weave', cost:10, text:'Straw grids last twice as long.'},
}
export function learn(g,k){
  if(g.techs.includes(k)||g.res.ideas<TECHS[k].cost)return false
  g.res.ideas-=TECHS[k].cost;g.techs.push(k);return true
}
export const GOALS = [
  {text:'Drive into the dunes and stand still to scoop 20 sand', now:g=>[g.stats.scooped,20], gives:['turbine','kiln']},
  {text:'Raise a turbine and a kiln. Fire 10 brick', now:g=>[count(g,'turbine')?g.stats.brick:min(9,g.stats.brick),10], gives:['wall','pave','depot']},
  {text:'Build a depot so drones can dig for you', now:g=>[count(g,'depot'),1], gives:['condenser','irrigator','plant','relay']},
  {text:'Condense water and irrigate. Grow 20 green tiles', now:g=>[g.greens,20], gives:['moon','solar','battery','habitat']},
  {text:'Build a habitat beside the green. Welcome 4 people', now:g=>[g.people,4], gives:['study','drill']},
  {text:'Build a Study near homes, then learn a technique', now:g=>[g.techs.length,1], gives:[]},
  {text:'Run relays to an Old Cistern and clear its sand', now:g=>[awake(g),1], gives:[]},
  {text:'Wake all three cisterns', now:g=>[awake(g),3], gives:[]},
  {text:'Bring the land back: 12 people', now:g=>[g.people,12], gives:[]},
  {text:'Bring the land back: 400 green tiles', now:g=>[g.greens,400], gives:[]},
]
export const count = (g,k) => g.buildings.reduce((n,b)=>n+(b.k===k),0)
export const awake = g => g.cisterns.reduce((n,c)=>n+(c.on?1:0),0)
export const unlocked = g => GOALS.slice(0,g.goal).flatMap(x=>x.gives).concat(g.techs.filter(k=>KINDS[k]))
export const mid = b => { const o=(KINDS[b.k].size-1)/2; return [b.x+o,b.y+o] }
export function tiles(k,x,y){
  const s=KINDS[k].size,out=[]
  for(let j=0;j<s;j++)for(let i=0;i<s;i++)out.push(id(x+i,y+j))
  return out
}
export const height = (g,i) => g.floor[i]+g.sand[i]
export function rnd(g){
  let t=g.seed=(g.seed+0x6D2B79F5)|0
  t=Math.imul(t^t>>>15,1|t);t=t+Math.imul(t^t>>>7,61|t)^t
  return ((t^t>>>14)>>>0)/4294967296
}
const say = (g,type,msg,x,y) => { g.events.push({type,msg,x,y}); if(g.events.length>60)g.events.shift() }

// ───────────── Sand ─────────────
// h plus whatever stands on the tile: this is what wind feels
function top(g,i){
  const o=g.occ[i]
  let h=g.sand[i]
  if(o>0)h=max(h,KINDS[g.byId.get(o).k].h)
  return g.floor[i]+h+g.green[i]*.8
}
export function shaded(g,i,lift=0){
  const x=i%W,y=floor(i/W),h=height(g,i)+lift
  for(let d=1;d<=9;d++){
    const j=id(round(x-g.wx*d),round(y-g.wy*d))
    if(j!==i&&top(g,j)-h>d*SHADE)return true
  }
  return false
}
// Walls and cliffs stop anything travelling below their top
function blocks(g,j,h){
  const o=g.occ[j]
  if(o===-1)return true
  return o>0&&g.byId.get(o).k==='wall'&&g.floor[j]+KINDS.wall.h-.25>h
}
const SIDES=[1,0,-1,0,0,1,0,-1]
export function slump(g,i,depth=0){
  if(depth>7||g.sand[i]<=0)return
  const x=i%W,y=floor(i/W),s=g.seed&3
  for(let n=0;n<4;n++){
    const k=(n+s&3)*2,j=id(x+SIDES[k],y+SIDES[k+1]),h=height(g,i),d=h-height(g,j)
    if(d<=REPOSE||blocks(g,j,h))continue
    const m=min(g.sand[i],(d-REPOSE)/2)
    if(m<.002)continue
    g.sand[i]-=m;g.sand[j]+=m
    slump(g,j,depth+1)
  }
}
function settle(g,i){
  const x=i%W,y=floor(i/W)
  for(let k=0;k<8;k+=2)slump(g,id(x+SIDES[k],y+SIDES[k+1]))
}
const THIN=1.2, CREST=3
const kindAt=(g,i)=>g.occ[i]>0?g.byId.get(g.occ[i]).k:''
export function blow(g,i){
  const s=g.sand[i]
  if(s<=.001||rnd(g)<g.green[i]*1.3||shaded(g,i))return
  // Thin sand clings to the ground, so storms never quite strip the map
  if(s<THIN&&rnd(g)<1-s/THIN||g.straw[i]>0&&rnd(g)<.95||g.occ[i]>0&&kindAt(g,i)==='fence'&&rnd(g)<.92)return
  const m=min(UNIT,g.sand[i])
  g.sand[i]-=m
  let x=i%W,y=floor(i/W),c=i
  for(let hop=0;hop<30;hop++){
    const j1=(rnd(g)-.5)*.5
    let nx=x+g.wx-g.wy*j1,ny=y+g.wy+g.wx*j1,j=id(round(nx),round(ny))
    if(j!==c&&blocks(g,j,height(g,c))){
      // Slide along the obstruction when it has an open shoulder
      const side=rnd(g)<.5?1:-1
      let open=false
      for(const s of [side,-side]){
        const sx=x+g.wx*.5-g.wy*s,sy=y+g.wy*.5+g.wx*s,k=id(round(sx),round(sy))
        if(k!==c&&!blocks(g,k,height(g,c))&&rnd(g)<.6){nx=sx;ny=sy;j=k;open=true;break}
      }
      if(!open)break
    }
    x=nx;y=ny;c=j
    const hard=(g.paved[c]||g.occ[c]>0)&&g.sand[c]<.3
    const k=kindAt(g,c)
    if(k==='sifter')g.byId.get(g.occ[c]).sift=(g.byId.get(g.occ[c]).sift||0)+m
    // Wind strips the tallest crests, which keeps a few dunes from hoarding all the sand
    const p=k==='fence'&&g.sand[c]<.85?.65:!g.occ[c]&&height(g,c)>CREST?.1:shaded(g,c)?.8:g.straw[c]>0?.6:g.green[c]>.25?.45:hard?.03:g.sand[c]>0?.42:.25
    if(rnd(g)<p)break
  }
  g.sand[c]+=m
  slump(g,c);settle(g,i)
}
function drift(g,dt){
  // Movement grows steeply with speed: calm creeps, storms run
  g.gust+=N*(.035+.95*max(0,g.wind-.3)**2)*dt*(g.wind/.35)
  while(g.gust>=1){g.gust--;blow(g,floor(rnd(g)*N))}
  // Everything taken returns on the upwind horizon. The desert is not a mine to exhaust.
  if(g.debt>=UNIT&&rnd(g)<dt*20*g.wind){
    const off=(rnd(g)-.5)*W
    const i=id(round(HOME-g.wx*46-g.wy*off),round(HOME-g.wy*46+g.wx*off))
    if(!g.occ[i]){g.sand[i]+=UNIT;g.debt-=UNIT;slump(g,i)}
  }
}
export const mass = g => { let m=g.debt;for(let i=0;i<N;i++)m+=g.floor[i]-g.rock[i]+g.sand[i];return m }
// Hold the ground at its present height
function lock(g,ids){
  const h=ids.reduce((s,i)=>s+height(g,i),0)/ids.length
  // Level first, keeping each tile above bedrock
  let extra=0
  for(const i of ids){g.floor[i]=max(h,g.rock[i]);extra+=max(0,g.rock[i]-h);g.sand[i]=0}
  if(extra)g.debt-=extra
}
function loosen(g,i){
  if(g.paved[i]||g.occ[i]>0||g.occ[i]===-3)return
  g.sand[i]+=g.floor[i]-g.rock[i];g.floor[i]=g.rock[i];slump(g,i)
}
function take(g,i,units){
  const m=min(g.sand[i],units*UNIT)
  g.sand[i]-=m;g.debt+=m
  settle(g,i)
  return m/UNIT
}

// ───────────── World ─────────────
export function create(seed=7){
  const g={v:1,seed,t:0,frame:0,gust:0,debt:0,next:1,goal:0,won:false,
    floor:new Float32Array(N),sand:new Float32Array(N),rock:new Float32Array(N),green:new Float32Array(N),straw:new Float32Array(N),aqua:new Float32Array(N).fill(.32),
    paved:new Uint8Array(N),wrecks:[],cisterns:[],buildings:[],plans:[],drones:[],crews:[],techs:[],events:[],
    agent:{x:HOME,y:HOME+3,vx:0,vy:0,a:0,ix:0,iy:0,idle:0,act:null,stuck:0},
    res:{sand:0,brick:42,metal:32,water:30,power:20,straw:0,ideas:0},table:32,rain:0,
    wind:.35,wa:.5,wx:1,wy:0,storm:{n:1,at:170,dur:32,a:.9,power:.95},
    greens:0,people:0,flow:{made:0,used:0,sat:1,water:0},stats:{scooped:0,brick:0,storms:0,rains:0,raised:0,sifted:0,soaked:0}}
  turn(g)
  const put=(x,y,r)=>{for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++)yield_(x+i,y+j,hypot(i,j))}
  let yield_
  // Mesas: permanent cover from the wind
  const mesa=[]
  for(let tries=0;tries<400&&mesa.length<17;tries++){
    const x=4+floor(rnd(g)*(W-8)),y=4+floor(rnd(g)*(W-8)),d=hypot(x-HOME,y-HOME)
    if(d<12||mesa.some(m=>hypot(m[0]-x,m[1]-y)<11))continue
    const r=1+floor(rnd(g)*2.6),h=2.1+rnd(g)*1.6
    mesa.push([x,y])
    yield_=(a,b,q)=>{if(q<r+.4-rnd(g)*.9)g.rock[id(a,b)]=h*(1-q*.09)}
    put(x,y,r)
  }
  for(const [a,d] of [[-.75,23],[1.5,30],[3.5,36]]){
    const x=round(HOME+cos(a)*d),y=round(HOME+sin(a)*d)
    yield_=(p,q)=>g.rock[id(p,q)]=0
    put(x,y,4)
    yield_=(p,q)=>g.rock[id(p,q)]=.5
    put(x,y,1)
    g.cisterns.push({x,y,on:false,woke:false,linked:false})
  }
  yield_=(x,y)=>{const i=id(x,y);g.rock[i]=1.25;g.paved[i]=1}
  put(HOME,HOME,4)
  for(let i=0;i<N;i++)g.floor[i]=g.rock[i]
  index(g)
  const X=2*PI/W
  for(let i=0;i<N;i++){
    if(g.paved[i])continue
    const x=(i%W)*X,y=floor(i/W)*X
    const ph=9*x+3*y+.9*sin(3*y+x)+.7*sin(5*y-2*x)
    g.sand[i]=max(0,.95+1.5*(.5+.5*sin(ph))**1.6*(.75+.45*sin(4*y-2*x+1))+rnd(g)*.12+(g.rock[i]>1.5?-9:0))
  }
  // Let real wind carve the painted dunes before anyone arrives
  g.buildings.push({id:g.next++,k:'core',x:HOME-1,y:HOME-1,eff:1,ok:1});index(g)
  for(let n=0;n<N*22;n++)blow(g,floor(rnd(g)*N))
  for(let y=-6;y<=6;y++)for(let x=-6;x<=6;x++){
    const i=id(HOME+x,HOME+y);if(max(abs(x),abs(y))<=4)g.sand[i]=0;else g.sand[i]=min(g.sand[i],1.2)}
  // The first two are easy finds
  wreck(g,HOME+7,HOME+3,45);wreck(g,HOME-8,HOME-2,45)
  for(let tries=0;tries<300&&g.wrecks.length<20;tries++)scatter(g,9)
  index(g);link(g);census(g)
  return g
}
function wreck(g,x,y,metal){
  const i=id(x,y)
  if(g.occ[i])return false
  g.wrecks.push({x,y,metal,full:metal,s:floor(rnd(g)*1e4)})
  g.occ[i]=-2
  return true
}
function scatter(g,near){
  const x=5+floor(rnd(g)*(W-10)),y=5+floor(rnd(g)*(W-10)),i=id(x,y)
  if(hypot(x-HOME,y-HOME)<near||g.occ[i]||g.green[i]>.1||g.paved[i]||g.wrecks.some(w=>hypot(w.x-x,w.y-y)<7)||
    g.plans.some(p=>tiles(p.k,p.x,p.y).includes(i)))return null
  return wreck(g,x,y,30+floor(rnd(g)*30))&&g.wrecks.at(-1)
}
export function index(g){
  g.occ=new Int32Array(N);g.byId=new Map()
  for(let i=0;i<N;i++)if(g.rock[i]>1.5)g.occ[i]=-1
  for(const w of g.wrecks)g.occ[id(w.x,w.y)]=-2
  for(const c of g.cisterns)for(let y=-1;y<=1;y++)for(let x=-1;x<=1;x++)g.occ[id(c.x+x,c.y+y)]=-3
  for(const b of g.buildings){g.byId.set(b.id,b);for(const i of tiles(b.k,b.x,b.y))g.occ[i]=b.id}
}
// Breadth-first from the hearth, so links always read as a path home
const PASSIVE=['wall','fence','moon']
export function link(g){
  const nodes=g.buildings.filter(b=>!PASSIVE.includes(b.k)&&b.k!=='core').map(b=>({b,p:mid(b),r:b.k==='relay'?12:LINK}))
    .concat(g.cisterns.map(c=>({c,p:[c.x,c.y],r:c.on?12:LINK})))
  for(const b of g.buildings)if(PASSIVE.includes(b.k))b.linked=true
  for(const n of nodes)if(n.b)n.b.linked=false;else n.c.linked=false
  g.links=[]
  const core=g.buildings[0];core.linked=true
  const open=[{b:core,p:mid(core),r:LINK+1.5}],left=new Set(nodes)
  while(open.length){
    const a=open.shift()
    if(a.c&&!a.c.on)continue
    for(const n of [...left].sort((p,q)=>hypot(p.p[0]-a.p[0],p.p[1]-a.p[1])-hypot(q.p[0]-a.p[0],q.p[1]-a.p[1]))){
      if(hypot(n.p[0]-a.p[0],n.p[1]-a.p[1])>max(a.r,n.r))continue
      left.delete(n);open.push(n)
      if(n.b)n.b.linked=true;else n.c.linked=true
      g.links.push([a.p[0],a.p[1],a.b?.k||'cistern',n.p[0],n.p[1],n.b?.k||'cistern'])
    }
  }
  g.rev=(g.rev||0)+1
}
export function census(g){
  let n=0,w=0
  for(let i=0;i<N;i++){n+=g.green[i]>=.5;w+=g.aqua[i]}
  g.greens=n;g.table=w/N*100
}

// ───────────── Building ─────────────
export function why(g,k,x,y,ignore=null){
  const s=KINDS[k].size
  if(x<3||y<3||x+s>W-3||y+s>W-3)return 'Too far into the desert'
  for(const i of tiles(k,x,y)){
    const o=g.occ[i]
    if(o===-1)return 'Solid rock'
    if(o===-2)return 'Salvage the wreck first'
    if(o===-3)return 'Old Cistern'
    if(o>0)return 'Occupied'
    if(k==='straw'&&(g.paved[i]||g.straw[i]>.4))return g.paved[i]?'Straw needs open sand':'Already covered'
    if(k==='pave'&&g.paved[i])return 'Already paved'
    if(k==='plant'&&g.paved[i])return 'Plants need open ground'
    if(k==='plant'&&g.green[i]>.04)return 'Already growing'
    for(const p of g.plans)if(p!==ignore&&tiles(p.k,p.x,p.y).includes(i))return 'Already planned'
  }
  return ''
}
export function plan(g,k,x,y){
  if(why(g,k,x,y))return false
  g.plans.push({k,x,y,p:0,paid:false});return true
}
export const afford = (g,k) => { const c=KINDS[k].cost,r=g.res;return r.brick>=c[0]&&r.metal>=c[1]&&r.water>=c[2]&&r.sand>=(c[3]||0)&&r.straw>=(c[4]||0) }
const pay = (g,k,s) => { const c=KINDS[k].cost,r=g.res;r.brick+=c[0]*s;r.metal+=c[1]*s;r.water+=c[2]*s;r.sand+=(c[3]||0)*s;r.straw+=(c[4]||0)*s }
export function erase(g,x,y){
  const i=id(x,y),n=g.plans.findIndex(p=>tiles(p.k,p.x,p.y).includes(i))
  if(n>=0){if(g.plans[n].paid)pay(g,g.plans[n].k,1);g.plans.splice(n,1);return true}
  const b=g.occ[i]>0&&g.byId.get(g.occ[i])
  if(b){
    if(b.k==='core')return false
    pay(g,b.k,1)
    g.buildings.splice(g.buildings.indexOf(b),1);g.drones=g.drones.filter(d=>d.home!==b.id);g.crews=g.crews.filter(c=>c.home!==b.id)
    index(g);for(const j of tiles(b.k,b.x,b.y))loosen(g,j)
    link(g);return true
  }
  if(g.straw[i]>0){g.straw[i]=0;return true}
  if(g.paved[i]&&g.rock[i]<1){g.paved[i]=0;pay(g,'pave',1);loosen(g,i);g.rev++;return true}
  return false
}
function finish(g,p){
  const ids=tiles(p.k,p.x,p.y)
  if(p.k==='straw'){g.straw[ids[0]]=1;say(g,'built','straw',p.x,p.y);return}
  lock(g,ids);for(const i of ids)g.straw[i]=0
  if(p.k==='plant'){g.green[ids[0]]=.12}
  else {
    for(const i of ids)g.green[i]=0
    if(p.k==='pave')g.paved[ids[0]]=1
    else {
      const b={id:g.next++,k:p.k,x:p.x,y:p.y,eff:1,ok:0,note:''}
      if(p.k==='habitat')b.folk=0
      if(p.k==='moon')b.pool=0
      if(p.k==='fence')b.lvl=0
      g.buildings.push(b)
      if(p.k==='depot')for(let n=0;n<2;n++){const [x,y]=mid(b);g.drones.push({home:b.id,n,x,y,s:'rest',t:n*.7,load:0,what:'sand'})}
      index(g)
    }
  }
  for(const i of ids)settle(g,i)
  link(g)
  say(g,'built',p.k,p.x,p.y)
}

// ───────────── Agent ─────────────
// Drifts can bury a structure deeply enough to drive over it
function closed(g,i,from){
  const o=g.occ[i]
  if(o<=0)return o===-1
  const k=KINDS[g.byId.get(o).k]
  return !!k.solid&&g.floor[i]+max(k.h,1)-.3>from
}
const solid=(g,x,y,from)=>closed(g,id(round(x),round(y)),from)
// Breadth-first path around anything solid. Returns the next point to steer for.
export function route(g,x,y,tx,ty,stop=0){
  const start=id(round(x),round(y)),goal=[round(tx),round(ty)]
  const from=new Int32Array(N).fill(-1),q=[start];from[start]=start
  let best=start,bd=1e9
  for(let n=0;n<q.length;n++){
    const i=q[n],cx=i%W,cy=floor(i/W),h=height(g,i),wall=j=>closed(g,j,h),d=hypot(cx-goal[0],cy-goal[1])
    if(d<bd){bd=d;best=i}
    if(d<=stop)break
    for(let k=0;k<8;k++){
      const dx=[1,-1,0,0,1,1,-1,-1][k],dy=[0,0,1,-1,1,-1,1,-1][k],nx=cx+dx,ny=cy+dy
      if(nx<3||ny<3||nx>W-4||ny>W-4)continue
      const j=id(nx,ny)
      if(from[j]>=0||wall(j)||k>3&&(wall(id(nx,cy))||wall(id(cx,ny))))continue
      from[j]=i;q.push(j)
    }
  }
  while(from[best]!==start&&best!==start)best=from[best]
  return best===start?null:[best%W,floor(best/W)]
}
function move(g,dt){
  const a=g.agent
  let ix=a.ix,iy=a.iy,len=hypot(ix,iy)
  if(len>1){ix/=len;iy/=len;len=1}
  a.auto=false
  if(len<.08){
    ix=iy=0
    a.idle+=dt
    // Left alone, the agent carries out the plans
    if(a.idle>.45&&!a.busy){
      const p=nearest(g,a)
      if(p&&p.d>REACH-.3&&a.stuck<1.5){
        if(!a.way||hypot(a.way[0]-a.x,a.way[1]-a.y)<.2||g.frame%30===0)a.way=route(g,a.x,a.y,p.x,p.y,REACH-1)
        if(a.way){const d=hypot(a.way[0]-a.x,a.way[1]-a.y)||1;ix=(a.way[0]-a.x)/d;iy=(a.way[1]-a.y)/d;a.auto=true}
      }
    }
  } else {a.idle=0;a.stuck=0;a.way=null}
  const i=id(round(a.x),round(a.y)),h=height(g,i)
  const speed=(g.paved[i]&&g.sand[i]<.3?7.2:g.green[i]>.4?6.4:5.4)*(1-.18*max(0,g.wind-.6)*max(0,-(ix*g.wx+iy*g.wy)))
  const ease=1-Math.exp(-dt*11)
  a.vx+=(ix*speed-a.vx)*ease;a.vy+=(iy*speed-a.vy)*ease
  const r=.34,ox=a.x,oy=a.y
  // Sand can lower the hull into a wall. An existing overlap never prevents leaving.
  const free=(x,y)=>{
    for(let k=0;k<4;k++){
      const p=k&1?r:-r,q=k&2?r:-r
      if(solid(g,x+p,y+q,h)&&!solid(g,a.x+p,a.y+q,h))return false
    }
    return true
  }
  const nx=clamp(a.x+a.vx*dt,3,W-4),ny=clamp(a.y+a.vy*dt,3,W-4)
  if(free(nx,a.y))a.x=nx;else a.vx=0
  if(free(a.x,ny))a.y=ny;else a.vy=0
  const v=hypot(a.vx,a.vy)
  if(a.auto)a.stuck=hypot(a.x-ox,a.y-oy)<dt?a.stuck+dt:0
  else if(a.stuck>=1.5&&(a.stuck+=dt)>6)a.stuck=0
  if(v>.4){
    const want=Math.atan2(a.vy,a.vx),d=Math.atan2(sin(want-a.a),cos(want-a.a))
    a.a=(a.a+d*(1-Math.exp(-dt*10)))%(2*PI)
  }
}
function nearest(g,a){
  let best=null
  for(const p of g.plans){
    if(!p.paid&&!afford(g,p.k))continue
    const [x,y]=mid(p),d=hypot(x-a.x,y-a.y)
    if(!best||d<best.d)best={p,x,y,d}
  }
  return best
}
export function caps(g){
  const d=count(g,'depot'),w=count(g,'condenser')+count(g,'drill')+awake(g)
  return {straw:60+30*count(g,'habitat'),ideas:99,sand:160+100*d,brick:200+100*d,metal:160+80*d,water:100+50*w,power:40+80*count(g,'battery')}
}
function work(g,dt){
  const a=g.agent;a.act=null
  const near=nearest(g,a)
  if(near&&near.d<=REACH){
    const p=near.p
    if(!p.paid){pay(g,p.k,-1);p.paid=true}
    p.p+=dt/KINDS[p.k].secs
    a.busy=false;a.act={x:near.x,y:near.y,s:'build'}
    if(p.p>=1){g.plans.splice(g.plans.indexOf(p),1);finish(g,p)}
    return
  }
  a.busy=false
  if(a.idle<.25||a.auto)return
  const cap=caps(g)
  if(g.res.metal<cap.metal)for(const w of g.wrecks)if(hypot(w.x-a.x,w.y-a.y)<2.6){
    salvage(g,w,4*dt);a.act={x:w.x,y:w.y,s:'cut'};return
  }
  let best=-1,score=0
  const full=g.res.sand>=cap.sand,ax=round(a.x),ay=round(a.y)
  for(let y=-3;y<=3;y++)for(let x=-3;x<=3;x++){
    const d=hypot(x,y);if(d>3.2)continue
    const i=id(ax+x,ay+y),s=g.sand[i],o=g.occ[i]
    if(s<.04||o===-1)continue
    if(o>0&&kindAt(g,i)==='fence'||g.straw[i]>0)continue
    const own=o>0||o===-3||g.paved[i]||g.green[i]>.1,care=own&&s>.12
    if(own&&!care)continue
    const v=care?6+s:full?0:.2+height(g,i)-d*.12
    if(v>score){score=v;best=i}
  }
  // Finish a rescue before leaving for the next plan
  a.busy=score>=6.2
  if(best>=0){
    const n=take(g,best,8*dt)
    g.stats.scooped+=n;g.res.sand=min(cap.sand,g.res.sand+n)
    a.act={x:best%W,y:floor(best/W),s:'dig'}
  }
}
function salvage(g,w,n){
  n=min(n,w.metal);w.metal-=n
  g.res.metal=min(caps(g).metal,g.res.metal+n)
  if(w.metal<=.01){g.wrecks.splice(g.wrecks.indexOf(w),1);g.occ[id(w.x,w.y)]=0;say(g,'spent','',w.x,w.y)}
  return n
}

// ───────────── Drones ─────────────
function errand(g,d,b){
  const [cx,cy]=mid(b),cap=caps(g),R=9,full=g.res.sand>=cap.sand
  let best=null,score=.05
  for(let y=-R;y<=R;y++)for(let x=-R;x<=R;x++){
    const q=hypot(x,y);if(q>R)continue
    const tx=round(cx)+x,ty=round(cy)+y,i=id(tx,ty),s=g.sand[i],o=g.occ[i]
    if(o===-1||s<.1&&o!==-2||g.straw[i]>0||o>0&&kindAt(g,i)==='fence')continue
    let v=0
    if(o===-2)v=g.res.metal<cap.metal?(d.n?2.2:5)-q*.03:0
    else if((o>0&&!['wall','fence'].includes(kindAt(g,i)))||o===-3)v=s>.15?10+s*3:0
    else if(g.green[i]>.1)v=s>.3?6+s:0
    else if(g.paved[i])v=s>.15?4+s:0
    else if(!full)v=.5+height(g,i)*.8-q*.09
    v*=.85+rnd(g)*.3
    if(v>score){score=v;best=[tx,ty,o===-2?'metal':'sand']}
  }
  return best
}
function fly(g,dt){
  for(const d of g.drones){
    const b=g.byId.get(d.home),[hx,hy]=mid(b)
    const pace=b.ok?max(.25,b.eff*g.flow.sat):0
    if(d.s==='rest'){
      d.x+=(hx+(d.n?.45:-.45)-d.x)*min(1,dt*5);d.y+=(hy-d.y)*min(1,dt*5)
      d.t-=dt*pace
      if(d.t<=0){const e=errand(g,d,b);if(e){[d.tx,d.ty,d.what]=e;d.s='go'}else d.t=1}
      continue
    }
    if(d.s==='dig'){
      d.t-=dt*pace
      if(d.t<=0){
        const i=id(d.tx,d.ty)
        if(d.what==='metal'){const w=g.wrecks.find(w=>w.x===d.tx&&w.y===d.ty);d.load=w?min(5,w.metal):0;if(w){w.metal-=d.load;if(w.metal<=.01){g.wrecks.splice(g.wrecks.indexOf(w),1);g.occ[i]=0;say(g,'spent','',w.x,w.y)}}}
        else d.load=take(g,i,8)
        d.s='back'
      }
      continue
    }
    const tx=d.s==='go'?d.tx:hx,ty=d.s==='go'?d.ty:hy,q=hypot(tx-d.x,ty-d.y),v=4.6*max(pace,.25)*dt
    if(q<=v+.1){
      if(d.s==='go'){d.s='dig';d.t=1.1}
      else {
        const cap=caps(g)
        g.res[d.what]=min(cap[d.what],g.res[d.what]+d.load);d.load=0;d.s='rest';d.t=.4
      }
    } else {d.x+=(tx-d.x)/q*v;d.y+=(ty-d.y)/q*v}
  }
}

// ───────────── Weather ─────────────
export const DAY = 180
export const daylight = g => clamp(.5+1.5*sin(((g.t+25)/DAY)*2*PI)+.45,0,1)
function turn(g){g.wx=cos(g.wa);g.wy=sin(g.wa)}
export function phase(g){
  const s=g.storm,t=g.t
  return t<s.at-25?'calm':t<s.at?'warning':'storm'
}
function weather(g,dt){
  const s=g.storm,t=g.t
  const calm=.34+.06*sin(t*.11)+.04*sin(t*.37)
  let want=calm
  if(t>s.at-25)want=calm+.16*(t-s.at+25)/25
  if(t>=s.at)want=s.power+.07*sin(t*1.7)
  g.wind+=(want-g.wind)*min(1,dt*(t>=s.at?.7:.35))
  const target=s.a+.12*sin(t*.05)
  g.wa+=Math.atan2(sin(target-g.wa),cos(target-g.wa))*min(1,dt*(t>s.at-25?.12:.014))
  turn(g)
  if(t>=s.at&&!s.hit){s.hit=1;say(g,'storm',`Storm ${s.n}`)}
  if(t>=s.at+s.dur){
    g.stats.storms++
    const n=s.n+1
    g.storm={n,at:t+100+rnd(g)*35,dur:min(55,30+n*3),a:s.a+(rnd(g)<.5?-1:1)*(.6+rnd(g)*1.5),power:min(1.2,.93+n*.025)}
    let found=0
    for(let k=0;k<30&&found<2;k++)if(scatter(g,8))found++
    say(g,'calm','The wind eases. The dunes have uncovered new wrecks.')
    if(g.greens>=80){
      g.rain=16;g.stats.rains++
      say(g,'rain',g.stats.rains===1?'Rain. The first in generations.':'Rain. The land remembers how.')
    } else {g.rain=8;say(g,'rain','A brief shower. Most of it runs off the hard ground.')}
  }
  g.rain=max(0,g.rain-dt)
}

// ───────────── Economy, ten times a second ─────────────
function economy(g,dt){
  const cap=caps(g),r=g.res,sun=daylight(g),dust=clamp((g.wind-.5)*2,0,.9)
  let made=.6,used=0
  for(const b of g.buildings){
    const k=KINDS[b.k],ids=tiles(b.k,b.x,b.y)
    let s=0;for(const i of ids)s+=g.sand[i]
    b.sand=s/ids.length
    b.eff=clamp(1.25-b.sand/k.bury*1.25,0,1)
    b.ok=b.linked&&b.eff>0;b.run=0
    b.note=!b.linked&&b.k!=='wall'?'Not linked. Build closer or add a relay':b.eff<=0?'Buried. Stand beside it to dig it out':b.eff<1?'Drifting under':''
    if(!b.ok)continue
    if(b.k==='turbine'){
      b.lee=shaded(g,id(b.x,b.y),1.1)
      b.run=min(g.wind,1.15)**2*7*b.eff*(b.lee?.35:1);made+=b.run
      if(b.lee&&!b.note)b.note='Sheltered from the wind'
    } else if(b.k==='solar'){b.run=2*sun*(1-dust)*b.eff;made+=b.run;if(!b.note&&sun<.1)b.note='Waiting for sunrise'}
    else if(b.k==='kiln'){
      if(r.sand<2*dt){b.note||='Needs sand';continue}
      if(r.brick>=cap.brick){b.note||='Brick store full';continue}
      b.want=1;used+=k.use
    } else if(b.k==='condenser'){
      if(r.water>=cap.water){b.note||='Water store full';continue}
      b.want=1;used+=k.use
    } else if(b.k==='drill'){
      b.wet=ground(g,b,3)
      // Full stores run it backwards: surplus water goes underground instead of to waste
      b.back=r.water>cap.water*(b.back?.8:.95)
      if(b.back&&b.wet>.85){b.note||='Stores and ground are both full';continue}
      if(!b.back&&b.wet<.03){b.note||='The ground here is dry. Trap rain in half-moons nearby';continue}
      b.want=1;used+=k.use
    } else if(b.k==='moon'){
      b.wet=ground(g,b,3);b.catch=runoff(g,b.x,b.y)
      if(!b.note)b.note=b.pool>.02?'':'Waiting for rain'
    } else if(b.k==='fence'){
      if(!b.note)b.note=b.lvl>=5?'':b.sand>.55?'Sand is near the top. Needs a crew':''
    } else if(b.k==='study'){
      b.pupils=0;for(const h of g.buildings)if(h.k==='habitat'&&hypot(h.x-b.x,h.y-b.y)<=12)b.pupils+=floor(h.folk||0)
      if(!b.pupils){b.note||='Needs people living within 12 tiles';continue}
      b.want=1;used+=k.use
    } else if(b.k==='irrigator'){
      if(r.water<.05){b.note||='Needs water';continue}
      b.want=1;used+=k.use
    } else if(k.use){b.want=1;used+=k.use}
  }
  const have=r.power+made*dt,need=used*dt,sat=need?min(1,have/need):1
  r.power=clamp(have-need*sat,0,cap.power)
  const before=r.water
  for(const b of g.buildings)if(b.want){
    b.want=0
    const e=b.run=b.eff*sat
    if(sat<.6&&!b.note)b.note='Low power'
    if(b.k==='kiln'){const s=min(r.sand,1.4*e*dt);r.sand-=s;r.brick=min(cap.brick,r.brick+s/2);g.stats.brick+=s/2}
    if(b.k==='condenser')r.water+=(.3+.3*(1-sun))*e*dt
    if(b.k==='drill'){
      const q=1.6*e*(b.back?-1:min(1,b.wet/.25))*dt
      r.water+=q;soak(g,b,3,-q*.04)
    }
    if(b.k==='sifter'){const m=(b.sift||0)*12*e;r.metal=min(cap.metal,r.metal+m);g.stats.sifted+=m;b.rate=(b.rate||0)*.98+m/dt*.02;b.sift=0}
    if(b.k==='study'){b.rate=.012*min(8,b.pupils)*(1+.2*lessons(g,b))*e;r.ideas=min(99,r.ideas+b.rate*dt)}
    if(b.k==='irrigator')r.water-=.22*e*dt
  }
  for(const c of g.cisterns){
    let s=0;for(let y=-1;y<=1;y++)for(let x=-1;x<=1;x++)s+=g.sand[id(c.x+x,c.y+y)]
    c.sand=s/9
    const on=c.linked&&c.sand<(c.on?.6:.2)
    if(on!==c.on){
      c.on=on;link(g)
      if(on&&!c.woke){c.woke=true;soak(g,c,9,70);say(g,'cistern','An Old Cistern wakes. Water rises.',c.x,c.y)}
      else if(!on)say(g,'warn','A cistern is choking on sand.',c.x,c.y)
    }
    if(c.on){r.water+=.7*dt;soak(g,c,5,.06*dt)}
  }
  if(g.rain)r.water+=2.2*dt
  // Half-moons fill in minutes and empty into the ground over the calm that follows
  for(const b of g.buildings)if(b.k==='moon'){
    if(g.rain)b.pool=min(1,b.pool+(b.catch||.4)*.13*dt*b.eff)
    else if(b.pool>0){
      const q=min(b.pool,dt/80);b.pool-=q
      const v=q*7*(1-.25*sun);soak(g,b,3,v);g.stats.soaked+=v
    }
  }
  r.water=clamp(r.water,0,cap.water)
  g.flow={made,used,sat,water:(r.water-before)/dt}
  people(g,dt)
}
// ───────────── Groundwater: 0 is dry, 1 is brimming, and it seeps sideways ─────────────
export function ground(g,b,R){let s=0,n=0;around(g,b,R,i=>{s+=g.aqua[i];n++});return s/n}
// Spread an amount, in tiles filled to the brim, beneath a structure
function soak(g,b,R,v){let n=0;around(g,b,R,()=>n++);around(g,b,R,i=>g.aqua[i]=clamp(g.aqua[i]+v/n,0,1))}
// Rain races off bare hard ground and sinks into sand and roots where it falls
export function runoff(g,x,y){
  let bare=0,n=0
  around(g,{k:'moon',x,y},4,i=>{n++;bare+=(g.sand[i]+g.floor[i]-g.rock[i]<.35&&g.green[i]<.2)||g.paved[i]?1:0})
  return min(1,.35+bare/n*1.3)
}
// Different kinds of living land nearby, for people to learn from
function lessons(g,b){
  let tree=0,grass=0;around(g,b,8,i=>{if(isTree(g,i))tree=1;else if(g.green[i]>.5)grass=1})
  const near=k=>g.buildings.some(o=>o.k===k&&hypot(o.x-b.x,o.y-b.y)<=12)?1:0
  return tree+grass+near('moon')+near('fence')+(g.cisterns.some(c=>c.on)?1:0)
}
const hash=n=>{const v=sin(n*127.1+311.7)*43758.5453;return v-floor(v)}
export const isTree=(g,i)=>g.green[i]>.8&&hash(i)<.13
function around(g,b,R,f){
  const [cx,cy]=b.k?mid(b):[b.x,b.y],q=Math.ceil(R)
  for(let y=-q;y<=q;y++)for(let x=-q;x<=q;x++)if(hypot(x,y)<=R+.3)f(id(round(cx)+x,round(cy)+y))
}
function people(g,dt){
  g.people=0
  for(const b of g.buildings)if(b.k==='habitat'){
    if(g.frame%60<6){let n=0;around(g,b,5,i=>{n+=g.green[i]>=.5});b.near=n}
    const good=b.ok&&b.run>.3&&g.res.water>1&&b.near>=10
    if(!b.note)b.note=b.near<10?`${b.near||0} of 10 green tiles within 5`:g.res.water<=1?'Needs water':''
    b.folk=clamp((b.folk||0)+(good?.09:-.03)*dt,0,4)
    if(good)g.res.water=max(0,g.res.water-.03*floor(b.folk)*dt)
    if(floor(b.folk)>(b.seen||0)){b.seen=floor(b.folk);say(g,'folk',b.seen===1?'Someone has come home.':'',b.x,b.y)}
    b.seen=min(b.seen||0,Math.ceil(b.folk))
    g.people+=floor(b.folk)
    // People cut straw from the mature grass around them
    if(b.folk>=1&&b.near>=10)g.res.straw=min(caps(g).straw,g.res.straw+.02*floor(b.folk)*dt)
  }
}

// ───────────── Crews: one for every two people ─────────────
function chore(g,b,busy){
  const [cx,cy]=mid(b);let best=null,score=0
  for(const f of g.buildings)if(f.k==='fence'&&f.lvl<5&&f.sand>.55&&!busy.has(id(f.x,f.y))){
    const d=hypot(f.x-cx,f.y-cy),v=20-d+f.sand*4
    if(d<=12&&v>score){score=v;best={x:f.x,y:f.y,job:'raise'}}
  }
  if(g.res.straw>=1)around(g,b,12,i=>{
    if(!(g.straw[i]>0&&g.straw[i]<.35)||g.green[i]>.6||busy.has(i))return
    const x=i%W,y=floor(i/W),v=9-hypot(x-cx,y-cy)*.5
    if(v>score){score=v;best={x,y,job:'relay'}}
  })
  around(g,b,12,i=>{
    if(g.green[i]<=.05||g.sand[i]<.4||busy.has(i))return
    const x=i%W,y=floor(i/W),v=6+g.sand[i]-hypot(x-cx,y-cy)*.3
    if(v>score){score=v;best={x,y,job:'clear'}}
  })
  return best
}
function crews(g,dt){
  const quick=g.techs.includes('crews'),shelter=g.wind>.72&&!quick
  if(g.frame%60===0)for(const b of g.buildings)if(b.k==='habitat'){
    const want=floor((b.folk||0)/2),mine=g.crews.filter(c=>c.home===b.id),[x,y]=mid(b)
    if(mine.length<want){
      if(!g.stats.crews){g.stats.crews=1;say(g,'folk','A crew is ready. They tend plants, fences and straw near home.',x,y)}
      g.crews.push({home:b.id,x,y,s:'rest',t:1,n:mine.length})
    }
    if(mine.length>want)g.crews.splice(g.crews.indexOf(mine.at(-1)),1)
  }
  const busy=new Set(g.crews.filter(c=>c.job&&c.s!=='home').map(c=>id(c.tx,c.ty)))
  for(const c of g.crews){
    const [hx,hy]=mid(g.byId.get(c.home)),pace=quick?1.5:1
    if(shelter&&c.s!=='rest'){c.s='home';c.job=null}
    if(c.s==='rest'){
      c.t-=dt
      if(c.t<=0&&!shelter){
        const k=chore(g,g.byId.get(c.home),busy);c.t=2
        if(k){Object.assign(c,{tx:k.x,ty:k.y,job:k.job,s:'go'});busy.add(id(k.x,k.y))}
      }
      continue
    }
    if(c.s==='work'){
      c.t-=dt*pace
      if(c.t<=0){
        const i=id(c.tx,c.ty),f=g.occ[i]>0&&g.byId.get(g.occ[i])
        if(c.job==='raise'&&f&&f.k==='fence'){lock(g,[i]);f.lvl++;g.stats.raised++;g.rev++}
        if(c.job==='relay'&&g.res.straw>=1&&g.straw[i]>0){g.res.straw--;g.straw[i]=1}
        if(c.job==='clear')take(g,i,6)
        const k=chore(g,g.byId.get(c.home),busy)
        c.job=k?.job||null
        if(k)Object.assign(c,{tx:k.x,ty:k.y,s:'go'});else c.s='home'
      }
      continue
    }
    const tx=c.s==='go'?c.tx:hx,ty=c.s==='go'?c.ty:hy,q=hypot(tx-c.x,ty-c.y),v=2.6*pace*dt
    if(q<=v+.45){if(c.s==='go'){c.s='work';c.t=2.5}else{c.s='rest';c.t=1}}
    else{c.x+=(tx-c.x)/q*v;c.y+=(ty-c.y)/q*v}
  }
}

// ───────────── Life, once a second ─────────────
function life(g){
  const wet=new Float32Array(N)
  for(const b of g.buildings){
    if(b.k==='irrigator'&&b.run>.1){
      around(g,b,4,i=>wet[i]=max(wet[i],b.run))
      for(let n=0;n<2;n++){
        const a=rnd(g)*2*PI,d=sqrt(rnd(g))*4.2
        sow(g,id(round(b.x+cos(a)*d),round(b.y+sin(a)*d)))
      }
    }
  }
  for(const c of g.cisterns)if(c.on){
    around(g,c,5,i=>wet[i]=1)
    const a=rnd(g)*2*PI,d=sqrt(rnd(g))*5;sow(g,id(round(c.x+cos(a)*d),round(c.y+sin(a)*d)))
  }
  const tend=new Uint8Array(N)
  for(const b of g.buildings)if(b.k==='habitat'&&b.folk>=1)around(g,b,8,i=>tend[i]=1)
  for(const b of g.buildings)if(b.k==='moon'&&b.pool>.05){
    around(g,b,2.4,i=>wet[i]=max(wet[i],.8))
    const a=rnd(g)*2*PI;sow(g,id(round(b.x+.5+cos(a)*1.9),round(b.y+.5+sin(a)*1.9)))
  }
  seep(g)
  const rot=(1+max(0,g.wind-.5)*2)/(g.techs.includes('weave')?700:350)
  for(let i=0;i<N;i++){
    if(g.straw[i]>0)g.straw[i]=max(0,g.straw[i]-rot)
    let v=g.green[i]
    if(v<=0)continue
    const s=g.sand[i]
    // Roots climb through what settles on them, and hold it
    if(s>0){const r=min(s,.004+.022*v*(1+wet[i]));g.sand[i]-=r;g.floor[i]+=r}
    if(s>.55)v-=.025*(s-.35)
    // Dry ground cannot carry a full canopy, unless something waters it
    else if(g.aqua[i]<.06&&wet[i]<.1&&!g.rain)v+=v>.4?-.004:0
    else if(v<1)v+=(g.straw[i]>0?1.5:1)*(.004+.02*wet[i]+(g.rain?.02:0))*(tend[i]?1.8:1)
    if(v<=0){g.green[i]=0;loosen(g,i);continue}
    g.green[i]=min(1,v)
    g.aqua[i]=max(0,g.aqua[i]-v*(isTree(g,i)?.004:.0007))
    if(v>.85&&rnd(g)<.0022+.006*g.aqua[i]+(wet[i]?.01:0)+(tend[i]?.006:0)+(g.rain?.02:0)){
      const k=floor(rnd(g)*4)*2;sow(g,id(i%W+SIDES[k],floor(i/W)+SIDES[k+1]))
    }
  }
  census(g)
}
// Neighbouring ground shares water. Rain soaks best where roots have opened the soil.
function seep(g){
  const a=g.aqua,b=new Float32Array(N)
  for(let i=0;i<N;i++){
    const x=i%W,y=floor(i/W),n=(a[id(x+1,y)]+a[id(x-1,y)]+a[id(x,y+1)]+a[id(x,y-1)])/4
    b[i]=clamp(a[i]+(n-a[i])*.12+(g.rain?(g.paved[i]||g.occ[i]===-1?0:.0006+.0035*g.green[i]):0),0,1)
  }
  g.aqua=b
}
function sow(g,i){
  if(g.occ[i]||g.paved[i]||g.green[i]>0||g.rock[i]>1)return
  lock(g,[i]);g.green[i]=.05
}

function goals(g){
  const q=GOALS[g.goal]
  if(!q)return
  const [a,b]=q.now(g)
  if(a<b-1e-6)return
  g.goal++
  say(g,'goal',q.gives.length?'Unlocked: '+q.gives.map(k=>KINDS[k].name).join(', '):'')
  if(g.goal===GOALS.length){g.won=true;say(g,'won','')}
}
export function step(g){
  const dt=1/HZ
  g.t+=dt;g.frame++
  move(g,dt);work(g,dt);fly(g,dt);crews(g,dt);weather(g,dt);drift(g,dt)
  if(g.frame%6===0)economy(g,.1)
  if(g.frame%60===0){life(g);goals(g)}
}

// ───────────── Saves ─────────────
const ARRAYS={floor:Float32Array,sand:Float32Array,rock:Float32Array,green:Float32Array,straw:Float32Array,aqua:Float32Array,paved:Uint8Array}
export function save(g){
  const o={...g,events:[]}
  for(const k of ['occ','byId','links','rev'])delete o[k]
  for(const k in ARRAYS){
    const u=new Uint8Array(g[k].buffer,g[k].byteOffset,g[k].byteLength);let s=''
    for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode(...u.subarray(i,i+8192))
    o[k]=btoa(s)
  }
  return JSON.stringify(o)
}
export function load(text){
  const g=JSON.parse(text)
  if(g.v!==1)throw Error('Unknown save')
  // Worlds from before groundwater, crews and ideas keep going with sensible defaults
  if(!g.aqua){
    g.crews=[];g.techs=[];Object.assign(g.res,{straw:0,ideas:0});Object.assign(g.stats,{raised:0,sifted:0,soaked:0})
    if(g.goal>=5)g.goal=g.won?GOALS.length:g.goal
  }
  for(const k in ARRAYS){
    if(!g[k]){g[k]=new ARRAYS[k](N).fill(k==='aqua'?clamp(g.table/100,.2,.7):0);continue}
    const u=Uint8Array.from(atob(g[k]),c=>c.charCodeAt(0));g[k]=new ARRAYS[k](u.buffer)
    if(g[k].length!==N)throw Error('Damaged save')
  }
  g.agent.ix=g.agent.iy=0
  index(g);link(g);census(g)
  return g
}
