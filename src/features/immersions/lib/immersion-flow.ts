import type {
  FolderProposal,
  Immersion,
  ImmersionBrief,
  ImmersionCoverage,
  ImmersionMessage,
  ImmersionSummary,
  ImmersionTarget,
} from "@/types/immersion";

export type ImmersionScreen =
  | "chat"
  | "understanding"
  | "proposing"
  | "review"
  | "applying"
  | "applied"
  | "failed"
  | "expired";

// The override only matters while interviewing; any other status wins.
export function screenForSession(
  session: Pick<Immersion, "status" | "readyToPropose">,
  override: "chat" | "understanding" | null,
): ImmersionScreen {
  switch (session.status) {
    case "INTERVIEWING":
      return override ?? (session.readyToPropose ? "understanding" : "chat");
    case "PROPOSING":
      return "proposing";
    case "PROPOSED":
      return "review";
    case "APPLYING":
      return "applying";
    case "APPLIED":
      return "applied";
    case "FAILED":
      return "failed";
    case "EXPIRED":
    case "ABANDONED":
      return "expired";
  }
}

// Identifies one interview "round". A screen override ("chat" /
// "understanding") only holds within the round it was set in: requesting a
// proposal (proposalCount + 1) or reopening (maxUserTurns + 2) starts a new
// round, so a stale override never resurfaces when the status comes back to
// INTERVIEWING.
export function interviewRoundKey(
  s: Pick<Immersion, "status" | "proposalCount" | "maxUserTurns">,
): string {
  return `${s.status}:${s.proposalCount}:${s.maxUserTurns}`;
}

// The server stores the person's line as soon as the turn is accepted and the
// assistant reply only once complete: a last "user" line with no turn running
// means the reply was lost (tab closed, stream aborted) and must be retried.
export function isAwaitingReply(
  messages: readonly Pick<ImmersionMessage, "role">[],
  isStreaming: boolean,
): boolean {
  return !isStreaming && messages.at(-1)?.role === "user";
}

export const COVERAGE_TOPICS: readonly { key: keyof ImmersionCoverage; label: string }[] = [
  { key: "pains", label: "Desafio" },
  { key: "goals", label: "Objetivos" },
  { key: "trackedInfo", label: "O que você acompanha" },
  { key: "successMetrics", label: "Como medir" },
  { key: "team", label: "Equipe" },
  { key: "process", label: "Processo" },
];

type TurnState = Pick<Immersion, "coverage" | "userTurns" | "maxUserTurns">;

export function hasReachedTurnLimit(s: Pick<Immersion, "userTurns" | "maxUserTurns">): boolean {
  return s.userTurns >= s.maxUserTurns;
}

// "Corrigir" on the understanding card: at the answer cap the chat would be a
// dead end, so the session is reopened (the server grants +2 answers, allowed
// from INTERVIEWING too); below the cap it just goes back to the chat.
export function correctionAction(
  s: Pick<Immersion, "status" | "userTurns" | "maxUserTurns">,
): "reopen" | "chat" {
  return s.status === "INTERVIEWING" && hasReachedTurnLimit(s) ? "reopen" : "chat";
}

export function canFinishInterview(s: TurnState): boolean {
  return (s.coverage.pains && s.coverage.goals) || hasReachedTurnLimit(s);
}

export function mainPainOf(brief: ImmersionBrief): string | null {
  const i = brief.mainPainIndex;
  if (i !== null && Number.isInteger(i) && i >= 0 && i < brief.pains.length) {
    return brief.pains[i];
  }
  return brief.pains[0] ?? null;
}

export function understandingParts(brief: ImmersionBrief): {
  summary: string;
  mainPain: string | null;
} {
  return {
    summary: brief.understandingSummary?.trim() || "o que conversamos",
    mainPain: mainPainOf(brief),
  };
}

export function painsAddressed(
  proposal: Pick<FolderProposal, "addressesPains">, brief: ImmersionBrief): string[] {
  const seen = new Set<number>();
  const out: string[] = [];
  for (const i of proposal.addressesPains) {
    if (!Number.isInteger(i) || i < 0 || i >= brief.pains.length || seen.has(i)) continue;
    seen.add(i);
    out.push(brief.pains[i]);
  }
  return out;
}

export type ImmersionFallback = "quota" | "unavailable" | null;

export function fallbackFor(code: string | null): ImmersionFallback {
  if (code === "TOKEN_QUOTA_EXCEEDED") return "quota";
  if (code === "AI_INSUFFICIENT_CREDITS") return "unavailable";
  return null;
}

export function failureActions(
  s: Pick<Immersion, "proposalCount" | "maxProposals" | "errorCode">,
): { retry: boolean; similar: true; scratch: true } {
  return {
    retry: s.proposalCount < s.maxProposals && s.errorCode !== "AI_INSUFFICIENT_CREDITS",
    similar: true,
    scratch: true,
  };
}

// A null code means a network failure (no API error body).
export function chatFailureAction(
  code: string | null,
): "retry" | "reload" | "fallback" | "message" {
  switch (code) {
    case null:
    case "IMMERSION_REPLY_FAILED":
    case "INTERNAL_ERROR":
      return "retry";
    case "IMMERSION_INVALID_STATE":
    case "IMMERSION_NOT_FOUND":
      return "reload";
    case "TOKEN_QUOTA_EXCEEDED":
    case "AI_INSUFFICIENT_CREDITS":
      return "fallback";
    default:
      return "message";
  }
}

const CLOSED_STATUSES = new Set(["APPLIED", "EXPIRED", "ABANDONED"]);

export function findResumableSession(
  list: ImmersionSummary[],
  where: { target: ImmersionTarget; workspaceId: string | null; parentFolderId: string | null },
): ImmersionSummary | null {
  let best: ImmersionSummary | null = null;
  for (const s of list) {
    if (CLOSED_STATUSES.has(s.status)) continue;
    if (s.target !== where.target) continue;
    // A workspace session may already own an (empty) workspace after a failed
    // apply, so for WORKSPACE any open session matches regardless of ids.
    if (
      where.target === "FOLDER" &&
      (s.workspaceId !== where.workspaceId || s.parentFolderId !== where.parentFolderId)
    ) {
      continue;
    }
    if (!best || Date.parse(s.lastActivityAt) > Date.parse(best.lastActivityAt)) best = s;
  }
  return best;
}

export function proposingLabel(
  s: Pick<Immersion, "target" | "progressDone" | "progressTotal" | "progressFolderNames">,
): string {
  if (s.target === "FOLDER") return "Desenhando as etapas…";
  if (s.progressTotal === 0) return "Desenhando o espaço…";
  const n = Math.min(s.progressDone + 1, s.progressTotal);
  const name = s.progressFolderNames[n - 1];
  return name ? `Pasta ${n} de ${s.progressTotal}: ${name}` : `Pasta ${n} de ${s.progressTotal}`;
}

export function applyButtonLabel(target: ImmersionTarget, folderCount: number): string {
  if (target === "FOLDER") return "Criar pasta";
  return `Criar espaço com ${folderCount} ${folderCount === 1 ? "pasta" : "pastas"}`;
}
