"use client";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { jsonRequest } from "@/lib/client-api";
import { styleLabels, statusLabels, type Strategy, type StrategyInput } from "@/lib/workspaces";
import { useLanguage } from "../language";

export default function StrategyEditor({ strategy, onClose, onSaved }: { strategy: Strategy | null; onClose: () => void; onSaved: (strategy: Strategy) => void }) {
  const { t } = useLanguage();
  const [form, setForm] = useState<StrategyInput>(strategy ?? { name: "", style: "day", timeframe: "", instruments: "", status: "exploring", entryRules: "", exitRules: "", riskRules: "", notes: "" });
  const [saving, setSaving] = useState(false), [error, setError] = useState("");
  const change = (key: keyof StrategyInput, value: string) => setForm(previous => ({ ...previous, [key]: value }));
  async function save(event: FormEvent) {
    event.preventDefault(); if (saving) return; setSaving(true); setError("");
    try {
      const data = await jsonRequest<{ strategy: Strategy }>(strategy ? "/api/strategies/" + strategy.id : "/api/strategies", strategy ? "PUT" : "POST", { ...form, ...(strategy ? { revision: strategy.revision } : {}) });
      onSaved({ ...data.strategy, actual: strategy?.actual ?? { count: 0, net: 0, winRate: null, avgR: null } });
    } catch (error) { setError(error instanceof Error ? error.message : "保存失败"); }
    finally { setSaving(false); }
  }
  return <Dialog open onOpenChange={open => { if (!open && !saving) onClose(); }}><DialogContent className="workspace-dialog wide-dialog" onInteractOutside={event => event.preventDefault()}>
    <DialogHeader><div className="eyebrow">STRATEGY NOTEBOOK</div><DialogTitle>{t(strategy ? "编辑策略" : "新建策略")}</DialogTitle><DialogDescription>{t("把交易想法写成可检验的规则，再记录回测和实际执行效果。")}</DialogDescription></DialogHeader>
    <form className="workspace-form" onSubmit={save}><fieldset disabled={saving}>
      <label>{t("策略名称")}<Input required maxLength={80} value={form.name} onChange={event => change("name", event.target.value)} placeholder={t("例如：区间假突破回归")} /></label>
      <div className="form-grid two-col"><label>{t("交易风格")}<select value={form.style} onChange={event => change("style", event.target.value)}>{Object.entries(styleLabels).map(([key, label]) => <option key={key} value={key}>{t(label)}</option>)}</select></label><label>{t("探索状态")}<select value={form.status} onChange={event => change("status", event.target.value)}>{Object.entries(statusLabels).map(([key, label]) => <option key={key} value={key}>{t(label)}</option>)}</select></label></div>
      <div className="form-grid two-col"><label>{t("观察周期")}<Input maxLength={80} value={form.timeframe} onChange={event => change("timeframe", event.target.value)} placeholder="15m / 1h" /></label><label>{t("适用品种")}<Input maxLength={120} value={form.instruments} onChange={event => change("instruments", event.target.value)} placeholder="BTC / ETH / MNQ" /></label></div>
      <label>{t("入场规则")}<Textarea maxLength={2000} rows={3} value={form.entryRules} onChange={event => change("entryRules", event.target.value)} placeholder={t("什么条件下入场？哪些情况不做？")} /></label>
      <label>{t("离场规则")}<Textarea maxLength={2000} rows={3} value={form.exitRules} onChange={event => change("exitRules", event.target.value)} placeholder={t("止损、止盈与提前离场条件")} /></label>
      <label>{t("风险与执行规则")}<Textarea maxLength={2000} rows={2} value={form.riskRules} onChange={event => change("riskRules", event.target.value)} placeholder={t("单笔风险、交易频率与失效条件")} /></label>
      <label>{t("风格探索与改进笔记")}<Textarea maxLength={3000} rows={3} value={form.notes} onChange={event => change("notes", event.target.value)} placeholder={t("是否适合自己的节奏？有哪些发现和待验证的问题？")} /></label>
    </fieldset>{error && <p className="form-error" role="alert">{t(error)}</p>}<div className="workspace-actions"><Button type="button" variant="outline" disabled={saving} onClick={onClose}>{t("取消")}</Button><Button disabled={saving}>{t(saving ? "正在保存…" : "保存策略")}</Button></div></form>
  </DialogContent></Dialog>;
}
