export const marketLabels: Record<string, string> = {
  crypto: "加密货币", futures: "期货", stocks: "股票 / 期权", forex: "外汇", other: "其他",
};
export const emotionLabels: Record<string, string> = {
  calm: "平静", confident: "自信", hesitant: "犹豫", anxious: "焦虑", impulsive: "冲动",
};
export type TradeInput = {
  accountKey?: string; strategyId?: number | null; openedAt?: string | null; closedAt?: string | null;
  tradeDate: string; symbol: string; market: string; side: string; setup: string;
  entryPrice: number | null; exitPrice: number | null; stopLoss: number | null;
  takeProfit: number | null; pnl: number; riskAmount: number | null; fees: number;
  followedPlan: boolean; emotion: string; notes: string;
};
export type TradeImage = { id: string; name: string; type: string; size: number };
export type Trade = TradeInput & { id: number; createdAt: string; updatedAt: string; images: TradeImage[]; revision: number };
export class InputError extends Error {}
export function accountKeyFrom(value: unknown): string {
  if (value === undefined || value === null || value === "default") return "default";
  if (typeof value !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(value)) throw new InputError("交易账号不正确");
  return value;
}
export function holdingMinutes(openedAt?: string | null, closedAt?: string | null) {
  if (!openedAt || !closedAt) return null;
  const difference = Date.parse(closedAt) - Date.parse(openedAt);
  return Number.isFinite(difference) && difference >= 0 ? Math.floor(difference / 60000) : null;
}
export function holdingLabel(minutes: number | null, english = false) {
  if (minutes === null) return english ? "Not recorded" : "未记录";
  if (minutes === 0) return english ? "<1 min" : "不足 1 分钟";
  const days = Math.floor(minutes / 1440), hours = Math.floor(minutes % 1440 / 60), mins = minutes % 60;
  return [days ? days + (english ? "d" : "天") : "", hours ? hours + (english ? "h" : "小时") : "", mins ? mins + (english ? "m" : "分钟") : ""].filter(Boolean).join(" ");
}
export function localMinute(iso?: string | null) {
  if (!iso) return "";
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return "";
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}T${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}
function instant(value: unknown) {
  if (value === "" || value === null || value === undefined) return null;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value)) throw new InputError("交易时间不正确");
  const date = new Date(value);
  if (!Number.isFinite(date.getTime()) || date.toISOString() !== value) throw new InputError("交易时间不正确");
  return value;
}
function text(value: unknown, max: number) {
  if (typeof value !== "string") return "";
  if (value.length > max) throw new InputError("输入内容过长");
  return value.trim();
}
function numeric(value: unknown, label: string, min?: number, required = false) {
  if (value === "" || value === null || value === undefined) {
    if (required) throw new InputError("请填写" + label);
    return null;
  }
  if (typeof value !== "number" && typeof value !== "string") throw new InputError(label + "格式不正确");
  const result = Number(value);
  if (!Number.isFinite(result) || Math.abs(result) > 1e12 || (min !== undefined && result < min))
    throw new InputError(label + "数值不正确");
  return result;
}
export function parsePayload(payload: unknown): TradeInput {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) throw new InputError("记录格式不正确");
  const p = payload as Record<string, unknown>;
  const tradeDate = text(p.tradeDate, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tradeDate)) throw new InputError("请选择交易日期");
  const d = new Date(tradeDate + "T00:00:00Z");
  if (!Number.isFinite(d.getTime()) || d.toISOString().slice(0, 10) !== tradeDate)
    throw new InputError("交易日期不正确");
  const symbol = text(p.symbol, 20).toUpperCase();
  if (!symbol) throw new InputError("请输入交易品种");
  const market = text(p.market, 20);
  const side = text(p.side, 10);
  const emotion = text(p.emotion, 20);
  if (!Object.hasOwn(marketLabels, market)) throw new InputError("请选择市场");
  if (!["long", "short"].includes(side)) throw new InputError("请选择交易方向");
  if (!Object.hasOwn(emotionLabels, emotion)) throw new InputError("请选择情绪状态");
  const hasTimes = p.openedAt !== undefined || p.closedAt !== undefined;
  const openedAt = instant(p.openedAt), closedAt = instant(p.closedAt);
  if (!!openedAt !== !!closedAt) throw new InputError("请同时填写开仓和平仓时间，或同时留空");
  if (openedAt && closedAt && closedAt < openedAt) throw new InputError("平仓时间不能早于开仓时间");
  const strategyId = p.strategyId === "" || p.strategyId === null ? null : p.strategyId;
  if (strategyId !== undefined && strategyId !== null && (typeof strategyId !== "number" || !Number.isSafeInteger(strategyId) || strategyId < 1)) throw new InputError("策略记录不正确");
  return {
    ...(p.accountKey !== undefined ? { accountKey: accountKeyFrom(p.accountKey) } : {}),
    ...(p.strategyId !== undefined ? { strategyId: strategyId as number | null } : {}),
    ...(hasTimes ? { openedAt, closedAt } : {}),
    tradeDate, symbol, market, side, emotion, setup: text(p.setup, 80),
    entryPrice: numeric(p.entryPrice, "入场价", 0),
    exitPrice: numeric(p.exitPrice, "出场价", 0),
    stopLoss: numeric(p.stopLoss, "止损价", 0),
    takeProfit: numeric(p.takeProfit, "止盈价", 0),
    pnl: numeric(p.pnl, "毛盈亏", undefined, true) as number,
    riskAmount: numeric(p.riskAmount, "计划风险金额", 0.01),
    fees: numeric(p.fees, "手续费", 0) ?? 0,
    followedPlan: p.followedPlan === true,
    notes: text(p.notes, 1200),
  };
}
export const netPnl = (trade: TradeInput) => trade.pnl - trade.fees;
export const tradeR = (trade: TradeInput) => trade.riskAmount && trade.riskAmount > 0 ? netPnl(trade) / trade.riskAmount : null;
export function summarize(trades: Trade[]) {
  const wins = trades.filter(t => netPnl(t) > 0).length;
  const losses = trades.filter(t => netPnl(t) < 0).length;
  const values = trades.map(tradeR).filter((x): x is number => x !== null);
  const disciplined = trades.filter(t => t.followedPlan).length;
  return {
    total: trades.reduce((sum, t) => sum + netPnl(t), 0),
    wins, losses, flat: trades.length - wins - losses,
    winRate: trades.length ? wins / trades.length * 100 : null,
    avgR: values.length ? values.reduce((a, b) => a + b, 0) / values.length : null,
    disciplined, disciplineRate: trades.length ? disciplined / trades.length * 100 : null,
  };
}
export function cumulative(trades: Trade[]) {
  let total = 0;
  return [...trades].sort((a, b) => a.tradeDate.localeCompare(b.tradeDate) || a.id - b.id)
    .map(t => ({ date: t.tradeDate, value: total += netPnl(t) }));
}
