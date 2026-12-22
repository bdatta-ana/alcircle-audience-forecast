import {escape as esc} from './charts.js'
import {countryLabel} from './markets.js'

export function countryPicker(opts,icon){
 const selected=opts.countries.length
 return `<button class="btn countryTrigger${selected?' picked':''}" aria-label="Filter by country" aria-haspopup="dialog" data-act="countries" title="${esc(countryLabel(opts))}">${icon('Globe',17)}<span>${esc(countryLabel(opts,true))}</span><svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6l4 4 4-4" stroke="currentColor" stroke-width="1.6" fill="none" stroke-linecap="round"/></svg></button>`
}
export function countryChips(opts,icon,link){
 if(!opts.countries.length)return ''
 return `<div class="row wraprow activeCountries">${opts.countries.slice(0,6).map((name,i)=>`<button class="chip" data-act="removeCountry:${i}" aria-label="Remove ${esc(name)}">${esc(name)}<span aria-hidden="true">×</span></button>`).join('')}${opts.countries.length>6?link('countries','+'+(opts.countries.length-6)+' more'):''}${link('clearCountry','Clear filter')}</div>`
}
export function chooseCountries(list,opts,ui,apply){
 const {show,btn,place}=ui
 const checked=new Set(opts.countries)
 show('Filter by country',`<input type="search" id="findCountry" aria-label="Search countries" placeholder="Search countries" autocomplete="off">
 <div class="between pickTools"><strong id="pickCount" role="status"></strong><div class="row"><button type="button" class="link" id="addVisible">Select all</button><button type="button" class="link" id="resetPick">Clear</button></div></div>
 <div class="countryGrid">${list.map((name,i)=>`<label><input type="checkbox" value="${i}" ${checked.has(name)?'checked':''}>${place(name)}</label>`).join('')}<p id="noCountries" hidden>No matching countries.</p></div>
 <small>Choose one or more countries. Clear the selection to see all countries.</small>`,btn('close','Cancel')+'<button class="btn primary" id="applyPick">Apply filter</button>')
 const el=id=>document.getElementById(id)
 const boxes=[...document.querySelectorAll('.countryGrid input')]
 function update(){
  const q=el('findCountry').value.toLowerCase().trim()
  for(const [i,box] of boxes.entries())box.parentElement.hidden=!list[i].toLowerCase().includes(q)
  const count=boxes.filter(x=>x.checked).length
  el('pickCount').textContent=count?count+' selected':'All countries'
  el('addVisible').textContent=q?'Select matches':'Select all'
  el('noCountries').hidden=boxes.some(box=>!box.parentElement.hidden)
 }
 boxes.forEach(box=>box.onchange=update)
 el('findCountry').oninput=update
 el('addVisible').onclick=()=>{boxes.forEach(box=>{if(!box.parentElement.hidden)box.checked=true});update()}
 el('resetPick').onclick=()=>{boxes.forEach(box=>box.checked=false);el('findCountry').value='';update()}
 el('applyPick').onclick=()=>{
   const picked=list.filter((_,i)=>boxes[i].checked)
   apply(picked.length===list.length?[]:picked)
 }
 update()
 el('findCountry').focus()
}
