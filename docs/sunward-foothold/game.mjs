import {start,at,X,Y,dist,near,coord,home,dock,mast,weather,wake,order,route,free,check,stores,price,load,lines,dirs,tick,tow,mass,steer,driveStep,driveHz} from './sim.mjs'
import {landscape} from './view.mjs'

const $=s=>document.querySelector(s),view=landscape($('#game')),canvas=$('#marks'),ctx=canvas.getContext('2d'),dialog=$('dialog')
const paths={
  Drive:'M4 10 21 3l-7 17-2.6-7.4Z',
  Cut:'M2 19h20M3 16h9l-2-4V5H7v6zM11 10l8-5 2 3-9 6M4 5h8',
  Shape:'M2 18h20M3 14l5-7 3 4 4-6 6 9z',
  Build:'M3 7l9-5 9 5-9 5zM3 7v10l9 5 9-5V7M12 12v10M7.5 4.5l9 5V14',
  Grow:'M12 21v-6C5 15 3 11 3 6c6 0 9 3 9 9Zm0-3c0-9 2-14 10-15 0 7-3 11-10 11',
  Service:'M14 6a5 5 0 0 0-1 5L3 19l2 2 9-9a5 5 0 0 0 7-6l-4 3-2-2 3-4a5 5 0 0 0-4 3Z',
  layers:'m2 8 10-5 10 5-10 5ZM2 12l10 5 10-5M2 16l10 5 10-5',
  in:'M5 12h14M12 5v14',out:'M5 12h14',close:'M5 5l14 14M5 19 19 5',ok:'m4 12 5 5L20 6',
  flag:'M5 21V3c4-3 9 3 15 0v10c-5 3-10-3-15 0',
  wind:'M2 8h12a3 3 0 1 0-3-3M1 12h18a3 3 0 1 1-3 3M4 16h5a2.5 2.5 0 1 1-2.5 2.5',
  energy:'M14 2 4 14h7l-1 8 10-13h-7Z',water:'M12 2C8 8 5 11 5 15a7 7 0 0 0 14 0c0-4-3-7-7-13Z',
  pause:'M6 4h4v16H6zM14 4h4v16h-4z',play:'M6 3l14 9-14 9Z',stop:'M5 5h14v14H5Z',
  info:'M12 22a10 10 0 1 1 0-20 10 10 0 1 1 0 20M12 11v6M12 7v.5',
  rotate:'M20 6v6h-6M20 12a8 8 0 1 0-2 6',
}
const icon=k=>`<svg viewBox="0 0 24 24" fill="${['pause','stop','play','energy'].includes(k)?'currentColor':'none'}" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[k]}"/></svg>`
const portrait='<svg viewBox="0 0 54 34" fill="currentColor"><path d="M3 19h6l6-8h22l6 6h7v6H3zm15-10 2-5h12l3 5zM7 25h39l-5 6H11Z"/><path fill="#263033" d="M17 13h9v4H14zm12 0h6l3 4h-9z"/></svg>'
const clock=t=>[Math.floor(t/60),t%60].map(v=>String(v).padStart(2,'0')).join(':')
const groups={Drive:[],Cut:['Cut','Dump','Bank'],Shape:['Roll','Pave','Break','Bank','Dump'],Build:['Collector','Belt','Cable','Kiln','Store','Solar','Battery','Pump','Pipe'],Grow:['Bed','Plant','Water','Fill tank','Pump','Pipe'],Service:['Take blocks','Take sand','Unload sand','Store blocks','Fill tank','Charge','Recover','Remove','Clear line']}
const details={Cut:'2 sand/s',Dump:'up to 4',Bank:'4 sand',Roll:'firm ground',Pave:'1 sand',Break:'lift pad',Bed:'1 water',Plant:'seedling',Water:'1 unit',Charge:'4 energy',Solar:'+6 power',Battery:'120 energy'}
const names=['East','South','West','North'],arrows=['→','↓','←','↑'],layers=['Wind','Power','Freight','Water','Depth']
const btn=(label,id,cls='')=>`<button class="${cls}" data-act="${id}">${label}</button>`
const box=s=>`<div class="detail">${s}</div>`
const saveKey='sunward-foothold:weather:1',replayKey='sunward-foothold:replay:1'
let g,paused=false,started=false,selected=null,tool='Drive',group='Drive',menu='',layer='',dir=2,plan=[],append=false,
    message='',history=[],metrics=[],replay=null,speed=1,acc=0,elapsed=0,reduce=matchMedia('(prefers-reduced-motion: reduce)').matches,
    muted=false,audio,windGain,engine,engineGain,dialogPause=false,tipTarget=null,follow=true
const read=k=>{try{return JSON.parse(localStorage.getItem(k))}catch{return null}}
function save(k,value){try{localStorage.setItem(k,JSON.stringify(value))}catch{message='Local save unavailable · export the log from Pause'}}
function resetUI(){
  selected=null;tool=group='Drive';menu='';plan=[];append=false;message='';tipTarget=null
}
function init(scenario='Valley',checkpoint=null){
  g=checkpoint?.g??start(scenario);history=checkpoint?.history??[];metrics=checkpoint?.metrics??[]
  paused=started=false;follow=true;acc=0;speed=1;replay=null;resetUI()
  if(g.steering&&!g.steering.tap){
    // A held key belongs to the live window, not a restored checkpoint.
    steer(g,null)
    history.push({t:g.t,phase:g.phase,heading:null})
  }
  wake(g);view.update(g,true);view.centre(g.ship,!checkpoint&&g.ship===dock);hud()
}
function act(cmd,record=true){
  if(record){
    if(replay){replay=null;speed=1}
    history.push({t:g.t,phase:g.phase||0,...cmd});started=true
  }
  if('heading' in cmd)steer(g,cmd.heading,cmd.tap)
  if(cmd.orders)order(g,cmd.orders,cmd.append)
  if(cmd.switch!=null)g.cells[cmd.switch].m.off=cmd.off
  if(cmd.priority)g.priority=[...cmd.priority]
  if(cmd.flag&&!replay?.overrides?.[cmd.flag])g.flags[cmd.flag]=cmd.value
  if(cmd.tow){tow(g);view.update(g,true);view.centre(g.ship)}
}
function sound(){
  if(audio||muted||!window.AudioContext)return
  audio=new AudioContext()
  const buf=audio.createBuffer(1,audio.sampleRate*3,audio.sampleRate),data=buf.getChannelData(0)
  for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
  const noise=audio.createBufferSource(),filter=audio.createBiquadFilter()
  noise.buffer=buf;noise.loop=true;filter.frequency.value=620
  windGain=audio.createGain();windGain.gain.value=0
  noise.connect(filter).connect(windGain).connect(audio.destination);noise.start()
  engine=audio.createOscillator();engineGain=audio.createGain();engineGain.gain.value=0
  engine.type='triangle';engine.frequency.value=48;engine.connect(engineGain).connect(audio.destination);engine.start()
}
function tone(hz,seconds=.17,delay=0,level=.045){
  if(!audio||muted||paused||dialog.open)return
  const t=audio.currentTime+delay,o=audio.createOscillator(),amp=audio.createGain()
  o.frequency.value=hz;amp.gain.setValueAtTime(level,t);amp.gain.exponentialRampToValueAtTime(.0001,t+seconds)
  o.connect(amp).connect(audio.destination);o.start(t);o.stop(t+seconds)
}
function effects(){
  if(!audio)return
  if(g.effects.includes('ping'))tone(970,.62)
  if(g.effects.includes('pump')){tone(152);tone(117,.18,.18)}
  if(g.effects.includes('drive')||g.effects.includes('cut'))for(let k=0;k<6;k++)tone(83+8*(k%2),.1,k*.14,.026)
  if(g.west&&g.t%31===0){tone(1270,.28);tone(1710,.2,.15)}
  if(X(g.ship)>=26&&X(g.route.at(-2))<26&&g.effects.includes('drive'))[110,165,220,330].forEach((v,j)=>tone(v,4,j*.6))
}
function localGrid(){
  return [g.ship,...near(g.ship)].map(i=>g.cells[i].grid).find(Boolean)
}
function advance(){
  if(replay){
    while(replay.cmds[history.length]?.t===g.t&&(replay.cmds[history.length].phase||0)===(g.phase||0)){
      const cmd=replay.cmds[history.length];history.push(cmd);act(cmd,false)
    }
    if(g.t>=replay.end&&(g.phase||0)>=(replay.phase||0)){replay=null;paused=true;speed=1;message='Replay complete';hud();return false}
  }
  if(!driveStep(g))return false
  const before=!!g.won
  tick(g);effects()
  const grid=localGrid()
  metrics.push([g.t,g.ship,weather(g.t).storm?'storm':weather(g.t).north?'north':'west',g.reason||g.cells.find(c=>c.broken||c.m?.state==='No power')?.i,
    g.travel,g.clearing,g.collected,g.manual,g.cells.filter(c=>c.tree).map(c=>[c.i,c.tree.stress]),grid?grid.supply-grid.demand:null,g.best,g.buried])
  if(weather(g.t-1).left===1&&!replay){
    save(saveKey,{g,history,metrics});save(replayKey,{scenario:g.scenario,cmds:history,end:g.t})
  }
  if(!before&&g.won&&!replay)modal('Success')
  return true
}
function choose(a){
  menu='';plan=[];selected=null;message='';tool=a
  group=Object.keys(groups).find(k=>groups[k].includes(a))||'Drive'
  dir=a==='Collector'?2:0;hud()
}
function describe(c){
  const m=c.m
  let name=m?.type||(c.bank?'Bank':c.tree?c.tree.age>=60?'Tree':c.tree.age>=30?'Sapling':'Seedling':c.bore?'Bore':c.rock?'Basalt':c.cache?'Cache':c.base)
  let out=`${name} · ${coord(c.i)} · ${c.d} sand`
  if(m){
    out+=` · ${m.off?'Off':m.state}`
    if(['Tower','Store','Kiln'].includes(m.type))out+=`\n${m.b} blocks · ${m.q.length} raw`
    if(m.type==='Collector')out+=` · ${m.q.length}/4 · ${names[m.dir]} intake`
    if(m.type==='Tower'||m.type==='Pump')out+=` · ${m.w} water`
    if(load[m.type])out+=` · ${m.energy}/12 socket`
    if(m.type==='Battery')out+=` · ${m.energy}/120`
    if(m.progress)out+=` · ${m.progress}s worked`
  }
  if(c.tree)out+=`\n${c.tree.age}s growth · ${c.water}/4 water · ${c.tree.stress}s stress`
  if(c.cache)out+=`\nCache: ${c.cache.s} sand · ${c.cache.b} blocks · ${c.cache.w} water`
  for(const k of lines)if(c[k])out+=` · ${k}${k==='Belt'?arrows[c.facing]:''}`
  return out
}
function options(c){
  const m=c.m
  let a=['Drive']
  if(c.d)a.push('Cut')
  if(c.cache)a.push('Recover')
  if(m){
    if(m.b)a.push('Take blocks')
    if(m.q.length)a.push('Take sand')
    if(['Tower','Kiln','Store'].includes(m.type))a.push('Unload sand')
    if(['Tower','Store'].includes(m.type))a.push('Store blocks')
    if(m.w)a.push('Fill tank')
    if(load[m.type])a.push('Charge')
  }else if(c.tree)a.push('Water')
  else if(c.bore)a.push('Pump')
  else if(!c.bank&&c.base==='Firm')a.push('Bed','Pave','Bank')
  else if(c.base==='Bed')a.push('Plant')
  if(c.bank||c.tree||price(m?.type))a.push('Remove')
  if(lines.some(l=>c[l]))a.push('Clear line')
  return a.map(k=>btn(k,'site:'+k)).join('')+(load[m?.type]||m?.type==='Solar'?btn(m.off?'Start':'Switch off','switch'):'')
}
function preview(){
  const a=tool,v=g.inv,line=lines.includes(a),points=plan.map(i=>g.cells[i])
  const origin=append&&g.orders.length?g.orders.at(-1).i:g.ship
  const path=route(g,origin,plan[0],a==='Drive'?0:1)
  let bad=points.find(c=>check(g,c,a,dir)),reason=bad?check(g,bad,a,dir):!path?'No route · cut a drift':''
  const cost=line?Math.max(0,Math.ceil((plan.length-v[a])/4)):price(a)
  const accessible=stores(g,path?.at(-1)??origin).reduce((s,m)=>s+m.b,0)+v.b
  const count=points.reduce((s,c)=>s+c.d,0),energy=(path?.length||0)*.5
  const end=path?.at(-1)??origin
  const back=route(g,end,dock)
  let desc=`${a} · ${coord(plan[0])} · ${g.e-energy} on arrival · ${back?back.length*.5+' return':'return blocked'}`
  if(a==='Cut')desc+=` · +${Math.min(count,free(v))} sand${count>free(v)?' · hold will fill':''}`
  if(a==='Dump')desc+=` · depth → ${Math.min(6,points[0].d+Math.min(4,v.s))}`
  if(a==='Charge')desc+=` · +${Math.min(4,g.e,12-(points[0].m?.energy||0))} energy`
  if(line||cost)desc+=`\n${plan.length} sites · ${cost}/${accessible} blocks${line?` · ${v[a]} fittings`:''} · ${load[a]||0} demand`
  if(!reason&&cost>accessible)reason='Load blocks before leaving'
  return {desc,reason,bad,path}
}
function showTray(){
  let html=''
  if(menu==='layers')html=layers.map(k=>btn(k,'layer:'+k,k===layer?'primary':'')).join('')+btn('Clear','layer:')
  else if(menu==='groups')html=['Shape','Build','Grow','Service'].map(k=>btn(icon(k)+k,'group:'+k)).join('')
  else if(menu)html=groups[menu].map(k=>{
    const sub=[price(k)?price(k)+' blocks':'',lines.includes(k)?'4 per block':'',load[k]?load[k]+' power':'',details[k]].filter(Boolean).join(' · ')
    return btn(`<span>${k}${sub?`<small>${sub}</small>`:''}</span>`,'tool:'+k)
  }).join('')
  else if(plan.length){
    const {desc,reason}=preview()
    html=box(desc)+(tool==='Collector'||tool==='Kiln'||tool==='Belt'?btn(icon('rotate')+names[dir],'rotate'):'')+
      (g.orders.length?btn(append?'Queue':'Replace','append'):'')+(!reason||reason.startsWith('Hold full')?btn(icon('ok')+'Confirm','commit','primary'):'')
  }else if(selected!=null){
    const c=g.cells[selected]
    html=box(describe(c))+options(c)
  }else if(!['Drive','Cut'].includes(tool))html=box(tool+' · '+(details[tool]||'Choose site'))+(lines.includes(tool)?box(`${g.inv[tool]} spare fittings`):'')
  if(html)html+=btn(icon('close'),'close')
  if(html!==$('#tray').dataset.content){$('#tray').innerHTML=html;$('#tray').dataset.content=html}
}
function hud(){
  const w=weather(g.t),v=g.inv,grid=localGrid(),diff=grid?grid.supply-grid.demand:0
  $('time').textContent=clock(g.t)
  $('#wind').innerHTML=icon('wind')+`<span>${w.storm?'Storm →':w.north?'North wind ↓':'West wind →'}<small class="${w.left<=30?'accent':''}">${w.north?'Storm':w.storm?'Gentle':'North'} in ${clock(w.left)}</small></span>`
  $('#grid').innerHTML=icon('energy')+`<span>${grid?`Grid ${diff>=0?'+':''}${diff}`:'Off grid'}<small>${grid?.reserve?`${grid.reserve} stored${diff<0?' · '+Math.floor(grid.reserve/-diff)+'s':''}`:'Power grid'}</small></span>`
  $('#pause').innerHTML=icon(paused?'play':'pause')
  const steps=[g.west>=3,g.east>=1,g.auto>=2,g.storm>=45,g.away>=120].filter(Boolean).length
  $('#goal').innerHTML=icon('flag')+`${g.won?'Foothold secured':X(g.ship)>=26?`Home · ${g.west||0} trees · ${g.cells[home].m.b} blocks`:'The First Foothold'} <span>${g.won?'✓':steps+'/5'}</span>`
  $('#gauges').innerHTML=[['energy',g.e+'/120'],['Shape',v.s],['Build',v.b],['water',v.w+'/6']].map(([k,n],i)=>`<span title="${['Energy','Sand','Blocks','Water'][i]}">${icon(k)}${n}</span>`).join('')
  $('#layers').classList.toggle('on',!!layer)
  for(const b of $('#tools').children)b.classList.toggle('on',b.dataset.act==='group:'+(menu||group))
  const o=g.orders[0],breakAt=g.cells.find(c=>c.broken),failed=g.cells.find(c=>c.m?.state==='No power'||c.tree?.wilt)
  tipTarget=null
  let text=message
  if(g.pilot&&!g.orders.length)text=g.reason||(g.steering?`Driving ${names[g.dir].toLowerCase()} · ${coord(g.ship)}`:'')
  if(plan.length)text=preview().reason||'Confirm to travel and work here'
  else if(selected!=null)text='Choose an action or tap another site'
  else if(menu)text=menu==='layers'?'Select one survey layer':'Select a tool, then tap a site'
  else if(!text&&tool!=='Drive')text=lines.includes(tool)?'Drag a connected line or tap a single cell':tool==='Cut'?'Tap a drift or drag a cut through the sand':`Tap a site to ${tool.toLowerCase()}`
  else if(!text&&o){
    tipTarget=o.i
    text=`${o.a} · ${coord(o.i)} · ${g.reason|| (g.path.length?`${g.e-g.path.length*.5} on arrival · ${dist(o.i,dock)*.5} return min`:`Working · ${g.orders.length} queued`)}`
  }else if(!text&&(breakAt||failed)){
    const c=breakAt||failed;tipTarget=c.i
    text=`${breakAt?'Buried '+lines.filter(l=>c[l]).join(' + '):c.tree?'Tree wilting':c.m.type+' · no power'} · ${coord(c.i)} · Locate`
  }
  if(!text)text=layer?({Depth:'Loose depth / substrate · P pad · F firm · B bed · R raw',Wind:'Arrows trace wind · blue shadows mark shelter',Power:'Island number · ! unmet load',Freight:'Belt direction · × stopped outlet',Water:'Pipe networks · bed water time and stress'})[layer]:
    !g.clearing?`${matchMedia('(pointer:fine)').matches?'WASD or click':'Tap'} to drive · Drag from the Pioneer to cut sand`:!g.production?'Unload four sand at the tower to fire the kiln':'Tap the flag to check your foothold'
  if(w.left<=30&&!o&&!menu&&!plan.length&&selected==null&&!layer&&tool==='Drive'&&tipTarget==null)
    text=`${w.north?'West storm → · solar at 50%':w.storm?'Gentle west wind →':'North crosswind ↓'} in ${w.left}s`
  $('#hint').innerHTML=icon('info')+(paused?'Paused · ':replay?'Replay · ':'')+text
  showTray()
}
function commit(){
  const orders=[]
  plan.forEach((i,j)=>{
    const next=plan[j+1],facing=next!=null?dirs.indexOf(next-i):j?dirs.indexOf(i-plan[j-1]):dir
    orders.push({a:tool,i,dir:tool==='Belt'&&j<plan.length-1?facing:dir})
    if(tool==='Cut'&&plan.length>1)orders.push({a:'Drive',i})
  })
  act({orders,append});resetUI();hud()
}
function tap(i){
  if(i==null)return
  message='';menu=''
  const c=g.cells[i]
  if(tool!=='Drive'){plan=[i];selected=null}
  else if(c.m||c.tree||c.bank||c.cache||c.bore||c.rock||c.base==='Firm'||c.base==='Bed'||lines.some(l=>c[l])){
    selected=i;plan=[]
  }else if(c.d>=5){tool=group='Cut';plan=[i];selected=null}
  else{
    const path=route(g,g.ship,i)
    if(!path){message='No route · cut a drift first';hud();return}
    act({orders:[{a:'Drive',i}]});g.path=path;resetUI()
  }
  hud()
}
function focus(i){view.centre(i);follow=false;resetUI();selected=i;hud()}
function interact(action){
  const [key,k]=action.split(':')
  if(key==='group'){
    const was=menu
    resetUI();group=k
    if(k==='Cut')tool='Cut'
    if(k!=='Drive'&&k!==was)menu=k
  }
  if(key==='tool')choose(k)
  if(key==='site'){const i=selected;choose(k);plan=[i]}
  if(key==='close')resetUI()
  if(key==='rotate')dir=(dir+1)%4
  if(key==='append')append=!append
  if(key==='commit')commit()
  if(key==='switch')act({switch:selected,off:!g.cells[selected].m.off})
  if(key==='layer'){layer=k===layer?'':k;menu='';wake(g)}
  hud()
}
$('#tools').innerHTML=Object.keys(groups).map(k=>btn(icon(k)+k,'group:'+k)).join('')
let hold,held=false
$('#tools').onpointerdown=()=>{
  held=false
  hold=setTimeout(()=>{held=true;resetUI();menu='groups';hud()},500)
}
$('#tools').onpointerup=$('#tools').onpointercancel=$('#tools').onpointerleave=()=>clearTimeout(hold)
$('#tools').onclick=e=>{if(held){e.stopPropagation();held=false}}
for(const k of ['in','out','layers','stop'])$('#'+k).innerHTML=icon(k)+(k==='stop'?'Stop':'')
$('#centre').innerHTML=portrait+'PIONEER'
$('#in').onclick=()=>view.zoom(.78)
$('#out').onclick=()=>view.zoom(1.3)
$('#layers').onclick=()=>{const was=menu;resetUI();menu=was==='layers'?'':'layers';hud()}
$('#centre').onclick=()=>{view.centre(g.ship);follow=true;resetUI();hud()}
$('#stop').onclick=()=>{steering.clear();act({orders:[]});resetUI();hud()}
$('#hint').onclick=()=>tipTarget!=null?focus(tipTarget):modal('Field guide')
$('#goal').onclick=()=>modal('The First Foothold')
$('#wind').onclick=()=>modal('Forecast')
$('#grid').onclick=()=>modal('Power grid')
$('#pause').onclick=()=>paused?(paused=false,started=true,hud()):modal('Paused')
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-act]')
  if(b)(dialog.open?dialogAction:interact)(b.dataset.act)
})
document.addEventListener('pointerdown',sound,{once:true})
const pointers=new Map()
let gesture,pinch
const game=$('#game')
function range(){const [a,b]=pointers.values();return Math.hypot(a.x-b.x,a.y-b.y)}
game.onpointerdown=e=>{
  game.setPointerCapture(e.pointerId)
  const x=e.clientX,y=e.clientY,i=view.point(x,y)
  pointers.set(e.pointerId,{x,y})
  if(pointers.size>1){pinch=range();gesture=null;return}
  const [sx,sy]=view.hullScreen(.3)
  const hull=i===g.ship||Math.hypot(x-sx,y-sy)<Math.max(19,view.unit*.66)
  gesture={x,y,i,hull,draw:lines.includes(tool)||tool==='Cut'||hull&&tool==='Drive'}
}
game.onpointermove=e=>{
  const old=pointers.get(e.pointerId)
  if(!old)return
  const x=e.clientX,y=e.clientY
  pointers.set(e.pointerId,{x,y})
  if(pointers.size>1){const d=range();if(d>5)view.zoom(pinch/d);pinch=d;return}
  if(!gesture||!gesture.moved&&Math.hypot(x-gesture.x,y-gesture.y)<7)return
  if(!gesture.moved&&gesture.draw){
    if(gesture.hull&&tool==='Drive')tool=group='Cut'
    menu='';selected=null;plan=gesture.i==null?[]:[gesture.hull&&tool==='Cut'?g.ship:gesture.i]
  }
  gesture.moved=true
  if(!gesture.draw){view.pan(x-old.x,y-old.y);follow=false;return}
  const i=view.point(x,y)
  if(i==null||!plan.length)return
  while(plan.at(-1)!==i){
    const last=plan.at(-1),d=X(i)-X(last),v=Y(i)-Y(last)
    const next=last+(Math.abs(d)>Math.abs(v)?Math.sign(d):Math.sign(v)*48)
    if(plan.includes(next))plan.splice(plan.indexOf(next)+1)
    else plan.push(next)
  }
  if(tool==='Belt'&&plan.length>1)dir=dirs.indexOf(plan.at(-1)-plan.at(-2))
  hud()
}
game.onpointerup=e=>{
  pointers.delete(e.pointerId)
  if(gesture&&!gesture.moved){
    let i=gesture.i
    if(tool==='Drive')for(const j of [home,mast]){
      const [x,y]=view.screen(j,1)
      if(Math.abs(gesture.x-x)<view.unit*.28&&Math.abs(gesture.y-y)<view.unit*.75)i=j
    }
    tap(i)
  }
  gesture=null
}
game.onpointercancel=e=>{pointers.delete(e.pointerId);gesture=null}
game.onwheel=e=>{e.preventDefault();view.zoom(Math.exp(e.deltaY*.001)) }
document.addEventListener('touchmove',e=>{if(e.target===game)e.preventDefault()},{passive:false})
const directions={KeyW:3,KeyA:2,KeyS:1,KeyD:0}
const steering=new Map()
function releaseKeys(){
  if(!steering.size)return
  steering.clear()
  act({heading:null})
  hud()
}
document.addEventListener('keyup',e=>{
  if(!steering.has(e.code))return
  const active=[...steering.keys()].at(-1)===e.code
  const tap=e.timeStamp-steering.get(e.code)<160
  steering.delete(e.code)
  if(active){
    act({heading:directions[[...steering.keys()].at(-1)]??null,tap})
    hud()
  }
})
window.addEventListener('blur',releaseKeys)
document.addEventListener('pointerdown',releaseKeys)
document.addEventListener('keydown',e=>{
  if(dialog.open)return
  if(e.code in directions){
    if(paused||e.repeat||e.ctrlKey||e.altKey||e.metaKey||document.hidden)return
    e.preventDefault()
    sound()
    steering.set(e.code,e.timeStamp)
    resetUI()
    if(!follow)view.centre(g.ship)
    follow=true
    act({heading:directions[e.code]});hud()
    return
  }
  if(e.key==='Escape'){resetUI();hud()}
  if(e.code==='Space'){e.preventDefault();$('#pause').click()}
  if(e.key==='Enter'&&plan.length)$('#tray .primary')?.click()
})

function modal(title){
  releaseKeys()
  const w=weather(g.t),opt=s=>`<div class="options">${s}</div>`,link=s=>btn(s,'page:'+s)
  const locate=(i,label)=>btn(label,'locate:'+i)
  const grid=localGrid()
  let body=''
  if(title==='Paused'){
    const checkpoint=read(saveKey)
    body=`<p>${g.scenario} · ${clock(g.t)} · Pioneer ${coord(g.ship)}</p>`+
      opt(btn('Resume','resume','primary')+btn('Inspect paused','inspect')+btn('Step 1s','step'))+
      `<h3>Expedition</h3>`+opt(link('Field guide')+link('The First Foothold')+link('Timeline')+
      btn(muted?'Sound off':'Sound on','mute')+btn(reduce?'Reduced motion':'Motion on','motion'))+
      `<h3>Recovery</h3><p>Leave cargo here and return to the dock. The valley advances 30 seconds.</p>`+
      opt(`<button id="tow">Hold to tow · 5s</button>`+(checkpoint?btn(`Restore ${checkpoint.g.scenario} · ${clock(checkpoint.g.t)}`,'restore'):'')+
      link('Restart')+link('Diagnostics')+'<a href="../">Experiments ↗</a>')
  }
  if(title==='Restart')body='<p>Start a new expedition? The current run will end.</p>'+opt(btn('Fresh valley','new:Valley','primary')+link('Paused'))
  if(title==='Field guide')body=`<p>Tap open ground to drive, or use W / A / S / D for north / west / south / east. Tap a key for one cell or hold to keep driving. Drag from the Pioneer to cut. Pan elsewhere, pinch or use + / − to survey. Tap the ship portrait to return.</p>
    <h3>01 · Make blocks</h3><p>Cut west, then tap the tower and unload four sand. Its kiln takes eight seconds. Take blocks aboard for distant builds. The hold shares 16 slots between sand and blocks.</p>
    <h3>02 · Automate</h3><p>Clear (9,16), roll, then pave with one sand. Install a west-facing collector. Drag an eastbound belt and cable over (10,16) and (11,16). Each block buys four fittings. A collector can pull sand off a bank.</p>
    <p>Machines slow at two sand and stop at three. Clear a bank before four to preserve its wake. Tap a machine to inspect or switch power. Service → Charge gives a nearby socket four energy.</p>
    <h3>03 · Grow shelter</h3><p>Fill your tank at the tower. Clear the old bore, build a pump and connect cable back to the tower. Use the firm ground east of it. Clear, roll raw ground, prepare a bed with water, plant and water again. Pipe to the bed’s edge, or lay pipe before preparing a bed so roots can shelter the line. One tree drinks every 20 seconds.</p>
    <h3>04 · Cross</h3><p>Pack blocks, sand and water. The southern pass leads to a second bore. Build a pump and adjacent solar wing. Use the flag to track your objective.</p>`+
    opt(locate(home,'Tower')+locate(at(16,13),'Old bore')+locate(at(36,21),'Far bore')+link('The First Foothold'))
  if(title==='The First Foothold'||title==='Success'){
    const s=g.won
    if(s)body=`<p>Foothold secured at ${clock(s.time)} · ${s.away}s away · ${s.blocks} automated blocks · ${s.trees} mature trees.</p><canvas id="route" style="width:100%;height:auto;position:static" width="384" height="256"></canvas>`
    else body=`<p>Build a self-sufficient grove at home, then cross the basalt ridge. Stay east of it while both groves live.</p>
      <h3>Surviving canopy</h3><p>West of ridge <b>${g.west||0} / 3</b><br>Within six cells of survey mast <b>${g.east||0} / 1</b></p>
      <h3>While east · x ≥ 26</h3><p>Continuous time <b>${g.away} / 120s</b><br>Full storm <b>${g.storm} / 45s</b><br>Collector-fed blocks at home <b>${g.auto} / 2</b></p>
      <p>Keep two slots free at home. Only new batches made entirely from collector sand count. Returning west or losing a required tree restarts the clock.</p>`
    body+=opt(btn('Continue','back','primary')+locate(home,'Home')+locate(mast,'Survey mast')+link('Field guide'))
  }
  if(title==='Forecast')body=`<p>${w.north?'North ↓':w.storm?'West storm →':'Gentle west →'} · ${w.left}s remaining</p>
    <h3>Five-minute cycle</h3><p>00:00 · Gentle west →<br>03:00 · North ↓<br>04:15 · West storm → · half solar</p><p>Wind carries sand from the valley edge and dune crests. Banks shelter four cells downwind, mature trees two.</p>`+opt(btn('View wind','overlay:Wind'))
  if(title==='Power grid')body=`<p>${grid?`${grid.supply} generation · ${grid.demand} requested · ${grid.reserve} stored`:'No adjacent power grid'}</p><h3>Priority · tap to promote</h3>`+
    opt(g.priority.map((k,j)=>btn(`${j+1} ${k}`,'rank:'+k)).join(''))+
    `<p>Generation feeds active loads first. Batteries cover shortfalls, then local sockets. A buried cable separates the grid.</p>`+
    opt(btn('View grid','overlay:Power')+link('Timeline'))+g.cells.filter(c=>load[c.m?.type]).map(c=>btn(`${c.m.type} · ${coord(c.i)} · ${c.m.state}`,'locate:'+c.i,'record')).join('')
  if(title==='Timeline')body=opt(btn('Export JSON','export')+link('Diagnostics'))+
    g.events.slice(-50).reverse().map(e=>btn(`${clock(e.t)} · ${coord(e.i)} · ${e.text}`,'locate:'+e.i,'record')).join('')
  if(title==='Diagnostics'){
    const m=mass(g)
    body=`<p>Pulse ${g.pulse} · Balance error: ${m.sand-g.initial.sand} sand / ${m.water-g.initial.water} water</p>`+
      opt(btn('Step 1s','step')+btn(`Speed ${speed}×`,'speed')+btn('Export JSON','export')+btn('Replay run','replay')+(read(replayKey)?btn('Local replay','local'):''))
      +`<h3>Comparisons · toggle</h3><p>Enabled changes apply from the start of the next replay.</p>`+opt(Object.entries({noTrees:'Disable tree wake',direct:'Bypass belts',sun:'Constant solar'}).map(([k,v])=>btn((g.flags[k]?'✓ ':'')+v,'flag:'+k)).join(''))+
      `<h3>Start a test · replaces run</h3><p>Valley staggers incoming lanes. Guide uses full wind flux. Blockage forces a buried belt and pipe. Reserve starts with 60 energy just before a storm.</p>`+opt(['Valley','Guide','Blockage','Reserve'].map(k=>btn(k,'new:'+k)).join(''))
  }
  dialog.innerHTML=`<div class="row"><h2>${title}</h2>${btn(icon('close'),'back')}</div>`+body
  if(!dialog.open){dialogPause=paused;dialog.showModal()}
  dialog.scrollTop=0
  if($('#tow')){
    let id
    const towButton=$('#tow')
    towButton.onpointerdown=e=>{
      towButton.setPointerCapture(e.pointerId)
      const start=performance.now()
      id=setInterval(()=>{
        const left=Math.ceil(5-(performance.now()-start)/1000)
        towButton.textContent=`Keep holding · ${left}s`
        if(left<=0){clearInterval(id);act({tow:true});resetUI();dialog.close();paused=false;hud()}
      },100)
    }
    towButton.onlostpointercapture=()=>{clearInterval(id);towButton.textContent='Hold to tow · 5s'}
  }
  if($('#route')){
    const c=$('#route').getContext('2d');c.fillStyle='#dbb170';c.fillRect(0,0,384,256)
    for(const cell of g.cells)if(cell.rock||cell.tree){c.fillStyle=cell.rock?'#5b4840':'#41754c';c.fillRect(X(cell.i)*8,Y(cell.i)*8,8,8)}
    c.strokeStyle='#fbf5d9';c.lineWidth=3;c.beginPath()
    for(const i of g.won.route)c.lineTo(X(i)*8+4,Y(i)*8+4)
    c.stroke()
  }
}
function dialogAction(action){
  const [key,k]=action.split(':'),title=$('h2').textContent
  if(key==='page')return modal(k)
  if(key==='export'){
    const link=document.createElement('a')
    link.href=URL.createObjectURL(new Blob([JSON.stringify({state:g,balance:mass(g),history,
      fields:'second,ship,wind,blockage,travel,clearing,collected,manual,stress,surplus,best,buried',metrics})],{type:'application/json'}))
    link.download=`sunward-${g.t}.json`;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),5000);return
  }
  if(key==='rank'){act({priority:[k,...g.priority.filter(v=>v!==k)]});return modal(title)}
  if(key==='flag'){act({flag:k,value:!g.flags[k]});return modal(title)}
  if(key==='speed'){speed=speed===1?4:speed===4?12:1;return modal(title)}
  if(key==='mute'){muted=!muted;sound();return modal(title)}
  if(key==='motion'){reduce=!reduce;return modal(title)}
  if(key==='step'){
    started=true;paused=dialogPause=true
    for(let i=0;i<driveHz;i++)if(advance())break
    view.update(g,true);hud();return modal(title)
  }
  dialog.close();paused=dialogPause
  if(key==='resume'){paused=false;started=true}
  if(key==='inspect')paused=true
  if(key==='locate')focus(+k)
  if(key==='overlay'){layer=k;wake(g)}
  if(key==='new')init(k)
  if(key==='restore')init(null,read(saveKey))
  if(key==='replay'||key==='local'){
    const run=key==='local'?read(replayKey):{scenario:g.scenario,cmds:history,end:g.t,phase:g.phase}
    const overrides={...g.flags}
    init(run.scenario);replay={...run,overrides};g.flags={...overrides};started=true;speed=4
  }
  hud()
}
function resize(){
  view.resize()
  const d=Math.min(devicePixelRatio,2)
  canvas.width=innerWidth*d;canvas.height=innerHeight*d;ctx.setTransform(d,0,0,d,0,0)
}
function paint(){
  const width=innerWidth,height=innerHeight,u=view.unit,w=weather(g.t)
  ctx.clearRect(0,0,width,height)
  const t=reduce?0:elapsed
  const mark=(x,y,label,color='#fff2d0')=>{
    ctx.font='bold 12px ui-monospace,monospace';ctx.textAlign='center'
    const size=ctx.measureText(label).width+10
    ctx.fillStyle='#182224d9';ctx.beginPath();ctx.roundRect(x-size/2,y-10,size,20,5);ctx.fill()
    ctx.fillStyle=color;ctx.fillText(label,x,y+4)
  }
  if(w.storm){ctx.fillStyle='#b95c224d';ctx.fillRect(0,0,width,height)}
  ctx.lineWidth=1.3
  for(let j=0;j<(w.storm?270:56);j++){
    const a=w.north?.36:1,b=w.north?.68:-.25
    const drift=t*(25+j%13*2)*(w.storm?4:1),x=(width+j*371.46+drift*a)%width,y=((j*151.77+drift*b)%height+height)%height
    ctx.strokeStyle=`rgba(255,245,202,${(.5+.5*Math.sin(t+j))*(w.storm?.55:.33)})`
    const length=9+j%25
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+a*length,y+b*length);ctx.stroke()
  }
  function outline(i,color,fill=false){
    const [x,y]=view.screen(i,.12)
    ctx.beginPath()
    for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]])ctx.lineTo(x+u*.46*(a+.39*b),y+u*.32*(b-.39*a))
    ctx.closePath();ctx.strokeStyle=color;ctx.lineWidth=2;ctx.stroke()
    if(fill){ctx.fillStyle=color+'44';ctx.fill()}
  }
  if(layer||g.t||view.span>25){
    for(const c of g.cells){
      if(c.rock)continue
      if(!layer&&!c.broken&&!c.m&&!c.tree?.wilt&&!c.bore&&!c.wet)continue
      const [x,y]=view.screen(c.i,.18)
      if(x<0||x>width||y<0||y>height)continue
      if(!layer){
        if(c.wet&&!reduce){
          const [toX,toY]=view.screen(c.wet,.2),length=Math.max(1,dist(c.i,c.wet))
          ctx.beginPath();ctx.arc(x+(toX-x)*(t%1)/length,y+(toY-y)*(t%1)/length,3,0,Math.PI*2)
          ctx.fillStyle='#82ecf5';ctx.fill()
        }
        if(c.broken||c.m&&c.d>=2&&c.i!==mast||c.tree?.wilt)mark(x,y-12,c.d>=3?'×':'!', '#ffad51')
        if(view.span>25&&(c.bore||c.i===home||c.i===mast))mark(x,y-22,c.bore?'Bore':c.i===mast?'Mast':'Home')
      }else if(layer==='Depth'&&u>32)mark(x,y,c.d+c.base[0])
      else if(layer==='Wind'){
        if(c.shade)outline(c.i,'#5bd5e6',true)
        else if(X(c.i)%3===0&&Y(c.i)%3===0)mark(x,y,w.north?'↓':'→',c.d>=3?'#ffaa44':'#ffffff')
      }else if(layer==='Power'&&(c.grid||c.Cable||load[c.m?.type]))mark(x,y,c.d>=3?'×':c.m?.state==='No power'?'!':String(c.grid?.id??'–'))
      else if(layer==='Freight'&&(c.Belt||c.m?.state==='Outlet blocked'))mark(x,y,c.broken||!c.Belt?'×':arrows[c.facing]+(c.item!=null?'▪':''))
      else if(layer==='Water'&&(c.Pipe||c.tree||c.bore))mark(x,y,c.tree?c.tree.stress?`!${c.tree.stress}`:`${Math.max(0,c.water*20-c.tree.life%20)}s`:c.bore?`W ${c.m?.w||0}`:c.pipeId==null?'×':String(c.pipeId),'#84daeb')
    }
  }
  const path=plan.length?route(g,append&&g.orders.length?g.orders.at(-1).i:g.ship,plan[0],tool==='Drive'?0:1)||[]:g.path
  if(path.length){
    ctx.beginPath()
    ctx.moveTo(...view.hullScreen(.1))
    for(const i of path)ctx.lineTo(...view.screen(i,.16))
    ctx.strokeStyle='#fff4c8';ctx.lineWidth=3;ctx.setLineDash([5,6]);ctx.lineDashOffset=-t*9;ctx.stroke();ctx.setLineDash([])
  }
  if(selected!=null)outline(selected,'#fff8da')
  let space=free(g.inv)
  for(const i of plan){
    outline(i,check(g,g.cells[i],tool,dir)?'#dc5134':'#fff9d6',true)
    if(tool==='Cut'&&space>0&&(space-=g.cells[i].d)<=0)mark(...view.screen(i,.36),'FULL')
    if(tool==='Bank')for(let j=1;j<=4;j++){
      const next=i+j*(w.north?48:1)
      if(g.cells[next]&&dist(next,i)===j)outline(next,'#80e2e2',true)
    }
    if(['Collector','Belt','Kiln'].includes(tool))mark(...view.screen(i,.25),arrows[dir])
  }
  const [x,y]=view.hullScreen(.02)
  if(!reduce&&g.effects.includes('cut')&&g.clearing&&g.lastCut===g.t){
    const [bx,by]=view.screen(g.cutSite,.17)
    ctx.fillStyle='#ffda8a'
    for(let j=0;j<16;j++){
      const f=(t*1.6+j/16)%1
      ctx.fillRect(bx+(x-bx)*f+Math.sin(j*19)*u*.1,by+(y-by)*f-u*.48*Math.sin(f*2.6),3,3)
    }
  }
  if(g.work&&g.orders[0]){
    const [bx,by]=view.screen(g.orders[0].i,.18)
    ctx.strokeStyle='#ff9e32';ctx.lineWidth=4
    ctx.beginPath();ctx.ellipse(bx,by,.39*u,.24*u,-.23,0,Math.PI*2);ctx.stroke()
  }
  ctx.strokeStyle='#fff6d7';ctx.lineWidth=2.5
  for(let j=0;j<4;j++){
    ctx.beginPath();ctx.ellipse(x,y,Math.max(13,u*.89),Math.max(9,u*.59),-.18,j*1.57-.35,j*1.57+.35);ctx.stroke()
  }
  if(!started&&u>34){
    ctx.fillStyle='#fff6d7';const yy=y-u*.72+Math.sin(t*2)*3
    ctx.beginPath();ctx.moveTo(x-7,yy-8);ctx.lineTo(x+7,yy-8);ctx.lineTo(x,yy);ctx.fill()
  }
}
let last=performance.now(),drawn=0
function frame(now){
  const dt=Math.min(.12,(now-last)/1000);last=now
  const running=!paused&&!dialog.open&&started&&!document.hidden
  if(running){
    acc+=dt*speed*driveHz
    const ship=g.ship,reason=g.reason,steering=g.steering
    let changed=false
    while(acc>=1&&!paused&&!dialog.open){acc--;if(advance())changed=true}
    if(changed)view.update(g)
    if(changed||ship!==g.ship||reason!==g.reason||steering!==g.steering)hud()
  }
  if(audio){
    const active=running&&!muted
    windGain.gain.setTargetAtTime(active?weather(g.t).storm?.15:.05:0,audio.currentTime,.25)
    engineGain.gain.setTargetAtTime(active&&(g.steering||g.orders.length)?.036:0,audio.currentTime,.12)
    engine.frequency.value=g.effects.includes('cut')?68:49
  }
  if(now-drawn>=15){
    const delta=Math.min(.12,(now-drawn)/1000);drawn=now
    if(!paused&&!dialog.open)elapsed+=delta
    view.draw(delta,elapsed,reduce,follow&&running,!paused&&!dialog.open);paint()
  }
  requestAnimationFrame(frame)
}
window.addEventListener('resize',resize)
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){
    releaseKeys()
    paused=dialogPause=true;acc=0
    if(!replay&&started)save(replayKey,{scenario:g.scenario,cmds:history,end:g.t,phase:g.phase})
    audio?.suspend();hud()
  }else audio?.resume()
})
resize();init()
$('#load').hidden=true
requestAnimationFrame(frame)
