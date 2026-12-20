export const W=48,H=32, at=(x,y)=>x+y*W, X=i=>i%W,Y=i=>Math.floor(i/W),
  home=at(12,16),dock=home-1,mast=at(39,21),dirs=[1,W,-1,-W],
  dist=(a,b)=>Math.abs(X(a)-X(b))+Math.abs(Y(a)-Y(b)),
  near=i=>dirs.map(d=>i+d).filter(j=>j>=0&&j<W*H&&dist(i,j)===1),
  coord=i=>`${X(i)},${Y(i)}`, costs={Collector:2,Kiln:3,Store:2,Solar:2,Battery:2,Pump:2},
  lines=['Belt','Cable','Pipe'], load={Pump:2,Collector:2,Kiln:3,Tower:3},
  duration={Pave:2,Bed:2,Plant:2,Bank:2,Break:3,Remove:2},
  freight=['Take blocks','Take sand','Fill tank','Unload sand','Store blocks','Recover'],
  free=inv=>16-inv.s-inv.b, cargo=()=>({s:0,b:0,w:0,Belt:0,Cable:0,Pipe:0})

export function install(g,c,type,dir=0){
  c.m={type,dir,id:++g.id,b:0,w:0,q:[],output:[],energy:0,progress:0,state:'Idle'}
  return c.m
}
export function start(scenario='Valley'){
  const cells=Array.from({length:W*H},(_,i)=>{
    const x=X(i),y=Y(i),ridge=x===24||x===25,gap=y>=8&&y<=10||y>=20&&y<=24,
      bore=i===at(16,13)||i===at(36,21),apron=x>=10&&x<=14&&y>=14&&y<=18
    return {i,rock:ridge&&!gap,bore,base:apron||bore?'Pad':x>=17&&x<=20&&y>=14&&y<=17?'Firm':'Raw',
      d:apron||ridge&&!gap?0:x>=6&&x<=9&&y>=13&&y<=19?4:ridge||i===at(36,21)?3:2,
      water:0,deep:0}
  })
  const g={cells,scenario,id:0,t:0,pulse:0,ship:dock,dir:2,e:120,inv:cargo(),orders:[],path:[],events:[],
    priority:['Pump','Collector','Kiln'],imports:0,exports:0,bound:0,pumped:0,used:0,
    away:0,best:0,auto:0,storm:0,production:0,manual:0,collected:0,travel:0,clearing:0,buried:0,
    flags:{},route:[dock],effects:[]}
  Object.assign(install(g,cells[home],'Tower'),{b:8,w:6})
  cells[home].grid={id:home,supply:6,demand:0,reserve:0}
  install(g,cells[mast],'Mast')
  if(scenario==='Blockage'){
    const row=x=>cells[at(x,16)]
    for(let x=7;x<=12;x++) row(x).d=0
    Object.assign(row(8),{bank:true,d:3,base:'Firm'})
    row(9).base='Pad'
    install(g,row(9),'Collector',2).q=[1,1,1,1]
    for(let x=10;x<=11;x++) Object.assign(row(x),{Belt:true,item:1,facing:0,Pipe:true,Cable:true})
    row(10).base='Firm'
    Object.assign(row(12).m,{b:24,q:Array(32).fill(1)})
    for(let x=9;x<=11;x++) Object.assign(cells[at(x,15)],{base:'Pad',d:0})
    install(g,cells[at(9,15)],'Solar')
    install(g,cells[at(11,15)],'Pump')
    Object.assign(cells[at(10,17)],{base:'Bed',water:1,tree:seed(g,60)})
  }
  if(scenario==='Reserve'){
    g.t=254;g.pulse=50
    for(const [i,type] of ['Pump','Solar','Kiln','Battery'].entries()){
      const c=cells[at(16+i,13)]
      c.d=0;c.base='Pad'
      const m=install(g,c,type)
      if(type==='Battery')m.energy=60
      if(type==='Kiln')m.q=[0,0,0,0]
    }
    g.ship=at(16,14)
  }
  g.initial=mass(g)
  return g
}
export function seed(g,age=0){return {id:++g.id,age,life:0,active:age>0,stress:0,healthy:0}}
export function mass(g){
  let sand=g.bound+g.exports-g.imports,water=g.used-g.pumped
  function add(inv){sand+=inv.s+4*inv.b+inv.Belt+inv.Cable+inv.Pipe;water+=inv.w}
  add(g.inv)
  for(const c of g.cells){
    const m=c.m
    sand+=c.d+(c.bank?4:0)+(c.base==='Pad'?1:0)+lines.filter(l=>c[l]).length+(c.item?.block?4:c.item!=null?1:0)
    if(m)sand+=4*((costs[m.type]||0)+m.b)+m.q.length
    water+=c.water+(m?.w||0)
    if(c.cache)add(c.cache)
  }
  return {sand,water}
}
export function log(g,i,text){
  g.events.push({t:g.t,i,text})
  if(g.events.length>300)g.events.shift()
}
export function weather(t){
  const s=t%300
  return {north:s>=180&&s<255,storm:s>=255,left:s<180?180-s:s<255?255-s:300-s}
}
const mature=c=>c.tree?.age>=60&&!c.tree.wilt
export function wake(g){
  const step=weather(g.t).north?W:1
  for(const c of g.cells){
    const prev=g.cells[c.i-step]
    c.shade=prev&&!prev.rock&&dist(prev.i,c.i)===1?
      Math.max(0,prev.shade-1,prev.bank&&prev.d<4?4:mature(prev)&&!g.flags.noTrees?2:0):0
  }
}
export function pulse(g,forced){
  const {north,storm}=weather(g.t),step=north?W:1,size=north?H:W,n=g.pulse++,C=g.cells
  wake(g)
  const captured=new Map(),lifted=[]
  function trace(from,aim){
    const end=from+(size-(north?Y(from):X(from)))*step
    const can=c=>!c.shade&&c.d<6&&(c.base!=='Pad'||n%2===0)
    for(let i=from;i<end;i+=step){
      const c=C[i],count=captured.get(i)||0
      if(c.rock){
        for(let j=i-step;j>=from;j-=step)if(can(C[j])){C[j].d++;return}
        break
      }
      if(c.bank&&c.d<4&&count<2){
        captured.set(i,count+1);c.d++
        if(c.d===4)wake(g)
        return
      }
      if(mature(c)&&!count){captured.set(i,1);g.bound++;return}
      if(i>=aim&&can(c)){c.d++;return}
    }
    g.exports++
  }
  if(forced){for(const [from,to] of forced){g.imports++;trace(from,to)}}
  else{
    if(n%3===2)for(const c of C)if(!c.shade&&c.base==='Raw'&&c.d>=3&&
      (g.scenario==='Guide'||(X(c.i)+Y(c.i)+Math.floor(n/3))%11===0)){c.d--;lifted.push(c.i)}
    for(const i of lifted){
      if((north?Y(i):X(i))===size-1)g.exports++
      else trace(i+step,i+2*step)
    }
    for(const source of [0,north?10:5])for(let k=0;k<(north?W:H);k++){
      if(g.scenario!=='Guide'&&(n+3*k+source)%13)continue
      const from=north?at(k,source):at(source,k)
      if(C[from].rock)continue
      const targets=Array.from({length:storm?3:1},(_,j)=>1+(5*n+3*k+7*j)%12).sort((a,b)=>a-b)
      for(const d of targets){g.imports++;trace(from,from+d*step)}
    }
  }
  for(const i of [home,dock]){g.exports+=C[i].d;C[i].d=0}
}

export function route(g,from,to,reach=0){
  const prev=new Map([[from,null]]),queue=[from]
  for(const i of queue){
    if(dist(i,to)<=reach){
      const path=[]
      for(let j=i;j!==from;j=prev.get(j))path.unshift(j)
      return path
    }
    for(const j of near(i).sort((a,b)=>dist(a,to)-dist(b,to))){
      if(prev.has(j)||g.cells[j].rock||g.cells[j].d>=5)continue
      prev.set(j,i);queue.push(j)
    }
  }
  return null
}
const store=c=>['Tower','Store'].includes(c?.m?.type)
export function stores(g,i){return [i,...near(i)].map(j=>g.cells[j]).filter(store).map(c=>c.m)}
export function price(a){return costs[a]||0}
export function check(g,c,a,dir=0){
  const m=c.m,v=g.inv,line=lines.includes(a)
  if(c.rock)return 'Basalt blocks the way'
  if(a==='Drive')return c.d>=5?'Cut the deep drift first':''
  if(a==='Cut')return c.d&&!free(v)?'Hold full · unload or dump sand':''
  if(a==='Dump')return !v.s?'No sand aboard':c.d>=6?'Drift full':c.i===home||c.i===dock?'Dock drains sand':''
  if(a==='Clear line')return !lines.some(l=>c[l])?'No utility':c.item!=null?'Empty the belt first':''
  if(a==='Remove'){
    if(!c.bank&&!c.tree&&!costs[m?.type])return 'Nothing removable'
    if(m&&(m.q.length||m.w||m.b))return 'Empty buffers first'
    return free(v)<(c.bank?4:price(m?.type))?'Make room for refund':''
  }
  if(a==='Charge')return !load[m?.type]?'Select a powered machine':m.energy>=12?'Socket full':''
  if(a==='Water')return !c.tree?'Plant first':!v.w?'Fill tank at tower or pump':c.water>=4?'Bed full':''
  if(a==='Recover')return !c.cache?'No cache':''
  if(a==='Fill tank')return !m?.w?'No water here':v.w>=6?'Tank full':''
  if(a==='Take blocks')return !m?.b?'No blocks here':!free(v)?'Hold full':''
  if(a==='Take sand')return !m?.q.length?'No sand here':!free(v)?'Hold full':''
  if(a==='Store blocks')return !store(c)?'Select a store':!v.b?'No blocks aboard':!room(m,true)?'Store full':''
  if(a==='Unload sand')return !store(c)&&m?.type!=='Kiln'?'Select kiln or store':!v.s?'No sand aboard':!room(m)?'Input full':''
  if(c.d)return `Clear ${c.d} sand first`
  if(m||c.bank||c.tree)return 'Site occupied'
  if(line)return c[a]?'Already installed':!['Pad','Firm'].includes(c.base)?'Roll ground first':''
  if(lines.some(l=>c[l])&&!(c.Pipe&&!c.Belt&&!c.Cable&&['Bed','Plant'].includes(a)))return 'Utility in the way'
  if(a==='Roll')return c.base!=='Raw'?'Ground already prepared':''
  if(a==='Break')return c.base!=='Pad'?'Select an empty pad':''
  if(a==='Plant')return c.base!=='Bed'?'Prepare a bed first':''
  if(price(a)){
    if(c.base!=='Pad')return 'Pave a pad first'
    if(a==='Pump'&&!c.bore)return 'Only on a bore'
    if(a==='Collector'&&(!near(c.i).includes(c.i+dirs[dir])||g.cells[c.i+dirs[dir]].rock))return 'Rotate intake'
    return ''
  }
  if(c.base!=='Firm')return 'Roll ground first'
  if(a==='Bed')return !v.w?'Need one water':''
  return v.s<(a==='Bank'?4:1)?`Need ${a==='Bank'?4:1} sand`:''
}
export function order(g,orders,append=false){
  delete g.steering
  if(orders.length)delete g.pilot
  if(!append){g.orders=[];g.path=[];g.motion=0;g.work=0;delete g.blockedAt}
  g.orders.push(...orders);g.reason=''
}
function room(m,block=false){
  if(m.type==='Store')return 16-m.b-m.q.length
  if(block)return (m.type==='Tower'?24:4)-m.b
  return (m.type==='Tower'?32:8)-m.q.length
}
function execute(g,c,a,dir){
  const v=g.inv,m=c.m,n=Math.min(4,free(v)),line=lines.includes(a)
  const cost=price(a)+(line&&!v[a]?1:0)
  const local=stores(g,g.ship)
  if(cost>v.b+local.reduce((s,m)=>s+m.b,0))return 'Need blocks aboard or beside ship'
  const energy=a==='Charge'?Math.min(4,12-m.energy,g.e):[...freight,'Water','Dump','Remove','Clear line'].includes(a)?0:2
  if(g.e<energy||!g.e)return 'Low charge · trickle charging'
  g.e-=energy
  if(++g.work<(price(a)?3:duration[a]||1))return
  g.work=0
  for(let j=0;j<cost;j++)(v.b?v:local.find(m=>m.b)).b--
  if(line){
    if(!v[a])v[a]=4
    v[a]--;c[a]=true
    if(a==='Belt')c.facing=dir
  }else if(price(a))install(g,c,a,dir)
  else switch(a){
    case 'Cut':{
      const k=Math.min(2,c.d,n);c.d-=k;v.s+=k;g.clearing++;g.effects.push('cut')
      g.lastCut=g.t;g.cutSite=c.i
      if(c.d)return
      break
    }
    case 'Roll':c.base='Firm';break
    case 'Pave':c.base='Pad';v.s--;break
    case 'Break':c.base='Firm';g.exports++;break
    case 'Bed':c.base='Bed';v.w--;g.used++;break
    case 'Plant':c.tree=seed(g);break
    case 'Water':v.w--;c.water++;break
    case 'Bank':v.s-=4;c.bank=true;break
    case 'Charge':m.energy+=energy;break
    case 'Dump':{const k=Math.min(4,v.s,6-c.d);v.s-=k;c.d+=k;break}
    case 'Fill tank':{const k=Math.min(4,m.w,6-v.w);m.w-=k;v.w+=k;break}
    case 'Take blocks':{const k=Math.min(n,m.b);m.b-=k;m.output.splice(0,k);v.b+=k;break}
    case 'Take sand':v.s+=m.q.splice(0,n).length;break
    case 'Store blocks':{const k=Math.min(4,v.b,room(m,true));v.b-=k;m.b+=k;break}
    case 'Unload sand':{const k=Math.min(4,v.s,room(m));v.s-=k;m.q.push(...Array(k).fill(0));g.manual+=k;break}
    case 'Recover':{
      let left=4
      for(const key of Object.keys(v)){
        const k=Math.min(left,c.cache[key],key==='w'?6-v.w:['s','b'].includes(key)?free(v):Infinity)
        v[key]+=k;c.cache[key]-=k;left-=k
      }
      if(left===4)return 'Make room for cache'
      if(!Object.values(c.cache).some(Boolean))delete c.cache
      break
    }
    case 'Clear line':{
      const l=lines.find(l=>c[l])
      if(v[l]>=3&&!free(v))return 'Make room for block'
      delete c[l];v[l]++
      if(v[l]>=4){v[l]-=4;v.b++}
      break
    }
    case 'Remove':
      if(c.bank){v.s+=4;delete c.bank}
      else if(c.tree){g.used+=c.water;c.water=0;delete c.tree}
      else{v.b+=price(m.type);delete c.m}
  }
  log(g,c.i,a);g.orders.shift()
}
export const driveHz=60
const secondsPerCell=c=>(c.d>=2?2:c.base==='Pad'&&!c.d?.5:1)*(c.bank?2:1)

export function steer(g,dir,tap=false){
  if(dir==null){
    if(tap&&g.steering&&g.steering.left>0)g.steering.tap=true
    else delete g.steering
    return
  }
  order(g,[])
  g.pilot??={x:X(g.ship),y:Y(g.ship)}
  g.dir=dir
  g.steering={dir,left:1}
}
function manualDrive(g){
  const s=g.steering,p=g.pilot,i=g.ship,j=i+dirs[s.dir]
  const dx=[1,0,-1,0][s.dir],dy=[0,1,0,-1][s.dir]
  // Use the speed of the cell being entered for the whole crossing.
  const beyond=(p.x-X(i))*dx+(p.y-Y(i))*dy
  const blocked=!near(i).includes(j)?'Edge of the valley':check(g,g.cells[j],'Drive')
  if(blocked&&beyond>=-1e-8){delete g.steering;return blocked}
  if(g.e<.5&&beyond>=-1e-8)return 'Low charge · trickle charging'
  const speedCell=beyond< -1e-8?g.cells[i]:g.cells[j]
  const step=Math.min(1/(driveHz*secondsPerCell(speedCell)),s.tap?s.left:Infinity)
  p.x+=dx*step;p.y+=dy*step;s.left-=step
  if(beyond+step>=.5-1e-8){
    g.cells[i].track=s.dir;g.ship=j;g.e-=.5;g.route.push(j)
  }
  if(s.tap&&s.left<1e-8)delete g.steering
  g.driving=true
}
function navigate(g){
  const o=g.orders[0],C=g.cells
  if(g.steering)return manualDrive(g)
  if(!o)return
  const {a,i}=o,reach=a==='Drive'?0:1
  if(dist(g.ship,i)>reach){
    if(!g.path.length||C[g.path[0]].d>=5){
      if(g.blockedAt===g.t)return g.reason
      g.motion=0;g.path=route(g,g.ship,i,reach)||[]
      if(!g.path.length)g.blockedAt=g.t
    }
    if(!g.path.length)return 'No route · cut a drift'
    if(g.e<.5)return 'Low charge · trickle charging'
    const j=g.path[0]
    g.driving=true;g.dir=dirs.indexOf(j-g.ship)
    g.motion=(g.motion||0)+1/(driveHz*secondsPerCell(C[j]))
    if(g.motion>=1-1e-8){
      g.motion=0;g.e-=.5
      C[g.ship].track=g.dir;g.ship=g.path.shift();g.route.push(j)
      if(!g.path.length&&!reach)g.orders.shift()
    }
  }
}
export function driveStep(g){
  if(!g.phase){
    g.phase=0;g.driving=false
    if([home,dock].includes(g.ship))g.e=Math.min(120,g.e+6)
  }
  if(g.steering||g.orders.length){
    const reason=navigate(g)
    if(reason&&reason!==g.reason)log(g,g.orders[0]?.i??g.ship,reason)
    if(reason||g.driving)g.reason=reason||''
  }
  return ++g.phase===driveHz
}
function player(g){
  if(g.driving){g.travel++;g.effects.push('drive');return g.reason}
  if(g.steering||!g.orders.length)return g.reason
  const {a,i,dir}=g.orders[0],c=g.cells[i]
  if(dist(g.ship,i)>(a==='Drive'?0:1))return g.reason
  if(a==='Drive'||a==='Cut'&&!c.d){g.orders.shift();return}
  if(i!==g.ship)g.dir=dirs.indexOf(i-g.ship)
  return check(g,c,a,dir)||execute(g,c,a,dir)
}

function islands(g,accept){
  const seen=new Set(),groups=[]
  for(const c of g.cells){
    if(seen.has(c)||!accept(c))continue
    const group=[c];seen.add(c);groups.push(group)
    for(const node of group)for(const i of near(node.i)){
      const next=g.cells[i]
      if(!seen.has(next)&&accept(next)){group.push(next);seen.add(next)}
    }
  }
  return groups
}
const kind=c=>c.m?.type
function demand(g,c){
  const m=c.m
  if(m.type==='Pump')return m.w===6?'Tank full':''
  if(m.type==='Collector')return m.q.length>=4?'Outlet blocked':!g.cells[c.i+dirs[m.dir]]?.d?'Intake clear':''
  return !room(m,true)?'Store full':m.q.length<4?'Needs sand':''
}
function advance(g,c){
  const m=c.m
  m.state=c.d===2?'Slow':'Running'
  m.progress+=c.d===2?.5:1
  if(m.progress<({Pump:4,Collector:2,Kiln:8,Tower:8})[m.type])return
  m.progress=0
  if(m.type==='Pump'){m.w++;g.pumped++;g.effects.push('pump')}
  else if(m.type==='Collector'){
    const source=g.cells[c.i+dirs[m.dir]]
    if(source.d){source.d--;m.q.push(1);g.collected++;g.effects.push('cut')}
  }else{
    const auto=m.q.splice(0,4).every(Boolean)
    m.b++;g.production++;g.effects.push('ping')
    if(c.i===home){
      if(auto&&X(g.ship)>=26)g.delivery++
    }else m.output.push({block:true,processed:auto?g.t:0})
    log(g,c.i,auto?'Automated block':'Manual block')
  }
}
export function power(g){
  for(const c of g.cells){
    delete c.grid
    if(c.m)c.m.state=c.d>=3?'Buried':c.m.off?'Off':'Idle'
  }
  for(const group of islands(g,c=>c.d<3&&(c.Cable||load[kind(c)]||['Battery','Solar'].includes(kind(c))))){
    const grid={id:group[0].i,supply:0,demand:0,reserve:0},batteries=[],jobs=[]
    for(const c of group){
      c.grid=grid
      const m=c.m
      if(m?.type==='Tower')grid.supply+=6
      if(!m||m.off)continue
      if(m.type==='Solar')grid.supply+=(weather(g.t).storm&&!g.flags.sun?3:6)*(c.d===2?.5:1)
      if(m.type==='Battery')batteries.push(m)
      if(load[m.type]){
        m.state=demand(g,c)
        if(!m.state){jobs.push(c);grid.demand+=load[m.type]}
      }
    }
    const rank=c=>g.priority.indexOf(c.i===home?'Kiln':kind(c))
    let supply=grid.supply
    const available=batteries.map(m=>Math.min(6,m.energy))
    for(const c of jobs.sort((a,b)=>rank(a)-rank(b)||a.m.id-b.m.id)){
      const m=c.m,cost=load[m.type]
      if(supply+available.reduce((a,b)=>a+b,0)>=cost){
        supply-=cost
        batteries.forEach((b,j)=>{
          const k=Math.max(0,Math.min(-supply,available[j]))
          b.energy-=k;available[j]-=k;supply+=k
        })
      }else if(m.energy>=cost)m.energy-=cost
      else{m.state='No power';continue}
      advance(g,c)
    }
    for(const b of batteries){
      const k=Math.min(6,120-b.energy,supply)
      b.energy+=k;supply-=k;grid.reserve+=b.energy
    }
  }
}
const flows=(g,c)=>c.d<2||c.d===2&&g.t%2===0
function freightStep(g){
  const seen=new Set(),C=g.cells
  function send(c,item){
    if(!c||c.d>=3)return false
    if(c.Belt){
      if(!flows(g,c))return false
      move(c)
      if(c.item!=null)return false
      c.item=item;return true
    }
    if(item?.block){
      if(!store(c)||!room(c.m,true))return false
      c.m.b++
      // A delayed delivery from a previous absence cannot count on this one.
      if(c.i===home&&item.processed>=g.t-g.away&&item.processed>0)g.delivery++
    }else{
      if(!store(c)&&kind(c)!=='Kiln'||!room(c.m))return false
      c.m.q.push(item)
    }
    return true
  }
  function move(c){
    if(seen.has(c)||!flows(g,c))return
    seen.add(c)
    const to=c.i+dirs[c.facing]
    if(c.item!=null&&dist(c.i,to)===1&&send(C[to],c.item))delete c.item
  }
  for(const c of C)if(c.Belt)move(c)
  for(const c of C){
    const m=c.m
    if(!m||m.off||!flows(g,c))continue
    const block=m.type==='Kiln'
    if(block?!m.b:m.type!=='Collector'||!m.q.length)continue
    if(!block&&g.flags.direct&&send(C[home],m.q[0])){m.q.shift();continue}
    const j=c.i+dirs[block?m.dir:(m.dir+2)%4]
    if(dist(c.i,j)===1&&send(C[j],block?m.output[0]:m.q[0])){
      if(block){m.b--;m.output.shift()}else m.q.shift()
    }
  }
}
function waterStep(g){
  for(const c of g.cells){delete c.wet;delete c.pipeId}
  for(const net of islands(g,c=>c.Pipe&&flows(g,c))){
    const adjacent=new Set()
    for(const c of net){
      c.pipeId=net[0].i
      for(const i of [c.i,...near(c.i)])adjacent.add(g.cells[i])
    }
    const beds=[...adjacent].filter(c=>c.tree&&c.water<4).sort((a,b)=>a.water-b.water||a.tree.id-b.tree.id)
    const bed=beds[0]
    if(!bed)continue
    const pump=[...adjacent].filter(c=>kind(c)==='Pump'&&c.d<3&&c.m.w)
      .sort((a,b)=>dist(a.i,bed.i)-dist(b.i,bed.i)||a.m.id-b.m.id)[0]
    if(pump){
      pump.m.w--;bed.water++
      for(const c of net)c.wet=bed.i
    }
  }
}
export function plants(g){
  for(const c of g.cells){
    const p=c.tree
    if(!p)continue
    if(c.water)p.active=true
    if(!p.active)continue
    if(c.water&&c.d<2){
      p.age++;p.stress=0
      if(++p.healthy>=10)p.wilt=false
      if(p.age===60)log(g,c.i,'Mature canopy')
    }else{
      p.healthy=0
      if(++p.stress===20){p.wilt=true;log(g,c.i,c.d>=2?'Wilt · buried':'Wilt · dry')}
      if(p.stress>=60){delete c.tree;log(g,c.i,'Tree lost')}
    }
    if(++p.life%20===0&&c.water){c.water--;g.used++}
  }
}
export function score(g){
  g.west=0;g.east=0
  for(const c of g.cells)if(c.tree?.age>=60){
    if(X(c.i)<24)g.west++
    if(dist(c.i,mast)<=6)g.east++
  }
  if(X(g.ship)<26||g.west<3||!g.east){
    if(g.away)log(g,g.ship,X(g.ship)<26?'Returned west':'Canopy lost')
    g.away=g.auto=g.storm=0
  }else{
    g.away++;g.best=Math.max(g.best,g.away)
    if(g.delivery)g.auto+=g.delivery
    if(weather(g.t).storm&&g.storm<45)g.storm++
    else if(g.storm<45)g.storm=0
    if(!g.won&&g.away>=120&&g.auto>=2&&g.storm>=45){
      g.won={time:g.t,away:g.away,blocks:g.auto,trees:g.west+g.east,route:[...g.route]}
      log(g,g.ship,'Foothold secured')
    }
  }
}
export function tick(g){
  while((g.phase||0)<driveHz)driveStep(g)
  g.phase=0
  g.t++;g.effects=[];g.delivery=0
  const old=g.reason,pos=g.ship,charge=g.e
  g.reason=player(g)||''
  if(g.reason&&g.reason!==old)log(g,g.orders[0]?.i??g.ship,g.reason)
  if(!g.driving&&pos===g.ship&&g.e===charge&&g.e<15)g.e=Math.min(15,g.e+1)
  if(g.scenario==='Blockage'){
    if(g.t<=4)pulse(g,g.t===1?[[home-5,home-4]]:[[home-3,home-2]])
  }else if(g.scenario==='Reserve'){
    const pump=g.cells[at(16,13)].m,kiln=g.cells[at(18,13)].m
    if(pump){g.used+=pump.w;pump.w=0}
    if(kiln){g.exports+=kiln.b*4;kiln.b=0;kiln.output=[];g.imports+=4-kiln.q.length;kiln.q=[0,0,0,0]}
  }else if(g.t%5===0)pulse(g)
  for(const c of g.cells){
    if(c.base==='Firm'&&c.d>=4){if(++c.deep>=30)c.base='Raw'}else c.deep=0
    if(lines.some(l=>c[l])){
      if(c.d>=3)g.buried++
      if(!!c.broken!==(c.d>=3)){c.broken=c.d>=3;log(g,c.i,c.broken?'Line buried':'Line restored')}
    }
  }
  power(g);freightStep(g);waterStep(g);plants(g);wake(g);score(g)
  for(const c of g.cells)if(c.m&&c.m.last!==c.m.state){
    if(c.m.last||c.m.state!=='Idle')log(g,c.i,`${c.m.type} · ${c.m.state}`)
    c.m.last=c.m.state
  }
}
export function tow(g){
  const c=g.cells[g.ship]
  c.cache??=cargo()
  for(const k in g.inv)c.cache[k]+=g.inv[k]
  g.inv=cargo();order(g,[]);delete g.pilot;g.phase=0;g.ship=dock;g.route.push(dock)
  log(g,c.i,'Rescue · cache left')
  for(let i=0;i<30;i++)tick(g)
}
