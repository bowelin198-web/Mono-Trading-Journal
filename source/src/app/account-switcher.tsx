"use client";
import { useState, type FormEvent } from "react";
import { ArrowLeftRight, Plus, Pencil, ArrowRight, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import type { TradingAccount } from "@/lib/workspaces";
import { jsonRequest } from "@/lib/client-api";
import { useLanguage } from "./language";

export const accountHref = (key: string) => "#account/" + key;
export default function AccountSwitcher({ accounts, accountKey, onChange }: { accounts: TradingAccount[]; accountKey: string; onChange: (accounts: TradingAccount[]) => void }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false), [editing, setEditing] = useState<TradingAccount | null>(null);
  const [showForm, setShowForm] = useState(false), [name, setName] = useState(""), [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false), [error, setError] = useState("");
  const current = accounts.find(account => account.accountKey === accountKey);
  function edit(account: TradingAccount | null) {
    setEditing(account); setName(account?.name || (account ? t("默认账号") : "")); setNotes(account?.notes ?? ""); setError(""); setShowForm(true);
  }
  async function save(event: FormEvent) {
    event.preventDefault(); if (saving) return; setSaving(true); setError("");
    try {
      const data = await jsonRequest<{ account: TradingAccount }>(editing ? "/api/accounts/" + editing.accountKey : "/api/accounts", editing ? "PUT" : "POST", { name, notes, ...(editing ? { revision: editing.revision } : {}) });
      onChange(editing ? accounts.map(account => account.accountKey === editing.accountKey ? data.account : account) : [...accounts, data.account]);
      setShowForm(false);
      if (!editing) window.location.assign(accountHref(data.account.accountKey));
    } catch (error) { setError(error instanceof Error ? error.message : "保存失败"); }
    finally { setSaving(false); }
  }
  return <>
    <div className="account-banner">
      <div className="account-identity"><span className="account-icon"><Wallet size={19} /></span><div><small>{t("当前交易账号")}</small><strong>{current ? current.name || t("默认账号") : t("正在读取记录")}</strong>{current?.notes && <p>{current.notes}</p>}</div></div>
      <Button variant="outline" onClick={() => { setOpen(true); setShowForm(false); setError(""); }} disabled={!accounts.length}><ArrowLeftRight size={15} />{t("切换交易账号")}</Button>
    </div>
    <Dialog open={open} onOpenChange={value => { if (!saving) setOpen(value); }}>
      <DialogContent className="workspace-dialog" onInteractOutside={event => { if (showForm) event.preventDefault(); }}>
        <DialogHeader><div className="eyebrow">YOUR ACCOUNTS</div><DialogTitle>{showForm ? t(editing ? "编辑交易账号" : "新建交易账号") : t("切换交易账号")}</DialogTitle><DialogDescription>{t("分别记录不同平台、主号或模拟盘；账号之间独立统计。")}</DialogDescription></DialogHeader>
        {showForm ? <form onSubmit={save} className="workspace-form">
          <fieldset disabled={saving}>
            <label>{t("账号名称")}<Input value={name} onChange={event => setName(event.target.value)} maxLength={60} required placeholder={t("例如：Binance 主号")} /></label>
            <label>{t("账号备注")}<Textarea value={notes} onChange={event => setNotes(event.target.value)} maxLength={500} rows={3} placeholder={t("例如：只记录 BTC / ETH 日内交易")} /></label>
          </fieldset>
          {error && <p className="form-error" role="alert">{t(error)}</p>}
          <div className="workspace-actions"><Button type="button" variant="outline" disabled={saving} onClick={() => setShowForm(false)}>{t("返回账号列表")}</Button><Button disabled={saving}>{t(saving ? "正在保存…" : "保存账号")}</Button></div>
        </form> : <>
          <div className="account-list">{accounts.map(account => <div className={"account-row " + (account.accountKey === accountKey ? "selected" : "")} key={account.accountKey}>
            <a onClick={() => setOpen(false)} href={accountHref(account.accountKey)}><span><strong>{account.name || t("默认账号")}</strong><small>{account.notes || t(account.accountKey === "default" ? "原有交易保留在此账号" : "独立交易记录与统计")}</small></span>{account.accountKey === accountKey ? <b>{t("当前")}</b> : <ArrowRight size={16} />}</a>
            <Button type="button" variant="ghost" size="icon" aria-label={t("编辑交易账号") + ": " + (account.name || t("默认账号"))} onClick={() => edit(account)}><Pencil size={15} /></Button>
          </div>)}</div>
          <Button type="button" className="account-create" onClick={() => edit(null)}><Plus size={16} />{t("新建交易账号")}</Button>
          <p className="workspace-hint">{t("这里只是日志分类，不会连接交易所或执行交易。")}</p>
        </>}
      </DialogContent>
    </Dialog>
  </>;
}
