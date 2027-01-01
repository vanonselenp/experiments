import test from 'node:test'
import assert from 'node:assert/strict'
import * as S from '../docs/niore/sim.mjs'

const run=(g,secs)=>{for(let i=0;i<secs*S.HZ;i++)S.step(g)}
// Goods are physical, so test supplies go into the Hearth
const stock=(g,o)=>{g.buildings[0].store={...o};g.agent.hold={};S.tally(g)}
const give=g=>{stock(g,{brick:200,metal:160,sand:160,straw:60});g.res.water=100;g.res.power=40}
// Build with the goods already delivered
function raise(g,k,x,y){
  give(g);assert.equal(S.why(g,k,x,y),'');assert.ok(S.plan(g,k,x,y))
  const p=g.plans.at(-1),c=S.KINDS[k].cost;p.got={brick:c[0],metal:c[1],sand:c[3]||0,straw:c[4]||0}
  Object.assign(g.agent,{x:x-1.5,y:y-1.5,vx:0,vy:0})
  for(let i=0;i<900&&g.plans.includes(p);i++)S.step(g)
  assert.ok(!g.plans.includes(p),`${k} was not built`)
}
// Level sand and a steady east wind, for controlled comparisons
function flat(depth=1){
  const g=S.create(3);g.wrecks=[];g.cisterns=[]
  g.rock.fill(0);g.floor.fill(0);g.paved.fill(0);g.sand.fill(depth);g.debt=0;S.index(g);S.link(g)
  g.wa=0;g.wx=1;g.wy=0
  return g
}
const gust=(g,polls)=>{for(let i=0;i<polls*S.N;i++)S.blow(g,Math.floor(S.rnd(g)*S.N))}

test('sand is conserved through calm, storm, digging and planting',()=>{
  const g=S.create(5),before=S.mass(g)
  raise(g,'irrigator',50,54);run(g,200)
  assert.ok(g.stats.storms>=1||g.storm.hit);assert.ok(g.stats.scooped>5)
  assert.ok(Math.abs(S.mass(g)-before)<.5,`${before} became ${S.mass(g)}`)
  assert.ok(g.sand.every(v=>v>=0))
})
test('calm keeps the desert moving; storms move it far more',()=>{
  const moved=wind=>{
    const g=S.create(9);g.agent.x=20;const a=g.sand.slice()
    for(let i=0;i<20*S.HZ;i++){g.storm.at=1e9;g.wind=wind;S.step(g)}
    return a.reduce((n,v,i)=>n+Math.abs(v-g.sand[i]),0)
  }
  const calm=moved(.35),storm=moved(1)
  assert.ok(calm>20);assert.ok(storm>calm*3,`${calm} against ${storm}`)
})
test('a wall holds sand on its windward side and shades its lee',()=>{
  const g=flat(.4)
  for(let y=40;y<=56;y++)g.buildings.push({id:g.next++,k:'wall',x:60,y})
  S.index(g)
  assert.ok(S.shaded(g,S.id(62,48)));assert.ok(!S.shaded(g,S.id(52,36)))
  gust(g,6)
  const mean=x=>{let n=0;for(let y=44;y<=52;y++)n+=g.sand[S.id(x,y)];return n/9}
  assert.ok(mean(59)>mean(64)+.3,`${mean(59)} against ${mean(64)}`)
})
test('roots hold ground that open sand loses',()=>{
  const g=flat(.5);for(let y=20;y<30;y++)for(let x=20;x<30;x++)g.green[S.id(x,y)]=1
  const i=S.id(24,24);let kept=0
  for(let n=0;n<200;n++){const a=g.sand[i];S.blow(g,i);kept+=g.sand[i]>=a}
  assert.equal(kept,200)
})
test('turbines surge in storms, and shelter weakens them',()=>{
  const g=S.create(4);raise(g,'turbine',42,48)
  const b=g.buildings.at(-1),read=w=>{for(let i=0;i<30;i++){g.wind=w;g.storm.at=1e9;S.step(g)}return b.run}
  g.sand[S.id(42,48)]=0;const calm=read(.35),storm=read(1)
  assert.ok(storm>calm*5)
  g.agent.x=60;for(let y=45;y<52;y++)for(let x=39;x<46;x++)g.sand[S.id(x,y)]=3
  read(1);assert.equal(b.run,0);assert.match(b.note,/Buried/)
})
test('relays extend the network and burial note clears when linked',()=>{
  const g=S.create(4)
  g.buildings.push({id:g.next++,k:'solar',x:66,y:48});S.index(g);S.link(g)
  assert.equal(g.buildings.at(-1).linked,false)
  g.buildings.push({id:g.next++,k:'relay',x:58,y:48});S.index(g);S.link(g)
  assert.equal(g.buildings.find(b=>b.k==='solar').linked,true)
})
test('recycling refunds the full cost and cancelling a plan costs nothing',()=>{
  const g=S.create(4);raise(g,'kiln',49,44)
  stock(g,{brick:50,metal:50});g.hands=[];g.byId.get(g.occ[S.id(50,45)]).store={};S.tally(g)
  assert.ok(S.erase(g,50,45));assert.equal(g.res.brick,60);assert.equal(g.res.metal,54)
  S.plan(g,'kiln',49,44);S.erase(g,49,44)
  assert.equal(g.plans.length,0);assert.equal(g.res.brick,60)
  assert.equal(S.erase(g,48,48),false)
})
test('the agent can always leave ground that closed around it',()=>{
  const g=S.create(4)
  g.buildings.push({id:g.next++,k:'depot',x:53,y:50});S.index(g);S.link(g)
  Object.assign(g.agent,{x:53.98,y:49.44,ix:-1,iy:-.4});run(g,1)
  assert.ok(g.agent.x<53)
})
test('autopilot finds its way around slim structures to a distant plan',()=>{
  const g=S.create(4);for(const y of [44,46,48,50,52])g.buildings.push({id:g.next++,k:'turbine',x:42,y})
  S.index(g);S.link(g);give(g);Object.assign(g.agent,{x:40.6,y:48})
  S.plan(g,'habitat',51,55);run(g,45)
  assert.ok(g.buildings.some(b=>b.k==='habitat'))
})
// Structures placed directly, for controlled comparisons
function put(g,k,x,y,extra={}){
  for(const i of S.tiles(k,x,y)){g.floor[i]=S.height(g,i);g.sand[i]=0}
  const b={id:g.next++,k,x,y,eff:1,ok:1,note:'',store:S.HOLD[k]?{}:undefined,...extra};g.buildings.push(b);S.index(g);S.link(g);return b
}
test('most of the desert keeps its sand through storms',()=>{
  const g=S.create(7);g.agent.x=g.agent.y=5
  while(g.stats.storms<6){g.agent.idle=0;S.step(g)}
  let bare=0,n=0;for(let i=0;i<S.N;i++)if(!g.occ[i]&&!g.paved[i]){n++;bare+=g.sand[i]<.1}
  assert.ok(bare/n<.2,`${(bare/n*100).toFixed(0)}% bare`)
})
test('a half-moon traps rain, holds it, then feeds the ground beneath',()=>{
  const wet=moon=>{
    const g=flat(0);const b=moon&&put(g,'moon',60,60,{pool:0});g.aqua.fill(.1);g.rain=16
    g.storm.at=1e9;run(g,16);const pool=b?b.pool:0;run(g,90)
    return [pool,S.ground(g,{k:'moon',x:60,y:60},3),b?b.pool:0]
  }
  const [pool,ground,left]=wet(true),[,plain]=wet(false)
  assert.ok(pool>.8);assert.ok(ground>plain+.05,`${ground} against ${plain}`);assert.ok(left<.05)
  const sandy=flat(1.5),hard=flat(0)
  assert.ok(S.runoff(hard,60,60)>S.runoff(sandy,60,60)*2)
})
test('plants drink the ground down, and dry ground thins them',()=>{
  const g=flat(0);g.aqua.fill(.07);g.storm.at=1e9
  for(let y=20;y<60;y++)for(let x=20;x<60;x++)g.green[S.id(x,y)]=1
  const i=S.id(40,40);run(g,60)
  assert.ok(g.aqua[i]<.06);assert.ok(g.green[i]<1)
})
test('a drill pumps the ground, and returns surplus when stores are full',()=>{
  const g=S.create(4),b=put(g,'drill',50,44);g.storm.at=1e9
  g.res.water=20;g.res.power=40;g.wind=.35;const a=S.ground(g,b,3);run(g,20)
  assert.ok(g.res.water>20&&S.ground(g,b,3)<a)
  g.aqua.fill(.2);for(let n=0;n<20;n++){g.res.water=S.caps(g).water;g.res.power=40;run(g,1)}
  assert.ok(b.back&&S.ground(g,b,3)>.2)
})
test('people heap a fence into a finished, planted dune; without them it stays a fence',()=>{
  const lift=folk=>{
    const g=S.create(4),f=put(g,'fence',55,56,{lvl:0});g.storm.at=1e9
    if(folk)put(g,'habitat',50,54,{folk})
    for(let y=52;y<64;y++)for(let x=46;x<60;x++){const i=S.id(x,y);if(g.occ[i])continue;g.green[i]=1;g.floor[i]+=g.sand[i];g.sand[i]=0}
    g.agent.x=20;g.agent.y=20;g.hands=g.hands.filter(w=>!w.bot)
    for(let n=0;n<120;n++){stock(g,{sand:80,metal:90});g.res.water=80;g.res.power=40;g.agent.idle=0;run(g,1);g.hands=g.hands.filter(w=>!w.bot)}
    return [f.lvl,g.green[S.id(55,56)]]
  }
  const [level,green]=lift(4);assert.equal(level,S.DUNE);assert.ok(green>.5);assert.equal(lift(0)[0],0)
})
test('a ring of finished dunes seals a basin that walls cannot',()=>{
  const gain=mode=>{
    const g=S.create(3);g.agent.x=g.agent.y=5
    for(let n=-10;n<=10;n++)for(const [x,y] of [[n,-10],[n,10],[-10,n],[10,n]]){
      const i=S.id(48+x,48+y);if(g.occ[i])continue
      g.floor[i]=S.height(g,i)+(mode==='fence'?2.75:0);g.sand[i]=0
      g.buildings.push({id:g.next++,k:mode,x:48+x,y:48+y,eff:1,ok:1,note:'',lvl:S.DUNE,store:{}});g.occ[i]=1
    }
    S.index(g);S.link(g)
    const inside=()=>{let m=0;for(let y=-9;y<=9;y++)for(let x=-9;x<=9;x++)m+=g.sand[S.id(48+x,48+y)];return m}
    const a=inside();while(g.stats.storms<5){g.agent.idle=0;S.step(g)}return inside()-a
  }
  const dune=gain('fence'),wall=gain('wall');assert.ok(dune<15,`dune ring let in ${dune}`);assert.ok(wall>60,`walls let in ${wall}`)
})
test('goods travel: carriers feed the kiln and clear its brick with no help',()=>{
  const g=S.create(4);g.storm.at=1e9;put(g,'kiln',52,44);stock(g,{sand:80});g.agent.x=20
  const k=g.buildings.at(-1);let seen=false
  for(let n=0;n<120;n++){g.agent.idle=0;g.res.power=40;run(g,1);seen||=k.store.sand>5&&g.buildings[0].store.sand<80}
  assert.ok(seen);assert.ok(g.stats.hauled>40);assert.ok(g.buildings[0].store.brick>8,JSON.stringify(g.buildings[0].store))
})
test('carriers stock a building site, and people raise it, while the rover is away',()=>{
  const g=S.create(4);g.storm.at=1e9;put(g,'habitat',44,53,{folk:4});g.agent.x=10;g.agent.y=10
  for(let y=52;y<60;y++)for(let x=38;x<50;x++)if(!g.occ[S.id(x,y)])g.green[S.id(x,y)]=1
  stock(g,{brick:60,metal:30});S.plan(g,'battery',51,46)
  for(let n=0;n<90;n++){g.agent.idle=0;g.res.water=80;g.res.power=40;run(g,1)}
  assert.ok(g.buildings.some(b=>b.k==='battery'))
})
test('roads get goods there faster',()=>{
  const hauled=paved=>{const g=S.create(4);g.storm.at=1e9;put(g,'kiln',62,47);g.agent.x=20;g.wind=.2
    for(let x=50;x<62;x++)for(const y of [47,48]){const i=S.id(x,y);if(g.occ[i]>0)continue;g.sand[i]=0;g.floor[i]=1.25;g.paved[i]=paved&&!g.occ[i]?1:0}
    g.buildings.push({id:g.next++,k:'relay',x:55,y:50,eff:1,ok:1,note:''});S.index(g);S.link(g)
    for(let n=0;n<90;n++){g.buildings[0].store.sand=80;g.agent.idle=0;g.res.power=40;run(g,1)}return g.stats.hauled}
  const road=hauled(true),sand=hauled(false);assert.ok(road>sand*1.2,`${road} against ${sand}`)
})
test('the rover fills its hold, unloads at a store, then goes back to digging',()=>{
  const g=S.create(4);g.storm.at=1e9;Object.assign(g.agent,{x:48,y:55});g.hands=[]
  let full=false,back=false
  for(let n=0;n<450;n++){
    run(g,.1);const c=S.cargo(g.agent.hold),stored=g.buildings[0].store.sand||0
    assert.ok(c<=S.ROVER+.01);full||=c>39;back||=stored>30&&g.agent.act?.s==='dig'
  }
  assert.ok(full);assert.ok(back);assert.ok(g.buildings[0].store.sand>60)
})
test('scrap becomes metal only through a smelter',()=>{
  const g=S.create(4);g.storm.at=1e9;stock(g,{scrap:30});g.agent.x=20;for(let n=0;n<30;n++){g.agent.idle=0;run(g,1)}
  assert.ok(g.res.metal<1e-6);put(g,'smelter',52,44);for(let n=0;n<120;n++){g.agent.idle=0;g.res.power=40;run(g,1)}
  assert.ok(g.stats.metal>8,`${g.stats.metal}`)
})
test('sifters earn scrap from blowing sand, most of it in storms',()=>{
  const earn=wind=>{const g=S.create(4);put(g,'sifter',42,44);const m=g.stats.sifted
    for(let i=0;i<60*S.HZ;i++){g.wind=wind;g.storm.at=1e9;g.res.power=40;g.agent.idle=0;g.buildings.at(-1).store.scrap=0;S.step(g)}return g.stats.sifted-m}
  const calm=earn(.35),storm=earn(1);assert.ok(storm>calm*3&&storm>2,`${calm} then ${storm}`)
})
test('ideas need people, and buy a technique once',()=>{
  const g=S.create(4);put(g,'study',50,44);const h=put(g,'habitat',45,44,{folk:0});run(g,5)
  assert.equal(g.res.ideas,0);h.folk=4;run(g,5);assert.ok(g.res.ideas>0)
  g.res.ideas=6;assert.ok(!S.unlocked(g).includes('fence'));assert.ok(S.learn(g,'fence'))
  assert.ok(S.unlocked(g).includes('fence'));assert.equal(g.res.ideas,1);assert.equal(S.learn(g,'fence'),false);assert.equal(S.learn(g,'straw'),false)
})
test('worlds saved before groundwater still open and run',()=>{
  const g=S.create(6);run(g,5);const o=JSON.parse(S.save(g))
  for(const k of ['aqua','straw','hands','tried','techs'])delete o[k]
  for(const b of o.buildings)delete b.store;delete o.agent.hold
  o.res={sand:9,brick:9,metal:9,water:9,power:9};o.stats={scooped:1,brick:1,storms:1,rains:0};o.table=60;o.goal=7
  const h=S.load(JSON.stringify(o));run(h,30)
  assert.ok(Number.isFinite(h.res.metal+h.res.straw+h.res.ideas+h.table+h.res.sand));assert.ok(Math.abs(h.aqua[0]-.6)<.1);assert.ok(h.res.brick>=5&&h.hands.length===2)
})
test('a save resumes exactly where it stopped',()=>{
  const g=S.create(6);raise(g,'depot',53,50);run(g,30)
  const h=S.load(S.save(g));run(g,20);run(h,20)
  assert.deepEqual([...h.sand],[...g.sand]);assert.deepEqual(h.hands,g.hands);assert.deepEqual(h.res,g.res);assert.deepEqual(h.drones,g.drones)
  assert.throws(()=>S.load('{"v":0}'))
})
test('a scripted settler turns sand into a garden and brings someone home',()=>{
  const g=S.create(7),order=[['kiln',53,48],['turbine',42,46],['depot',53,52],['smelter',53,44],['turbine',42,48],['condenser',45,51],['irrigator',49,56],['condenser',46,51],['turbine',42,50],['habitat',51,56]]
  for(let q=0;q<600*4&&!g.people;q++){
    if(!g.plans.length&&order.length&&S.unlocked(g).includes(order[0][0])){
      const [k,x,y]=order[0];S.plan(g,k,x,y)?order.shift():order[0][1]++
    }
    // The rover runs itself between jobs. Only fresh wrecks need a driver.
    const a=g.agent,need=g.res.metal+g.res.scrap<14&&S.cargo(a.hold)<20,t=need&&g.wrecks.map(w=>[w.x,w.y,Math.hypot(w.x-a.x,w.y-a.y)]).sort((m,n)=>m[2]-n[2])[0]
    const w=t&&t[2]>2.1&&S.route(g,a.x,a.y,t[0],t[1],1.6)
    if(w){const d=Math.hypot(w[0]-a.x,w[1]-a.y)||1;a.ix=(w[0]-a.x)/d;a.iy=(w[1]-a.y)/d}else a.ix=a.iy=0
    run(g,1/4)
  }
  assert.ok(g.greens>=20,`${g.greens} green`);assert.ok(g.people>=1,`goal ${g.goal}, ${JSON.stringify(g.res)}`)
})
const bends=pts=>{let worst=0;for(let i=1;i<pts.length-1;i++){const a=Math.atan2(pts[i][1]-pts[i-1][1],pts[i][0]-pts[i-1][0]),b=Math.atan2(pts[i+1][1]-pts[i][1],pts[i+1][0]-pts[i][0]);worst=Math.max(worst,Math.abs(Math.atan2(Math.sin(b-a),Math.cos(b-a))))}return worst}
test('a hard right-angled stroke becomes a smooth road, and a straight one bows',()=>{
  const g=flat(1),corner=S.shape(g,[[20,20],[25,20],[30,20],[30,25],[30,30]])
  assert.ok(bends(corner)<.45,`sharpest turn ${bends(corner)}`)
  assert.ok(Math.hypot(corner[0][0]-20,corner[0][1]-20)<.01&&Math.hypot(corner.at(-1)[0]-30,corner.at(-1)[1]-30)<.01)
  const line=S.shape(g,[[20,40],[40,40]]);assert.ok(Math.max(...line.map(p=>Math.abs(p[1]-40)))>.4)
})
test('a road links a distant building, and lifting the road cuts it off',()=>{
  const g=S.create(4);g.storm.at=1e9;g.wrecks=[];S.index(g);const b=put(g,'kiln',61,48);assert.equal(b.linked,false)
  const before=S.mass(g);assert.equal(S.draw(g,[[52,48],[57,47],[61.5,48.5]]),'')
  const roads=g.plans.filter(p=>p.k==='road');assert.ok(roads.length)
  for(const p of roads)p.got={sand:p.sand}
  Object.assign(g.agent,{x:56,y:50});run(g,12)
  assert.equal(g.plans.length,0);assert.equal(b.linked,true);assert.ok(Math.abs(S.mass(g)-before)<.5)
  const t=g.roads[0].tiles[0];assert.ok(S.erase(g,t%S.W,Math.floor(t/S.W)));assert.equal(b.linked,false)
})
test('working buildings stand on their own pad and ask for a road home',()=>{
  const g=S.create(4);raise(g,'depot',57,47);const b=g.buildings.at(-1)
  assert.ok(b.apron.length>=6&&b.apron.every(i=>g.paved[i]));assert.ok(g.plans.some(p=>p.k==='road')||b.linked)
  S.erase(g,57,47);assert.ok(b.apron.every(i=>!g.paved[i]||g.slab[i]||g.roads.some(w=>w.tiles.includes(i))))
})
test('worlds paved in squares keep their paving, and their buildings gain pads',()=>{
  const g=S.create(6);put(g,'depot',57,52);const i=S.id(54,50);g.paved[i]=1
  const o=JSON.parse(S.save(g));delete o.slab;delete o.roads;for(const b of o.buildings)delete b.apron
  o.plans=[{id:900,k:'pave',x:56,y:50,p:0,got:{brick:1}}];const brick=o.buildings[0].store.brick
  const h=S.load(JSON.stringify(o));assert.equal(h.paved[i],1);assert.ok(h.buildings.at(-1).apron.length)
  assert.equal(h.plans.length,0);assert.equal(h.buildings[0].store.brick,brick+1);run(h,5);assert.equal(h.paved[i],1)
})
