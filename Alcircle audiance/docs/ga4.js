import {monthNow,shift,pad,datePlus,groupBy,today} from './model.js'
import {pathOnly} from './import.js'
let gis,session
const scope='https://www.googleapis.com/auth/analytics.readonly'
export function prepareGoogle(){
 if(globalThis.google?.accounts?.oauth2)return Promise.resolve()
 if(!gis)gis=new Promise((resolve,reject)=>{
   const script=document.createElement('script')
   script.src='https://accounts.google.com/gsi/client';script.async=true
   script.onload=()=>resolve()
   script.onerror=()=>{gis=null;script.remove();reject(Error('Google sign-in could not load. Check your connection and allow accounts.google.com.'))}
   document.head.appendChild(script)
 })
 return gis
}
export const connected=id=>session?.id===id&&Date.now()<session?.until
export function signOut(){session=undefined}
export function signIn(client_id,id){
 if(!/^\d{4,}$/.test(id))throw Error('Enter a numeric GA4 property ID, without G- or properties/.')
 if(!/^[a-z0-9._-]+\.apps\.googleusercontent\.com$/i.test(client_id))throw Error('Enter a public Google OAuth web client ID ending in .apps.googleusercontent.com.')
 if(!globalThis.google?.accounts?.oauth2)throw Error('Google sign-in is still loading. Try again after the script loads.')
 return new Promise((resolve,reject)=>{
   const client=google.accounts.oauth2.initTokenClient({client_id,scope,include_granted_scopes:false,
     callback:response=>{
      if(response.error||!response.access_token){reject(Error(response.error_description||'Google access was not granted.'));return}
      session={id,token:response.access_token,until:Date.now()+Number(response.expires_in||3600)*1000-45000}
      resolve()
     },error_callback:err=>reject(Error(err.type==='popup_closed'?'Sign-in cancelled.':'Allow Google sign-in pop-ups and check your authorised origin.'))})
   client.requestAccessToken({prompt:'select_account'})
 })
}
const metrics=['activeUsers','screenPageViews','userEngagementDuration']
async function report(id,dims,startDate,endDate,dimensionFilter,notes){
 let rows=[],offset=0
 do{
   if(!connected(id))throw Error('Please sign in to Google again.')
   let request={dateRanges:[{startDate,endDate}],dimensions:dims.map(name=>({name})),metrics:metrics.map(name=>({name})),limit:'50000',offset:String(offset),orderBys:dims.map(dimensionName=>({dimension:{dimensionName}})),dimensionFilter}
   const res=await fetch('https://analyticsdata.googleapis.com/v1beta/properties/'+id+':runReport',{
     method:'POST',headers:{Authorization:'Bearer '+session.token,'Content-Type':'application/json'},body:JSON.stringify(request),cache:'no-store',signal:AbortSignal.timeout(90000)})
   const body=await res.json()
   if(!res.ok)throw Error(body.error?.message||'GA4 request failed. Check property permissions and Data API access.')
   if(body.metadata?.subjectToThresholding)notes.add('Google may withhold low-volume rows.')
   if(body.metadata?.dataLossFromOtherRow)notes.add('GA4 grouped some rows into “other”.')
   if(body.metadata?.samplingMetadatas?.length)notes.add('One or more GA4 reports are sampled.')
   for(const r of body.rows||[]){
     const [u,v,sec]=r.metricValues.map(m=>Number(m.value))
     rows.push({values:r.dimensionValues.map(x=>x.value),u,v,sec,e:u?sec/u:null})
   }
   offset+=(body.rows||[]).length
   if(!body.rows?.length||offset>=body.rowCount)break
 }while(true)
 return rows
}
export async function pullTraffic(id,progress,notes,now=monthNow(),earliest=shift(now,-36)){
 const start=(earliest<shift(now,-36)?earliest:shift(now,-36))+'-01',end=datePlus(now+'-01',-1)
 progress('Reading monthly GA4 totals…')
 const totals=await report(id,['yearMonth'],start,end,undefined,notes)
 if(!totals.length)throw Error('No completed months were found for this property.')
 progress('Reading country traffic and engagement…')
 const countries=await report(id,['yearMonth','country','continent'],start,end,undefined,notes)
 return [...totals,...countries].map(({values:[ym,country='',region=''],u,v,e})=>({m:ym.slice(0,4)+'-'+ym.slice(4),country,region,u,v,e,group:'All'}))
}
export async function matchArticles(id,articles,progress,notes){
 const eligible=articles.filter(r=>r.path&&r.v==null&&datePlus(r.date,6)<today())
 if(!eligible.length)return articles
 const results=new Map(),batches=[]
 for(const [,rows] of groupBy(eligible,r=>r.date.slice(0,7))){
   for(let i=0;i<rows.length;i+=75)batches.push(rows.slice(i,i+75))
 }
 for(const [i,b] of batches.entries()){
   progress('Matching article paths · '+(i+1)+' of '+batches.length)
   let dates=b.map(x=>x.date).sort()
   let paths=[...new Set(b.flatMap(a=>a.path==='/'?['/']:[a.path,a.path+'/']))]
   const rows=await report(id,['date','pagePath'],dates[0],datePlus(dates.at(-1),6),{filter:{fieldName:'pagePath',inListFilter:{values:paths,caseSensitive:true}}},notes)
   const lookup=new Map(b.map(x=>[x.path,x]))
   for(const {values:[ymd,path],u,v,sec} of rows){
     let p=pathOnly(path),a=lookup.get(p),date=ymd.slice(0,4)+'-'+ymd.slice(4,6)+'-'+ymd.slice(6)
     if(!a||date<a.date||date>datePlus(a.date,6))continue
     const r=results.get(p)||{v:0,u:0,sec:0}
     r.v+=v;r.u+=u;r.sec+=sec;results.set(p,r)
   }
 }
 return articles.map(a=>{
   const r=results.get(a.path)
   return r&&a.v==null?{...a,v:r.v,e:r.u?r.sec/r.u:null,ga:true}:a
 })
}

// This report is independent of first-week editorial scoring and includes already measured URLs.
export function pageRanges(from,to,endsOnly=false,now=monthNow()){
 if(![from,to].every(m=>/^20\d{2}-(0[1-9]|1[0-2])$/.test(m))||from>to||to>=now)throw Error('Choose a valid start and end month, both completed, in chronological order.')
 if(endsOnly&&from!==to)return [[from,from],[to,to]]
 const ranges=[]
 for(let first=from;first<=to;first=shift(first,3)){
    const third=shift(first,2)
    ranges.push([first,third<to?third:to])
 }
 return ranges
}
export function refreshMonths(previous,added){
 const changed=new Set(added.map(r=>r.m))
 return [...previous.filter(r=>!changed.has(r.m)),...added]
}
export async function pullPageMarkets(id,articles,progress,notes,now=monthNow(),from=shift(now,-6),to=shift(now,-1),endsOnly=false){
 const ranges=pageRanges(from,to,endsOnly,now)
 const result=[]
 for(const [first,last] of ranges){
   const batch=await readPageRange(id,articles,progress,notes,first,last)
   for(const r of batch)result.push(r)
 }
 return result
}
async function readPageRange(id,articles,progress,notes,first,last){
 const start=first+'-01',end=datePlus(shift(last,1)+'-01',-1)
 const prefixes=['/news/','/press-release/','/press-releases/']
 const extra=[...new Set(articles.map(a=>a.path).filter(p=>p&&!prefixes.some(t=>p.startsWith(t))))]
 const filters=[{orGroup:{expressions:prefixes.map(value=>({filter:{fieldName:'pagePath',stringFilter:{matchType:'BEGINS_WITH',value,caseSensitive:true}}}))}}]
 for(let i=0;i<extra.length;i+=75){
   const values=extra.slice(i,i+75).flatMap(p=>p==='/'?[p]:[p,p+'/'])
   filters.push({filter:{fieldName:'pagePath',inListFilter:{values,caseSensitive:true}}})
 }
 const result=new Map()
 for(const [i,filter] of filters.entries()){
   progress('Article views · '+first+' to '+last+' · '+(i+1)+' of '+filters.length)
   const rows=await report(id,['yearMonth','country','pagePath'],start,end,filter,notes)
   for(const {values:[ym,country,raw],v,sec,u} of rows){
     if(!/^\d{6}$/.test(ym)||!country||!raw?.startsWith('/')||prefixes.includes(raw)||/^(\(not set\)|\(other\))$/i.test(country))continue
     const path=pathOnly(raw),m=ym.slice(0,4)+'-'+ym.slice(4)
     if(m<first||m>last||!path||(!prefixes.some(t=>path.startsWith(t))&&!extra.includes(path)))continue
     const k=JSON.stringify([m,country,path]),r=result.get(k)||{m,country,path,v:0,u:0,sec:0}
     r.v+=v;r.u+=u;r.sec+=sec;result.set(k,r)
   }
 }
 return [...result.values()].map(({m,country,path,v,sec,u})=>({m,country,path,v,e:u?sec/u:null}))
}
