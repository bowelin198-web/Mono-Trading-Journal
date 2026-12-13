import {createRoot} from "react-dom/client"
import {useState,useEffect} from "react"
import {ArrowRight,Eye,EyeOff,LockKeyhole,HardDrive} from "lucide-react"
import Journal from "./app/journal"
import StrategyLab from "./app/strategies/strategy-lab"
import {LanguageProvider, LanguageToggle,useLanguage} from "./app/language"
import {enter,hasUsers,session,lock} from "./lib/vault"
import {Actions} from "./personal"

function ChartArt(){
  const price=[154,148,159,142,128,134,128,118,129,139,125,105,111,92,98,84,70,64,76,89,79,87,96,80,71,75,56,38,45,53,42,26,32,18]
  return <svg viewBox="0 0 488 210" aria-hidden="true" className="chart-art">
    <defs><pattern id="grid" width="56" height="40" patternUnits="userSpaceOnUse"><path d="M56 0H0V40" fill="none" stroke="#444" strokeWidth=".8"/></pattern></defs>
    <rect width="488" height="201" fill="url(#grid)"/>
    <path d="M0 164 Q80 146 115 136 T206 90 T291 94 T380 68 T488 36" fill="none" stroke="#858585" strokeDasharray="3 4"/>
    {price.slice(1).map((p,i)=>{
      let prev=price[i],x=18+i*14
      return <g key={i} stroke="#f7f7f7" strokeWidth="1.2">
        <path d={'M'+x+' '+(Math.min(prev,p)-4-(i*7)%12)+'V'+(Math.max(prev,p)+4+(i*11)%9)}/>
        <rect x={x-3.5} y={Math.min(prev,p)} width="7" height={Math.abs(prev-p)} fill={p<prev?"white":"#171717"}/>
        <rect x={x-4} y={200-((i*17)%23+6)} height={(i*17)%23+6} width="8" stroke="none" fill={p<prev?"#585858":"#343434"}/>
      </g>
    })}
  </svg>
}
function Auth({onEnter}){
  const {language}=useLanguage(), en=language==="en"
  const [create,setCreate]=useState(true),[busy,setBusy]=useState(false),[show,setShow]=useState(false)
  const [error,setError]=useState(""),[ready,setReady]=useState(false)
  useEffect(()=>{
    if(!globalThis.crypto?.subtle||!globalThis.crypto.randomUUID){setError("unsupported");return}
    hasUsers().then(found=>{setCreate(!found); setReady(true)}).catch(()=>setError("storage"))
  },[])
  const errors=en?{
    storage:"Browser storage unavailable. Allow site data and try again.",unsupported:"Open this site over HTTPS or localhost in a current browser.",
    credentials:"Email or password incorrect, or no profile here.",length:"Use 8–256 characters.",email:"Enter a valid email.",exists:"This email is registered here. Sign in instead.",match:"Passwords do not match."
  }:{
    storage:"无法使用浏览器存储，请允许保存网站数据后重试。",unsupported:"请用新版浏览器通过 HTTPS 或 localhost 打开。",
    credentials:"邮箱或密码不正确，或此浏览器尚未注册。",length:"密码需为 8–256 个字符。",email:"请填写正确的邮箱。",exists:"本机已注册该邮箱，请切换至登录。",match:"两次输入的密码不一致。"
  }
  async function submit(event){
    event.preventDefault()
    if(busy||!ready)return
    const form=new FormData(event.currentTarget), password=String(form.get("password"))
    if(create&&password!==form.get("repeat")){setError("match");return}
    setBusy(true);setError("")
    try{await enter(String(form.get("email")),password,create);onEnter()}
    catch(e){setError(e.message);setBusy(false)}
  }
  const action=create?(en?"Create local profile":"注册本机账号"):(en?"Sign in":"登录")
  return <div className="gate">
    <header className="topbar">
      <div className="brand"><span className="brand-symbol"><i/><i/><i/></span><strong>MONO<span> / </span></strong><span className="brand-caption">{en?"Trading Journal":"交易手记"}</span></div>
      <div className="header-tools"><LanguageToggle/></div>
    </header>
    <main className="access-wrap">
      <div className="access-card">
        <section className="cover">
          <div><div className="micro"><span className="thin-rule"/> YOUR TRADING JOURNAL</div>
            <h1>{en?"Trading journal.":"交易手记."}</h1>
            <p>{en?"Log each decision. Review every trade.":"记录每次决策，让复盘有迹可循。"}</p>
          </div>
          <ChartArt/>
          <div className="cover-caption"><span>MONO &nbsp; / &nbsp; PERSONAL</span><span>VOL. 01</span></div>
        </section>
        <section className="access-panel">
          <div className="choices">{[false,true].map(v=><button key={String(v)} disabled={!ready||busy} aria-pressed={create===v} onClick={()=>{setCreate(v);setError("");setShow(false)}}>{v?(en?"Register":"注册"):(en?"Sign in":"登录")}</button>)}</div>
          <form onSubmit={submit}>
            <label>{en?"Email":"邮箱"}<input type="email" name="email" autoComplete="username" required maxLength={254} placeholder="name@example.com"/></label>
            <label>{en?"Password":"密码"}<span className="secret"><input type={show?"text":"password"} name="password" placeholder={en?"At least 8 characters":"至少 8 位字符"} autoComplete={create?"new-password":"current-password"} required minLength={8} maxLength={256}/>
              <button type="button" onClick={()=>setShow(!show)} aria-label={en?"Show or hide password":"显示或隐藏密码"}>{show?<EyeOff size={17}/>:<Eye size={17}/>}</button></span></label>
            {create&&<label>{en?"Confirm password":"确认密码"}<input type={show?"text":"password"} name="repeat" placeholder={en?"Re-enter password":"再次输入密码"} autoComplete="new-password" required maxLength={256}/></label>}
            {error&&<p role="alert" className="warning">{errors[error]||errors.storage}</p>}
            <button className="main-action" disabled={busy||!ready}>{busy?(en?"Opening…":"正在打开…"):action}<ArrowRight size={17}/></button>
          </form>
          <div className="local-note"><LockKeyhole size={15}/><p>{en?"Your email is a local ID only. No verification, password reset or cloud sync. Save your password and export backups.":"邮箱仅作本机账号名，不发验证邮件。数据只存在此浏览器，不跨设备同步。密码无法找回，请妥善保存并定期备份。"}</p></div>
        </section>
      </div>
    </main>
    <footer className="gate-bottom"><HardDrive size={15}/>{en?"Moving devices? Register here, then open Backup & restore.":"更换设备？先在此注册，再从「备份与恢复」导入原文件。"}</footer>
  </div>
}
function App(){
  const [signed,setSigned]=useState(false),[account,setAccount]=useState("default"),[lab,setLab]=useState(false),[revision,setRevision]=useState(0)
  function reset(){
    if(location.hash) {
      try{ history.replaceState(null,"",location.href.split("#")[0]) }
      catch { location.hash="" }
    }
    setAccount("default");setLab(false);setRevision(n=>n+1);window.scrollTo(0,0)
  }
  function logout(){lock();setSigned(false);reset()}
  useEffect(()=>{
    if(!signed)return
    function route(){
      const hash=location.hash
      setLab(hash==="#strategies"||hash==="#lab-main")
      if(hash.startsWith("#account/")){
        const key=hash.slice(9)
        setAccount(session().data.accounts.some(a=>a.accountKey===key)?key:"default")
      }
      if(!["#journal","#lab-main"].includes(hash))window.scrollTo(0,0)
    }
    window.addEventListener("hashchange",route)
    return ()=>window.removeEventListener("hashchange",route)
  },[signed])
  if(!signed)return <Auth onEnter={()=>{reset();setSigned(true)}}/>
  return <Actions.Provider value={{logout,reset}}>{lab?<StrategyLab/>:<Journal key={revision+account} accountKey={account}/>}</Actions.Provider>
}
createRoot(document.getElementById("root")!).render(<LanguageProvider><App/></LanguageProvider>)
