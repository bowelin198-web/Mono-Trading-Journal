import {parseAccount,parseStrategy,parseBacktest} from "./workspaces"
import {parsePayload,summarize,netPnl,holdingMinutes,tradeR} from "./trades"
import {session,persist,attach} from "./vault"
import {MAX_IMAGES} from "./image-files"

const emptyError=()=>{throw Error("记录格式不正确")}
const conflict=()=>{throw Error("其他页面已修改记录，请刷新并重新登录")}
function performanceFor(strategy,trades){
  const group=trades.filter(t=>t.strategyId===strategy.id)
  const {total,winRate,avgR}=summarize(group)
  return {...strategy,actual:{count:group.length,net:total,winRate,avgR}}
}

// The original UI paths are now purely local commands. No requests are sent.
let busy=false
export async function jsonRequest(path,method="GET",body){
  const url=new URL(path,"https://local.invalid")
  const [, ,collection,id]=url.pathname.split("/")
  const user=session(), current=user.data
  const {trades,strategies,accounts,backtests}=current
  const order=(a,b)=>b.tradeDate.localeCompare(a.tradeDate)||b.id-a.id
  if(method==="GET"){
    switch(collection){
      case "trades":return {trades:trades.filter(t=>t.accountKey===url.searchParams.get("account")).sort(order)}
      case "accounts":return {accounts}
      case "strategies":return {strategies:strategies.map(s=>performanceFor(s,trades))}
      case "backtests":return {backtests:backtests.filter(b=>b.strategyId===Number(url.searchParams.get("strategy")))}
      default:return emptyError()
    }
  }
  if(busy)conflict()
  busy=true
  try{
    const list=current[collection], creating=method==="POST"
    const old=creating?null:list.find(x=>String(x.accountKey && collection==="accounts"?x.accountKey:x.id)===id)
    if(!creating&&(!old || (body?.revision!==undefined&&body.revision!==old.revision)))conflict()
    if(method==="DELETE"){
      if(!["trades","backtests"].includes(collection))emptyError()
      await persist(user,{...current,[collection]:list.filter(x=>x!==old)},[],(old.images||[]).map(i=>i.id))
      return {id:old.id}
    }
    const revision=creating?0:old.revision+1
    const key=collection==="accounts"?undefined:creating?list.reduce((n,x)=>Math.max(n,x.id+1),1):old.id
    let item, result
    const inserts=[], removals=[]
    const hasStrategy=n=>strategies.some(s=>s.id===n)
    if(collection==="accounts"){
      item={...parseAccount(body),accountKey:old?.accountKey??crypto.randomUUID(),revision}
      result={account:item}
    } else if(collection==="strategies"){
      item={...parseStrategy(body),id:key,revision}
      result={strategy:performanceFor(item,trades)}
    } else if(collection==="backtests"){
      item={...parseBacktest(body),id:key,revision}
      if(!hasStrategy(item.strategyId))emptyError()
      result={backtest:item}
    } else if(collection==="trades"){
      const raw=JSON.parse(body.get("payload")),files=body.getAll("images")
      if(old&&raw.revision!==old.revision)conflict()
      const input=parsePayload(raw), keeps=raw.keepImageIds
      if(!accounts.some(a=>a.accountKey===input.accountKey) || (input.strategyId!==null&&!hasStrategy(input.strategyId)))emptyError()
      const images=(old?.images||[]).filter(x=>keeps.includes(x.id))
      if(images.length!==keeps.length||images.length+files.length>MAX_IMAGES)emptyError()
      for(const img of old?.images||[])if(!keeps.includes(img.id))removals.push(img.id)
      for(const file of files){
        const [meta,packet]=await attach(user,file)
        images.push(meta); inserts.push([meta.id,packet])
      }
      const now=new Date().toISOString()
      item={...input,id:key,revision,images,createdAt:old?.createdAt||now,updatedAt:now}
      result={trade:item}
    } else emptyError()
    const rows=creating?(collection==="accounts"?[...list,item]:[item,...list]):list.map(x=>x===old?item:x)
    await persist(user,{...current,[collection]:rows},inserts,removals)
    return result
  } finally {busy=false}
}
export async function localRequest(path,{method,body}){
  const result=await jsonRequest(path,method,body)
  return {ok:true,json:async()=>result}
}

export function csv(en){
  const {accounts,trades,strategies}=session().data
  const rows=[(en?"Account,Date,Symbol,Market,Side,Opened UTC,Closed UTC,Minutes,Strategy,Setup,Entry,Exit,Stop,Target,Gross USD,Fees USD,Net USD,Risk USD,R,Followed plan,Emotion,Notes,Screenshots":
    "交易账号,交易日期,品种,市场,方向,开仓 UTC,平仓 UTC,持仓分钟,策略,入场依据,入场价,出场价,止损,止盈,毛盈亏 USD,手续费 USD,净盈亏 USD,计划风险 USD,R 倍数,遵守计划,状态,复盘笔记,截图数量").split(",")]
  for(const t of trades) rows.push([accounts.find(a=>a.accountKey===t.accountKey)?.name||(en?"Default":"默认账号"),t.tradeDate,t.symbol,t.market,t.side,t.openedAt,t.closedAt,holdingMinutes(t.openedAt,t.closedAt),strategies.find(s=>s.id===t.strategyId)?.name,t.setup,t.entryPrice,t.exitPrice,t.stopLoss,t.takeProfit,t.pnl,t.fees,Number(netPnl(t).toFixed(8)),t.riskAmount,tradeR(t),t.followedPlan,t.emotion,t.notes,t.images.length])
  function quote(value){
    const str=String(value??"")
    const prefix=typeof value==="string"&&/^\s*[=+@-]/.test(str)?"'":""
    return '"'+prefix+str.replaceAll('"','""')+'"'
  }
  return new Blob(["\ufeff"+rows.map(row=>row.map(quote).join(",")).join("\r\n")],{type:"text/csv;charset=utf-8"})
}
