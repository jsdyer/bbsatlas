import {areaBoards,boardState,boardCSV,peak} from './model.mjs'

const $=id=>document.getElementById(id)
const format=n=>n.toLocaleString('en-CA')
const listings=n=>format(n)+(n===1?' listing':' listings')
const short=board=>board.date.slice(0,4)
const element=(tag,text='')=>{const node=document.createElement(tag);node.textContent=text;return node}
const place=row=>!row?'Unranked':(row.tied?'Tied #':'#')+row.rank

export function makeBoard(data,settings,{date,source,compare}){
 const boards=areaBoards(data,settings.canada)
 const codes=data.series.filter(s=>s.group==='area')
 const year=$('boardYear'),cursor=$('boardCursor'),select=$('followCode')
 const defaults=boardState('',boards,settings)
 const route=(index,code)=>'#'+new URLSearchParams({board:short(boards[index]),code})
 let index,code,expanded=false
 for(const [i,b] of boards.entries())year.add(new Option(date(b.date),i))
 for(const s of codes){
  const k=s.id.slice(4)
  select.add(new Option(k+(settings.canada.includes(k)?' · CA':''),k))
 }
 cursor.max=boards.length-1
 $('yearSpan').textContent=short(boards[0])+'–'+short(boards.at(-1))
 const jump=()=>{
  $('board').focus({preventScroll:true})
  $('board').scrollIntoView({block:'start'})
 }
 const link=element('a','Area code rankings ↓')
 link.id='boardJump'
 link.href=route(defaults.index,defaults.code)
 link.onclick=event=>{
  if(event.button||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return
  event.preventDefault()
  jump()
 }
 $('presets').append(link)
 function pick(i,k=code){
  index=i;code=k;expanded=false;render()
 }
 for(const [label,y,k] of settings.presets){
  const i=boards.findIndex(b=>+short(b)===y)
  if(i<0||!codes.some(s=>s.id==='area'+k))continue
  const button=element('button',label)
  button.dataset.year=y
  button.onclick=()=>pick(i,k)
  $('boardPresets').append(button)
 }
 year.onchange=()=>pick(+year.value)
 cursor.oninput=()=>pick(+cursor.value)
 $('run').onclick=event=>{
  const {left,width}=$('run').getBoundingClientRect()
  const i=Math.floor((event.clientX-left)*boards.length/width)
  pick(Math.max(0,Math.min(boards.length-1,i)))
  cursor.focus({preventScroll:true})
 }
 select.onchange=()=>{code=select.value;render()}
 $('boardBack').onclick=()=>pick(index-1)
 $('boardNext').onclick=()=>pick(index+1)
 $('boardMore').onclick=()=>{expanded=!expanded;drawList()}
 $('boardCSV').onclick=()=>{
  const url=URL.createObjectURL(new Blob([boardCSV(data,boards[index],index)],{type:'text/csv;charset=utf-8'}))
  const download=element('a')
  download.href=url;download.download='bbs-area-codes-'+boards[index].date+'.csv';download.click()
  setTimeout(()=>URL.revokeObjectURL(url),3000)
 }
 function drawList(){
  const {rows}=boards[index]
  const max=rows[0]?.count
  $('boardMore').hidden=rows.length<=settings.rows
  $('boardMore').setAttribute('aria-expanded',String(expanded))
  $('boardMore').textContent=expanded?'Show fewer':'Show all '+rows.length
  $('boardListTitle').textContent=expanded||rows.length<=settings.rows?'All ranked prefixes':'First '+settings.rows+' of '+rows.length
  const list=$('boardList')
  list.replaceChildren(...rows.slice(0,expanded?rows.length:settings.rows).map(r=>{
   const button=element('button')
   button.setAttribute('aria-label','Follow '+r.code+(r.ca?', Canadian code':'')+', '+(r.tied?'tied ':'')+'rank '+r.rank+', '+listings(r.count))
   button.setAttribute('aria-pressed',String(r.code===code))
   const label=element('strong',r.code)
   if(r.ca)label.append(element('small','CA'))
   const rail=element('span'),mark=element('i')
   mark.style.width=(100*r.count/max)+'%'
   rail.append(mark)
   button.append(element('span','#'+r.rank),label,rail,element('b',format(r.count)))
   button.onclick=()=>{
    code=r.code
    for(const sibling of list.children)sibling.setAttribute('aria-pressed',String(button===sibling))
    follow()
    if(matchMedia('(max-width:810px)').matches){
     select.focus({preventScroll:true})
     select.closest('.follow').scrollIntoView({block:'start'})
    }
   }
   return button
  }))
  if(!rows.length)list.append(element('p','No matching prefixes in this file.'))
  list.scrollTop=0
 }
 function follow(){
  const board=boards[index],row=board.byCode.get(code),value=row?.count||0
  const prev=index?boards[index-1].byCode.get(code):null
  const values=boards.map(b=>b.byCode.get(code)?.count||0)
  const highest=peak(values)
  const ranks=boards.map(b=>b.byCode.get(code)?.rank??Infinity)
  const best=Math.min(...ranks),first=ranks.indexOf(best)
  select.value=code
  $('boardShare').href=route(index,code)
  link.href=route(index,code)
  $('rankTitle').textContent=code+' · '+short(board)+' · '+place(row)
  $('rankResult').textContent=listings(value)
  const previous=index?short(boards[index-1])+' · '+place(prev)+' with '+listings(prev?.count??0)+'.':'First sampled year.'
  const share=row?(100*value/board.total).toFixed(1):null
  $('rankCompare').textContent=previous+' '+(row?code+' accounts for '+(share==='0.0'?'less than 0.1':share)+'% of +1 listings.':'No matching rows in the selected file.')
  $('run').replaceChildren(...values.map((n,i)=>{
   const bar=element('i')
   bar.title=short(boards[i])+' · '+listings(n)
   bar.style.height=(highest.value?100*n/highest.value:0)+'%'
   if(n)bar.style.minHeight='2px'
   if(i===index)bar.className='here'
   return bar
  }))
  cursor.setAttribute('aria-valuetext',short(board)+' · '+code+' · '+place(row)+' · '+listings(value))
  $('goPeak').textContent='Peak · '+short(boards[highest.index])
  $('goPeak').onclick=()=>pick(highest.index)
  $('goBest').textContent=best===Infinity?'Unranked':'Best #'+best+' · '+short(boards[first])
  $('goBest').disabled=best===Infinity
  $('goBest').onclick=()=>pick(first)
  const rival=board.rows.find(r=>r.code!==code)
  $('compareArea').hidden=!rival
  if(rival){
   $('compareArea').textContent='Compare '+code+' with '+rival.code+' ↑'
   $('compareArea').onclick=()=>compare('area'+code,'area'+rival.code,index)
  }
  $('boardCaption').textContent='Select a bar or use the slider to change the year. Compare opens both lines in the main chart.'
 }
 function render(){
  const board=boards[index],y=short(board)
  year.value=cursor.value=index
  $('boardBack').disabled=index===0
  $('boardNext').disabled=index===boards.length-1
  $('boardSource').href=source(index)
  $('boardSource').textContent=date(board.date)+' ↗'
  $('boardFile').href=data.source+data.records[index]
  $('boardFile').textContent='Raw directory ↗'
  for(const button of $('boardPresets').children)button.setAttribute('aria-pressed',String(button.dataset.year===y))
  const note=settings.presets.find(p=>p[1]===+y)?.[3]
  const lead=board.leading>1?'Canadian area codes hold the top '+board.leading+' places. They account for '+format(board.leadingCount)+' of '+format(board.total)+' +1 listings.':format(board.canadian)+' of '+format(board.total)+' +1 listings have Canadian prefixes.'
  $('boardLead').textContent=(note?note+' ':'')+lead
  drawList();follow()
 }
 return function(hash){
  const target=boardState(hash,boards,settings)
  const rankLink=new URLSearchParams(hash.replace(/^#/, '')).has('board')
  if(index===undefined||rankLink)pick(target.index,target.code)
  if(rankLink)jump()
 }
}
