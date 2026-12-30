import {$,api,db,toast,refresh,store} from './System.js'

let ownerCode=''

document.querySelectorAll('select[name=rank]').forEach(s=>Object.values(db.ranks).flat().forEach(r=>s.add(new Option(r,r,r==='عضوة عادية',r==='عضوة عادية'))))

const chevron='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>'
const tick='<i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg></i>'

function fancy(select){
const label=select.closest('form').querySelector('h3')?.textContent||''
const btn=document.createElement('button')
btn.type='button'
btn.className='pickbtn'
btn.setAttribute('aria-haspopup','listbox')
btn.setAttribute('aria-expanded','false')
const sync=()=>{
btn.innerHTML=''
const span=document.createElement('span')
span.textContent=select.selectedOptions[0]?.textContent||''
btn.append(span)
btn.insertAdjacentHTML('beforeend',chevron)
}
select.classList.add('native')
select.tabIndex=-1
select.after(btn)
sync()
select.form.addEventListener('reset',()=>setTimeout(sync))
btn.onclick=()=>{
const ov=document.createElement('div')
ov.className='pickov'
const sheet=document.createElement('div')
sheet.className='picksheet'
sheet.setAttribute('role','listbox')
sheet.innerHTML='<div class="pickgrip"></div>'
const title=document.createElement('div')
title.className='picktitle'
title.textContent=label
sheet.append(title)
const close=()=>{
btn.setAttribute('aria-expanded','false')
ov.classList.remove('open')
removeEventListener('keydown',key)
setTimeout(()=>ov.remove(),420)
btn.focus()
}
const key=e=>{if(e.key==='Escape')close()}
for(const o of select.options){
const row=document.createElement('button')
row.type='button'
row.className='pickopt'
row.setAttribute('role','option')
row.setAttribute('aria-selected',String(o.value===select.value))
const t=document.createElement('span')
t.textContent=o.textContent
row.append(t)
row.insertAdjacentHTML('beforeend',tick)
row.onclick=()=>{
select.value=o.value
select.dispatchEvent(new Event('change',{bubbles:true}))
sync()
if(navigator.vibrate)navigator.vibrate(8)
close()
}
sheet.append(row)
}
ov.append(sheet)
ov.onclick=e=>{if(e.target===ov)close()}
document.body.append(ov)
btn.setAttribute('aria-expanded','true')
addEventListener('keydown',key)
requestAnimationFrame(()=>requestAnimationFrame(()=>{
ov.classList.add('open')
sheet.querySelector('[aria-selected=true]')?.focus({preventScroll:true})
}))
}
}

document.querySelectorAll('.admin select').forEach(fancy)

async function list(){
const out=await api('list',{ownerCode})

$('returns').replaceChildren(...out.members.filter(m=>m.away).map(m=>{
const li=document.createElement('li'),info=document.createElement('span'),btn=document.createElement('button')
info.textContent=m.title+' — '+m.away.branch+' — ترجع: '+new Date(m.away.until).toLocaleDateString('ar-EG')
btn.type='button'
btn.className='btn line'
btn.textContent='رجوع إجباري'
btn.onclick=async()=>{
btn.disabled=true
try{
await api('forceReturn',{ownerCode,title:m.title})
await list()
toast('رجعت العضوة ✅')
}catch(err){
toast(err.message)
btn.disabled=false
}
}
li.append(info,btn)
return li
}))

$('members').replaceChildren(...out.members.map(m=>{
const li=document.createElement('li')
li.textContent=[m.title,m.rank,m.coins+' 🪙','إنذارات '+m.warnings,m.away?'في فرع '+m.away.branch:'',m.rare?'لقب نادر':'',m.ban].filter(Boolean).join('، ')
if(m.ban)li.className='out'
return li
}))
}

$('backup').onclick=async()=>{
$('backup').disabled=true
try{
const {state}=await api('backup',{ownerCode})
const file=new Blob([JSON.stringify(state,null,1)],{type:'application/json'})
const link=document.createElement('a')
link.href=URL.createObjectURL(file)
link.download='nova-backup-'+new Date().toISOString().slice(0,10)+'.json'
document.body.append(link)
link.click()
link.remove()
setTimeout(()=>URL.revokeObjectURL(link.href),10000)
toast('نزلت النسخة الاحتياطية ✅')
}catch(err){toast(err.message)}
$('backup').disabled=false
}

$('gate').onsubmit=async e=>{
e.preventDefault()
ownerCode=new FormData(e.target).get('ownerCode')
try{
await list()
$('gate').hidden=true
$('panel').hidden=false
await activity()
setInterval(()=>activity().catch(()=>{}),10000)
}catch(err){toast(err.message)}
}

document.querySelectorAll('[data-action]').forEach(form=>form.onsubmit=async e=>{
e.preventDefault()
try{
const out=await api(form.dataset.action,{...Object.fromEntries(new FormData(form)),ownerCode})
form.reset()
await list()
await activity()
await refresh()
toast(out&&out.msg?out.msg:'تم ✅')
}catch(err){toast(err.message)}
})

let latest=0

const seen=()=>Number(store.get('novaSeen'))||0

async function activity(){
const {items}=await api('activity',{ownerCode})
const fresh=items.filter(x=>x.time>seen()).length

if(items[0]?.time>latest){
if(latest){
$('bell').classList.remove('ring')
void $('bell').offsetWidth
$('bell').classList.add('ring')
}
latest=items[0].time
}

$('badge').textContent=fresh
$('badge').hidden=!fresh||!$('feedBox').hidden

$('feed').replaceChildren(...(items.length?items:[{who:'',text:'ما صار شي للحين'}]).map((x,i)=>{
const li=document.createElement('li')
const title=document.createElement('b')
const sub=document.createElement('small')

li.style.setProperty('--n',Math.min(i,10))

title.textContent=[x.who,x.text].filter(Boolean).join(': ')

sub.textContent=[
x.detail,
x.cost?x.cost+' 🪙':'',
x.time?new Date(x.time).toLocaleString('ar-EG',{dateStyle:'medium',timeStyle:'short'}):''
].filter(Boolean).join('، ')

li.append(title,sub)
return li
}))
}

$('bell').onclick=()=>{
const open=$('feedBox').hidden
$('feedBox').hidden=!open
$('bell').setAttribute('aria-expanded',open)

if(open){
store.set('novaSeen',latest)
$('badge').hidden=true
}
}
