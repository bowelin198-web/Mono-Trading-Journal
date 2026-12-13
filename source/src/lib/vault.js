import {read,commit} from "./db"
import {parsePayload, accountKeyFrom} from "./trades"
import {parseStrategy, parseAccount, parseBacktest} from "./workspaces"
import {detectImageType, MAX_IMAGE_BYTES, MAX_IMAGES} from "./image-files"

const utf = new TextEncoder(), decoder = new TextDecoder()
const random = n => crypto.getRandomValues(new Uint8Array(n))
const digest = async email => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",utf.encode(email))),b=>b.toString(16).padStart(2,"0")).join("")
async function derive(password,salt) {
  const input=await crypto.subtle.importKey("raw",utf.encode(password),"PBKDF2",false,["deriveKey"])
  return crypto.subtle.deriveKey({name:"PBKDF2",hash:"SHA-256",iterations:600000,salt},input,{name:"AES-GCM",length:256},false,["encrypt","decrypt"])
}
async function seal(key,bytes,tag="journal") {
  const iv=random(12)
  const encrypted=await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:utf.encode("MONO1:"+tag)},key,bytes)
  const result=new Uint8Array(12+encrypted.byteLength)
  result.set(iv); result.set(new Uint8Array(encrypted),12)
  return result
}
async function unseal(key,bytes,tag="journal") {
  return new Uint8Array(await crypto.subtle.decrypt({name:"AES-GCM",iv:bytes.subarray(0,12),additionalData:utf.encode("MONO1:"+tag)},key,bytes.subarray(12)))
}
let active
export const session=()=>{if(!active) throw Error("locked"); return active}
export const lock=()=>{ active=undefined }
export const hasUsers=async()=> (await read("profiles"))>0
export async function enter(email,password,create) {
  email=email.trim().toLowerCase()
  if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length>254) throw Error("email")
  if(password.length<8||password.length>256) throw Error("length")
  const id=await digest(email), old=await read("profiles",id)
  if(create&&old) throw Error("exists")
  if(!create&&!old) throw Error("credentials")
  const salt=old?.salt || random(16), key=await derive(password,salt)
  let data={accounts:[{accountKey:"default",name:"",notes:"",revision:0}],strategies:[],trades:[],backtests:[]}
  if(old) {
    try {data=JSON.parse(decoder.decode(await unseal(key,old.body)))}
    catch { throw Error("credentials") }
  }
  const user={email,id,salt,key,version:old?.version,data}
  if(!old) await persist(user,data)
  active=user
}
export async function persist(user,data,inserts=[],removals=[],replace=false) {
  const version=crypto.randomUUID()
  const body=await seal(user.key,utf.encode(JSON.stringify(data)))
  await commit(user.id,user.version,{version,salt:user.salt,body},inserts,removals,replace)
  if(active===user || user.version===undefined) {
    user.version=version
    user.data=data
  }
}
// MONO1 | salt (16) | manifest length (4, big endian) | sealed manifest | sealed images.
// The authenticated manifest specifies the exact image IDs, sizes and order.
export async function backup() {
  const user=session(), {data,version}=user
  validate(data)
  const body=await seal(user.key,utf.encode(JSON.stringify(data)))
  const header=new Uint8Array(25)
  header.set(utf.encode("MONO1")); header.set(user.salt,5)
  new DataView(header.buffer).setUint32(21,body.length)
  const parts=[header,body]
  for(const meta of allImages(data))parts.push((await picture(user,meta)).packet)
  if((await read("profiles",user.id)).version!==version) throw Error("其他页面已修改记录，请刷新并重新登录")
  return new Blob(parts,{type:"application/octet-stream"})
}
export async function previewRestore(file,password) {
  const user=session(), expected=user.version
  const part=async(start,end)=>new Uint8Array(await file.slice(start,end).arrayBuffer())
  const header=await part(0,25)
  check(header.length===25&&decoder.decode(header.slice(0,5))==="MONO1")
  const length=new DataView(header.buffer).getUint32(21)
  let offset=25+length
  check(length>=28 && offset<=file.size)
  const sourceKey=await derive(password,header.slice(5,21))
  const data=JSON.parse(decoder.decode(await unseal(sourceKey,await part(25,offset))))
  validate(data)
  const inserts=[]
  for(const meta of allImages(data)){
    const end=offset+meta.size+28
    check(end<=file.size)
    const bytes=await unseal(sourceKey,await part(offset,end),meta.id)
    checkImage(meta,bytes)
    inserts.push([meta.id,await seal(user.key,bytes,meta.id)])
    offset=end
  }
  check(offset===file.size)
  return {summary:counts(data),apply:async()=>{
    check(session()===user&&user.version===expected)
    await persist(user,data,inserts,[],true)
  }}
}
function check(condition){if(!condition)throw Error("invalid")}
function checkImage(meta,bytes){
  check(bytes.length===meta.size && meta.size>0 && meta.size<=MAX_IMAGE_BYTES && !!meta.type && detectImageType(bytes)===meta.type)
}
export async function attach(user,file) {
  if(!file.size||file.size>MAX_IMAGE_BYTES) throw Error("请检查图片文件")
  const bytes=new Uint8Array(await file.arrayBuffer())
  const meta={id:crypto.randomUUID(),size:file.size,name:file.name,type:file.type}
  try { checkImage(meta,bytes) } catch {throw Error("请检查图片文件")}
  return [meta,await seal(user.key,bytes,meta.id)]
}
async function picture(user,meta){
  const packet=await read("images",user.id+":"+meta.id)
  const bytes=await unseal(user.key,packet,meta.id)
  checkImage(meta,bytes)
  return {packet,bytes}
}
export async function readImage(meta){
  const {bytes}=await picture(session(),meta)
  return new Blob([bytes],{type:meta.type})
}
export const allImages=data=>data.trades.flatMap(t=>t.images)
export const counts=data=>[data.accounts.length,data.trades.length,allImages(data).length,data.strategies.length,data.backtests.length]
function validate(data) {
  const {accounts,trades,strategies,backtests}=data
  for(const list of [accounts,trades,strategies,backtests]) {
    check(Array.isArray(list))
    const ids=new Set()
    for(const item of list){
      const id=list===accounts?item.accountKey:item.id
      check(list===accounts ? typeof id==="string"&&accountKeyFrom(id)===id : Number.isSafeInteger(id)&&id>0)
      check(!ids.has(id) && Number.isSafeInteger(item.revision) && item.revision>=0)
      ids.add(id)
    }
  }
  const accountIds=new Set(accounts.map(a=>a.accountKey)), strategyIds=new Set(strategies.map(s=>s.id))
  check(accountIds.has("default"))
  for(const a of accounts) parseAccount(a.accountKey==="default"&&a.name===""?{...a,name:"Default"}:a)
  for(const s of strategies) parseStrategy(s)
  for(const b of backtests) {parseBacktest(b); check(strategyIds.has(b.strategyId))}
  const imageIds=new Set()
  for(const trade of trades) {
    parsePayload(trade)
    check(accountIds.has(trade.accountKey) && (trade.strategyId===null || strategyIds.has(trade.strategyId)))
    check(Array.isArray(trade.images)&&trade.images.length<=MAX_IMAGES)
    for(const meta of trade.images) {
      check(typeof meta.name==="string"&&typeof meta.id==="string"&&meta.id!=="default"&&accountKeyFrom(meta.id)===meta.id&&!imageIds.has(meta.id))
      check(Number.isSafeInteger(meta.size)&&meta.size>0&&meta.size<=MAX_IMAGE_BYTES)
      imageIds.add(meta.id)
    }
  }
}
