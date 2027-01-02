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
  core:      {name:'Hearth', size:3, cost:[0,0,0], h:1.6, bury:2, solid:1, use:0, secs:0, text:'The last solid ground. Shares power and water with everything linked to it. Holds goods, and is home to two slow porters.'},
  turbine:   {name:'Turbine', size:1, cost:[8,6,0], h:.2, bury:1.4, solid:1, use:0, secs:2, text:'Turns wind into power. Surges in storms. Dunes and walls upwind weaken it.'},
  kiln:      {name:'Kiln', size:2, cost:[10,4,0], h:1.1, bury:.8, solid:1, use:1, secs:3, text:'Fires 2 sand into 1 brick. Carriers bring the sand and take the brick away, so keep it near a depot.'},
  wall:      {name:'Wall', size:1, cost:[2,0,0], h:1.7, bury:9, solid:1, use:0, secs:.35, text:'Quick shelter. Stops sand only until the drift reaches its top, so clear it or grow a dune with fences.'},
road:      {name:'Road', size:1, cost:[0,0,0], h:0, bury:9, solid:0, use:0, secs:1, text:'Sand, packed and set. Draw it freehand, or tap a building to connect it. Carries power and water underneath, and carriers move nearly twice as fast on top.'},
  depot:     {name:'Depot', size:2, cost:[12,8,0], h:.9, bury:.9, solid:1, use:.4, secs:4, text:'Two drones dig out buried structures, then bring sand and scrap here. Carriers take it onward.'},
  smelter:   {name:'Smelter', size:2, cost:[14,0,0], h:1.2, bury:.8, solid:1, use:1, secs:3, text:'Melts 3 scrap into 2 metal. Scrap comes from wrecks and sifters.'},
  yard:      {name:'Storehouse', size:2, cost:[16,2,0], h:.9, bury:.9, solid:1, use:0, secs:3, text:'Central storage with a porter of its own. Shortens every trip near it.'},
  relay:     {name:'Relay', size:1, cost:[3,1,0], h:.1, bury:1.8, solid:1, use:0, secs:1, text:'Carries power and water 12 tiles through the air, where a road is not worth laying.'},
  condenser: {name:'Condenser', size:1, cost:[8,5,0], h:.8, bury:.7, solid:1, use:.5, secs:2.5, text:'Draws water from the air. Works twice as well at night.'},
  irrigator: {name:'Irrigator', size:1, cost:[8,3,0], h:.2, bury:.5, solid:0, use:.2, secs:2, text:'Sows and waters land within 4 tiles. Roots lock the sand in place.'},
  plant:     {name:'Saltbush', size:1, cost:[0,0,4], h:0, bury:9, solid:0, use:0, secs:.35, text:'A hardy seedling. Slow without an irrigator, but it survives. Plant lines to break the wind.'},
  solar:     {name:'Solar', size:1, cost:[5,4,0], h:.2, bury:.35, solid:0, use:0, secs:1.5, text:'Steady power by day. Dust storms dim it and a thin drift covers it.'},
  battery:   {name:'Cell', size:1, cost:[8,6,0], h:.6, bury:1, solid:1, use:0, secs:2, text:'Stores 80 power. Bank the storm for the calm.'},
  habitat:   {name:'Habitat', size:2, cost:[25,10,0], h:1.1, bury:.9, solid:1, use:.5, secs:6, text:'Home for four people. Needs water, power and 10 green tiles within 5. Everyone who lives here carries goods, builds your plans and tends the land.'},
  moon:      {name:'Half-moon', size:2, cost:[0,0,0,20], h:0, bury:.7, solid:0, use:0, secs:2.5, text:'An earth bank that traps rain and lets it soak underground. Catches most beside bare, hard ground, where rain runs off.'},
  fence:     {name:'Fence', size:1, cost:[1,0,0,0,1], h:1, bury:9, solid:0, use:0, secs:.6, text:'Catches blowing sand, and carriers bring more. People heap it into a planted dune, far taller than a wall. Close a ring to make a safe basin.'},
  straw:     {name:'Straw grid', size:1, cost:[0,0,0,0,1], h:0, bury:9, solid:0, use:0, secs:.25, text:'Greens open desert with no irrigator. It pins the sand, seeds itself and keeps young plants moist until it rots.'},
  sifter:    {name:'Sifter', size:1, cost:[8,5,0], h:.3, bury:1.1, solid:1, use:.3, secs:2, text:'Magnets pull scrap iron from sand blowing past. Put it in open, sandy wind. Storms are its harvest.'},
  study:     {name:'Study', size:2, cost:[18,6,0], h:1.1, bury:.9, solid:1, use:.3, secs:5, text:'People living within 12 tiles turn what they see into ideas. More kinds of living land teach more.'},
  drill:     {name:'Drill', size:2, cost:[15,10,0], h:1, bury:.8, solid:1, use:1.5, secs:4, text:'Pumps groundwater from beneath it. When your stores are nearly full, it sends the surplus back down.'},
}
// The build menu, by what you are trying to do
export const GROUPS = {
  make:   {name:'Make', kinds:['kiln','smelter','sifter','turbine','solar','battery']},
  move:   {name:'Move', kinds:['depot','yard','road','relay']},
  shelter:{name:'Shelter', kinds:['wall','fence','straw']},
  water:  {name:'Water', kinds:['condenser','irrigator','plant','moon','drill']},
  people: {name:'People', kinds:['habitat','study']},
}
export const BUILD = Object.values(GROUPS).flatMap(x=>x.kinds)
const built=(g,k)=>count(g,k)
// Ideas come only from people. Each changes the work, and suggests a first job.
export const TECHS = {
  fence: {name:'Living dunes', cost:5, text:'Unlocks the Fence. People raise it into a dune several times stronger than a wall.',
    task:'Draw 8 fences across the storm side of home', now:g=>[built(g,'fence'),8]},
  straw: {name:'Straw grids', cost:5, text:'Unlocks the Straw grid. Turns open sand green, far from any irrigator.',
    task:'Lay 8 straw grids on open sand and watch them seed', now:g=>[g.stats.strawed||0,8]},
  carts: {name:'Handcarts', cost:8, text:'Everyone, porters included, carries twice as much per trip.',
    task:'Draw a road of 10 tiles between a depot and a kiln', now:g=>[g.stats.paved||0,10]},
  sifter:{name:'Magnet sifting', cost:8, text:'Unlocks the Sifter. Scrap from the wind, so metal never runs out.',
    task:'Put a sifter in open, sandy wind', now:g=>[built(g,'sifter'),1]},
  moons: {name:'Linked half-moons', cost:10, text:'Half-moons feed twice as much water into the ground.',
    task:'Have 4 half-moons, best beside bare ground', now:g=>[built(g,'moon'),4]},
  fire:  {name:'Storm firing', cost:12, text:'Kilns and smelters run three times as fast while a storm blows.',
    task:'Fire 20 brick during a storm', now:g=>[g.stats.stormed||0,20]},
  shifts:{name:'Storm shifts', cost:14, text:'People move and work half as fast again, and no longer shelter from storms.',
    task:'Raise 6 fences into finished dunes', now:g=>[g.buildings.filter(b=>b.k==='fence'&&b.lvl>=DUNE).length,6]},
}
export const DUNE = 5
// The latest technique with an unfinished first job
export const task = g => {const k=g.techs.findLast(k=>TECHS[k]&&!g.tried.includes(k));return k&&TECHS[k]}
export function learn(g,k){
  if(g.techs.includes(k)||g.res.ideas<TECHS[k].cost)return false
  g.res.ideas-=TECHS[k].cost;g.techs.push(k);return true
}
export const GOALS = [
  {text:'Turn on Harvest beside the dunes and gather 20 sand', now:g=>[g.stats.scooped,20], gives:['kiln','turbine']},
  {text:'Build a kiln and turbine, then drive sand to the kiln. Fire 10 brick', now:g=>[count(g,'turbine')?g.stats.brick:min(9,g.stats.brick),10], gives:['wall','road','depot','smelter']},
  {text:'Build a depot near the kiln so drones can gather', now:g=>[count(g,'depot'),1], gives:['yard']},
  {text:'Build a smelter. Melt wreck scrap into 10 metal', now:g=>[g.stats.metal,10], gives:['condenser','irrigator','plant','relay']},
  {text:'Condense water and irrigate. Grow 20 green tiles', now:g=>[g.greens,20], gives:['moon','solar','battery','habitat']},
  {text:'Build a habitat beside the green. 4 people will help carry', now:g=>[g.people,4], gives:['study','drill']},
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
// ───────────── Goods: every load is somewhere ─────────────
export const GOODS = ['sand','brick','scrap','metal','straw']
export const HOLD = {
  core:{sand:80,brick:160,scrap:60,metal:100,straw:60}, yard:{sand:60,brick:240,scrap:80,metal:160,straw:120},
  depot:{sand:120,scrap:60}, kiln:{sand:24,brick:24}, smelter:{scrap:24,metal:16}, sifter:{scrap:16}, habitat:{straw:16}, fence:{sand:8},
}
export const ROVER = 40
const COST = {brick:0,metal:1,sand:3,straw:4}
const isStore = b => b.k==='core'||b.k==='yard'
const has = (b,q) => b.store?.[q]||0
const room = (b,q) => max(0,(HOLD[b.k]?.[q]||0)-has(b,q))
const eats = (b,q) => b.k==='kiln'&&q==='sand'||b.k==='smelter'&&q==='scrap'||b.k==='fence'&&q==='sand'
const gives = (b,q) => has(b,q)>0&&!eats(b,q)
export const cargo = h => GOODS.reduce((n,q)=>n+(h[q]||0),0)
const cost = (k,q) => KINDS[k].cost[COST[q]]||0
export const lacks = (p,q) => max(0,(p.k==='road'?(q==='sand'?p.sand:0):cost(p.k,q))-(p.got[q]||0))
// A fence can climb once caught and carried sand together fill it
export const ripe = f => f.k==='fence'&&f.lvl<DUNE&&f.sand/UNIT+has(f,'sand')>=5.5
export const ready = p => GOODS.every(q=>lacks(p,q)<=.001)
// Totals for the display and for what can be afforded, wherever the goods lie
export function tally(g){
  for(const q of GOODS){let n=g.agent.hold[q]||0;for(const b of g.buildings)if(!eats(b,q))n+=has(b,q);for(const w of g.hands)if(w.good===q)n+=w.n;g.res[q]=n}
}
// Put goods straight into the Hearth: refunds and tests
export function grant(g,o){const c=g.buildings[0];for(const q in o)c.store[q]=has(c,q)+o[q];tally(g)}
export const planTiles = p => p.tiles||tiles(p.k,p.x,p.y)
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
  for(let d=1;d<=14;d++){
    const j=id(round(x-g.wx*d),round(y-g.wy*d))
    if(j!==i&&top(g,j)-h>d*SHADE)return true
  }
  return false
}
// 1 where the coming storm cannot reach, for the planning view
export function sheltered(g,a){
  const out=new Float32Array(N),dx=cos(a),dy=sin(a)
  for(let i=0;i<N;i++){
    const x=i%W,y=floor(i/W),h=height(g,i)+.25
    for(let d=1;d<=14;d++)if(top(g,id(round(x-dx*d),round(y-dy*d)))-h>d*SHADE){out[i]=1;break}
  }
  return out
}
// Walls and cliffs stop anything travelling below their top
function blocks(g,j,h){
  const o=g.occ[j]
  if(o===-1)return true
  if(o<=0)return false
  // A raised dune stands on everything it has caught, so it outgrows any wall
  const b=g.byId.get(o)
  return b.k==='wall'?g.floor[j]+KINDS.wall.h-.25>h:b.k==='fence'&&(b.lvl>=DUNE||b.lvl>=2&&g.floor[j]+.75>h)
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
        const sx=x-g.wy*s,sy=y+g.wx*s,k=id(round(sx),round(sy))
        // Sideways only, and never diagonally through a joint in the line
        const m1=id(round(sx),round(y)),m2=id(round(x),round(sy))
        if(k!==c&&!blocks(g,m1,height(g,c))&&!blocks(g,m2,height(g,c))&&!blocks(g,k,height(g,c))&&rnd(g)<.6){nx=sx;ny=sy;j=k;open=true;break}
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
    paved:new Uint8Array(N),slab:new Uint8Array(N),roads:[],wrecks:[],cisterns:[],buildings:[],plans:[],drones:[],hands:[],techs:[],tried:[],events:[],
    agent:{x:HOME,y:HOME+3,vx:0,vy:0,a:0,ix:0,iy:0,idle:0,act:null,stuck:0,hold:{},harvest:false,order:null},
    res:{sand:0,brick:0,scrap:0,metal:0,straw:0,water:30,power:20,ideas:0},table:32,rain:0,
    wind:.35,wa:.5,wx:1,wy:0,storm:{n:1,at:170,dur:32,a:.9,power:.95},
    greens:0,people:0,flow:{made:0,used:0,sat:1,water:0},stats:{scooped:0,brick:0,metal:0,hauled:0,storms:0,rains:0,raised:0,sifted:0,soaked:0}}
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
  yield_=(x,y)=>{const i=id(x,y);g.rock[i]=1.25;if(abs(x-HOME)+abs(y-HOME)<=6)g.paved[i]=g.slab[i]=1}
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
  g.buildings.push({id:g.next++,k:'core',x:HOME-1,y:HOME-1,eff:1,ok:1,store:{brick:46,metal:36}});index(g)
  for(let n=0;n<N*22;n++)blow(g,floor(rnd(g)*N))
  for(let y=-6;y<=6;y++)for(let x=-6;x<=6;x++){
    const i=id(HOME+x,HOME+y);if(max(abs(x),abs(y))<=4)g.sand[i]=0;else g.sand[i]=min(g.sand[i],1.2)}
  // The first two are easy finds
  wreck(g,HOME+7,HOME+3,45);wreck(g,HOME-8,HOME-2,45)
  for(let tries=0;tries<300&&g.wrecks.length<20;tries++)scatter(g,9)
  index(g);link(g);census(g);muster(g);tally(g)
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
    g.plans.some(p=>planTiles(p).includes(i)))return null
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
  // Pipes and cables run under the paving: whatever it joins is linked without a wire
  const spread=a=>{
    const q=a.b?tiles(a.b.k,a.b.x,a.b.y):[],own=n=>n.b&&tiles(n.b.k,n.b.x,n.b.y)
    if(!q.length)return
    for(const i of q)wet.add(i)
    for(let n=0;n<q.length;n++)for(let k=0;k<8;k+=2){
      const j=id(q[n]%W+SIDES[k],floor(q[n]/W)+SIDES[k+1]),o=g.occ[j]
      if(wet.has(j)||!(g.paved[j]&&o===0||o>0&&!PASSIVE.includes(kindAt(g,j))))continue
      wet.add(j);q.push(j)
    }
    for(const n of [...left])if(n.b&&own(n).some(i=>wet.has(i))){left.delete(n);n.b.linked=true;open.push(n)}
  },wet=new Set()
  spread(open[0])
  while(open.length){
    const a=open.shift()
    if(a.c&&!a.c.on)continue
    for(const n of [...left].sort((p,q)=>hypot(p.p[0]-a.p[0],p.p[1]-a.p[1])-hypot(q.p[0]-a.p[0],q.p[1]-a.p[1]))){
      if(hypot(n.p[0]-a.p[0],n.p[1]-a.p[1])>max(a.r,n.r))continue
      left.delete(n);open.push(n)
      if(n.b){n.b.linked=true;spread(n)}else n.c.linked=true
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
    if(k==='plant'&&g.paved[i])return 'Plants need open ground'
    if(k==='plant'&&g.green[i]>.04)return 'Already growing'
    for(const p of g.plans)if(p!==ignore&&p.k!=='road'&&tiles(p.k,p.x,p.y).includes(i))return 'Already planned'
  }
  return ''
}
export function plan(g,k,x,y){
  if(why(g,k,x,y))return false
  g.plans.push({id:g.next++,k,x,y,p:0,got:{}});return true
}
export const afford = (g,k) => GOODS.every(q=>g.res[q]>=cost(k,q))&&g.res.water>=KINDS[k].cost[2]
export function erase(g,x,y){
  const i=id(x,y),n=g.plans.findLastIndex(p=>planTiles(p).includes(i))
  if(n>=0){grant(g,g.plans[n].got);g.plans.splice(n,1);return true}
  const b=g.occ[i]>0&&g.byId.get(g.occ[i])
  if(b){
    if(b.k==='core')return false
    const back={...b.store};for(const q of GOODS)back[q]=(back[q]||0)+cost(b.k,q)
    grant(g,back);g.res.water+=KINDS[b.k].cost[2]
    g.buildings.splice(g.buildings.indexOf(b),1);g.drones=g.drones.filter(d=>d.home!==b.id);g.hands=g.hands.filter(w=>w.home!==b.id||(w.n&&grant(g,{[w.good]:w.n}),false))
    index(g);surface(g);for(const j of tiles(b.k,b.x,b.y))loosen(g,j)
    link(g);return true
  }
  if(g.straw[i]>0){g.straw[i]=0;return true}
  const w=g.roads.findLastIndex(w=>w.tiles.includes(i))
  if(w>=0){grant(g,{sand:g.roads[w].sand});g.roads.splice(w,1);surface(g);link(g);return true}
  if(g.slab[i]&&g.rock[i]<1){g.slab[i]=0;grant(g,{brick:1});surface(g);g.rev++;return true}
  return false
}
// ───────────── Paving: curved roads, and the pad each building stands on ─────────────
// Which buildings lay a working yard around themselves, not only a footing
const YARD=['kiln','smelter','depot','yard','habitat','study','drill']
const JOINS=[...YARD,'sifter']
// Paving is whatever the home slab, pads and roads together cover. What falls out turns back to sand.
function surface(g){
  const was=g.paved,now=g.slab.slice()
  for(const b of g.buildings)for(const i of b.apron||[])now[i]=1
  for(const w of g.roads)for(const i of w.tiles)now[i]=1
  g.paved=now
  for(let i=0;i<N;i++)if(was[i]&&!now[i])loosen(g,i)
}
// Cut and fill to a level. The difference comes from, or returns to, the desert.
function grade(g,i,h){const old=height(g,i);g.floor[i]=max(h,g.rock[i]);g.sand[i]=0;g.debt+=old-g.floor[i];g.green[i]=0;g.straw[i]=0}
function apron(g,b,cut=true){
  const t=KINDS[b.k].size,h=g.floor[id(b.x,b.y)];b.apron=[]
  for(let y=-1;y<=t;y++)for(let x=-1;x<=t;x++){
    // Rounded: the corners stay sand
    if((x<0||x>=t)&&(y<0||y>=t))continue
    const i=id(b.x+x,b.y+y)
    if(g.occ[i]||g.rock[i]>1||g.green[i]>.3)continue
    b.apron.push(i);if(cut&&!g.paved[i])grade(g,i,h)
  }
}
const bilerp=(g,x,y)=>{const a=floor(x),b=floor(y),u=x-a,v=y-b,h=(i,j)=>height(g,id(a+i,b+j));return (h(0,0)*(1-u)+h(1,0)*u)*(1-v)+(h(0,1)*(1-u)+h(1,1)*u)*v}
const lengthOf=pts=>pts.reduce((n,p,i)=>i?n+hypot(p[0]-pts[i-1][0],p[1]-pts[i-1][1]):0,0)
function resample(pts,gap){
  const total=lengthOf(pts),n=max(2,round(total/gap)),out=[pts[0]];let k=1,at=0
  for(let m=1;m<n;m++){
    const want=total*m/n
    for(;k<pts.length-1;k++){const d=hypot(pts[k][0]-pts[k-1][0],pts[k][1]-pts[k-1][1]);if(at+d>=want)break;at+=d}
    const d=hypot(pts[k][0]-pts[k-1][0],pts[k][1]-pts[k-1][1])||1,t=clamp((want-at)/d,0,1)
    out.push([pts[k-1][0]+(pts[k][0]-pts[k-1][0])*t,pts[k-1][1]+(pts[k][1]-pts[k-1][1])*t])
  }
  out.push(pts.at(-1));return out
}
const standing=(g,x,y)=>g.buildings.find(b=>{const [cx,cy]=mid(b);return b.k!=='wall'&&b.k!=='fence'&&hypot(cx-x,cy-y)<KINDS[b.k].size/2+.9})
// Turn a rough stroke into a road: rounded, leaning away from steep sand and around obstacles
export function shape(g,raw){
  const ends=[raw[0],raw.at(-1)].map(([x,y])=>{const b=standing(g,x,y);return b?mid(b):[x,y]})
  let pts=resample([ends[0],...raw.slice(1,-1),ends[1]],1.1)
  const own=ends.map(e=>standing(g,...e)),n=pts.length-1,span=hypot(ends[1][0]-ends[0][0],ends[1][1]-ends[0][1])
  // A ruler-straight stroke gets a gentle bow. Nothing out here runs dead straight.
  if(span>3&&lengthOf(pts)<span*1.03){
    const nx=-(ends[1][1]-ends[0][1])/span,ny=(ends[1][0]-ends[0][0])/span,side=hash(round(ends[0][0]*7+ends[1][1]*13))<.5?-1:1,bow=side*min(1.5,span*.075)
    pts=pts.map(([x,y],i)=>{const s=sin(PI*i/n)*bow;return [x+nx*s,y+ny*s]})
  }
  const home=pts.map(p=>[...p])
  const trouble=(x,y)=>{
    const i=id(round(x),round(y)),o=g.occ[i]
    if(o===-1||o===-2||o===-3)return 5
    if(o>0){const b=g.byId.get(o);if(!own.includes(b))return 5}
    return 0
  }
  for(let pass=0;pass<40;pass++){
    const next=pts.map(p=>[...p])
    for(let i=1;i<n;i++){
      const [x,y]=pts[i],[ax,ay]=pts[i-1],[bx,by]=pts[i+1],q=hypot(bx-ax,by-ay)||1,nx=-(by-ay)/q,ny=(bx-ax)/q
      const level=(bilerp(g,ax,ay)+bilerp(g,bx,by))/2,cost=s=>trouble(x+nx*s,y+ny*s)+trouble(x+nx*s*1.7,y+ny*s*1.7)*.5+abs(bilerp(g,x+nx*s,y+ny*s)-level)*.6
      const push=clamp(cost(-.7)-cost(.7),-1,1)*.16
      next[i]=[x+((ax+bx)/2-x)*.38+(home[i][0]-x)*.03+nx*push,y+((ay+by)/2-y)*.38+(home[i][1]-y)*.03+ny*push]
    }
    pts=next
  }
  return pts
}
// Tiles under a curve, leaving out what is built on or already paved
function under(g,pts){
  const set=new Set(),fine=resample(pts,.3)
  for(const [x,y] of fine)for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
    const tx=round(x)+i,ty=round(y)+j;if(hypot(tx-x,ty-y)<.78)set.add(id(tx,ty))
  }
  return [...set]
}
// What a drawn road would be: its curve, price, and anything in the way
export function survey(g,raw){
  const pts=shape(g,raw),all=under(g,pts),open=all.filter(i=>g.occ[i]===0&&!g.paved[i])
  const bad=all.some(i=>g.occ[i]===-1||g.occ[i]===-3)?'Solid rock in the way':all.some(i=>g.occ[i]===-2)?'A wreck is in the way':pts.some(([x,y])=>x<3||y<3||x>W-4||y>W-4)?'Too far into the desert':!open.length?'Already paved':''
  return {pts,bad,sand:open.length*2,length:open.length}
}
// Roads are laid in short stretches, so building follows the line
export function draw(g,raw){
  const {pts,bad}=survey(g,raw);if(bad)return bad
  const fine=resample(pts,.55),step=9,taken=new Set(g.plans.flatMap(p=>p.k==='road'?p.tiles:[]))
  for(let a=0;a<fine.length-1;a+=step){
    let b=min(fine.length-1,a+step);if(fine.length-1-b<4)b=fine.length-1
    const part=fine.slice(a,b+1).map(p=>p.map(v=>round(v*100)/100)),ids=under(g,part).filter(i=>g.occ[i]===0&&!g.paved[i]&&!taken.has(i))
    ids.forEach(i=>taken.add(i))
    const m=part[part.length>>1]
    g.plans.push({id:g.next++,k:'road',x:round(m[0]),y:round(m[1]),pts:part,tiles:ids,sand:ids.length*2,p:0,got:{}})
    if(b===fine.length-1)break
  }
  return ''
}
// Connect a building to the nearest paving that is not its own
export function connect(g,b,far=11){
  const own=new Set([...(b.apron||[]),...tiles(b.k,b.x,b.y)]),[cx,cy]=mid(b),size=KINDS[b.k].size
  const planned=new Set(g.plans.flatMap(p=>p.k==='road'?p.tiles:[]))
  let best=-1,bd=far
  for(let i=0;i<N;i++)if((g.paved[i]||planned.has(i))&&!own.has(i)&&!(g.occ[i]>0)){const d=hypot(i%W-cx,floor(i/W)-cy);if(d<bd){bd=d;best=i}}
  if(best<0||bd<size/2+1.3)return best<0?'No paving near enough. Draw a road instead':'Already connected'
  const tx=best%W,ty=floor(best/W),way=path(g,cx,cy,tx,ty,.4),last=way.at(-1)
  return draw(g,[[cx,cy],...(last&&hypot(last[0]-tx,last[1]-ty)<1?way:[[tx,ty]])])
}
function finish(g,p){
  if(p.k==='road'){
    const ids=p.tiles.filter(i=>g.occ[i]===0),h=ids.map(i=>{let s=0,n=0;for(const j of ids)if(hypot(i%W-j%W,floor(i/W)-floor(j/W))<1.9){s+=height(g,j);n++}return s/n})
    ids.forEach((i,n)=>{if(!g.paved[i])grade(g,i,h[n])})
    g.roads.push({pts:p.pts,tiles:ids,sand:p.sand});surface(g)
    g.stats.paved=(g.stats.paved||0)+ids.length;for(const i of ids)settle(g,i)
    link(g);say(g,'built','road',p.x,p.y);return
  }
  const ids=tiles(p.k,p.x,p.y)
  if(p.k==='straw'){g.straw[ids[0]]=1;g.stats.strawed=(g.stats.strawed||0)+1;say(g,'built','straw',p.x,p.y);return}
  lock(g,ids);for(const i of ids)g.straw[i]=0
  if(p.k==='plant'){g.green[ids[0]]=.12}
  else {
    for(const i of ids)g.green[i]=0
    {
      const b={id:g.next++,k:p.k,x:p.x,y:p.y,eff:1,ok:0,note:''}
      if(p.k==='habitat')b.folk=0
      if(HOLD[p.k])b.store={}
      if(p.k==='moon'){b.pool=0;b.given=0;b.was=ground(g,b,8)}
      if(p.k==='fence')b.lvl=0
      g.buildings.push(b)
      if(p.k==='depot')for(let n=0;n<2;n++){const [x,y]=mid(b);g.drones.push({home:b.id,n,x,y,s:'rest',t:n*.7,load:0,what:'sand'})}
      index(g)
      if(YARD.includes(b.k)){apron(g,b);surface(g);for(const i of b.apron)settle(g,i)}
      if(JOINS.includes(b.k))connect(g,b)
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
    // The rover stays where it is left. Only an order from the player moves it.
    const p=target(g,a)
    if(p&&hypot(p.x-a.x,p.y-a.y)>p.near){
      if(!a.way||hypot(a.way[0]-a.x,a.way[1]-a.y)<.2||g.frame%30===0)a.way=route(g,a.x,a.y,p.x,p.y,p.near-.4)
      if(a.way){const d=hypot(a.way[0]-a.x,a.way[1]-a.y)||1;ix=(a.way[0]-a.x)/d;iy=(a.way[1]-a.y)/d;a.auto=true}
      if(a.stuck>2.5){a.order=null;a.stuck=0;say(g,'note','The rover cannot get there')}
    }
  } else {a.idle=0;a.stuck=0;a.way=null;a.order=null}
  const i=id(round(a.x),round(a.y)),h=height(g,i)
  const speed=(g.paved[i]&&g.sand[i]<.3?7.2:g.green[i]>.4?6.4:5.4)*(1-.18*max(0,g.wind-.6)*max(0,-(ix*g.wx+iy*g.wy)))
  const ease=1-Math.exp(-dt*11)
  a.vx+=(ix*speed-a.vx)*ease;a.vy+=(iy*speed-a.vy)*ease
  const r=.34,ox=a.x,oy=a.y
  // Sand can lower the hull into a wall. An existing overlap never prevents leaving.
  const inside=solid(g,a.x,a.y,h)
  const free=(x,y)=>{
    if(inside)return true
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
const reachOf = b => KINDS[b.k].size/2+1.9
const nearestB = (g,a,ok) => {let t=null,bd=1e9;for(const b of g.buildings)if(ok(b)){const [x,y]=mid(b),d=hypot(x-a.x,y-a.y);if(d<bd){bd=d;t={b,x,y,near:reachOf(b)-.2}}}return t}
// Where loose cargo belongs: feed the furnaces first, then store
const dropFor = (g,a,q) => nearestB(g,a,b=>eats(b,q)&&b.k!=='fence'&&room(b,q)>6)||nearestB(g,a,b=>!eats(b,q)&&HOLD[b.k]?.[q]&&(isStore(b)||b.k==='depot')&&room(b,q)>1)
const wanted = (g,q) => g.plans.reduce((n,p)=>n+lacks(p,q),0)
// ───────────── Orders: the only thing that drives the rover besides the player ─────────────
// cut a wreck, dig one spot, clear a building or cistern, build a plan, load or drop goods
export function order(g,o){
  const a=g.agent;a.order=o;a.way=null;a.stuck=0
  if(o?.t==='build'){for(const p of g.plans)p.first=p.id===o.p}
}
const planOf = (g,o) => g.plans.find(p=>p.id===o.p)
export function sandOver(g,o){let s=0,n=0;for(let y=0;y<o.size;y++)for(let x=0;x<o.size;x++){s=max(s,g.sand[id(o.x+x,o.y+y)]);n++}return s}
// Where the current order needs the rover to be. Clears the order once it is done.
function target(g,a){
  const o=a.order;if(!o)return null
  const done=m=>{a.order=null;if(m)say(g,'note',m);return null},h=a.hold,free=ROVER-cargo(h)
  if(o.t==='cut')return !g.wrecks.some(w=>w.x===o.x&&w.y===o.y)?done():free<.1?done('The hold is full'):{x:o.x,y:o.y,near:2.2}
  if(o.t==='dig')return free<.1?done('The hold is full'):{x:o.x,y:o.y,near:REACH}
  if(o.t==='clear'){const c=(o.size-1)/2;return sandOver(g,o)<.06?done():{x:o.x+c,y:o.y+c,near:o.size/2+1.5}}
  if(o.t==='load'||o.t==='drop'){
    const b=g.byId.get(o.b);if(!b)return done()
    const [x,y]=mid(b);return {x,y,near:reachOf(b)-.2}
  }
  const p=planOf(g,o);if(!p)return done()
  const [x,y]=mid(p),site={x,y,near:REACH-.3}
  if(ready(p))return site
  // Load everything this plan is missing before setting off, making room if need be
  for(const q of GOODS)if(lacks(p,q)-(h[q]||0)>.05){
    const from=nearestB(g,a,b=>gives(b,q)&&has(b,q)>=.5)
    if(!from)continue
    if(free>.05)return {...from,load:q,most:lacks(p,q)}
    const spare=GOODS.filter(k=>h[k]>0&&!lacks(p,k)).map(k=>dropFor(g,a,k)).find(Boolean)
    if(spare)return {...spare,drop:1}
  }
  return site
}
// Goods change hands with anything in reach. Nothing here moves the rover.
function handle(g,a,dt){
  const h=a.hold,rate=45*dt,o=a.order;a.swap=null;a.keep||={}
  const near=g.buildings.filter(b=>{if(!HOLD[b.k])return false;const [x,y]=mid(b);return hypot(x-a.x,y-a.y)<=reachOf(b)})
  for(const p of g.plans){
    const [x,y]=mid(p);if(hypot(x-a.x,y-a.y)>REACH)continue
    for(const q of GOODS){
      const n=min(h[q]||0,lacks(p,q));if(n>0){h[q]-=n;p.got[q]=(p.got[q]||0)+n}
      // Standing between a store and a site, the rover passes goods straight across
      for(const b of near)if(lacks(p,q)>0&&gives(b,q)){const m=min(rate,has(b,q),lacks(p,q));b.store[q]-=m;p.got[q]=(p.got[q]||0)+m;const [u,v]=mid(b);a.swap={x:u,y:v,q}}
    }
  }
  const put=(b,q,n,over)=>{n=min(n,h[q]||0,over?1e9:room(b,q));if(n<=0)return 0;h[q]-=n;if(h[q]<.001)h[q]=0;b.store[q]=has(b,q)+n;const [x,y]=mid(b);a.swap={x,y,q};return n}
  const t=o&&a.auto===false&&target(g,a),here=t&&near.find(b=>b===t.b||b.id===o.b)
  if(here&&(o.t==='load'||t.load)){
    const q=t.load||o.q,n=min(rate,has(here,q),ROVER-cargo(h),t.load?t.most-(h[q]||0):o.n)
    if(n>.0001&&gives(here,q)){here.store[q]-=n;h[q]=(h[q]||0)+n;a.keep[q]=true;if(!t.load)o.n-=n;const [x,y]=mid(here);a.swap={x,y,q}}
    else if(!t.load)a.order=null
    return
  }
  if(here&&(o.t==='drop'||t.drop)){
    let n=0;for(const q of GOODS)if(HOLD[here.k][q]&&(eats(here,q)||!['kiln','smelter','sifter','habitat'].includes(here.k)))n+=put(here,q,rate,here.k==='core'&&!t.drop)
    if(!n&&!t.drop)a.order=null
    return
  }
  // Freshly gathered sand and scrap go into whatever beside the rover wants them. Goods you picked up stay aboard.
  for(const q of ['sand','scrap']){
    if(!(h[q]>0)){a.keep[q]=false;continue}
    if(a.keep[q]&&!near.some(b=>b.k==='fence'))continue
    const to=near.filter(b=>room(b,q)>.01&&(eats(b,q)&&!(b.k==='fence'&&b.lvl>=DUNE)||!a.keep[q]&&(isStore(b)||b.k==='depot'))).sort((m,n)=>eats(n,q)-eats(m,q))[0]
    if(to)put(to,q,rate)
  }
  for(const q of GOODS)if(!(h[q]>0))a.keep[q]=false
}
// Tip loose sand out ahead of the rover, where it becomes a real heap
export function tip(g){
  const a=g.agent,n=a.hold.sand||0;a.harvest=false;a.order=null
  if(n<.5)return 'No sand aboard'
  const spots=[]
  for(let y=-3;y<=3;y++)for(let x=-3;x<=3;x++){
    const tx=round(a.x+cos(a.a)*2+x),ty=round(a.y+sin(a.a)*2+y),i=id(tx,ty),d=hypot(tx-a.x-cos(a.a)*2,ty-a.y-sin(a.a)*2)
    if(d<2.6&&hypot(tx-a.x,ty-a.y)>1&&!g.occ[i]&&!g.paved[i]&&g.green[i]<.1&&!g.straw[i])spots.push([d,i])
  }
  spots.sort((m,n)=>m[0]-n[0]);const use=spots.slice(0,7);if(!use.length)return 'No open ground to tip onto'
  const w=use.map(([d])=>1/(1+d)),total=w.reduce((m,v)=>m+v,0)
  use.forEach(([,i],k)=>{const m=n*UNIT*w[k]/total;g.sand[i]+=m;g.debt-=m});for(const [,i] of use)slump(g,i)
  a.hold.sand=0;return ''
}
export function caps(g){
  const w=count(g,'condenser')+count(g,'drill')+awake(g),o={ideas:99,water:100+50*w,power:40+80*count(g,'battery')}
  for(const q of GOODS){o[q]=0;for(const b of g.buildings)if(!eats(b,q))o[q]+=HOLD[b.k]?.[q]||0}
  return o
}
// Raise a plan whose goods have all arrived
function raise(g,p,dt){
  if(!p.paid){if(g.res.water<KINDS[p.k].cost[2])return false;g.res.water-=KINDS[p.k].cost[2];p.paid=true}
  p.p+=dt/KINDS[p.k].secs
  if(p.p>=1){g.plans.splice(g.plans.indexOf(p),1);finish(g,p)}
  return true
}
function work(g,dt){
  const a=g.agent;a.act=null
  handle(g,a,dt)
  let near=null,bd=REACH
  for(const p of g.plans)if(ready(p)){const [x,y]=mid(p),d=hypot(x-a.x,y-a.y);if(d<=bd){bd=d;near={p,x,y}}}
  if(near&&raise(g,near.p,dt)){a.busy=false;a.act={x:near.x,y:near.y,s:'build'};return}
  a.busy=false
  const o=a.order;if(a.auto)return
  const f=a.idle>.25&&g.buildings.find(b=>ripe(b)&&hypot(b.x-a.x,b.y-a.y)<3.2)
  if(f){a.heft=(a.heft||0)+dt;a.busy=true;a.act={x:f.x,y:f.y,s:'dig'};if(a.heft>1.2){a.heft=0;heap(g,id(f.x,f.y),f)}return}
  // Gathering happens only with Harvest on, or for the one thing that was ordered
  if(!a.harvest&&!(o&&['cut','dig','clear'].includes(o.t)))return
  const h=a.hold,free=ROVER-cargo(h)
  if(free>.1&&(!o||o.t==='cut'))for(const w of g.wrecks)if((!o||w.x===o.x&&w.y===o.y)&&hypot(w.x-a.x,w.y-a.y)<2.6){
    h.scrap=(h.scrap||0)+salvage(g,w,min(free,5*dt));a.act={x:w.x,y:w.y,s:'cut'};return
  }
  if(o?.t==='cut')return
  let best=-1,score=0
  const full=free<=.05,cx=round(o?o.x+((o.size||1)-1)/2:a.x),cy=round(o?o.y+((o.size||1)-1)/2:a.y),R=o?.t==='dig'?1.5:o?o.size/2+.8:3.2
  for(let y=-3;y<=3;y++)for(let x=-3;x<=3;x++){
    const d=hypot(x,y);if(d>R)continue
    const i=id(cx+x,cy+y),s=g.sand[i],c=g.occ[i]
    if(s<.04||c===-1)continue
    if(c>0&&kindAt(g,i)==='fence'||g.straw[i]>0)continue
    const own=c>0||c===-3||g.paved[i]||g.green[i]>.1,care=own&&s>(o?.t==='clear'?.05:.12)
    if(own&&!care)continue
    const v=care?6+s:full?0:.2+height(g,i)-d*.12
    if(v>score){score=v;best=i}
  }
  if(best>=0){
    const n=take(g,best,8*dt)
    // A full hold still clears buildings: the extra blows away
    const kept=min(free,n);g.stats.scooped+=kept;h.sand=(h.sand||0)+kept
    a.act={x:best%W,y:floor(best/W),s:'dig'}
    if(free>.05&&free-kept<=.05)say(g,'full','The hold is full. Unload beside a store or kiln, or tip it out')
  } else if(o?.t==='dig')a.order=null
}
function salvage(g,w,n){
  n=min(n,w.metal);w.metal-=n
  if(w.metal<=.01){g.wrecks.splice(g.wrecks.indexOf(w),1);g.occ[id(w.x,w.y)]=0;say(g,'spent','',w.x,w.y)}
  return n
}

// ───────────── Drones ─────────────
function errand(g,d,b){
  const [cx,cy]=mid(b),R=11,full=room(b,'sand')<8
  let best=null,score=.05
  for(let y=-R;y<=R;y++)for(let x=-R;x<=R;x++){
    const q=hypot(x,y);if(q>R||q>9&&g.occ[id(round(cx)+x,round(cy)+y)]!==-2)continue
    const tx=round(cx)+x,ty=round(cy)+y,i=id(tx,ty),s=g.sand[i],o=g.occ[i]
    if(o===-1||s<.1&&o!==-2||g.straw[i]>0||o>0&&kindAt(g,i)==='fence')continue
    let v=0
    if(o===-2)v=room(b,'scrap')>4?(d.n?2.2:5)-q*.03:0
    else if((o>0&&!['wall','fence'].includes(kindAt(g,i)))||o===-3)v=s>.15?10+s*3:0
    else if(g.green[i]>.1)v=s>.3?6+s:0
    else if(g.paved[i])v=s>.15?4+s:0
    else if(!full)v=.5+height(g,i)*.8-q*.09
    v*=.85+rnd(g)*.3
    if(v>score){score=v;best=[tx,ty,o===-2?'scrap':'sand']}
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
        if(d.what==='scrap'){const w=g.wrecks.find(w=>w.x===d.tx&&w.y===d.ty);d.load=w?min(5,w.metal):0;if(w){w.metal-=d.load;if(w.metal<=.01){g.wrecks.splice(g.wrecks.indexOf(w),1);g.occ[i]=0;say(g,'spent','',w.x,w.y)}}}
        else d.load=take(g,i,8)
        d.s='back'
      }
      continue
    }
    const tx=d.s==='go'?d.tx:hx,ty=d.s==='go'?d.ty:hy,q=hypot(tx-d.x,ty-d.y),v=4.6*max(pace,.25)*dt
    if(q<=v+.1){
      if(d.s==='go'){d.s='dig';d.t=1.1}
      else {
        b.store[d.what]=has(b,d.what)+min(room(b,d.what),d.load);d.load=0;d.s='rest';d.t=.4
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
  if(g.rain>0&&g.rain<=dt){
    const m=g.buildings.filter(b=>b.k==='moon'&&b.pool>.1)
    if(m.length)say(g,'rain',`${m.length} half-moon${m.length>1?'s are':' is'} holding water. Watch the ground around ${m.length>1?'them':'it'} darken`)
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
    b.note=!b.linked&&b.k!=='wall'?'Not linked. Connect it with a road or a relay':b.eff<=0?'Buried. Tap Dig out, or harvest beside it':b.eff<1?'Drifting under':''
    if(!b.ok)continue
    if(b.k==='turbine'){
      b.lee=shaded(g,id(b.x,b.y),1.1)
      b.run=min(g.wind,1.15)**2*7*b.eff*(b.lee?.35:1);made+=b.run
      if(b.lee&&!b.note)b.note='Sheltered from the wind'
    } else if(b.k==='solar'){b.run=2*sun*(1-dust)*b.eff;made+=b.run;if(!b.note&&sun<.1)b.note='Waiting for sunrise'}
    else if(b.k==='kiln'){
      if(has(b,'sand')<.05){b.note||='Waiting for sand';continue}
      if(room(b,'brick')<.05){b.note||='Brick is piling up. Needs a carrier';continue}
      b.want=1;used+=k.use
    } else if(b.k==='smelter'){
      if(has(b,'scrap')<.05){b.note||='Waiting for scrap';continue}
      if(room(b,'metal')<.05){b.note||='Metal is piling up. Needs a carrier';continue}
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
      b.note=b.lvl>=DUNE?'':ripe(b)?'Full of sand. Ready for people to raise':''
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
    const hot=g.wind>.6&&g.techs.includes('fire')?3:1
    if(b.k==='kiln'){const s=min(has(b,'sand'),1.2*e*hot*dt,room(b,'brick')*2);b.store.sand-=s;b.store.brick=has(b,'brick')+s/2;g.stats.brick+=s/2;if(g.wind>.6)g.stats.stormed=(g.stats.stormed||0)+s/2}
    if(b.k==='smelter'){const s=min(has(b,'scrap'),.9*e*hot*dt,room(b,'metal')*1.5);b.store.scrap-=s;b.store.metal=has(b,'metal')+s/1.5;g.stats.metal+=s/1.5}
    if(b.k==='condenser')r.water+=(.3+.3*(1-sun))*e*dt
    if(b.k==='drill'){
      const q=1.6*e*(b.back?-1:min(1,b.wet/.25))*dt
      r.water+=q;soak(g,b,3,-q*.04)
    }
    if(b.k==='sifter'){const m=min(room(b,'scrap'),(b.sift||0)*15*e);b.store.scrap=has(b,'scrap')+m;g.stats.sifted+=m;b.rate=(b.rate||0)*.98+m/dt*.02;b.sift=0}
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
      const v=q*8*(1-.25*sun)*(g.techs.includes('moons')?2:1);soak(g,b,3,v);b.given=(b.given||0)+v;g.stats.soaked+=v
    }
  }
  r.water=clamp(r.water,0,cap.water)
  g.flow={made,used,sat,water:(r.water-before)/dt}
  people(g,dt);tally(g)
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
    if(b.folk>=1&&b.near>=10)b.store.straw=has(b,'straw')+min(room(b,'straw'),.02*floor(b.folk)*dt)
  }
}

// ───────────── Hands: porters and people, who carry, build and tend ─────────────
// Cheapest walk around obstacles. Roads are quick, so good roads get used.
function path(g,x,y,tx,ty,stop){
  const s=id(round(x),round(y)),cost=new Float32Array(N).fill(1e9),from=new Int32Array(N).fill(-1),heap=[]
  const push=(f,i)=>{let n=heap.length;heap.push([f,i]);while(n){const p=n-1>>1;if(heap[p][0]<=f)break;heap[n]=heap[p];n=p}heap[n]=[f,i]}
  const pop=()=>{const r=heap[0],e=heap.pop();if(heap.length){let n=0;for(;;){let c=2*n+1;if(c>=heap.length)break;if(c+1<heap.length&&heap[c+1][0]<heap[c][0])c++;if(heap[c][0]>=e[0])break;heap[n]=heap[c];n=c}heap[n]=e}return r}
  const far=i=>hypot(i%W-tx,floor(i/W)-ty)
  cost[s]=0;push(far(s)*.55,s);let best=s,bd=far(s)
  for(let k=0;k<5000&&heap.length;k++){
    const i=pop()[1],cx=i%W,cy=floor(i/W),d=far(i)
    if(d<bd){bd=d;best=i}
    if(d<=stop)break
    for(let q=0;q<8;q++){
      const dx=[1,-1,0,0,1,1,-1,-1][q],dy=[0,0,1,-1,1,-1,1,-1][q],nx=cx+dx,ny=cy+dy
      if(nx<2||ny<2||nx>W-3||ny>W-3)continue
      const j=id(nx,ny),h=height(g,i),shut=j=>closed(g,j,h)
      if(shut(j)||q>3&&(shut(id(nx,cy))||shut(id(cx,ny))))continue
      const c=cost[i]+(q>3?1.41:1)*(road(g,j)?.58:1+min(1,abs(height(g,j)-h)))
      if(c<cost[j]-1e-4){cost[j]=c;from[j]=i;push(c+far(j)*.55,j)}
    }
  }
  const out=[];for(let i=best;i!==s&&i>=0;i=from[i])out.push([i%W,floor(i/W)])
  return out.reverse()
}
const road = (g,i) => g.paved[i]&&g.sand[i]<.3
// Two at the Hearth, one per storehouse, and everyone who has come home
export function muster(g){
  for(const b of g.buildings){
    const want=b.k==='core'?2:b.k==='yard'?1:b.k==='habitat'?floor(b.folk||0):0,mine=g.hands.filter(w=>w.home===b.id)
    if(mine.length<want){
      const [x,y]=mid(b)
      if(b.k==='habitat'&&!g.stats.helpers){g.stats.helpers=1;say(g,'folk','Someone has come home. They will carry, build and tend.',x,y)}
      for(let n=mine.length;n<want;n++)g.hands.push({home:b.id,bot:b.k!=='habitat',n:0,x:x+(n%2?1:-1)*.6,y:y+KINDS[b.k].size/2+.4,s:'rest',t:n*.5})
    }
    for(let n=want;n<mine.length;n++){const w=mine[n];if(w.n)grant(g,{[w.good]:w.n});g.hands.splice(g.hands.indexOf(w),1)}
  }
}
const carry = (g,w) => (w.bot?10:8)*(g.techs.includes('carts')?2:1)
const seek = (g,to) => to&&(to.b?g.byId.get(to.b):g.plans.find(p=>p.id===to.p))
function errandFor(g,w){
  const booked={},out={},busy=new Set(),key=to=>to.b?'b'+to.b:'p'+to.p
  for(const o of g.hands)if(o!==w&&o.s!=='rest'){
    if(o.job==='haul'){const k=key(o.to)+o.good;booked[k]=(booked[k]||0)+o.n+(o.s==='get'?o.want:0);if(o.s==='get')out[o.from+o.good]=(out[o.from+o.good]||0)+o.want}
    else if(o.tx!==undefined)busy.add(id(o.tx,o.ty))
  }
  const spare=(b,q)=>gives(b,q)?has(b,q)-(out[b.id+q]||0):0,dist=(m,x,y)=>hypot(m[0]-x,m[1]-y),full=carry(g,w)
  let best=null,score=-1e9
  const offer=(v,job)=>{if(v>score){score=v;best=job}}
  // Bring q to a place that needs it, from whichever pile makes the shortest round
  const fetch=(rank,to,at,q,need,least)=>{
    if(need<.01)return
    for(const b of g.buildings){
      const a=spare(b,q);if(a<min(least,need)-.001||to.b===b.id||isStore(b)&&to.store)continue
      const m=mid(b);offer(rank-(dist(m,w.x,w.y)+dist(m,...at))*.45+min(a,need,full)*.15,{job:'haul',s:'get',from:b.id,to:{b:to.b,p:to.p},good:q,want:min(a,need,full)})
    }
  }
  const sites=g.plans.map(p=>({p,at:mid(p)})).sort((m,n)=>!!n.p.first-!!m.p.first||dist(m.at,w.x,w.y)-dist(n.at,w.x,w.y)).slice(0,14)
  for(const {p,at} of sites){
    for(const q of GOODS){
      const need=lacks(p,q)-(booked['p'+p.id+q]||0)
      // Fill the arms: neighbouring plans want the same thing
      if(need>0)fetch((p.k==='road'?20:32)+(p.first?25:0),{p:p.id},at,q,max(need,min(full,sites.reduce((n,s)=>n+(dist(s.at,...at)<9?lacks(s.p,q):0),0))),1)
    }
    if(!w.bot&&ready(p)&&!busy.has(id(p.x,p.y)))offer((p.k==='road'?24:34)+(p.first?25:0)-dist(at,w.x,w.y)*.5,{job:'build',s:'go',to:{p:p.id},tx:p.x,ty:p.y})
  }
  for(const b of g.buildings){
    const at=mid(b)
    for(const q of ['sand','scrap'])if(eats(b,q)&&b.ok)fetch(22+(has(b,q)<6?5:0),{b:b.id},at,q,room(b,q)-(booked['b'+b.id+q]||0)-(q==='sand'?4:4),4)
  }
  for(const b of g.buildings)if(b.k==='fence'&&b.lvl<DUNE&&!ripe(b))fetch(13,{b:b.id},[b.x,b.y],'sand',room(b,'sand')-(booked['b'+b.id+'sand']||0)-b.sand/UNIT,3)
  // Clear finished goods into the nearest store with room
  for(const b of g.buildings)if(['kiln','smelter','sifter','habitat'].includes(b.k))for(const q of GOODS){
    const a=spare(b,q);if(a<5)continue
    const at=mid(b);let to=null,bd=1e9
    for(const s of g.buildings)if(isStore(s)&&room(s,q)-(booked['b'+s.id+q]||0)>=5){const d=dist(mid(s),...at);if(d<bd){bd=d;to=s}}
    if(to)offer(18+a/(HOLD[b.k][q])*10-(dist(at,w.x,w.y)+bd)*.45,{job:'haul',s:'get',from:b.id,to:{b:to.id},good:q,want:min(a,full,room(to,q))})
  }
  if(!w.bot){
    const home=g.byId.get(w.home),[hx,hy]=mid(home),reach=16
    for(const f of g.buildings)if(ripe(f)&&!busy.has(id(f.x,f.y))){
      const d=hypot(f.x-hx,f.y-hy);if(d<=reach)offer(30-hypot(f.x-w.x,f.y-w.y)*.5,{job:'raise',s:'go',tx:f.x,ty:f.y})
    }
    // Keep the town clear: shovel out whatever the drones have not reached
    for(const b of g.buildings)if(!['wall','fence'].includes(b.k)&&b.sand>.25){
      const ids=tiles(b.k,b.x,b.y),i=ids.reduce((m,j)=>g.sand[j]>g.sand[m]?j:m),d=hypot(b.x-hx,b.y-hy)
      if(d<=20&&!busy.has(i))offer(23+b.sand*6-hypot(b.x-w.x,b.y-w.y)*.45,{job:'clear',s:'go',tx:i%W,ty:floor(i/W)})
    }
    // Scrap gangs range far beyond what the drones can see
    if(g.res.scrap+g.res.metal<60)for(const k of g.wrecks){
      const d=hypot(k.x-hx,k.y-hy);if(d>34||busy.has(id(k.x,k.y)))continue
      offer((g.res.scrap+g.res.metal<25?33:24)-d*.45,{job:'salvage',s:'go',tx:k.x,ty:k.y})
    }
    if(score<14)around(g,home,12,i=>{
      if(g.green[i]<=.05||g.sand[i]<.4||g.occ[i]||busy.has(i))return
      const x=i%W,y=floor(i/W);offer(12+g.sand[i]-hypot(x-w.x,y-w.y)*.4,{job:'clear',s:'go',tx:x,ty:y})
    })
  }
  return best&&score>-14?best:null
}
// Returns true on arrival
function walk(g,w,x,y,stop,v){
  const d=hypot(x-w.x,y-w.y)
  if(d<=stop)return true
  if(!w.way||w.goal!==id(round(x),round(y))){w.way=path(g,w.x,w.y,x,y,stop);w.goal=id(round(x),round(y))}
  while(w.way.length&&hypot(w.way[0][0]-w.x,w.way[0][1]-w.y)<.65)w.way.shift()
  const [u,v2]=w.way[0]||[x,y],[m,n]=w.way[1]||[u,v2],tx=(u*2+m)/3,ty=(v2*2+n)/3,q=hypot(tx-w.x,ty-w.y)||1,k=min(v,q)
  w.x+=(tx-w.x)/q*k;w.y+=(ty-w.y)/q*k
  return false
}
function release(w){w.s='rest';w.job=null;w.t=.3;w.way=null;w.tx=undefined}
function labour(g,dt){
  if(g.frame%60===0)muster(g)
  const shifts=g.techs.includes('shifts')
  for(const w of g.hands){
    const home=g.byId.get(w.home),i=id(round(w.x),round(w.y)),brisk=!w.bot&&shifts?1.5:1
    const v=(w.bot?1.8:2.3)*brisk*(road(g,i)?1.8:g.sand[i]>1?.8:1)*dt
    // People wait storms out at home; machines plod on
    const hide=!w.bot&&!shifts&&g.wind>.72
    if(hide&&!w.n&&w.job!=='home'){w.job='home';w.s='home';w.way=null;w.tx=undefined}
    if(w.s==='rest'){
      w.t-=dt
      if(w.t<=0&&!hide){
        const j=errandFor(g,w);w.t=1+rnd(g)*.5
        if(j){Object.assign(w,j);w.way=null}
        else if(hypot(w.x-mid(home)[0],w.y-mid(home)[1])>4){w.s='home';w.job='home';w.way=null}
      }
    } else if(w.s==='home'){
      const [x,y]=mid(home);if(walk(g,w,x,y,KINDS[home.k].size/2+.8,v))release(w)
      else if(!hide&&g.frame%90===0&&w.job==='home'){const j=errandFor(g,w);if(j){Object.assign(w,j);w.way=null}}
    } else if(w.s==='get'){
      const b=g.byId.get(w.from);if(!b||!seek(g,w.to)||!gives(b,w.good)){release(w);continue}
      const [x,y]=mid(b)
      if(walk(g,w,x,y,KINDS[b.k].size/2+.9,v)){w.n=min(w.want,has(b,w.good));b.store[w.good]-=w.n;w.s='put';w.way=null}
    } else if(w.s==='put'){
      let t=seek(g,w.to)
      // A finished or cancelled site leaves goods in hand: pass them on, or put them away
      if(!t||w.to.p&&lacks(t,w.good)<=0){
        t=g.plans.filter(p=>lacks(p,w.good)>0).map(p=>({p,d:hypot(p.x-w.x,p.y-w.y)})).filter(o=>o.d<12).sort((m,n)=>m.d-n.d)[0]?.p
        if(t)w.to={p:t.id}
        else{t=nearestB(g,w,b=>isStore(b)&&room(b,w.good)>=1)?.b||g.buildings[0];w.to={b:t.id}}
        w.way=null
      }
      const [x,y]=mid(t),size=KINDS[t.k].size
      if(walk(g,w,x,y,size/2+.9,v)){
        if(w.to.p){const n=min(w.n,lacks(t,w.good));t.got[w.good]=(t.got[w.good]||0)+n;w.n-=n;g.stats.hauled+=n}
        else{const n=isStore(t)&&room(t,w.good)<w.n?w.n:min(w.n,room(t,w.good));t.store[w.good]=has(t,w.good)+n;w.n-=n;g.stats.hauled+=n;if(w.n>.01)w.to={b:g.buildings[0].id}}
        if(w.n<=.01){w.n=0;release(w)}
      }
    } else if(w.s==='go'){
      if(w.job==='build'&&!seek(g,w.to)){release(w);continue}
      if(walk(g,w,w.tx,w.ty,1.6,v)){w.s='work';w.t=2.2}
    } else if(w.s==='work'){
      if(w.job==='build'){
        const p=seek(g,w.to);if(!p||!raise(g,p,dt*.6*brisk))release(w)
        continue
      }
      w.t-=dt*brisk
      if(w.t<=0){
        const i=id(w.tx,w.ty),f=g.occ[i]>0&&g.byId.get(g.occ[i])
        if(w.job==='raise'&&f&&f.k==='fence'){heap(g,i,f)}
        if(w.job==='clear')take(g,i,6)
        const k=w.job==='salvage'&&g.wrecks.find(k=>k.x===w.tx&&k.y===w.ty)
        if(k){
          w.n=salvage(g,k,carry(g,w));w.good='scrap'
          const to=nearestB(g,w,b=>b.k==='smelter'&&b.ok&&room(b,'scrap')>4)||nearestB(g,w,b=>!eats(b,'scrap')&&room(b,'scrap')>4)
          Object.assign(w,{job:'haul',s:'put',to:{b:(to?.b||g.buildings[0]).id},way:null,tx:undefined});continue
        }
        release(w)
      }
    }
  }
}
// Fix what the fence has caught, and broaden its foot, so the dune can climb
function heap(g,i,f){
  const n=has(f,'sand');f.store.sand=0;g.sand[i]+=n*UNIT;g.debt-=n*UNIT
  lock(g,[i]);f.lvl++;g.stats.raised++;g.rev++
  for(let k=0;k<8;k+=2){const j=id(i%W+SIDES[k],floor(i/W)+SIDES[k+1]);if(!g.occ[j]&&!g.paved[j]){const m=g.sand[j]*.5;g.sand[j]-=m;g.floor[j]+=m}}
  if(f.lvl>=DUNE){g.green[i]=.7;say(g,'dune',g.stats.duned?'':'A dune is finished and planted. It will hold far more than a wall.',f.x,f.y);g.stats.duned=1}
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
  const rot=(1+max(0,g.wind-.5)*2)/420
  for(let i=0;i<N;i++){
    if(g.straw[i]>0){g.straw[i]=max(0,g.straw[i]-rot);if(!g.green[i]&&rnd(g)<.06)sow(g,i)}
    let v=g.green[i]
    if(v<=0)continue
    const s=g.sand[i]
    // Roots climb through what settles on them, and hold it
    if(s>0){const r=min(s,.004+.022*v*(1+wet[i]));g.sand[i]-=r;g.floor[i]+=r}
    if(s>.55)v-=.025*(s-.35)
    // Dry ground cannot carry a full canopy, unless something waters it
    else if(g.aqua[i]<.06&&wet[i]<.1&&!g.rain&&!g.straw[i])v+=v>.4?-.004:0
    else if(v<1)v+=(g.straw[i]>0?3:1)*(.004+.02*wet[i]+(g.rain?.02:0))*(tend[i]?1.8:1)
    if(v<=0){g.green[i]=0;loosen(g,i);continue}
    g.green[i]=min(1,v)
    g.aqua[i]=max(0,g.aqua[i]-v*(isTree(g,i)?.004:.0007))
    if(v>.85&&rnd(g)<.0022+.006*g.aqua[i]+(wet[i]?.01:0)+(tend[i]?.006:0)+(g.rain?.02:0)){
      const k=floor(rnd(g)*4)*2;sow(g,id(i%W+SIDES[k],floor(i/W)+SIDES[k+1]))
    }
  }
  // A planted dune climbs with whatever banks against it, so nothing ever ramps over
  for(const f of g.buildings)if(f.k==='fence'&&f.lvl>=DUNE){
    const i=id(f.x,f.y)
    for(let k=0;k<8;k+=2){
      const j=id(f.x+SIDES[k],f.y+SIDES[k+1]),over=height(g,j)-g.floor[i]-.2
      if(over>0&&g.sand[j]>0&&!g.occ[j]){const m=min(over/2,g.sand[j],.2);g.sand[j]-=m;g.floor[i]+=m;g.rev++}
    }
  }
  // Wherever the ground is wet enough, the desert flowers on its own
  for(let n=0;n<30;n++){const i=floor(rnd(g)*N);if(g.aqua[i]>.44&&rnd(g)<(g.aqua[i]-.4)*1.5)sow(g,i)}
  census(g)
}
// Neighbouring ground shares water. Rain soaks best where roots have opened the soil.
function seep(g){
  const a=g.aqua,b=new Float32Array(N)
  for(let i=0;i<N;i++){
    const x=i%W,y=floor(i/W),n=(a[id(x+1,y)]+a[id(x-1,y)]+a[id(x,y+1)]+a[id(x,y-1)])/4
    b[i]=clamp(a[i]+(n-a[i])*.35+(g.rain?(g.paved[i]||g.occ[i]===-1?0:.0006+.0035*g.green[i]):0),0,1)
  }
  g.aqua=b
}
function sow(g,i){
  if(g.occ[i]||g.paved[i]||g.green[i]>0||g.rock[i]>1||g.plans.some(p=>planTiles(p).includes(i)))return
  lock(g,[i]);g.green[i]=.05
}

function goals(g){
  for(const k of g.techs)if(TECHS[k]&&!g.tried.includes(k)){const [a,b]=TECHS[k].now(g);if(a>=b){g.tried.push(k);g.res.ideas=min(99,g.res.ideas+3);say(g,'tried',`${TECHS[k].name} put to use. 3 ideas gained`)}}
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
  move(g,dt);work(g,dt);fly(g,dt);labour(g,dt);weather(g,dt);drift(g,dt)
  if(g.frame%6===0)economy(g,.1)
  if(g.frame%60===0){life(g);goals(g)}
}

// ───────────── Saves ─────────────
const ARRAYS={floor:Float32Array,sand:Float32Array,rock:Float32Array,green:Float32Array,straw:Float32Array,aqua:Float32Array,paved:Uint8Array,slab:Uint8Array}
export function save(g){
  const o={...g,events:[],hands:g.hands.map(({fx,fy,fa,...w})=>w),agent:{...g.agent,swap:null}}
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
    if(k==='slab'&&!g.slab){g.slab=g.paved.slice();continue}
    if(!g[k]){g[k]=new ARRAYS[k](N).fill(k==='aqua'?clamp(g.table/100,.2,.7):0);continue}
    const u=Uint8Array.from(atob(g[k]),c=>c.charCodeAt(0));g[k]=new ARRAYS[k](u.buffer)
    if(g[k].length!==N)throw Error('Damaged save')
  }
  // Before goods were physical, everything was in one pool. It wakes up in the Hearth.
  if(!g.hands){
    const old=g.res,c=g.buildings[0];g.hands=[];g.tried=[];g.agent.hold={};delete g.crews
    c.store={sand:old.sand||0,brick:old.brick||0,metal:old.metal||0,straw:old.straw||0}
    for(const b of g.buildings.slice(1)){if(HOLD[b.k])b.store={};if(b.k==='fence')b.lvl=min(DUNE,b.lvl);if(b.k==='moon')b.given=0}
    for(const d of g.drones)if(d.what==='metal')d.what='scrap'
    g.techs=g.techs.map(k=>({crews:'shifts',weave:'moons'})[k]||k)
    g.plans=g.plans.map(p=>({id:g.next++,k:p.k,x:p.x,y:p.y,p:0,got:p.paid?Object.fromEntries(GOODS.map(q=>[q,cost(p.k,q)])):{}}))
    Object.assign(g.stats,{metal:g.stats.metal||0,hauled:0});if(g.goal>=3)g.goal=g.won?GOALS.length:g.goal+1
  }
  g.agent.ix=g.agent.iy=0;g.agent.order??=null;g.agent.harvest??=false;delete g.agent.aim;delete g.agent.spot
  index(g)
  // Older worlds keep their paving, and their buildings gain pads
  if(!g.roads){
    g.roads=[]
    for(const p of g.plans)if(!KINDS[p.k])for(const q in p.got)g.buildings[0].store[q]=(g.buildings[0].store[q]||0)+p.got[q]
    g.plans=g.plans.filter(p=>KINDS[p.k])
    for(const b of g.buildings)if(YARD.includes(b.k))apron(g,b)
    surface(g)
  }
  link(g);census(g);if(!g.hands.length)muster(g)
  tally(g)
  return g
}
