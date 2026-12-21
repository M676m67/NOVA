export const clean=t=>String(t||'').normalize('NFKC').replace(/ࢪ/g,'ر').replace(/[\u064B-\u065F\u0670\u0640]/g,'').replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').replace(/[^\p{L}\p{N}]/gu,'').toLowerCase()

const fail=m=>{throw new Error(m)}
const text=(v,min,max,label)=>{
const s=String(v??'').trim()
if(s.length<min||s.length>max)fail(label+' لازم من '+min+' إلى '+max+' حرف')
return s
}

export const fresh=()=>({members:[],reserved:[],used:[],sessions:{},log:[]})

const find=(state,title)=>state.members.find(m=>clean(m.title)===clean(title))

function freeTitle(state,value,me){
const title=text(value,2,30,'اللقب'),key=clean(title)
if(key.length<2)fail('اللقب لازم فيه حروف')
if(state.reserved.some(r=>r.key===key&&r.owner!==me?.id))fail('هذا اللقب محجوز')
if(state.members.some(m=>m!==me&&clean(m.title)===key))fail('هذا اللقب مستخدم حالياً')
if(state.used.some(u=>u.key===key&&u.owner!==me?.id))fail('هذا اللقب انستخدم من قبل')
return title
}

const banned=m=>m.ban&&(m.ban.type==='perm'||m.ban.until>Date.now())?m.ban:null
const when=t=>new Date(t).toLocaleString('ar-EG',{timeZone:'Africa/Cairo',dateStyle:'medium',timeStyle:'short'})
const banText=b=>(b.type==='perm'?'طرد مؤبد':'طرد مؤقت لين '+when(b.until))+'. السبب: '+b.reason+'. تاريخ الطرد: '+when(b.at)
const holdsOf=(state,m)=>state.reserved.filter(r=>r.owner===m.id).map(r=>r.title)
const view=(state,m)=>({title:m.title,rank:m.rank,coins:m.coins,warnings:m.warnings,holds:holdsOf(state,m),ban:banned(m)?banText(m.ban):''})

export function handle(state,req,env){
const {action}=req
const note=(m,msg)=>state.log.unshift({member:m.id,text:msg,cost:0,time:Date.now()})

if(action==='login'){
const m=find(state,req.title)
if(!m)fail('ما فيه عضوة بهذا اللقب، كلمي الأونر تضيفك')
if(m.code!==env.hash(String(req.code)))fail('الرمز غلط')
if(banned(m))fail(banText(m.ban))
const token=env.id()
state.sessions[token]=m.id
return {token}
}

if(action==='me'||action==='buy'||action==='roster'||action==='changeCode'||action==='unreserve'){
const m=state.members.find(x=>x.id===state.sessions[req.token])
if(!m)fail('سجلي دخولك أول')
if(banned(m))fail(banText(m.ban))
if(action==='changeCode'){
const m=state.members.find(x=>x.id===state.sessions[req.token])
if(!m)fail('سجلي دخولك أول')
if(m.code!==env.hash(String(req.oldCode)))fail('الرمز القديم غلط')
const code=text(req.newCode,4,20,'الرمز الجديد')
m.code=env.hash(code)
for(const t of Object.keys(state.sessions))if(state.sessions[t]===m.id&&t!==req.token)delete state.sessions[t]
state.log.unshift({member:m.id,text:'غيرتي رمزك السري',cost:0,time:Date.now()})
return {ok:true}
}
if(action==='roster')return {members:state.members.filter(x=>!banned(x)).map(x=>({title:x.title,rank:x.rank}))}
if(action==='me')return {...view(state,m),log:state.log.filter(x=>x.member===m.id).slice(0,50)}
if(action==='unreserve'){
const key=clean(req.title),hold=state.reserved.find(r=>r.key===key&&r.owner===m.id)
if(!hold)fail('هذا اللقب مو محجوز لك')
state.reserved=state.reserved.filter(r=>r!==hold)
state.log.unshift({member:m.id,text:'ألغيتي حجز: '+hold.title,cost:0,time:Date.now()})
return {ok:true}
}
const p=env.products.find(x=>x.id===req.product)
if(!p)fail('المنتج غير موجود')
if(m.coins<p.price)fail('رصيدك ما يكفي')
const before=m.title
let detail,copy
if(p.id==='rename'){
const title=freeTitle(state,req.values?.[0],m)
state.used.push({key:clean(before),owner:m.id})
state.reserved=state.reserved.filter(r=>r.key!==clean(title))
m.title=title
detail=before+' ← '+title
}else if(p.id==='reserve'){
if(holdsOf(state,m).length>=2)fail('ما تقدرين تحجزين أكثر من لقبين')
const title=freeTitle(state,req.values?.[0],m),key=clean(title)
if(key===clean(m.title))fail('هذا لقبك الحالي')
if(state.reserved.some(r=>r.key===key))fail('حاجزته من قبل')
state.reserved.push({key,title,owner:m.id})
detail='حجزت: '+title
}else if(p.id==='visit'){
const place=text(req.values?.[0],2,40,'اسم المكان')
detail='زيارة إلى '+place
}else if(p.id==='tag'){
copy=m.title+' ⊰ 𝑵𝑶𝑽𝑨 𝑽𝑶𝒓𝑻𝑬𝒙'
detail=copy
}else if(p.id==='unwarn'){
if(!m.warnings)fail('ما عندك إنذارات')
m.warnings--
detail='باقي '+m.warnings+' إنذار'
}else fail('المنتج غير مفعل')
m.coins-=p.price
state.log.unshift({member:m.id,text:p.name,detail,cost:p.price,time:Date.now()})
return {copy}
}

if(!env.ownerCode||req.ownerCode!==env.ownerCode)fail('رمز الأونر غلط')
if(action==='activity')return {items:state.log.slice(0,100).map(x=>({who:state.members.find(m=>m.id===x.member)?.title||'',text:x.text,detail:x.detail||'',cost:x.cost,time:x.time}))}
if(action==='list')return {members:state.members.map(m=>view(state,m)),ranks:env.ranks}
if(action==='addMember'){
const title=freeTitle(state,req.title),code=text(req.code,4,20,'الرمز')
if(!env.ranks.includes(req.rank))fail('الرتبة غير معروفة')
const m={id:env.id(),title,rank:req.rank,code:env.hash(code),coins:Math.max(0,Math.trunc(Number(req.coins))||0),warnings:0}
state.members.push(m)
note(m,'انضميتي للنقابة')
return {ok:true}
}
const m=find(state,req.title)
if(!m)fail('ما فيه عضوة بهذا اللقب')
if(action==='coins'){
const amount=Math.trunc(Number(req.amount))
if(!amount)fail('اكتبي المبلغ')
m.coins=Math.max(0,m.coins+amount)
note(m,'تعديل رصيد: '+amount)
}else if(action==='resetCode'){
m.code=env.hash(text(req.code,4,20,'الرمز'))
for(const t of Object.keys(state.sessions))if(state.sessions[t]===m.id)delete state.sessions[t]
note(m,'الأونر غير رمزك السري')
}else if(action==='warn'){
m.warnings++
note(m,'إنذار جديد')
}else if(action==='setRank'){
if(!env.ranks.includes(req.rank))fail('الرتبة غير معروفة')
m.rank=req.rank
note(m,'رتبتك الجديدة: '+req.rank)
}else if(action==='kickTemp'||action==='kickPerm'){
const reason=text(req.reason,2,200,'السبب')
let until=0
if(action==='kickTemp'){
const amount=Math.trunc(Number(req.amount))
if(!(amount>0&&amount<=365))fail('المدة لازم من 1 إلى 365')
until=Date.now()+amount*(req.unit==='hours'?3600000:86400000)
}
m.ban={type:until?'temp':'perm',reason,at:Date.now(),until}
note(m,banText(m.ban))
}else if(action==='unban'){
if(!m.ban)fail('هي مو مطرودة')
delete m.ban
note(m,'انفك الطرد')
}else fail('طلب غير معروف')
return {ok:true}
}
