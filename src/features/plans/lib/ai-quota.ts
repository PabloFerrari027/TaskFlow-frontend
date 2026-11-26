import type { AiQuota } from "../../../types/ai-usage.ts";

// Exhausted = the limiting window is at 100% and no top-up balance is paying
// for calls. Without quota data (loading or error) it is not exhausted.
export function isAiQuotaExhausted(quota: AiQuota | undefined): boolean {
  if (!quota) return false;
  return quota[quota.limitingWindow].usedPercent >= 100 && !quota.topUp.active;
}
