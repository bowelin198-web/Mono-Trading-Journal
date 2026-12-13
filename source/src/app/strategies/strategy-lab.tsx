"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowUpRight, FlaskConical, Plus, Pencil, Trash2, BookOpen, Target, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from "@/components/ui/alert-dialog";
import { PersonalTools } from "@/personal";
import { jsonRequest, localRequest } from "@/lib/client-api";
import { styleLabels, statusLabels, type Strategy, type Backtest } from "@/lib/workspaces";
import { LanguageToggle, useLanguage } from "../language";
import StrategyEditor from "./strategy-editor";
import BacktestEditor from "./backtest-editor";

const money = (n: number | null) => n === null ? "—" : (n < 0 ? "−" : n > 0 ? "+" : "") + "$" + Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export default function StrategyLab() {
  const { t } = useLanguage();
  const [strategies, setStrategies] = useState<Strategy[]>([]), [selectedId, setSelectedId] = useState<number | null>(null);
  const [query, setQuery] = useState(""), [style, setStyle] = useState("all");
  const [loading, setLoading] = useState(true), [error, setError] = useState("");
  const [backtests, setBacktests] = useState<Backtest[]>([]), [backtestLoading, setBacktestLoading] = useState(false), [backtestError, setBacktestError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [strategyEditor, setStrategyEditor] = useState(false), [editingStrategy, setEditingStrategy] = useState<Strategy | null>(null);
  const [backtestEditor, setBacktestEditor] = useState(false), [editingBacktest, setEditingBacktest] = useState<Backtest | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Backtest | null>(null), [deleting, setDeleting] = useState(false);
  const selected = strategies.find(strategy => strategy.id === selectedId) ?? null;
  const visible = useMemo(() => strategies.filter(strategy => (style === "all" || strategy.style === style) && [strategy.name, strategy.instruments, strategy.notes].some(text => text.toLowerCase().includes(query.trim().toLowerCase()))), [strategies, style, query]);
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const data = await jsonRequest<{ strategies: Strategy[] }>("/api/strategies"); setStrategies(data.strategies);
      setSelectedId(previous => data.strategies.some(strategy => strategy.id === previous) ? previous : data.strategies[0]?.id ?? null);
    } catch (error) { setError(error instanceof Error ? error.message : "连接失败，请重试"); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    let active = true; setBacktests([]); setBacktestError("");
    if (selectedId === null) { setBacktestLoading(false); return; }
    setBacktestLoading(true);
    jsonRequest<{ backtests: Backtest[] }>("/api/backtests?strategy=" + selectedId).then(data => { if (active) setBacktests(data.backtests); }).catch(error => { if (active) setBacktestError(error.message); }).finally(() => { if (active) setBacktestLoading(false); });
    return () => { active = false; };
  }, [selectedId, refresh]);
  function editStrategy(strategy: Strategy | null) { setEditingStrategy(strategy); setStrategyEditor(true); }
  function editBacktest(backtest: Backtest | null) { setEditingBacktest(backtest); setBacktestEditor(true); }
  async function remove() {
    if (!deleteTarget || deleting) return; setDeleting(true);
    try {
      await jsonRequest("/api/backtests/" + deleteTarget.id, "DELETE", { revision: deleteTarget.revision });
      setBacktests(previous => previous.filter(item => item.id !== deleteTarget.id)); setDeleteTarget(null); setBacktestError("");
    } catch (error) { setBacktestError(error instanceof Error ? error.message : "删除失败"); setDeleteTarget(null); }
    finally { setDeleting(false); }
  }
  return <div className="app-shell">
    <a href="#lab-main" className="skip-link">{t("跳转到策略探索")}</a>
    <header className="topbar"><a href="#main" className="brand"><span className="brand-symbol"><i /><i /><i /></span><strong>MONO<span> / </span></strong><span className="brand-caption">{t("交易手记")}</span></a><nav aria-label={t("主导航")}><a href="#main">{t("交易总览")}</a><a href="#strategies" className="nav-active">{t("策略与风格探索")}</a></nav><div className="header-tools"><PersonalTools /><LanguageToggle /></div></header>
    <main id="lab-main" className="workspace strategy-workspace">
      <div className="page-heading"><div><div className="eyebrow">STRATEGY LAB / YOUR EDGE</div><h1>{t("策略与风格探索")}<span className="heading-period">.</span></h1><p>{t("从想法、回测到实际执行，找到适合自己的交易方式。")}</p></div><Button className="new-trade" disabled={loading} onClick={() => editStrategy(null)}><Plus size={18} />{t("新建策略")}</Button></div>
      <div className="lab-overview"><span><FlaskConical size={16} />{strategies.length} {t("个策略")}</span><span><Target size={16} />{strategies.filter(strategy => strategy.status === "active").length} {t("使用中")}</span><p>{t("策略跨账号复用，回测与实际交易分开统计。")}</p><a href="#main"><ArrowLeft size={14} />{t("返回交易日志")}</a></div>
      {error && <div className="error-banner" role="alert"><span>{t(error)}</span><Button variant="outline" onClick={() => void load()}>{t("重新连接")}</Button></div>}
      {loading ? <div className="lab-empty" role="status">{t("正在读取记录")}</div> : !strategies.length ? <div className="lab-empty"><FlaskConical size={34} strokeWidth={1.3} /><h2>{t("给第一个策略一个清晰的名字")}</h2><p>{t("先写规则，再记录测试结果；没有数据时不预设收益。")}</p><Button onClick={() => editStrategy(null)}>{t("新建策略")}</Button></div> : <div className="lab-layout">
        <aside className="strategy-sidebar"><div className="lab-search"><Search size={16} /><Input aria-label={t("搜索策略")} placeholder={t("搜索策略")} value={query} onChange={event => setQuery(event.target.value)} /></div><select aria-label={t("筛选交易风格")} value={style} onChange={event => setStyle(event.target.value)}><option value="all">{t("全部风格")}</option>{Object.entries(styleLabels).map(([key, value]) => <option key={key} value={key}>{t(value)}</option>)}</select>
          <div className="strategy-list">{visible.map(strategy => <button type="button" key={strategy.id} className={"strategy-choice " + (selectedId === strategy.id ? "selected" : "")} aria-pressed={selectedId === strategy.id} onClick={() => setSelectedId(strategy.id)}><span className="strategy-choice-top"><b>{strategy.name}</b><ArrowUpRight size={15} /></span><span>{t(styleLabels[strategy.style])}{strategy.timeframe ? " · " + strategy.timeframe : ""}</span><small>{t(statusLabels[strategy.status])}</small></button>)}</div>{!visible.length && <p className="workspace-hint">{t("没有匹配的策略")}</p>}
        </aside>
        {selected && <div className="strategy-detail" key={selected.id}>
          <section className="strategy-rules-panel"><div className="lab-section-heading"><div><div className="eyebrow">STRATEGY / {String(selected.id).padStart(2, "0")}</div><h2>{selected.name}</h2><div className="strategy-tags"><span>{t(styleLabels[selected.style])}</span><span>{t(statusLabels[selected.status])}</span>{selected.timeframe && <span>{selected.timeframe}</span>}{selected.instruments && <span>{selected.instruments}</span>}</div></div><Button variant="outline" onClick={() => editStrategy(selected)}><Pencil size={14} />{t("编辑策略")}</Button></div>
            <div className="rules-grid">{([ ["入场规则", selected.entryRules], ["离场规则", selected.exitRules], ["风险与执行规则", selected.riskRules], ["风格探索与改进笔记", selected.notes] ] as const).map(([label, value]) => <article key={label}><h3>{t(label)}</h3><p className={!value ? "muted" : ""}>{value || t("尚未记录")}</p></article>)}</div>
          </section>
          <section className="strategy-results-panel"><div className="lab-section-heading"><div><h2>{t("关联交易效果")}</h2><p>{t("来自所有账号中关联此策略的已平仓交易，不包含回测结果。")}</p></div><BookOpen size={18} /></div>
            <div className="strategy-metrics"><article><span>{t("已记录交易")}</span><strong>{selected.actual.count}</strong></article><article><span>{t("累计净盈亏")}</span><strong>{money(selected.actual.net)}</strong></article><article><span>{t("交易胜率")}</span><strong>{selected.actual.winRate === null ? "—" : selected.actual.winRate.toFixed(1) + "%"}</strong></article><article><span>{t("平均 R 倍数")}</span><strong>{selected.actual.avgR === null ? "—" : selected.actual.avgR.toFixed(2) + "R"}</strong></article></div>
            <p className="workspace-hint">{t("在交易表单中选择关联策略后自动更新；平均 R 仅统计填写风险金额的交易。")}</p>
          </section>
          <section className="backtest-panel"><div className="lab-section-heading"><div><h2>{t("回测与效果记录")}</h2><p>{t("按批次保存样本与结论，避免把不同条件的结果混在一起。")}</p></div><Button disabled={backtestLoading || !!backtestError} onClick={() => editBacktest(null)}><Plus size={15} />{t("记录回测")}</Button></div>
            <p className="backtest-disclaimer">{t("手动记录结果，不自动获取行情或运行回测。")}</p>
            {backtestError && <div className="error-banner" role="alert"><span>{t(backtestError)}</span><Button variant="outline" onClick={() => setRefresh(value => value + 1)}>{t("重新连接")}</Button></div>}
            {backtestLoading ? <p role="status">{t("正在读取记录")}</p> : !backtests.length ? <div className="backtest-empty"><FlaskConical size={25} /><p>{t("还没有回测记录")}</p><small>{t("先完成一轮测试，再把样本、费用假设和结论记在这里。")}</small></div> : <div className="backtest-list">{backtests.map(run => <article className="backtest-card" key={run.id}>
              <div className="lab-section-heading"><div><h3>{run.name}</h3><small>{run.startDate} — {run.endDate}</small></div><div className="backtest-actions"><Button size="icon" variant="ghost" aria-label={t("编辑回测记录") + ": " + run.name} onClick={() => editBacktest(run)}><Pencil size={15} /></Button><Button size="icon" variant="ghost" aria-label={t("删除回测记录") + ": " + run.name} onClick={() => setDeleteTarget(run)}><Trash2 size={15} /></Button></div></div>
              <dl className="backtest-metrics"><div><dt>{t("样本交易数")}</dt><dd>{run.sampleSize}</dd></div><div><dt>{t("回测胜率")}</dt><dd>{(run.wins / run.sampleSize * 100).toFixed(1)}%</dd></div><div><dt>{t("回测净盈亏 USD")}</dt><dd>{money(run.netPnl)}</dd></div><div><dt>{t("回测平均 R")}</dt><dd>{run.averageR === null ? "—" : run.averageR.toFixed(2) + "R"}</dd></div><div><dt>{t("最大回撤 %")}</dt><dd>{run.maxDrawdown === null ? "—" : run.maxDrawdown.toFixed(2) + "%"}</dd></div></dl>
              {run.notes && <p className="backtest-notes">{run.notes}</p>}
            </article>)}</div>}
          </section>
        </div>}
      </div>}
      <footer className="page-footer"><span>MONO / {t("策略与风格探索")}</span><span>{t("历史结果不代表未来表现")}</span></footer>
    </main>
    {strategyEditor && <StrategyEditor strategy={editingStrategy} onClose={() => setStrategyEditor(false)} onSaved={strategy => { setStrategies(previous => editingStrategy ? previous.map(item => item.id === strategy.id ? strategy : item) : [strategy, ...previous]); setSelectedId(strategy.id); setStrategyEditor(false); setQuery(""); setStyle("all"); }} />}
    {backtestEditor && selected && <BacktestEditor strategy={selected} backtest={editingBacktest} onClose={() => setBacktestEditor(false)} onSaved={backtest => { setBacktests(previous => (editingBacktest ? previous.map(item => item.id === backtest.id ? backtest : item) : [backtest, ...previous]).sort((a, b) => b.endDate.localeCompare(a.endDate) || b.id - a.id)); setBacktestEditor(false); }} />}
    <AlertDialog open={!!deleteTarget} onOpenChange={open => { if (!open && !deleting) setDeleteTarget(null); }}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>{t("删除回测记录？")}</AlertDialogTitle><AlertDialogDescription>{deleteTarget?.name} · {t("只删除此回测批次，不影响策略和实际交易。此操作无法撤销。")}</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel disabled={deleting}>{t("取消")}</AlertDialogCancel><AlertDialogAction disabled={deleting} onClick={event => { event.preventDefault(); void remove(); }}>{t(deleting ? "正在删除…" : "确认删除回测")}</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
  </div>;
}
