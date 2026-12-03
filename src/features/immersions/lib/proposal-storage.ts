import type { ImmersionProposal } from "@/types/immersion";

// Local (per tab) edits of a proposal, keyed by session and proposal version
// so an edit saved for another version is never picked up.

const PREFIX = "immersion:";

export function proposalStorageKey(id: string, version: number): string {
  return `${PREFIX}${id}:v${version}`;
}

export function readStoredProposal(
  raw: string | null,
  kind: "FOLDER" | "WORKSPACE",
): ImmersionProposal | null {
  if (raw === null) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== "object" || value === null) return null;
    const proposal = value as Record<string, unknown>;
    if (proposal.kind !== kind) return null;
    if (kind === "FOLDER") {
      if (typeof proposal.draft !== "object" || proposal.draft === null) return null;
    } else if (!Array.isArray(proposal.folders)) {
      return null;
    }
    return value as ImmersionProposal;
  } catch {
    return null;
  }
}

export function loadEditedProposal(
  id: string,
  version: number,
  kind: "FOLDER" | "WORKSPACE",
): ImmersionProposal | null {
  try {
    return readStoredProposal(globalThis.sessionStorage.getItem(proposalStorageKey(id, version)), kind);
  } catch {
    return null;
  }
}

export function saveEditedProposal(id: string, version: number, proposal: ImmersionProposal): void {
  try {
    globalThis.sessionStorage.setItem(proposalStorageKey(id, version), JSON.stringify(proposal));
  } catch {
    // Storage unavailable or full: edits just stay in memory.
  }
}

export function clearEditedProposals(id: string): void {
  try {
    const storage = globalThis.sessionStorage;
    const prefix = `${PREFIX}${id}:v`;
    const keys: string[] = [];
    for (let i = 0; i < storage.length; i += 1) {
      const key = storage.key(i);
      if (key !== null && key.startsWith(prefix)) keys.push(key);
    }
    keys.forEach((key) => storage.removeItem(key));
  } catch {
    // Nothing to clear if storage is unavailable.
  }
}
