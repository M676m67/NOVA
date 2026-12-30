
export const clean=t=>String(t||'').normalize('NFKC').replace(/ࢪ/g,'ر').replace(/[\u064B-\u065F\u0670\u0640]/g,'').replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').replace(/[^\p{L}\p{N}]/gu,'').toLowerCase()

const DAY=86400000
const SWAP_DAYS=3
const RARE_DAYS=3
const AWAY_DAYS=30
const PAY_MS=30*DAY

const fail=m=>{throw new Error(m)}
const text=(v,min,max,label)=>{
const s=String(v??'').trim()
if(s.length<min||s.length>max)fail(label+' لازم من '+min+' إلى '+max+' حرف')
return s
}

export const fresh=()=>({members:[],reserved:[],used:[],swaps:[],sessions:{},log:[]})

const byId=(state,id)=>state.members.find(m=>m.id===id)
const find=(state,title)=>state.members.find(m=>clean(m.title)===clean(title))
const findLogin=(state,title)=>{
const key=clean(title)
return state.members.find(m=>clean(m.title)===key||(m.rareFrom&&clean(m.rareFrom)===key))
}

const banned=m=>m.ban&&(m.ban.type==='perm'||m.ban.until>Date.now())?m.ban:null
const away=m=>m.away&&m.away.until>Date.now()?m.away:null
const when=t=>new Date(t).toLocaleString('ar-EG',{timeZone:'Africa/Cairo',dateStyle:'medium',timeStyle:'short'})
const banText=b=>(b.type==='perm'?'طرد مؤبد':'طرد مؤقت لين '+when(b.until))+'. السبب: '+b.reason+'. تاريخ الطرد: '+when(b.at)
const awayText=a=>'انتي الحين في فرع «'+a.branch+'» لين '+when(a.until)+'. إذا تبين ترجعين قبل، كلمي الأونر'

const cardRefund=env=>env.products.find(x=>x.id==='card')?.refund??5000

const cardDigits=id=>{
let h=0
for(const c of id)h=(h*31+c.charCodeAt(0))>>>0
return String(h).padStart(4,'0').slice(-4)
}

const holdsOf=(state,m)=>state.reserved.filter(r=>r.owner===m.id&&!r.rare).map(r=>r.title)
const swapOf=(state,m)=>state.swaps.find(s=>s.a===m.id||s.b===m.id)
const note=(state,m,msg,cost=0,detail='',ref,gain=0)=>state.log.unshift({member:m.id,text:msg,detail,cost,gain,ref,time:Date.now()})
const revokeSessions=(state,m)=>{
for(const t of Object.keys(state.sessions))if(state.sessions[t]===m.id)delete state.sessions[t]
}

const view=(state,m)=>({
title:m.title,
rank:m.rank,
coins:m.coins,
warnings:m.warnings,
holds:holdsOf(state,m),
ban:banned(m)?banText(m.ban):'',
away:away(m)||null,
rare:m.rareUntil>Date.now()?{from:m.rareFrom,until:m.rareUntil}:null,
card:m.card?{tier:m.card.tier,label:m.card.label,no:m.card.no,since:m.card.since,discount:m.card.discount||0,monthly:m.card.monthly||0,next:m.card.nextPay}:null
})

function swapsView(state,m){
const mine=state.swaps.filter(s=>s.a===m.id||s.b===m.id)
const other=s=>byId(state,s.a===m.id?s.b:s.a)?.title||''
return {
incoming:mine.filter(s=>s.status==='pending'&&s.b===m.id).map(s=>({id:s.id,who:other(s),mine:m.title,theirs:s.aTitle,until:s.expiresAt})),
outgoing:mine.filter(s=>s.status==='pending'&&s.a===m.id).map(s=>({id:s.id,who:other(s),mine:m.title,theirs:s.bTitle,until:s.expiresAt})),
active:mine.filter(s=>s.status==='active').map(s=>({id:s.id,who:other(s),mine:m.title,original:s.a===m.id?s.aTitle:s.bTitle,until:s.revertAt}))
}
}

function freeTitle(state,value,me){
const title=text(value,2,30,'اللقب'),key=clean(title)
if(key.length<2)fail('اللقب لازم فيه حروف')
if(state.reserved.some(r=>r.key===key&&r.owner!==me?.id))fail('هذا اللقب محجوز')
if(state.members.some(m=>m!==me&&clean(m.title)===key))fail('هذا اللقب مستخدم حالياً')
if(state.used.some(u=>u.key===key&&u.owner!==me?.id))fail('هذا اللقب انستخدم من قبل')
return title
}

const noRare=m=>{
if(m.rareUntil>Date.now())fail('عندك لقب نادر شغال، ما تقدرين تاخذين لقب ثاني لين تخلص مدته')
}
const noSwap=(state,m)=>{
if(swapOf(state,m))fail('عندك طلب تبديل قائم، ما تقدرين تغيرين لقبك الحين')
}

function closeSwap(state,s,textA,textB,refund){
state.swaps=state.swaps.filter(x=>x!==s)
const a=byId(state,s.a),b=byId(state,s.b),price=s.price??6000
if(a){
if(refund)a.coins+=price
note(state,a,textA,refund?-price:0,'',s.b)
}
if(b&&textB)note(state,b,textB,0,'',s.a)
}

function wipeMember(state,m){
for(const s of state.swaps.filter(x=>x.a===m.id||x.b===m.id)){
if(s.status==='active'){
const other=byId(state,s.a===m.id?s.b:s.a)
if(other)other.title=other.id===s.a?s.aTitle:s.bTitle
state.swaps=state.swaps.filter(x=>x!==s)
}else{
closeSwap(state,s,'انلغى طلب التبديل لأن العضوة انحذفت ورجعت لك فلوسك','',true)
}
}
state.members=state.members.filter(x=>x!==m)
state.reserved=state.reserved.filter(r=>r.owner!==m.id)
state.used=state.used.filter(u=>u.owner!==m.id)
state.log=state.log.filter(x=>x.member!==m.id&&x.ref!==m.id)
revokeSessions(state,m)
}

function migrate(state){
state.swaps=(state.swaps||[]).filter(s=>s.status==='pending'||s.status==='active')
for(const t of state.transfers||[]){
if(t.status==='monthly'&&t.snapshot&&!byId(state,t.member)){
state.members.push({...t.snapshot,away:{branch:t.branch,at:t.startedAt,until:t.returnAt}})
}
}
delete state.transfers
delete state.rareTitles
state.reserved=state.reserved.filter(r=>byId(state,r.owner))
state.used=state.used.filter(u=>u.owner==='rare'||byId(state,u.owner))
for(const m of state.members){
delete m.transferPending
if(!m.rareTitle)continue
if(m.rareUntil>Date.now()&&!m.rareFrom){
state.reserved.push({key:clean(m.title),title:m.title,owner:m.id,rare:true})
m.rareFrom=m.title
m.rareKey=clean(m.rareTitle)
m.title=m.rareTitle
}else if(!m.rareFrom){
delete m.rareUntil
}
delete m.rareTitle
}
}

function expire(state){
const now=Date.now()
for(const s of [...state.swaps]){
if(s.status==='pending'&&now>=s.expiresAt){
closeSwap(state,s,'انتهت مهلة طلب التبديل (3 أيام) ورجعت لك فلوسك','انتهت مهلة طلب التبديل مع '+s.aTitle,true)
}else if(s.status==='active'&&now>=s.revertAt){
const a=byId(state,s.a),b=byId(state,s.b)
if(a)a.title=s.aTitle
if(b)b.title=s.bTitle
closeSwap(state,s,'انتهت مدة التبديل ورجع لقبك «'+s.aTitle+'»','انتهت مدة التبديل ورجع لقبك «'+s.bTitle+'»',false)
}
}
for(const m of state.members){
if(m.rareUntil&&m.rareUntil<=now){
state.used.push({key:m.rareKey,owner:'rare'})
state.reserved=state.reserved.filter(r=>!(r.rare&&r.owner===m.id))
note(state,m,'انتهت مدة لقبك النادر ورجع لقبك «'+m.rareFrom+'»')
m.title=m.rareFrom
delete m.rareFrom
delete m.rareKey
delete m.rareUntil
}
if(m.away&&m.away.until<=now){
delete m.away
note(state,m,'رجعتي للنقابة الأصلية')
}
}
}

function perks(state,env){
const now=Date.now(),tiers=env.products.find(x=>x.id==='card')?.options||[]
for(const m of state.members){
if(!m.card)continue
const tier=tiers.find(t=>t.id===m.card.tier)
if(tier){
m.card.label=tier.label
m.card.discount=tier.discount||0
m.card.monthly=tier.monthly||0
}
if(!m.card.nextPay)m.card.nextPay=now+PAY_MS
if(m.card.nextPay>now)continue
const periods=Math.floor((now-m.card.nextPay)/PAY_MS)+1,paid=Math.min(periods,12)*(m.card.monthly||0)
m.card.nextPay+=periods*PAY_MS
if(!paid)continue
m.coins+=paid
note(state,m,'عائد كرتك '+m.card.label+(periods>1?' ('+Math.min(periods,12)+' أشهر)':''),0,'',undefined,paid)
}
}

function login(state,req,env){
const m=findLogin(state,req.title)
if(!m)fail('ما فيه عضوة بهذا اللقب، كلمي الأونر تضيفك')
if(m.code!==env.hash(String(req.code)))fail('الرمز غلط')
if(banned(m))fail(banText(m.ban))
if(away(m))fail(awayText(away(m)))
const token=env.id()
state.sessions[token]=m.id
return {token}
}

const memberActions={
changeCode(state,m,req,env){
if(m.code!==env.hash(String(req.oldCode)))fail('الرمز القديم غلط')
m.code=env.hash(text(req.newCode,4,20,'الرمز الجديد'))
for(const t of Object.keys(state.sessions))if(state.sessions[t]===m.id&&t!==req.token)delete state.sessions[t]
note(state,m,'غيرتي رمزك السري')
return {ok:true}
},

roster(state){
return {members:state.members.filter(x=>!banned(x)&&!away(x)).map(x=>({title:x.title,rank:x.rank}))}
},

me(state,m,req,env){
return {...view(state,m),swaps:swapsView(state,m),cardRefund:cardRefund(env),log:state.log.filter(x=>x.member===m.id).slice(0,50)}
},

unreserve(state,m,req){
const key=clean(req.title),hold=state.reserved.find(r=>r.key===key&&r.owner===m.id&&!r.rare)
if(!hold)fail('هذا اللقب مو محجوز لك')
state.reserved=state.reserved.filter(r=>r!==hold)
note(state,m,'ألغيتي حجز: '+hold.title)
return {message:'انلغى الحجز ✅'}
},

swapRespond(state,m,req){
const s=state.swaps.find(x=>x.id===req.id&&x.b===m.id&&x.status==='pending')
if(!s)fail('طلب التبديل مو موجود')
if(req.accept!==true){
closeSwap(state,s,m.title+' رفضت طلب التبديل ورجعت لك فلوسك','رفضتي طلب التبديل من '+s.aTitle,true)
return {message:'انرفض الطلب'}
}
const a=byId(state,s.a)
const stale=!a||banned(a)||away(a)||clean(a.title)!==clean(s.aTitle)||clean(m.title)!==clean(s.bTitle)
if(stale){
closeSwap(state,s,'انلغى طلب التبديل لأن أحد اللقبين تغير ورجعت لك فلوسك','انلغى طلب التبديل لأن أحد اللقبين تغير',true)
return {message:'انلغى الطلب لأن أحد اللقبين تغير'}
}
a.title=s.bTitle
m.title=s.aTitle
s.status='active'
s.revertAt=Date.now()+SWAP_DAYS*DAY
note(state,a,'وافقت على تبديل الألقاب: لقبك الحين «'+a.title+'»',0,'يرجع لقبك «'+s.aTitle+'» بعد '+SWAP_DAYS+' أيام',m.id)
note(state,m,'تم تبديل الألقاب: لقبك الحين «'+m.title+'»',0,'يرجع لقبك «'+s.bTitle+'» بعد '+SWAP_DAYS+' أيام',a.id)
return {message:'تم التبديل ✨ لقبك الحين «'+m.title+'»'}
},

swapCancel(state,m,req){
const s=state.swaps.find(x=>x.id===req.id&&x.a===m.id&&x.status==='pending')
if(!s)fail('الطلب مو موجود')
closeSwap(state,s,'ألغيتي طلب التبديل ورجعت لك فلوسك',s.aTitle+' ألغت طلب التبديل معك',true)
return {message:'انلغى الطلب ورجعت لك فلوسك'}
},

cardReturn(state,m,req,env){
if(!m.card)fail('ما عندك كرت')
const refund=cardRefund(env),label=m.card.label
m.coins+=refund
delete m.card
note(state,m,'إرجاع كرت '+label,-refund)
return {message:'رجعتي الكرت واستلمتي '+refund+' 🪙'}
},

buy(state,m,req,env){
const p=env.products.find(x=>x.id===req.product)
if(!p||!Object.hasOwn(sellers,p.id))fail('المنتج غير موجود')
const option=p.options?.find(o=>o.id===req.option)
if(p.options&&!option)fail('اختاري الخيار اللي تبينه')
const base=option?option.price:p.price,discount=p.id==='card'?0:(m.card?.discount||0)
const cost=Math.round(base*(100-discount)/100)
if(m.coins<cost)fail('رصيدك ما يكفي')
const out=sellers[p.id](state,m,req,{env,p,option,cost})||{}
if(!out.gone){
m.coins-=cost
note(state,m,p.name,cost,out.detail)
}
return {copy:out.copy,copyTitle:out.copyTitle,copyHint:out.copyHint,message:out.message,leave:out.leave}
}
}

const sellers={
rename(state,m,req){
noRare(m)
noSwap(state,m)
const title=freeTitle(state,req.values?.[0],m)
state.used.push({key:clean(m.title),owner:m.id})
state.reserved=state.reserved.filter(r=>r.key!==clean(title))
const detail=m.title+' ← '+title
m.title=title
return {detail}
},

reserve(state,m,req){
noRare(m)
if(holdsOf(state,m).length>=2)fail('ما تقدرين تحجزين أكثر من لقبين')
const title=freeTitle(state,req.values?.[0],m),key=clean(title)
if(key===clean(m.title))fail('هذا لقبك الحالي')
if(state.reserved.some(r=>r.key===key))fail('حاجزته من قبل')
state.reserved.push({key,title,owner:m.id})
return {detail:'حجزت: '+title}
},

visit(state,m,req){
return {detail:'زيارة إلى '+text(req.values?.[0],2,40,'اسم المكان')}
},

tag(state,m){
const copy=m.title+' ꒲︪𝑵𝑶𝑽𝑨⊱🪷᮫᮫〪〫᪲ᮬ۫⊰𝑽𝑶𝒓𝑻𝑬𝒙ᵗ᷒ᰰ '
return {detail:copy,copy,copyTitle:'اسمك جاهز 🪪',copyHint:'انسخيه وحطيه:'}
},

unwarn(state,m){
if(!m.warnings)fail('ما عندك إنذارات')
m.warnings--
return {detail:'باقي '+m.warnings+' إنذار'}
},

card(state,m,req,{option}){
if(m.card?.tier===option.id)fail('عندك هذا الكرت بالفعل')
m.card={tier:option.id,label:option.label,no:m.card?.no??cardDigits(m.id),since:m.card?.since??Date.now(),nextPay:Date.now()+PAY_MS}
return {detail:option.label,message:'صار كرتك «'+option.label+'» 💳'}
},

swap(state,m,req,{env,cost}){
noRare(m)
noSwap(state,m)
const target=find(state,req.values?.[0])
if(!target)fail('ما فيه عضوة بهذا اللقب')
if(target===m)fail('هذا لقبك أنتي')
if(banned(target)||away(target))fail('هذي العضوة مو متاحة الحين')
if(target.rareUntil>Date.now())fail('هذي العضوة عندها لقب نادر شغال')
if(swapOf(state,target))fail('هذي العضوة عندها طلب تبديل قائم')
const now=Date.now()
state.swaps.push({id:env.id(),a:m.id,b:target.id,aTitle:m.title,bTitle:target.title,status:'pending',price:cost,createdAt:now,expiresAt:now+SWAP_DAYS*DAY})
note(state,target,m.title+' أرسلت لك طلب تبديل ألقاب',0,'شوفيه في البنك وردي بالموافقة أو الرفض',m.id)
return {detail:'طلب تبديل مع '+target.title,message:'انرسل الطلب، ننتظر موافقتها ✨'}
},

rare(state,m,req){
noRare(m)
noSwap(state,m)
const title=text(req.values?.[0],2,30,'اللقب النادر'),key=clean(title)
if(key.length<2)fail('اللقب لازم فيه حروف')
const taken=state.members.some(x=>clean(x.title)===key)||state.reserved.some(r=>r.key===key)||state.used.some(u=>u.key===key)
if(taken)fail('هذا اللقب مستخدم أو محجوز أو انستخدم من قبل')
state.reserved.push({key:clean(m.title),title:m.title,owner:m.id,rare:true})
m.rareFrom=m.title
m.rareKey=key
m.rareUntil=Date.now()+RARE_DAYS*DAY
m.title=title
return {detail:'لقب نادر: '+title+' لمدة '+RARE_DAYS+' أيام',message:'صار لقبك «'+title+'» لمدة '+RARE_DAYS+' أيام 💎'}
},

branch(state,m,req,{env,option,cost}){
noRare(m)
noSwap(state,m)
const guild=text(req.values?.[0],2,60,'اسم النقابة الجديدة')
const code=String(req.values?.[1]??'')
if(m.code!==env.hash(code))fail('الرمز السري غلط')
const copy=[
'النقابة الجديدة: '+guild,
'الاسم: '+m.title,
'الرمز السري: '+code,
'الرصيد: '+(m.coins-cost)+' 🪙',
'الرتبة: '+m.rank,
'نوع الانتقال: '+option.label
].join('\n')
const shown={copy,copyTitle:'بياناتك جاهزة 🌌',copyHint:'انسخيها وحطيها في النقابة الجديدة:',leave:true}
if(option.id==='permanent'){
wipeMember(state,m)
return {...shown,gone:true,message:'تم الانتقال الدائم إلى «'+guild+'» وانحذفت بياناتك من هنا'}
}
const now=Date.now()
m.away={branch:guild,at:now,until:now+AWAY_DAYS*DAY}
revokeSessions(state,m)
return {...shown,detail:'انتقال شهري إلى '+guild,message:'انتقلتي إلى «'+guild+'» لمدة شهر'}
}
}

function owner(state,req,env){
if(!env.ownerCode||req.ownerCode!==env.ownerCode)fail('رمز الأونر غلط')
const {action}=req

if(action==='activity'){
return {items:state.log.slice(0,100).map(x=>({who:byId(state,x.member)?.title||'',text:x.text,detail:x.detail||'',cost:x.cost,gain:x.gain||0,time:x.time}))}
}
if(action==='backup')return {state:{...state,sessions:{}},time:Date.now()}
if(action==='list')return {members:state.members.map(m=>view(state,m)),ranks:env.ranks}
if(action==='addMember'){
const title=freeTitle(state,req.title),code=text(req.code,4,20,'الرمز')
if(!env.ranks.includes(req.rank))fail('الرتبة غير معروفة')
const m={id:env.id(),title,rank:req.rank,code:env.hash(code),coins:Math.max(0,Math.trunc(Number(req.coins))||0),warnings:0}
state.members.push(m)
note(state,m,'انضميتي للنقابة')
return {ok:true}
}

if(action==='freeTitle'){
const key=clean(req.title)
if(!key)fail('اكتبي اللقب')
if(state.members.some(x=>clean(x.title)===key||(x.rareFrom&&clean(x.rareFrom)===key)))fail('هذا اللقب مع عضوة حالياً، استخدمي حذف عضوة')
state.reserved=state.reserved.filter(r=>r.key!==key)
state.used=state.used.filter(u=>u.key!==key)
return {ok:true}
}

const m=find(state,req.title)
if(!m)fail('ما فيه عضوة بهذا اللقب')
if(action==='deleteMember'){
wipeMember(state,m)
return {ok:true}
}
if(action==='balance'){
const amount=Math.trunc(Number(req.amount)),mode=req.mode,before=m.coins
if(!['add','take','set'].includes(mode))fail('اختاري نوع العملية')
if(!Number.isFinite(amount)||amount<0||(mode!=='set'&&amount<1))fail(mode==='set'?'اكتبي رصيد صحيح':'اكتبي مبلغ أكبر من صفر')
if(amount>1000000000)fail('المبلغ كبير')
if(mode==='take'&&amount>before)fail('رصيدها '+before+' بس، ما تقدرين تخصمين أكثر')
const after=mode==='add'?before+amount:mode==='take'?before-amount:amount
if(after===before)fail('الرصيد نفسه، ما تغير شي')
m.coins=after
if(mode==='add')note(state,m,'الأونر أضاف لك رصيد',0,'رصيدك صار '+after,undefined,amount)
else if(mode==='take')note(state,m,'الأونر خصم من رصيدك',amount,'رصيدك صار '+after)
else note(state,m,'الأونر عدل رصيدك',0,'من '+before+' إلى '+after)
return {ok:true,before,after,msg:m.title+': '+before+' ← '+after+' 🪙'}
}
if(action==='coins'){
const amount=Math.trunc(Number(req.amount))
if(!amount)fail('اكتبي المبلغ')
m.coins=Math.max(0,m.coins+amount)
note(state,m,'تعديل رصيد: '+amount)
}else if(action==='resetCode'){
m.code=env.hash(text(req.code,4,20,'الرمز'))
revokeSessions(state,m)
note(state,m,'الأونر غير رمزك السري')
}else if(action==='warn'){
m.warnings++
note(state,m,'إنذار جديد')
}else if(action==='setRank'){
if(!env.ranks.includes(req.rank))fail('الرتبة غير معروفة')
m.rank=req.rank
note(state,m,'رتبتك الجديدة: '+req.rank)
}else if(action==='kickTemp'||action==='kickPerm'){
const reason=text(req.reason,2,200,'السبب')
let until=0
if(action==='kickTemp'){
const amount=Math.trunc(Number(req.amount))
if(!(amount>0&&amount<=365))fail('المدة لازم من 1 إلى 365')
until=Date.now()+amount*(req.unit==='hours'?3600000:DAY)
}
m.ban={type:until?'temp':'perm',reason,at:Date.now(),until}
note(state,m,banText(m.ban))
}else if(action==='unban'){
if(!m.ban)fail('هي مو مطرودة')
delete m.ban
note(state,m,'انفك الطرد')
}else if(action==='forceReturn'){
if(!m.away)fail('هي مو في فرع ثاني')
delete m.away
note(state,m,'رجعتي للنقابة الأصلية')
}else fail('طلب غير معروف')
return {ok:true}
}

export function handle(state,req,env){
migrate(state)
expire(state)
perks(state,env)
if(req.action==='login')return login(state,req,env)
if(!Object.hasOwn(memberActions,req.action))return owner(state,req,env)
const m=byId(state,state.sessions[req.token])
if(!m)fail('سجلي دخولك أول')
if(banned(m))fail(banText(m.ban))
if(away(m))fail(awayText(away(m)))
return memberActions[req.action](state,m,req,env)
}
