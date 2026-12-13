import { InputError } from "./trades";

export class WorkspaceConflict extends Error {}
export type TradingAccount = { accountKey: string; name: string; notes: string; revision: number };
export const styleLabels: Record<string, string> = { scalp: "剥头皮", day: "日内短线", swing: "波段", position: "中长线", other: "其他" };
export const statusLabels: Record<string, string> = { exploring: "探索中", testing: "回测中", active: "使用中", paused: "暂停使用" };
export type StrategyInput = { name: string; style: string; timeframe: string; instruments: string; status: string; entryRules: string; exitRules: string; riskRules: string; notes: string };
export type ActualPerformance = { count: number; net: number; winRate: number | null; avgR: number | null };
export type Strategy = StrategyInput & { id: number; revision: number; actual: ActualPerformance };
export type BacktestInput = { strategyId: number; name: string; startDate: string; endDate: string; sampleSize: number; wins: number; netPnl: number | null; averageR: number | null; maxDrawdown: number | null; notes: string };
export type Backtest = BacktestInput & { id: number; revision: number };
const object = (p: unknown): Record<string, unknown> => {
  if (!p || typeof p !== "object" || Array.isArray(p)) throw new InputError("记录格式不正确");
  return p as Record<string, unknown>;
};
function text(p: Record<string, unknown>, key: string, max: number, required = false) {
  const value = p[key] ?? "";
  if (typeof value !== "string" || value.length > max || (required && !value.trim())) throw new InputError("请检查名称或文字长度");
  return value.trim();
}
function number(value: unknown, min: number, max: number, integer = false, required = false) {
  if (value === "" || value === null || value === undefined) { if (required) throw new InputError("请检查回测数字和日期"); return null; }
  if (typeof value !== "string" && typeof value !== "number") throw new InputError("请检查回测数字和日期");
  const result = Number(value);
  if (!Number.isFinite(result) || result < min || result > max || (integer && !Number.isSafeInteger(result))) throw new InputError("请检查回测数字和日期");
  return result;
}
function date(value: unknown) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new InputError("请检查回测数字和日期");
  const result = new Date(value + "T00:00:00Z");
  if (!Number.isFinite(result.getTime()) || result.toISOString().slice(0, 10) !== value) throw new InputError("请检查回测数字和日期");
  return value;
}
export function parseAccount(raw: unknown) { const p = object(raw); return { name: text(p, "name", 60, true), notes: text(p, "notes", 500) }; }
export function parseStrategy(raw: unknown): StrategyInput {
  const p = object(raw);
  if (typeof p.style !== "string" || !Object.hasOwn(styleLabels, p.style) || typeof p.status !== "string" || !Object.hasOwn(statusLabels, p.status)) throw new InputError("请选择策略风格和状态");
  return { name: text(p, "name", 80, true), style: p.style, status: p.status, timeframe: text(p, "timeframe", 80), instruments: text(p, "instruments", 120), entryRules: text(p, "entryRules", 2000), exitRules: text(p, "exitRules", 2000), riskRules: text(p, "riskRules", 2000), notes: text(p, "notes", 3000) };
}
export function parseBacktest(raw: unknown): BacktestInput {
  const p = object(raw), startDate = date(p.startDate), endDate = date(p.endDate);
  const sampleSize = number(p.sampleSize, 1, 10000000, true, true)!, wins = number(p.wins, 0, sampleSize, true, true)!;
  if (endDate < startDate) throw new InputError("回测结束日期不能早于开始日期");
  return { strategyId: number(p.strategyId, 1, Number.MAX_SAFE_INTEGER, true, true)!, name: text(p, "name", 100, true), startDate, endDate, sampleSize, wins, netPnl: number(p.netPnl, -1e12, 1e12), averageR: number(p.averageR, -1e6, 1e6), maxDrawdown: number(p.maxDrawdown, 0, 100), notes: text(p, "notes", 3000) };
}
