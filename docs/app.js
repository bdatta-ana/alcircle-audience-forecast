import {rangeDefaults,rangePreset,verticalReport,rangeControls} from './verticals.js'
import {readReport,saveReport} from './reports.js'
import {countryPicker,countryChips,chooseCountries} from './selection.js'
import {countryLabel,countryNames,packPlaces,unpackPlaces,pageIndex,storyKey,marketReport,localEditorial,visibleChanges} from './markets.js'
import {comparisonUI} from './comparison.js'
import {icons,flags} from './icons.js'
import {trafficReport,editorial,monthNow,shift,mean,median,sum,groupBy,datePlus,today} from './model.js'
import {fmt,compact,escape as esc,month,spark,drawChart} from './charts.js'
import {sample} from './sample.js'
import {fields,mapping,sheets,convert,combine,template,download,csv} from './import.js'
import {signIn,connected,signOut,prepareGoogle,pullTraffic,matchArticles,pullPageMarkets,pageRanges,refreshMonths} from './ga4.js'

const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)]
const icon=(n,s=18)=>'<svg class="ico" width="'+s+'" height="'+s+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[n]+'</svg>'
const gaLogo='<svg width="19" height="20" viewBox="0 0 24 24" aria-hidden="true"><rect x="16" y="1" width="6.5" height="22" rx="3.25" fill="#F9AB00"/><rect x="8.5" y="9" width="6.5" height="14" rx="3.25" fill="#E37400"/><circle cx="4.3" cy="19.7" r="3.3" fill="#E37400"/></svg>'
const btn=(act,label,ico='',cls='',title='')=>`<button data-act="${act}" class="btn ${cls}" ${title?'title="'+esc(title)+'" aria-label="'+esc(title)+'"':''}>${ico?icon(ico):''}${label}</button>`
const link=(act,label,ico='')=>`<button class="link" data-act="${act}">${ico?icon(ico,16):''}${label}</button>`
const info=(act='method',title='How the forecast works')=>`<button class="i-btn" data-act="${act}" title="${title}" aria-label="${title}">${icon('Info',16)}</button>`
const segmented=(key,items,sel,extra='')=>`<div class="seg ${extra}">${items.map(([id,name])=>`<button class="${id===sel?'sel':''}" aria-pressed="${id===sel}" data-act="set:${key}:${id}">${name}</button>`).join('')}</div>`
const options=(pairs,sel)=>pairs.map(([val,label])=>`<option value="${esc(val)}" ${String(val)===String(sel)?'selected':''}>${esc(label)}</option>`).join('')
const select=(id,pairs,sel,label='Select')=>`<select id="${id}" aria-label="${label}">${options(pairs,sel)}</select>`
const note=(s,warn=false)=>`<div class="note ${warn?'warn':''}">${icon(warn?'CircleAlert':'Info',17)}<div>${s}</div></div>`
const empty=(h,p,act='upload',label='Upload data',ico='FileSpreadsheet')=>`<div class="empty">${icon(ico,30)}<h3>${h}</h3><p>${p}</p>${act?btn(act,label,'','compact'):''}</div>`
const sign=n=>n==null?'—':(n>0?'+':n<0?'−':'')+fmt(Math.abs(n))
const percent=(x,signed=false)=>x==null?'—':(x<0?'−':x>0&&signed?'+':'')+Math.abs(x).toFixed(1)+'%'
const badge=(v,arrows=true)=>v==null?'—':`<span class="tag ${v<0?'down':v>0?'up':'neutral'}">${arrows&&v?icon(v<0?'ArrowDownRight':'ArrowUpRight',15):''}${arrows?percent(Math.abs(v)):percent(v,true)}</span>`
const priority=r=>`<span class="tag ${r.action}">${r.action}</span>`
const place=(name,region=false)=>`<span class="row place">${!region&&Object.hasOwn(flags,name)?'<img class="flag" alt="" src="flags/'+flags[name]+'.svg">':icon('Globe',18)}<span>${esc(name)}</span></span>`
const tbl=(headers,rows,cls='')=>`<div class="scroll ${cls}"><table><thead><tr>${headers.map(x=>'<th class="'+(x[0]==='#'?'num':'')+'">'+x.replace(/^#/,'')+'</th>').join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`
const head=(title,sub='',right='')=>`<div class="panelhead"><div><h2>${title}</h2>${sub?'<p>'+sub+'</p>':''}</div>${right}</div>`
const status=(msg)=>{let el=$('#status');if(el){el.textContent=msg;el.hidden=false}}
const msg=(txt)=>{let el=$('#err');if(el)el.textContent=txt}
const modal=$('#modal')
let timer,observer,temp,traffic,content,verticalData,busy=false
function toast(s){$('#toast').textContent=s;clearTimeout(timer);timer=setTimeout(()=>$('#toast').textContent='',4600)}
const comparisonDefaults=()=>({countries:[],timeline:false,siteHistoryFrom:'',siteHistoryTo:'',pageHistoryFrom:'',pageHistoryTo:'',breakdown:'countries',movement:'all',offset:0,find:'',story:'',chosenVertical:'',chosenType:'',pageFrom:'',pageTo:'',siteFrom:'',siteTo:''})
const initial=()=>({...comparisonDefaults(),...rangeDefaults(),page:'overview',metric:'u',risk:'countries',period:'12',filter:true,threshold:5,format:'All',group:'',direction:'all',plan:0,count:3,detail:'type'})
const opts=initial()
const pages=[['overview','Overview','LayoutDashboard'],['geography','Geography','Globe'],['content','Content','Newspaper'],['verticals','Verticals','Layers3']]
if(pages.some(([id])=>location.hash==='#'+id))opts.page=location.hash.slice(1)
const key='alcircle.audience.v1',configKey='alcircle.ga.public'
function read(k){try{return JSON.parse(localStorage.getItem(k))}catch{return null}}
let saved=await readReport(key),data=saved?.data||sample(),config=read(configKey)||{}
if(saved)Object.assign(opts,saved.options)
data.places=unpackPlaces(data.places)
saved=null
let pagesById,markets,pageStats,countryList,editorialRows,articleKeys,articleMap,indexedData
const dataArticleIndex=a=>articleMap.get(storyKey(a))
function currentComparison(){
 const rows=!markets.site&&!opts.story&&opts.breakdown==='stories'?markets.stories:markets.countries
 return {opts,report:markets,rows,pages:pagesById,data}
}
const comparisons=comparisonUI({btn,select,segmented,link,place,tbl,icon},currentComparison)
function resetOrder(){
 opts.find='';opts.movement='all';opts.offset=0
}
function changeCountries(names){
 close()
 opts.countries=names
 opts.breakdown=names.length===1?'stories':'countries'
 opts.plan=0;opts.direction='all';opts.risk='countries';resetOrder();render()
}
function showStory(key){
 close()
 if(opts.format!=='All'&&pagesById.get(key)?.format!==opts.format)opts.format='All'
 opts.page='content';opts.story=key;opts.chosenType='';opts.chosenVertical='';opts.breakdown='countries'
 resetOrder();render();window.scrollTo(0,0)
}
let saveWarning=false
function persist(){
 saveWarning=false
 const snapshot=data.demo?null:{data:{...data,places:packPlaces(data.places)},options:{threshold:opts.threshold,filter:opts.filter,group:opts.group}}
 saveReport(key,snapshot).catch(()=>{saveWarning=true;render()})
}
const blank=()=>({demo:false,traffic:[],articles:[],places:[],source:'',sheet:'',notes:[]})
const source=()=>data.demo?'Sample data':data.property?'GA4 data':'Uploaded data'
function render(){
 observer?.disconnect()
 if(location.hash!=='#'+opts.page&&(opts.page!=='overview'||location.hash)){
  try{history.replaceState(null,'',opts.page==='overview'?location.pathname+location.search:'#'+opts.page)}catch{}
 }
 if(indexedData!==data){
  countryList=countryNames(data)
  pagesById=pageIndex(data)
  articleKeys=[...pagesById.keys()]
  articleMap=new Map(articleKeys.map((k,i)=>[k,i]))
  indexedData=data
 }
 opts.countries=opts.countries.filter(name=>countryList.includes(name))
 traffic=trafficReport(data.traffic,opts)
 let t=traffic,connectedNow=data.property&&connected(data.property)
 opts.group=t.selected||''
 if(!pagesById.has(opts.story))opts.story=''
 pageStats=marketReport(data,opts,pagesById)
 markets=opts.page==='geography'?marketReport(data,opts,pagesById,'site'):pageStats
 editorialRows=localEditorial(data,opts,pageStats,pagesById)
 verticalData=opts.page==='verticals'||opts.page==='overview'?verticalReport(data,opts,pagesById):null
 content=opts.page==='verticals'?verticalData.scores:editorial(editorialRows,opts)
 $('#header').innerHTML=`<div class="wrap row bar">
 <button class="brand" data-act="overview" aria-label="AL Circle overview"><img src="mark.svg" alt=""><span><span>AL</span> Circle</span></button>
 <nav class="nav" aria-label="Dashboard">${pages.map(([k,l,i])=>`<button class="tab ${opts.page===k?'active':''}" ${opts.page===k?'aria-current="page"':''} data-act="${k}">${icon(i,18)}${l}</button>`).join('')}</nav>
 <div class="row end gap"><button class="source" data-act="sources" title="Manage data sources"><i class="dot ${data.demo?'':'live'}"></i>${source()}${icon('ChevronDown',15)}</button>
 <button class="btn" data-act="google">${gaLogo}<span><span class="connect">${connectedNow?'Sync':data.property?'Refresh':'Connect'} </span>GA4</span></button></div></div>`
 const editorialPage=['content','verticals'].includes(opts.page)
 const titles={overview:'Audience forecast',geography:'Geographic outlook',content:'Content performance',verticals:'Vertical priorities'}
 const dateTitle=opts.page==='verticals'?fmt(content.stories.length)+' measured articles · '+(verticalData.min?verticalData.caption:'No dates available'):opts.page==='content'&&pageStats.after&&!data.articles.length?fmt(pageStats.stories.length)+' pages with country data':editorialPage&&opts.countries.length?esc(countryLabel(opts,true))+(pageStats.after?' · '+month(pageStats.after)+' · '+fmt(content.stories.length)+' classified articles':' · No article breakdown'):editorialPage?`${fmt(content.stories.length)} measured articles<span class="sep"></span>${fmt(content.pending.length)} awaiting views`:`${icon('CalendarDays',16)}<b>${month(t.target,'long')}</b>${t.last?'<span class="sep"></span>Compared with '+month(t.last,'long'):'<span class="sep"></span>Waiting for traffic data'}`
 const heading=`<div class="between heading"><div><h1>${titles[opts.page]}</h1><div class="description">${dateTitle}</div></div>
 <div class="row actions">${countryList.length?countryPicker(opts,icon):''}${t.groups.length>1&&!editorialPage?select('group',t.groups.map(x=>[x,x]),opts.group,'Content group'):''}
 <button data-act="filter" class="btn filter" title="Adjust engagement threshold">${icon('ShieldCheck')}Bot filter <i class="switch ${opts.filter?'on':''}" aria-label="${opts.filter?'On':'Off'}"></i></button>
 ${btn('upload','Upload data','Upload','primary')}${btn('export','','Download','icon','Export report')}</div></div>`
 const notices=[]
 if(saveWarning)notices.push('Browser storage is full or restricted. This update is only available in this tab. Export your results before closing.')
 if(opts.countries.length&&!t.raw.length&&!editorialPage)notices.push('No monthly user data for '+esc(countryLabel(opts,true))+' in this traffic group. Country-level article views are separate.')
 if(opts.countries.length&&opts.page==='content'&&pageStats.after&&content.stories.length)notices.push('Editorial scores use '+month(pageStats.after)+' views for '+esc(countryLabel(opts,true))+' from pages with editorial details.')
 if(!editorialPage&&t.stale)notices.push('History ends in '+month(t.last)+'. This is a one-month forecast from that cut-off. Add data through '+month(shift(monthNow(),-1))+' for next calendar month.')
 if(!editorialPage&&t.summary.some(x=>x.missing))notices.push('Some months lack traffic for a selected country. Those months are excluded from the combined forecast.')
 if(!editorialPage&&t.estimated)notices.push('Users are summed across countries. Visitors in multiple countries may be counted more than once.'+(t.groups.length>1?' News and press releases are forecast separately.':''))
 if(!data.demo&&opts.filter&&(!editorialPage?t.raw.length&&!t.eligible.length:content.stories.length&&!content.stories.some(x=>x.e!=null)&&!pageStats.available.some(x=>x.e!=null)))notices.push('No engagement times available here. The bot filter has excluded nothing.')
 if(!data.demo&&!editorialPage&&t.current&&t.u?.error>20)notices.push('High forecast uncertainty. Historical user error is '+percent(t.u.error)+'. Check the range before planning.')
 if(data.notes?.length)notices.push(...data.notes.map(esc))
 $('#main').innerHTML=heading+countryChips(opts,icon,link)+(notices.length?note(notices.join(' '),true):'')+({overview,geography,content:contentPage,verticals:verticalPage}[opts.page]())+
 `<footer class="foot"><span>${data.demo?'Illustrative sample data':esc([data.source,data.sheet,data.placeSource].filter(Boolean).join(' · '))}${!editorialPage&&t.last?' · History through '+month(t.last):''}</span><div class="row gap">${link('sources','Data sources','Database')}${link('method','Methodology','CircleHelp')}</div></footer>`
 if($('#chart')){
   const el=$('#chart')
   observer=new ResizeObserver(()=>drawChart(el,traffic,opts.metric,+opts.period));observer.observe(el)
 }
}
function card(title,ico,color,tint,val,desc,series,id,help='method'){
 return `<section class="panel stat" style="--accent:${color};--tint:${tint}"><div class="row label"><span class="sq">${icon(ico,18)}</span>${title}<span class="end">${info(help,help==='filter'?'About filtering':'About '+title.toLowerCase())}</span></div><div class="numrow"><span class="value ${val.length>9?'long':''}">${val}</span>${spark(series,id,color)}</div><div class="desc">${desc}</div></section>`
}
function overview(){
 const t=traffic,cur=t.current,c=t.countries
 const cmp=r=>r?`${badge(r.change)} vs ${month(t.last,'mini')}`:link('upload','Add monthly history')
 const trend=key=>t[key]?[...t.summary.slice(-11).map(x=>x[key]),...t[key].steps]:[]
 const drops=t.summary.slice(-11).map((x,i,arr)=>i?c.tracked.filter(d=>{const a=d.hist.find(y=>y.m===x.m),b=d.hist.find(y=>y.m===arr[i-1].m);return a&&b&&a.u<b.u}).length:null)
 const amount=cur?.rawUsers&&t.eligible.some(x=>x.m===cur.m)?cur.loss/cur.rawUsers*100:null
 const cards=`<div class="cards">
 ${card('Forecast users','Users','#009973','#e4f7f0',fmt(t.u?.point),cmp(t.u),trend('u'),'u')}
 ${card('Forecast views','Eye','#4078e2','#e9f1ff',fmt(t.v?.point),cmp(t.v),trend('v'),'v')}
 ${card('Countries at risk','Globe','#ea635b','#ffedeb',c.tracked.length?fmt(c.down.length):'—',c.tracked.length?'of '+c.tracked.length+' countries tracked':link('upload','Add countries'),c.tracked.length?[...drops,c.down.length]:[],'r','riskinfo')}
 ${card('Filtered users','ShieldCheck','#8361d9','#f1edff',amount==null?'—':fmt(cur.loss),amount==null?'No engagement data':`<span class="tag lilac">${percent(amount)}</span> of ${month(t.last,'mini')} users`,t.eligible.length?t.summary.map(x=>x.loss):[],'f','filter')}
 </div>`
 const trafficArea=!data.traffic.length?`<div class="panel bottom">${empty('Add monthly traffic to see your forecast','Connect GA4 or upload a traffic worksheet with at least six completed months. You can review your editorial results below.','google','Connect GA4','ChartLine')}</div>`:
 `<div class="pair">${chart()}${risk()}</div>`
 return (data.traffic.length?cards:'')+trafficArea+`<div class="pair equal">${typesPanel()}${verticalPanel()}</div>`
}
function chart(){
 let t=traffic,r=t[opts.metric],label=opts.metric==='u'?'users':'views'
 return `<section class="panel chartPanel"><div class="panelhead"><div class="row"><h2>Traffic forecast</h2>${info()}</div>${segmented('metric',[['u','Users'],['v','Views']],opts.metric)}</div>
 ${!r?empty('More '+label+' data needed','Add at least six consecutive completed months of '+label+'. Check for gaps and filtered months.'):`
 <div class="legend"><span><i></i>Actual</span><span><i class="projected"></i>Forecast</span>${r.dev!=null?'<span><i class="range"></i>Forecast range</span>':''}
 <div class="end">${select('period',[['6','6 months'],['12','12 months'],['24','24 months']].filter(([n])=>+n<=r.n||n==='12'),opts.period,'History window')}</div></div>
 <div class="chart" id="chart" tabindex="0" aria-label="Monthly history. Use the left and right keys to inspect points."></div>
 <div class="between chartfooter"><div>${r.dev!=null?`${month(t.target,'mini')} range &nbsp; <strong>${fmt(r.low)} – ${fmt(r.high)}</strong>`:'Too few months to estimate a range'}</div><div class="row smallgap">${r.error!=null?'Backtest error <strong>'+percent(r.error)+'</strong>':'Short history'}${info()}</div></div>`}</section>`
}
function risk(){
 let country=opts.risk==='countries',r=traffic[opts.risk]
 return `<section class="panel riskPanel">${head('Projected declines','',link('geography','View all'))}
 <div class="riskTabs">${[['countries','Countries'],['regions','Regions']].map(([k,v])=>`<button class="${opts.risk===k?'sel':''}" data-act="set:risk:${k}">${v}</button>`).join('')}</div>
 ${r.down.length?`<div class="risk"><div class="riskrow cols"><span>${country?'Country':'Region'}</span><span>User change</span><span>Change</span></div>${r.down.slice(0,5).map(a=>`<div class="riskrow">${place(a.name,!country)}<span class="red">${sign(a.delta)}</span>${badge(a.change,false)}</div>`).join('')}</div>`:r.tracked.length?empty('No projected declines','All tracked markets are flat or growing.','geography','View geography','Globe'):empty('No tracked markets','Add country and region labels with six consecutive months of users.')}</section>`
}
function bars(rows){
 return `<div class="bars">${rows.slice(0,5).map(a=>`<div class="baritem"><span class="barname">${esc(a.name)}</span><div class="track"><i style="width:${100*a.med/(rows[0].med||1)}%"></i></div><strong>${fmt(a.med)}</strong></div>`).join('')}</div>`
}
function articleEmpty(){
 if(opts.countries.length)return empty('No classified articles for '+esc(countryLabel(opts,true)),'Include a vertical in Article countries or match the page URL to an Articles sheet. Check the month and engagement filters.','upload','Upload sheet')
 return empty(data.articles.length?'No measured stories in this selection':'Add your editorial sheet',data.articles.length?'Check your format and engagement filters or match articles to GA4 for views.':'Include news and press releases with verticals, dates and views or URLs.',data.articles.length?'sources':'upload',data.articles.length?'Data sources':'Upload sheet')
}
function typesPanel(){
 let rows=content.types
 return `<section class="panel">${head('Top news types','Median views per article',link('content','View content'))}${rows.length?bars(rows):articleEmpty()}</section>`
}
function verticalEmpty(){
 if(!verticalData.min)return articleEmpty()
 return empty('No measured articles in this range','Try a wider date range or check the format, country and engagement filters.','verticalPreset:all','Reset date range','CalendarDays')
}
function controls(report=verticalData){return rangeControls(report,{icon,select})}
let draftRange
function openRange(report){
 draftRange=report
 show('Vertical priorities',controls(report),btn('close','Cancel'))
}
function currentRange(){return modal.open&&modal.querySelector('#verticalDates')?draftRange:verticalData}
modal.addEventListener('close',()=>{
 if(!modal.open&&modal.querySelector('#verticalDates')){modal.replaceChildren();draftRange=null}
})
function verticalPanel(){
 let rows=verticalData.scores.verticals
 const control=verticalData.min?link('verticalRange','Date range','CalendarDays'):''
 const summary=verticalData.min?verticalData.title+' · '+verticalData.caption:''
 return `<section class="panel">${head('Vertical priorities',summary,'<div class="row wraprow">'+control+link('verticals','View verticals')+'</div>')}${rows.length?tbl(['Vertical','#Articles','#Median views','#Priority'],rows.slice(0,5).map(x=>`<tr><td class="name">${esc(x.name)}</td><td class="num">${x.n}</td><td class="num">${fmt(x.med)}</td><td class="num">${priority(x)}</td></tr>`),'padtable'):verticalEmpty()}</section>`
}
function geography(){
 const t=traffic,r=t[opts.risk],country=opts.risk==='countries'
 const tracked=r.tracked.filter(x=>opts.direction==='all'||(opts.direction==='down'?x.delta<0:x.delta>=0))
 const largest=r.down[0]
 return comparisons.panel()+`<section class="panel bottom">${head('User change by market','Ranked by projected change in users',segmented('risk',[['countries','Countries'],['regions','Regions']],opts.risk))}
 <div class="between wraprow" style="padding:0 22px 18px"><div class="row gap wraprow"><span class="tag down">${r.down.length} projected declines</span><span class="subtle">${r.tracked.length} tracked · ${r.skipped.length} without recent history</span></div>${select('direction',[['all','All markets'],['down','Declines only'],['up','Flat or growing']],opts.direction,'Show markets')}</div>
 ${tracked.length?tbl([country?'Country':'Region',...(country?['Region']:[]),'#'+month(t.last),'#'+month(t.target),'#User change','#Change','#Forecast range','Signal'],tracked.map(x=>`<tr><td class="name">${place(x.name,!country)}</td>${country?'<td>'+esc(x.region||'—')+'</td>':''}<td class="num">${fmt(x.last)}</td><td class="num name">${fmt(x.point)}</td><td class="num ${x.delta<0?'red':'green'}">${sign(x.delta)}</td><td class="num">${badge(x.change,false)}</td><td class="num">${x.dev==null?'—':fmt(x.low)+' – '+fmt(x.high)}</td><td><span class="tag ${x.dev!=null&&Math.abs(x.delta)>x.dev?(x.delta<0?'down':'up'):'neutral'}">${x.dev==null?'Short history':Math.abs(x.delta)>x.dev?'Beyond error range':'Within error range'}</span></td></tr>`),'listing'):r.tracked.length?empty('No markets in this selection','Change the market filter to review the full table.','set:direction:all','Show all','Globe'):empty('Country history needed','Include at least six consecutive months per country and a consistent region label.')}
 <div class="footnote">${country?'Unassigned traffic and “Other countries” are omitted from the ranking.':'Regions use your sheet’s labels or GA4 continents. A regional total sums country users, so visitors can appear more than once.'} A projected change smaller than the historical error range is uncertain. ${r.skipped.length?'<details style="margin-top:8px"><summary>Excluded or incomplete markets</summary>'+r.skipped.map(esc).join(', ')+'</details>':''}</div></section>
 ${largest?`<div class="summary bottom">${icon('Globe',22)}<div><strong>${esc(largest.name)} has the largest projected drop of ${fmt(-largest.delta)} users.</strong><p>${largest.dev==null?'Too few past forecasts are available to judge the size of the error.':largest.dev>=-largest.delta?'That change is within the historical error range. Check channel mix and engagement before shifting coverage.':'Check whether the decline is concentrated in search, direct visits or referrals before shifting coverage.'}</p></div></div>`:''}`
}
const formatTabs=()=>segmented('format',[['All','All content'],['News','News'],['Press Release','Press releases']],opts.format)
function editorialHeader(){
 let c=content
 return `<div class="between wraprow bottom">${formatTabs()}<span class="subtle">${opts.page==='verticals'&&verticalData.monthly?fmt(verticalData.excluded)+' monthly rows':fmt(c.omitted.length)} filtered · ${fmt(c.stories.filter(x=>x.inferred).length)} types inferred ${info('editorial','Scoring rules')}</span></div>`+(c.pending.length?note(fmt(c.pending.length)+' stories have no views yet. Supply views in the sheet or sync mature URL matches in '+link('sources','Data sources')+'.'):'')
}
function suggestion(rows,field){
 const r=rows.filter(x=>x.action==='Expand').sort((a,b)=>b.lift-a.lift)[0]
 const steps=field==='type'?'Commission a follow-up on the strongest story, then compare its first seven days with similar articles.':'Test an extra story here and review its first seven days before changing the monthly mix.'
 return `<div class="summary bottom">${icon('Lightbulb',22)}<div>${r?`<strong>Test more ${esc(r.name)} coverage</strong><p>The median story ranked ${percent(r.lift)} above its format benchmark across ${fmt(r.n)} articles. ${steps}</p>`:`<strong>Hold the current mix</strong><p>No group clears both the five-story minimum and the 15% performance threshold. Test a small batch before expanding coverage.</p>`}</div></div>`
}
function ranking(rows,isVertical){
 const label=isVertical?'Vertical':'News type'
 return `<section class="panel bottom">${head(isVertical?'Vertical performance':'News type performance','Sorted by median views per article',link('editorial','Scoring rules','Info'))}
 ${tbl([label,'#Articles','#Total views','#Median views','#vs format','#Expected per story','Priority',''],rows.map((x,i)=>`<tr><td class="name">${esc(x.name)}</td><td class="num">${fmt(x.n)}</td><td class="num">${fmt(x.total)}</td><td class="num name">${fmt(x.med)}</td><td class="num">${badge(x.lift,false)}</td><td class="num">${fmt(x.expected)}</td><td>${priority(x)}</td><td>${link('stories:'+i,'Stories')}</td></tr>`),'listing')}
 <div class="footnote">The benchmark compares each article with the median for News or Press Releases. Expected views assume a similar mix and observation window.</div></section>`
}
function storiesTable(stories){
 const detail=stories.some(a=>pagesById.has(storyKey(a)))
 return tbl(['Headline',...(detail?['Audience']:[]),'Format','Vertical','News type','Published','#Views','#Avg. time'],stories.map(a=>`<tr><td class="wraptext name">${esc(a.title)}</td>${detail?'<td>'+(pagesById.has(storyKey(a))?link('byStory:'+dataArticleIndex(a),'By country'):'—')+'</td>':''}<td>${esc(a.format)}</td><td>${esc(a.vertical)}</td><td>${esc(a.type)} ${a.inferred?'<small>· inferred</small>':''}</td><td>${esc(a.date)}</td><td class="num name">${fmt(a.v)}</td><td class="num">${a.e==null?'—':fmt(a.e)+'s'}</td></tr>`),'listing')
}
function contentPage(){
 const c=content
 const upper=editorialHeader()+comparisons.panel()
 if(!c.stories.length&&!data.articles.length&&data.places.length)return upper
 if(!c.stories.length)return upper+'<div class="panel bottom">'+articleEmpty()+'</div>'
 return upper+suggestion(c.types,'type')+ranking(c.types,false)+
 `<section class="panel bottom">${head('Articles','Ranked by views','<input type="search" id="search" placeholder="Search headlines" aria-label="Search headlines">')}<div id="results">${storiesTable(c.stories)}</div></section>`
}
function verticalPage(){
 const rows=content.verticals
 const top=(verticalData.min?'<section class="panel bottom">'+controls()+'</section>':'')+editorialHeader()
 if(!rows.length)return top+'<div class="panel bottom">'+verticalEmpty()+'</div>'
 let i=+opts.plan<rows.length?+opts.plan:0
 return top+suggestion(rows,'vertical')+ranking(rows,true)+
 `<section class="panel bottom">${head('Plan additional coverage','Estimate gross views on a small batch of extra stories.')}
 <div class="grid2 padded" style="padding-top:0"><div class="col"><label class="field">Vertical${select('plan',rows.map((r,j)=>[j,r.name]),i,'Select a vertical')}</label><label class="field">Additional stories<input type="number" id="count" value="${opts.count}" min="1" max="100" step="1"></label></div><div class="planner" id="projection">${projection(rows[i],+opts.count)}</div></div></section>`
}
function projection(x,count){
 if(!Number.isInteger(count)||count<1||count>100)return 'Enter 1 to 100 stories.'
 return `<b>${fmt(x.expected*count)} estimated views</b><br>${fmt(count)} × ${fmt(x.expected)} expected views per story.<p class="small" style="margin-top:8px">${x.n<5?'Small sample. ':''}This scenario assumes comparable stories. Readers may switch between articles, so sitewide growth could be smaller.</p>`
}
function show(title,body,foot='',wide=false){
 modal.className=wide?'wide':''
 modal.innerHTML=`<div class="between modalhead"><h2 id="modalTitle">${title}</h2><button aria-label="Close" class="i-btn" data-act="close">${icon('X',22)}</button></div><div class="col body">${body}<p id="status" hidden></p><div id="err" class="error" role="alert"></div></div>${foot?'<div class="row modalfoot">'+foot+'</div>':''}`
 if(!modal.open)modal.showModal()
 modal.scrollTop=0
}
function close(){if(!busy)modal.close()}
function method(){
 let t=traffic
 show('How the forecast works',`<p>The model uses monthly users and views separately. It needs six consecutive completed months. Two years or more allow a seasonal adjustment.</p>
 <h3>Forecast dates</h3><p>${t.last?t.h===2?'The last complete month is '+month(t.last,'long')+'. The dashed line estimates '+month(shift(t.last,1),'long')+' and forecasts '+month(t.target,'long')+'. All changes compare the forecast with '+month(t.last,'long')+'.':'History is out of date. The model forecasts the first month after '+month(t.last,'long')+'.':'The model will skip the current, incomplete month.'}</p>
 <h3>Model</h3><p>The last three months receive weights of 55%, 30% and 15%. A damped trend uses the median of pairwise slopes over six months, capped at 15% of the recent level per month. With 24 months, a year-over-year estimate contributes 25%.</p>
 <h3>Historical checks</h3><p>Up to 12 rolling tests forecast past months from earlier observations at the same horizon. Weighted absolute percentage error is total absolute error divided by total observed traffic. Lower is better. The baseline repeats the last known month.</p>
 ${tbl(['Metric','#Tests','#Model error','#Baseline'],['u','v'].map(k=>`<tr><td>${k==='u'?'Users':'Views'}</td><td class="num">${t[k]?.tests??0}</td><td class="num">${percent(t[k]?.error)}</td><td class="num">${percent(t[k]?.naive)}</td></tr>`),'list')}
 <p>The range adds and subtracts the 80th percentile of past absolute errors, with at least four tests. It is a planning guide. Sharp changes in search rankings, campaigns or bot traffic can fall outside it.</p>
 <h3>Country comparisons</h3><p>Pick any completed months with available data. Monthly history displays each month from the start to the end, with change measured between those two dates. Geography compares monthly views for the traffic group. Content compares reported page views by reader country. Select a headline to see its countries, or choose a country to see its articles. Where the editorial sheet has no match, labels come from page paths. The News filter includes /news/ pages unless an uploaded format overrides it. Missing figures have no change percentage. A recorded zero is a valid observation. Compare months with similar publishing activity.</p>
 <h3>Markets at risk</h3><p>Any negative point forecast versus the last completed month counts as a projected decline. The Geography tab shows whether the change is larger than historical errors. The country sparkline shows month-to-month decline counts for tracked markets, ending with the forecast count.</p>
 <p>GA4 uses monthly active users and views from a property-wide query. Country users can overlap. When the engagement filter excludes countries, the model estimates adjusted users by applying the retained share to the monthly total. Views are reduced by the excluded rows. Regions sum country counts.</p>`,btn('editorial','Editorial scoring','Newspaper')+btn('close','Done','','primary'),true)
}
function editorialMethod(){
 show('Editorial scoring',`<p>Each article needs a vertical and views. Supply a news type, or the dashboard estimates one from headline keywords such as prices, tariffs and capacity. Check inferred labels before planning.</p>
 <h3>Vertical date range</h3><p>Publication date filters stories by their published day and uses their uploaded or first-week views. View month adds reported views in the chosen calendar months for each classified article, including older stories. Both endpoints are included. With country filters, only monthly totals are available. Engagement is checked before combining country and month rows. The article average is hidden when several rows contribute.</p>
 <h3>Content tab</h3><p>Country-specific editorial scores on Content use the later comparison month. The date range on Verticals only affects vertical priorities and the associated planning figures.</p>
 <h3>Compare like with like</h3><p>Each article’s views are divided by the median for its format. The median ratio in each group gives its lift. News and press releases have separate benchmarks. A zero benchmark is skipped.</p>
 <div class="col minibox">${[['Expand','At least 15% above the benchmark. Test more coverage.'],['Maintain','Within 15% of the benchmark. Keep the mix stable.'],['Rework','At least 15% below. Try another angle before adding volume.'],['Test','Fewer than five usable comparisons, or an unclassified topic.']].map(([a,b])=>`<div class="row">${priority({action:a})}<span class="small">${b}</span></div>`).join('')}</div>
 <p>Expected views per story blend the group median with four observations at the overall median, to temper small samples. This is a scenario estimate, not a causal effect.</p>
 <p>Use a consistent time window. GA4 fills blank views by matching paths on publication day and the next six calendar days. Unmatched and immature stories stay unscored. For these matches, engagement is seconds per active user-day. Uploaded views take precedence.</p>`,btn('close','Done','','primary'))
}
function filterDialog(){
 show('Bot traffic filter',`<div class="between"><label class="row"><input type="checkbox" id="filterOn" ${opts.filter?'checked':''}>Filter low engagement</label><strong class="largevalue" id="thresholdText">${opts.threshold}s</strong></div>
 <div><label for="threshold">Minimum average engagement per user</label><input type="range" min="1" max="60" step="1" value="${opts.threshold}" id="threshold"><div class="between meta"><span>1 second</span><span>60 seconds</span></div></div>
 ${note('Short engagement is a warning sign, not proof of bots. This rule can remove genuine readers. Review the excluded rows before applying it.',true)}
 <div id="preview" class="col"></div>
 <p class="subtle">The filter excludes country-months, individual articles and monthly page rows by country below the threshold. Missing engagement stays in. When GA4 provides site totals, adjusted user counts are estimates. Source data stays unchanged.</p>`,btn('resetFilter','Reset')+btn('applyFilter','Apply filter','','primary'))
 preview()
}
function preview(){
 const o={...opts,filter:$('#filterOn').checked,threshold:+$('#threshold').value}
 $('#thresholdText').textContent=o.threshold+'s';$('#threshold').disabled=!o.filter
 const verticalPreview=opts.page==='verticals'?verticalReport(data,o,pagesById):null
 const t=trafficReport(data.traffic,o),c=verticalPreview?.scores||editorial(opts.countries.length?localEditorial(data,o,marketReport(data,o,pagesById),pagesById):data.articles,o),b=t.current
 $('#preview').innerHTML=`<h3>Impact ${t.last?'in '+month(t.last):''}</h3><div class="boxes minibox"><div><small>Country users excluded</small><strong>${fmt(b?.loss)}</strong></div><div><small>Views excluded</small><strong>${fmt(b?.lossV??(b?.v!=null&&!b?.loss?0:null))}</strong></div><div><small>${verticalPreview?(verticalPreview.monthly?'Monthly rows · range':'Articles · range'):'Articles · all dates'}</small><strong>${fmt(verticalPreview?.monthly?verticalPreview.excluded:c.omitted.length)}</strong></div></div>
 ${t.eligible.length?tbl(['Country','#Avg. time','#Users','Status'],t.raw.filter(r=>r.m===t.last).sort((a,b)=>(a.e??Infinity)-(b.e??Infinity)).map(r=>`<tr><td>${esc(r.country)}</td><td class="num">${r.e==null?'—':r.e.toFixed(1)+'s'}</td><td class="num">${fmt(r.u)}</td><td>${t.removed.includes(r)?'<span class="tag down">Excluded</span>':'Kept'}</td></tr>`),'list'):'<p>No country engagement data available. Site totals alone cannot identify low-engagement groups.</p>'}`
}
function sources(){
 const pending=data.articles.filter(x=>x.v==null)
 show('Data sources',`${data.demo?note('Sample data is illustrative. Your first import or successful GA4 sync replaces all examples.'):'<p>Reports and sheets are saved in this browser. Google access expires and is never saved to browser storage.</p>'}
 <div class="item"><div class="between"><h3 class="row">${gaLogo} Google Analytics 4</h3><span class="tag ${data.property?'up':'neutral'}">${data.property?(connected(data.property)?'Connected':'Saved snapshot'):'Disconnected'}</span></div>
 <p>${data.property?'Property '+esc(data.property)+' · Last synced '+esc(new Date(data.synced).toLocaleString('en-GB')):'Read monthly active users, views, country and engagement. Authorise when ready.'}</p><div class="row">${btn('google',data.property?'Refresh GA4':'Connect GA4','','compact')}${data.property?link('disconnect','Disconnect'):''}</div></div>
 <div class="item"><div class="between"><h3>Monthly traffic</h3>${link('upload','Upload','Upload')}</div><p>${esc(data.source||'No traffic loaded')} · ${fmt(data.traffic.length)} rows</p>
 <small>${traffic.summary.length} completed months in ${esc(traffic.selected||'this selection')}. ${traffic.eligible.length} of ${traffic.raw.length} country rows have engagement data.</small></div>
 <div class="item"><div class="between"><h3>News and press releases</h3>${link('upload','Upload','Upload')}</div><p>${esc(data.sheet||'No sheet loaded')} · ${fmt(data.articles.length)} articles</p><small>${fmt(pending.length)} awaiting views. ${fmt(pending.filter(x=>x.path&&datePlus(x.date,6)<today()).length)} eligible to match on the next GA4 sync.</small>
 ${pending.length?link('pending','Review unmatched stories'):''}</div>
 <div class="item"><div class="between"><h3>Article views by country</h3>${link('upload','Upload','Upload')}</div><p>${esc(data.placeSource|| (data.demo?'Sample data':'No article countries loaded'))} · ${fmt(data.places.length)} rows</p><small>Use a URL to link these monthly views to the article sheet. Load any completed months from GA4. A refresh updates the months returned and keeps other months from this property.</small></div>
 ${link('template','Download Excel template','FileSpreadsheet')}
 ${!data.demo?'<div class="rule"></div>'+link('clear','Clear local data and restore sample','Trash2'):''}`,btn('close','Done','','primary'))
}
function upload(){
 show('Upload data',`<p>Choose a worksheet or CSV. You can check the columns before importing.</p>
 <label class="drop" id="drop" tabindex="0">${icon('CloudUpload',34)}<strong>Choose a file or drop it here</strong><span class="subtle">Excel (.xlsx) or CSV · up to 25 MB</span><input hidden id="file" type="file" accept=".xlsx,.csv,.tsv,.txt"></label>
 ${link('template','Download Excel template','Download')}
 <div class="minibox col"><div><h3>News and press releases</h3><p>One row per story with date, vertical, headline or URL, format, news type and views. Leave views blank to match URLs when you connect GA4.</p></div>
 <div><h3>Article countries</h3><p>One row per month, country and URL or unique headline. Add monthly views, plus optional engagement, vertical, format and type. Include as many completed months and years as you need. Only enter zero for a measured zero.</p></div>
 <div><h3>Monthly traffic</h3><p>Use month, users, views, country, region and average engagement in seconds. Six complete months are required for a forecast. Include a row with a blank country for monthly site totals.</p></div></div>
 <p class="subtle">Your files stay in this browser. Import tabs one at a time. Use YYYY-MM-DD or DD/MM/YYYY for dates.</p>`)
 const zone=$('#drop')
 zone.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();$('#file').click()}}
 zone.ondragover=e=>{e.preventDefault();zone.classList.add('over')}
 zone.ondragleave=()=>zone.classList.remove('over')
 zone.ondrop=e=>{e.preventDefault();zone.classList.remove('over');parseFile(e.dataTransfer.files[0])}
 $('#file').onchange=e=>parseFile(e.target.files[0])
}
async function parseFile(file){
 if(!file)return
 try{
  busy=true;status('Reading sheet…')
  const tabs=await sheets(file)
  temp={tabs,name:file.name,index:0}
  mapper()
 }catch(err){status('');msg('Could not read the file. '+err.message)}finally{busy=false}
}
function mapper(manual){
 const t=temp.tabs[temp.index],kind=manual||t.kind,art=kind==='articles',geo=kind==='places',m=mapping(t.headers,kind)
 temp.kind=kind
 const known=!data.demo&&data[kind].length>0
 const optionsList=[[-1,'Not mapped'],...t.headers.map((s,i)=>[i,s||'Column '+(i+1)])]
 show('Review your columns',`<p class="path"><strong>${esc(temp.name)}</strong> · ${fmt(t.rows.length)} rows</p>
 <div class="grid2 map"><label class="field">Worksheet${select('tab',temp.tabs.map((tab,i)=>[i,tab.name]),temp.index,'Worksheet')}</label>
 <label class="field">Import as${select('kind',[['articles','News & press releases'],['traffic','Monthly traffic'],['places','Article countries']],kind,'Import type')}</label></div>
 <div class="grid2 map">${fields[kind].map(([k,l])=>`<label class="field">${l}${select('col_'+k,optionsList,m[k],l)}</label>`).join('')}
 ${art?'<label class="field">Default format if empty'+select('fallback',[['News','News'],['Press Release','Press Release']],/press|\bpr\b/i.test(t.name)?'Press Release':'News','Default format')+'</label>':''}</div>
 <p class="subtle">${geo?'Enter the month views occurred. Include one row per page and country. Omit totals and future months.':art?'Supply a headline or URL. Blank views are held for a GA4 match. Missing types are estimated from headlines.':'Exclude subtotals. Keep one row per country, month and content group. Current and future months are skipped.'}</p>
 ${known?'<label class="field">Existing '+(geo?'article country':art?'article':'traffic')+' data'+select('merge',[['merge','Merge and update matching records'],['replace','Replace this dataset']],art||geo?'merge':'replace','How to import')+'</label><small>Matching uses '+(geo?'month, country and page URL or headline':art?'page path, or date and headline':'month, country and group')+'. Other datasets are retained.</small>':note(data.demo?'The import will replace all sample traffic and articles.':'The other dataset will stay unchanged.')}
 `,btn('upload','Choose another file')+btn('import','Import sheet','Check','primary'),true)
}
function commit(){
 try{
  let kind=temp.kind,art=kind==='articles',t=temp.tabs[temp.index]
  let m=Object.fromEntries(fields[kind].map(([key])=>[key,+$('#col_'+key).value]))
  const used=Object.values(m).filter(x=>x>=0)
  if(new Set(used).size!==used.length)throw Error('Use each source column only once.')
  const {out,skipped}=convert(t,kind,m,$('#fallback')?.value)
  const merge=$('#merge')?.value==='merge'
  let next=data.demo?blank():{...data}
  next[kind]=merge?combine(next[kind],out):out
  const label=kind==='places'?'placeSource':art?'sheet':'source'
  next[label]=(merge?'Merged · ':'')+temp.name+' / '+t.name
  if(kind==='places'&&!merge)next.placeProperty=null
  if(kind==='traffic'){next.notes=[];next.property=null;opts.group='';opts.metric='u';signOut()}
  data=next
  Object.assign(opts,{...comparisonDefaults(),...rangeDefaults(),countries:data.demo?[]:opts.countries,timeline:kind==='places'&&new Set(next.places.map(x=>x.m)).size>2,format:'All',plan:0,page:kind==='places'?'content':art?'verticals':'overview',direction:'all'})
  persist();close();render();window.scrollTo(0,0)
  toast(fmt(out.length)+' rows imported.'+(skipped?' Skipped '+skipped+' incomplete months or unassigned rows.':''))
 }catch(e){msg(e.message);$('#err')?.scrollIntoView({block:'nearest'})}
}
function googleDialog(){
 const live=connected(config.id)
 show('Connect Google Analytics 4',`<div class="row"><span class="sq large">${gaLogo}</span><div><h3>Read-only access</h3><small>Choose any completed months</small></div></div>
 <p>Sign in with a Google account that can read the property. This refreshes monthly traffic and fills missing seven-day views by page path. ${data.demo?'Sample stories will be removed.':'Existing measured views stay unchanged.'}</p>
 <p>Compare /news/, /press-release/ and /press-releases/ pages plus uploaded article paths. Upload an Articles sheet to match exact headlines, verticals and formats.</p>
 <div class="minibox col"><h3>Article views by country</h3>
 <div class="grid2 dateInputs"><label class="field">From<input id="gaFrom" type="month" required max="${shift(monthNow(),-1)}" value="${shift(monthNow(),-6)}" aria-label="GA4 start month"></label><label class="field">To<input id="gaTo" type="month" required max="${shift(monthNow(),-1)}" value="${shift(monthNow(),-1)}" aria-label="GA4 end month"></label></div>
 <label class="row"><input type="checkbox" id="endsOnly"> Only load the first and last months</label>
 <small id="gaCount"></small><small>Returned months replace those months in this browser. Other months stay available for the same GA4 property. Switching properties resets GA4 history.</small></div>
 <label class="field">GA4 property ID<input type="text" id="property" inputmode="numeric" placeholder="Numeric ID, e.g. 123456789" value="${esc(config.id)}"></label>
 <label class="field">Google OAuth web client ID<input type="text" id="client" autocomplete="off" spellcheck="false" placeholder="…apps.googleusercontent.com" value="${esc(config.client)}"></label>
 <details class="minibox" ${!config.client?'open':''}><summary>One-time Google Cloud setup</summary>
 <ol><li>Find the numeric ID in GA4 under Admin → Property details.</li><li>In your Google Cloud project, enable the <a target="_blank" rel="noopener noreferrer" href="https://console.cloud.google.com/apis/library/analyticsdata.googleapis.com">Google Analytics Data API</a>. Configure the Google Auth audience and consent screen with Analytics read-only access. If testing, add the account as a test user.</li>
 <li>Create a <a target="_blank" rel="noopener noreferrer" href="https://console.cloud.google.com/auth/clients">Web application OAuth client</a>. Add this exact authorised JavaScript origin<br><code class="selectable">${esc(location.origin)}</code></li>
 <li>Enter the public client ID above. Never enter a client secret. Allow Google sign-in pop-ups.</li></ol></details>
 <small>Only the public IDs and report snapshots are saved in this browser. Google tokens stay in memory. Matching sends article paths and date ranges to Google Analytics.</small>`,btn('close','Cancel')+btn('sync',live?'Refresh reports':'Sign in with Google','','primary'))
 function rangeHint(){
   try{
     const ranges=pageRanges($('#gaFrom').value,$('#gaTo').value,$('#endsOnly').checked)
     let n=0
     for(const [start,end] of ranges)for(let m=start;m<=end;m=shift(m,1))n++
     $('#gaCount').textContent=n+' month'+(n===1?'':'s')+' requested · '+month($('#gaFrom').value)+' to '+month($('#gaTo').value)
   }catch(e){$('#gaCount').textContent=e.message}
 }
 for(const el of $$('#gaFrom,#gaTo,#endsOnly'))el.oninput=rangeHint
 rangeHint()
 prepareGoogle().catch(e=>{if($('#client'))msg(e.message)})
}
async function sync(){
 const id=$('#property').value.trim(),client=$('#client').value.trim(),from=$('#gaFrom').value,to=$('#gaTo').value,endsOnly=$('#endsOnly').checked
 const now=monthNow()
 try{
  pageRanges(from,to,endsOnly,now)
  msg('');busy=true;modal.querySelectorAll('button,input,select').forEach(e=>e.disabled=true)
  if(!connected(id)||config.client!==client){
    status('Waiting for Google sign-in…')
    await signIn(client,id)
  }
  config={id,client};try{localStorage.setItem(configKey,JSON.stringify(config))}catch{}
  let notes=new Set()
  let rows=await pullTraffic(id,status,notes,now,from)
  if(data.property===id)rows=refreshMonths(data.traffic,rows)
  const next=data.demo?blank():{...data}
  const prior=next.placeProperty||next.property
  if(prior&&prior!==id){next.places=[];next.placeSource='';next.placeProperty=null}
  if(prior&&prior!==id)next.articles=next.articles.map(a=>a.ga?{...a,v:null,e:null,ga:false}:a)
  try{next.articles=await matchArticles(id,next.articles,status,notes)}catch(e){notes.add('Traffic synced. Article match incomplete. '+e.message)}
  let loaded=[]
  try{
    const pages=await pullPageMarkets(id,next.articles,status,notes,now,from,to,endsOnly)
    loaded=[...new Set(pages.map(r=>r.m))].sort()
    if(loaded.length){
      next.places=refreshMonths(next.places,pages)
      next.placeSource='GA4 · news and tracked pages'
      next.placeProperty=id
    }
    if(!loaded.length)notes.add('GA4 returned no page views by country for the dates requested. Previously loaded months have been kept.')
    else if(!loaded.includes(from)||!loaded.includes(to))notes.add('GA4 did not return both selected months. Check the dates shown in Content.')
  }catch(e){
    notes.add('Monthly page views by country did not refresh. '+(next.places.length?'Previous comparison kept. ':'')+e.message)
  }
  data={...next,traffic:rows,source:'GA4 · '+id,property:id,synced:new Date().toISOString(),notes:[...notes]}
  const scope=['verticals','content'].includes(opts.page)?opts.page:'overview'
  const keep=prior===id?opts.countries:[]
  Object.assign(opts,comparisonDefaults(),prior===id?{}:rangeDefaults(),{countries:keep,group:'',page:scope,format:'All',metric:'u',plan:0})
  if(loaded.length){
    opts.pageFrom=opts.pageHistoryFrom=loaded[0]
    opts.pageTo=opts.pageHistoryTo=loaded.at(-1)
    opts.timeline=!endsOnly&&loaded.length>2
  }
  persist();modal.close();render()
  toast('GA4 traffic updated. '+fmt(data.articles.filter(a=>a.v==null).length)+' stories awaiting views.')
 }catch(e){status('');msg(e.message);$('#err').scrollIntoView({block:'nearest'})}
 finally{busy=false;modal.querySelectorAll('button,input,select').forEach(e=>e.disabled=false)}
}
function exportReport(){
 verticalData??=verticalReport(data,opts,pagesById)
 const t=traffic
 show('Export report',`<p>Download a CSV with your current selection and engagement filter. ${data.demo?'All exports will be marked as sample data.':''}</p>
 ${t.summary.length?btn('csv:forecast','Traffic history and forecast','ChartLine')+btn('csv:markets','Country and region forecasts','Globe'):''}
 ${markets.countries.length?btn('csv:changes',markets.site?'Traffic changes by country':'Article views by country','Globe'):''}
 ${content.stories.length||verticalData?.scores.stories.length?btn('csv:content','News type and vertical priorities','Layers3'):''}
 ${t.removed.length||content.omitted.length?btn('csv:excluded','Excluded country and article rows','ShieldAlert'):''}
 ${!t.summary.length&&!content.stories.length&&!verticalData.scores.stories.length&&!markets.countries.length?'<p>Add monthly traffic or measured articles before exporting.</p>':''}`)
}
function exportRows(type){
 const t=traffic,rows=[]
 if(type==='changes'){
  const {report:r,rows:current}=currentComparison(),article=current===r.stories
  const filtered=visibleChanges(current,opts,article)
  const single=!r.site&&opts.story?pagesById.get(opts.story):null
  rows.push(['Country','Article','Page path','Vertical','News type',...r.span.map(m=>m+' views'),'View change','Change %'])
  for(const x of filtered){
    const a=article?x:single
    rows.push([article?countryLabel(opts):x.name,a?.title||'',a?.path||'',a?.vertical||opts.chosenVertical,a?.type||opts.chosenType,...r.span.map(m=>x.values[m]??''),x.delta,percent(x.change)])
  }
 }
 if(type==='forecast'){
  rows.push(['Month','Stage','Users','Views','Users lower','Users upper','Views lower','Views upper','Raw users','Raw views','Excluded country users'])
  t.summary.forEach(x=>rows.push([x.m,'History',x.u,x.v,'','','','',x.ru,x.rv,x.loss]))
  for(let j=0;j<t.h;j++)rows.push([shift(t.last,j+1),'Forecast',t.u?.steps[j],t.v?.steps[j],...((j===t.h-1)?[t.u?.low,t.u?.high,t.v?.low,t.v?.high]:[])])
 }
 if(type==='markets'){
  rows.push(['Level','Market','Baseline month','Users','Target month','Forecast','Change','Change %','Lower','Upper','Test error %'])
  for(let k of ['countries','regions'])t[k].tracked.forEach(a=>rows.push([k,a.name,t.last,a.last,t.target,a.point,a.delta,percent(a.change),a.low,a.high,percent(a.error)]))
 }
 if(type==='content'){
  rows.push(['Level','Name','Articles','Views','Median views','vs format','Expected views per story','Priority','Date basis','From','To'])
  for(let k of ['types','verticals']){
   const v=k==='verticals'||opts.page==='verticals'?verticalData:null
   const period=v?[v.title,v.from,v.to]:opts.countries.length?['View month',pageStats.after,pageStats.after]:['Publication date','All','All']
   const report=v?.scores||content
   report[k].forEach(a=>rows.push([k,a.name,a.n,a.total,a.med,percent(a.lift),a.expected,a.action,...period]))
  }
 }
 if(type==='excluded'){
  rows.push(['Level','Name','Period','Users','Views','Average seconds'])
  t.removed.forEach(a=>rows.push(['Country',a.country,a.m,a.u,a.v,a.e]));content.omitted.forEach(a=>rows.push(['Article',a.title,a.date,'',a.v,a.e]))
 }
 const table=rows.map((r,i)=>[...(i?[source(),opts.filter?opts.threshold:'Off',type==='content'||(type==='changes'&&!markets.site)?opts.format:t.selected,countryLabel(opts)]:['Source','Min engagement seconds','Selection','Country filter']),...r])
 download((data.demo?'Sample-':'')+'AL-Circle-'+type+'-'+(type==='changes'?markets.after:type==='content'&&verticalData?.to?verticalData.to:t.target)+'.csv',csv(table));close()
}
window.addEventListener('hashchange',()=>{
 const next=location.hash.slice(1)||'overview'
 if(pages.some(x=>x[0]===next)&&next!==opts.page)act(next)
})
function act(action){
 if(!action||busy)return
 const [a,b,c]=action.split(':')
 if(pages.some(x=>x[0]===a)){close();if(a!==opts.page){resetOrder();opts.story='';opts.chosenType='';opts.chosenVertical=''}if(a==='overview'){opts.format='All';opts.plan=0}opts.page=a;render();window.scrollTo(0,0);return}
 if(a==='set'){if(b==='displayMode'){opts.timeline=c==='history';resetOrder();render();return}opts[b]=c;if(b==='format'){opts.plan=0;opts.story='';opts.chosenType='';opts.chosenVertical='';resetOrder()}if(b==='breakdown')resetOrder();if(b==='risk')opts.direction='all';render();return}
 switch(a){
   case 'verticalRange':openRange(verticalData);break
   case 'verticalPreset':{
     const {from,to}=rangePreset(currentRange(),b==='all'?'all':Number(b))
     setVerticalRange(from,to);break
   }
   case 'focusMarket':{
     const {rows,report}=currentComparison(),x=rows[+b]
     if(rows===report.stories)showStory(x.id)
     else {changeCountries(opts.countries.length===1?[]:[countryList.find(n=>n.toLowerCase()===x.name.toLowerCase())||x.name]);$('#comparison')?.scrollIntoView({block:'start'})}
     break
   }
   case 'byStory':showStory(articleKeys[+b]);break
   case 'clearStory':opts.story='';resetOrder();render();break
   case 'countries':chooseCountries(countryList,opts,{show,btn,place},changeCountries);break
   case 'removeCountry':changeCountries(opts.countries.filter((_,i)=>i!==+b));break
   case 'clearCountry':changeCountries([]);break
   case 'resetMarkets':Object.assign(opts,comparisonDefaults(),{format:'All',plan:0});render();break
   case 'turn':opts.offset=Math.max(0,opts.offset+Number(b)*comparisons.limit);$('#marketTable').innerHTML=comparisons.comparisonTable();$('#marketTable').scrollIntoView({block:'nearest'});break
   case 'close':close();break
   case 'filter':filterDialog();break
   case 'applyFilter':resetOrder();opts.filter=$('#filterOn').checked;opts.threshold=+$('#threshold').value;persist();close();render();break
   case 'resetFilter':$('#filterOn').checked=true;$('#threshold').value='5';preview();break
   case 'upload':upload();break
   case 'import':commit();break
   case 'template':template().catch(e=>msg(e.message));break
   case 'sources':sources();break
   case 'method':method();break
   case 'riskinfo':show('Countries at risk','<p>Countries count as at risk if their forecast is below the last completed month. Small changes can fall within normal error. Geography shows forecast ranges and skipped markets.</p><p>The sparkline shows counts of declines versus the prior month, ending with the projected count.</p>',btn('geography','View geography','','primary'));break
   case 'editorial':editorialMethod();break
   case 'stories':{
    const r=(opts.page==='content'?content.types:content.verticals)[+b]
    show(esc(r.name),'<p>'+r.n+' stories · '+fmt(r.med)+' median views'+(opts.page==='verticals'?' · '+verticalData.caption:'')+'</p>'+storiesTable(r.items),btn('close','Done','','primary'),true);break
   }
   case 'pending':show('Stories awaiting views',storiesTable(data.articles.filter(a=>a.v==null)),btn('sources','Back to sources'),true);break
   case 'google':googleDialog();break
   case 'sync':sync();break
   case 'disconnect':signOut();config={};try{localStorage.removeItem(configKey)}catch{}data.property=null;data.source='Saved GA4 snapshot';persist();render();sources();break
   case 'clear':show('Clear saved reports?','<p>This removes your saved reports, imported sheets and connection settings from this browser. Your GA4 property and original files stay unchanged.</p>',btn('sources','Cancel')+btn('confirmClear','Clear and restore sample','','primary'));break
   case 'confirmClear':signOut();config={};try{localStorage.removeItem(configKey)}catch{}data=sample();Object.assign(opts,initial());persist();close();render();break
   case 'export':exportReport();break
   case 'csv':exportRows(b);break
 }
}
document.addEventListener('click',e=>{
 const el=e.target.closest('[data-act]');if(el)act(el.dataset.act)
 if(e.target===modal){let b=modal.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)close()}
})
modal.oncancel=e=>{if(busy)e.preventDefault()}
modal.onclose=()=>{temp=null}
document.addEventListener('input',e=>{
 const {id,value}=e.target
 if(['threshold','filterOn'].includes(id))preview()
 if(id==='findArticle'){opts.find=value;opts.offset=0;$('#marketTable').innerHTML=comparisons.comparisonTable()}
 if(id==='search'){
  const r=content.stories.filter(a=>a.title.toLowerCase().includes(value.toLowerCase()))
  $('#results').innerHTML=r.length?storiesTable(r):'<p class="padded">No matching headlines.</p>'
 }
 if(id==='count'){
  if(+value>0&&+value<=100&&Number.isInteger(+value))opts.count=+value
  $('#projection').innerHTML=projection(content.verticals[+$('#plan').value],+value)
 }
})
function setVerticalRange(from,to){
 if(!from||!to||from>to){
   $('#verticalError').textContent='Choose a start date on or before the end date.'
   return
 }
 const {basis,canSwitch}=currentRange()
 if(canSwitch)opts.basis=basis
 opts[basis+'From']=from
 opts[basis+'To']=to
 opts.plan=0
 close();render()
}
document.addEventListener('submit',e=>{
 if(e.target.id!=='verticalDates')return
 e.preventDefault()
 setVerticalRange($('#verticalFrom').value,$('#verticalTo').value)
})
document.addEventListener('change',e=>{
 const {id,value}=e.target
 if(id==='verticalBasis'){
   if(modal.open)openRange(verticalReport(data,{...opts,basis:value},pagesById))
   else {opts.basis=value;opts.plan=0;render()}
   return
 }
 if(id==='movement'){opts.movement=value;opts.offset=0;$('#marketTable').innerHTML=comparisons.comparisonTable();return}
 if(['chosenType','chosenVertical'].includes(id)||/^(site|page)(History)?(To|From)$/.test(id)){
   if(id.endsWith('To')||id.endsWith('From')){
     const r=id.startsWith('page')?pageStats:markets
     const prefix=id.replace(/(To|From)$/,'')
     const i=r.months.indexOf(value)
     if(id.endsWith('To'))opts[prefix+'From']=r.before<value?r.before:r.months[i-1]||''
     else opts[prefix+'To']=r.after>value?r.after:r.months[i+1]||''
   }
   opts[id]=value
   resetOrder();opts.plan=0;render();return
 }
 if(id==='kind')mapper(value)
 if(id==='tab'){temp.index=+value;mapper()}
 if(['period','group','direction','plan'].includes(id)){opts[id]=value;if(id==='group'){resetOrder();persist()}render()}
})
render()
