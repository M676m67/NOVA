
import {$,api,db,toast,refresh,store} from './System.js'

let ownerCode=''

document.querySelectorAll('select[name=rank]').forEach(s=>Object.values(db.ranks).flat().forEach(r=>s.add(new Option(r,r,r==='عضوة عادية',r==='عضوة عادية'))))

async function list(){
const out=await api('list',{ownerCode})

$('returns').replaceChildren(...(out.transfers||[]).map(t=>{
const li=document.createElement('li')
const info=document.createElement('span')
const btn=document.createElement('button')

info.textContent=t.title+' — '+t.branch+' — موعد الرجوع: '+new Date(t.returnAt).toLocaleDateString('ar-EG')

btn.type='button'
btn.className='btn line'
btn.textContent='رجوع إجباري'

btn.onclick=async()=>{
if(!confirm('تأكيد إعادة العضوة إلى النقابة الأصلية؟'))return

btn.disabled=true

try{
await api('forceReturn',{ownerCode,memberId:t.memberId})
await list()
toast('تمت إعادة العضوية ✅')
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
li.textContent=[m.title,m.rank,m.coins+' 🪙','إنذارات '+m.warnings,m.ban].filter(Boolean).join('، ')
if(m.ban)li.className='out'
return li
}))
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
await api(form.dataset.action,{...Object.fromEntries(new FormData(form)),ownerCode})
form.reset()
await list()
await activity()
await refresh()
toast('تم ✅')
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
