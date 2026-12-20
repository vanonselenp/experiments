import test from 'node:test'
import assert from 'node:assert/strict'
import {start,tick,order,home,dock,mast,at,mass,install,tow,seed,wake,score,power,driveStep,driveHz,steer} from '../docs/sunward-foothold/sim.mjs'

function driveFor(g,frames){
  for(let frame=0;frame<frames;frame++)if(driveStep(g))tick(g)
}
test('continuous steering turns and stops between world ticks',()=>{
  const g=start()
  steer(g,3)
  driveFor(g,9)
  assert.ok(Math.abs(g.pilot.y-15.7)<1e-8)
  steer(g,0)
  driveFor(g,12)
  assert.ok(Math.abs(g.pilot.x-11.4)<1e-8)
  assert.equal(g.t,0)
  steer(g,null)
  const stopped={...g.pilot}
  driveFor(g,driveHz)
  assert.deepEqual(g.pilot,stopped)
  assert.equal(g.t,1)
  steer(g,1)
  steer(g,null,true)
  driveFor(g,driveHz)
  assert.equal(g.ship,dock+48)
  assert.ok(Math.abs(g.pilot.y-stopped.y-1)<1e-8)
})
test('terrain speed, obstacles and mid-drive checkpoint',()=>{
  const g=start()
  steer(g,2)
  driveFor(g,driveHz/2)
  assert.equal(g.ship,dock-1)
  const copy=JSON.parse(JSON.stringify(g))
  for(const state of [g,copy]){
    driveFor(state,driveHz)
    assert.ok(Math.abs(state.pilot.x-9.5)<1e-8)
    state.cells[dock-3].d=6
    driveFor(state,driveHz*2)
    assert.equal(state.ship,dock-2)
    assert.match(state.reason,/drift/i)
    assert.ok(Math.abs(state.pilot.x-9)<1e-8)
  }
  assert.deepEqual(g.pilot,copy.pilot)
  assert.equal(g.e,copy.e)
})
test('click paths move at fractional cell positions before a world update',()=>{
  const g=start()
  order(g,[{a:'Drive',i:home+1}])
  driveFor(g,driveHz/4)
  assert.ok(Math.abs(g.motion-.5)<1e-8)
  driveFor(g,driveHz/4)
  assert.equal(g.ship,home)
  assert.equal(g.t,0)
  driveFor(g,driveHz/2)
  assert.equal(g.ship,home+1)
  assert.equal(g.t,1)
})

function advance(g,seconds){
  for(let i=0;i<seconds;i++){
    tick(g)
    assert.deepEqual(mass(g),g.initial,`balance at ${g.t}`)
  }
}
function run(g,a,i,dir=0){
  order(g,[{a,i,dir}])
  for(let k=0;k<200&&g.orders.length;k++){
    advance(g,1)
    if(g.reason&&!g.reason.includes('charge'))assert.fail(`${g.t}: ${a} ${i} · ${g.reason}`)
  }
  assert.equal(g.orders.length,0)
}
test('blocked freight, failed wake, wilt and recovery',()=>{
  const g=start('Blockage'),bed=g.cells[at(10,17)],bank=g.cells[home-4]
  advance(g,1)
  assert.equal(bank.d,4)
  assert.equal(g.cells[home-2].shade,0)
  assert.equal(g.cells[home-3].m.state,'Outlet blocked')
  advance(g,3)
  assert.equal(g.cells[home-2].d,3)
  const replay=structuredClone(g)
  advance(g,16)
  assert.equal(bed.water,0)
  advance(g,20)
  assert.equal(bed.tree.wilt,true)
  advance(g,40)
  assert.equal(bed.tree,undefined)
  run(replay,'Take blocks',home)
  advance(replay,38)
  assert.equal(replay.cells[home-4].d,4)
  run(replay,'Cut',home-2)
  advance(replay,16)
  assert.ok(replay.cells[home-2].shade>0)
  assert.ok(replay.cells[bed.i].water)
  assert.equal(replay.cells[bed.i].tree.wilt,false)
})
test('reserve, storm and reversed priorities',()=>{
  for(const energy of [60,90,0]){
    const g=start('Reserve'),battery=g.cells[at(19,13)].m,pump=g.cells[at(16,13)].m,kiln=g.cells[at(18,13)].m
    battery.energy=energy
    if(!energy)g.priority.reverse()
    advance(g,energy/2)
    assert.equal(battery.energy,0)
    if(energy)assert.equal(kiln.state,'Running')
    if(energy!==90){
      advance(g,1)
      assert.equal(energy?kiln.state:pump.state,'No power')
      assert.equal(energy?pump.state:kiln.state,'Running')
    }
  }
})
test('building, excavation, partial utility order and checkpoint determinism',()=>{
  const g=start()
  run(g,'Take blocks',home)
  run(g,'Cut',home-3)
  assert.equal(g.inv.s,4)
  run(g,'Roll',home-3)
  run(g,'Pave',home-3)
  run(g,'Dump',home-3)
  run(g,'Cut',home-3)
  assert.equal(g.inv.s,3)
  assert.equal(g.cells[home-3].base,'Pad')
  run(g,'Collector',home-3,2)
  order(g,[{a:'Belt',i:home-2,dir:0},{a:'Belt',i:dock,dir:0}])
  advance(g,1)
  order(g,[])
  assert.equal(g.inv.Belt,3)
  run(g,'Belt',dock)
  run(g,'Cable',home-2)
  run(g,'Cable',dock)
  order(g,[{a:'Drive',i:at(36,21)}])
  advance(g,8)
  const copy=JSON.parse(JSON.stringify(g))
  advance(g,640)
  for(const seconds of [1,13,39,587])advance(copy,seconds)
  assert.deepEqual(JSON.parse(JSON.stringify(g)),JSON.parse(JSON.stringify(copy)))
  assert.ok(g.production)
})
test('cable break, buried pad and restoration',()=>{
  const g=start(),pump=install(g,g.cells[home+2],'Pump')
  g.cells[home+1].Cable=true
  power(g)
  assert.equal(pump.progress,1)
  g.cells[home+1].d=3;power(g)
  assert.equal(pump.state,'No power')
  assert.equal(pump.progress,1)
  g.cells[home+1].d=0;power(g)
  assert.equal(pump.progress,2)
})
test('rescue with a full hold and storm advances exactly 30 seconds',()=>{
  const g=start()
  g.ship=mast;g.inv.s=10;g.inv.b=6;g.inv.w=6;g.t=260;g.away=20
  g.initial=mass(g)
  tow(g)
  assert.equal(g.ship,dock)
  assert.equal(g.cells[mast].cache.s,10)
  assert.equal(g.t,290)
  assert.equal(g.away,0)
  assert.deepEqual(mass(g),g.initial)
})
test('mixed batches, partial storm, checkpoint window and continued play',()=>{
  const g=start()
  g.ship=mast;g.t=264
  for(const i of [home-2,home+1,home+2,mast-1])g.cells[i].tree=seed(g,60)
  const tower=g.cells[home].m
  tower.q=[1,1,0,1,1,1,1,1,1,1,1,1]
  for(let k=0;k<335;k++){
    g.t++;g.delivery=false;power(g);score(g)
    if(k===7)assert.equal(g.auto,0)
    if(k===120){assert.equal(g.auto,2);assert.ok(!g.won)}
  }
  assert.equal(g.won.time,599)
  g.ship=dock;score(g)
  assert.equal(g.away,0)
  assert.ok(g.won)
})
test('weather turns, material and water accounting over two full cycles',()=>{
  const g=start('Guide')
  g.cells[home+1].bank=true;g.initial=mass(g)
  wake(g);assert.equal(g.cells[home+2].shade,4)
  g.t=180;wake(g);assert.equal(g.cells[home+2].shade,0)
  assert.equal(g.cells[home+49].shade,4)
  advance(g,600)
})

test('fresh valley: build two districts, depart and earn the foothold',()=>{
  const g=start()
  const jobs=(x,y,...actions)=>actions.forEach(a=>run(g,a,at(x,y)))
  // Haul two full holds. Stop the last cut as soon as the hopper fills.
  for(const y of [15,17]){
    for(let x=9;x>=6;x--){
      order(g,[{a:'Cut',i:at(x,y)}])
      while(g.orders.length&&!g.reason)advance(g,1)
      if(g.reason)assert.match(g.reason,/Hold full/)
    }
    while(g.inv.s)run(g,'Unload sand',home)
  }
  jobs(12,16,'Take blocks','Take blocks','Fill tank','Fill tank')
  jobs(16,13,'Cut','Pump')
  jobs(16,12,'Cut','Roll','Pave','Solar')
  for(const y of [14,15,16])jobs(16,y,'Cut','Roll','Pipe','Bed','Plant')
  while(g.inv.s)run(g,'Unload sand',home)
  run(g,'Take blocks',home)
  run(g,'Collector',home-2,2)
  const west=g.cells[home-2].m
  west.off=true
  jobs(11,16,'Belt','Cable')
  jobs(12,17,'Cut')
  run(g,'Collector',at(12,17),1)
  const south=g.cells[at(12,17)].m
  south.off=true
  jobs(12,19,'Cut')
  jobs(13,19,'Cut')
  jobs(12,18,'Dump')
  while(g.inv.b<5)run(g,'Take blocks',home)
  run(g,'Drive',dock)
  advance(g,12)
  jobs(36,21,'Cut','Pump')
  jobs(36,22,'Cut','Roll','Pave','Solar')
  jobs(37,21,'Cut','Roll','Pipe','Bed','Plant')
  advance(g,60)
  west.off=south.off=false
  advance(g,600-g.t)
  assert.equal(g.won?.trees,4)
  assert.equal(g.won.time,599)
  assert.ok(g.won.blocks>=2)
})
