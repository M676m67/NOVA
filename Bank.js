import {$,onMe,tilt,countUp,api,toast,store,refresh} from './System.js'

tilt($('vault'),10)
onMe(me=>{
const log=me?.log||[],buys=log.filter(x=>x.cost)
document.querySelectorAll('[data-balance]').forEach(el=>me?countUp(el,me.coins):el.textContent='…')
$('who').textContent=me?me.title:'سجلي دخولك'
$('rank').textContent=me?.rank||''
$('warns').textContent=me?'إنذاراتك: '+me.warnings+'. اضغطي على اسمك فوق للخروج.':'اضغطي «دخول» عشان تشوفين رصيدك.'
$('holds').replaceChildren(...(me?.holds.length?me.holds:['ما عندك ألقاب محجوزة']).map(t=>{
const li=document.createElement('li')
li.textContent=t
if(me?.holds.length){
const btn=document.createElement('button')
btn.type='button'
btn.className='unhold'
btn.textContent='إلغاء الحجز'
btn.onclick=async()=>{
if(!confirm('تبين تلغين حجز «'+t+'»؟ الفلوس ما ترجع.'))return
btn.disabled=true
try{
await api('unreserve',{title:t})
toast('انلغى الحجز ✅')
await refresh()
}catch(err){
toast(err.message)
btn.disabled=false
}
}
li.append(btn)
}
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
toast('اتغير رمزك ✅')
}catch(err){toast(err.message)}
}
