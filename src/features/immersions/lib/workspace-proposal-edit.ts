import type { ProposalDraft, WorkspaceProposal } from "@/types/immersion";

// Pure editing helpers for a workspace proposal. Every function returns a new
// proposal (never mutates) or the very same reference when the edit is invalid.

const NAME_LIMIT = 100;

export function renameWorkspaceFolder(
  p: WorkspaceProposal,
  index: number,
  name: string,
): WorkspaceProposal {
  const clean = name.trim();
  if (clean.length === 0 || clean.length > NAME_LIMIT || !p.folders[index]) return p;
  const lower = clean.toLowerCase();
  if (p.folders.some((f, i) => i !== index && f.name.trim().toLowerCase() === lower)) return p;
  return {
    ...p,
    folders: p.folders.map((f, i) => (i === index ? { ...f, name: clean } : f)),
  };
}

export function canRemoveWorkspaceFolder(p: WorkspaceProposal, index: number): boolean {
  return p.folders.length > 1 && index >= 0 && index < p.folders.length;
}

export function removeWorkspaceFolder(p: WorkspaceProposal, index: number): WorkspaceProposal {
  if (!canRemoveWorkspaceFolder(p, index)) return p;
  return { ...p, folders: p.folders.filter((_, i) => i !== index) };
}

export function updateWorkspaceFolderDraft(
  p: WorkspaceProposal,
  index: number,
  draft: ProposalDraft,
): WorkspaceProposal {
  if (!p.folders[index]) return p;
  return {
    ...p,
    folders: p.folders.map((f, i) => (i === index ? { ...f, draft } : f)),
  };
}
