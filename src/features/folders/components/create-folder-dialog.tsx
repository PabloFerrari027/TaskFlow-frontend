"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAuth } from "@/lib/auth/auth-context";
import { cn } from "@/lib/utils";
import { CreationMethodPicker } from "@/features/creation/components/creation-method-picker";
import { useCreationMethods } from "@/features/creation/hooks/use-creation-methods";
import {
  creationDialogHeader,
  creationDialogWidth,
  resolveStartStep,
  type CreationMethod,
  type CreationStep,
} from "@/features/creation/lib/creation-methods";
import { ResumeImmersionBanner } from "@/features/immersions/components/resume-immersion-banner";
import { useActiveImmersionsQuery } from "@/features/immersions/hooks/use-immersions";
import { findResumableSession } from "@/features/immersions/lib/immersion-flow";
import { ImmersionStep } from "@/features/immersions/components/immersion-step";
import { FolderFromScratchStep } from "@/features/folders/components/create-folder/folder-from-scratch-step";
import { FolderFromTemplateStep } from "@/features/folders/components/create-folder/folder-from-template-step";
import { useCurrentWorkspace } from "@/features/workspaces/context/current-workspace-context";
import type { Folder } from "@/types/folder";

interface CreateFolderDialogProps {
  workspaceId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  // When set, creates a sub-folder of this folder. The parent is fixed here —
  // re-parenting later is a separate "Mover para…" action, not part of this form.
  parent?: Folder | null;
  /** Opens straight on this step when it is available; ignored otherwise. */
  initialMethod?: CreationMethod;
}

export function CreateFolderDialog({
  workspaceId,
  open,
  onOpenChange,
  parent,
  initialMethod,
}: CreateFolderDialogProps) {
  // Mounted only while open, so every opening starts blank.
  if (!open) return null;
  return (
    <CreateFolderDialogContent
      workspaceId={workspaceId}
      onOpenChange={onOpenChange}
      parent={parent ?? null}
      initialMethod={initialMethod}
    />
  );
}

function CreateFolderDialogContent({
  workspaceId,
  onOpenChange,
  parent,
  initialMethod,
}: Pick<CreateFolderDialogProps, "workspaceId" | "onOpenChange" | "initialMethod"> & {
  parent: Folder | null;
}) {
  const router = useRouter();
  const { workspace } = useCurrentWorkspace();
  const { userId } = useAuth();
  // Using a template (or the AI) takes OWNER/ADMIN, stricter than a blank folder.
  const myRole =
    workspace?.id === workspaceId
      ? workspace.members.find((member) => member.userId === userId)?.role
      : undefined;
  const { cards, canBuyTopUp } = useCreationMethods({ target: "folder", workspaceId, role: myRole });
  // Decided once, at opening: cards arriving later never skip step 0 midway.
  const [start] = React.useState<CreationStep>(() => resolveStartStep(cards, initialMethod));
  const [step, setStep] = React.useState<CreationStep>(start);
  const fromPicker = start === "pick";
  // Set together with `step` so ImmersionStep sees it at mount (read once).
  const [resumeSessionId, setResumeSessionId] = React.useState<string | null>(null);
  // Members (or flag off) get no immersion card, hence no query.
  const immersionAvailable = cards.some((card) => card.method === "immersion" && !card.disabled);
  const activeQuery = useActiveImmersionsQuery({ enabled: immersionAvailable });
  const resumable =
    immersionAvailable && activeQuery.data
      ? findResumableSession(activeQuery.data, {
          target: "FOLDER",
          workspaceId,
          parentFolderId: parent?.id ?? null,
        })
      : null;
  // Reported by the current step: a non-idempotent call is running.
  const [busy, setBusy] = React.useState(false);

  const close = React.useCallback(() => onOpenChange(false), [onOpenChange]);
  const backToPicker = fromPicker ? () => setStep("pick") : undefined;
  const header = creationDialogHeader("folder", step, parent?.name ?? null);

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
            target="folder"
            workspaceId={workspaceId}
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
          <FolderFromScratchStep
            workspaceId={workspaceId}
            parent={parent}
            onBack={backToPicker}
            onBusyChange={setBusy}
            onClose={close}
          />
        ) : step === "template" ? (
          <FolderFromTemplateStep
            workspaceId={workspaceId}
            parent={parent}
            onBack={backToPicker}
            onBusyChange={setBusy}
            onClose={close}
          />
        ) : (
          <ImmersionStep
            target="folder"
            workspaceId={workspaceId}
            parentFolder={parent ? { id: parent.id, name: parent.name } : null}
            onBack={backToPicker}
            onBusyChange={setBusy}
            onClose={close}
            canBuyTopUp={canBuyTopUp}
            resumeSessionId={resumeSessionId}
            onUseTemplate={() => setStep("template")}
            onStartFromScratch={() => setStep("scratch")}
            onFinished={({ folderId }) => {
              close();
              if (folderId) router.push(`/folders/${folderId}/items`);
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
