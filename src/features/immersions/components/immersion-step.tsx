// Placeholder until F4a: keep the name, path and props (see docs/modulos/criacao-espaco-pasta.md).
"use client";

import * as React from "react";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import type { CreationStepProps } from "@/features/creation/components/creation-step-props";
import type { CreationTarget } from "@/features/creation/lib/creation-methods";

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
  onFinished: (result: { workspaceId: string; folderId: string | null }) => void;
}

// Never calls the API nor `onBusyChange(true)`: it only offers the fallbacks.
// "Usar um modelo" is always shown, since a folder immersion requires the
// same permission as using a template.
export function ImmersionStep({
  onBack,
  onUseTemplate,
  onStartFromScratch,
}: ImmersionStepProps): React.JSX.Element {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex min-h-0 flex-1 flex-col items-center gap-3 overflow-y-auto px-6 py-10 text-center">
        <span
          aria-hidden
          className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary"
        >
          <Sparkles className="size-6" />
        </span>
        <p className="max-w-md text-sm text-muted-foreground">
          A conversa com a IA chega em breve. Enquanto isso, você pode usar um modelo ou começar do
          zero.
        </p>
      </div>

      <DialogFooter className="mx-0 mb-0 px-6 py-4">
        {onBack ? (
          <Button type="button" variant="ghost" className="sm:mr-auto" onClick={onBack}>
            Voltar
          </Button>
        ) : null}
        <Button type="button" variant="outline" onClick={onStartFromScratch}>
          Começar do zero
        </Button>
        <Button type="button" onClick={onUseTemplate}>
          Usar um modelo
        </Button>
      </DialogFooter>
    </div>
  );
}
