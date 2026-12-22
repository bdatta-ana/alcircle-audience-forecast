import {shift} from './model.js'
export const fmt=n=>n==null||!Number.isFinite(n)?'—':Math.round(n).toLocaleString('en-US')
export const compact=n=>n==null?'—':n>=1e6?(n/1e6).toFixed(2).replace(/\.?0+$/,'')+'M':n>=1000?(n/1000).toFixed(1).replace('.0','')+'k':fmt(n)
export const month=(m,mode='short')=>m?new Date(m+'-01T00:00:00Z').toLocaleDateString('en-GB',{month:mode==='mini'?'short':mode,year:mode==='mini'?undefined:'numeric',timeZone:'UTC'}):'—'
export const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
function curve(pts){
 if(!pts.length)return ''
 let path='M'+pts[0].join(',')
 for(let i=1;i<pts.length;i++){
  let p=pts[i-1],q=pts[i],dx=(q[0]-p[0])/3
  const slope=k=>{
   let b=pts[k],a=pts[k-1],c=pts[k+1]
   if(!a)return (c[1]-b[1])/(c[0]-b[0])
   if(!c)return (b[1]-a[1])/(b[0]-a[0])
   let l=(b[1]-a[1])/(b[0]-a[0]),r=(c[1]-b[1])/(c[0]-b[0])
   return l*r<=0?0:2*l*r/(l+r)
  }
  path+=' C'+[p[0]+dx,p[1]+dx*slope(i-1),q[0]-dx,q[1]-dx*slope(i),...q].join(' ')
 }
 return path
}
export function spark(a,key,color){
 const data=a.filter(Number.isFinite).slice(-13)
 if(data.length<2)return ''
 let min=Math.min(...data),span=Math.max(...data)-min||1
 let path=curve(data.map((y,i)=>[100*i/(data.length-1),35-(y-min)*30/span]))
 return '<svg class="spark" viewBox="0 0 100 45" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="mini'+key+'" x1="0" x2="0" y1="0" y2="1"><stop stop-color="'+color+'" stop-opacity=".22"/><stop offset="1" stop-color="'+color+'" stop-opacity=".01"/></linearGradient></defs><path d="'+path+' L100 45 H0 Z" fill="url(#mini'+key+')"/><path d="'+path+'" fill="none" stroke="'+color+'" stroke-width="2.1" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>'
}
export function drawChart(el,t,key,period){
 if(!el)return
 const r=t[key],W=el.clientWidth,H=el.clientHeight
 if(!r||!W||!H)return
 const sm=W<520,history=t.summary.slice(-Math.min(r.n,period)),n=history.length
 const data=history.map(x=>({m:x.m,value:x[key]})).concat(r.steps.map((value,i)=>({m:shift(t.last,i+1),value})))
 const values=data.map(x=>x.value),lo=Math.min(...values,r.low??Infinity),hi=Math.max(...values,r.high??0)
 const diff=Math.max(hi-lo,hi*.15,5),raw=diff/4,pow=10**Math.floor(Math.log10(raw))
 const step=Math.max(1,[1,1.5,2,2.5,3,4,5,6,7,8,9,10].find(x=>x>=raw/pow)*pow)
 const floor=Math.max(0,Math.floor((lo-.08*diff)/step)*step),ceil=Math.ceil((hi+.1*diff)/step)*step
 const left=Math.max(39,compact(ceil).length*8+11),right=W-(sm?24:38),base=H-32,top=34
 const x=i=>left+i*(right-left)/(values.length-1),y=v=>base-(v-floor)*(base-top)/(ceil-floor)
 const real=values.slice(0,n).map((v,i)=>[x(i),y(v)]),future=values.slice(n-1).map((v,i)=>[x(n-1+i),y(v)])
 const X=x(n-1),Y=y(r.point)
 let grid=''
 for(let v=floor;v<=ceil+.1;v+=step)grid+='<line x1="'+left+'" y1="'+y(v)+'" x2="'+right+'" y2="'+y(v)+'" stroke="#dee6eb" stroke-dasharray="4 4"/><text x="'+(left-11)+'" text-anchor="end" y="'+(y(v)+4)+'">'+compact(v)+'</text>'
 let skip=Math.ceil(data.length/(sm?7:Math.max(8,Math.floor(W/44))))
 const ending=data.length-1
 let labels=data.map(({m},i)=>i===ending||(i%skip===0&&i<=ending-skip)?'<text text-anchor="middle" class="'+(i>=n?'fc':'')+'" x="'+x(i)+'" y="'+(H-7)+'">'+month(m,'mini')+'</text>':'').join('')
 let band=''
 if(r.dev!=null){
   const points=future.map(([x,Y],i)=>[x,y(r.steps[i-1]+r.dev*Math.sqrt(i/t.h))])
   const down=future.map(([x,Y],i)=>[x,y(Math.max(0,r.steps[i-1]-r.dev*Math.sqrt(i/t.h)))])
   points[0]=down[0]=real.at(-1)
   band='<polygon points="'+[...points,...down.reverse()].map(p=>p.join(',')).join(' ')+'" fill="#e6e0fc" opacity=".86"/>'
 }
 let labelW=Math.max(63,fmt(r.point).length*8.5+17),labelX=Math.min(W-labelW-2,right-labelW/2),labelY=Math.max(2,Math.min(Y-39,y(r.high??r.point)-14))
 el.innerHTML='<svg role="img" aria-label="Monthly '+(key==='u'?'users':'views')+' through '+month(t.target)+'" viewBox="0 0 '+W+' '+H+'">'+
 '<defs><linearGradient id="f" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#00ad83" stop-opacity=".19"/><stop offset="1" stop-color="#00ad83" stop-opacity=".01"/></linearGradient></defs>'+
 '<rect x="'+X+'" y="24" width="'+(right-X)+'" height="'+(base-24)+'" fill="#faf9ff"/>'+grid+labels+
 '<path d="'+curve(real)+' L'+X+' '+base+' H'+left+' Z" fill="url(#f)"/><path d="'+curve(real)+'" stroke="#009a76" stroke-width="3" fill="none"/>'+
 '<line x1="'+X+'" x2="'+X+'" y1="23" y2="'+base+'" stroke="#bab3de" stroke-dasharray="4 4"/>'+band+
 '<path d="'+curve(future)+'" stroke="#7656dc" fill="none" stroke-dasharray="6 6" stroke-linecap="round" stroke-width="3"/>'+
 '<circle cx="'+X+'" cy="'+real.at(-1)[1]+'" r="4.8" fill="#009a76" stroke="white" stroke-width="2"/><circle cx="'+right+'" cy="'+Y+'" r="9" fill="#7557d7" opacity=".16"/><circle cx="'+right+'" cy="'+Y+'" r="5.2" fill="#7656dc" stroke="white" stroke-width="2"/>'+
 '<rect x="'+labelX+'" y="'+labelY+'" width="'+labelW+'" height="25" rx="6" fill="#7656d6"/><text x="'+(labelX+labelW/2)+'" y="'+(labelY+17)+'" text-anchor="middle" class="valueLabel">'+fmt(r.point)+'</text>'+
 '<g id="trace" visibility="hidden"><line y1="18" y2="'+base+'" stroke="#82908d" stroke-dasharray="3 3"/><circle r="5" stroke="white" stroke-width="2"/></g></svg><div class="tooltip" hidden></div>'
 const tip=el.querySelector('.tooltip'),trace=el.querySelector('#trace')
 let idx=ending
 function show(i){
   idx=Math.max(0,Math.min(ending,i));let d=data[idx]
   tip.hidden=false
   tip.innerHTML=month(d.m)+' · '+(idx>=n?'Forecast':'History')+'<br><b>'+fmt(d.value)+'</b> '+(key==='u'?'users':'views')+(idx===ending&&r.dev!=null?'<br>Range '+fmt(r.low)+' – '+fmt(r.high):'')
   tip.style.left=Math.max(1,Math.min(W-tip.offsetWidth-2,x(idx)+(idx>=data.length/2?-tip.offsetWidth-12:12)))+'px'
   tip.style.top=Math.min(H-tip.offsetHeight-12,Math.max(5,y(d.value)-22))+'px'
   trace.setAttribute('transform','translate('+x(idx)+' 0)');trace.setAttribute('visibility','visible')
   trace.lastElementChild.setAttribute('cy',y(d.value));trace.lastElementChild.setAttribute('fill',idx>=n?'#7656dc':'#009a76')
 }
 el.onpointermove=el.onpointerdown=e=>show(Math.round((e.clientX-el.getBoundingClientRect().left-left)/(right-left)*ending))
 el.onpointerleave=el.onblur=()=>{tip.hidden=true;trace.setAttribute('visibility','hidden')}
 el.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();show(idx+(e.key==='ArrowRight'?1:-1))}}
}
