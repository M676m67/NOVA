import {$,onMe,tilt,countUp,api,toast,refresh,perkText} from './System.js'

const el=(tag,cls,txt)=>{
const e=document.createElement(tag)
if(cls)e.className=cls
if(txt!==undefined)e.textContent=txt
return e
}

const left=t=>{
const h=Math.max(1,Math.ceil((t-Date.now())/3600000)),d=Math.floor(h/24)
return d?d+' يوم'+(h%24?' و '+(h%24)+' ساعة':''):h+' ساعة'
}

const expiry=t=>{
const d=new Date(t)
d.setFullYear(d.getFullYear()+5)
return String(d.getMonth()+1).padStart(2,'0')+'/'+String(d.getFullYear()).slice(-2)
}

const ask=({icon,title,text,warn,yes,no,danger})=>new Promise(done=>{
const box=el('dialog','sure'),row=el('div','actions'),ok=el('button',danger?'btn danger':'btn',yes),cancel=el('button','btn line',no)
ok.type='button'
cancel.type='button'
row.append(ok,cancel)
box.append(el('i','',icon),el('h2','',title),el('p','',text))
if(warn)box.append(el('p','warn',warn))
box.append(row)
document.body.append(box)
const end=v=>{
box.classList.add('out')
setTimeout(()=>{box.close();box.remove();done(v)},220)
}
ok.onclick=()=>end(true)
cancel.onclick=()=>end(false)
box.oncancel=e=>{e.preventDefault();end(false)}
box.onclick=e=>{if(e.target===box)end(false)}
box.showModal()
})

const act=(li,label,cls,run)=>{
const b=el('button',cls,label)
b.type='button'
b.onclick=async()=>{
b.disabled=true
try{
const msg=await run()
if(msg===false){
b.disabled=false
return
}
li.classList.add('gone')
toast(msg||'تم ✅')
setTimeout(refresh,650)
}catch(err){
toast(err.message)
b.disabled=false
}
}
return b
}

const card=(i,icon,title,subs,buttons=[])=>{
const li=el('li'),mark=el('span','lock',icon),info=el('div')
li.style.setProperty('--n',i)
info.append(el('b','',title),...subs.map(t=>el('small','',t)))
li.append(mark,info)
const made=buttons.map(([label,cls,run])=>act(li,label,cls,run))
if(made.length===1)li.append(made[0])
if(made.length>1){
const row=el('div','acts')
row.append(...made)
li.append(row)
}
return li
}

const holdCard=(t,i)=>card(i,'🔒',t,['محجوز لك'],[['إلغاء الحجز','unhold',async()=>{
const yes=await ask({icon:'🔓',title:'إلغاء الحجز',text:'تبين تلغين حجز «'+t+'»؟ يصير اللقب متاح للكل.',warn:'الفلوس اللي دفعتيها ما ترجع.',yes:'إيه، ألغي الحجز',no:'لا، خليه',danger:true})
if(!yes)return false
return (await api('unreserve',{title:t})).message
}]])

const requestCards=me=>{
const {incoming=[],outgoing=[],active=[]}=me.swaps||{}
const cards=[]
for(const s of incoming){
cards.push(card(cards.length,'🔄',s.who+' تبي تبدل لقبها معك',['تصيرين «'+s.theirs+'» وهي تصير «'+s.mine+'» لمدة 3 أيام','ينتهي الطلب بعد '+left(s.until)],[
['موافقة','okbtn',async()=>{
const yes=await ask({icon:'🔄',title:'قبول التبديل',text:'لقبك يصير «'+s.theirs+'» ولقبها يصير «'+s.mine+'» لمدة 3 أيام، وبعدها يرجع كل لقب لصاحبته.',yes:'إيه، وافقي',no:'لا'})
if(!yes)return false
return (await api('swapRespond',{id:s.id,accept:true})).message
}],
['رفض','unhold',async()=>{
const yes=await ask({icon:'🚫',title:'رفض الطلب',text:'تبين ترفضين طلب '+s.who+'؟',warn:'فلوسها ترجع لها.',yes:'إيه، ارفضي',no:'لا',danger:true})
if(!yes)return false
return (await api('swapRespond',{id:s.id,accept:false})).message
}]
]))
}
for(const s of outgoing){
cards.push(card(cards.length,'⏳','طلبك لتبديل اللقب مع '+s.who,['تصيرين «'+s.theirs+'» وهي تصير «'+s.mine+'»','بانتظار موافقتها، ينتهي بعد '+left(s.until)],[
['إلغاء الطلب','unhold',async()=>{
const yes=await ask({icon:'⏳',title:'إلغاء الطلب',text:'تبين تلغين طلب التبديل مع '+s.who+'؟',warn:'فلوسك ترجع لك كاملة.',yes:'إيه، ألغي الطلب',no:'لا، خليه',danger:true})
if(!yes)return false
return (await api('swapCancel',{id:s.id})).message
}]
]))
}
for(const s of active){
cards.push(card(cards.length,'🔄','تبديل ألقاب شغال مع '+s.who,['لقبك الحين «'+s.mine+'»','يرجع لقبك «'+s.original+'» بعد '+left(s.until)]))
}
if(me.card){
const subs=[perkText(me.card)||'بدون مزايا إضافية']
if(me.card.monthly)subs.push('العائد القادم بعد '+left(me.card.next))
cards.push(card(cards.length,'💳','كرتك: '+me.card.label,subs,[
['إرجاع الكرت','unhold',async()=>{
const yes=await ask({icon:'💳',title:'إرجاع الكرت',text:'ترجعين كرت «'+me.card.label+'» ويرجع كرت بنكك للشكل العادي.',warn:'تستلمين '+me.cardRefund+' 🪙 بس، وتخسرين مزاياه.',yes:'إيه، ارجعيه',no:'لا، خليه',danger:true})
if(!yes)return false
return (await api('cardReturn')).message
}]
]))
}
if(me.rare)cards.push(card(cards.length,'💎','لقب نادر: '+me.title,['يرجع لقبك «'+me.rare.from+'» بعد '+left(me.rare.until)]))
return cards
}

tilt($('vault'),10)

onMe(me=>{
const log=me?.log||[],buys=log.filter(x=>x.cost)
document.querySelectorAll('[data-balance]').forEach(el=>me?countUp(el,me.coins):el.textContent='…')
$('who').textContent=me?me.title:'سجلي دخولك'
$('rank').textContent=me?.rank||''
const card=me?.card
if(card)$('vault').dataset.tier=card.tier
else delete $('vault').dataset.tier
$('panNo').textContent=card?'•••• •••• •••• '+card.no:''
$('panExp').textContent=card?'VALID THRU '+expiry(card.since):''
$('tierName').textContent=card?card.label.replace(/^Visa\s*/i,'').toUpperCase():''
$('warns').textContent=me?'إنذاراتك: '+me.warnings+'. اضغطي على اسمك فوق للخروج.':'اضغطي «دخول» عشان تشوفين رصيدك.'

const requests=me?requestCards(me):[]
$('reqBox').hidden=!requests.length
$('reqs').replaceChildren(...requests)

const holds=me?.holds||[]
$('holds').replaceChildren(...(holds.length?holds.map(holdCard):[el('li','empty','🌙 ما عندك ألقاب محجوزة للحين')]))

countUp($('spent'),buys.reduce((n,x)=>n+x.cost,0))
$('count').textContent=log.filter(x=>x.cost>0).length

$('log').replaceChildren(...log.map(x=>{
const li=el('li'),info=el('div'),sub=el('small'),cost=el('b',x.cost<0||x.gain?'plus':'')
const date=new Date(x.time).toLocaleDateString('ar-EG',{day:'numeric',month:'long'})
sub.textContent=[x.detail,date].filter(Boolean).join('، ')
info.append(x.text,sub)
cost.textContent=x.gain?'+'+x.gain+' 🪙':x.cost>0?'-'+x.cost+' 🪙':x.cost<0?'+'+(-x.cost)+' 🪙':''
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
