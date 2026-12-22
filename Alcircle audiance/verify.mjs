import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {trafficReport,editorial,shift,datePlus,topic} from './docs/model.js'
import {mapping,convert,sheets,combine} from './docs/import.js'
import {signIn,pullTraffic,matchArticles,connected,signOut} from './docs/ga4.js'
const require=createRequire(import.meta.url)
globalThis.ExcelJS=require('./docs/assets/exceljs.min.js');globalThis.Papa=require('./docs/assets/papaparse.min.js')
// Keep simulated reports stable when run on a different calendar date.
import {mock} from 'node:test'
mock.timers.enable({apis:['Date'],now:Date.UTC(2026,11,22,12)})
let now='2026-12'
let months=Array.from({length:26},(_,i)=>shift(now,i-26))
let input=months.flatMap((m,i)=>[
 {m,group:'All',country:'A',region:'West',u:200-i*2,v:800-4*i,e:32},
 {m,group:'All',country:'B',region:'East',u:20,v:50,e:2},
 {m,group:'All',country:'C',region:'East',u:80,v:500,e:null},
 {m,group:'All',country:'',region:'',u:280-i*2,v:1350-4*i,e:null}])
const opts={filter:true,threshold:5,format:'All'}
const t=trafficReport(input,opts,now)
assert.equal(t.last,'2026-11');assert.equal(t.target,'2027-01')
assert.equal(t.u.tests,12);assert.equal(t.current.loss,20)
assert.equal(t.current.u,212);assert.equal(t.current.v,1200)
assert.equal(t.countries.down[0].name,'A');assert.equal(t.regions.down[0].name,'West')
assert.equal(t.countries.skipped.length,1)
assert.equal(trafficReport(input,{...opts,filter:false},now).current.u,230)
assert.equal(trafficReport(input.slice(0,20),opts,now).u,null)
assert.equal(trafficReport(input.slice(0,24),opts,now).u.n,6)
assert.equal(trafficReport(input.slice(0,24),opts,now).u.error,null)
assert.equal(trafficReport(input.filter(x=>x.m!=='2026-09'),opts,now).u,null)
assert.equal(trafficReport([...input,{...input[0],m:now}],opts,now).partial,1)
assert.equal(topic('Export tariffs cut'),'Policy & trade')
let stories=[20,30,20,25,23,22,31,22,50,50,51,42,70].map((v,i)=>({format:'News',v,vertical:i<8?'A':'B',type:'T',e:40}))
assert.equal(editorial(stories,opts).verticals[0].action,'Expand')
assert.equal(editorial(stories.slice(0,-1),opts).verticals[0].action,'Test')
let book=new ExcelJS.Workbook();let ws=book.addWorksheet('Articles')
ws.addRow(['Date','Vertical','Headline','URL','News type','Format','Views','Avg engagement seconds'])
ws.addRow([new Date(Date.UTC(2026,9,1)),'Alloy','Alloy prices','https://www.alcircle.com/news/prices/?utm_campaign=test','','Press Release',1200,40])
let sheet=(await sheets({name:'test.xlsx',arrayBuffer:()=>book.xlsx.writeBuffer()}))[0]
const rows=convert(sheet,'articles',mapping(sheet.headers,'articles')).out
assert.equal(rows[0].date,'2026-10-01');assert.equal(rows[0].type,'Prices & markets');assert.equal(rows[0].path,'/news/prices')
assert.equal(combine(rows,rows).length,1)
const fakeFile={name:'test.csv',text:async()=>'month,year,content_group,region,country,total_users\n2026-11-01,2026,News,Europe,Sweden,"1,232"\n'}
let csv=(await sheets(fakeFile))[0]
assert.equal(convert(csv,'traffic',mapping(csv.headers,'traffic'),'News',now).out[0].u,1232)
let calls=[]
const prop='123456',notes=new Set()
globalThis.google={accounts:{oauth2:{initTokenClient:o=>({requestAccessToken:()=>{assert.equal(o.scope,'https://www.googleapis.com/auth/analytics.readonly');o.callback({access_token:'test-only',expires_in:60})}})}}}
globalThis.fetch=async(url,args)=>{
 assert.equal(url,'https://analyticsdata.googleapis.com/v1beta/properties/123456:runReport')
 let body=JSON.parse(args.body),keys=body.dimensions.map(x=>x.name).join(',')
 assert.deepEqual(body.metrics.map(x=>x.name),['activeUsers','screenPageViews','userEngagementDuration'])
 calls.push(body)
 let data=keys==='yearMonth'?[[['202611'],[50,222,1000]]]:keys==='yearMonth,country,continent'?[[['202611','India','Asia'],[48,213,960]]]:[
 [['20261001','/news/prices/'],[2,30,24]],[['20261007','/news/prices'],[5,55,60]],[['20261008','/news/prices'],[4,70,50]]]
 return {ok:true,json:async()=>({rowCount:data.length,rows:data.map(([dim,met])=>({dimensionValues:dim.map(value=>({value})),metricValues:met.map(value=>({value:String(value)}))}))})}
}
await signIn('test.apps.googleusercontent.com',prop)
assert(connected(prop));let traffic=await pullTraffic(prop,()=>{},notes,now)
assert.deepEqual(calls[0].dateRanges,[{startDate:'2023-12-01',endDate:'2026-11-30'}])
assert.equal(traffic[1].e,20);assert.equal(traffic[1].m,'2026-11')
let a=await matchArticles(prop,[{...rows[0],v:null}],()=>{},notes)
assert.equal(a[0].v,85);assert.equal(a[0].e,12);assert.equal(a[0].ga,true)
assert.deepEqual(calls[2].dimensionFilter.filter.inListFilter.values,['/news/prices','/news/prices/'])
signOut();assert(!connected(prop));console.log('OK · traffic totals, geography, editorial scoring, missing months, Excel and CSV, simulated GA4 and seven-day article matching')

import {countryNames,packPlaces,unpackPlaces,pageIndex,marketReport,localEditorial,rankChanges,visibleChanges} from './docs/markets.js'
import {pullPageMarkets} from './docs/ga4.js'
import {sample} from './docs/sample.js'
import {template} from './docs/import.js'
let demo=sample()
const demoOpts={...opts,group:'All'}
const demoReport=marketReport(demo,demoOpts,pageIndex(demo))
assert.ok(demoReport.countries.some(x=>x.delta>0)&&demoReport.countries.some(x=>x.delta<0))
const testSheet=await sheets({name:'views.csv',text:async()=>[
 'Month,Country,URL,Headline,Views,Avg engagement seconds,Vertical,Format,News type',
 '2026-10,India,https://www.alcircle.com/news/prices/?a=1,,20,15,Alloy,News,Prices',
 '2026-11,India,/news/prices,,10,17,Alloy,News,Prices',
 '2026-10,UK,/news/prices,,0,35,Alloy,News,Prices',
 '2026-11,UK,/news/prices/,,50,40,Alloy,News,Prices',
 '2026-10,Japan,/news/prices,,6,34,Alloy,News,Prices',
 '2026-11,Japan,/news/prices,,0,,Alloy,News,Prices',
 '2026-11,Germany,/news/prices,,21,7,Alloy,News,Prices',
 '2026-10,Italy,/news/prices,,11,12,Alloy,News,Prices',
 '2026-11,Italy,/news/prices,,4,1,Alloy,News,Prices',
 '2026-10,India,,Other story,100,15,Test,PR,Results',
 '2026-11,India,,Other story,115,15,Test,PR,Results',
 '2026-12,India,/news/prices,,500,15,Alloy,News,Prices',
 '2026-11,All countries,/news/prices,,500,15,Alloy,News,Prices'
].join('\n')})
const sh=testSheet[0],cols=mapping(sh.headers,'places')
assert.equal(sh.kind,'places')
const parsed=convert(sh,'places',cols,'News',now)
assert.equal(parsed.skipped,2);assert.equal(parsed.out.length,11)
assert.equal(combine(parsed.out,parsed.out).length,11)
assert.throws(()=>convert({...sh,rows:[...sh.rows,sh.rows[1]]},'places',cols,'News',now),/Duplicate page/)
const ds={places:unpackPlaces(JSON.parse(JSON.stringify(packPlaces(parsed.out)))),traffic:input,articles:[]}
const idx=pageIndex(ds)
assert.equal(idx.size,2);assert.equal(idx.get('/news/prices').title,'Prices')
assert.equal(countryNames(ds).includes('All countries'),false)
const page=marketReport(ds,{...demoOpts,story:'/news/prices'},idx,'page',now)
assert.equal(page.before,'2026-10');assert.equal(page.after,'2026-11')
assert.equal(page.filtered,1)
assert.equal(page.totals.cur,81);assert.equal(page.totals.prev,37)
assert.equal(rankChanges(page.countries,'down')[0].name,'India')
assert.equal(rankChanges(page.countries,'up')[0].name,'UK')
assert.equal(page.countries.find(x=>x.name==='Italy').delta,null)
assert.equal(page.countries.find(x=>x.name==='Germany').delta,null)
assert.equal(page.countries.find(x=>x.name==='Japan').change,-100)
assert.equal(page.countries.find(x=>x.name==='UK').change,null)
const local=marketReport(ds,{...demoOpts,country:'India'},idx,'page',now)
assert.equal(local.stories.length,2);assert.equal(local.totals.delta,5)
assert.equal(localEditorial(ds,{...demoOpts,country:'India'},local,idx).length,2)
assert.equal(marketReport(ds,{...demoOpts,format:'Press Release'},idx,'page',now).totals.delta,15)
assert.equal(marketReport(ds,{...demoOpts,chosenVertical:'Alloy'},idx,'page',now).totals.delta,44)
assert.equal(marketReport(ds,{...demoOpts,chosenType:'Results'},idx,'page',now).totals.delta,15)
assert.equal(visibleChanges(local.stories,{find:'https://www.alcircle.com/news/prices/?test=1'},true).length,1)
assert.equal(visibleChanges(local.stories,{find:'Other story'},true).length,1)
assert.equal(marketReport(ds,{...demoOpts,country:'A'},idx,'site',now).totals.delta,-4)
assert.equal(trafficReport(input,{...demoOpts,country:'A'},now).current.u,150)
assert.equal(trafficReport(input,{...demoOpts,country:'B'},now).current.u,null)
assert.equal(trafficReport(input,{...demoOpts,country:'X'},now).u,null)
assert.equal(marketReport({...ds,places:[]},demoOpts,idx,'page',now).after,undefined)
assert.equal(marketReport({...ds,places:[ds.places[0]]},demoOpts,idx,'page',now).countries[0].delta,null)
const customPage={...rows[0],path:'/industry/features',v:89}
const req=[]
globalThis.fetch=async(url,args)=>{
 const body=JSON.parse(args.body)
 req.push(body)
 assert.deepEqual(body.dimensions.map(x=>x.name),['yearMonth','country','pagePath'])
 assert.deepEqual(body.dateRanges,[{startDate:'2026-10-01',endDate:'2026-11-30'}])
 const d=body.dimensionFilter.orGroup?[
 [['202610','India','/news/prices'],[12,16,300]],
 [['202611','India','/news/prices'],[14,21,245]],
 [['202611','India','/news/prices/'],[1,1,55]],
 [['202611','(not set)','/news/prices'],[34,41,300]]]:[[['202611','USA','/industry/features'],[4,8,80]]]
 return {ok:true,json:async()=>({rowCount:d.length,metadata:{subjectToThresholding:true},rows:d.map(([dim,met])=>({dimensionValues:dim.map(value=>({value})),metricValues:met.map(value=>({value:String(value)}))}))})}
}
await signIn('test.apps.googleusercontent.com',prop)
const pRows=await pullPageMarkets(prop,[customPage],()=>{},notes,now,'2026-10','2026-11')
signOut()
assert.equal(pRows.length,3);assert.equal(pRows[1].v,22);assert.equal(pRows[1].e,20)
assert.equal(pRows[2].path,'/industry/features')
assert.equal(req.length,2);assert.equal(req[0].dimensionFilter.orGroup.expressions[0].filter.stringFilter.value,'/news/')
assert.ok(notes.has('Google may withhold low-volume rows.'))
const second={traffic:[],articles:[customPage],places:unpackPlaces(packPlaces(pRows))}
assert.equal(pageIndex(second).get(customPage.path).title,customPage.title)
assert.equal(marketReport(second,demoOpts,pageIndex(second),'page',now).countries.find(x=>x.name==='India').delta,6)
let filedata
globalThis.document={createElement:()=>({click(){},remove(){}}),body:{append(){}}}
URL.createObjectURL=blob=>{filedata=blob;return 'blob:template'}
await template()
const templateBook=new ExcelJS.Workbook()
await templateBook.xlsx.load(await filedata.arrayBuffer())
let worksheet=templateBook.getWorksheet('Article countries')
assert.ok(worksheet)
worksheet.addRow([new Date(Date.UTC(2026,10,1)),'Germany','/news/sample','Sample',256,60,'Alloys','News','Technology'])
const tabs=await sheets({name:'countries.xlsx',arrayBuffer:()=>templateBook.xlsx.writeBuffer()})
const loaded=tabs.find(x=>x.kind==='places')
assert.ok(loaded)
const result=convert(loaded,'places',mapping(loaded.headers,'places'),'News',now).out[0]
assert.equal(result.m,'2026-11');assert.equal(result.country,'Germany');assert.equal(result.v,256)
console.log('OK · article views by country, two-month GA4 query, market filters, XLSX template, missing values, measured zeros and URL search')

import {comparisonUI} from './docs/comparison.js'
const presentation={btn:()=>'',select:()=>'',segmented:()=>'',link:(a,label)=>label,place:name=>name,tbl:(columns,rows)=>rows.join(''),icon:()=>''}
const demoIndex=pageIndex(demo)
for(const scope of ['site','page']){
 for(const view of ['countries','stories','article','country','empty']){
   const o={...demoOpts,story:view==='article'?demoReport.stories.find(x=>x.prev&&x.cur).id:'',country:view==='country'?'India':view==='empty'?'Not a country':'',breakdown:view,offset:0,movement:'all'}
   const report=marketReport(demo,o,demoIndex,scope)
   const rows=scope==='page'&&(view==='stories'||view==='country')?report.stories:report.countries
   const ui=comparisonUI(presentation,()=>({opts:o,report,rows,pages:demoIndex,data:demo}))
   const html=ui.panel()
   assert.ok(html.includes(scope==='site'?'Traffic by country':'Content by country'))
   if(view==='empty')assert.ok(html.includes('No reported views'))
   else if(scope==='page'&&view==='countries')assert.ok(html.includes('View articles'))
   else if(rows===report.stories)assert.ok(html.includes('By country'))
   else assert.ok(html.includes('Export CSV'))
 }
}
console.log('OK · rendered all country comparison panels, article detail, country detail and empty filters')

import {pageRanges,refreshMonths} from './docs/ga4.js'
import {countryLabel} from './docs/markets.js'
const pairOpts={...demoOpts,countries:['India','UK']}
const multiResult=marketReport(ds,pairOpts,idx,'page',now)
assert.deepEqual(multiResult.countries.map(c=>c.name),['India','UK'])
assert.equal(multiResult.totals.prev,120)
assert.equal(multiResult.totals.cur,175)
assert.equal(multiResult.stories.length,2)
assert.equal(multiResult.stories.find(r=>r.path).cur,60)
const localScores=localEditorial(ds,pairOpts,multiResult,idx)
assert.equal(localScores.length,2)
assert.equal(localScores.find(a=>a.path).v,60)
assert.equal(localScores.find(a=>a.path).e,null)
assert.equal(countryLabel(pairOpts),'India, UK')
const both=trafficReport(input,{...demoOpts,countries:['A','C']},now)
assert.equal(both.current.u,230)
assert.equal(both.current.v,1200)
assert.equal(both.countries.tracked.length,2)
assert.ok(both.estimated)
assert.equal(trafficReport(input,{...demoOpts,countries:['A','Missing']},now).u,null)
const across={...ds,places:[...ds.places,{...ds.places[0],m:'2023-02',v:47}]}
const compareOpts={...pairOpts,pageFrom:'2023-02',pageTo:'2026-11'}
const wide=marketReport(across,compareOpts,idx,'page',now)
assert.deepEqual(wide.span,['2023-02','2026-11'])
assert.equal(wide.totals.delta,128)
assert.deepEqual(wide.absent,['UK'])
const longOpts={...pairOpts,timeline:true,pageHistoryFrom:'2023-02',pageHistoryTo:'2026-11'}
const long=marketReport(across,longOpts,idx,'page',now)
assert.equal(long.span.length,46)
assert.equal(long.totals.values['2025-10'],undefined)
assert.equal(long.totals.values['2026-10'],120)
assert.equal(long.totals.values['2026-11'],175)
const panel=comparisonUI(presentation,()=>({opts:longOpts,report:long,rows:long.countries,pages:idx,data:across})).panel()
assert.match(panel,/46 months/)
assert.match(panel,/Missing data for UK/)
assert.deepEqual(pageRanges('2022-03','2026-09',true,now),[['2022-03','2022-03'],['2026-09','2026-09']])
assert.deepEqual(pageRanges('2025-11','2026-04',false,now),[['2025-11','2026-01'],['2026-02','2026-04']])
assert.throws(()=>pageRanges('2025-11','2025-04',false,now))
assert.throws(()=>pageRanges('2025-11',now,false,now))
assert.equal(refreshMonths([{m:'2023-02',v:74},{m:'2026-11',v:2}],[{m:'2026-11',v:10}]).reduce((t,r)=>t+r.v,0),84)
const actualRanges=[]
globalThis.fetch=async(url,args)=>{
 const body=JSON.parse(args.body)
 const {startDate,endDate}=body.dateRanges[0]
 actualRanges.push([startDate,endDate])
 return {ok:true,json:async()=>({rowCount:1,rows:[{dimensionValues:[startDate.slice(0,7).replace('-',''),'Germany','/news/one'].map(value=>({value})),metricValues:['2','12','40'].map(value=>({value}))}]})}
}
await signIn('test.apps.googleusercontent.com',prop)
const distant=await pullPageMarkets(prop,[],()=>{},notes,now,'2020-02','2026-03',true)
assert.deepEqual(actualRanges,[['2020-02-01','2020-02-29'],['2026-03-01','2026-03-31']])
assert.deepEqual(distant.map(x=>x.m),['2020-02','2026-03'])
actualRanges.length=0
await pullPageMarkets(prop,[],()=>{},notes,now,'2024-12','2025-06')
assert.deepEqual(actualRanges,[['2024-12-01','2025-02-28'],['2025-03-01','2025-05-31'],['2025-06-01','2025-06-30']])
signOut()
console.log('OK · multiple countries, unique article counts, non-adjacent periods, full monthly history, gaps, leap years, GA4 batches and refresh')

import {verticalReport,rangePreset,rangeControls,rangeDefaults} from './docs/verticals.js'
const vrOpts={...demoOpts,...rangeDefaults(),countries:[]}
const vrSet={articles:['2024-12-23','2024-12-31','2025-01-01','2025-01-02','2025-01-03'].map((date,i)=>({date,title:'Story '+i,path:'/a/'+i,format:i===1?'Press Release':'News',vertical:'Primary',type:'Prices',v:100*(i+1),e:i===4?1:17})),places:[]}
for(const [m,country,v,e] of [['2024-12','India',5,9],['2024-12','China',11,2],['2025-01','India',15,9],['2025-01','China',10,9],['2025-03','Germany',300,59]])vrSet.places.push({m,country,v,e,path:'/a/1'})
const vrIndex=pageIndex(vrSet)
const filteredV=over=>verticalReport(vrSet,{...vrOpts,...over},vrIndex,now)
const vAll=filteredV({})
assert.equal(vAll.scores.stories.length,4)
assert.equal(vAll.scores.omitted.length,1)
assert.equal(vAll.scores.verticals[0].total,1000)
assert.deepEqual(rangePreset(vAll,7),{from:'2024-12-28',to:'2025-01-03'})
const vSpan=filteredV({publishedFrom:'2024-12-31',publishedTo:'2025-01-01'})
assert.equal(vSpan.scores.stories.length,2)
assert.equal(vSpan.scores.verticals[0].total,500)
assert.equal(vSpan.scores.verticals[0].med,250)
assert.equal(filteredV({publishedFrom:'2024-12-31',publishedTo:'2024-12-31'}).scores.stories.length,1)
assert.equal(filteredV({publishedFrom:'2024-12-24',publishedTo:'2024-12-30'}).scores.stories.length,0)
assert.equal(filteredV({publishedFrom:'2024-12-31',publishedTo:'2025-01-01',format:'News'}).scores.verticals[0].total,300)
const vMarkets=filteredV({countries:['India','China'],viewFrom:'2024-12',viewTo:'2025-01'})
assert.equal(vMarkets.monthly,true)
assert.equal(vMarkets.scores.verticals[0].n,1)
assert.equal(vMarkets.scores.verticals[0].total,30)
assert.equal(vMarkets.excluded,1)
assert.equal(filteredV({basis:'view',viewFrom:'2024-12',viewTo:'2025-03',filter:false}).scores.verticals[0].total,341)
assert.deepEqual(filteredV({basis:'view',viewFrom:'2024-12',viewTo:'2025-03'}).missing,['2025-02'])
const controlUI={icon:()=>'',select:()=>''}
assert.match(rangeControls(vAll,controlUI),/type="date"/)
assert.match(rangeControls(vMarkets,controlUI),/type="month"/)
console.log('OK · vertical priority date ranges, day boundaries, annual rollover, country totals, filters and missing months')

mock.timers.reset()
