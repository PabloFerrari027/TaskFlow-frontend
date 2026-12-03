"use client";

import * as React from "react";
import { ChevronDown, Pencil, Trash2 } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { DialogFooter } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { EditableStructurePreview } from "@/features/immersions/components/editable-structure-preview";
import { SimilarTemplates } from "@/features/immersions/components/similar-templates";
import { useApplyImmersion } from "@/features/immersions/hooks/use-immersions";
import { applyButtonLabel, painsAddressed } from "@/features/immersions/lib/immersion-flow";
import {
  loadEditedProposal,
  saveEditedProposal,
} from "@/features/immersions/lib/proposal-storage";
import {
  canRemoveWorkspaceFolder,
  removeWorkspaceFolder,
  renameWorkspaceFolder,
  updateWorkspaceFolderDraft,
} from "@/features/immersions/lib/workspace-proposal-edit";
import { queryKeys } from "@/lib/query-keys";
import { getBulkItemErrorMessage, getErrorCode, getErrorMessage } from "@/lib/errors";
import type { Immersion, ProposalDraft, WorkspaceProposal } from "@/types/immersion";

const NAME_MIN = 2;
const NAME_MAX = 100;

export interface WorkspaceImmersionReviewProps {
  session: Immersion;
  /** Reopens the interview; the parent drops the local edits once it succeeds. */
  onCorrect: () => void;
  /** The reopen requested by `onCorrect` is running. */
  correcting?: boolean;
  onUseTemplate: () => void;
  onBusyChange: (busy: boolean) => void;
  onBack?: () => void;
  /** Called when the apply hits a stale state (409); the session was refetched. */
  onApplied?: () => void;
}

interface FolderTitleProps {
  name: string;
  disabled: boolean;
  onRename: (name: string) => void;
}

// Inline folder-name editor. The inputs carry `data-inline-edit` so the dialog
// skips its Esc-to-close and Esc only cancels the rename.
function FolderTitle({ name, disabled, onRename }: FolderTitleProps) {
  const [editing, setEditing] = React.useState(false);
  const [value, setValue] = React.useState(name);
  const settledRef = React.useRef(false);

  function startEditing() {
    settledRef.current = false;
    setValue(name);
    setEditing(true);
  }

  function commit() {
    if (settledRef.current) return;
    settledRef.current = true;
    // Invalid names (empty, too long, duplicated) are ignored by the helper.
    if (value.trim() !== name) onRename(value);
    setEditing(false);
  }

  function cancel() {
    settledRef.current = true;
    setValue(name);
    setEditing(false);
  }

  if (editing) {
    return (
      <Input
        autoFocus
        data-inline-edit=""
        value={value}
        maxLength={NAME_MAX}
        aria-label={`Novo nome de ${name}`}
        className="h-7 min-w-0 flex-1 text-sm"
        onChange={(e) => setValue(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            commit();
          } else if (e.key === "Escape") {
            e.preventDefault();
            cancel();
          }
        }}
      />
    );
  }

  return (
    <>
      <span className="min-w-0 flex-1 break-words text-sm font-medium">{name}</span>
      <Button
        type="button"
        variant="ghost"
        size="icon-xs"
        aria-label={`Renomear ${name}`}
        title="Renomear pasta"
        disabled={disabled}
        onClick={startEditing}
      >
        <Pencil aria-hidden />
      </Button>
    </>
  );
}

export function WorkspaceImmersionReview({
  session,
  onCorrect,
  correcting = false,
  onUseTemplate,
  onBusyChange,
  onBack,
  onApplied,
}: WorkspaceImmersionReviewProps): React.JSX.Element | null {
  const original = session.proposal?.kind === "WORKSPACE" ? session.proposal : null;
  const [proposal, setProposal] = React.useState<WorkspaceProposal | null>(() => {
    const stored = loadEditedProposal(session.id, session.proposalVersion, "WORKSPACE");
    return stored?.kind === "WORKSPACE" ? stored : original;
  });
  const [includeExampleItems, setIncludeExampleItems] = React.useState(true);
  const [confirmingCorrect, setConfirmingCorrect] = React.useState(false);
  const apply = useApplyImmersion(session.id);
  const queryClient = useQueryClient();

  // A failed apply leaves an empty workspace behind: refresh the switcher once.
  const failedWorkspaceId = session.errorCode !== null ? session.workspaceId : null;
  React.useEffect(() => {
    if (failedWorkspaceId) void queryClient.invalidateQueries({ queryKey: queryKeys.workspaces.all() });
  }, [failedWorkspaceId, queryClient]);

  const pending = apply.isPending;
  React.useEffect(() => {
    onBusyChange(pending);
  }, [pending, onBusyChange]);

  if (!proposal) return null;

  const workspaceName = proposal.workspaceName;
  const trimmedName = workspaceName.trim();
  const nameValid = trimmedName.length >= NAME_MIN && trimmedName.length <= NAME_MAX;
  const previousFailure = session.errorCode !== null;
  // The generic apply failure code just repeats the alert title.
  const failureDetail =
    session.errorCode && session.errorCode !== "IMMERSION_APPLY_FAILED"
      ? getBulkItemErrorMessage({ code: session.errorCode })
      : null;

  function update(next: WorkspaceProposal) {
    setProposal(next);
    saveEditedProposal(session.id, session.proposalVersion, next);
  }

  function handleCreate() {
    if (!proposal || !nameValid) return;
    apply.mutate(
      {
        proposalVersion: session.proposalVersion,
        proposal,
        workspaceName: trimmedName,
        includeExampleItems,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      },
      {
        onSuccess: onApplied,
        onError: (error) => {
          // Already applying / stale: the hook refetches the session, and the
          // parent follows its real status (progress, new review, expired).
          if (getErrorCode(error) === "IMMERSION_INVALID_STATE") onApplied?.();
          else toast.error(getErrorMessage(error));
        },
      },
    );
  }

  function handleCorrect() {
    setConfirmingCorrect(false);
    onCorrect();
  }

  const folders = proposal.folders;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-6 py-6">
        {previousFailure ? (
          <div role="alert" className="rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm">
            <p className="font-medium text-destructive">
              Não foi possível montar o espaço. O espaço criado ficou vazio e será reaproveitado quando você tentar de
              novo.
            </p>
            {failureDetail ? <p className="mt-1 text-muted-foreground">{failureDetail}</p> : null}
          </div>
        ) : null}

        <div className="space-y-1.5">
          <Label htmlFor="immersion-workspace-name">Nome do espaço</Label>
          <Input
            id="immersion-workspace-name"
            value={workspaceName}
            maxLength={NAME_MAX}
            aria-invalid={!nameValid}
            disabled={pending}
            onChange={(e) => update({ ...proposal, workspaceName: e.target.value })}
          />
        </div>

        <div className="space-y-1 text-sm">
          <p className="font-medium">Guia de boas-vindas</p>
          <p>{proposal.welcomeGuide.title}</p>
          <p className="text-muted-foreground">{proposal.welcomeGuide.description}</p>
        </div>

        <div className="flex items-center gap-2">
          <Switch
            id="immersion-include-examples"
            checked={includeExampleItems}
            disabled={pending}
            onCheckedChange={setIncludeExampleItems}
          />
          <Label htmlFor="immersion-include-examples">Incluir itens de exemplo</Label>
        </div>

        <div className="space-y-2">
          {folders.map((folder, index) => {
            const pains = painsAddressed(folder, session.brief);
            const removable = canRemoveWorkspaceFolder(proposal, index);
            return (
              <details key={folder.key} open={index === 0} className="group rounded-md border">
                <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2 [&::-webkit-details-marker]:hidden">
                  <ChevronDown
                    aria-hidden
                    className="size-4 shrink-0 transition-transform group-not-open:-rotate-90"
                  />
                  <span className="min-w-0 flex-1 truncate text-sm font-medium">{folder.name}</span>
                </summary>
                <div className="space-y-3 border-t px-3 py-3">
                  <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                    <FolderTitle
                      name={folder.name}
                      disabled={pending}
                      onRename={(name) => update(renameWorkspaceFolder(proposal, index, name))}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      aria-label={`Remover ${folder.name}`}
                      title="Remover pasta"
                      disabled={pending || !removable}
                      onClick={() => update(removeWorkspaceFolder(proposal, index))}
                    >
                      <Trash2 aria-hidden />
                    </Button>
                  </div>
                  {removable ? null : (
                    <p className="text-xs text-muted-foreground">O espaço precisa de pelo menos uma pasta.</p>
                  )}
                  <div className="space-y-1 text-sm">
                    <p>
                      <strong>Para que serve:</strong> {folder.purpose}
                    </p>
                    {pains.length > 0 ? (
                      <p>
                        <strong>Responde a:</strong> {pains.join("; ")}
                      </p>
                    ) : null}
                  </div>
                  <EditableStructurePreview
                    draft={folder.draft}
                    onChange={(draft: ProposalDraft) => update(updateWorkspaceFolderDraft(proposal, index, draft))}
                    includeExampleItems={includeExampleItems}
                  />
                </div>
              </details>
            );
          })}
        </div>

        <SimilarTemplates immersionId={session.id} onUseTemplate={onUseTemplate} />
      </div>

      <DialogFooter className="mx-0 mb-0 px-6 py-4">
        {onBack ? (
          <Button type="button" variant="ghost" className="sm:mr-auto" disabled={pending} onClick={onBack}>
            Voltar
          </Button>
        ) : null}
        <Button
          type="button"
          variant="outline"
          disabled={pending || correcting}
          loading={correcting}
          onClick={() => setConfirmingCorrect(true)}
        >
          Corrigir entendimento
        </Button>
        <Button type="button" onClick={handleCreate} disabled={!nameValid || pending || correcting} loading={pending}>
          {previousFailure ? "Tentar criar de novo" : applyButtonLabel("WORKSPACE", folders.length)}
        </Button>
      </DialogFooter>

      <AlertDialog open={confirmingCorrect} onOpenChange={setConfirmingCorrect}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Corrigir entendimento?</AlertDialogTitle>
            <AlertDialogDescription>Suas edições nesta proposta serão descartadas. Continuar?</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleCorrect}>Continuar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
