import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {areaBoards,boardState,boardCSV,byId} from '../web/model.mjs'

const load=name=>JSON.parse(readFileSync(new URL('../web/data/'+name+'.json',import.meta.url)))
const data=load('nodes'),settings=load('settings').board
const boards=areaBoards(data,settings.canada)
const find=year=>boards.find(b=>b.date.startsWith(String(year)))

test('the ranking covers every prefix and accounts for all +1 entries each year',()=>{
 const series=byId(data)
 const codes=new Set(boards.flatMap(b=>b.rows.map(r=>r.code)))
 assert.equal(codes.size,data.series.filter(s=>s.group==='area').length)
 assert.equal(new Set(settings.canada).size,settings.canada.length)
 assert.ok(settings.canada.every(code=>codes.has(code)))
 for(const [i,b] of boards.entries()){
  assert.equal(b.total,series.get('codes').values[i])
  assert.equal(b.rows.length,b.byCode.size)
  for(const r of b.rows){
   assert.ok(r.count>0)
   assert.equal(r.count,series.get('area'+r.code).values[i])
   assert.equal(r.rank,1+b.rows.filter(other=>other.count>r.count).length)
  }
 }
})

test('Boxing Day 1997 had six Canadian leaders before the mixed tie in seventh',()=>{
 const b=find(1997)
 assert.equal(b.date,'1997-12-26')
 assert.deepEqual(b.rows.slice(0,9).map(r=>r.rank),[1,2,3,4,5,6,7,7,9])
 assert.deepEqual(b.rows.slice(0,8).map(r=>r.code),['613','604','905','250','416','403','519','717'])
 assert.deepEqual(b.rows.slice(0,8).map(r=>r.count),[141,132,130,102,93,90,85,85])
 assert.equal(b.byCode.get('519').tied,true)
 assert.equal(b.byCode.get('717').ca,false)
 assert.deepEqual([b.leading,b.leadingCount,b.canadian,b.total],[6,688,1051,6166])
 assert.equal(find(1996).byCode.get('613').count,222)
 assert.equal(find(1995).byCode.get('250'),undefined)
 assert.deepEqual(find(1999).rows.slice(0,3).map(r=>r.count),[50,49,48])
 assert.deepEqual(find(2006).rows.slice(0,2).map(r=>[r.code,r.count]),[['306',10],['604',9]])
})

test('no matches are unranked and a mixed tie for first ends the Canadian lead',()=>{
 const sample={dates:['1999','2000'],series:['613','207'].map(code=>({id:'area'+code,group:'area',values:[3,0]}))}
 const [tie,empty]=areaBoards(sample,['613'])
 assert.equal(tie.leading,0)
 assert.equal(tie.leadingCount,0)
 assert.equal(tie.canadian,3)
 assert.deepEqual(empty.rows,[])
 assert.equal(empty.total,0)
})

test('shared links restore valid codes even in years before the split and ignore unknowns',()=>{
 const read=hash=>boardState(hash,boards,settings)
 for(const [,year,code] of settings.presets){
  assert.ok(find(year)?.byCode.has(code))
  assert.deepEqual(read('#board='+year+'&code='+code),{index:boards.indexOf(find(year)),code})
 }
 assert.deepEqual(read('#board=1995&code=250'),{index:boards.indexOf(find(1995)),code:'250'})
 assert.deepEqual(read('#board=9999&code=unknown'),read(''))
})

test('annual CSV contains every ranked prefix and the exact source file',()=>{
 const b=find(1997)
 const lines=boardCSV(data,b,boards.indexOf(b)).trim().split('\r\n')
 assert.equal(lines.length,197)
 assert.equal(lines[1],'1997-12-26,1,613,141,yes,6166,https://nodelist.fidonet.cc/download/nodelist/fidonet/1997/nodelist.360')
 assert.ok(lines[8].startsWith('1997-12-26,7,717,85,,6166,'))
 assert.equal(lines.slice(1).reduce((n,r)=>n+Number(r.split(',')[3]),0),6166)
})
