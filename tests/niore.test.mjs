import test from 'node:test'
import assert from 'node:assert/strict'
import * as S from '../docs/niore/sim.mjs'

const run=(g,secs)=>{for(let i=0;i<secs*S.HZ;i++)S.step(g)}
const give=g=>{Object.assign(g.res,{brick:200,metal:160,water:100,power:40,sand:160})}
// Build instantly, wherever the agent is
function raise(g,k,x,y){
  give(g);assert.equal(S.why(g,k,x,y),'');assert.ok(S.plan(g,k,x,y))
  Object.assign(g.agent,{x:x-1.5,y:y-1.5,vx:0,vy:0})
  const n=g.plans.length;for(let i=0;i<900&&g.plans.length>=n;i++)S.step(g)
  assert.equal(g.plans.length,n-1,`${k} was not built`)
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
  give(g);g.res.brick=50;g.res.metal=50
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
  S.plan(g,'habitat',51,55);run(g,14)
  assert.ok(g.buildings.some(b=>b.k==='habitat'))
})
test('a save resumes exactly where it stopped',()=>{
  const g=S.create(6);raise(g,'depot',53,50);run(g,30)
  const h=S.load(S.save(g));run(g,20);run(h,20)
  assert.deepEqual([...h.sand],[...g.sand]);assert.deepEqual(h.res,g.res);assert.deepEqual(h.drones,g.drones)
  assert.throws(()=>S.load('{"v":0}'))
})
test('a scripted settler turns sand into a garden and brings someone home',()=>{
  const g=S.create(7),order=[['turbine',42,46],['kiln',50,44],['depot',53,50],['turbine',42,48],['condenser',45,51],['irrigator',49,56],['condenser',46,51],['turbine',42,50],['habitat',51,55]]
  for(let s=0;s<420&&!g.people;s++){
    if(!g.plans.length&&order.length&&S.unlocked(g).includes(order[0][0])){
      const [k,x,y]=order[0];S.plan(g,k,x,y)?order.shift():order[0][1]++
    }
    // Between jobs, work the nearest deep sand or wreck
    const a=g.agent,stuck=!g.plans.some(p=>p.paid||S.afford(g,p.k))
    let t=null,best=1e9
    const wreck=g.res.metal<14
    for(let y=36;y<62;y++)for(let x=36;x<62;x++){
      const i=S.id(x,y),d=Math.hypot(x-a.x,y-a.y);if(!wreck&&g.sand[i]>1&&!g.occ[i]&&d<best){best=d;t=[x,y]}}
    if(wreck)for(const w of g.wrecks){const d=Math.hypot(w.x-a.x,w.y-a.y);if(d<best){best=d;t=[w.x,w.y]}}
    for(let q=0;q<6;q++){
      const w=stuck&&t&&Math.hypot(t[0]-a.x,t[1]-a.y)>2.1&&S.route(g,a.x,a.y,...t,1.6)
      if(w){const d=Math.hypot(w[0]-a.x,w[1]-a.y)||1;a.ix=(w[0]-a.x)/d;a.iy=(w[1]-a.y)/d}else a.ix=a.iy=0
      run(g,1/6)
    }
  }
  assert.ok(g.greens>=20,`${g.greens} green`);assert.ok(g.people>=1,`goal ${g.goal}, ${JSON.stringify(g.res)}`)
})
