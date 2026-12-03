"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { DialogFooter } from "@/components/ui/dialog";
import { useUpdateImmersionBrief } from "@/features/immersions/hooks/use-immersions";
import { understandingParts } from "@/features/immersions/lib/immersion-flow";
import { getErrorCode, getErrorMessage } from "@/lib/errors";
import type { Immersion } from "@/types/immersion";

const MAX_SUMMARY = 600;

export interface ImmersionUnderstandingProps {
  session: Immersion;
  onConfirm: () => void;
  isConfirming: boolean;
  // The reopen behind "Corrigir" is running.
  isCorrecting?: boolean;
  onCorrect: () => void;
  // Error of the proposal request, owned by the parent.
  confirmError?: unknown;
}

export function ImmersionUnderstanding({
  session,
  onConfirm,
  isConfirming,
  isCorrecting = false,
  onCorrect,
  confirmError,
}: ImmersionUnderstandingProps): React.JSX.Element {
  const { summary, mainPain } = understandingParts(session.brief);
  const updateBrief = useUpdateImmersionBrief(session.id);
  const [editing, setEditing] = React.useState(false);
  const [draft, setDraft] = React.useState("");

  const limitReached =
    confirmError !== undefined &&
    confirmError !== null &&
    getErrorCode(confirmError) === "IMMERSION_PROPOSAL_LIMIT_REACHED";
  const trimmed = draft.trim();
  const canSave = trimmed.length >= 1 && trimmed.length <= MAX_SUMMARY;

  function startEditing() {
    setDraft(session.brief.understandingSummary?.trim() ?? "");
    updateBrief.reset();
    setEditing(true);
  }

  function save() {
    if (!canSave) return;
    updateBrief.mutate(trimmed, { onSuccess: () => setEditing(false) });
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-6 py-6">
        <p className="text-sm">
          <strong>Entendi assim:</strong> você quer {summary}.
          {mainPain ? (
            <>
              {" "}
              A maior dor é <strong>{mainPain}</strong>.
            </>
          ) : null}{" "}
          Posso montar a proposta?
        </p>

        {editing ? (
          <div className="space-y-2">
            <Textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              maxLength={MAX_SUMMARY}
              rows={4}
              aria-label="Resumo do que você quer resolver"
              disabled={updateBrief.isPending}
            />
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-muted-foreground">
                {draft.length}/{MAX_SUMMARY}
              </span>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={updateBrief.isPending}
                  onClick={() => setEditing(false)}
                >
                  Cancelar
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={save}
                  disabled={!canSave || updateBrief.isPending}
                  loading={updateBrief.isPending}
                >
                  Salvar resumo
                </Button>
              </div>
            </div>
            {updateBrief.isError ? (
              <p role="alert" className="text-xs text-destructive">
                {getErrorMessage(updateBrief.error)}
              </p>
            ) : null}
          </div>
        ) : null}

        {confirmError !== undefined && confirmError !== null ? (
          <p role="alert" className="text-sm text-destructive">
            {getErrorMessage(confirmError)}
          </p>
        ) : null}
      </div>

      <DialogFooter className="mx-0 mb-0 px-6 py-4">
        {!editing ? (
          <Button type="button" variant="ghost" disabled={isConfirming} onClick={startEditing}>
            Editar resumo
          </Button>
        ) : null}
        <Button type="button" variant="outline" disabled={isConfirming || isCorrecting} onClick={onCorrect}>
          Corrigir
        </Button>
        {limitReached ? null : (
          <Button
            type="button"
            onClick={onConfirm}
            disabled={isConfirming || isCorrecting || editing}
            loading={isConfirming}
          >
            Está certo, montar proposta
          </Button>
        )}
      </DialogFooter>
    </div>
  );
}
