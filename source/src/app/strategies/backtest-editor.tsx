"use client";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { jsonRequest } from "@/lib/client-api";
import { parseBacktest, type Strategy, type Backtest } from "@/lib/workspaces";
import { useLanguage } from "../language";

type Form = { name: string; startDate: string; endDate: string; sampleSize: string; wins: string; netPnl: string; averageR: string; maxDrawdown: string; notes: string };
export default function BacktestEditor({ strategy, backtest, onClose, onSaved }: { strategy: Strategy; backtest: Backtest | null; onClose: () => void; onSaved: (backtest: Backtest) => void }) {
  const { t } = useLanguage();
  const [form, setForm] = useState<Form>(() => {
    const empty = { name: "", startDate: "", endDate: "", sampleSize: "", wins: "", netPnl: "", averageR: "", maxDrawdown: "", notes: "" };
    if (backtest) for (const key of Object.keys(empty) as (keyof Form)[]) empty[key] = backtest[key] === null ? "" : String(backtest[key]);
    return empty;
  });
  const [saving, setSaving] = useState(false), [error, setError] = useState("");
  const change = (key: keyof Form, value: string) => setForm(previous => ({ ...previous, [key]: value }));
  const validRate = form.sampleSize !== "" && form.wins !== "" && Number(form.sampleSize) > 0 && Number(form.wins) >= 0 && Number(form.wins) <= Number(form.sampleSize);
  async function save(event: FormEvent) {
    event.preventDefault(); if (saving) return; setError("");
    let payload;
    try { payload = parseBacktest({ ...form, strategyId: strategy.id }); }
    catch (error) { setError(error instanceof Error ? error.message : "请检查输入"); return; }
    setSaving(true);
    try {
      const data = await jsonRequest<{ backtest: Backtest }>(backtest ? "/api/backtests/" + backtest.id : "/api/backtests", backtest ? "PUT" : "POST", { ...payload, ...(backtest ? { revision: backtest.revision } : {}) });
      onSaved(data.backtest);
    } catch (error) { setError(error instanceof Error ? error.message : "保存失败"); }
    finally { setSaving(false); }
  }
  return <Dialog open onOpenChange={open => { if (!open && !saving) onClose(); }}><DialogContent className="workspace-dialog wide-dialog" onInteractOutside={event => event.preventDefault()}>
    <DialogHeader><div className="eyebrow">BACKTEST LOG</div><DialogTitle>{t(backtest ? "编辑回测记录" : "记录一次回测")}</DialogTitle><DialogDescription>{strategy.name} · {t("手动记录结果，不自动获取行情或运行回测。")}</DialogDescription></DialogHeader>
    <form className="workspace-form" onSubmit={save}><fieldset disabled={saving}>
      <label>{t("回测批次名称")}<Input maxLength={100} required value={form.name} onChange={event => change("name", event.target.value)} placeholder={t("例如：BTC 15m · 第一轮样本")} /></label>
      <div className="form-grid two-col"><label>{t("回测开始日期")}<Input type="date" required value={form.startDate} onChange={event => change("startDate", event.target.value)} /></label><label>{t("回测结束日期")}<Input type="date" required min={form.startDate || undefined} value={form.endDate} onChange={event => change("endDate", event.target.value)} /></label></div>
      <div className="form-grid two-col"><label>{t("样本交易数")}<Input type="number" min={1} max={10000000} step={1} required value={form.sampleSize} onChange={event => change("sampleSize", event.target.value)} /></label><label>{t("盈利笔数")}<Input type="number" min={0} max={form.sampleSize || 10000000} step={1} required value={form.wins} onChange={event => change("wins", event.target.value)} /></label></div>
      <div className="net-preview"><span>{t("回测胜率")}</span><strong>{validRate ? (Number(form.wins) / Number(form.sampleSize) * 100).toFixed(1) + "%" : "—"}</strong></div>
      <div className="form-grid three-col">
        <label>{t("回测净盈亏 USD")}<Input type="number" step="any" min={-1e12} max={1e12} value={form.netPnl} onChange={event => change("netPnl", event.target.value)} placeholder={t("选填")} /></label>
        <label>{t("回测平均 R")}<Input type="number" step="any" min={-1e6} max={1e6} value={form.averageR} onChange={event => change("averageR", event.target.value)} placeholder={t("选填")} /></label>
        <label>{t("最大回撤 %")}<Input type="number" step="any" min={0} max={100} value={form.maxDrawdown} onChange={event => change("maxDrawdown", event.target.value)} placeholder={t("选填")} /></label>
      </div>
      <p className="workspace-hint">{t("净盈亏请扣除费用；平均 R 与最大回撤按你的回测报告填写。")}</p>
      <label>{t("回测条件与结论")}<Textarea rows={5} maxLength={3000} value={form.notes} onChange={event => change("notes", event.target.value)} placeholder={t("数据来源、市场环境、费用假设、规则版本、优势与不足…")} /></label>
    </fieldset>{error && <p className="form-error" role="alert">{t(error)}</p>}<div className="workspace-actions"><Button type="button" variant="outline" disabled={saving} onClick={onClose}>{t("取消")}</Button><Button disabled={saving}>{t(saving ? "正在保存…" : "保存回测")}</Button></div></form>
  </DialogContent></Dialog>;
}
