import {$,onMe,tilt,countUp,api,toast,store,refresh} from './System.js'

const sure=title=>new Promise(done=>{
const box=document.createElement('dialog'),icon=document.createElement('i'),head=document.createElement('h2'),text=document.createElement('p'),warn=document.createElement('p'),row=document.createElement('div'),yes=document.createElement('button'),no=document.createElement('button')
box.className='sure'
icon.textContent='🔓'
head.textContent='إلغاء الحجز'
text.textContent='تبين تلغين حجز «'+title+'»؟ يصير اللقب متاح للكل.'
warn.className='warn'
warn.textContent='الفلوس اللي دفعتيها ما ترجع.'
row.className='actions'
yes.type='button'
yes.className='btn danger'
yes.textContent='إيه، ألغي الحجز'
no.type='button'
no.className='btn line'
no.textContent='لا، خليه'
row.append(yes,no)
box.append(icon,head,text,warn,row)
document.body.append(box)
const end=v=>{
box.classList.add('out')
setTimeout(()=>{box.close();box.remove();done(v)},220)
}
yes.onclick=()=>end(true)
no.onclick=()=>end(false)
box.oncancel=e=>{e.preventDefault();end(false)}
box.onclick=e=>{if(e.target===box)end(false)}
box.showModal()
})

tilt($('vault'),10)
onMe(me=>{
const log=me?.log||[],buys=log.filter(x=>x.cost)
document.querySelectorAll('[data-balance]').forEach(el=>me?countUp(el,me.coins):el.textContent='…')
$('who').textContent=me?me.title:'سجلي دخولك'
$('rank').textContent=me?.rank||''
$('warns').textContent=me?'إنذاراتك: '+me.warnings+'. اضغطي على اسمك فوق للخروج.':'اضغطي «دخول» عشان تشوفين رصيدك.'
$('holds').replaceChildren(...(me?.holds.length?me.holds:[null]).map((t,i)=>{
const li=document.createElement('li')
li.style.setProperty('--n',i)
if(t===null){
li.className='empty'
li.textContent='🌙 ما عندك ألقاب محجوزة للحين'
return li
}
const lock=document.createElement('span'),info=document.createElement('div'),name=document.createElement('b'),sub=document.createElement('small'),btn=document.createElement('button')
lock.className='lock'
lock.textContent='🔒'
name.textContent=t
sub.textContent='محجوز لك'
info.append(name,sub)
btn.type='button'
btn.className='unhold'
btn.textContent='إلغاء الحجز'
btn.onclick=async()=>{
if(!await sure(t))return
btn.disabled=true
try{
await api('unreserve',{title:t})
lock.textContent='🔓'
li.classList.add('gone')
toast('انلغى الحجز ✅')
setTimeout(refresh,650)
}catch(err){
toast(err.message)
btn.disabled=false
}
}
li.append(lock,info,btn)
return li
}))
countUp($('spent'),buys.reduce((n,x)=>n+x.cost,0))
$('count').textContent=log.filter(x=>x.detail).length
$('log').replaceChildren(...log.map(x=>{
const li=document.createElement('li'),info=document.createElement('div'),sub=document.createElement('small'),cost=document.createElement('b')
const date=new Date(x.time).toLocaleDateString('ar-EG',{day:'numeric',month:'long'})
sub.textContent=[x.detail,date].filter(Boolean).join('، ')
info.append(x.text,sub)
cost.textContent=x.cost?'-'+x.cost+' 🪙':''
li.append(info,cost)
li.style.setProperty('--n',Math.min(log.indexOf(x),10))
return li
}))
})

$('codeForm').onsubmit=async e=>{
e.preventDefault()
try{
await api('changeCode',Object.fromEntries(new FormData(e.target)))
e.target.reset()
toast('انغير رمزك ✅')
}catch(err){toast(err.message)}
}
