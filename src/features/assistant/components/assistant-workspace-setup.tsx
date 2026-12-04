"use client";

import * as React from "react";
import { Building2, ChevronRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { METHOD_ICON } from "@/features/creation/components/creation-method-picker";
import { useCreationMethods } from "@/features/creation/hooks/use-creation-methods";
import { useTemplateCount } from "@/features/creation/hooks/use-template-count";
import { creationCardCopy, type CreationMethod } from "@/features/creation/lib/creation-methods";
import { CreateWorkspaceDialog } from "@/features/workspaces/components/create-workspace-dialog";
import { cn } from "@/lib/utils";

/**
 * Shown in the chat when the person has no espaço yet. The assistant only
 * works inside one (`POST /assistant/chat` requires `workspaceId`), and the
 * tour ends on "Conversar agora" — without this the chat opened locked with
 * nothing to do.
 *
 * The choices are the "Novo espaço" ones (same cards, same copy, same
 * availability) and each opens that same dialog on its step, so creating from
 * here works exactly like everywhere else. The dialog selects the new espaço,
 * and the conversation opens.
 */
export function AssistantWorkspaceSetup(): React.JSX.Element {
  // Anyone can create a workspace: no workspace nor role applies yet.
  const { cards } = useCreationMethods({ target: "workspace", role: undefined });
  const templateCount = useTemplateCount("workspace", null);
  const [method, setMethod] = React.useState<CreationMethod | null>(null);

  return (
    <div className="mx-auto max-w-sm space-y-5 py-6">
      <div className="space-y-3 text-center">
        <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <Building2 className="size-6" />
        </span>
        <h3 className="text-lg font-semibold">Crie seu espaço para começar</h3>
        <p className="text-sm text-muted-foreground">
          O assistente trabalha dentro de um espaço: é onde ficam suas pastas e itens. Escolha como começar e a
          conversa abre em seguida.
        </p>
      </div>

      <div className="space-y-2.5">
        {cards.map((card) => {
          const copy = creationCardCopy("workspace", card.method, templateCount);
          const Icon = METHOD_ICON[card.method];
          return (
            <button
              key={card.method}
              type="button"
              disabled={card.disabled}
              onClick={() => setMethod(card.method)}
              className={cn(
                "group flex w-full items-start gap-3 rounded-lg border bg-card p-4 text-left transition-colors outline-none",
                "hover:border-primary/50 hover:bg-primary/5 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring",
                "disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:border-border disabled:hover:bg-card"
              )}
            >
              <span
                aria-hidden
                className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
              >
                <Icon className="size-5" />
              </span>
              <span className="min-w-0 flex-1 space-y-1">
                <span className="flex items-center gap-2">
                  <span className="text-sm font-medium">{copy.title}</span>
                  {copy.badge ? <Badge>{copy.badge}</Badge> : null}
                </span>
                <span className="block text-xs text-muted-foreground">{copy.text}</span>
                {card.disabledReason ? (
                  <span className="block text-xs font-medium text-destructive">{card.disabledReason}</span>
                ) : null}
              </span>
              <ChevronRight className="mt-2 size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
            </button>
          );
        })}
      </div>

      <CreateWorkspaceDialog
        // Remounted per choice so the dialog opens on the step just picked.
        key={method ?? "closed"}
        open={method !== null}
        onOpenChange={(open) => {
          if (!open) setMethod(null);
        }}
        initialMethod={method ?? undefined}
      />
    </div>
  );
}
