import fs from 'node:fs'
import crypto from 'node:crypto'
import {handle,fresh} from '../core.js'

const db=JSON.parse(fs.readFileSync(new URL('../database.json',import.meta.url),'utf8'))

async function redis(...command){
const url=process.env.KV_REST_API_URL||process.env.UPSTASH_REDIS_REST_URL
const token=process.env.KV_REST_API_TOKEN||process.env.UPSTASH_REDIS_REST_TOKEN
if(!url||!token)throw new Error('قاعدة البيانات مو مربوطة')
const res=await fetch(url,{method:'POST',headers:{authorization:'Bearer '+token},body:JSON.stringify(command)})
const out=await res.json()
if(out.error)throw new Error('مشكلة في قاعدة البيانات')
return out.result
}

async function lock(){
const id=crypto.randomUUID()
for(let i=0;i<40;i++){
if(await redis('SET','nova:lock',id,'NX','PX',8000))return ()=>redis('EVAL',"if redis.call('get',KEYS[1])==ARGV[1] then return redis.call('del',KEYS[1]) end return 0",1,'nova:lock',id)
await new Promise(r=>setTimeout(r,150))
}
throw new Error('الموقع مشغول، جربي مرة ثانية')
}

const readOnly=new Set(['me','activity','list','backup'])

const env={
products:db.products,
ranks:Object.values(db.ranks).flat(),
ownerCode:process.env.NOVA_OWNER_CODE||'',
hash:v=>crypto.createHash('sha256').update('nova:'+v).digest('hex'),
id:()=>crypto.randomBytes(24).toString('hex')
}

export default async function api(req,res){
res.setHeader('cache-control','no-store')
if(req.method!=='POST')return res.status(200).json({live:true})
try{
const body=typeof req.body==='string'?JSON.parse(req.body):req.body
const failKey='nova:fail:'+String(req.headers['x-forwarded-for']||'').split(',')[0]
if(Number(await redis('GET',failKey))>=10)return res.status(429).json({error:'محاولات كثيرة، جربي بعد 10 دقايق'})
try{
if(readOnly.has(body.action)){
const raw=await redis('GET','nova:state')
const state=raw?JSON.parse(raw):fresh()
const out=handle(state,body,env)
if(raw&&JSON.stringify(state)===raw)return res.status(200).json(out)
}
const unlock=await lock()
try{
const state=JSON.parse(await redis('GET','nova:state'))||fresh()
const out=handle(state,body,env)
state.log=state.log.slice(0,500)
state.sessions=Object.fromEntries(Object.entries(state.sessions).slice(-200))
await redis('SET','nova:state',JSON.stringify(state))
return res.status(200).json(out)
}finally{
await unlock()
}
}catch(e){
if(['الرمز غلط','رمز الأونر غلط'].includes(e.message)||e.message.startsWith('ما فيه عضوة')){
await redis('INCR',failKey)
await redis('EXPIRE',failKey,600)
}
throw e
}
}catch(e){
res.status(400).json({error:e.message})
}
}
