"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { ArrowDownLeft, ArrowUpRight, ArrowRight, BookOpen, Check, CircleHelp, Cloud, FilePenLine, LockKeyhole, Plus, Search, SlidersHorizontal, Target, Trash2, X, Loader2, ImageIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from "@/components/ui/alert-dialog";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Empty, EmptyHeader, EmptyTitle, EmptyDescription, EmptyMedia } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { Toaster } from "@/components/ui/sonner";
import { LanguageToggle, useLanguage } from "./language";
import TradeScreenshots from "./trade-screenshots";
import AccountSwitcher from "./account-switcher";
import { PersonalTools } from "@/personal";
import { jsonRequest, localRequest } from "@/lib/client-api";
import type { TradingAccount, Strategy } from "@/lib/workspaces";
import { cumulative, emotionLabels, marketLabels, netPnl, parsePayload, summarize, tradeR, holdingMinutes, holdingLabel, localMinute, type Trade, type TradeImage } from "@/lib/trades";

const number = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const money = (n: number) => (n < 0 ? "−" : n > 0 ? "+" : "") + "$" + number.format(Math.abs(n));
const rLabel = (r: number | null) => r === null ? "—" : (r > 0 ? "+" : "") + r.toFixed(2) + "R";
function today() {
  const d = new Date();
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
}
type FormData = {
  openedAt: string; closedAt: string; strategyId: string;
  tradeDate: string; symbol: string; market: string; side: string; setup: string;
  entryPrice: string; exitPrice: string; stopLoss: string; takeProfit: string;
  pnl: string; riskAmount: string; fees: string; followedPlan: boolean; emotion: string; notes: string;
};
const blank = (): FormData => ({
  openedAt: "", closedAt: "", strategyId: "",
  tradeDate: today(), symbol: "", market: "crypto", side: "long", setup: "",
  entryPrice: "", exitPrice: "", stopLoss: "", takeProfit: "", pnl: "", riskAmount: "",
  fees: "", followedPlan: false, emotion: "calm", notes: "",
});
function Picker({ value, onChange, options, label, id, className = "" }: {
  value: string; onChange: (value: string) => void; options: Record<string, string>;
  label: string; id?: string; className?: string;
}) {
  const { t } = useLanguage();
  return <Select value={value} onValueChange={onChange}>
    <SelectTrigger id={id} aria-label={label} className={"picker " + className}><SelectValue /></SelectTrigger>
    <SelectContent position="popper">{Object.entries(options).map(([key, text]) => <SelectItem key={key} value={key}>{t(text)}</SelectItem>)}</SelectContent>
  </Select>;
}
function Field({ id, label, children, optional = false }: { id: string; label: string; children: ReactNode; optional?: boolean }) {
  const { t } = useLanguage();
  return <div className="field"><Label htmlFor={id}>{label}{optional && <span>{t("选填")}</span>}</Label>{children}</div>;
}
function EquityChart({ trades }: { trades: Trade[] }) {
  const { t } = useLanguage();
  const data = cumulative(trades);
  const values = [0, ...data.map(d => d.value)];
  const max = Math.max(1, ...values), min = Math.min(0, ...values);
  const pad = (max - min) * 0.15;
  const top = max + pad, bottom = min - pad;
  const y = (value: number) => 18 + (top - value) / (top - bottom) * 158;
  const x = (i: number) => 60 + i / Math.max(1, values.length - 1) * 642;
  const points = values.map((v, i) => x(i) + "," + y(v)).join(" ");
  return <div className={"equity-chart " + (!data.length ? "chart-empty" : "")}>
    <svg viewBox="0 0 736 212" role="img" aria-label={data.length ? t("累计净盈亏曲线，当前 ") + money(data[data.length - 1].value) : t("暂无交易数据，添加记录后显示累计净盈亏曲线")}>
      <defs><linearGradient id="chart-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#181818" stopOpacity=".12" /><stop offset="100%" stopColor="#181818" stopOpacity="0" /></linearGradient></defs>
      {[0, 1, 2, 3].map(i => <g key={i}>
        <line x1="60" x2="706" y1={20 + i * 52} y2={20 + i * 52} stroke="#e9e9e9" strokeDasharray="3 5" />
        <text x="46" y={24 + i * 52} textAnchor="end" fill="#828282" fontSize="12">{data.length ? Math.round(top - (top - bottom) * i / 3).toLocaleString("en-US") : i === 3 ? "0" : "—"}</text>
      </g>)}
      {data.length > 0 ? <>
        <line x1="60" x2="706" y1={y(0)} y2={y(0)} stroke="#b7b7b7" strokeDasharray="3 4" />
        <polygon points={"60,182 " + points + " 702,182"} fill="url(#chart-fill)" />
        <polyline points={points} fill="none" stroke="#151515" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        <circle cx={x(values.length - 1)} cy={y(values[values.length - 1])} r="4" fill="#151515" stroke="white" strokeWidth="2" />
        <text x="60" y="206" fill="#777" fontSize="12">{data[0].date.slice(5).replace("-", "/")}</text>
        <text x="704" y="206" textAnchor="end" fill="#777" fontSize="12">{data[data.length - 1].date.slice(5).replace("-", "/")}</text>
      </> : <line x1="60" x2="706" y1="176" y2="176" stroke="#b6b6b6" strokeDasharray="5 5" />}
    </svg>
    {!data.length && <div className="chart-empty-copy"><span>{t("你的曲线，从第一笔记录开始")}</span><small>{t("记录已平仓交易后自动生成")}</small></div>}
  </div>;
}

export default function Journal({ accountKey = "default" }: { accountKey?: string }) {
  const { t, language } = useLanguage();
  const [accounts, setAccounts] = useState<TradingAccount[]>([]);
  const [strategies, setStrategies] = useState<Strategy[]>([]);
  const [trades, setTrades] = useState<Trade[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [query, setQuery] = useState("");
  const [market, setMarket] = useState("all");
  const [period, setPeriod] = useState("all");
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<Trade | null>(null);
  const [form, setForm] = useState<FormData>(blank);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [images, setImages] = useState<TradeImage[]>([]);
  const [imageFiles, setImageFiles] = useState<File[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<Trade | null>(null);
  const [deleting, setDeleting] = useState(false);
  const load = useCallback(async () => {
    setLoading(true); setLoadError("");
    try {
      const [data, accountData, strategyData] = await Promise.all([
        jsonRequest<{ trades: Trade[] }>("/api/trades?account=" + encodeURIComponent(accountKey)),
        jsonRequest<{ accounts: TradingAccount[] }>("/api/accounts"),
        jsonRequest<{ strategies: Strategy[] }>("/api/strategies"),
      ]);
      setTrades(data.trades);
      setAccounts(accountData.accounts); setStrategies(strategyData.strategies);
    } catch (error) { setLoadError(error instanceof Error ? error.message : "连接失败，请重试"); }
    finally { setLoading(false); }
  }, [accountKey]);
  useEffect(() => { void load(); }, [load]);
  const filtered = useMemo(() => {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - (Number(period) || 0) + 1);
    const date = [cutoff.getFullYear(), String(cutoff.getMonth() + 1).padStart(2, "0"), String(cutoff.getDate()).padStart(2, "0")].join("-");
    return trades.filter(t => (market === "all" || t.market === market) &&
      (period === "all" || (t.tradeDate >= date && t.tradeDate <= today())) &&
      (!query || [t.symbol, t.setup, t.notes, strategies.find(strategy => strategy.id === t.strategyId)?.name ?? ""].some(v => v.toLowerCase().includes(query.trim().toLowerCase()))));
  }, [trades, strategies, market, period, query]);
  const stats = useMemo(() => summarize(filtered), [filtered]);
  const unavailable = !!loadError && trades.length === 0;
  const resetFilters = () => { setMarket("all"); setPeriod("all"); setQuery(""); };
  function openNew() {
    setEditing(null); setForm(blank()); setImages([]); setImageFiles([]); setFormError(""); setEditorOpen(true);
  }
  function openEdit(trade: Trade) {
    const newForm = blank();
    for (const key of Object.keys(newForm) as (keyof FormData)[]) {
      if (key === "followedPlan") newForm[key] = trade[key];
      else if (key === "openedAt" || key === "closedAt") newForm[key] = localMinute(trade[key]);
      else newForm[key] = trade[key] == null ? "" : String(trade[key]);
    }
    setEditing(trade); setForm(newForm); setImages(trade.images ?? []); setImageFiles([]); setFormError(""); setEditorOpen(true);
  }
  const change = <K extends keyof FormData>(key: K, value: FormData[K]) => setForm(previous => ({ ...previous, [key]: value }));
  async function save(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    setFormError("");
    let payload;
    try {
      const asISO = (value: string) => {
        if (!value) return null;
        const date = new Date(value);
        if (!Number.isFinite(date.getTime()) || localMinute(date.toISOString()) !== value) throw new Error("交易时间不正确");
        return date.toISOString();
      };
      payload = parsePayload({ ...form, accountKey, strategyId: form.strategyId ? Number(form.strategyId) : null, openedAt: asISO(form.openedAt), closedAt: asISO(form.closedAt) });
    }
    catch (error) { setFormError(error instanceof Error ? error.message : "请检查输入"); return; }
    setSaving(true);
    try {
      const body = new window.FormData();
      body.append("payload", JSON.stringify({ ...payload, keepImageIds: images.map(image => image.id), ...(editing ? { revision: editing.revision } : {}) }));
      imageFiles.forEach(file => body.append("images", file));
      const response = await localRequest(editing ? "/api/trades/" + editing.id : "/api/trades", {
        method: editing ? "PUT" : "POST", body,
      });
      const data = await response.json() as { error?: string; trade: Trade };
      if (!response.ok) throw new Error(data.error || "保存失败");
      setTrades(previous => (editing ? previous.map(t => t.id === editing.id ? data.trade : t) : [data.trade, ...previous])
        .sort((a, b) => b.tradeDate.localeCompare(a.tradeDate) || b.id - a.id));
      setEditorOpen(false);
      setImageFiles([]);
      toast.success(t(editing ? "交易记录已更新" : "交易记录已保存"));
    } catch (error) { setFormError(error instanceof Error ? error.message : "保存失败，你的输入已保留"); }
    finally { setSaving(false); }
  }
  async function remove() {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      const response = await localRequest("/api/trades/" + deleteTarget.id, { method: "DELETE" });
      const data = await response.json() as { error?: string; id: number };
      if (!response.ok) throw new Error(data.error || "删除失败");
      setTrades(previous => previous.filter(t => t.id !== deleteTarget.id));
      setDeleteTarget(null); toast.success(t("交易记录已删除"));
    } catch (error) { toast.error(t(error instanceof Error ? error.message : "删除失败")); }
    finally { setDeleting(false); }
  }
  const numericField = (key: keyof FormData, label: string, placeholder: string, min?: number, required = false) => <Field id={key} label={label} optional={!required}>
    <Input id={key} type="number" step="any" min={min} max="1000000000000" required={required} placeholder={placeholder} value={String(form[key])} onChange={e => change(key, e.target.value)} />
  </Field>;
  return <div className="app-shell">
    <a href="#main" className="skip-link">{t("跳转到交易总览")}</a>
    <header className="topbar">
      <a href="#" className="brand" aria-label={t("MONO 交易手记首页")}><span className="brand-symbol"><i /><i /><i /></span><strong>MONO<span> / </span></strong><span className="brand-caption">{t("交易手记")}</span></a>
      <nav aria-label={t("主导航")}><a href="#main" className="nav-active">{t("总览")}</a><a href="#journal">{t("交易记录")}</a><a href="#strategies">{t("策略与风格探索")}</a></nav>
      <div className="header-tools"><PersonalTools /><LanguageToggle /></div>
    </header>

    <main id="main" className="workspace">
      <div className="page-heading">
        <div><div className="eyebrow">YOUR TRADING JOURNAL</div><h1>{t("交易总览")}<span className="heading-period">.</span></h1><p>{t("记录每次决策，让复盘有迹可循。")}</p></div>
        <Button onClick={openNew} disabled={loading || !accounts.some(account => account.accountKey === accountKey)} className="new-trade"><Plus size={18} />{t("记录一笔交易")}</Button>
      </div>
      <AccountSwitcher accounts={accounts} accountKey={accountKey} onChange={setAccounts} />
      {loadError && <div className="error-banner" role="alert"><span>{t(loadError)}</span><Button variant="outline" onClick={() => void load()}>{t("重新连接")}</Button></div>}
      <div className="summary-toolbar"><span className="section-kicker">{t("表现概览 ")}<span>/ PERFORMANCE</span></span><Picker value={period} onChange={setPeriod} options={{ all: t("全部时间"), "30": t("最近 30 天"), "7": t("最近 7 天") }} label={t("统计时间范围")} /></div>
      <section className="stats-grid" aria-label={t("交易统计")}>
        <article className="stat-card primary-stat">
          <div className="stat-label">{t("累计净盈亏 ")}<ArrowUpRight size={18} /></div>
          {loading ? <Skeleton className="stat-skeleton" /> : <div className="stat-value">{unavailable ? "—" : money(stats.total)}</div>}
          <div className="stat-note">USD <span>{t("· 已扣除手续费")}</span></div>
        </article>
        <article className="stat-card">
          <div className="stat-label">{t("交易胜率 ")}<Target size={17} /></div>
          {loading ? <Skeleton className="stat-skeleton" /> : <div className="stat-value">{unavailable || stats.winRate === null ? "—" : stats.winRate.toFixed(1)}{!unavailable && stats.winRate !== null && <small>%</small>}</div>}
          <div className="stat-note">{stats.wins}{t(" 盈利 ")}<span>/ {stats.losses}{t(" 亏损 / ")}{stats.flat}{t(" 持平")}</span></div>
        </article>
        <article className="stat-card">
          <div className="stat-label">{t("平均 R 倍数 ")}<span title={t("单笔 R = 净盈亏 ÷ 计划风险金额。仅统计填写了风险金额的交易。")}><CircleHelp size={17} /></span></div>
          {loading ? <Skeleton className="stat-skeleton" /> : <div className="stat-value">{unavailable || stats.avgR === null ? "—" : (stats.avgR > 0 ? "+" : "") + stats.avgR.toFixed(2)}{!unavailable && stats.avgR !== null && <small>R</small>}</div>}
          <div className="stat-note">{t("净盈亏 ")}<span>{t("÷ 计划风险金额")}</span></div>
        </article>
        <article className="stat-card">
          <div className="stat-label">{t("已记录交易 ")}<BookOpen size={17} /></div>
          {loading ? <Skeleton className="stat-skeleton" /> : <div className="stat-value">{unavailable ? "—" : String(filtered.length).padStart(2, "0")}<small>{t("笔")}</small></div>}
          <div className="stat-note">{t("每一笔记录 ")}<span>{t("都是复盘的起点")}</span></div>
        </article>
      </section>
      <div className="analysis-grid">
        <section className="curve-panel">
          <div className="panel-heading"><div><h2>{t("盈亏曲线")}</h2><p>{t("当前筛选范围内的累计净盈亏")}</p></div><span className="unit">USD</span></div>
          {loading ? <Skeleton className="curve-skeleton" /> : unavailable ? <div className="chart-unavailable">{t("连接后显示你的盈亏曲线")}</div> : <EquityChart trades={filtered} />}
        </section>
        <section className="discipline-panel">
          <div className="panel-heading"><h2>{t("纪律执行")}</h2><Target size={19} /></div>
          <div className="discipline-center">
            <div className="discipline-ring" style={{ background: "conic-gradient(#181818 " + (stats.disciplineRate || 0) * 3.6 + "deg, #e9e9e9 0deg)" }}>
              <div><strong>{loading || unavailable || stats.disciplineRate === null ? "—" : Math.round(stats.disciplineRate) + "%"}</strong><span>{t("按计划执行")}</span></div>
            </div>
            <div className="discipline-count"><span><i className="legend-solid" />{t("遵守计划 ")}<b>{stats.disciplined}</b></span><span><i className="legend-light" />{t("偏离计划 ")}<b>{filtered.length - stats.disciplined}</b></span></div>
          </div>
          <p className="discipline-note">{t("复盘时，把执行质量与盈亏分开看。")}</p>
        </section>
      </div>
      <section id="journal" className="journal-panel">
        <div className="journal-heading"><div><h2>{t("交易记录 ")}<span>{filtered.length}</span></h2><p>{t("已平仓的交易，以及当时的思考。")}</p></div><span className="record-hint">{t("点击品种查看与编辑")}</span></div>
        <div className="filters">
          <div className="search-box"><Search size={17} /><Input value={query} onChange={e => setQuery(e.target.value)} placeholder={t("搜索品种、策略或复盘…")} aria-label={t("搜索交易")} />{query && <button aria-label={t("清除搜索")} onClick={() => setQuery("")}><X size={15} /></button>}</div>
          <div className="filter-select"><SlidersHorizontal size={16} /><Picker value={market} onChange={setMarket} options={{ all: t("全部市场"), ...marketLabels }} label={t("筛选市场")} /></div>
          {(query || market !== "all" || period !== "all") && <Button variant="ghost" onClick={resetFilters} className="clear-filters">{t("清除筛选")}</Button>}
        </div>
        <Table className="trade-table">
          <TableHeader><TableRow><TableHead>{t("日期")}</TableHead><TableHead>{t("品种 / 方向")}</TableHead><TableHead className="hide-mobile">{t("交易策略")}</TableHead><TableHead className="text-right">{t("净盈亏 ")}<span>USD</span></TableHead><TableHead className="hide-mobile text-right">{t("R 倍数")}</TableHead><TableHead className="hide-small">{t("执行情况")}</TableHead><TableHead><span className="sr-only">{t("操作")}</span></TableHead></TableRow></TableHeader>
          <TableBody>
            {loading ? [1, 2, 3].map(i => <TableRow key={i}><TableCell colSpan={7}><Skeleton className="row-skeleton" /></TableCell></TableRow>) :
              filtered.map(trade => <TableRow key={trade.id}>
                <TableCell className="trade-date">{trade.tradeDate.slice(5).replace("-", ".")}<small>{trade.tradeDate.slice(0, 4)}</small><small className="holding-cell" title={t("持仓时长")}>{holdingLabel(holdingMinutes(trade.openedAt, trade.closedAt), language === "en")}</small></TableCell>
                <TableCell><button className="symbol-button" onClick={() => openEdit(trade)}>{trade.symbol}<ArrowUpRight size={12} />{trade.images?.length > 0 && <span className="image-count" aria-label={t("截图数量") + ": " + trade.images.length}><ImageIcon size={12} />{trade.images.length}</span>}</button><div className="side-label">{trade.side === "long" ? <ArrowUpRight size={12} /> : <ArrowDownLeft size={12} />}{trade.side === "long" ? t("做多") : t("做空")}<span>· {t(marketLabels[trade.market])}</span></div></TableCell>
                <TableCell className="hide-mobile setup-cell">{trade.strategyId && <strong className="linked-strategy">{strategies.find(strategy => strategy.id === trade.strategyId)?.name}</strong>}{trade.setup || <span className="muted">{t("未填写")}</span>}</TableCell>
                <TableCell className={"pnl-cell text-right " + (netPnl(trade) < 0 ? "loss" : "")}>{money(netPnl(trade))}</TableCell>
                <TableCell className="hide-mobile text-right r-cell">{rLabel(tradeR(trade))}</TableCell>
                <TableCell className="hide-small"><span className={"plan-badge " + (trade.followedPlan ? "followed" : "")}>{trade.followedPlan ? <Check size={12} /> : <span className="dash">—</span>}{trade.followedPlan ? t("按计划") : t("偏离计划")}</span></TableCell>
                <TableCell className="actions-cell"><Button variant="ghost" size="icon" onClick={() => openEdit(trade)} aria-label={t("编辑 ") + trade.symbol + t(" 交易")}><FilePenLine /></Button><Button variant="ghost" size="icon" onClick={() => setDeleteTarget(trade)} aria-label={t("删除 ") + trade.symbol + t(" 交易")}><Trash2 /></Button></TableCell>
              </TableRow>)}
          </TableBody>
        </Table>
        {!loading && filtered.length === 0 && <Empty className="journal-empty">
          <EmptyHeader><EmptyMedia variant="icon"><BookOpen /></EmptyMedia><EmptyTitle>{unavailable ? t("记录暂时无法加载") : trades.length ? t("没有符合条件的交易") : t("写下你的第一笔交易")}</EmptyTitle><EmptyDescription>{unavailable ? t("恢复连接后，你的已保存记录会显示在这里。") : trades.length ? t("试试其他关键词，或清除当前筛选条件。") : t("从品种、盈亏和一个值得记住的决定开始。")}</EmptyDescription></EmptyHeader>
          <Button variant="outline" onClick={unavailable ? () => void load() : trades.length ? resetFilters : openNew}>{unavailable ? t("重新连接") : trades.length ? t("清除筛选") : t("开始记录")}<ArrowRight size={16} /></Button>
        </Empty>}
        <div className="table-footer"><span>{unavailable ? t("等待连接") : t("共 ") + filtered.length + t(" 笔交易")}{trades.length !== filtered.length && t(" · 全部 ") + trades.length + t(" 笔")}</span><span>{t("所有金额统一以 USD 记录")}</span></div>
      </section>
      <footer className="page-footer"><span>MONO <span>/</span>{t(" 交易手记")}</span><span><LockKeyhole size={14} />{loading ? t("正在读取记录") : loadError ? t("连接暂时不可用") : t("本机加密保存")}</span></footer>
    </main>

    <Dialog open={editorOpen} onOpenChange={open => { if (!saving) { setEditorOpen(open); if (!open) setImageFiles([]); } }}>
      <DialogContent className="trade-dialog" onInteractOutside={e => e.preventDefault()}>
        <DialogHeader><div className="eyebrow">TRADE ENTRY</div><DialogTitle>{editing ? t("编辑交易记录") : t("记录一笔交易")}</DialogTitle><DialogDescription>{t("记录已平仓交易。盈亏与手续费统一以 USD 填写。")}</DialogDescription></DialogHeader>
        <form onSubmit={save} className="trade-form">
          <fieldset disabled={saving}>
            <div className="form-section-label"><span>01</span>{t(" 交易信息")}</div>
            <div className="trade-account-note">{t("保存到账号")}: <strong>{accounts.find(account => account.accountKey === accountKey)?.name || t("默认账号")}</strong></div>
            <div className="form-grid three-col">
              <Field id="tradeDate" label={t("交易日期")}><Input id="tradeDate" type="date" value={form.tradeDate} required onChange={e => change("tradeDate", e.target.value)} /></Field>
              <Field id="symbol" label={t("交易品种")}><Input id="symbol" value={form.symbol} maxLength={20} required placeholder={t("如 BTCUSDT、MNQ")} onChange={e => change("symbol", e.target.value)} /></Field>
              <Field id="market" label={t("市场")}><Picker id="market" label={t("交易市场")} value={form.market} onChange={v => change("market", v)} options={marketLabels} /></Field>
            </div>
            <div className="trade-time-panel">
              <div className="form-grid two-col">
                <Field id="openedAt" label={t("开仓时间")} optional><Input id="openedAt" type="datetime-local" value={form.openedAt} onChange={event => change("openedAt", event.target.value)} /></Field>
                <Field id="closedAt" label={t("平仓时间")} optional><Input id="closedAt" type="datetime-local" value={form.closedAt} onChange={event => { const value = event.target.value; setForm(previous => ({ ...previous, closedAt: value, ...(value ? { tradeDate: value.slice(0, 10) } : {}) })); }} /></Field>
              </div>
              <div className="holding-preview"><span>{t("持仓时长")}</span><strong>{form.openedAt && form.closedAt && new Date(form.closedAt) < new Date(form.openedAt) ? t("平仓时间不能早于开仓时间") : holdingLabel(holdingMinutes(form.openedAt, form.closedAt), language === "en")}</strong></div>
              <p>{t("时间按当前设备时区输入和显示；填写平仓时间会同步交易日期。")}</p>
            </div>
            <div className="form-grid direction-grid">
              <Field id="side" label={t("交易方向")}><Picker id="side" label={t("交易方向")} value={form.side} onChange={v => change("side", v)} options={{ long: t("↗ 做多 / Long"), short: t("↙ 做空 / Short") }} /></Field>
              <Field id="setup" label={t("策略 / 入场依据")} optional><Input id="setup" value={form.setup} maxLength={80} placeholder={t("例如：支撑位回踩，确认后入场")} onChange={e => change("setup", e.target.value)} /></Field>
            </div>
            <div className="strategy-link-field"><label htmlFor="strategyId">{t("关联策略")} <span>{t("选填")}</span></label><select id="strategyId" value={form.strategyId} onChange={event => change("strategyId", event.target.value)}><option value="">{t("不关联策略")}</option>{strategies.map(strategy => <option value={strategy.id} key={strategy.id}>{strategy.name}</option>)}</select><small>{t("关联后，策略页面会自动汇总真实交易效果。")}</small></div>
            <div className="form-section-label"><span>02</span>{t(" 价格与结果")}</div>
            <div className="form-grid four-col">
              {numericField("entryPrice", t("入场价"), "0.00", 0)}
              {numericField("exitPrice", t("出场价"), "0.00", 0)}
              {numericField("stopLoss", t("计划止损价"), "0.00", 0)}
              {numericField("takeProfit", t("计划止盈价"), "0.00", 0)}
            </div>
            <div className="form-grid three-col">
              {numericField("pnl", t("毛盈亏（USD）"), t("亏损请输入负数"), undefined, true)}
              {numericField("fees", t("手续费（USD）"), "0.00", 0)}
              {numericField("riskAmount", t("计划风险（USD）"), t("用于计算 R 倍数"), 0.01)}
            </div>
            <div className="net-preview"><span>{t("本笔净盈亏")}</span><strong>{form.pnl !== "" && Number.isFinite(Number(form.pnl)) ? money(Number(form.pnl) - (Number(form.fees) || 0)) : "—"}</strong></div>
            <div className="form-section-label"><span>03</span>{t(" 执行与复盘")}</div>
            <div className="form-grid direction-grid">
              <Field id="emotion" label={t("交易时的状态")}><Picker id="emotion" label={t("情绪状态")} value={form.emotion} onChange={v => change("emotion", v)} options={emotionLabels} /></Field>
              <div className="plan-check"><Checkbox id="followedPlan" checked={form.followedPlan} onCheckedChange={v => change("followedPlan", v === true)} /><Label htmlFor="followedPlan">{t("我按原定计划执行了这笔交易")}</Label></div>
            </div>
            <Field id="notes" label={t("复盘笔记")} optional><Textarea id="notes" value={form.notes} maxLength={1200} rows={3} placeholder={t("为什么入场？哪里执行得好？下次有什么需要调整？")} onChange={e => change("notes", e.target.value)} /></Field>
            <TradeScreenshots tradeId={editing?.id} images={images} files={imageFiles} disabled={saving} onImages={setImages} onFiles={setImageFiles} />
          </fieldset>
          {formError && <div className="form-error" role="alert">{t(formError)}</div>}
          <div className="form-footer"><span><LockKeyhole size={13} />{t("仅自己可见")}</span><div><Button variant="outline" type="button" disabled={saving} onClick={() => setEditorOpen(false)}>{t("取消")}</Button><Button type="submit" disabled={saving}>{saving ? <Loader2 className="animate-spin" /> : <Check size={16} />}{saving ? t("正在保存…") : t("保存记录")}</Button></div></div>
        </form>
      </DialogContent>
    </Dialog>
    <AlertDialog open={!!deleteTarget} onOpenChange={open => { if (!open && !deleting) setDeleteTarget(null); }}>
      <AlertDialogContent><AlertDialogHeader><AlertDialogTitle>{t("删除这笔交易记录？")}</AlertDialogTitle><AlertDialogDescription>{deleteTarget?.tradeDate} · {deleteTarget?.symbol}{t("。删除后相关统计会重新计算，此操作无法撤销。")}</AlertDialogDescription></AlertDialogHeader>
        <AlertDialogFooter><AlertDialogCancel disabled={deleting}>{t("取消")}</AlertDialogCancel><AlertDialogAction disabled={deleting} onClick={event => { event.preventDefault(); void remove(); }}>{deleting ? t("正在删除…") : t("确认删除")}</AlertDialogAction></AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
    <Toaster theme="light" position="bottom-right" closeButton />
  </div>;
}
