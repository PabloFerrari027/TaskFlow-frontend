import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { AiQuota } from "../../../types/ai-usage.ts";
import { isAiQuotaExhausted } from "./ai-quota.ts";

const usage = (usedPercent: number) => ({ usedPercent, resetsAt: "2026-11-27T00:00:00.000Z" });

const quota = (overrides: Partial<AiQuota> = {}): AiQuota => ({
  day: usage(10),
  week: usage(10),
  month: usage(10),
  limitingWindow: "day",
  topUp: { purchasable: true, balanceCredits: 0, nextExpiresAt: null, active: false },
  ...overrides,
});

describe("isAiQuotaExhausted", () => {
  it("é verdadeiro com a janela limitante em 100% e sem recarga ativa", () => {
    assert.equal(isAiQuotaExhausted(quota({ day: usage(100) })), true);
  });

  it("é falso se a recarga está pagando as chamadas", () => {
    const topUp = { purchasable: true, balanceCredits: 50, nextExpiresAt: null, active: true };
    assert.equal(isAiQuotaExhausted(quota({ day: usage(100), topUp })), false);
  });

  it("é falso abaixo de 100%", () => {
    assert.equal(isAiQuotaExhausted(quota({ day: usage(99) })), false);
  });

  it("olha só a janela limitante", () => {
    assert.equal(isAiQuotaExhausted(quota({ day: usage(40), week: usage(100) })), false);
  });

  it("é falso sem dados da cota (carregando ou erro)", () => {
    assert.equal(isAiQuotaExhausted(undefined), false);
  });
});
