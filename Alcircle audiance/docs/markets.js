import {groupBy,monthNow,pct,topic,chosenCountries,countryTest,shift} from './model.js'

export const namedCountry=c=>!!c&&!/^(\(not set\)|\(other\)|other countries|other|unknown|all countries|total|grand total|all)$/i.test(c)
export function countryLabel(opts,compact=false){
 const names=chosenCountries(opts)
 return !names.length?'All countries':compact&&names.length>1?names.length+' countries':names.join(', ')
}
export const ordered=values=>[...new Set(values)].sort((a,b)=>a.localeCompare(b,'en'))
export function countryNames(data){
 const names=new Map()
 for(const rows of [data.traffic,data.places||[]]){
  for(const {country} of rows)if(namedCountry(country)&&!names.has(country.toLowerCase()))names.set(country.toLowerCase(),country)
 }
 return ordered(names.values())
}

// Repeated paths and country names dominate a GA4 export. Store each string once.
export function packPlaces(rows){
 const dictionary=new Map()
 function ref(str){
  if(!str)return -1
  if(!dictionary.has(str))dictionary.set(str,dictionary.size)
  return dictionary.get(str)
 }
 const items=rows.map(r=>{
   const row=[ref(r.m),ref(r.country),ref(r.path),r.v,r.e==null?null:r.e]
   if(r.title||r.format||r.vertical||r.type)row.push(ref(r.title),ref(r.format),ref(r.vertical),ref(r.type))
   return row
 })
 return {names:[...dictionary.keys()],items}
}
export function unpackPlaces(p){
 if(!p||Array.isArray(p))return p||[]
 const s=p.names
 return p.items.map(([m,c,path,v,e,t,f,k,y])=>({m:s[m],country:s[c],path:s[path]||'',v,e,title:s[t],format:s[f],vertical:s[k],type:s[y]}))
}

export const storyKey=a=>a.path||'headline:'+a.title.toLowerCase()
function pageName(path){
 const slug=path.split('/').pop()
 try{return decodeURIComponent(slug).replace(/[-_]+/g,' ').replace(/\s+\d{4,}$/,'').replace(/^./,c=>c.toUpperCase())||path}
 catch{return path}
}
export function pageIndex(data){
 const articles=new Map(data.articles.map(a=>[storyKey(a),a]))
 const pages=new Map()
 for(const row of data.places||[]){
   const id=storyKey(row)
   if(pages.has(id))continue
   const a=articles.get(id)
   const title=a?.title||row.title||pageName(row.path)
   const format=a?.format||row.format||(/^\/press-releases?\//i.test(row.path)?'Press Release':/^\/news\//i.test(row.path)?'News':'Unclassified')
   const type=a?.type||row.type||topic(title)
   pages.set(id,{id,path:row.path,title,format,vertical:a?.vertical||row.vertical||'Unclassified',type,inferred:a?.inferred??!row.type,date:a?.date||''})
 }
 return pages
}

export function periods(rows,opts,scope,now){
 const collected=new Set()
 for(const r of rows)if(r.m<now&&namedCountry(r.country)&&Number.isFinite(r.v))collected.add(r.m)
 const months=ordered(collected)
 const timeline=!!opts.timeline
 const prefix=scope+(timeline?'History':'')
 const requestedTo=opts[prefix+'To'],requestedFrom=opts[prefix+'From']
 const after=collected.has(requestedTo)&&(months.length===1||requestedTo!==months[0])?requestedTo:months.at(-1)
 const earlier=months.filter(m=>m<after)
 const before=earlier.includes(requestedFrom)?requestedFrom:(timeline?earlier[0]:earlier.at(-1))
 const span=[]
 if(timeline&&before){
   for(let m=before;m<=after;m=shift(m,1))span.push(m)
 }else if(after)span.push(...[before,after].filter(Boolean))
 return {months,earlier,before,after,span,timeline,prefix}
}
function comparison(name,prev,cur,values={}){
 const delta=prev==null||cur==null?null:cur-prev
 return {name,prev,cur,delta,change:delta===null?null:pct(cur,prev),values}
}
function summarise(rows,key,period){
 const groups=new Map()
 for(const r of rows){
   const k=key(r)
   if(!groups.has(k))groups.set(k,{})
   const values=groups.get(k)
   values[r.m]=(values[r.m]??0)+r.v
 }
 return [...groups].map(([name,values])=>comparison(name,values[period.before]??null,values[period.after]??null,values))
 .sort((a,b)=>(b.cur??-1)-(a.cur??-1)||a.name.localeCompare(b.name))
}
export function rankChanges(rows,order){
 if(order==='down')return rows.filter(x=>x.delta<0).sort((a,b)=>a.delta-b.delta)
 if(order==='up')return rows.filter(x=>x.delta>0).sort((a,b)=>b.delta-a.delta)
 return rows
}
export function visibleChanges(rows,opts,article){
 const list=rankChanges(rows,opts.movement)
 if(!article||!opts.find?.trim())return list
 let q=opts.find.trim().toLowerCase()
 const isUrl=/^(https?:\/\/|www\.)/i.test(q)
 if(isUrl)try{q=new URL(q.startsWith('www.')?'https://'+q:q).pathname.replace(/\/+$/,'')||'/'}catch{}
 return list.filter(x=>isUrl?x.path.toLowerCase()===q:x.title.toLowerCase().includes(q)||x.path.toLowerCase().includes(q))
}
export function marketReport(data,opts,pages,scope='page',now=monthNow()){
 const site=scope==='site'
 const source=site?data.traffic.filter(r=>r.group===opts.group):data.places||[]
 const dates=periods(source,opts,scope,now)
 const wanted=new Set(dates.span)
 const inCountry=countryTest(opts)
 const eligible=source.filter(r=>wanted.has(r.m)&&inCountry(r)&&namedCountry(r.country)&&Number.isFinite(r.v))
 const kept=r=>!opts.filter||r.e==null||r.e>=opts.threshold
 const all=eligible.filter(kept)
 const names=new Map()
 const country=r=>{
    const c=r.country.toLowerCase()
    if(!names.has(c))names.set(c,r.country)
    return names.get(c)
 }
 const inFormat=r=>site||opts.format==='All'||pages.get(storyKey(r)).format===opts.format
 const scoped=eligible.filter(r=>{
   if(site)return true
   const page=pages.get(storyKey(r))
   if(!inFormat(r)||opts.story&&opts.story!==page.id)return false
   if(opts.chosenVertical&&opts.chosenVertical!==page.vertical||opts.chosenType&&opts.chosenType!==page.type)return false
   return true
 })
 const inScope=scoped
 const selected=inScope.filter(kept)
 const countries=summarise(selected,country,dates)
 const stories=site?[]:summarise(selected,storyKey,dates).map(x=>({...x,...pages.get(x.name)}))
 const totals=summarise(selected,()=>'',dates)[0]||comparison('',null,null)
 const absent=chosenCountries(opts).filter(name=>!countries.some(x=>x.name.toLowerCase()===name.toLowerCase()&&x.cur!=null&&(!dates.before||x.prev!=null)))
 return {...dates,stories,countries,totals,absent,filtered:inScope.length-selected.length,available:all,site}
}

// Only score country views with editorial metadata. Never invent a country's share of global views.
export function localEditorial(data,opts,report,pages){
 const selected=chosenCountries(opts)
 if(!selected.length)return data.articles
 const articles=new Set(data.articles.map(storyKey)),inCountry=countryTest(opts)
 const local=new Map()
 for(const r of report.available){
   if(!inCountry(r)||r.m!==report.after)continue
   const id=storyKey(r),meta=pages.get(id)
   if(!articles.has(id)&&meta.vertical==='Unclassified')continue
   if(!local.has(id))local.set(id,{...meta,v:0,e:selected.length===1?r.e:null})
   local.get(id).v+=r.v
 }
 return [...local.values()]
}
