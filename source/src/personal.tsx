import {useState,useContext,createContext,useRef} from "react"
import {Download,Upload,Database,FileSpreadsheet,LogOut,ArrowLeft} from "lucide-react"
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription} from "./components/ui/dialog"
import {useLanguage} from "./app/language"
import {session,counts,backup,previewRestore} from "./lib/vault"
import {csv} from "./lib/client-api"

export const Actions=createContext({logout:()=>{},reset:()=>{}})
function download(blob,extension){
  const url=URL.createObjectURL(blob)
  const a=document.createElement("a")
  a.href=url;a.download="MONO-"+new Date().toISOString().slice(0,19).replaceAll(":","-")+"."+extension
  document.body.append(a);a.click();a.remove()
  setTimeout(()=>URL.revokeObjectURL(url),60000)
}
export function PersonalTools(){
  const [open,setOpen]=useState(false), [file,setFile]=useState<File|null>(null)
  const [busy,setBusy]=useState(false),[notice,setNotice]=useState(""),[review,setReview]=useState(null)
  const {logout,reset}=useContext(Actions), {language,t}=useLanguage(), en=language==="en"
  const picker=useRef<HTMLInputElement>(null)
  const title=en?"Backup & restore":"备份与恢复"
  const labels=en?["Accounts","Trades","Images","Strategies","Backtests"]:["交易账号","交易记录","截图","策略","回测"]
  function cancel(){setNotice("");setReview(null);setFile(null)}
  function change(value){if(!busy){cancel();setOpen(value)}}
  async function run(action){
    if(busy)return
    setBusy(true);setNotice("")
    try{await action()}
    catch(e){
      setNotice(e.message.includes("其他页面")||e.message.includes("空间不足")?t(e.message):file&&!review?
        (en?"Wrong backup password, damaged or incompatible file. No data changed.":"备份密码错误、文件损坏或版本不兼容。原数据未改变。"):
        (en?"Operation failed. Check storage and reload. Your data is unchanged.":"操作未完成，请检查存储空间并刷新重试。原数据未改变。"))
    }finally{setBusy(false)}
  }
  async function save(){
    download(await backup(),"mono")
    setNotice(en?"Download requested. Keep the file and original password safe.":"已发起下载，请检查下载目录，保管好文件和原密码。")
  }
  const summary=(values)=><div className="totals">{labels.map((label,i)=><div key={i}><strong>{values[i]}</strong>{label}</div>)}</div>
  const items=[
    [Download,en?"Encrypted backup":"导出加密备份",en?"All accounts, strategies, backtests and screenshots (.mono)":"包含全部交易账号、策略、回测与截图（.mono）",()=>run(save)],
    [Upload,en?"Restore backup":"从备份恢复",en?"Verify the file before you replace any data.":"先验证文件，确认后再替换本机数据。",()=>picker.current?.click()],
    [FileSpreadsheet,en?"Export trades to CSV":"导出交易明细 CSV",en?"Unencrypted, no images. Not a backup.":"明文文件，不含截图，不能用于恢复。",()=>download(csv(en),"csv")]
  ] as const
  return <>
    <button type="button" title={title} aria-label={title} className="vault-control" onClick={()=>change(true)}><Database size={16}/><span>{title}</span></button>
    <Dialog open={open} onOpenChange={change}>
      <DialogContent className="workspace-dialog vault-dialog" onInteractOutside={e=>{if(busy)e.preventDefault()}}>
        <DialogHeader>
          <DialogTitle>{file?(en?"Restore backup":"从备份恢复"):title}</DialogTitle>
          <DialogDescription>{session().email} · {en?"This browser only":"仅保存在当前浏览器"}</DialogDescription>
        </DialogHeader>
        {!file?<>{summary(counts(session().data))}
          <div className="storage-list">{items.map(([Icon,name,desc,action])=>
            <button key={name} disabled={busy} onClick={action}><Icon size={19}/><span><strong>{name}</strong>{desc}</span></button>)}</div>
          <input hidden ref={picker} type="file" accept=".mono,application/octet-stream" onChange={e=>{
            const chosen=e.target.files?.[0]
            if(chosen){cancel();setFile(chosen)}
            e.target.value=""
          }}/>
          <button className="vault-foot" disabled={busy} onClick={logout}><LogOut size={16}/>{en?"Sign out and lock":"退出登录并锁定"}</button>
        </>:<>
          <p className="restore-name">{file.name}</p>
          {!review?<form onSubmit={e=>{
            e.preventDefault()
            const password=String(new FormData(e.currentTarget).get("pass"))
            run(async()=>setReview(await previewRestore(file,password)))
          }}>
            <label>{en?"Password used when exporting":"导出此文件时的登录密码"}<input name="pass" type="password" required autoComplete="off" maxLength={256}/></label>
            <button className="main-action" disabled={busy}>{en?"Verify and preview":"验证并预览"}</button>
          </form>:<>
            <strong>{en?"In this backup":"备份内容"}</strong>
            {summary(review.summary)}
            <p className="restore-info">{en?"This replaces every trading account, trade, screenshot, strategy and backtest in this local profile. Your sign-in stays the same. Back up your current data first.":"恢复将覆盖当前登录下的全部交易账号、交易、截图、策略及回测，登录邮箱和密码不变。建议先备份现有数据。"}</p>
            <button disabled={busy} className="main-action" onClick={()=>run(async()=>{
              await review.apply();reset()
              window.alert(en?"Backup restored.":"恢复成功，已返回交易总览。")
            })}>{en?"Confirm and replace my data":"确认覆盖并恢复"}</button>
          </>}
          <button className="vault-foot" disabled={busy} onClick={cancel}><ArrowLeft size={15}/>{en?"Cancel and go back":"取消并返回"}</button>
        </>}
        {(busy||notice)&&<p role="status" className="restore-info">{busy?(en?"Working…":"处理中，请稍候…"):notice}</p>}
      </DialogContent>
    </Dialog>
  </>
}
