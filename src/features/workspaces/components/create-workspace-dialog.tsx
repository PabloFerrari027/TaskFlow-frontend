"use client";

import * as React from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { CreationMethodPicker } from "@/features/creation/components/creation-method-picker";
import { useCreationMethods } from "@/features/creation/hooks/use-creation-methods";
import {
  creationDialogHeader,
  creationDialogWidth,
  resolveStartStep,
  type CreationMethod,
  type CreationStep,
} from "@/features/creation/lib/creation-methods";
import { ImmersionStep } from "@/features/immersions/components/immersion-step";
import { ResumeImmersionBanner } from "@/features/immersions/components/resume-immersion-banner";
import { useActiveImmersionsQuery } from "@/features/immersions/hooks/use-immersions";
import { findResumableSession } from "@/features/immersions/lib/immersion-flow";
import { useFinishWorkspaceCreation } from "@/features/workspaces/components/create-workspace/use-finish-workspace-creation";
import { WorkspaceFromBlueprintStep } from "@/features/workspaces/components/create-workspace/workspace-from-blueprint-step";
import { WorkspaceFromScratchStep } from "@/features/workspaces/components/create-workspace/workspace-from-scratch-step";
import { cn } from "@/lib/utils";

interface CreateWorkspaceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Opens straight on this step when it is available; ignored otherwise. */
  initialMethod?: CreationMethod;
}

export function CreateWorkspaceDialog({
  open,
  onOpenChange,
  initialMethod,
}: CreateWorkspaceDialogProps) {
  // Mounted only while open, so every opening starts blank.
  if (!open) return null;
  return <CreateWorkspaceDialogContent onOpenChange={onOpenChange} initialMethod={initialMethod} />;
}

function CreateWorkspaceDialogContent({
  onOpenChange,
  initialMethod,
}: Pick<CreateWorkspaceDialogProps, "onOpenChange" | "initialMethod">) {
  // Anyone can create a workspace: no workspace nor role applies yet.
  const { cards, canBuyTopUp } = useCreationMethods({
    target: "workspace",
    workspaceId: null,
    role: undefined,
  });
  // Decided once, at opening: cards arriving later never skip step 0 midway.
  const [start] = React.useState<CreationStep>(() => resolveStartStep(cards, initialMethod));
  const [step, setStep] = React.useState<CreationStep>(start);
  const fromPicker = start === "pick";
  // Set together with `step` so ImmersionStep sees it at mount (read once).
  const [resumeSessionId, setResumeSessionId] = React.useState<string | null>(null);
  // Flag off gets no immersion card, hence no query.
  const immersionAvailable = cards.some((card) => card.method === "immersion" && !card.disabled);
  const activeQuery = useActiveImmersionsQuery({ enabled: immersionAvailable });
  // Any active WORKSPACE session: after a failed apply it already holds the
  // empty workspace, so `findResumableSession` ignores `workspaceId` here.
  const resumable =
    immersionAvailable && activeQuery.data
      ? findResumableSession(activeQuery.data, {
          target: "WORKSPACE",
          workspaceId: null,
          parentFolderId: null,
        })
      : null;
  // Reported by the current step: a non-idempotent call is running.
  const [busy, setBusy] = React.useState(false);

  const close = React.useCallback(() => onOpenChange(false), [onOpenChange]);
  const finish = useFinishWorkspaceCreation(close);
  const backToPicker = fromPicker ? () => setStep("pick") : undefined;
  const header = creationDialogHeader("workspace", step, null);

  return (
    <Dialog
      open
      onOpenChange={(next) => {
        // Closing mid-run would hide the outcome of a non-idempotent call.
        if (busy) return;
        onOpenChange(next);
      }}
    >
      {/* Header and footer stay put; only the body scrolls on short screens. */}
      <DialogContent
        className={cn(
          "flex max-h-[90vh] flex-col gap-0 overflow-hidden p-0",
          creationDialogWidth(step)
        )}
        onEscapeKeyDown={(event) => {
          // Radix listens for Esc on the document in the capture phase, before
          // the field's own handler: an inline rename takes Esc to cancel.
          const target = event.target as HTMLElement | null;
          if (target?.closest?.("[data-inline-edit]")) event.preventDefault();
        }}
      >
        <DialogHeader className="border-b px-6 pt-6 pb-4">
          <DialogTitle className="text-lg">{header.title}</DialogTitle>
          <DialogDescription>{header.description}</DialogDescription>
        </DialogHeader>

        {step === "pick" ? (
          <CreationMethodPicker
            target="workspace"
            workspaceId={null}
            cards={cards}
            canBuyTopUp={canBuyTopUp}
            banner={
              resumable ? (
                <ResumeImmersionBanner
                  session={resumable}
                  onContinue={() => {
                    setResumeSessionId(resumable.id);
                    setStep("immersion");
                  }}
                  onDiscarded={() => {
                    // A discarded session must not be resumed by the AI card later.
                    setResumeSessionId(null);
                    void activeQuery.refetch();
                  }}
                />
              ) : null
            }
            onContinue={setStep}
            onCancel={close}
          />
        ) : step === "scratch" ? (
          <WorkspaceFromScratchStep onBack={backToPicker} onBusyChange={setBusy} onClose={close} />
        ) : step === "template" ? (
          <WorkspaceFromBlueprintStep onBack={backToPicker} onBusyChange={setBusy} onClose={close} />
        ) : (
          <ImmersionStep
            target="workspace"
            workspaceId={null}
            parentFolder={null}
            onBack={backToPicker}
            onBusyChange={setBusy}
            onClose={close}
            canBuyTopUp={canBuyTopUp}
            resumeSessionId={resumeSessionId}
            onUseTemplate={() => setStep("template")}
            onStartFromScratch={() => setStep("scratch")}
            onFinished={({ workspaceId }) => void finish(workspaceId, "/folders")}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
