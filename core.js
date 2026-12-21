
export const clean=t=>String(t||'').normalize('NFKC').replace(/ࢪ/g,'ر').replace(/[\u064B-\u065F\u0670\u0640]/g,'').replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').replace(/[^\p{L}\p{N}]/gu,'').toLowerCase()
const fail=m=>{throw new Error(m)}
const text=(v,min,max,label)=>{const s=String(v??'').trim();if(s.length<min||s.length>max)fail(label+' لازم من '+min+' إلى '+max+' حرف');return s}
export const fresh=()=>({members:[],reserved:[],used:[],sessions:{},log:[],swaps:[],transfers:[],rareTitles:[]})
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
const view=(state,m)=>({title:m.title,rank:m.rank,coins:m.coins,warnings:m.warnings,holds:holdsOf(state,m),ban:banned(m)?banText(m.ban):'',rareTitle:m.rareTitle||'',rareUntil:m.rareUntil||0,branch:m.branch||''})
function expire(state){
 state.swaps ||= []; state.transfers ||= []; state.rareTitles ||= []
 const now=Date.now()
 for(const s of state.swaps||[]){
  if(s.status==='active'&&s.revertAt<=now){
   const a=state.members.find(m=>m.id===s.a),b=state.members.find(m=>m.id===s.b)
   if(a&&b){a.title=s.aTitle;b.title=s.bTitle;state.log.unshift({member:a.id,text:'انتهت مدة تبديل الألقاب وعاد لقبك الأصلي',cost:0,time:now});state.log.unshift({member:b.id,text:'انتهت مدة تبديل الألقاب وعاد لقبك الأصلي',cost:0,time:now})}
   s.status='expired'
  }
  if(s.status==='pending'&&s.expiresAt<=now){s.status='expired';state.log.unshift({member:s.a,text:'انتهت مهلة طلب تبديل الألقاب',cost:0,time:now})}
 }
 for(const t of state.transfers)if(t.kind==='monthly'&&t.status==='monthly'&&t.returnAt<=now){
  if(!state.members.some(m=>m.id===t.member))state.members.push({...t.snapshot})
  t.status='returned';t.returnedAt=now
  state.log.unshift({member:t.member,text:'انتهت مدة الانتقال الشهري وعادت عضويتك تلقائياً',cost:0,time:now})
 }
 for(const m of state.members)if(m.rareUntil&&m.rareUntil<=now){const r=state.rareTitles.find(x=>x.owner===m.id);if(r&&!state.used.some(u=>u.key===r.key))state.used.push({key:r.key,owner:m.id});state.rareTitles=state.rareTitles.filter(x=>x.owner!==m.id);delete m.rareTitle;delete m.rareUntil}
}
export function handle(state,req,env){
 expire(state)
 const {action}=req,now=Date.now()
 const note=(m,msg,cost=0,detail='')=>state.log.unshift({member:m.id,text:msg,detail,cost,time:now})
 if(action==='login'){
  const m=find(state,req.title);if(!m)fail('ما فيه عضوة بهذا اللقب، كلمي الأونر تضيفك')
  if(m.code!==env.hash(String(req.code)))fail('الرمز غلط')
  if(banned(m))fail(banText(m.ban))
  if(m.transferPending)fail('عضويتك في انتظار الرجوع من الانتقال الشهري، تواصلي مع الأونر')
  const token=env.id();state.sessions[token]=m.id;return {token}
 }
 if(['me','buy','roster','changeCode','unreserve','inbox','swapReply'].includes(action)){
  const m=state.members.find(x=>x.id===state.sessions[req.token]);if(!m)fail('سجلي دخولك أول')
  if(banned(m))fail(banText(m.ban))
  if(action==='changeCode'){
   if(m.code!==env.hash(String(req.oldCode)))fail('الرمز القديم غلط')
   m.code=env.hash(text(req.newCode,4,20,'الرمز الجديد'))
   for(const t of Object.keys(state.sessions))if(state.sessions[t]===m.id&&t!==req.token)delete state.sessions[t]
   note(m,'غيرتي رمزك السري');return {ok:true}
  }
  if(action==='roster')return {members:state.members.filter(x=>!banned(x)).map(x=>({title:x.title,rank:x.rank}))}
  if(action==='me')return {...view(state,m),log:state.log.filter(x=>x.member===m.id).slice(0,50)}
  if(action==='inbox')return {swaps:(state.swaps||[]).filter(s=>s.b===m.id&&s.status==='pending').map(s=>({id:s.id,from:state.members.find(x=>x.id===s.a)?.title||'عضوة',title:s.aTitle,expiresAt:s.expiresAt})),outgoing:(state.swaps||[]).filter(s=>s.a===m.id&&['pending','active'].includes(s.status)).map(s=>({id:s.id,status:s.status,until:s.revertAt||s.expiresAt,other:state.members.find(x=>x.id===s.b)?.title||''})),transfer:state.transfers.find(t=>t.member===m.id&&t.status==='monthly')||null}
  if(action==='swapReply'){
   const s=(state.swaps||[]).find(x=>x.id===req.id&&x.b===m.id&&x.status==='pending');if(!s)fail('طلب التبديل غير متاح')
   if(req.accept!==true){s.status='declined';note(state.members.find(x=>x.id===s.a),'تم رفض طلب تبديل الألقاب');return {ok:true}}
   const a=state.members.find(x=>x.id===s.a);if(!a||!m)fail('تعذر العثور على إحدى العضوتين')
   const at=a.title,bt=m.title;a.title=bt;m.title=at;s.aTitle=at;s.bTitle=bt;s.status='active';s.revertAt=now+3*86400000
   note(a,'تمت الموافقة على تبديل الألقاب',0,'عاد اللقبان تلقائياً بعد 3 أيام');note(m,'وافقتِ على تبديل الألقاب',0,'عاد اللقبان تلقائياً بعد 3 أيام')
   return {ok:true}
  }
  if(action==='unreserve'){
   const key=clean(req.title),hold=state.reserved.find(r=>r.key===key&&r.owner===m.id);if(!hold)fail('هذا اللقب مو محجوز لك')
   state.reserved=state.reserved.filter(r=>r!==hold);note(m,'ألغيتي حجز: '+hold.title);return {ok:true}
  }
  const p=env.products.find(x=>x.id===req.product);if(!p)fail('المنتج غير موجود')
  let cost=p.price,detail='',copy
  if(p.id==='rename'){
   const title=freeTitle(state,req.values?.[0],m);state.used.push({key:clean(m.title),owner:m.id});state.reserved=state.reserved.filter(r=>r.key!==clean(title));detail=m.title+' ← '+title;m.title=title
  }else if(p.id==='reserve'){
   if(holdsOf(state,m).length>=2)fail('ما تقدرين تحجزين أكثر من لقبين')
   const title=freeTitle(state,req.values?.[0],m),key=clean(title);if(key===clean(m.title))fail('هذا لقبك الحالي');if(state.reserved.some(r=>r.key===key))fail('حاجزته من قبل')
   state.reserved.push({key,title,owner:m.id});detail='حجزت: '+title
  }else if(p.id==='visit'){detail='زيارة إلى '+text(req.values?.[0],2,40,'اسم المكان')
  }else if(p.id==='tag'){copy=m.title+' ⊰ 𝑵𝑶𝑽𝑨 𝑽𝑶𝒓𝑻𝑬𝒙';detail=copy
  }else if(p.id==='unwarn'){if(!m.warnings)fail('ما عندك إنذارات');m.warnings--;detail='باقي '+m.warnings+' إنذار'
  }else if(p.id==='swap'){
   const target=find(state,req.values?.[0]);if(!target||target.id===m.id)fail('اكتبي لقب عضوة أخرى مسجلة في النقابة')
   if((state.swaps||[]).some(s=>['pending','active'].includes(s.status)&&(s.a===m.id||s.b===m.id)))fail('لديك طلب تبديل قائم بالفعل')
   if((state.swaps||[]).some(s=>['pending','active'].includes(s.status)&&(s.a===target.id||s.b===target.id)))fail('العضوة الأخرى لديها طلب تبديل قائم')
   cost=6000;if(m.coins<cost)fail('رصيدك ما يكفي')
   state.swaps.push({id:env.id(),a:m.id,b:target.id,aTitle:m.title,bTitle:target.title,status:'pending',createdAt:now,expiresAt:now+3*86400000})
   m.coins-=cost;note(m,'طلب تبديل ألقاب',cost,'بانتظار موافقة '+target.title);note(target,'وصلك طلب تبديل ألقاب من '+m.title,0,'راجعي البنك للموافقة أو الرفض')
   return {ok:true,pending:true}
  }else if(p.id==='rare'){
   if(m.rareUntil>now)fail('عندك لقب نادر نشط بالفعل')
   const title=text(req.values?.[0],2,30,'اللقب النادر'),key=clean(title)
   if(key===clean(m.title)||state.members.some(x=>clean(x.title)===key)||state.reserved.some(x=>x.key===key)||state.used.some(x=>x.key===key)||state.rareTitles.some(x=>x.key===key))fail('هذا اللقب مستخدم أو محجوز أو سبق استخدامه')
   if(m.coins<2000)fail('رصيدك ما يكفي')
   cost=2000;m.coins-=cost;m.rareTitle=title;m.rareUntil=now+3*86400000;state.rareTitles.push({key,title,owner:m.id,until:m.rareUntil});detail='لقب نادر: '+title+' لمدة 3 أيام'
  }else if(p.id==='branch'){
   const branch=text(req.values?.[0],2,60,'اسم النقابة الجديدة'),kind=clean(req.values?.[1])
   const monthly=['شهري','شهر','monthly'].includes(kind),permanent=['دائم','للأبد','permanent'].includes(kind)
   if(!monthly&&!permanent)fail('اكتبي نوع الانتقال: شهري أو دائم')
   cost=monthly?100000:300000;if(m.coins<cost)fail('رصيدك ما يكفي')
   m.coins-=cost
   const payload={name:m.title,rank:m.rank,coins:m.coins,warnings:m.warnings,code:'لا يتم تصدير الرمز السري؛ تواصلي مع الأونر لإنشاء رمز جديد',branch}
   copy=JSON.stringify(payload,null,2)
   state.transfers.push({member:m.id,branch,kind:monthly?'monthly':'permanent',status:monthly?'monthly':'completed',startedAt:now,returnAt:monthly?now+30*86400000:0,snapshot:{...m}})
   state.members=state.members.filter(x=>x.id!==m.id);for(const t of Object.keys(state.sessions))if(state.sessions[t]===m.id)delete state.sessions[t]
   note(m,'انتقال إلى '+branch,cost,monthly?'انتقال شهري لمدة شهر':'انتقال دائم')
   return {copy,transfer:true}
  }else fail('المنتج غير مفعل')
  if(m.coins<cost)fail('رصيدك ما يكفي')
  m.coins-=cost;note(m,p.name,cost,detail);return {copy}
 }
 if(!env.ownerCode||req.ownerCode!==env.ownerCode)fail('رمز الأونر غلط')
 if(action==='activity')return {items:state.log.slice(0,100).map(x=>({who:state.members.find(m=>m.id===x.member)?.title||'',text:x.text,detail:x.detail||'',cost:x.cost,time:x.time}))}
 if(action==='list')return {members:state.members.map(m=>view(state,m)),ranks:env.ranks,transfers:(state.transfers||[]).filter(t=>t.kind==='monthly'&&t.status==='monthly').map(t=>({memberId:t.member,title:t.snapshot.title,branch:t.branch,returnAt:t.returnAt}))}
 if(action==='addMember'){
  const title=freeTitle(state,req.title),code=text(req.code,4,20,'الرمز');if(!env.ranks.includes(req.rank))fail('الرتبة غير معروفة')
  const m={id:env.id(),title,rank:req.rank,code:env.hash(code),coins:Math.max(0,Math.trunc(Number(req.coins))||0),warnings:0};state.members.push(m);note(m,'انضميتي للنقابة');return {ok:true}
 }
 if(action==='forceReturn'){
  const t=(state.transfers||[]).find(x=>x.member===req.memberId&&x.kind==='monthly'&&x.status==='monthly');if(!t)fail('لا يوجد انتقال شهري نشط')
  const old=t.snapshot
  if(state.members.some(x=>x.id===old.id))fail('العضوية موجودة بالفعل')
  state.members.push({...old,transferPending:false});t.status='returned';t.returnedAt=now
  note(state.members[state.members.length-1],'رجعتي للنقابة الأصلية');return {ok:true}
 }
 const m=find(state,req.title);if(!m)fail('ما فيه عضوة بهذا اللقب')
 if(action==='coins'){const amount=Math.trunc(Number(req.amount));if(!amount)fail('اكتبي المبلغ');m.coins=Math.max(0,m.coins+amount);note(m,'تعديل رصيد: '+amount)
 }else if(action==='resetCode'){m.code=env.hash(text(req.code,4,20,'الرمز'));for(const t of Object.keys(state.sessions))if(state.sessions[t]===m.id)delete state.sessions[t];note(m,'الأونر غير رمزك السري')
 }else if(action==='warn'){m.warnings++;note(m,'إنذار جديد')
 }else if(action==='setRank'){if(!env.ranks.includes(req.rank))fail('الرتبة غير معروفة');m.rank=req.rank;note(m,'رتبتك الجديدة: '+req.rank)
 }else if(action==='kickTemp'||action==='kickPerm'){
  const reason=text(req.reason,2,200,'السبب');let until=0;if(action==='kickTemp'){const amount=Math.trunc(Number(req.amount));if(!(amount>0&&amount<=365))fail('المدة لازم من 1 إلى 365');until=now+amount*(req.unit==='hours'?3600000:86400000)}
  m.ban={type:until?'temp':'perm',reason,at:now,until};note(m,banText(m.ban))
 }else if(action==='unban'){if(!m.ban)fail('هي مو مطرودة');delete m.ban;note(m,'انفك الطرد')
 }else fail('طلب غير معروف')
 return {ok:true}
}
