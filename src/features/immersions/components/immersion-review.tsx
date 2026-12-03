"use client";

import * as React from "react";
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
import { painsAddressed } from "@/features/immersions/lib/immersion-flow";
import {
  loadEditedProposal,
  saveEditedProposal,
} from "@/features/immersions/lib/proposal-storage";
import { getBulkItemErrorMessage, getErrorCode, getErrorMessage } from "@/lib/errors";
import type { FolderProposal, Immersion, ProposalDraft } from "@/types/immersion";

const NAME_MAX = 100;

export interface ImmersionReviewProps {
  session: Immersion;
  onApplied: () => void;
  /** Reopens the interview; the parent drops the local edits once it succeeds. */
  onCorrect: () => void;
  /** The reopen requested by `onCorrect` is running. */
  correcting?: boolean;
  onUseTemplate: () => void;
  onBusyChange: (busy: boolean) => void;
  onBack?: () => void;
}

export function ImmersionReview({
  session,
  onApplied,
  onCorrect,
  correcting = false,
  onUseTemplate,
  onBusyChange,
  onBack,
}: ImmersionReviewProps): React.JSX.Element | null {
  const original = session.proposal?.kind === "FOLDER" ? session.proposal : null;
  const [proposal, setProposal] = React.useState<FolderProposal | null>(() => {
    const stored = loadEditedProposal(session.id, session.proposalVersion, "FOLDER");
    return stored?.kind === "FOLDER" ? stored : original;
  });
  const [includeExampleItems, setIncludeExampleItems] = React.useState(true);
  const [confirmingCorrect, setConfirmingCorrect] = React.useState(false);
  const apply = useApplyImmersion(session.id);

  const pending = apply.isPending;
  React.useEffect(() => {
    onBusyChange(pending);
  }, [pending, onBusyChange]);

  if (!proposal) return null;

  const pains = painsAddressed(proposal, session.brief);
  const folderName = proposal.name;
  const trimmedName = folderName.trim();
  const nameValid = trimmedName.length >= 1 && trimmedName.length <= NAME_MAX;
  const previousFailure = session.errorCode !== null;
  // The generic apply failure code just repeats the alert title.
  const failureDetail =
    session.errorCode && session.errorCode !== "IMMERSION_APPLY_FAILED"
      ? getBulkItemErrorMessage({ code: session.errorCode })
      : null;

  function updateProposal(next: FolderProposal) {
    setProposal(next);
    saveEditedProposal(session.id, session.proposalVersion, next);
  }

  function handleDraftChange(draft: ProposalDraft) {
    updateProposal({ ...(proposal as FolderProposal), draft });
  }

  function handleCreate() {
    if (!proposal || !nameValid) return;
    apply.mutate(
      {
        proposalVersion: session.proposalVersion,
        proposal,
        folderName: trimmedName,
        includeExampleItems,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      },
      {
        onSuccess: onApplied,
        onError: (error) => {
          // Already applying / stale: the hook refetches the session, and the
          // parent follows its real status (progress, new review, expired).
          if (getErrorCode(error) === "IMMERSION_INVALID_STATE") onApplied();
          else toast.error(getErrorMessage(error));
        },
      },
    );
  }

  function handleCorrect() {
    setConfirmingCorrect(false);
    onCorrect();
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-6 py-6">
        {previousFailure ? (
          <div role="alert" className="rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm">
            <p className="font-medium text-destructive">Não foi possível criar a pasta. Nada foi criado.</p>
            {failureDetail ? <p className="mt-1 text-muted-foreground">{failureDetail}</p> : null}
          </div>
        ) : null}

        <div className="space-y-1 text-sm">
          <p>
            <strong>Para que serve:</strong> {proposal.purpose}
          </p>
          {pains.length > 0 ? (
            <p>
              <strong>Responde a:</strong> {pains.join("; ")}
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="immersion-folder-name">Nome da pasta</Label>
          <Input
            id="immersion-folder-name"
            value={folderName}
            maxLength={NAME_MAX}
            aria-invalid={!nameValid}
            disabled={pending}
            onChange={(e) => updateProposal({ ...proposal, name: e.target.value })}
          />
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

        <EditableStructurePreview
          draft={proposal.draft}
          onChange={handleDraftChange}
          includeExampleItems={includeExampleItems}
        />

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
          {previousFailure ? "Tentar criar de novo" : "Criar pasta"}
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
