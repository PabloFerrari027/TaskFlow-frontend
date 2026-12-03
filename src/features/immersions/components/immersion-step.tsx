"use client";

import * as React from "react";
import { Loader2 } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import type { CreationStepProps } from "@/features/creation/components/creation-step-props";
import type { CreationTarget } from "@/features/creation/lib/creation-methods";
import { useOnInstantiationFinished } from "@/features/folder-templates/hooks/use-folder-templates";
import { ImmersionChat } from "@/features/immersions/components/immersion-chat";
import { ImmersionFallback } from "@/features/immersions/components/immersion-fallback";
import { ImmersionIntro } from "@/features/immersions/components/immersion-intro";
import { ImmersionProgress } from "@/features/immersions/components/immersion-progress";
import { ImmersionReview } from "@/features/immersions/components/immersion-review";
import { ImmersionUnderstanding } from "@/features/immersions/components/immersion-understanding";
import { WorkspaceImmersionReview } from "@/features/immersions/components/workspace-immersion-review";
import {
  useDeleteImmersion,
  useImmersionQuery,
  useReopenImmersion,
  useRequestImmersionProposal,
  useStartImmersion,
} from "@/features/immersions/hooks/use-immersions";
import {
  correctionAction,
  fallbackFor,
  interviewRoundKey,
  screenForSession,
} from "@/features/immersions/lib/immersion-flow";
import { clearEditedProposals } from "@/features/immersions/lib/proposal-storage";
import { getErrorCode, getErrorDetails, getErrorMessage } from "@/lib/errors";
import type { StartImmersionInput } from "@/types/immersion";

export interface ImmersionStepProps extends CreationStepProps {
  target: CreationTarget;
  /** Required for a folder; `null` for a workspace. */
  workspaceId: string | null;
  parentFolder: { id: string; name: string } | null;
  /** Fallback "Usar um modelo": goes to the "template" step. */
  onUseTemplate: () => void;
  /** Fallback "Começar do zero": goes to the "scratch" step. */
  onStartFromScratch: () => void;
  /** Called once the structure exists; the dialog navigates to it. */
  onFinished: (result: {
    workspaceId: string;
    folderId: string | null;
  }) => void;
  /** Whether the "Comprar créditos" CTA may be shown in the quota fallback. */
  canBuyTopUp?: boolean;
  /** Session to resume (from the "Continuar" banner). */
  resumeSessionId?: string | null;
}

// What differs between the two targets; everything else is shared.
type ImmersionSpec =
  | { kind: "FOLDER"; workspaceId: string; parentFolderId: string | undefined }
  | { kind: "WORKSPACE" };

const CONFLICT_TEXT: Record<ImmersionSpec["kind"], string> = {
  FOLDER: "Você já tem uma conversa com a IA em andamento para esta pasta.",
  WORKSPACE: "Você já tem uma conversa com a IA em andamento para um novo espaço.",
};

function startInputFor(spec: ImmersionSpec): StartImmersionInput {
  if (spec.kind === "WORKSPACE") return { target: "WORKSPACE", acceptNotice: true };
  return {
    target: "FOLDER",
    workspaceId: spec.workspaceId,
    parentFolderId: spec.parentFolderId,
    acceptNotice: true,
  };
}

// Same sentence as the blueprint path (`workspace-from-blueprint-step.tsx`).
function workspaceCreatedMessage(count: number): string {
  return count > 0
    ? `Espaço criado com ${count} ${count === 1 ? "pasta pronta" : "pastas prontas"}.`
    : "Espaço criado.";
}

export function ImmersionStep(props: ImmersionStepProps): React.JSX.Element {
  if (props.target === "workspace") {
    return <TargetImmersion {...props} spec={{ kind: "WORKSPACE" }} />;
  }
  if (props.workspaceId) {
    const spec: ImmersionSpec = {
      kind: "FOLDER",
      workspaceId: props.workspaceId,
      parentFolderId: props.parentFolder?.id,
    };
    return <TargetImmersion {...props} spec={spec} />;
  }
  // A folder needs its workspace; the dialogs always pass it.
  return (
    <ImmersionFallback
      kind="unavailable"
      canBuyTopUp={props.canBuyTopUp ?? false}
      onUseTemplate={props.onUseTemplate}
      onStartFromScratch={props.onStartFromScratch}
    />
  );
}

type Override = "chat" | "understanding";

function TargetImmersion({
  spec,
  onBack,
  onBusyChange,
  onUseTemplate,
  onStartFromScratch,
  onFinished,
  canBuyTopUp = false,
  resumeSessionId = null,
}: ImmersionStepProps & { spec: ImmersionSpec }): React.JSX.Element {
  const [sessionId, setSessionId] = React.useState<string | null>(
    resumeSessionId,
  );
  // The override only applies to the interview round it was set in
  // (`interviewRoundKey`: status + proposalCount + maxUserTurns). A proposal
  // or a reopen starts a new round, so an old "Já contei o suficiente" never
  // comes back after a PROPOSED -> INTERVIEWING round trip; the screen of a
  // new round is set explicitly (reopen -> confirmation) or derived from
  // `readyToPropose`.
  const [overrideState, setOverrideState] = React.useState<{
    round: string;
    value: Override;
  } | null>(null);
  const [fallback, setFallback] = React.useState<
    "quota" | "unavailable" | null
  >(null);
  const [conflictSessionId, setConflictSessionId] = React.useState<
    string | null
  >(null);
  const [applyPending, setApplyPending] = React.useState(false);
  const [startError, setStartError] = React.useState<string | null>(null);

  const query = useImmersionQuery(sessionId);
  const session = sessionId ? (query.data ?? null) : null;
  const start = useStartImmersion();
  const remove = useDeleteImmersion();
  const requestProposal = useRequestImmersionProposal(sessionId ?? "");
  const reopen = useReopenImmersion(sessionId ?? "");
  const onInstantiationFinished = useOnInstantiationFinished();

  // A session that no longer exists sends the person back to the intro.
  const notFound =
    query.isError && getErrorCode(query.error) === "IMMERSION_NOT_FOUND";

  const override =
    session && overrideState && overrideState.round === interviewRoundKey(session)
      ? overrideState.value
      : null;
  const screen = session ? screenForSession(session, override) : null;

  // `applyPending` only counts while the review that reported it is on screen.
  const busy = screen === "applying" || (screen === "review" && applyPending);
  React.useEffect(() => {
    onBusyChange(busy);
  }, [busy, onBusyChange]);

  // Leaving the confirmation screen clears its proposal-request error.
  const resetProposal = requestProposal.reset;
  React.useEffect(() => {
    if (screen !== "understanding") resetProposal();
  }, [screen, resetProposal]);

  // Success runs once per session.
  const finishedFor = React.useRef<string | null>(null);
  React.useEffect(() => {
    if (screen !== "applied" || !session || finishedFor.current === session.id)
      return;
    if (spec.kind === "WORKSPACE") {
      const targetWorkspaceId = session.result?.workspaceId ?? session.workspaceId;
      if (!targetWorkspaceId) return;
      finishedFor.current = session.id;
      toast.success(workspaceCreatedMessage(session.result?.folderIds.length ?? 0));
      onFinished({ workspaceId: targetWorkspaceId, folderId: null });
      return;
    }
    finishedFor.current = session.id;
    const targetWorkspaceId = session.result?.workspaceId ?? spec.workspaceId;
    const folderId = session.result?.folderIds[0] ?? null;
    toast.success("Pronto! Deixamos um guia na pasta explicando como usar.", {
      description:
        "Para reaproveitar esta estrutura, use Salvar como modelo no menu da pasta.",
    });
    onInstantiationFinished(targetWorkspaceId, folderId);
    onFinished({ workspaceId: targetWorkspaceId, folderId });
  }, [screen, session, spec, onInstantiationFinished, onFinished]);

  const handleFallback = React.useCallback(
    (kind: "quota" | "unavailable") => setFallback(kind),
    [],
  );

  function startSession() {
    setConflictSessionId(null);
    setStartError(null);
    start.mutate(startInputFor(spec), {
      onSuccess: (created) => {
        setFallback(null);
        setSessionId(created.id);
      },
      onError: (error) => {
        const code = getErrorCode(error);
        if (code === "IMMERSION_ALREADY_ACTIVE") {
          const id = getErrorDetails(error)?.sessionId;
          if (typeof id === "string") setConflictSessionId(id);
          return;
        }
        const kind = fallbackFor(code);
        if (kind) setFallback(kind);
        else setStartError(getErrorMessage(error));
      },
    });
  }

  function discardAndRestart(id: string) {
    remove.mutate(id, { onSuccess: startSession });
  }

  function startOver() {
    setFallback(null);
    setOverrideState(null);
    setSessionId(null);
  }

  // `toastErrors`: the failed screen has no inline error slot (the
  // confirmation screen shows `requestProposal.error` itself).
  function requestProposalNow(toastErrors = false) {
    requestProposal.mutate(undefined, {
      onError: (error) => {
        const kind = fallbackFor(getErrorCode(error));
        if (kind) setFallback(kind);
        else if (toastErrors) toast.error(getErrorMessage(error));
      },
    });
  }

  // "Corrigir entendimento" (PROPOSED): the server grants +2 answers and goes
  // back to INTERVIEWING; per spec §4.5 item 5 the person lands on the
  // confirmation (step 3). Local edits are dropped only once it succeeded; a
  // 409/404 also refetches the session (see `useReopenImmersion`).
  function reopenInterview() {
    reopen.mutate(undefined, {
      onSuccess: (reopened) => {
        clearEditedProposals(reopened.id);
        setOverrideState({ round: interviewRoundKey(reopened), value: "understanding" });
      },
      onError: (error) => toast.error(getErrorMessage(error)),
    });
  }

  function correctFromUnderstanding() {
    if (!session) return;
    if (correctionAction(session) === "chat") {
      setOverrideState({ round: interviewRoundKey(session), value: "chat" });
      return;
    }
    if (reopen.isPending) return;
    reopen.mutate(undefined, {
      onSuccess: (reopened) =>
        setOverrideState({ round: interviewRoundKey(reopened), value: "chat" }),
      onError: (error) => toast.error(getErrorMessage(error)),
    });
  }

  const fallbackProps = { canBuyTopUp, onUseTemplate, onStartFromScratch };

  if (fallback) {
    return <ImmersionFallback kind={fallback} {...fallbackProps} />;
  }

  if (conflictSessionId) {
    return (
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2 px-6 py-10 text-center">
          <p role="status" className="text-sm font-medium">
            {CONFLICT_TEXT[spec.kind]}
          </p>
        </div>
        <DialogFooter className="mx-0 mb-0 px-6 py-4">
          <Button
            type="button"
            variant="outline"
            disabled={remove.isPending}
            onClick={() => discardAndRestart(conflictSessionId)}
          >
            Descartar a anterior e começar outra
          </Button>
          <Button
            type="button"
            onClick={() => {
              setSessionId(conflictSessionId);
              setConflictSessionId(null);
            }}
          >
            Continuar a anterior
          </Button>
        </DialogFooter>
      </div>
    );
  }

  if (!sessionId || notFound) {
    return (
      <ImmersionIntro
        onStart={startSession}
        isStarting={start.isPending}
        onBack={onBack}
        error={startError}
      />
    );
  }

  if (!session) {
    if (query.isError && !notFound) {
      return <ImmersionFallback kind="unavailable" {...fallbackProps} />;
    }
    return (
      <div className="flex min-h-0 flex-1 items-center justify-center px-6 py-10">
        <Loader2
          aria-label="Carregando"
          className="size-5 animate-spin text-muted-foreground"
        />
      </div>
    );
  }

  // A quota errorCode on an interviewing session: the session continues.
  const quotaNotice =
    session.status === "INTERVIEWING" && fallbackFor(session.errorCode) === "quota" ? (
      <div role="status" className="flex flex-wrap items-center gap-2 border-b bg-muted/50 px-6 py-3 text-sm">
        <span className="mr-auto font-medium">Seu limite de IA deste período acabou.</span>
        {canBuyTopUp ? (
          <Button asChild size="sm" variant="outline">
            <Link href="/settings/billing#recarga">Comprar créditos</Link>
          </Button>
        ) : null}
        <Button type="button" size="sm" onClick={onUseTemplate}>
          Usar um modelo
        </Button>
      </div>
    ) : null;

  switch (screen) {
    case "chat":
      return (
        <div className="flex min-h-0 flex-1 flex-col">
          {quotaNotice}
        <ImmersionChat
          key={session.id}
          session={session}
          onBack={onBack}
          onFinish={() =>
            setOverrideState({ round: interviewRoundKey(session), value: "understanding" })
          }
          onRestart={() => remove.mutate(session.id, { onSuccess: startOver })}
          onFallback={handleFallback}
        />
        </div>
      );
    case "understanding":
      return (
        <div className="flex min-h-0 flex-1 flex-col">
          {quotaNotice}
        <ImmersionUnderstanding
          session={session}
          onConfirm={() => requestProposalNow()}
          isConfirming={requestProposal.isPending}
          isCorrecting={reopen.isPending}
          // At the answer cap "Corrigir" reopens the session (+2 answers) and
          // lands on the chat; below it, it only goes back to the chat.
          onCorrect={correctFromUnderstanding}
          confirmError={requestProposal.error}
        />
        </div>
      );
    case "proposing":
    case "applying":
      return <ImmersionProgress session={session} />;
    case "review":
      if (spec.kind === "WORKSPACE") {
        return (
          <WorkspaceImmersionReview
            key={`${session.id}:${session.proposalVersion}`}
            session={session}
            onCorrect={reopenInterview}
            correcting={reopen.isPending}
            onUseTemplate={onUseTemplate}
            onBack={onBack}
            onBusyChange={setApplyPending}
          />
        );
      }
      return (
        <ImmersionReview
          key={`${session.id}:${session.proposalVersion}`}
          session={session}
          // 202 and 409 both refetch the session in `useApplyImmersion`; the
          // screen then follows its status (progress, new review, expired).
          onApplied={() => undefined}
          onCorrect={reopenInterview}
          correcting={reopen.isPending}
          onUseTemplate={onUseTemplate}
          onBack={onBack}
          onBusyChange={setApplyPending}
        />
      );
    case "failed":
      return (
        <ImmersionFallback
          kind="failed"
          session={session}
          {...fallbackProps}
          onRetryProposal={() => requestProposalNow(true)}
          onShowSimilar={onUseTemplate}
        />
      );
    case "expired":
      return (
        <ImmersionFallback
          kind="expired"
          {...fallbackProps}
          onStartOver={startOver}
        />
      );
    default:
      // "applied": the success effect above finishes the flow.
      return <ImmersionProgress session={session} />;
  }
}
