'use strict'
const $=s=>document.querySelector(s),main=$('#main')
const esc=x=>String(x).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const enc=encodeURIComponent
const fmt=x=>x==null?'—':Number(x).toLocaleString('en-US',{maximumFractionDigits:8})
const money=x=>x==null?'—':'$'+fmt(x)
const short=x=>new Intl.NumberFormat('en',{notation:'compact',maximumFractionDigits:2}).format(x)
const labels={hub:'Hugging Face',api:'OpenRouter'}
const pages={models:'Models',pricing:'API pricing',publishers:'Publishers',compare:'Compare',history:'History',sources:'Sources'}
let since='',until='',data={},status={},saved=[],key,view,part,query='',filter='',sort,sign,page,selection=[],notice=''
try{saved=JSON.parse(localStorage.getItem('rb1')||'[]');if(!Array.isArray(saved))saved=[]}catch{}
const entries=()=>data[key].rows
const href=(v,k=key,id='')=>'#'+v+'/'+k+'/'+enc(id)
const ext=url=>' target="_blank" rel="noopener noreferrer" href="'+esc(url)+'"'
const original=r=>(key==='hub'?'https://huggingface.co/':'https://openrouter.ai/')+r.id.split('/').map(enc).join('/')
const tag=r=>key+':'+r.id
function star(r){const active=saved.includes(tag(r));return '<button class="star bare '+(active?'active':'')+'" data-star="'+enc(r.id)+'" aria-label="'+(active?'Remove ':'Watch ')+esc(r.name)+'" aria-pressed="'+active+'">'+(active?'★':'☆')+'</button>'}
function identity(r){
 const hue=[...r.org].reduce((a,c)=>a+c.charCodeAt(0)*17,0)%360
 return '<a class="identity" href="'+href('detail',key,r.id)+'"><div class="icon" style="--h:'+hue+'">'+esc(r.org.slice(0,2).toUpperCase())+'</div><span title="'+esc(r.id)+'">'+esc(r.name)+'<small>'+esc(r.org)+'</small></span></a>'
}
function heading(title,sub,extra=''){return '<div class="line"><div><h1>'+esc(title)+'</h1><p>'+esc(sub)+'</p></div>'+extra+'</div>'}
function options(values,selected){return values.map(v=>'<option '+(selected===v?'selected':'')+' value="'+esc(v)+'">'+esc(v)+'</option>').join('')}
function tabs(v){return '<div class="row">'+Object.keys(labels).map(k=>'<a class="pill '+(k===key?'primary':'')+'" href="'+href(v,k)+'">'+labels[k]+'</a>').join('')+'</div>'}
const fields=()=>key==='hub'?{downloads:'Downloads · 30d',likes:'Likes',tag:'Task',day:'Created'}:{input:'Input / 1M',output:'Output / 1M',context:'Context',tag:'Modality',day:'Listed'}
const val=(r,k)=>['input','output'].includes(k)?money(r[k]):['downloads','likes','context'].includes(k)?fmt(r[k]):esc(r[k])
function summary(){
 const rows=entries(),hub=key==='hub',groups=new Map()
 rows.forEach(r=>groups.set(r.org,(groups.get(r.org)||0)+1))
 const stat=(title,value,foot,values,color)=>{const vs=values.sort((a,b)=>b-a).slice(0,12),max=Math.max(1,...vs)
 return '<div class="card">'+title+'<strong>'+value+'</strong><small>'+foot+'</small><div class="bars" aria-hidden="true" style="--color:'+color+'">'+vs.map(v=>'<i style="height:'+v/max*100+'%"></i>').join('')+'</div></div>'}
 const nums=rows.map(r=>hub?r.downloads:r.context).filter(Number.isFinite)
 return '<div class="stats">'+stat(hub?'30-day downloads':'Largest context',short(hub?nums.reduce((a,b)=>a+b,0):Math.max(...nums)),hub?'Across top '+rows.length:'Tokens per request',nums,'#e83950')+stat('Publishers',groups.size,'By listing count',[...groups.values()],'#5266cd')+stat(hub?'Repository likes':'API listings',hub?short(rows.reduce((n,r)=>n+(r.likes||0),0)):rows.length,hub?'Across this sample':'By listing year',hub?rows.map(r=>r.likes):Object.values(rows.reduce((a,r)=>{let y=r.day.slice(0,4);a[y]=(a[y]||0)+1;return a},{})),'#169678')+'</div>'
}
function controls(choices,placeholder){
 return (view==='history'?'<div class="tools"><label>From <input id="since" type="date" value="'+since+'"></label><label>Through <input id="until" type="date" value="'+until+'"></label></div>':'')+'<div class="tools"><input type="search"  id="search" aria-label="Search" placeholder="'+placeholder+'" value="'+esc(query)+'"><select aria-label="Filter" id="filter"><option value="">All '+(view==='history'?'organizations':key==='hub'?'tasks':'modalities')+'</option>'+options([...new Set(choices)].sort(),filter)+'</select><button id="reset">Reset</button><button id="export" class="end">Export JSON ↓</button></div><div id="result"></div>'
}
function subset(){
 const list=view==='history'?data.history:entries()
 return list.filter(r=>{
  if(view==='history'&&((since&&r.date<since)||(until&&r.date>until)))return false
  if(view==='saved'&&!saved.includes(tag(r)))return false
  if(view==='publisher'&&r.org!==part)return false
  return (!filter||filter===(r.organization||r.tag))&&Object.values(r).join(' ').toLowerCase().includes(query.trim().toLowerCase())
 }).sort((a,b)=>{
  let x=a[sort],y=b[sort]
  if(x==null||y==null)return (x==null)-(y==null)
  return sign*(typeof x==='number'?x-y:x.localeCompare(y))||String(a.id).localeCompare(String(b.id))
 })
}
function results(){
 let rows=subset(),slice=rows.slice(page*20,page*20+20)
 const col=(k,name)=>'<button data-sort="'+k+'">'+name+(sort===k?(sign===1?' ↑':' ↓'):' ↕')+'</button>'
 let html=''
 if(!slice.length)html='<div class="empty">No matching records. '+(view==='saved'?'Star a model or switch catalogs.':'Try a different search or filter.')+'</div>'
 else if(view==='history')html=slice.map(r=>'<article class="detail"><small>'+esc(r.date)+' · '+esc(r.organization)+' · '+esc(r.scope)+'</small><h3>'+esc(r.entity+' — '+r.event)+'</h3><p>'+esc(r.detail)+'</p><a'+ext(r.source)+'>Original source ↗</a></article>').join('')
 else{
 const all=Object.keys(fields()),peak=Math.max(...entries().map(r=>r.downloads||0))
 html='<div class="scroll"><table><thead><tr><th></th><th class="rank">#</th><th class="left">'+col('name','Model')+'</th>'+all.map(k=>'<th>'+col(k,fields()[k])+'</th>').join('')+(peak?'<th>Relative volume</th>':'')+'</tr></thead><tbody>'+slice.map((r,i)=>'<tr><td>'+star(r)+'</td><td class="muted rank">'+(page*20+i+1)+'</td><td class="left">'+identity(r)+'</td>'+all.map(k=>'<td>'+(k==='tag'?'<span class="chip">'+val(r,k)+'</span>':val(r,k))+'</td>').join('')+(peak?'<td><div class="track"><div style="width:'+r.downloads/peak*100+'%"></div></div></td>':'')+'</tr>').join('')+'</tbody></table></div>'
 }
 $('#result').innerHTML=html+'<div class="page"><span>'+ (rows.length?page*20+1:0)+'–'+(page*20+slice.length)+' of '+rows.length+'</span><div><button data-shift="-1" '+(!page?'disabled':'')+'>Previous</button> <button data-shift="1" '+((page+1)*20>=rows.length?'disabled':'')+'>Next</button></div></div>'
}
function comparison(){
 const rows=entries()
 const selected=selection.map(id=>rows.find(r=>r.id===id)).filter(Boolean)
 for(const r of rows)if(selected.length<2&&!selected.includes(r))selected.push(r)
 selection=selected.map(r=>r.id)
 return heading('Compare models','Choose two listings from the same catalog.')+tabs('compare')+'<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr))">'+selected.map((r,i)=>'<div class="card"><select data-pick="'+i+'" aria-label="Model '+(i+1)+'">'+options(rows.map(x=>x.id).filter(id=>id!==selection[1-i]).sort(),r.id)+'</select>'+identity(r)+details(r)+'</div>').join('')+'</div>'
}
function details(r){
 return Object.entries({...fields(),...(key==='hub'?{license:'License'}:{})}).map(([k,n])=>'<div class="line"><span class="muted">'+n+'</span><b>'+val(r,k)+'</b></div>').join('')+'<div class="row"><a'+ext(original(r))+'>Source ↗</a><a href="'+href('publisher',key,r.org)+'">Publisher →</a></div>'
}
function stamp(k){return labels[k]+' · '+data[k].at.slice(0,16).replace('T',' ')+' UTC · '+status[k]}
function render(){
 $('#count').textContent=saved.length
 document.querySelector('nav').innerHTML=Object.entries(pages).map(([k,n])=>'<a class="'+(view===k?'on':'')+'" href="'+href(k,k==='pricing'?'api':k==='models'?'hub':key)+'">'+n+'</a>').join('')
 const rows=entries(),hub=key==='hub'
 let html='',table=false
 if(view==='sources'){
 html=heading('Sources & methodology','Each catalog keeps its own identifiers and measurement units.')+'<div class="grid">'+Object.keys(labels).map(k=>'<div class="card"><h3>'+labels[k]+'</h3><small>'+stamp(k)+'</small><p>'+data[k].rows.length+' listings</p><p>'+(k==='hub'?'Top repositories by rolling downloads. Multiple downloads can come from one user. Bars show volume relative to the largest repository.':'USD per million text tokens calculated from listed prompt and completion rates. Other charges and provider overrides may apply. Missing or variable rates show a dash.')+'</p><p><a'+ext(k==='hub'?'https://huggingface.co/docs/hub/models-download-stats':'https://openrouter.ai/api/v1/models')+'>View source ↗</a></p></div>').join('')+'<div class="card"><h3>History</h3><p>Selected historical records with primary links. Dates mark reported events or publications. Catalog dates describe repository creation or listing, which can differ from release dates.</p><p><a href="#history">Browse history →</a></p></div></div><p>Catalog counts may overlap. Publisher names use source namespaces. Summary bars rank the largest values in each group. No trend is inferred. The watchlist stores IDs on this device. Saved IDs outside the current catalog remain stored.</p><p>On the hosted site, each visit requests the latest cached data. If a source fails, the included snapshot stays visible.</p>'
 }else if(view==='compare')html=comparison()
 else if(view==='publishers'){
 const groups=new Map()
 rows.forEach(r=>groups.set(r.org,(groups.get(r.org)||0)+1))
 html=heading('Publishers','Explore model namespaces in each catalog.')+tabs('publishers')+'<div class="grid">'+[...groups].sort((a,b)=>b[1]-a[1]).map(([org,n])=>'<a class="card" href="'+href('publisher',key,org)+'"><h3>'+esc(org)+'</h3><small>'+n+' listings →</small></a>').join('')+'</div>'
 }else if(view==='detail'){
 const r=rows.find(x=>x.id===part)
 html=r?heading(r.name,r.id,star(r))+'<div class="card">'+details(r)+'<button class="primary" data-compare="'+enc(r.id)+'">Compare model</button></div>':heading('Listing unavailable','This ID is outside the current sample.')
 }else if(view==='history'){
 table=true;html=heading('AI history','Selected events from 2008 onward, with original sources.')+controls(data.history.map(x=>x.organization),'Search events, dates or organizations')
 }else{
 table=true
 const home=view==='models'||view==='pricing'
 html=heading(home?(hub?'AI model rankings':'API pricing'):view==='saved'?'Watchlist':part,home?(hub?'Top '+rows.length+' repositories by downloads in the last 30 days.':'Compare token prices in USD across '+rows.length+' listings.'):view==='saved'?'Saved on this device.':'Listings in '+labels[key],'<a href="#sources" class="muted source"><i class="badge"></i>'+stamp(key)+'</a>')+(home?summary():view==='saved'?tabs('saved'):'')+controls(rows.map(r=>r.tag),'Search models and publishers')
 }
 document.title=(pages[view]||part||'Watchlist')+' · RedBrowser'
 main.innerHTML=(notice?'<p class="warning">'+notice+'</p>':'')+html
 if(table)results()
}
function route(){
 const [v,k,id]=location.hash.slice(1).split('/')
 view=Object.hasOwn(pages,v)||['detail','saved','publisher'].includes(v)?v:'models'
 key=view==='pricing'||(view!=='models'&&k==='api')?'api':'hub'
 try{part=decodeURIComponent(id||'')}catch{part=''}
 query=filter=since=until='';page=0;sort=view==='history'?'date':key==='hub'?'downloads':'day';sign=-1
 render();window.scrollTo(0,0)
}
main.oninput=e=>{if(e.target.id==='search'){query=e.target.value;page=0;results()}}
main.onchange=e=>{
 if(e.target.id==='since'||e.target.id==='until'){since=$('#since').value;until=$('#until').value;page=0;results()}
 if(e.target.id==='filter'){filter=e.target.value;page=0;results()}
 if(e.target.hasAttribute('data-pick')){selection[e.target.dataset.pick]=e.target.value;render()}
}
main.onclick=e=>{
 const b=e.target.closest('button');if(!b)return
 const d=b.dataset
 if(d.star){
  const id=key+':'+decodeURIComponent(d.star)
  saved=saved.includes(id)?saved.filter(x=>x!==id):saved.concat(id)
  try{localStorage.setItem('rb1',JSON.stringify(saved))}catch{notice='Storage unavailable. Changes will last until reload.'}
  if(view==='saved'&&page*20>=subset().length)page=Math.max(0,page-1)
  render()
 }else if(d.compare){selection=[decodeURIComponent(d.compare)];location.hash=href('compare')}
 else if(d.sort){sign=sort===d.sort?-sign:['name','tag','input','output'].includes(d.sort)?1:-1;sort=d.sort;page=0;results()}
 else if(d.shift){page+=Number(d.shift);results();$('.tools').scrollIntoView()}
 else if(b.id==='reset')route()
 else if(b.id==='export'){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({source:view==='history'?'curated':labels[key],retrieved:view==='history'?null:data[key].at,records:subset()},null,2)],{type:'application/json'}));a.download='redbrowser-'+view+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
 }
}
async function start(){
 for(const k of ['hub','api','history']){
  data[k]=window.embedded?.[k]||await fetch(k+'.json').then(r=>r.json());status[k]='snapshot'
 }
 window.onhashchange=route;route()
 if(window.embedded)return
 await Promise.all(['hub','api'].map(async k=>{
  try{
   const res=await fetch('/api/catalog?source='+k,{signal:AbortSignal.timeout(16000)})
   if(!res.ok)throw Error()
   const fresh=await res.json()
   if(!Array.isArray(fresh.rows)||fresh.rows.length<data[k].rows.length*.8||!(fresh.at>=data[k].at))throw Error()
   data[k]=fresh;status[k]='API'
  }catch{status[k]='fallback snapshot'}
 }))
 const focus=document.activeElement
 const cursor=focus?.selectionStart
 page=Math.min(page,Math.max(0,Math.ceil(subset().length/20)-1))
 render()
 if(focus?.id==='search'){$('#search').focus({preventScroll:true});$('#search').setSelectionRange(cursor,cursor)}
}
start().catch(()=>{main.innerHTML='<p class="warning">The catalog could not load. Reload to retry.</p>'})
