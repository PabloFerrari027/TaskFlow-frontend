import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type {
  FolderProposal,
  ImmersionBrief,
  ImmersionCoverage,
  ImmersionStatus,
  ImmersionSummary,
  Immersion,
} from "@/types/immersion";
import {
  applyButtonLabel,
  proposingLabel,
  canFinishInterview,
  chatFailureAction,
  correctionAction,
  COVERAGE_TOPICS,
  failureActions,
  fallbackFor,
  findResumableSession,
  hasReachedTurnLimit,
  interviewRoundKey,
  isAwaitingReply,
  mainPainOf,
  painsAddressed,
  screenForSession,
  understandingParts,
} from "./immersion-flow.ts";

const brief = (over: Partial<ImmersionBrief> = {}): ImmersionBrief => ({
  pains: [],
  mainPainIndex: null,
  goals: [],
  trackedInfo: [],
  successMetrics: [],
  team: [],
  process: [],
  understandingSummary: null,
  ...over,
});

const coverage = (over: Partial<ImmersionCoverage> = {}): ImmersionCoverage => ({
  pains: false,
  goals: false,
  trackedInfo: false,
  successMetrics: false,
  team: false,
  process: false,
  ...over,
});

describe("screenForSession", () => {
  const cases: [ImmersionStatus, string][] = [
    ["PROPOSING", "proposing"],
    ["PROPOSED", "review"],
    ["APPLYING", "applying"],
    ["APPLIED", "applied"],
    ["FAILED", "failed"],
    ["EXPIRED", "expired"],
    ["ABANDONED", "expired"],
  ];
  for (const [status, screen] of cases) {
    it(`mapeia ${status} para ${screen}`, () => {
      assert.equal(screenForSession({ status, readyToPropose: false }, null), screen);
    });
  }
  it("INTERVIEWING sem prontidão vai para o chat", () => {
    assert.equal(screenForSession({ status: "INTERVIEWING", readyToPropose: false }, null), "chat");
  });
  it("INTERVIEWING pronto vai para a confirmação", () => {
    assert.equal(
      screenForSession({ status: "INTERVIEWING", readyToPropose: true }, null),
      "understanding",
    );
  });
  it("override vale em INTERVIEWING", () => {
    assert.equal(screenForSession({ status: "INTERVIEWING", readyToPropose: true }, "chat"), "chat");
    assert.equal(
      screenForSession({ status: "INTERVIEWING", readyToPropose: false }, "understanding"),
      "understanding",
    );
  });
  it("override é ignorado fora de INTERVIEWING", () => {
    assert.equal(screenForSession({ status: "PROPOSED", readyToPropose: true }, "chat"), "review");
  });
});

describe("COVERAGE_TOPICS", () => {
  it("segue a ordem e os rótulos da spec", () => {
    assert.deepEqual(
      COVERAGE_TOPICS.map((t) => [t.key, t.label]),
      [
        ["pains", "Desafio"],
        ["goals", "Objetivos"],
        ["trackedInfo", "O que você acompanha"],
        ["successMetrics", "Como medir"],
        ["team", "Equipe"],
        ["process", "Processo"],
      ],
    );
  });
});

describe("canFinishInterview / hasReachedTurnLimit", () => {
  it("só dor não basta", () => {
    assert.equal(
      canFinishInterview({ coverage: coverage({ pains: true }), userTurns: 2, maxUserTurns: 8 }),
      false,
    );
  });
  it("dor e objetivo bastam", () => {
    assert.equal(
      canFinishInterview({
        coverage: coverage({ pains: true, goals: true }),
        userTurns: 2,
        maxUserTurns: 8,
      }),
      true,
    );
  });
  it("teto atingido basta e é detectado", () => {
    const s = { coverage: coverage(), userTurns: 8, maxUserTurns: 8 };
    assert.equal(canFinishInterview(s), true);
    assert.equal(hasReachedTurnLimit(s), true);
    assert.equal(hasReachedTurnLimit({ ...s, userTurns: 7 }), false);
  });
});

describe("mainPainOf", () => {
  it("usa o índice válido", () => {
    assert.equal(mainPainOf(brief({ pains: ["a", "b"], mainPainIndex: 1 })), "b");
  });
  it("índice fora cai na primeira", () => {
    assert.equal(mainPainOf(brief({ pains: ["a", "b"], mainPainIndex: 5 })), "a");
  });
  it("sem dores devolve null", () => {
    assert.equal(mainPainOf(brief()), null);
  });
});

describe("understandingParts", () => {
  it("resumo em branco usa o padrão", () => {
    assert.deepEqual(understandingParts(brief({ understandingSummary: "  " })), {
      summary: "o que conversamos",
      mainPain: null,
    });
  });
  it("aparda o resumo e traz a dor principal", () => {
    assert.deepEqual(understandingParts(brief({ understandingSummary: " x ", pains: ["p"] })), {
      summary: "x",
      mainPain: "p",
    });
  });
});

describe("painsAddressed", () => {
  it("filtra índices inválidos e repetidos", () => {
    const proposal = { addressesPains: [0, 0, 7, 1] } as FolderProposal;
    assert.deepEqual(painsAddressed(proposal, brief({ pains: ["d0", "d1"] })), ["d0", "d1"]);
  });
});

describe("fallbackFor", () => {
  it("classifica os códigos", () => {
    assert.equal(fallbackFor("TOKEN_QUOTA_EXCEEDED"), "quota");
    assert.equal(fallbackFor("AI_INSUFFICIENT_CREDITS"), "unavailable");
    assert.equal(fallbackFor("OUTRO"), null);
    assert.equal(fallbackFor(null), null);
  });
});

describe("failureActions", () => {
  it("sem tentativas restantes não oferece retry", () => {
    const a = failureActions({ proposalCount: 3, maxProposals: 3, errorCode: "IMMERSION_PROPOSAL_FAILED" });
    assert.deepEqual(a, { retry: false, similar: true, scratch: true });
  });
  it("IA sem saldo não oferece retry", () => {
    assert.equal(
      failureActions({ proposalCount: 1, maxProposals: 3, errorCode: "AI_INSUFFICIENT_CREDITS" }).retry,
      false,
    );
  });
  it("falha comum com tentativas oferece retry", () => {
    assert.equal(
      failureActions({ proposalCount: 1, maxProposals: 3, errorCode: "IMMERSION_PROPOSAL_FAILED" }).retry,
      true,
    );
  });
});

describe("chatFailureAction", () => {
  it("agrupa os códigos", () => {
    assert.equal(chatFailureAction("IMMERSION_REPLY_FAILED"), "retry");
    assert.equal(chatFailureAction("INTERNAL_ERROR"), "retry");
    assert.equal(chatFailureAction(null), "retry");
    assert.equal(chatFailureAction("IMMERSION_INVALID_STATE"), "reload");
    assert.equal(chatFailureAction("IMMERSION_NOT_FOUND"), "reload");
    assert.equal(chatFailureAction("TOKEN_QUOTA_EXCEEDED"), "fallback");
    assert.equal(chatFailureAction("AI_INSUFFICIENT_CREDITS"), "fallback");
    assert.equal(chatFailureAction("VALIDATION_ERROR"), "message");
  });
});

describe("findResumableSession", () => {
  const mk = (over: Partial<ImmersionSummary>): ImmersionSummary => ({
    id: "s",
    target: "FOLDER",
    workspaceId: "w1",
    parentFolderId: null,
    status: "INTERVIEWING",
    readyToPropose: false,
    lastActivityAt: "2026-01-01T00:00:00Z",
    expiresAt: "2026-02-01T00:00:00Z",
    ...over,
  });
  const where = { target: "FOLDER" as const, workspaceId: "w1", parentFolderId: null };

  it("subpasta não casa com pasta raiz", () => {
    assert.equal(findResumableSession([mk({ parentFolderId: "p1" })], where), null);
    assert.equal(
      findResumableSession([mk({})], { ...where, parentFolderId: "p1" }),
      null,
    );
  });
  it("outro espaço não casa", () => {
    assert.equal(findResumableSession([mk({ workspaceId: "w2" })], where), null);
  });
  it("outro alvo não casa", () => {
    assert.equal(findResumableSession([mk({ target: "WORKSPACE" })], where), null);
  });
  it("ignora status terminais", () => {
    for (const status of ["APPLIED", "EXPIRED", "ABANDONED"] as const) {
      assert.equal(findResumableSession([mk({ status })], where), null);
    }
  });
  it("escolhe a mais recente", () => {
    const r = findResumableSession(
      [
        mk({ id: "a", lastActivityAt: "2026-01-02T00:00:00Z" }),
        mk({ id: "b", lastActivityAt: "2026-01-05T00:00:00Z", status: "PROPOSED" }),
        mk({ id: "c", lastActivityAt: "2026-01-03T00:00:00Z" }),
      ],
      where,
    );
    assert.equal(r?.id, "b");
  });
});

describe("isAwaitingReply", () => {
  it("última fala da pessoa, sem streaming: resposta pendente", () => {
    assert.equal(isAwaitingReply([{ role: "assistant" }, { role: "user" }], false), true);
  });
  it("durante o streaming não está pendente", () => {
    assert.equal(isAwaitingReply([{ role: "assistant" }, { role: "user" }], true), false);
  });
  it("última fala da IA não está pendente", () => {
    assert.equal(isAwaitingReply([{ role: "user" }, { role: "assistant" }], false), false);
  });
  it("sem mensagens não está pendente", () => {
    assert.equal(isAwaitingReply([], false), false);
  });
});

describe("interviewRoundKey", () => {
  const base = { status: "INTERVIEWING" as const, proposalCount: 0, maxUserTurns: 8 };
  it("é estável dentro da mesma rodada", () => {
    assert.equal(interviewRoundKey(base), interviewRoundKey({ ...base }));
  });
  it("muda com o status", () => {
    assert.notEqual(interviewRoundKey(base), interviewRoundKey({ ...base, status: "PROPOSED" }));
  });
  it("muda depois de uma proposta (volta a INTERVIEWING com outra contagem)", () => {
    assert.notEqual(interviewRoundKey(base), interviewRoundKey({ ...base, proposalCount: 1 }));
  });
  it("muda depois de reabrir (+2 respostas)", () => {
    assert.notEqual(
      interviewRoundKey({ ...base, proposalCount: 1 }),
      interviewRoundKey({ ...base, proposalCount: 1, maxUserTurns: 10 }),
    );
  });
});

describe("correctionAction", () => {
  const base = { status: "INTERVIEWING" as const, userTurns: 3, maxUserTurns: 8 };

  it("no teto, Corrigir reabre", () => {
    assert.equal(correctionAction({ ...base, userTurns: 8 }), "reopen");
  });

  it("abaixo do teto, Corrigir só volta à conversa", () => {
    assert.equal(correctionAction(base), "chat");
  });

  it("acima do teto também reabre", () => {
    assert.equal(correctionAction({ ...base, userTurns: 9 }), "reopen");
  });
});

describe("proposingLabel", () => {
  const mk = (over: Partial<Pick<Immersion, "target" | "progressDone" | "progressTotal" | "progressFolderNames">>) => ({
    target: "WORKSPACE" as const,
    progressDone: 0,
    progressTotal: 0,
    progressFolderNames: [] as string[],
    ...over,
  });
  const names = ["Vendas", "Estoque", "Financeiro", "Equipe"];
  it("pasta", () => {
    assert.equal(proposingLabel(mk({ target: "FOLDER" })), "Desenhando as etapas…");
  });
  it("espaço sem outline", () => {
    assert.equal(proposingLabel(mk({})), "Desenhando o espaço…");
  });
  it("espaço com progresso", () => {
    assert.equal(
      proposingLabel(mk({ progressDone: 1, progressTotal: 4, progressFolderNames: names })),
      "Pasta 2 de 4: Estoque",
    );
    assert.equal(
      proposingLabel(mk({ progressDone: 4, progressTotal: 4, progressFolderNames: names })),
      "Pasta 4 de 4: Equipe",
    );
  });
  it("sem nomes", () => {
    assert.equal(proposingLabel(mk({ progressTotal: 3 })), "Pasta 1 de 3");
  });
});

describe("applyButtonLabel", () => {
  it("pasta", () => assert.equal(applyButtonLabel("FOLDER", 1), "Criar pasta"));
  it("espaço singular e plural", () => {
    assert.equal(applyButtonLabel("WORKSPACE", 1), "Criar espaço com 1 pasta");
    assert.equal(applyButtonLabel("WORKSPACE", 4), "Criar espaço com 4 pastas");
  });
});

describe("findResumableSession (espaço)", () => {
  const mk = (over: Partial<ImmersionSummary>): ImmersionSummary => ({
    id: "s",
    target: "WORKSPACE",
    workspaceId: null,
    parentFolderId: null,
    status: "PROPOSED",
    readyToPropose: false,
    lastActivityAt: "2026-01-01T00:00:00Z",
    expiresAt: "2026-02-01T00:00:00Z",
    ...over,
  });
  const where = { target: "WORKSPACE" as const, workspaceId: null, parentFolderId: null };
  it("casa sessão com workspaceId preenchido", () => {
    assert.equal(findResumableSession([mk({ workspaceId: "w1" })], where)?.id, "s");
  });
  it("sessão de pasta não casa", () => {
    assert.equal(findResumableSession([mk({ target: "FOLDER", workspaceId: "w1" })], where), null);
  });
  it("ignora APPLIED", () => {
    assert.equal(findResumableSession([mk({ status: "APPLIED" })], where), null);
  });
});

describe("painsAddressed com pasta de espaço", () => {
  it("aceita só addressesPains", () => {
    assert.deepEqual(
      painsAddressed({ addressesPains: [1] }, { ...brief(), pains: ["a", "b"] }),
      ["b"],
    );
  });
});
