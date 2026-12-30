'use strict'
const $=q=>document.querySelector(q)
const key=$('main').dataset.section,health=key==='health'
const base=health?'https://clinicaltrials.gov/study/':'https://arxiv.org/abs/'
const source=health?'ClinicalTrials.gov':'arXiv · cs.RO'
const field=health?'All statuses':'All primary categories'
const storage='rb-'+key
let rows=[],saved=new Set(),only=false,time='',mode='',message=''
try{saved=new Set(JSON.parse(localStorage.getItem(storage)||'[]'))}catch{}
$('#heading').textContent=health?'Clinical trial updates':'Robotics research'
$('#intro').textContent=health?'Latest registry updates by posting date. Recruitment status comes from the registry.':'Recent submissions tagged cs.RO, including cross-listed papers. Preprints may be unreviewed.'
$('input').placeholder=health?'Search by study, sponsor or NCT ID':'Search by paper, author or arXiv ID'
function node(tag,text,parent){
 const el=document.createElement(tag);el.textContent=text;parent.append(el);return el
}
function matching(){
 const q=$('input').value.trim().toLowerCase(),group=$('select').value
 return rows.filter(r=>(!only||saved.has(r.id))&&(!group||group===r.group)&&Object.values(r).join(' ').toLowerCase().includes(q))
}
function render(){
 const list=$('#list'),matches=matching()
 list.replaceChildren()
 $('#saved').textContent=(only?'Show all':'☆ Saved')+' ('+rows.filter(r=>saved.has(r.id)).length+')'
 $('#status').textContent=source+' · '+matches.length+' of '+rows.length+' · '+time+' UTC · '+mode+message
 if(!matches.length)node('p','No matching records in this selection.',list)
 for(const r of matches){
  const item=node('article','',list),yes=saved.has(r.id),star=node('button',yes?'★':'☆',item)
  star.className='star bare'+(yes?' active':'')
  star.setAttribute('aria-label',(yes?'Remove ':'Save ')+r.id)
  star.onclick=()=>{
   if(yes)saved.delete(r.id);else saved.add(r.id)
   try{localStorage.setItem(storage,JSON.stringify([...saved]))}catch{message=' · Changes saved for this session only'}
   render()
  }
  const block=node('div','',item),link=node('a',r.title+' ↗',node('h3','',block))
  link.href=base+encodeURIComponent(r.id);link.target='_blank';link.rel='noopener noreferrer'
  node('p',r.by,block);node('small',[r.id,r.group,r.note].join(' · '),block)
  node('time',r.date,item)
 }
}
function use(data,label){
 if(!Array.isArray(data.rows)||!data.rows.length||!data.at)throw Error()
 rows=data.rows;time=data.at.slice(0,16).replace('T',' ');mode=label
 const select=$('select'),current=select.value
 select.replaceChildren(new Option(field,''))
 for(const g of [...new Set(rows.map(r=>r.group))].sort())select.add(new Option(g,g,false,g===current))
 render()
}
$('input').oninput=$('select').onchange=render
$('#saved').onclick=()=>{only=!only;render()}
$('#reset').onclick=()=>{only=false;$('input').value=$('select').value='';render()}
$('#export').onclick=()=>{
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([JSON.stringify({source,utc:time,records:matching()},null,2)],{type:'application/json'}))
 a.download=key+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
async function load(){
 for(const [url,label] of [['/'+key+'.json','snapshot'],['/api/catalog?source='+key,'API']]){
  try{
   const response=await fetch(url,{signal:AbortSignal.timeout(18000)})
   if(!response.ok)throw Error()
   use(await response.json(),label)
  }catch{
   if(rows.length){mode='fallback snapshot';render()}
   else $('#status').textContent='Data unavailable. Reload to retry.'
  }
 }
}
load()
