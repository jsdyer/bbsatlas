import {makeBoard} from './board.mjs'
import {byId,readState,stateURL,movement,peak,scaleValues,ranking,channels,csv} from './model.mjs'

const $=id=>document.getElementById(id),fmt=n=>n==null?'—':n.toLocaleString('en-CA')
const sgn=n=>n>0?'+':n<0?'−':''
const date=d=>new Date(d+'T00:00Z').toLocaleDateString('en-CA',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'})
const el=(name,text,cls)=>{const n=document.createElement(name);n.textContent=text;if(cls)n.className=cls;return n}
const svg=(name,attrs,text)=>{
 const n=document.createElementNS('http://www.w3.org/2000/svg',name)
 for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v)
 if(text)n.textContent=text
 return n
}
async function get(key){
 const response=await fetch('./data/'+key+'.json')
 if(!response.ok)throw Error(key)
 return response.json()
}
function start(data,settings){
 const records=byId(data),years=data.dates.map(d=>+d.slice(0,4)),N=years.length-1
 const source=i=>'https://nodelist.fidonet.cc/nodelists/fidonet/'+years[i]
 const groups={network:'Worldwide',zone:'FidoNet zones',area:'Area codes',city:'Selected cities'}
 const keys=['a','b']
 const at=$('at'),chart=$('chart')
 let state,cursor,page=0,marker,abscissa,left,width
 $('span').textContent=years[0]+'–'+years.at(-1)
 const total=records.get('world').values.reduce((a,b)=>a+b,0)
 $('coverage').textContent=data.dates.length+' annual files from '+date(data.dates[0])+' to '+date(data.dates.at(-1))+' contain '+fmt(total)+' ordinary rows in total. Each point uses one file. The same system can appear across years. Most files are from late December. Earlier years have fewer surviving dates.'
 for(const key of keys){
  for(const [kind,title] of Object.entries(groups)){
   const group=document.createElement('optgroup')
   group.label=title
   for(const s of data.series)if(s.group===kind)group.append(new Option(s.label,s.id))
   $(key).append(group)
  }
  $(key).onchange=()=>{state[key]=$(key).value;render()}
 }
 for(const key of ['from','to','networkYear']){
  years.forEach((year,i)=>$(key).add(new Option(key==='networkYear'?date(data.dates[i]):String(year),i)))
 }
 const current=()=>keys.map(k=>records.get(state[k]))
 const jump=()=>{$('console').scrollIntoView({block:'start'});$('a').focus({preventScroll:true})}
 function choose([label,a,b,first,last]){
  state={a,b,from:years.indexOf(first),to:years.indexOf(last),relative:false}
  cursor=state.to;render()
 }
 for(const p of settings.presets){
  const b=el('button',p[0]);b.onclick=()=>choose(p);$('presets').append(b)
 }
 function inspect(i){
  cursor=i;at.value=i
  $('earlier').disabled=i===0;$('later').disabled=i===N
  $('asStart').disabled=i>=state.to;$('asEnd').disabled=i<=state.from
  $('stamp').href=source(i);$('stamp').textContent=date(data.dates[i])+' ↗'
  const readout=[date(data.dates[i])]
  for(const key of keys){
   const s=records.get(state[key])
   $(key+'Val').textContent=key.toUpperCase()+' · '+fmt(s.values[i])
   readout.push(s.label+' '+fmt(s.values[i]))
  }
  at.setAttribute('aria-valuetext',readout.join(', '))
  if(marker)marker.setAttribute('transform','translate('+abscissa(i)+' 0)')
 }
 at.max=N;at.oninput=()=>inspect(+at.value)
 $('earlier').onclick=()=>inspect(cursor-1);$('later').onclick=()=>inspect(cursor+1)
 $('asStart').onclick=()=>{state.from=cursor;render()}
 $('asEnd').onclick=()=>{state.to=cursor;render()}
 for(const key of ['from','to'])$(key).onchange=()=>{cursor=state[key]=+$(key).value;render()}
 $('scale').onchange=()=>{state.relative=$('scale').checked;render()}
 function draw(){
  const {from,to,relative}=state
  const W=chart.clientWidth,H=chart.clientHeight
  if(!W||!H)return
  const series=current().map(row=>scaleValues(row.values,relative))
  const top=Math.max(1,...series.flat().filter(n=>n!=null))
  const block=10**Math.floor(Math.log10(top))
  const max=relative?100:Math.ceil(top/block*2)*block/2
  left=max>=1000?57:40;width=W-left-14
  const upper=15,lower=H-28
  const x=i=>left+width*i/N,y=n=>lower-n/max*(lower-upper)
  abscissa=x
  chart.setAttribute('viewBox','0 0 '+W+' '+H)
  chart.replaceChildren(svg('title',{id:'chartName'},current().map(s=>s.label).join(' compared with ')+', '+years[0]+' to '+years[N]+'. Use the slider to read each date or the table below.'))
  chart.append(svg('rect',{x:x(from),y:upper,width:x(to)-x(from),height:lower-upper,fill:'#30455e'}))
  const ticks=max<6?[0,max]:[0,max/2,max]
  for(const tick of ticks){
   chart.append(svg('line',{x1:left,x2:x(N),y1:y(tick),y2:y(tick),stroke:'#5a7287','stroke-dasharray':'2 4'}))
   chart.append(svg('text',{x:left-6,y:y(tick)+4,'text-anchor':'end'},fmt(tick)+(relative?'%':'')))
  }
  const n=Math.min(N,W<430?3:W<680?4:8)
  for(let j=0;j<=n;j++){
   const i=Math.round(N*j/n)
   chart.append(svg('text',{x:x(i),y:H-6,'text-anchor':j===0?'start':j===n?'end':'middle'},String(years[i])))
  }
  for(const i of [from,to]){
   chart.append(svg('line',{x1:x(i),x2:x(i),y1:upper,y2:lower,stroke:'#b2c3d5','stroke-width':1.2}))
  }
  series.forEach((s,j)=>{
   const color=j?'#ffb66b':'#64f4dc'
   const segments=s.map((v,i)=>v==null?'':(s[i-1]==null?'M':'L')+x(i)+' '+y(v)).join(' ')
   chart.append(svg('path',{d:segments,fill:'none',stroke:color,'stroke-width':j?2.7:3.2,'stroke-dasharray':j?'7 4':'none','stroke-linejoin':'round'}))
   for(const i of [from,to]){
    if(s[i]==null)continue
    const shape=j?svg('rect',{x:x(i)-4.5,y:y(s[i])-4.5,width:9,height:9}):svg('circle',{cx:x(i),cy:y(s[i]),r:5.5})
    shape.setAttribute('fill',color);shape.setAttribute('stroke','#111d30');chart.append(shape)
   }
  })
  marker=svg('line',{x1:0,x2:0,y1:upper-6,y2:lower+5,stroke:'#fffce6','stroke-width':2,'stroke-dasharray':'4 3'})
  chart.append(marker);inspect(cursor)
 }
 chart.onclick=event=>{
  const px=event.clientX-chart.getBoundingClientRect().left
  inspect(Math.min(N,Math.max(0,Math.round((px-left)/width*N))))
 }
 function readout(key,row){
  $(key).value=row.id
  const {start,end,delta,percent}=movement(row.values,state.from,state.to)
  $(key+'Numbers').textContent=fmt(start)+' → '+fmt(end)
  $(key+'Move').textContent=delta==null?'Zone missing from a file':delta===0?'No change':sgn(delta)+fmt(Math.abs(delta))+' listings'+(percent==null?' · from zero':' · '+sgn(percent)+Math.abs(percent).toFixed(1)+'%')
 }
 function render(){
  const {from,to,relative}=state
  const [a,b]=current()
  for(const key of ['from','to']){
   $(key).value=state[key]
   Array.from($(key).options).forEach((o,i)=>o.disabled=key==='from'?i>=to:i<=from)
  }
  $('scale').checked=relative
  $('unit').textContent=relative?'Share of each line’s peak':'Ordinary listings per directory'
  const preset=settings.presets.find(p=>p[1]===a.id&&p[2]===b.id&&p[3]===years[from]&&p[4]===years[to])
  Array.from($('presets').querySelectorAll('button')).forEach((button,i)=>button.setAttribute('aria-pressed',String(settings.presets[i]===preset)))
  $('contextHeading').textContent=preset?preset[0]:'Reading these lines'
  $('context').textContent=preset?preset[5]:(a.id===b.id?'The same series is selected twice. Pick another series to compare.':a.group==='area'||b.group==='area'?'Phone prefixes can split or overlap. A drop in an area code can reflect a numbering change.':'The shaded years show your comparison. A line can rise or fall in the intervening years even if the endpoints match.')
  $('peak').textContent=[...new Set(current())].map(r=>{
   const high=peak(r.values)
   return high.value==null?r.label+' has no observations.':r.label+' peaked at '+fmt(high.value)+' in '+years[high.index]+'.'
  }).join(' ')
  for(const [id,i] of [['firstSource',from],['lastSource',to]]){
   $(id).textContent=date(data.dates[i])+' ↗';$(id).href=source(i)
  }
  readout('a',a);readout('b',b)
  $('share').href=stateURL(state,data.dates)
  $('colA').textContent=a.label;$('colB').textContent=b.label
  $('rows').replaceChildren(...data.dates.map((d,i)=>{
   const row=el('tr',''),cell=el('td',''),link=el('a',date(d)+' ↗')
   link.href=source(i);cell.append(link);row.append(cell,el('td',fmt(a.values[i])),el('td',fmt(b.values[i])))
   return row
  }))
  draw();page=0;directory()
 }
 $('csv').onclick=()=>{
  const url=URL.createObjectURL(new Blob([csv(data,...current())],{type:'text/csv;charset=utf-8'}))
  const link=document.createElement('a')
  link.href=url;link.download='bbs-atlas-'+state.a+'-'+state.b+'.csv';link.click()
  setTimeout(()=>URL.revokeObjectURL(url),3000)
 }
 function directory(){
  const {from,to}=state,kind=$('kind').value
  const ranked=ranking(data.series,kind,$('search').value,from,to,$('order').value)
  const size=settings.pageSize,start=page*size,visible=ranked.slice(start,start+size)
  const max=Math.max(1,...ranked.flatMap(row=>[row.start??0,row.end??0]))
  $('rankNote').textContent=kind==='area'?'Each +1 prefix comes from phone fields, regardless of the place label. Add a line to the chart.':kind==='zone'?'A zone is an administrative grouping. The dash indicates that its header was missing.':'Selected city and province or state labels. City limits and metro areas can differ.'
  $('startLabel').textContent=years[from];$('endLabel').textContent=years[to]
  $('list').replaceChildren()
  for(const r of visible){
   const row=el('div','','listing'),name=el('span',kind==='area'?r.id.slice(4):r.label)
   const code=el('div','','assign')
   row.append(name)
   for(const value of [r.start,r.end]){
    const cell=el('span',fmt(value),'hist')
    const fill=el('i','');fill.style.width=(value??0)*100/max+'%';cell.append(fill);row.append(cell)
   }
   for(const key of keys){
    const button=el('button',key.toUpperCase())
    button.setAttribute('aria-label','Use '+r.label+' as '+key.toUpperCase())
    button.setAttribute('aria-pressed',String(state[key]===r.id))
    button.onclick=()=>{state[key]=r.id;render();jump()}
    code.append(button)
   }
   row.append(code);$('list').append(row)
  }
  $('total').textContent=ranked.length?(start+1)+'–'+(start+visible.length)+' of '+ranked.length:'No matches'
  $('prev').disabled=page===0;$('next').disabled=start+size>=ranked.length
 }
 $('kind').onchange=()=>{
  $('search').value='';$('search').placeholder={area:'Try 604',city:'Try Montréal',zone:'Try 2'}[$('kind').value]
  page=0;directory()
 }
 $('search').oninput=$('order').onchange=()=>{page=0;directory()}
 for(const [name,step] of [['prev',-1],['next',1]])$(name).onclick=()=>{page+=step;directory();$('find').scrollIntoView({block:'start'})}
 const firstNet=years.findIndex((_,i)=>channels(records,i).net>channels(records,i).phone)
 function donut(){
  const i=+$('networkYear').value
  const {total,parts}=channels(records,i)
  $('nodeTotal').textContent=fmt(total)
  $('ring').replaceChildren();$('counts').replaceChildren()
  let offset=0
  const names=['Number only','Both clues','BinkP only','Neither clue']
  const colours=['#065bb7','#bf3713','#087361','#92989b']
  parts.forEach((v,j)=>{
   const percent=v/total*100
   if(v) $('ring').append(svg('circle',{cx:100,cy:100,r:82,fill:'none',stroke:colours[j],'stroke-width':26,pathLength:100,'stroke-dasharray':percent+' '+(100-percent),'stroke-dashoffset':-offset,transform:'rotate(-90,100,100)'}))
   offset+=percent
   const r=el('div','','row'),dot=el('i','')
   dot.style.background=colours[j]
   r.append(dot,el('span',names[j]),el('b',fmt(v)),el('span',percent.toFixed(1)+'%'))
   $('counts').append(r)
  })
 }
 $('networkYear').value=firstNet<0?N:firstNet
 $('networkYear').onchange=donut;donut()
 $('crossover').textContent=firstNet<0?'No crossover observed.':years[firstNet]+' is the first sampled year when the BinkP count exceeded the phone count.'
 $('compareChannels').onclick=()=>{
  const p=settings.presets.find(p=>p[1]==='numeric'&&p[2]==='binkp')
  choose(p||['','numeric','binkp',years[0],years[N]]);jump()
 }
 const setupBoard=makeBoard(data,settings.board,{date,source,compare(a,b,i){
  choose(['',a,b,years[Math.max(0,i-1)],years[Math.max(1,i)]])
  jump()
 }})
 function init(){
  const query=new URLSearchParams(location.hash.slice(1))
  if(!state||!query.has('board')){
   state=readState(location.hash,data,settings)
   cursor=state.to;render()
  }
  setupBoard(location.hash)
  if(query.has('a')&&query.has('b')&&!query.has('board'))jump()
 }
 window.addEventListener('hashchange',init);init()
 new ResizeObserver(draw).observe(chart)
}
Promise.all([get('nodes'),get('settings')]).then(data=>start(...data)).catch(error=>{
 $('error').textContent='The directory could not load. Reload the page to try again.'
 console.error(error)
})
