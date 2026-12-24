import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {byId,readState,stateURL,movement,peak,scaleValues,ranking,channels,csv} from '../web/model.mjs'
const load=name=>JSON.parse(readFileSync(new URL('../web/data/'+name+'.json',import.meta.url)))
const data=load('nodes'),settings=load('settings'),series=byId(data),years=data.dates.map(s=>Number(s.slice(0,4)))

test('presets, date ordering, and sharing work with a new series beyond the initial edition',()=>{
 for(const [,a,b,from,to] of settings.presets){
  assert.ok(series.has(a)&&series.has(b))
  assert.ok(years.includes(from)&&years.includes(to)&&from<to)
 }
 const state=readState('#a=area604&b=area902&from=1995&to=1999',data,settings)
 assert.equal(stateURL(state,data.dates),'#a=area604&b=area902&from=1995&to=1999')
 assert.deepEqual(readState('#a=private&b=missing&from=1999&to=1995',data,settings),state)
 const sample={...data,series:[...data.series,{id:'new',group:'city',label:'Fictional town',values:years.map(()=>17)}]}
 assert.equal(readState('#a=new',sample,settings).a,'new')
 assert.equal(ranking(sample.series,'city','Fictional',0,1,'end')[0].delta,0)
})
test('an absent zone differs from a zero and undefined changes are never infinite',()=>{
 assert.deepEqual(movement([null,1],0,1),{start:null,end:1,delta:null,percent:null})
 assert.equal(movement([0,5],0,1).percent,null)
 assert.deepEqual(peak([null,3,3]),{index:1,value:3})
 assert.deepEqual(scaleValues([null,1,2],true),[null,50,100])
 assert.deepEqual(scaleValues([0,0],true),[null,null])
 assert.equal(series.get('zone1').values[0],null)
})
test('Canadian prefixes and city searches reproduce the archived comparison',()=>{
 const after=years.indexOf(1999)
 const ranks=year=>ranking(data.series,'area','',years.indexOf(year),after,'start')
 for(let year=1992;year<=1996;year++)assert.equal(ranks(year)[0].id,'area604')
 assert.equal(ranks(1997)[0].id,'area613')
 assert.equal(ranks(1995)[0].start,524)
 assert.equal(ranks(1995)[0].end,49)
 assert.equal(ranks(1995)[1].start,401)
 assert.equal(ranks(1995).find(q=>q.id==='area902').start,31)
 assert.equal(ranks(1995).find(q=>q.id==='area902').end,6)
 assert.equal(ranking(data.series,'city','montreal',0,after,'start')[0].label,'Montréal, QC')
})
test('channel counts are mutually exclusive after accounting for overlap',()=>{
 for(let i=0;i<years.length;i++){
  const c=channels(series,i)
  assert.ok(c.parts.every(n=>n>=0))
  assert.equal(c.parts.reduce((a,b)=>a+b),c.total)
 }
 const cross=years.findIndex((_,i)=>channels(series,i).net>channels(series,i).phone)
 assert.equal(years[cross],2016)
 assert.equal(channels(series,cross).phone,710)
 assert.equal(channels(series,cross).net,813)
})
test('CSV quotes city names, leaves gaps blank and includes the source',()=>{
 const text=csv(data,series.get('cityvancouverbc'),series.get('zone1')).trim().split('\r\n')
 assert.equal(text.length,years.length+1)
 assert.ok(text[0].includes('"Vancouver, BC"'))
 assert.ok(text[1].includes(',"","https://nodelist.fidonet.cc/'))
})
