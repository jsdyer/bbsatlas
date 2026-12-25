// Years are represented by exact dated files in the data. A missing zone is null.
export function byId(data) {
 return new Map(data.series.map(s=>[s.id,s]))
}
export function readState(hash,data,settings) {
 const [first,second,start,end]=settings.presets[0].slice(1)
 const params=new URLSearchParams(hash.replace(/^#/,''))
 const ids=byId(data),years=data.dates.map(d=>Number(d.slice(0,4)))
 const key=(name,fallback)=>ids.has(params.get(name))?params.get(name):fallback
 const f=years.indexOf(Number(params.get('from'))),t=years.indexOf(Number(params.get('to')))
 return {a:key('a',first),b:key('b',second),
  from:f>=0&&f<t?f:years.indexOf(start),to:f>=0&&f<t?t:years.indexOf(end),
  relative:params.get('scale')==='peak'}
}
export function stateURL(state,dates) {
 const query=new URLSearchParams({a:state.a,b:state.b,from:dates[state.from].slice(0,4),to:dates[state.to].slice(0,4)})
 if(state.relative)query.set('scale','peak')
 return '#'+query
}
export function movement(values,from,to){
 const start=values[from],end=values[to]
 const delta=start==null||end==null?null:end-start
 return {start,end,delta,percent:delta==null||!start?null:100*delta/start}
}
export function peak(values) {
 const available=values.filter(v=>v!=null)
 const value=available.length?Math.max(...available):null
 return {value,index:value==null?-1:values.indexOf(value)}
}
export function scaleValues(values,relative){
 const top=peak(values).value
 if(!relative)return values
 return values.map(n=>n==null||!top?null:100*n/top)
}
export function ranking(rows,kind,query,from,to,order){
 const fold=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'')
 const list=rows.filter(s=>s.group===kind&&fold(s.label).includes(fold(query)))
  .map(s=>({...s,...movement(s.values,from,to)}))
 const factor=order==='fall'?-1:1
 const score=row=>factor*(order==='fall'||order==='rise'?row.delta:row[order])
 return list.sort((a,b)=>{
  const key=order==='fall'||order==='rise'?'delta':order
  return Number(a[key]==null)-Number(b[key]==null)||score(b)-score(a)||a.label.localeCompare(b.label,'en-CA')
 })
}
export function channels(series,i){
 const count=k=>series.get(k).values[i]
 const total=count('world'),phone=count('numeric'),net=count('binkp'),both=count('both')
 return {total,phone,net,parts:[phone-both,both,net-both,total-phone-net+both]}
}
export function csv(data,a,b) {
 const quote=t=>'"'+String(t).replaceAll('"','""')+'"'
 return [['directory_date',a.label,b.label,'source'],...data.dates.map((d,i)=>
  [d,a.values[i]??'',b.values[i]??'',data.source+data.records[i]])]
  .map(row=>row.map(quote).join(',')).join('\r\n')+'\r\n'
}

// One annual ranking for every snapshot. Count a code only when at least
// one ordinary row matches it. A tie occupies as many places as it has rows.
export function areaBoards(data,canada){
 const selected=new Set(canada)
 const areas=data.series.filter(s=>s.group==='area').map(s=>({code:s.id.slice(4),values:s.values}))
 return data.dates.map((date,i)=>{
  const rows=areas.filter(s=>s.values[i]>0)
   .map(s=>({code:s.code,count:s.values[i],ca:selected.has(s.code)}))
   .sort((a,b)=>b.count-a.count||a.code.localeCompare(b.code))
  const byCode=new Map()
  let rank=0
  for(const [n,r] of rows.entries()){
   if(r.count!==rows[n-1]?.count)rank=n+1
   r.rank=rank
   r.tied=r.count===rows[n-1]?.count||r.count===rows[n+1]?.count
   byCode.set(r.code,r)
  }
  // A tie with any unmarked prefix ends the run for the whole tied group.
  const threshold=rows.find(r=>!r.ca)?.count||0
  const leading=rows.filter(r=>r.count>threshold)
  const sum=group=>group.reduce((n,r)=>n+r.count,0)
  return {date,rows,byCode,total:sum(rows),canadian:sum(rows.filter(r=>r.ca)),
   leading:leading.length,leadingCount:sum(leading)}
 })
}

export function boardState(hash,boards,settings){
 const params=new URLSearchParams(hash.replace(/^#/,''))
 const [,year,defaultCode]=settings.presets[0]
 const chosen=boards.findIndex(r=>r.date.slice(0,4)===params.get('board'))
 const index=chosen<0?Math.max(0,boards.findIndex(r=>+r.date.slice(0,4)===year)):chosen
 const known=code=>boards.some(b=>b.byCode.has(code))
 const code=known(params.get('code'))?params.get('code'):known(defaultCode)?defaultCode:boards.find(b=>b.rows.length)?.rows[0].code
 return {index,code}
}

export function boardCSV(data,board,index){
 const snapshot=data.source+data.records[index]
 return ['directory_date,rank,area_code,ordinary_listings,canadian_code,all_prefix_listings,source',
  ...board.rows.map(r=>[board.date,r.rank,r.code,r.count,r.ca?'yes':'',board.total,snapshot].join(','))].join('\r\n')+'\r\n'
}
