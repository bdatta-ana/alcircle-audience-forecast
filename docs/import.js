import {topic,pad,monthNow,shift,today} from './model.js'
const norm=s=>String(s??'').toLowerCase().replace(/[^a-z0-9]/g,'')
export const fields={
 traffic:[
 ['m','Month *','month|yearmonth|date|monthyear|monthdate'],
 ['u','Users *','users|activeusers|totalusers|uniqueusers|user'],
 ['v','Views','views|screenpageviews|pageviews|totalviews|view'],
 ['country','Country','country|countryname|territory'],
 ['region','Region','region|continent|subcontinent|marketregion'],
 ['e','Avg. engagement (s)','averageengagementtimeperactiveuser|averageengagementtime|avgengagementtime|avgengagementseconds|engagementseconds|avgengagementsec|averageengagementseconds|avgengagement|averageuserengagementtime|engagementtime|avgengagementtimeperactiveuser'],
 ['group','Content group','contentgroup|group|section']],
 articles:[
 ['date','Publish date *','date|publishdate|publisheddate|published|datepublished|publicationdate|releasedate|newsdate|publisheddatetime|dateofpublication'],
 ['title','Headline','title|news|headline|headlineofthenews|newstitle|articletitle|newsheadline|pressreleasetitle|article|storytitle|pagetitle|newsheading'],
 ['path','URL or page path','url|pagepath|pageurl|link|articleurl|articlelink|newslink|newsurl|permalink|path|pagepathandscreenclass|urlpath'],
 ['vertical','Vertical *','vertical|verticle|verticals|newsvertical|verticalname|valuechain|sector|segment|businessvertical|verticles'],
 ['format','Format','format|contentgroup|formatname|newspr|newsorpr|newspressrelease|contentformat|publicationtype|newsorpressrelease|newsprtype'],
 ['type','News type','newstype|topic|type|category|newscategory|contenttype|articletype|storytype|theme'],
 ['v','Views','views|screenpageviews|pageviews|totalviews|views7d|7dayviews|viewsfirst7days|views7days'],
 ['e','Avg. engagement (s)','avgengagementseconds|avgengagementsec|averageengagementtime|avgengagementtime|averageengagementtimeperactiveuser|engagementseconds|avgengagement|engagementtime|averageuserengagementtime']]
}
fields.places=[
 fields.traffic[0],fields.traffic[3],fields.articles[2],fields.articles[1],fields.traffic[2],fields.traffic[5],
 ['vertical','Vertical',fields.articles[3][2]],fields.articles[4],fields.articles[5]
].map(([key,label,aliases])=>[key,['country','v'].includes(key)?label+' *':label,aliases])
export function mapping(headers,kind){
 const m={}
 for(const [key,label,aliases] of fields[kind]){
   const index=headers.findIndex(h=>aliases.split('|').includes(norm(h)))
   m[key]=index
 }
 return m
}
function cellValue(v){
 if(v&&typeof v==='object'&&!(v instanceof Date)){
  if('result' in v)return cellValue(v.result)
  if(v.hyperlink)return v.hyperlink
  if(v.richText)return v.richText.map(r=>r.text).join('')
  return v.text??''
 }
 return v??''
}
export async function sheets(file){
 if(file.size>25*1024*1024)throw Error('Choose an Excel or CSV file under 25 MB.')
 let tabs=[]
 if(/\.xlsx$/i.test(file.name)){
   const book=new ExcelJS.Workbook()
   await book.xlsx.load(await file.arrayBuffer())
   for(let sheet of book.worksheets){
    if(sheet.state!=='visible')continue
    let data=[]
    sheet.eachRow(r=>{let a=[];r.eachCell((c,i)=>{if(i<=180)a[i-1]=cellValue(c.value)});data.push(Array.from(a,x=>x??''))})
    tabs.push({name:sheet.name,data})
   }
 }else if(/\.(csv|tsv|txt)$/i.test(file.name)){
   let p=Papa.parse(await file.text(),{skipEmptyLines:'greedy',comments:'#',delimitersToGuess:[',','\t',';','|']})
   if(p.errors.some(e=>e.type==='Quotes'))throw Error('Please check quotation marks in the CSV file.')
   tabs=[{name:file.name,data:p.data}]
 }else throw Error('Choose an .xlsx or .csv file. Save legacy .xls files as .xlsx first.')
 tabs=tabs.filter(x=>x.data.length>1&&!(x.name==='Instructions'&&x.data[0][0]==='AL Circle'))
 for(let t of tabs){
  let score=-1,index=0
  for(let i=0;i<Math.min(15,t.data.length);i++){
   let s=Math.max(...Object.keys(fields).map(kind=>Object.values(mapping(t.data[i],kind)).filter(i=>i>=0).length))
   if(s>score){score=s;index=i}
  }
  t.headers=t.data[index].map(String)
  t.rows=t.data.slice(index+1).filter(a=>a.some(v=>String(v).trim()!==''))
  const mt=mapping(t.headers,'traffic'),ma=mapping(t.headers,'articles')
  const mp=mapping(t.headers,'places')
  t.kind=mp.country>=0&&mp.m>=0&&mp.v>=0&&(mp.path>=0||mp.title>=0)?'places':mt.u>=0&&ma.vertical<0?'traffic':'articles'
 }
 if(!tabs.length)throw Error('No worksheet with headers and data found.')
 return tabs
}
function asDate(v,isMonth=false){
 if(v instanceof Date)return isNaN(+v)?'':v.toISOString().slice(0,10)
 if(typeof v==='number'&&v>29000&&v<90000)return new Date(Math.floor(v-25569)*86400000).toISOString().slice(0,10)
 const s=String(v??'').trim()
 let hit=s.match(/^(\d{4})[-/.]?(\d{1,2})(?:[-/.]?(\d{1,2}))?(?:[T ].*)?$/)
 let y,m,d
 if(hit){[,y,m,d]=hit}
 else if((hit=s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})(?: .*)?$/))){[,d,m,y]=hit}
 else if(isMonth&&(hit=s.match(/^(\d{1,2})[-/.](\d{4})$/))){[,m,y]=hit}
 else if(/[a-z]{3}/i.test(s)&&/\d{4}/.test(s)){
   const x=new Date(s)
   if(!isNaN(+x))return x.getFullYear()+'-'+pad(x.getMonth()+1)+'-'+pad(x.getDate())
 }
 if(!d&&!isMonth)return ''
 const iso=y+'-'+pad(m)+'-'+pad(d||1)
 if(!y||+y<2000||+y>2100||isNaN(Date.parse(iso))||new Date(iso).toISOString().slice(0,10)!==iso)return ''
 return iso
}
function num(v,duration=false){
 if(v==null||String(v).trim()==='')return null
 const raw=String(v).trim().replace(/[,\s]/g,'')
 if(duration&&/^\d+(:\d{1,2}){1,2}(\.\d+)?$/.test(raw))return raw.split(':').reduce((a,b)=>a*60+Number(b),0)
 if(duration&&/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+\.?\d*)s)?$/i.test(raw)){
    let [,h,m,s]=raw.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+\.?\d*)s)?$/i);return Number(h||0)*3600+Number(m||0)*60+Number(s||0)
 }
 let n=Number(raw)
 if(!Number.isFinite(n)||n<0||(!duration&&!Number.isSafeInteger(n)))throw Error('Use non-negative numbers for counts and seconds for engagement.')
 return n
}
export function pathOnly(value){
 if(!value)return ''
 try{
  let url=new URL(/^(https?:\/\/|\/)/i.test(value)?value:/^[^/ ]+\.[a-z]{2,}\//i.test(value)?'https://'+value:'/'+value,'https://www.alcircle.com')
  return url.pathname.replace(/\/+$/,'')||'/'
 }catch{return ''}
}
const isPR=x=>/^(pr|pressreleases?|press|mediarelease|newsrelease)$/.test(norm(x))
export function convert(tab,kind,map,fallback='News',now=monthNow()){
 let out=[],issues=[],skipped=0,seen=new Set()
 for(const [i,row] of tab.rows.entries()){
   const get=k=>map[k]!=null&&map[k]>=0?row[map[k]]:null
   const txt=k=>String(get(k)??'').trim()
   try{
     let v=num(get('v')),e=num(get('e'),true),r
     if(kind==='places'){
       const m=asDate(get('m'),true).slice(0,7),country=txt('country'),path=pathOnly(txt('path')),title=txt('title')
       if(!m||!country||v==null||(!path&&!title))throw Error('Use month, country, views and a URL or headline. Only enter zero for a measured zero.')
       if(m>=now){skipped++;continue}
       if(/^(all|total|grand total|all countries|other countries|unknown|other|\(not set\)|\(other\))$/i.test(country)){skipped++;continue}
       const f=txt('format'),format=isPR(f)?'Press Release':!f?'':/^(news|article|story|newsarticle)$/i.test(norm(f))?'News':null
       if(format===null)throw Error('Choose News or Press Release or leave format empty.')
       r={m,country,path,title,v,e,format,vertical:txt('vertical'),type:txt('type')}
     }else if(kind==='traffic'){
       const m=asDate(get('m'),true).slice(0,7),u=num(get('u'))
       if(!m||u==null)throw Error('Month and users are required.')
       if(m>=now){skipped++;continue}
       const country=/^(all|total|grand total|all countries)$/i.test(txt('country'))?'':txt('country')
       r={m,u,v,e,country,region:txt('region'),group:txt('group')||'All'}
     }else{
       const date=asDate(get('date')),vertical=txt('vertical'),title=txt('title'),path=pathOnly(txt('path'))
       if(!date||date>today()||!vertical||(!title&&!path))throw Error('Use a valid publish date, a vertical, and either headline or URL.')
       let t=txt('type'),f=txt('format')
       if(isPR(t)||norm(t)==='news'){f=f||t;t=''}
       const format=isPR(f)?'Press Release':!f?fallback:/^(news|article|story|newsarticle)$/i.test(norm(f))?'News':null
       if(!format)throw Error('Set format to News or Press Release, or change the format mapping.')
       r={date,vertical,title:title||path,path,format,type:t||topic(title),inferred:!t,v,e}
     }
     const key=recordKey(r)
     if(seen.has(key))throw Error(kind==='places'?'Duplicate page, month and country. Combine the views into one row.':kind==='traffic'?'Duplicate month, country and content group. Aggregate each group first.':'Duplicate article URL or date and headline.')
     seen.add(key);out.push(r)
   }catch(err){issues.push('Data row '+(i+1)+' · '+err.message)}
 }
 if(issues.length)throw Error(issues[0]+(issues.length>1?' ('+issues.length+' rows to check)':''))
 if(!out.length)throw Error(skipped?'No complete months with named countries or valid totals found.':'No usable rows found.')
 return {out,skipped}
}
export function recordKey(r){return JSON.stringify(r.m&&r.group==null?[r.m,r.country.toLowerCase(),r.path||'headline:'+r.title.toLowerCase()]:r.m?[r.group.toLowerCase(),r.m,r.country.toLowerCase()]:r.path?[r.path]:[r.date,r.title.toLowerCase()])}
export function combine(prev,next){
 const index=new Map(prev.map(r=>[recordKey(r),r]))
 next.forEach(r=>index.set(recordKey(r),r))
 return [...index.values()]
}
export function csv(rows){
 return '\ufeff'+Papa.unparse(rows,{escapeFormulae:/^[=+@\t\r]|^-[^0-9]/})
}
export function download(name,data,type='text/csv;charset=utf-8'){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([data],{type}));a.download=name
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000)
}
export async function template(){
 const book=new ExcelJS.Workbook()
 const cfg=[['Articles',['Publish date','Headline','URL','Vertical','Format','News type','Views','Avg engagement seconds'],[18,46,45,23,23,26,16,29]],['Traffic',['Month','Country','Region','Users','Views','Avg engagement seconds','Content group'],[17,24,24,18,18,30,25]]]
 cfg.push(['Article countries',['Month','Country','URL','Headline','Views','Avg engagement seconds','Vertical','Format','News type'],[17,24,45,46,16,29,24,23,26]])
 for(let [name,headers,widths] of cfg){
   let ws=book.addWorksheet(name,{views:[{state:'frozen',ySplit:1}]})
   ws.columns=headers.map((header,i)=>({header,width:widths[i]}))
   ws.getRow(1).height=28;ws.getRow(1).eachCell(c=>{c.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF087956'}};c.font={name:'Calibri',color:{argb:'FFFFFFFF'},bold:true,size:12};c.alignment={vertical:'middle',indent:1}})
   ws.getColumn(1).numFmt=name==='Articles'?'yyyy-mm-dd':'yyyy-mm'
   if(name==='Article countries')ws.dataValidations.add('H2:H10001',{type:'list',allowBlank:true,formulae:['"News,Press Release"']})
   if(name==='Articles')ws.dataValidations.add('E2:E10001',{type:'list',allowBlank:true,formulae:['"News,Press Release"']})
 }
 const ws=book.addWorksheet('Instructions')
 ws.getColumn(1).width=24;ws.getColumn(2).width=98
 for(const [i,values] of [
   ['AL Circle','Audience forecast  /  Upload guide'],['Articles','Use one row per story. Supply a publish date, headline or URL, and editorial vertical. Use a URL to match GA4.'],
   ['Format','Choose News or Press Release. Missing news types are inferred from headline keywords.'],
   ['Performance','Use the same observation window for each article, ideally its first seven days. Leave views blank for GA4 matching. Enter 0 only for measured zero views.'],
   ['Traffic','One row per completed calendar month and country. Use YYYY-MM and at least six consecutive months. A 24–36 month history is preferable.'],
   ['Totals','Add one row per month with Country blank for deduplicated site users and total views. Without these rows, country user sums can count visitors more than once.'],
   ['Region','Use the same business region for a given country throughout. Content group is optional and kept separate.'],
   ['Engagement','Use seconds per active user. Leave unknown values blank. The filter excludes low-engagement country-months and individual article rows.'],
   ['Article countries','One row per month, country and article URL or unique headline. Enter monthly views, including measured zeros. Omit missing data and totals.'],
   ['Comparisons','Supply two completed months or more. Use the month when views occurred, regardless of the publication date. Use the same URL across sheets.'],
   ['Details','Include vertical, news type and format here or match them from Articles by URL. Engagement is optional.'],
   ['Upload','Import each tab in turn. Add more rows using Merge. Do not include sample rows or subtotals.']
 ].entries()){
  let r=ws.addRow(values);r.height=i===0?36:48
  r.eachCell((c,j)=>{c.font={bold:j===1||i===0,size:i===0?15:12,color:{argb:i===0?'FFFFFFFF':'FF17392F'}};c.alignment={vertical:'middle',wrapText:true,indent:1};c.fill={type:'pattern',pattern:'solid',fgColor:{argb:i===0?'FF087956':i%2?'FFF1F7F6':'FFFFFFFF'}}})
 }
 download('AL-Circle-forecast-template.xlsx',await book.xlsx.writeBuffer(),'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
}
