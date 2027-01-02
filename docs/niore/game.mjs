import {create,step,lacks,save,load,plan,erase,survey,draw,connect,order,tip,sandOver,planTiles,why,afford,unlocked,caps,phase,mid,id,HZ,KINDS,GROUPS,GOALS,TECHS,GOODS,HOLD,ROVER,DUNE,learn,task,ground,cargo,runoff,count,clamp} from './sim.mjs'
import {createView,YAW} from './view.mjs'

const $=s=>document.querySelector(s),{sin,cos,PI,floor,round,hypot,max,min,abs}=Math
const KEY='niore:save',PREFS='niore:sound'
const store={get(k){try{return localStorage.getItem(k)}catch{return null}},set(k,v){try{localStorage.setItem(k,v)}catch{}},del(k){try{localStorage.removeItem(k)}catch{}}}
const canvas=$('#world'),view=createView(canvas),pictures=view.icons()
let g,resumed=false
try{const s=store.get(KEY);if(s){g=load(s);resumed=true}}catch(e){console.warn('Save could not be read',e)}
g||=create()
const ui={tool:null,hover:null,picked:null,paused:false,title:true,speed:1,group:null,map:null,more:false}

// ───────────── Sound: wind is the score ─────────────
let audio=null,muted=store.get(PREFS)==='off'
function wake(){
  if(audio||muted)return audio?.ctx.resume()
  const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return
  const ctx=new AC(),len=ctx.sampleRate*4,buf=ctx.createBuffer(1,len,ctx.sampleRate),d=buf.getChannelData(0)
  let b=0;for(let i=0;i<len;i++){b=.97*b+.03*(Math.random()*2-1);d[i]=b*6}
  for(let i=0;i<4000;i++)d[i]=d[i]*i/4000+d[len-4000+i]*(1-i/4000)
  const out=ctx.createGain();out.connect(ctx.destination)
  const band=(f,q)=>{const s=ctx.createBufferSource(),n=ctx.createBiquadFilter(),v=ctx.createGain();s.buffer=buf;s.loop=true;s.loopEnd=(len-4000)/ctx.sampleRate;n.type='bandpass';n.frequency.value=f;n.Q.value=q;v.gain.value=0;s.connect(n).connect(v).connect(out);s.start(0,Math.random()*3);return {n,v}}
  audio={ctx,out,low:band(180,.6),high:band(700,4)}
}
function blip(f,to,t=.12,vol=.05,type='triangle',wait=0){
  if(!audio||muted)return
  const c=audio.ctx,o=c.createOscillator(),v=c.createGain(),n=c.currentTime+wait
  o.type=type;o.frequency.setValueAtTime(f,n);o.frequency.exponentialRampToValueAtTime(to,n+t)
  v.gain.setValueAtTime(0,n);v.gain.linearRampToValueAtTime(vol,n+.01);v.gain.exponentialRampToValueAtTime(.0001,n+t)
  o.connect(v).connect(audio.out);o.start(n);o.stop(n+t+.02)
}
const chord=(...f)=>f.forEach((x,i)=>blip(x,x*1.002,1.4,.035,'sine',i*.11))
function hum(){
  if(!audio)return
  const n=audio.ctx.currentTime,w=ui.paused?.12:g.wind,q=muted?0:1
  audio.low.v.gain.setTargetAtTime(q*(.03+.32*w*w),n,.4);audio.high.v.gain.setTargetAtTime(q*.3*max(0,w-.25)**1.6,n,.4)
  audio.high.n.frequency.setTargetAtTime(430+720*w+110*sin(g.t*.9),n,.5)
}

// ───────────── HUD ─────────────
const RES=[['sand','Sand'],['brick','Brick'],['scrap','Scrap'],['metal','Metal'],['straw','Straw'],['water','Water'],['power','Power'],['ground','Ground'],['ideas','Ideas'],['folk','People'],['green','Green']]
$('#res').innerHTML=RES.map(([k,n])=>`<span data-k="${k}">${n} <b>0</b></span>`).join('')
const chips=Object.fromEntries([...$('#res').children].map(e=>[e.dataset.k,e]))
const put=(e,s)=>{if(e.textContent!==s)e.textContent=s}
let toastUntil=0
function toast(s,secs=4){if(!s)return;put($('#toast'),s);$('#toast').classList.add('on');toastUntil=performance.now()+secs*1000}
const costText=k=>{const [b,m,w,s,t]=KINDS[k].cost;return [b&&`${b} brick`,m&&`${m} metal`,w&&`${w} water`,k==='road'&&'2 sand a tile',s&&`${s} sand`,t&&`${t} straw`].filter(Boolean).join(', ')}
// Two levels: what you want to do, then the few structures that do it
let shown='',trayShown=''
const seen=new Set(unlocked(g)),FACE={make:'kiln',move:'depot',shelter:'wall',water:'condenser',people:'habitat'}
const groupOf=k=>Object.keys(GROUPS).find(n=>GROUPS[n].kinds.includes(k))
function bar(){
  const list=unlocked(g),study=count(g,'study')>0,sig=list.join()+study
  if(sig!==shown){
    shown=sig
    $('#bar').innerHTML=Object.entries(GROUPS).filter(([,o])=>o.kinds.some(k=>list.includes(k))).map(([n,o],i)=>`<button data-g="${n}"><img alt=""><span>${o.name}</span><kbd>${i+1}</kbd></button>`).join('')+
      (list.length?'<button data-k="erase"><svg viewBox="0 0 24 24"><path d="M5 5l14 14M19 5 5 19"/></svg><span>Recycle</span><kbd>X</kbd></button>':'')+
      (study?'<button data-k="learn"><svg viewBox="0 0 24 24"><path d="M4 6c3-1 6-1 8 1 2-2 5-2 8-1v12c-3-1-6-1-8 1-2-2-5-2-8-1ZM12 7v12"/></svg><span>Learn</span><kbd>L</kbd></button>':'')
  }
  for(const b of $('#bar').children){
    const n=b.dataset.g,k=b.dataset.k
    if(n){
      const mine=ui.tool&&groupOf(ui.tool)===n,face=pictures[mine?ui.tool:GROUPS[n].kinds.includes(FACE[n])&&list.includes(FACE[n])?FACE[n]:GROUPS[n].kinds.find(k=>list.includes(k))],img=b.firstChild
      if(img.src!==face)img.src=face
      put(b.children[1],mine?KINDS[ui.tool].name:GROUPS[n].name)
      b.setAttribute('aria-pressed',!!mine||ui.group===n);b.setAttribute('aria-expanded',ui.group===n)
      b.classList.toggle('fresh',GROUPS[n].kinds.some(k=>list.includes(k)&&!seen.has(k)))
    } else {
      b.setAttribute('aria-pressed',ui.tool===k)
      if(k==='learn')b.classList.toggle('ready',Object.keys(TECHS).some(t=>!g.techs.includes(t)&&g.res.ideas>=TECHS[t].cost))
    }
  }
  const items=ui.group?GROUPS[ui.group].kinds.filter(k=>list.includes(k)):[],t=items.join()
  if(t!==trayShown){
    trayShown=t;$('#tray').hidden=!t
    $('#tray').innerHTML=items.map((k,i)=>`<button data-k="${k}"><img src="${pictures[k]}" alt=""><span>${KINDS[k].name}</span><small>${costText(k)}</small><kbd>${i+1}</kbd></button>`).join('')
  }
  for(const b of $('#tray').children){b.setAttribute('aria-pressed',ui.tool===b.dataset.k);b.classList.toggle('poor',!afford(g,b.dataset.k))}
}
function openGroup(n){ui.group=ui.group===n?null:n;ui.picked=null;if(ui.group)for(const k of GROUPS[n].kinds)if(unlocked(g).includes(k))seen.add(k)}
let infoSig=''
const LEGEND={water:' <em>Blue ground is wet. Each line is 10%.</em>',shelter:' <em>Green ground is sheltered from the coming storm.</em>'}
// What the rover can be told to do with a building
function deeds(b){
  const h=g.agent.hold,free=ROVER-cargo(h),out=[],take=[],making=['kiln','smelter','sifter','habitat'].includes(b.k),eats=q=>b.k==='kiln'&&q==='sand'||b.k==='smelter'&&q==='scrap'
  if(sandOver(g,{x:b.x,y:b.y,size:KINDS[b.k].size})>.12&&b.k!=='fence')out.push('<button data-do="clear">Dig out</button>')
  if(HOLD[b.k]&&b.k!=='fence'){
    if(GOODS.some(q=>h[q]>=.5&&HOLD[b.k][q]&&(!making||eats(q))))out.push('<button data-do="drop">Unload here</button>')
    if(free>=1)for(const q of GOODS)if((b.store[q]||0)>=1&&!eats(q))take.push(`<button data-do="load:${q}">${q[0].toUpperCase()+q.slice(1)}</button>`)
  }
  return (out.length?`<div class="do">${out.join('')}</div>`:'')+(take.length?`<div class="do take"><span>Take</span>${take.join('')}</div>`:'')
}
const goodsText=b=>GOODS.filter(q=>(b.store?.[q]||0)>=1).map(q=>`${floor(b.store[q])} ${q}`).join(', ')
function info(){
  const e=$('#info');let html=''
  if(ui.tool==='erase')html='<strong>Recycle</strong><p>Tap or drag to cancel plans and remove structures. Everything goes back to the Hearth.</p>'
  else if(ui.tool){
    const k=KINDS[ui.tool],way=ui.sketch,bad=ui.tool==='road'?way?.bad:ui.hover&&why(g,ui.tool,...ui.hover)
    html=`<strong>${k.name}</strong><span class="cost${afford(g,ui.tool)?'':' bad'}">${way&&!bad?`${way.length} tiles, ${way.sand} sand`:costText(ui.tool)}</span><p>${bad?`<em class="bad">${bad}.</em> `:''}${ui.tool==='moon'&&ui.hover&&!bad?`<em>Catches ${round(runoff(g,...ui.hover)*100)}% here.</em> `:''}${k.text}${LEGEND[groupOf(ui.tool)]||''}</p>`
  } else if(ui.picked){
    const b=ui.picked,k=KINDS[b.k]
    if(b.got){
      const on=g.agent.order?.p===b.id,short=GOODS.map(q=>[q,lacks(b,q)]).filter(([,n])=>n>.5).map(([q,n])=>`${Math.ceil(n)} ${q}`).join(', ')
      if(!g.plans.includes(b))ui.picked=null
      else html=`<strong>${k.name}, planned</strong><span class="cost">${short?'':'Ready to build'}</span><p>${short?`<em>Waiting for ${short}.</em> `:''}${on?'The rover is on it. Move to call it off.':'Carriers will see to it.'}</p><div class="do">${on?'':'<button data-do="build">Build this now</button>'}<button data-do="cancel">Cancel plan</button></div>`
    }
    else if(!g.byId.has(b.id))ui.picked=null
    else {
      const does=b.k==='turbine'||b.k==='solar'?`Making ${(b.run||0).toFixed(1)} power`:b.k==='habitat'?`${floor(b.folk)} of 4 people`:b.k==='battery'?`${round(g.res.power)} of ${caps(g).power} power stored`:b.k==='drill'?`${b.back?'Storing surplus. ':''}Ground ${round((b.wet||0)*100)}% full`:b.k==='moon'?`${round(b.pool*100)}% full`:b.k==='fence'?(b.lvl>=DUNE?'Finished dune':`Raised ${b.lvl} of ${DUNE}`):b.k==='sifter'?`${((b.rate||0)*60).toFixed(1)} scrap a minute`:b.k==='study'?`${((b.rate||0)*60).toFixed(1)} ideas a minute, ${b.pupils||0} people`:b.k==='core'?`Making ${g.flow.made.toFixed(1)}, using ${g.flow.used.toFixed(1)} power`:b.run>.05?'Working':''
      const near=b.k==='moon'?round(ground(g,b,8)*100):0
      const extra=b.k==='moon'?`<em>Ground within 8 tiles: ${near}%${b.was!==undefined?`, was ${round(b.was*100)}% when dug`:''}.</em> `:HOLD[b.k]&&b.k!=='fence'?`<em>${goodsText(b)?'Holds '+goodsText(b):'Empty'}.</em> `:''
      const team=b.k==='core'||b.k==='yard'||b.k==='habitat'?g.hands.filter(w=>w.home===b.id):[],crew=team.length?`<em>${team.filter(w=>w.job&&w.job!=='home').length} of ${team.length} at work.</em> `:''
      html=`<strong>${k.name}</strong><span class="cost">${does}</span><p>${extra}${crew}${b.note?`<em class="bad">${b.note}.</em> `:''}${narrow()&&HOLD[b.k]?'':k.text}</p>${deeds(b)}`
    }
  }
  if(html!==infoSig){infoSig=html;e.innerHTML=html;e.hidden=!html}
}
const clock=s=>`${floor(s/60)}:${String(floor(s%60)).padStart(2,'0')}`
// World bearing to screen rotation: the camera looks along -z, turned by YAW and tilted
const bearing=a=>{const x=cos(a)*cos(YAW)-sin(a)*sin(YAW),y=cos(a)*sin(YAW)+sin(a)*cos(YAW);return Math.atan2(x,-y*.76)*180/PI}
const wetness=[]
function hud(){
  const r=g.res,c=caps(g)
  for(const k of [...GOODS,'water','power','ideas']){
    put(chips[k].lastChild,String(floor(r[k])));chips[k].classList.toggle('full',k!=='power'&&r[k]>=c[k]-.5)
    chips[k].title=`${floor(r[k])} of ${c[k]}`
  }
  const wet=round(ground(g,{x:g.agent.x,y:g.agent.y},6)*100);wetness.push(wet);if(wetness.length>80)wetness.shift()
  put(chips.ground.lastChild,`${wet}%${wet>wetness[0]?' ↑':wet<wetness[0]?' ↓':''}`);chips.ground.title='How wet the ground is around you'
  // Later on, loose materials fold away until the panel is tapped
  const fold=g.goal>=5&&!ui.more
  chips.sand.hidden=chips.scrap.hidden=fold;chips.power.classList.toggle('low',g.flow.used>0&&g.flow.sat<.7)
  chips.water.classList.toggle('low',r.water<2&&g.goal>3)
  put(chips.folk.lastChild,String(g.people));put(chips.green.lastChild,String(g.greens))
  chips.folk.hidden=g.goal<5;chips.straw.hidden=g.goal<6||fold;chips.ideas.hidden=g.goal<6;chips.green.hidden=chips.ground.hidden=g.goal<4;chips.scrap.hidden||=g.goal<2
  const ld=cargo(g.agent.hold),h=$('#hold'),names=GOODS.filter(q=>g.agent.hold[q]>=.5)
  put(h.firstChild,names.length>1?names.map(q=>`${round(g.agent.hold[q])} ${q}`).join(', '):`${round(ld)} of ${ROVER}${names.length?' '+names[0]:''}`);h.classList.toggle('full',ld>=ROVER-.1);h.lastChild.style.setProperty('--p',ld/ROVER)
  $('#tip').hidden=!(g.agent.hold.sand>=.5);$('#harvest').setAttribute('aria-pressed',!!g.agent.harvest);put($('#harvest span'),g.agent.harvest?'Harvesting':'Harvest')
  const job=task(g),e=$('#task');e.hidden=!job;if(job){const [a,b]=job.now(g);put(e,`Try it: ${job.task} (${min(b,floor(a))}/${b})`)}
  $('#water').setAttribute('aria-pressed',ui.map==='water');$('#water').hidden=g.goal<4
  const q=GOALS[g.goal]
  if(q){const [a,b]=q.now(g);put($('#goal span'),b>1?`${q.text} (${min(b,floor(a))}/${b})`:q.text);$('#goal i').style.setProperty('--p',clamp(a/b,0,1))}
  else {put($('#goal span'),`The ground holds. ${g.stats.storms} storms weathered.`);$('#goal i').style.setProperty('--p',1)}
  const p=phase(g),s=g.storm,w=$('#wind');w.className='panel '+p
  put($('#wind strong'),p==='storm'?`Storm ${s.n}`:p==='warning'?`Storm in ${Math.ceil(s.at-g.t)}s`:'Calm')
  put($('#wind small'),p==='storm'?`${clock(max(0,s.at+s.dur-g.t))} left`:p==='warning'?'Brace the windward side':`Storm in ${clock(s.at-g.t)}`)
  $('#now').setAttribute('transform',`rotate(${bearing(g.wa)}) scale(${.75+.35*g.wind})`)
  $('#next').setAttribute('transform',`rotate(${bearing(s.a+PI)})`)
  put($('#paused'),innerWidth<=620?'Paused':'Paused. Keep planning.');$('#paused').hidden=!ui.paused||ui.title
  $('#pause').setAttribute('aria-pressed',ui.paused);$('#speed').setAttribute('aria-pressed',ui.speed>1);put($('#speed'),ui.speed+'×')
  bar();info()
  // Narrow screens stack the storm panel under however many lines the goal takes
  const under=innerWidth<=620?`${$('#left').getBoundingClientRect().bottom+6}px`:''
  $('#right').style.top=$('#paused').style.top=under
  if(performance.now()>toastUntil)$('#toast').classList.remove('on')
}
// Edge markers point to what matters beyond the horizon
const marks=[...Array(5)].map(()=>{const e=document.createElement('div');e.className='mark';$('#marks').append(e);return e})
function markers(){
  const list=[]
  const far=(x,y)=>hypot(x-g.agent.x,y-g.agent.y)
  if(far(48,48)>14)list.push([48,48,'Hearth','home'])
  if(g.goal>=7)for(const c of g.cisterns)if(!c.on)list.push([c.x,c.y,c.linked?'Clear the sand':'Old Cistern',''])
  if(g.res.metal+g.res.scrap<18&&g.goal>=1&&g.wrecks.length){const w=g.wrecks.reduce((a,b)=>far(a.x,a.y)<far(b.x,b.y)?a:b);list.push([w.x,w.y,'Wreck','scrap'])}
  marks.forEach((e,i)=>{
    const m=ui.title?null:list[i];e.hidden=!m;if(!m)return
    const [x,y]=view.screen(m[0],m[1],2.2),cx=innerWidth/2,cy=innerHeight/2
    const L=26,R=innerWidth-118,T=innerWidth<620?225:120,B=innerHeight-130
    let dx=x-cx,dy=y-cy;const k=min(1,dx>0?(R-cx)/dx:(L-cx)/dx,dy>0?(B-cy)/dy:(T-cy)/dy)
    e.className='mark '+m[3];put(e,k<1?`${m[2]} ${round(far(m[0],m[1]))}`:m[2])
    e.style.transform=`translate(${cx+dx*k}px,${cy+dy*k}px)`
  })
}

// ───────────── Input ─────────────
const held=new Set(),stick={on:false,x:0,y:0,px:0,py:0}
const narrow=()=>innerWidth<700||innerHeight<520
function harvest(){const a=g.agent;a.harvest=!a.harvest;a.order=null;blip(a.harvest?330:260,a.harvest?520:180,.1);if(a.harvest&&cargo(a.hold)>=ROVER-.1)toast('The hold is full. Unload beside a store or kiln, or tip it out',3);hud()}
function tipOut(){const m=tip(g);if(m)toast(m,2);else blip(220,90,.25);hud()}
function act(what){
  const b=ui.picked;if(!b)return
  if(what==='cancel'){const i=planTiles(b)[0];erase(g,i%96,floor(i/96));ui.picked=null}
  else if(what==='build')order(g,{t:'build',p:b.id})
  else if(what==='clear')order(g,{t:'clear',x:b.x,y:b.y,size:KINDS[b.k].size})
  else if(what==='drop')order(g,{t:'drop',b:b.id})
  else order(g,{t:'load',b:b.id,q:what.slice(5),n:40})
  blip(420,620,.08);infoSig='';info()
}
function choose(k){
  ui.sketch=null
  ui.tool=ui.tool===k?null:k;ui.picked=null;ui.hover=null
  if(k==='erase'||narrow())ui.group=null
}
const setPause=v=>{ui.paused=v;if(!v)view.pan=[0,0]}
const PAINT=['wall','plant','fence','straw','erase']
const tileAt=e=>{
  const p=view.pick(e.clientX,e.clientY-(e.pointerType==='touch'&&ui.tool&&!PAINT.includes(ui.tool)?34:0));if(!p)return null
  const o=ui.tool&&ui.tool!=='erase'?(KINDS[ui.tool].size-1)/2:0
  return [round(p[0]-o),round(p[1]-o)]
}
function apply(t,quiet){
  if(!t)return
  if(ui.tool==='erase'){if(erase(g,...t))blip(300,160)}
  else if(plan(g,ui.tool,...t))blip(420,620,.08)
  else if(!quiet){const m=why(g,ui.tool,...t);if(m)toast(m,1.6);blip(170,120,.12)}
}
let press=null
canvas.addEventListener('pointerdown',e=>{
  wake();if(press||e.button>0)return
  if(ui.group&&narrow())ui.group=null
  press={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false,tile:null};canvas.setPointerCapture(e.pointerId)
  if(ui.tool==='road'){const p=view.pick(e.clientX,e.clientY);press.line=p?[p]:[];return}
  if(ui.tool){ui.hover=tileAt(e);if(PAINT.includes(ui.tool)){apply(ui.hover);press.tile=ui.hover}}
})
canvas.addEventListener('pointermove',e=>{
  if(ui.tool&&(e.pointerType==='mouse'||press?.id===e.pointerId))ui.hover=tileAt(e)
  if(press?.id!==e.pointerId)return
  const dx=e.clientX-press.x,dy=e.clientY-press.y
  if(hypot(dx,dy)>9)press.moved=true
  if(press.line){
    const p=view.pick(e.clientX,e.clientY),l=press.line,q=l.at(-1)
    if(p&&(!q||hypot(p[0]-q[0],p[1]-q[1])>.6)){l.push(p);if(l.length>1&&press.moved)ui.sketch=survey(g,l)}
    return
  }
  if(ui.tool){
    if(press.tile&&ui.hover&&(ui.hover[0]!==press.tile[0]||ui.hover[1]!==press.tile[1])){
      // Fill gaps left by a fast finger, stepping one axis at a time so walls stay sealed
      let [x,y]=press.tile;const [tx,ty]=ui.hover
      for(let n=0;n<90&&(x!==tx||y!==ty);n++){if(abs(tx-x)>=abs(ty-y))x+=Math.sign(tx-x);else y+=Math.sign(ty-y);apply([x,y],true)}
      press.tile=ui.hover
    }
  } else if(press.moved){
    const q=max(1,hypot(dx,dy)/50);Object.assign(stick,{on:true,x:dx/50/q,y:dy/50/q})
    const s=$('#stick');s.hidden=false;s.style.left=press.x+'px';s.style.top=press.y+'px';s.style.setProperty('--x',stick.x*42+'px');s.style.setProperty('--y',stick.y*42+'px')
  }
})
function lift(e){
  if(press?.id!==e.pointerId)return
  const p=press;press=null;stick.on=false;stick.x=stick.y=0;$('#stick').hidden=true
  if(p.line){
    ui.sketch=null
    if(e.type!=='pointerup'||!p.line.length)return
    const [x,y]=p.line[0],o=g.occ[id(round(x),round(y))]
    const m=p.moved&&p.line.length>1?draw(g,p.line):o>0?connect(g,g.byId.get(o),30):'Draw from place to place, or tap a building'
    if(m){toast(m,1.8);blip(170,120,.12)}else blip(420,620,.12)
    return
  }
  if(e.type!=='pointerup')return
  if(ui.tool){if(!PAINT.includes(ui.tool))apply(tileAt(e));if(e.pointerType==='touch')ui.hover=null}
  else if(!p.moved){
    const t=tileAt(e),i=t&&id(...t),hit=view.touch(g,e.clientX,e.clientY),plan=hit?.got?hit:!hit&&t&&g.plans.findLast(p=>planTiles(p).includes(i)),wreck=hit?.full&&hit
    ui.picked=hit&&!hit.full?hit:plan||null
    // Touching a plan, a wreck or nearby sand is an order to get on with it
    if(plan){order(g,{t:'build',p:plan.id});blip(420,620,.08)}
    else if(wreck){order(g,{t:'cut',x:wreck.x,y:wreck.y});blip(420,620,.08);toast(`Salvaging: ${Math.ceil(wreck.metal)} scrap here`,2)}
    else if(!hit&&t&&g.occ[i]===-3){
      const c=g.cisterns.find(c=>Math.max(abs(c.x-t[0]),abs(c.y-t[1]))<2)
      toast(c.on?'This cistern is awake.':'Old Cistern: link it with a road or relay, and keep its sand clear.')
      if(sandOver(g,{x:c.x-1,y:c.y-1,size:3})>.1)order(g,{t:'clear',x:c.x-1,y:c.y-1,size:3})
    }
    else if(!hit&&t&&!g.occ[i]&&hypot(t[0]-g.agent.x,t[1]-g.agent.y)<5.5&&g.sand[i]>.1&&!g.paved[i]&&g.green[i]<.1){order(g,{t:'dig',x:t[0],y:t[1]});blip(300,420,.08)}
  }
}
canvas.addEventListener('pointerup',lift);canvas.addEventListener('pointercancel',lift)
canvas.addEventListener('contextmenu',e=>{e.preventDefault();ui.tool=ui.picked=ui.group=null})
for(const n of ['touchstart','touchmove'])canvas.addEventListener(n,e=>e.preventDefault(),{passive:false})
document.addEventListener('gesturestart',e=>e.preventDefault())
canvas.addEventListener('wheel',e=>{e.preventDefault();view.zoom*=Math.exp(clamp(e.deltaY,-80,80)*.002)},{passive:false})
$('#bar').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return
  wake();if(b.dataset.g){if(ui.tool&&groupOf(ui.tool)===b.dataset.g&&!ui.group)ui.tool=null;openGroup(b.dataset.g)}else b.dataset.k==='learn'?lessons():choose(b.dataset.k)
  bar();info()
})
$('#tray').addEventListener('click',e=>{const b=e.target.closest('button');if(b){wake();choose(b.dataset.k);bar();info()}})
$('#res').onclick=()=>{ui.more=!ui.more;hud()}
$('#water').onclick=()=>{ui.map=ui.map?null:'water';if(ui.map)toast('Blue ground is wet. Each line is 10%.',3);hud()}
$('#harvest').onclick=()=>{wake();harvest()}
$('#tip').onclick=()=>{wake();tipOut()}
// Cards refresh while open, so act on the press rather than waiting for a click
$('#info').addEventListener('pointerdown',e=>{const b=e.target.closest('[data-do]');if(b){e.preventDefault();wake();act(b.dataset.do)}})
$('#pause').onclick=()=>{wake();setPause(!ui.paused)}
$('#speed').onclick=()=>{ui.speed=ui.speed>1?1:3}
$('#zoom').onclick=()=>{view.zoom=view.zoom>1.3?.7:view.zoom>.9?1.5:1}
$('#menu').onclick=()=>menu()
const MOVES={KeyW:[0,-1],ArrowUp:[0,-1],KeyS:[0,1],ArrowDown:[0,1],KeyA:[-1,0],ArrowLeft:[-1,0],KeyD:[1,0],ArrowRight:[1,0]}
addEventListener('keydown',e=>{
  if($('#card').open||e.ctrlKey||e.metaKey||e.altKey)return
  wake()
  if(MOVES[e.code]){held.add(e.code);e.preventDefault();return}
  if(e.repeat)return
  if(e.code==='Space'||e.code==='KeyP'){e.preventDefault();setPause(!ui.paused)}
  else if(e.code==='KeyE')harvest()
  else if(e.code==='KeyT')tipOut()
  else if(e.code==='KeyF')$('#speed').click()
  else if(e.code==='KeyL'){if(count(g,'study'))lessons()}
  else if(e.code==='KeyZ')$('#zoom').click()
  else if(e.code==='KeyX'){if($('#bar [data-k=erase]')){ui.group=null;choose('erase')}}
  else if(e.code==='Escape'){if(ui.tool||ui.picked||ui.group)ui.tool=ui.picked=ui.group=null;else menu();e.preventDefault()}
  else if(/^Digit[1-9]$/.test(e.code)){
    const n=+e.code[5]-1,b=(ui.group?$('#tray'):$('#bar')).children[n]
    if(b?.dataset.g)openGroup(b.dataset.g);else if(ui.group&&b)choose(b.dataset.k)
  }
  else if(e.code==='KeyG')$('#water').click()
})
addEventListener('keyup',e=>held.delete(e.code))
addEventListener('blur',()=>{ui.sketch=null;held.clear();press=null;stick.on=false;stick.x=stick.y=0;$('#stick').hidden=true})
addEventListener('resize',()=>view.resize())
function steer(real){
  let x=stick.x,y=stick.y
  for(const k of held){x+=MOVES[k][0];y+=MOVES[k][1]}
  const q=max(1,hypot(x,y));x/=q;y/=q
  const wx=x*cos(YAW)+y*sin(YAW),wy=-x*sin(YAW)+y*cos(YAW)
  if(ui.paused){g.agent.ix=g.agent.iy=0;view.pan=[clamp(view.pan[0]+wx*real*18,-40,40),clamp(view.pan[1]+wy*real*18,-40,40)]}
  else {g.agent.ix=wx;g.agent.iy=wy}
}

// ───────────── Cards ─────────────
const card=$('#card')
let resume=false
function open(html,on){
  if(!card.open)resume=ui.paused
  held.clear();ui.paused=true;card.innerHTML=html;if(!card.open)card.showModal()
  for(const b of card.querySelectorAll('button[data-a]'))b.onclick=()=>on(b.dataset.a)
}
const close=()=>{card.close();ui.title=false;setPause(resume)}
card.addEventListener('cancel',e=>{e.preventDefault();wake();close()})
const HOW=`<dl><dt>Move</dt><dd>WASD, or drag anywhere</dd><dt>Harvest</dt><dd>Switch it on (E) to gather sand, scrap and drifts around you. Or tap one spot or wreck</dd>
  <dt>Carry</dt><dd>The hold takes 40. Sand and scrap unload beside a depot, kiln or store. Tip sand out anywhere (T)</dd>
  <dt>Build</dt><dd>Pick a group, then a structure, then tap the ground. Drag for walls. Draw roads freehand. The rover builds what is in reach. Tap a plan to send it there</dd><dt>Pause</dt><dd>Space. Plan as long as you like</dd></dl>`
function title(){
  open(`<h1>N<b>!</b>ore</h1><p>One patch of solid ground is left. The desert means no harm, and it never stops.</p>
    <p>Fire its sand into brick. Take power from its storms. Plant until the roots hold.</p>${HOW}
    <div class="acts"><button class="go" data-a="go">${resumed?'Continue':'Begin'}</button>${resumed?'<button data-a="new">Start over</button>':''}<a href="../">All experiments</a></div>`,
    a=>{wake();if(a==='new')again();else {close();if(!resumed)toast('Drive to a dune and switch on Harvest',5)}})
}
function menu(){
  open(`<h2>N!ore</h2><p>${g.greens} green tiles, ${g.people} people, ${g.stats.storms} storms weathered. Progress saves on this device.</p>${HOW}
    <div class="acts"><button class="go" data-a="go">Resume</button><button data-a="sound">Sound ${muted?'off':'on'}</button><button data-a="new">Start over</button><a href="../">All experiments</a></div>`,
    a=>{if(a==='sound'){muted=!muted;store.set(PREFS,muted?'off':'on');wake();menu()}else if(a==='new')again();else close()})
}
const TOOL={fence:'fence',straw:'straw',carts:'road',sifter:'sifter',moons:'moon',shifts:'fence'}
const usable=k=>TOOL[k]&&unlocked(g).includes(TOOL[k])
function tryOut(k){close();ui.group=null;ui.picked=null;ui.tool=TOOL[k];toast(TECHS[k].task,5)}
function learned(k){
  const t=TECHS[k]
  open(`<h2>${t.name}</h2><p>${t.text}</p><p><strong>First job.</strong> ${t.task}. It earns 3 ideas.</p>
    <div class="acts">${usable(k)?'<button class="go" data-a="try">Try it now</button>':''}<button data-a="more">Learn more</button><button data-a="go">Back to work</button></div>`,
    a=>a==='try'?tryOut(k):a==='more'?lessons():close())
}
function lessons(){
  const row=([k,t])=>{
    const has=g.techs.includes(k),can=g.res.ideas>=t.cost,done=g.tried.includes(k)
    const end=!has?`<button data-a="${k}" ${can?'':'disabled'}>${t.cost} ideas</button>`:done||!usable(k)?'<span>Learned</span>':`<button class="try" data-a="try:${k}">Try it</button>`
    return `<li><div><strong>${t.name}</strong><p>${has&&!done?`First job: ${t.task}.`:t.text}</p></div>${end}</li>`}
  open(`<h2>Learn</h2><p>${floor(g.res.ideas)} ideas. People near a Study find more, faster beside grass, trees, half-moons, fences and cisterns.</p>
    <ul class="learn">${Object.entries(TECHS).map(row).join('')}</ul><div class="acts"><button class="go" data-a="go">Back to work</button></div>`,
    a=>{if(a==='go')close();else if(a.startsWith('try:'))tryOut(a.slice(4));else if(learn(g,a)){chord(392,523,659);learned(a)}})
}
function again(){
  open('<h2>Start over?</h2><p>The desert takes back this world, and its save is erased.</p><div class="acts"><button class="go" data-a="yes">Start over</button><button data-a="no">Keep this world</button></div>',
    a=>{if(a==='yes'){store.del(KEY);g=create(1+floor(Math.random()*1e6));resumed=false;ui.tool=ui.picked=ui.hover=ui.group=ui.map=null;seen.clear();shown=trayShown='';wetness.length=0;resume=false;view.reset();expose();close();toast('Drive to a dune and switch on Harvest',5)}else close()})
}
function won(){
  chord(262,330,392,523,659)
  open(`<h2>The ground holds</h2><p>Three cisterns, ${g.people} people and ${g.greens} green tiles after ${g.stats.storms} storms. The wind still blows. Now there is something here to meet it.</p>
    <div class="acts"><button class="go" data-a="go">Keep growing</button></div>`,()=>close())
}
function news(){
  for(const e of g.events.splice(0)){
    if(e.type==='built'){if(e.msg!=='wall'&&e.msg!=='road')blip(260,390,.16,.05)}
    else if(e.type==='won')won()
    else if(e.type==='goal'){toast(e.msg,5);chord(392,494,587)}
    else if(e.type==='storm'){toast(`${e.msg}. Turbines are surging.`);blip(90,48,1.6,.12,'sawtooth')}
    else if(e.type==='folk'){toast(e.msg);if(e.msg)chord(330,440,554)}
    else if(e.type==='cistern'||e.type==='rain'||e.type==='tried'||e.type==='dune'&&e.msg){toast(e.msg,6);chord(294,370,440,587)}
    else toast(e.msg)
  }
}
const keep=()=>{if(!ui.title)store.set(KEY,save(g))}
addEventListener('visibilitychange',()=>{if(document.hidden){keep();audio?.ctx.suspend()}else if(!muted)audio?.ctx.resume()})
addEventListener('pagehide',keep)

// ───────────── Loop ─────────────
let last=0,acc=0,tock=0,saved=0
function frame(now){
  requestAnimationFrame(frame)
  const real=min(.05,max(0,(now-last)/1000));last=now
  steer(real)
  if(!ui.paused){acc+=real*ui.speed;while(acc>=1/HZ){step(g);acc-=1/HZ}}
  news()
  view.draw(g,real,ui.title?real:ui.paused?0:real*ui.speed,ui)
  markers()
  if(now>tock){tock=now+120;hud();hum()}
  if(now>saved){saved=now+20000;if(!ui.paused)keep()}
}
// For the automated checks and curious people with a console
function expose(){window.niore={get g(){return g},ui,view,step:n=>{for(let i=0;i<n;i++)step(g)}}}
view.pan=[0,0];expose();title();hud()
requestAnimationFrame(t=>{last=t;frame(t)})
