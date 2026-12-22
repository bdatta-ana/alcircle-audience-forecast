export const sum=a=>a.reduce((s,v)=>s+v,0)
export const mean=a=>a.length?sum(a)/a.length:0
export function median(a){let b=[...a].sort((a,b)=>a-b);return b.length?(b[Math.floor((b.length-1)/2)]+b[Math.floor(b.length/2)])/2:0}
export function groupBy(rows,key){
  const map=new Map()
  for(let r of rows){const k=typeof key==="string"?r[key]:key(r);if(!map.has(k))map.set(k,[]);map.get(k).push(r)}
  return map
}
export const pad=n=>String(n).padStart(2,'0')
export const monthNow=()=>{const d=new Date();return d.getFullYear()+'-'+pad(d.getMonth()+1)}
export function shift(m,i){const [y,mo]=m.split('-').map(Number);return new Date(Date.UTC(y,mo-1+i,1)).toISOString().slice(0,7)}
export const datePlus=(date,n)=>new Date(Date.parse(date+'T00:00:00Z')+n*86400000).toISOString().slice(0,10)
export const today=()=>{let d=new Date();return monthNow()+'-'+pad(d.getDate())}
export const pct=(v,b)=>b>0?(v/b-1)*100:null
export const weightedSum=(rows,k)=>rows.length&&rows.every(x=>Number.isFinite(x[k]))?sum(rows.map(x=>x[k])):null

// A damped robust local trend, with a seasonal comparison for long series.
// Validation uses only observations strictly earlier than each target month.
function estimate(a,h){
  const tail=a.slice(-6),n=tail.length,level=.55*tail[n-1]+.3*tail[n-2]+.15*tail[n-3]
  let slopes=[]
  for(let i=0;i<n-1;i++)for(let j=i+1;j<n;j++)slopes.push((tail[j]-tail[i])/(j-i))
  const slope=Math.max(-level*.15,Math.min(level*.15,median(slopes)))
  let base=level+slope*(.55+(h===2?1.36:.8))
  if(a.length>=24){
    const seasonal=a[a.length-12+h-1],local=mean(a.slice(-15,-12))
    if(local>0)base=.75*base+.25*seasonal*Math.min(1.6,Math.max(.4,mean(a.slice(-3))/local))
  }
  return Math.max(0,Math.round(base))
}
export function predict(history,key,h){
  const seq=[]
  for(let i=history.length-1;i>=0;i--){
    const r=history[i]
    if(!Number.isFinite(r[key])||(i<history.length-1&&shift(r.m,1)!==history[i+1].m))break
    seq.unshift(r[key])
  }
  if(seq.length<6)return null
  const n=seq.length,point=estimate(seq,h),errors=[],obs=[],naive=[]
  for(let i=Math.max(6,n-12-h+1);i<=n-h;i++){
    let actual=seq[i+h-1]
    errors.push(Math.abs(estimate(seq.slice(0,i),h)-actual))
    naive.push(Math.abs(seq[i-1]-actual));obs.push(actual)
  }
  let dev=errors.length>=4?[...errors].sort((x,y)=>x-y)[Math.ceil(errors.length*.8)-1]:null
  return {point,steps:h===2?[estimate(seq,1),point]:[point],n,last:seq[n-1],change:pct(point,seq[n-1]),delta:point-seq[n-1],dev,
    low:dev==null?null:Math.max(0,point-dev),high:dev==null?null:point+dev,tests:obs.length,
    error:sum(obs)>0?100*sum(errors)/sum(obs):null,naive:sum(obs)>0?100*sum(naive)/sum(obs):null}
}
export function chosenCountries(opts){
 return opts.countries??(opts.country?[opts.country]:[])
}
export function countryTest(opts){
 const names=new Set(chosenCountries(opts).map(x=>x.toLowerCase()))
 return names.size?r=>names.has(r.country?.toLowerCase()):()=>true
}
export function trafficReport(rows,opts,now=monthNow()){
  const complete=rows.filter(x=>x.m<now),groups=[...new Set(complete.map(r=>r.group))]
  const selected=groups.includes(opts.group)?opts.group:groups[0]
  const picked=chosenCountries(opts),inSelection=countryTest(opts)
  const input=complete.filter(r=>r.group===selected&&inSelection(r))
  const months=[...groupBy(input,'m')].sort((a,b)=>a[0].localeCompare(b[0]))
  const last=months.at(-1)?.[0],h=last===shift(now,-1)?2:1,target=last?shift(last,h):shift(now,1)
  const summary=[],kept=[],removed=[],eligible=[],raw=[],ex=opts.filter?opts.threshold:0
  for(const [m,b] of months){
    const details=b.filter(r=>r.country),total=b.find(r=>!r.country)
    const valid=details.filter(r=>r.e==null||r.e>=ex),bad=details.filter(r=>r.e!=null&&r.e<ex)
    raw.push(...details);eligible.push(...details.filter(r=>r.e!=null));kept.push(...valid);removed.push(...bad)
    const rawUsers=weightedSum(details,'u'),rawViews=weightedSum(details,'v'),loss=sum(bad.map(r=>r.u)),lossV=weightedSum(bad,'v')
    const ru=total?.u??rawUsers,rv=total?.v??rawViews
    let u=ru,v=rv
    if(bad.length){
      u=!valid.length?null:Math.round(ru*(1-loss/(rawUsers||1)))
      v=rawViews==null||!valid.length?null:Math.max(0,rv-lossV)
    }
    // Omitted countries must not masquerade as falling traffic in a combined forecast.
    const missing=picked.length>1&&details.length<picked.length
    if(missing){u=null;v=null}
    summary.push({m,u,v,ru,rv,loss,lossV,rawUsers,missing,flagged:bad.length,details:details.length,estimated:!total&&picked.length!==1,filtered:!!bad.length})
  }
  const geo=key=>{
    let tracked=[],skipped=[]
    for(let [name,series] of groupBy(raw,key)){
      if(!name||name==='(not set)'||name==='(other)'||/^(Other countries|Other|Unknown)$/i.test(name))continue
      const clean=series.filter(r=>r.e==null||r.e>=ex)
      const hist=[...groupBy(clean,'m')].map(([m,rs])=>({m,u:weightedSum(rs,'u')}))
      const result=hist.at(-1)?.m===last?predict(hist,'u',h):null
      if(!result){skipped.push(name);continue}
      tracked.push({name,region:series.at(-1).region,hist,...result})
    }
    tracked.sort((a,b)=>a.delta-b.delta)
    return {tracked,skipped,down:tracked.filter(r=>r.delta<0)}
  }
  const countries=geo('country'),regions=geo('region')
  return {groups,selected,last,target,h,raw,kept,removed,eligible,summary,countries,regions,
    u:predict(summary,'u',h),v:predict(summary,'v',h),partial:rows.length-complete.length,estimated:summary.some(r=>r.estimated),
    current:summary.at(-1),stale:last&&h===1}
}
export function topic(title){
 const rules=[
  ['Prices & markets',/price|premium|lme\b|shfe|benchmark|settlement|quotation/i],
  ['Policy & trade',/tariff|trade|export|import|duty|cbam|policy|duties|sanction|quota/i],
  ['Projects & capacity',/capacity|expan|smelter|commission|investment|invests|plant|facility|refinery/i],
  ['Sustainability',/sustainab|decarb|carbon|recycl|emission|green |renewable/i],
  ['Earnings & results',/profit|ebitda|revenue|earnings|result|quarter|financial/i],
  ['Technology',/technolog|automation|digital|innovation|patent|invention/i],
  ['Market outlook',/outlook|forecast|demand|supply|projection/i],
  ['Company updates',/appoint|acqui|merger|partner|agreement|contract|launch/i]
 ];return rules.find(([,r])=>r.test(title))?.[0]||'Unclassified'
}
export function editorial(articles,opts){
  const relevant=articles.filter(a=>opts.format==='All'||a.format===opts.format)
  const pending=relevant.filter(a=>a.v==null)
  const omitted=relevant.filter(a=>a.v!=null&&opts.filter&&a.e!=null&&a.e<opts.threshold)
  const stories=relevant.filter(a=>a.v!=null&&(!opts.filter||a.e==null||a.e>=opts.threshold)).sort((a,b)=>b.v-a.v)
  const typical=median(stories.map(x=>x.v))
  const baselines=new Map([...groupBy(stories,'format')].map(([k,a])=>[k,median(a.map(x=>x.v))]))
  function rank(field){
    const rows=[]
    for(const [name,items] of groupBy(stories,field)){
      const n=items.length,med=median(items.map(x=>x.v)),total=sum(items.map(x=>x.v)),ratios=items.filter(x=>baselines.get(x.format)>0).map(x=>x.v/baselines.get(x.format))
      const lift=ratios.length?(median(ratios)-1)*100:null
      const action=n<5||ratios.length<5||name==='Unclassified'?'Test':lift>=15?'Expand':lift<=-15?'Rework':'Maintain'
      rows.push({name,n,med,total,lift,action,items,best:items[0],expected:Math.round((med*n+typical*4)/(n+4))})
    }
    return rows.sort((a,b)=>b.med-a.med||b.n-a.n)
  }
  return {stories,omitted,pending,typical,types:rank('type'),verticals:rank('vertical'),formats:rank('format'),baselines}
}
