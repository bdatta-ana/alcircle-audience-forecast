import {pad,shift,monthNow,topic} from './model.js'
export function sample(){
  const now=monthNow(),traffic=[],articles=[]
  let seed=883
  const rnd=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296)
  const markets=[
    ['India','South Asia',52990,1],['United States','North America',23710,1],['China','East Asia',18160,-.051],
    ['United Kingdom','Europe',11220,-.037],['Germany','Europe',8840,-.036],['Australia','Oceania',6510,-.04],
    ['Canada','North America',6380,1],['United Arab Emirates','Middle East',5400,1],['Singapore','Southeast Asia',5040,1],
    ['Brazil','South America',4550,-.032],['Japan','East Asia',3050,-.018],['France','Europe',2960,1],
    ['Vietnam','Southeast Asia',2530,1],['Indonesia','Southeast Asia',2300,1],['South Korea','East Asia',2040,1],
    ['Italy','Europe',1770,1],['Hong Kong','East Asia',5700,0],['Sweden','Europe',1650,1],
    ['Netherlands','Europe',1560,1],['Other countries','Other',2550,0]]
  const users=[96,102,99,104,113,108,119,114,124,128,119,132,129,140,136,146,132,143,152,139,154,145,160,169,159,171]
  const views=[202,226,203,214,246,227,250,265,237,269,258,276,281,306,289,321,287,316,303,329,320,338,354,345,376,384]
  for(let i=0;i<users.length;i++){
    const m=shift(now,i-users.length)
    let total=users[i]*1000+Math.round(rnd()*1600),vu=views[i]*1000+Math.round(rnd()*1900)
    let weights=markets.map(([c,r,b,d])=>d<0?b*(1+d*(i-25)+.035*(rnd()-.5)):b*(.86+.27*rnd()))
    let negSum=weights.reduce((s,w,j)=>s+(markets[j][3]<0?w:0),0)
    let posSum=weights.reduce((s,w,j)=>s+(markets[j][3]>0?w:0),0)
    let leftU=total,leftV=vu
    const records=markets.map(([country,region,b,d],j)=>{
      const u=Math.round(d===0?b*(.68+.55*rnd()):d<0?weights[j]*Math.min(1,users[i]/146):(total-negSum*Math.min(1,users[i]/146))*weights[j]/posSum)
      const v=Math.round(u*(d===0?1.02:vu/total*(.95+.1*rnd())))
      if(d!==0){leftU-=u;leftV-=v}
      return {m,country,region,u,v,group:'All',e:d===0?+(1+3.5*rnd()).toFixed(1):Math.round(18+75*rnd())}
    })
    records[0].u+=leftU;records[0].v+=leftV
    traffic.push(...records)
    traffic.push({m,country:'',region:'',u:records.reduce((s,r)=>s+r.u,0),v:records.reduce((s,r)=>s+r.v,0),e:null,group:'All'})
  }
  const verticals=[['Primary aluminium',1.04],['Recycling',1.46],['Downstream',1.35],['Alumina',.89],['Bauxite',.78],['End users',.71],['Technology',1.05]]
  const topics=[
   ['Prices & markets',1.64,'Regional premiums shift as buyers review contracts'],
   ['Policy & trade',1.32,'New import rules put supplier terms in focus'],
   ['Projects & capacity',1.1,'Capacity expansion moves into its next phase'],
   ['Market outlook',1.26,'Demand outlook for the next quarter'],
   ['Sustainability',.8,'Producers report progress on emissions targets'],
   ['Company updates',.68,'Industry partners agree on a new supply programme'],
   ['Technology',.86,'New monitoring tools cut waste on production lines']]
  for(let i=0;i<258;i++){
    const [vertical,w]=verticals[i%7],[type,p,headline]=topics[Math.floor(rnd()*7)],format=i%4===0?'Press Release':'News'
    const date=shift(now,-1-Math.floor(i/43))+'-'+pad(1+i%27)
    const market=markets[Math.floor(rnd()*16)][0]
    articles.push({date,vertical,type,format,title:headline+' in '+market+' · '+vertical,path:'',v:Math.round((format==='News'?1210:620)*p*w*(.59+.84*rnd())),e:Math.round(22+rnd()*93),inferred:false})
  }
  // Synthetic page traffic by observation month. Keep the original demo totals and seven-day scores.
  const places=[]
  for(const [i,a] of articles.entries()){
    a.path='/news/example-'+(i+1)
    const base=markets.slice(0,16).map((m,j)=>m[2]*(.4+rnd()*1.2)*(1+((i+j)%5===0?1:0)))
    for(let k=6;k>0;k--){
      const m=shift(now,-k)
      if(m<a.date.slice(0,7))continue
      const age=Number(a.date.slice(0,4))*12+Number(a.date.slice(5,7))-Number(m.slice(0,4))*12-Number(m.slice(5))
      const factor=1/(1+Math.abs(age)*.75)
      for(const [j,weight] of base.entries()){
        const d=[1.16,1.09,.66,.79,.63,1.36,.8,1.23,1.42,.81,1.18,1.08,1.3,.77,1.15,.75][j]
        const v=Math.round(a.v*factor*weight/170000*(.5+rnd())*(k===1?d:1))
        places.push({m,country:markets[j][0],path:a.path,v,e:a.e})
      }
    }
  }
  // Historic demo pages let people try comparisons across three calendar years.
  for(let k=26;k>=7;k--){
    const m=shift(now,-k)
    for(let i=0;i<7;i++){
      const [type,_,title]=topics[i]
      const vertical=verticals[i][0]
      for(const [country,,size] of markets.slice(0,16)){
        places.push({m,country,path:'/news/archive-'+i,title,vertical,type,format:i===4?'Press Release':'News',e:38,v:Math.round(size*(.075+rnd()*.11)*(1-k*.012))})
      }
    }
  }
  return {traffic,articles,places,demo:true,source:'Sample data',sheet:'Example articles',notes:[]}
}
