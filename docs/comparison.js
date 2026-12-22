import {escape as esc,fmt,month} from './charts.js'
import {chosenCountries} from './model.js'
import {rankChanges,ordered,visibleChanges,countryLabel} from './markets.js'

const amount=n=>n==null?'—':(n>0?'+':n<0?'−':'')+fmt(Math.abs(n))
const percent=x=>x.change!=null?(x.change>0?'+':'')+x.change.toFixed(1)+'%':x.prev===0&&x.cur>0?'From zero':x.delta===0?'0%':'—'
const tone=n=>n<0?'down':n>0?'up':'neutral'
const title=x=>x.title||x.name
const limit=12

export function comparisonUI(ui,get){
 const {btn,select,segmented,link,place,tbl,icon}=ui
 const names=entries=>entries.map(m=>[m,month(m)])
 const options=(arr,defaultLabel)=>[['',defaultLabel],...ordered(arr).map(s=>[s,s])]
 const focusAction=(item,rows)=>'focusMarket:'+rows.indexOf(item)
 const location=x=>x.title?'<span class="storyname" title="'+esc(x.path||x.title)+'">'+esc(x.title)+'</span>':place(x.name)
 function leaders(rows,direction,top){
   const up=direction==='up',leaders=rankChanges(rows,direction).slice(0,3)
   return `<div class="leaders ${direction}List"><h3><span class="glyph ${direction}">${icon(up?'ArrowUpRight':'ArrowDownRight',17)}</span>${up?'Biggest gains':'Biggest drops'}</h3>
    ${leaders.length?leaders.map(x=>`<button class="leader" data-act="${focusAction(x,rows)}" title="${esc(title(x))} · ${fmt(x.prev)} to ${fmt(x.cur)} views">${location(x)}<span class="thintrack"><i style="width:${Math.abs(x.delta)*100/top}%"></i></span><b>${amount(x.delta)}</b></button>`).join(''):'<p class="subtle">No recorded '+(up?'gains':'drops')+' for this selection.</p>'}</div>`
 }
 function comparisonTable(){
   const {report:r,opts,rows}=get()
   const article=rows===r.stories
   const list=visibleChanges(rows,opts,article)
   const start=opts.offset<list.length?opts.offset:0
   const indices=new Map(rows.map((x,i)=>[x,i]))
   const shown=list.slice(start,start+limit)
   const columns=[article?'Article':'Country',...r.span.map(m=>'#'+month(m)),...(r.before?['#View change','#Change %']:[]),'']
   return (shown.length?tbl(columns,shown.map(x=>{
      const action='focusMarket:'+indices.get(x)
      return `<tr><td class="name ${article?'wraptext':''}"><button class="marketname" data-act="${action}">${location(x)}${article&&x.path?'<small>'+esc(x.path)+'</small>':''}</button></td>
       ${r.span.map(m=>'<td class="num'+(m===r.after?' name':'')+'">'+fmt(x.values[m])+'</td>').join('')}
       ${r.before?`<td class="num"><b class="${x.delta<0?'red':x.delta>0?'green':'muted'}">${amount(x.delta)}</b></td><td class="num"><span class="tag ${tone(x.delta)}">${percent(x)}</span></td>`:''}
       <td>${article?link(action,'By country'):chosenCountries(opts).length===1?link('clearCountry','All countries'):link(action,r.site||opts.story?'Filter':'View articles')}</td></tr>`
    }),'changeTable'+(r.timeline?' historyTable':'')):'<div class="empty"><p>No matching results. Try another filter.</p></div>')+
    `<div class="between pager"><span>${list.length?(start+1)+'–'+Math.min(start+limit,list.length)+' of '+fmt(list.length):'0'} ${article?'articles':'countries'}</span>${list.length>limit?`<div class="row">${start?link('turn:-1','Previous'):''}${start+limit<list.length?link('turn:1','Next'):''}</div>`:''}</div>`
 }
 function historyStrip(r){
   const max=Math.max(1,...r.span.map(m=>r.totals.values[m]||0))
   return `<div class="monthStrip" role="group" aria-label="Monthly views" tabindex="0">${r.span.map(m=>{
      const v=r.totals.values[m]
      return `<div class="monthValue${v==null?' noValue':''}"><strong>${fmt(v)}</strong><div class="stick"><i style="height:${v?Math.max(2,v/max*100):0}%"></i></div><span>${month(m)}</span></div>`
   }).join('')}</div>`
 }
 function panel(){
   const {opts,report:r,rows,pages,data}=get()
   const site=r.site,scope=site?'site':'page',article=rows===r.stories
   const picks=chosenCountries(opts)
   const label=site?'Traffic by country':'Content by country'
   const list=[...pages.values()].filter(p=>opts.format==='All'||p.format===opts.format)
   if(!r.after){
     return `<section class="panel bottom missingdata"><div><h2>${label}</h2><p class="subtle">${site?'Add monthly views by country to see where traffic grew or fell.':'Sync GA4 or upload the Article countries sheet with month, country, URL or headline and views. Totals alone cannot show where readers came from.'}</p></div><div class="row">${btn('google',data.property?'Refresh GA4':'Connect GA4','','compact')}${link('upload','Upload sheet')}</div></section>`
   }
   const fromOpts=r.months.slice(0,-1),toOpts=r.months.length>1?r.months.slice(1):r.months
   const times=`<div class="row dates">${r.before?'<label>From'+select(r.prefix+'From',names(fromOpts),r.before,'Earlier month')+'</label>':''}<label>${r.before?'To':'Month'}${select(r.prefix+'To',names(toOpts),r.after,'Later month')}</label></div>`
   const periodBar=`<div class="periodBar between wraprow">${segmented('displayMode',[['compare','Compare months'],['history','Monthly history']],r.timeline?'history':'compare')}${times}</div>`
   const multipliers=rows.reduce((v,r)=>Math.max(v,Math.abs(r.delta??0)),0)
   const toggles=!site&&!opts.story?segmented('breakdown',[['countries','Countries'],['stories','Articles']],opts.breakdown):''
   const showDelta=r.before&&r.totals.delta!==null
   const total=r.totals
   const selection=opts.story&&!site?pages.get(opts.story):null
   return `<section class="panel bottom countryPanel" id="comparison">
     <div class="panelhead"><div><h2>${label}${picks.length?' · '+esc(countryLabel(opts,true)):''}</h2><p>Monthly views · ${site?esc(opts.group==='All'?'All traffic':opts.group):data.demo?'Sample articles':esc(data.placeSource||'Uploaded articles')}</p></div>${!site?link('google','Load GA4 months','CalendarDays'):''}</div>
     ${periodBar}
     ${site?'':`<div class="countryTools between wraprow"><div class="row wraprow">${toggles}</div>
       ${selection?`<div class="selection"><strong>${esc(selection.title)}</strong>${link('clearStory','Clear article')}</div>`:`<div class="row wraprow selectors">${select('chosenVertical',options(list.map(x=>x.vertical),'All verticals'),opts.chosenVertical,'Compare vertical')}${select('chosenType',options(list.map(x=>x.type),'All news types'),opts.chosenType,'Compare news type')}</div>`}</div>`}
     ${r.absent.length&&rows.length?'<div class="missingMarkets">Missing data for '+esc(r.absent.join(', '))+' in at least one comparison month. Totals cover reported views only.</div>':''}
     ${rows.length?`<div class="summaryLine"><strong>${fmt(total.cur)} views</strong><span class="subtle">in ${month(r.after)}</span>${showDelta?`<span class="tag ${tone(total.delta)}">${amount(total.delta)} · ${percent(total)}</span>`:''}${r.before?`<span class="subtle">vs ${fmt(total.prev)} in ${month(r.before)}</span>`:''}<span class="end">${link('csv:changes','Export CSV','Download')}</span></div>
       ${r.timeline?historyStrip(r):''}
       ${!r.timeline&&r.before&&multipliers&&rows.length>1?`<div class="leadergrid">${leaders(rows,'up',multipliers)}${leaders(rows,'down',multipliers)}</div>`:''}
       <div class="compareNav between wraprow"><h3>${article?'Articles':'Countries'} by views${r.timeline?' · '+r.span.length+' months':''}</h3><div class="row wraprow">${article?`<input type="search" id="findArticle" aria-label="Find article by headline or URL" value="${esc(opts.find)}" placeholder="Search headline or URL">`:''}
       ${r.before?select('movement',[['all','Most views'],['down','Biggest drops'],['up','Biggest gains']],opts.movement,'Order results'):''}</div></div>
       <div id="marketTable">${comparisonTable()}</div>`:
     `<div class="empty"><h3>No reported views for this selection</h3><p>Try another country, month or content filter.</p>${btn('resetMarkets','Reset filters','','compact')}</div>`}
     <div class="footnote">${r.timeline?'Change compares the first and last months. ':''}${r.before?'A dash means data is missing. Change requires figures in both months.':'Add another complete month to see gains and drops.'} ${site?'': 'Totals include all reported pages in each month. New stories can affect the change. Select an article for its country breakdown.'} ${r.filtered?fmt(r.filtered)+' low-engagement rows excluded.':''}</div>
     </section>`
 }
 return {panel,comparisonTable,limit}
}
