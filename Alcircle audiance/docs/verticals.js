import {editorial,shift,datePlus,monthNow,countryTest} from './model.js'
import {storyKey,namedCountry,ordered} from './markets.js'
import {month,escape as esc,fmt} from './charts.js'

export const rangeDefaults=()=>({basis:'',publishedFrom:'',publishedTo:'',viewFrom:'',viewTo:''})
const printDate=d=>new Date(d+'T00:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'})
export function rangePreset(v,period){
 const to=v.max
 if(!to)return {from:'',to:''}
 if(period==='all')return {from:v.min,to}
 const start=v.monthly?shift(to,1-period):datePlus(to,1-period)
 return {from:start<v.min?v.min:start,to}
}
export function verticalReport(data,opts,pages,now=monthNow()){
 const dates=ordered(data.articles.map(x=>x.date).filter(Boolean))
 const selected=opts.countries?.length>0,accept=countryTest(opts)
 const months=new Set(),classes=new Map()
 for(const [id,p] of pages)if(p.vertical&&p.vertical!=='Unclassified')classes.set(id,p)
 const eligible=[]
 for(const row of data.places||[]){
   if(row.m>=now||!namedCountry(row.country)||!accept(row)||!Number.isFinite(row.v))continue
   const meta=classes.get(storyKey(row))
   if(!meta)continue
   months.add(row.m)
   eligible.push(row)
 }
 const available=ordered(months)
 const monthly=selected||(!dates.length&&available.length>0)||(opts.basis==='view'&&available.length>0)
 const period=monthly?available:dates,basis=monthly?'view':'published'
 const min=period[0]||'',max=period.at(-1)||''
 const from=opts[basis+'From']||(monthly?max:min),to=opts[basis+'To']||max
 const label=monthly?month:printDate
 const caption=from&&to?(from===to?label(from):label(from)+' – '+label(to)):'No dates available'
 let rows=[],excluded=0,missing=[],missingCountries=[]
 if(!monthly){
   rows=data.articles.filter(a=>a.date>=from&&a.date<=to)
 }else if(min&&from&&to){
   const groups=new Map(),foundCountries=new Set()
   for(let m=from;m<=to;m=shift(m,1))if(!months.has(m))missing.push(m)
   for(const row of eligible){
     if(row.m<from||row.m>to)continue
     const k=storyKey(row),meta=classes.get(k)
     if(opts.format!=='All'&&meta.format!==opts.format)continue
     if(opts.filter&&row.e!=null&&row.e<opts.threshold){excluded++;continue}
     foundCountries.add(row.country.toLowerCase())
     if(!groups.has(k))groups.set(k,{...meta,v:0,e:row.e})
     else groups.get(k).e=null
     groups.get(k).v+=row.v
   }
   missingCountries=(opts.countries||[]).filter(n=>!foundCountries.has(n.toLowerCase()))
   rows=[...groups.values()]
 }
 const scores=editorial(rows,opts)
 return {basis,monthly,min,max,from,to,caption,months:available,missing,missingCountries,excluded,rows,scores,
   canSwitch:!!(!selected&&dates.length&&available.length),active:!!(opts[basis+'From']||opts[basis+'To']),
   title:monthly?'View month':'Publication date'}
}

export function rangeControls(v,ui){
 const {icon,select}=ui
 if(!v.min)return ''
 const choices=v.monthly?[[3,'3 months'],[6,'6 months'],[12,'12 months']]:[[7,'7 days'],[30,'30 days'],[90,'90 days']]
 const periods=choices.filter(([n])=>rangePreset(v,n).from>v.min)
 const pressed=k=>String(v.from===rangePreset(v,k).from&&v.to===v.max)
 const field=(id,caption,value)=>`<label class="vrInput">${caption}<input type="${v.monthly?'month':'date'}" id="${id}" aria-label="${caption} ${v.monthly?'view month':'publication date'}" min="${v.monthly?'2000-01':'2000-01-01'}" max="${v.monthly?shift(monthNow(),-1):'2099-12-31'}" value="${value}" required></label>`
 const mode=v.canSwitch?select('verticalBasis',[['published','Publication date'],['view','View month']],v.basis,'Date range basis'):`<span class="vrBasis">${v.title}</span>`
 const missing=v.missing.length?fmt(v.missing.length)+' month'+(v.missing.length>1?'s':'')+' without classified views. Totals include only reported months.':''
 const absent=v.missingCountries.length?'No qualifying views for '+esc(v.missingCountries.join(', '))+'.':''
 return `<form class="verticalRange" id="verticalDates">
 <div class="rangeHead"><div class="row">${icon('CalendarDays',19)}<h2>Date range</h2></div>
 <div class="row vrPresets">${periods.map(([k,title])=>`<button type="button" data-act="verticalPreset:${k}" aria-pressed="${pressed(k)}">Last ${title}</button>`).join('')}<button type="button" data-act="verticalPreset:all" aria-pressed="${pressed('all')}">All ${v.monthly?'months':'dates'}</button></div></div>
 <div class="rangeFields">${mode}${field('verticalFrom','From',v.from)}${field('verticalTo','To',v.to)}<button class="btn primary" type="submit">Apply range</button></div>
 <div class="vrNote">${v.monthly?'Adds each article’s reported views across the selected months and countries.':'Filters by publication date and keeps each article’s recorded views.'} ${periods.length?'Presets end on the latest available '+(v.monthly?'month':'date')+', '+(v.monthly?month(v.max):printDate(v.max))+'.':''}</div>
 ${missing||absent?'<div class="vrWarning">'+missing+' '+absent+'</div>':''}
 <div id="verticalError" role="alert"></div></form>`
}
