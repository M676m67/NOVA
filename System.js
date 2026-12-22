export const $=id=>document.getElementById(id)
const still=matchMedia('(prefers-reduced-motion:reduce)').matches
const memory={}
export const store={
get(k){try{return localStorage.getItem(k)??memory[k]}catch(e){return memory[k]}},
set(k,v){memory[k]=v;try{localStorage.setItem(k,v)}catch(e){}}
}

export const db=await (await fetch('database.json')).json()
export async function api(action,data={}){
const req={action,token:store.get('novaToken'),...data}
let out
try{
out=await (await fetch('api',{method:'POST',body:JSON.stringify(req)})).json()
}catch(e){throw new Error('ما قدرنا نوصل للسيرفر، جربي بعد شوي')}
if(out.error)throw new Error(out.error)
return out
}

export let me=null
export const perkText=o=>[o.discount?'خصم '+o.discount+'% على مشترياتك':'',o.monthly?'عائد شهري '+o.monthly+' 🪙':''].filter(Boolean).join(' + ')
const pay=(p,price)=>p.id==='card'?price:Math.round(price*(100-(me?.card?.discount||0))/100)
let ready=false
const listeners=[]
export const onMe=f=>{listeners.push(f);f(me)}
export async function refresh(){
me=store.get('novaToken')?await api('me').catch(e=>{toast(e.message);store.set('novaToken','');return null}):null
$('account').textContent=me?me.title+' | '+me.coins+' 🪙':'دخول'
if(me){
$('account').classList.remove('bump')
void $('account').offsetWidth
$('account').classList.add('bump')
}
listeners.forEach(f=>f(me))
if($('login')&&!me&&!$('gate')&&!$('login').open&&ready)$('login').showModal()
}

export function countUp(el,to){
if(still)return el.textContent=to
const start=performance.now()
const step=now=>{
const k=Math.min((now-start)/900,1)
el.textContent=Math.round(to*(1-(1-k)**3))
if(k<1)requestAnimationFrame(step)
}
requestAnimationFrame(step)
}

export function toast(text){
$('toast').textContent=text
$('toast').classList.add('show')
setTimeout(()=>$('toast').classList.remove('show'),2600)
}

export function tilt(el,power){
el.onpointermove=e=>{
const r=el.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height
el.style.setProperty('--x',x*100+'%')
el.style.setProperty('--y',y*100+'%')
if(!still)el.style.transform=`perspective(700px) rotateX(${(.5-y)*power}deg) rotateY(${(x-.5)*power}deg)`
}
el.onpointerleave=()=>el.style.transform=''
}

function chips(box,names,pick){
names.forEach((name,i)=>{
const b=document.createElement('button')
b.type='button'
b.textContent=name
b.setAttribute('aria-pressed',i===0)
b.onclick=()=>{
box.querySelectorAll('button').forEach(o=>o.setAttribute('aria-pressed',o===b))
pick(name)
}
box.append(b)
})
pick(names[0])
}

function vortex(canvas){
const ctx=canvas.getContext('2d'),colors=['#7c5cff','#ff6fae','#5ff2d6','#f3efff']
const dots=Array.from({length:900},(_,i)=>{
const d=Math.pow(Math.random(),.7)
return {d,a:(i%4)*Math.PI/2+d*5+(Math.random()-.5)*.8,c:colors[i%4],s:Math.random()*1.7+.3}
})
let w,h,t=0,mx=0,my=0,seen=true,star
const draw=()=>{
ctx.clearRect(0,0,w,h)
const cx=w/2+mx*24,cy=h*.32+my*18,R=Math.min(w*.62,520)
const glow=ctx.createRadialGradient(cx,cy,0,cx,cy,R*.55)
glow.addColorStop(0,'#fff6')
glow.addColorStop(.15,'#7c5cff77')
glow.addColorStop(1,'#7c5cff00')
ctx.fillStyle=glow
ctx.fillRect(0,0,w,h)
dots.forEach(p=>{
const a=p.a+t*(1.3-p.d)
ctx.globalAlpha=1-p.d*.65
ctx.fillStyle=p.c
ctx.beginPath()
ctx.arc(cx+Math.cos(a)*p.d*R,cy+Math.sin(a)*p.d*R*(.52+my*.08),p.s,0,7)
ctx.fill()
})
ctx.globalAlpha=1
if(still)return
if(!star&&Math.random()<.008)star={x:Math.random()*w,y:Math.random()*h*.4,l:1}
if(star){
const g=ctx.createLinearGradient(star.x,star.y,star.x+90,star.y-45)
g.addColorStop(0,`rgba(255,255,255,${star.l})`)
g.addColorStop(1,'rgba(255,255,255,0)')
ctx.strokeStyle=g
ctx.lineWidth=2
ctx.beginPath()
ctx.moveTo(star.x,star.y)
ctx.lineTo(star.x+90,star.y-45)
ctx.stroke()
star.x-=9
star.y+=4.5
star.l-=.02
if(star.l<=0)star=null
}
}
const size=()=>{
const k=Math.min(devicePixelRatio,2)
w=canvas.clientWidth
h=canvas.clientHeight
canvas.width=w*k
canvas.height=h*k
ctx.setTransform(k,0,0,k,0,0)
draw()
}
const loop=()=>{
if(seen){t+=.004;draw()}
requestAnimationFrame(loop)
}
addEventListener('resize',size)
addEventListener('pointermove',e=>{mx=e.clientX/innerWidth-.5;my=e.clientY/innerHeight-.5})
new IntersectionObserver(x=>seen=x[0].isIntersecting).observe(canvas)
size()
if(!still)loop()
}

function burst(){
if(still)return
for(let i=0;i<46;i++){
const bit=document.createElement('span'),a=Math.random()*7,d=80+Math.random()*190
bit.textContent=['✦','✧','🪷','✨'][i%4]
bit.className='bit'
bit.style.color=['#5ff2d6','#ff6fae','#ffd48a','#7c5cff'][i%4]
document.body.append(bit)
bit.animate([{translate:'0 0',opacity:1,scale:.4},{translate:`${Math.cos(a)*d}px ${Math.sin(a)*d+90}px`,opacity:0,scale:1.4,rotate:'260deg'}],{duration:900+Math.random()*600,easing:'cubic-bezier(.2,.7,.3,1)'}).onfinish=()=>bit.remove()
}
}

function startStore(){
const all=Object.values(db.ranks).flat()
$('ticker').innerHTML=[...all,...all].map(r=>`<span>✦ ${r}</span>`).join('')
let group
const ladder=async()=>{
const members=me?(await api('roster').catch(()=>({members:[]}))).members:[]
$('rankList').replaceChildren(...db.ranks[group].map((rank,i)=>{
const li=document.createElement('li'),head=document.createElement('button'),name=document.createElement('span'),count=document.createElement('small'),who=document.createElement('div')
const holders=members.filter(m=>m.rank===rank)
li.style.setProperty('--n',i)
head.type='button'
head.setAttribute('aria-expanded',false)
name.textContent=rank
count.textContent=holders.length||'شاغرة'
head.append(name,count)
who.className='who'
const inner=document.createElement('div')
inner.append(...(holders.length?holders.map(m=>m.title):['ما أحد في هذي الرتبة للحين']).map(t=>{
const chip=document.createElement('b')
chip.textContent=t
return chip
}))
who.append(inner)
head.onclick=()=>head.setAttribute('aria-expanded',li.classList.toggle('open'))
li.append(head,who)
return li
}))
}
chips($('tabs'),Object.keys(db.ranks),name=>{group=name;ladder()})
onMe(ladder)

const priceText=p=>{
const best=p.options?Math.min(...p.options.map(o=>pay(p,o.price))):pay(p,p.price)
const off=p.id!=='card'&&me?.card?.discount?' (-'+me.card.discount+'%)':''
return (p.options?'من ':'')+(best||p.options?best+' 🪙':'مجاناً')+off
}
let current,cat,chosen
const open=async p=>{
await refresh()
if(!me)return $('login').showModal()
current=p
chosen=''
const options=p.options||[]
const left=me.coins-(options.length?Math.min(...options.map(o=>pay(p,o.price))):pay(p,p.price))
$('icon').textContent=p.icon
$('name').textContent=p.name
$('desc').textContent=p.desc
$('price').textContent=priceText(p)
$('after').textContent=left<0?'ما يكفي':left+' 🪙'
$('buy').disabled=left<0
$('buy').hidden=options.length>0
$('priceRow').hidden=options.length>0
$('afterRow').hidden=options.length>0
$('opts').replaceChildren(...options.map(o=>{
const b=document.createElement('button')
b.type='submit'
b.className='btn'
if(o.swatch){
const sw=document.createElement('i')
sw.className='swatch'
sw.style.background=o.swatch
b.append(sw)
}
const own=me.card?.tier===o.id
b.append(o.label+' — '+pay(p,o.price)+' 🪙'+(own?' ✓ كرتك الحالي':''))
if(perkText(o)){
const perk=document.createElement('small')
perk.className='perk'
perk.textContent=perkText(o)
b.append(document.createElement('br'),perk)
}
b.dataset.price=pay(p,o.price)
b.dataset.tier=o.id
b.disabled=me.coins<pay(p,o.price)||own
b.onclick=()=>{chosen=o.id}
return b
}))
$('msg').textContent=left<0?`ينقصك ${-left} 🪙 عشان تشترينه.`:''
$('fields').replaceChildren(...p.fields.map(f=>{
const label=document.createElement('label'),input=document.createElement('input')
input.required=true
const field=typeof f==='string'?{label:f}:f
input.type=field.type||'text'
input.maxLength=60
label.append(field.label,input)
return label
}))
$('box').showModal()
}
const show=()=>{
const q=$('search').value.trim()
const list=db.products.filter(p=>(cat==='الكل'||p.cat===cat)&&(p.name+p.desc).includes(q))
$('none').hidden=list.length>0
$('items').replaceChildren(...list.map(p=>{
const card=document.createElement('button')
card.className='card'
card.style.setProperty('--tone',p.tone)
card.style.setProperty('--n',db.products.indexOf(p))
card.innerHTML=`<i>${p.icon}</i><span><b>${p.name}</b><small>${p.desc}</small><em>${priceText(p)}</em></span>`
card.onclick=()=>open(p)
tilt(card,16)
return card
}))
}
$('search').oninput=show
chips($('cats'),['الكل',...new Set(db.products.map(p=>p.cat))],name=>{cat=name;show()})

$('form').onsubmit=async e=>{
e.preventDefault()
const lock=v=>[$('buy'),...$('opts').children].forEach(b=>b.disabled=v||!me||me.coins<Number(b.dataset.price||current.price)||(!!me.card&&me.card.tier===b.dataset.tier))
lock(true)
try{
const out=await api('buy',{product:current.id,option:chosen,values:[...$('fields').querySelectorAll('input')].map(i=>i.value)})
$('box').close()
if(out.leave)store.set('novaToken','')
await refresh()
burst()
toast(out.message||'تم ✨')
if(out.copy){
$('visitTitle').textContent=out.copyTitle||'اسمك جاهز 🪪'
$('visitHint').textContent=out.copyHint||'انسخيه وحطيه:'
$('visitName').textContent=out.copy
$('copy').textContent='انسخي'
$('visitBox').showModal()
}
}catch(err){$('msg').textContent=err.message}
lock(false)
}
$('cancel').onclick=()=>$('box').close()
$('closeVisit').onclick=()=>$('visitBox').close()
$('copy').onclick=async()=>{
try{
await navigator.clipboard.writeText($('visitName').textContent)
$('copy').textContent='انتسخ ✅'
}catch(e){getSelection().selectAllChildren($('visitName'))}
}
}

const toggle=open=>{
$('nav').classList.toggle('open',open)
$('menu').classList.toggle('open',open)
$('menu').setAttribute('aria-expanded',open)
}
$('menu').onclick=()=>toggle(!$('nav').classList.contains('open'))
$('nav').onclick=()=>toggle(false)
addEventListener('scroll',()=>$('top').classList.toggle('solid',scrollY>20),{passive:true})
$('account').onclick=()=>{
if(!me)return $('login').showModal()
if(location.pathname.endsWith('Bank.html')){
store.set('novaToken','')
refresh()
toast('طلعتي من حسابك')
}else location.href='Bank.html'
}
$('loginForm').onsubmit=async e=>{
e.preventDefault()
const form=e.target,error=form.querySelector('.err')
try{
const out=await api('login',Object.fromEntries(new FormData(form)))
store.set('novaToken',out.token)
form.reset()
error.textContent=''
await refresh()
$('login').close()
toast('أهلاً '+me.title+' 🌌')
}catch(err){error.textContent=err.message}
}
const gated=!$('gate')
const lock=()=>{if(gated&&!me&&!$('login').open)$('login').showModal()}
$('login').oncancel=e=>e.preventDefault()
$('login').onclose=()=>setTimeout(lock)
if($('sky'))vortex($('sky'))
if($('items'))startStore()
await refresh()
ready=true
lock()

const watched='main h2,.news li,.note,.tabs,.tools,.ladder li,.card,.foot>div,.stats>*,.admin form'
const viewer=new IntersectionObserver(list=>list.forEach(x=>{
if(x.isIntersecting)x.target.classList.add('in')
else if(x.boundingClientRect.top>0)x.target.classList.remove('in')
}),{threshold:.15})
const watch=()=>document.querySelectorAll(watched).forEach(el=>{
if(el.classList.contains('reveal'))return
el.classList.add('reveal')
viewer.observe(el)
})

function portal(){
if(still||$('portal'))return
const veil=document.createElement('div')
veil.id='portal'
veil.setAttribute('aria-hidden',true)
veil.innerHTML='<i></i><i></i><i></i><b>متجر النقابة</b>'
document.body.append(veil)
setTimeout(()=>veil.remove(),1500)
}

if(!still){
watch()
new MutationObserver(watch).observe(document.querySelector('main'),{childList:true,subtree:true})
const bar=document.createElement('div')
bar.id='progress'
document.body.append(bar)
const scroll=()=>{
const max=document.documentElement.scrollHeight-innerHeight
bar.style.scale=(max>0?scrollY/max:0)+' 1'
const copy=document.querySelector('.hero .copy')
if(copy&&scrollY<innerHeight){
copy.style.transform=`translateY(${scrollY*.35}px)`
copy.style.opacity=1-scrollY/(innerHeight*.85)
}
}
addEventListener('scroll',scroll,{passive:true})
scroll()
}

if($('items')){
let entered=false
const enter=()=>{
if(entered||!me)return
entered=true
portal()
}
new IntersectionObserver(x=>x[0].isIntersecting?enter():entered=false,{rootMargin:'0px 0px -45% 0px'}).observe($('store'))
if(location.hash==='#store')onMe(()=>enter())
}
