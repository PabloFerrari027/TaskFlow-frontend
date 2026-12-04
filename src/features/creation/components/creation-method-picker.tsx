"use client";

import * as React from "react";
import Link from "next/link";
import { RadioGroup } from "radix-ui";
import { FilePlus2, LayoutTemplate, Sparkles, type LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import {
  creationCardCopy,
  pickDefaultMethod,
  type CreationMethod,
  type CreationMethodCard,
  type CreationTarget,
} from "@/features/creation/lib/creation-methods";
import {
  readLastCreationMethod,
  writeLastCreationMethod,
} from "@/features/creation/lib/last-creation-method";
import { useTemplateCount } from "@/features/creation/hooks/use-template-count";

// Shared with the chat's "no espaço yet" panel, so both show the same choices.
export const METHOD_ICON: Record<CreationMethod, LucideIcon> = {
  scratch: FilePlus2,
  template: LayoutTemplate,
  immersion: Sparkles,
};

export interface CreationMethodPickerProps {
  target: CreationTarget;
  workspaceId: string | null;
  cards: CreationMethodCard[];
  canBuyTopUp: boolean;
  /** F4a slot: the "you have an AI conversation in progress…" strip. */
  banner?: React.ReactNode;
  onContinue: (method: CreationMethod) => void;
  onCancel: () => void;
}

/** Step 0 of the wizard: one card per way of starting. */
export function CreationMethodPicker({
  target,
  workspaceId,
  cards,
  canBuyTopUp,
  banner,
  onContinue,
  onCancel,
}: CreationMethodPickerProps) {
  const templateCount = useTemplateCount(target, workspaceId);
  // Read in the initializer, not an effect: the picker only mounts inside an
  // open dialog, on the client.
  const [storedMethod] = React.useState<CreationMethod | null>(() =>
    readLastCreationMethod(target)
  );
  const [chosen, setChosen] = React.useState<CreationMethod | null>(null);
  const idPrefix = React.useId();

  // Flags and quota arrive after mount and may change `cards`, so the
  // effective value is derived on every render: the user's explicit choice
  // wins while its card is enabled, otherwise the stored/default method.
  const isEnabled = (method: CreationMethod | null) =>
    method !== null && cards.some((card) => card.method === method && !card.disabled);
  const candidate = isEnabled(chosen) ? chosen : pickDefaultMethod(cards, storedMethod);
  const value = isEnabled(candidate) ? candidate : null;

  function handleContinue() {
    if (value === null) return;
    writeLastCreationMethod(target, value);
    onContinue(value);
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 py-5">
        {banner}

        <RadioGroup.Root
          aria-label="Como você quer começar?"
          value={value ?? ""}
          onValueChange={(next) => setChosen(next as CreationMethod)}
          className="grid grid-cols-1 gap-3 sm:grid-cols-3"
        >
          {cards.map((card) => {
            const copy = creationCardCopy(target, card.method, templateCount);
            const Icon = METHOD_ICON[card.method];
            const reasonId = `${idPrefix}-${card.method}-reason`;
            return (
              <RadioGroup.Item
                key={card.method}
                value={card.method}
                disabled={card.disabled}
                aria-describedby={card.disabledReason ? reasonId : undefined}
                className={cn(
                  "group flex h-full flex-col items-start gap-2 rounded-lg border bg-card p-4 text-left transition-colors outline-none",
                  "hover:border-primary/50 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring",
                  "data-[state=checked]:border-primary data-[state=checked]:bg-primary/5",
                  "disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:border-border"
                )}
              >
                <span className="flex w-full items-center justify-between gap-2">
                  <span
                    aria-hidden
                    className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
                  >
                    <Icon className="size-5" />
                  </span>
                  {copy.badge ? <Badge>{copy.badge}</Badge> : null}
                </span>
                <span className="text-sm font-medium">{copy.title}</span>
                <span className="text-xs text-muted-foreground">{copy.text}</span>
                {card.disabledReason ? (
                  <span id={reasonId} className="text-xs font-medium text-destructive">
                    {card.disabledReason}
                  </span>
                ) : null}
              </RadioGroup.Item>
            );
          })}
        </RadioGroup.Root>

        {canBuyTopUp ? (
          <p className="text-sm">
            <Link
              href="/settings/billing#recarga"
              className="text-primary hover:underline"
              // Close the dialog first: it would otherwise stay open over the billing page.
              onNavigate={() => onCancel()}
            >
              Comprar créditos
            </Link>
          </p>
        ) : null}
      </div>

      <DialogFooter className="mx-0 mb-0 px-6 py-4">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="button" onClick={handleContinue} disabled={value === null}>
          Continuar
        </Button>
      </DialogFooter>
    </div>
  );
}
