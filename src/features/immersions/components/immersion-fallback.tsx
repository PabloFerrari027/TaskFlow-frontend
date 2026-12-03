"use client";

import * as React from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { failureActions } from "@/features/immersions/lib/immersion-flow";
import type { Immersion } from "@/types/immersion";

export interface ImmersionFallbackProps {
  kind: "quota" | "unavailable" | "failed" | "expired";
  session?: Immersion;
  canBuyTopUp: boolean;
  onUseTemplate: () => void;
  onStartFromScratch: () => void;
  onRetryProposal?: () => void;
  onShowSimilar?: () => void;
  onStartOver?: () => void;
}

const MESSAGES: Record<ImmersionFallbackProps["kind"], string> = {
  quota: "Seu limite de IA deste período acabou.",
  unavailable: "A IA está indisponível agora.",
  failed: "Não consegui montar a proposta.",
  expired: "Esta conversa expirou.",
};

export function ImmersionFallback({
  kind,
  session,
  canBuyTopUp,
  onUseTemplate,
  onStartFromScratch,
  onRetryProposal,
  onShowSimilar,
  onStartOver,
}: ImmersionFallbackProps): React.JSX.Element {
  const actions = kind === "failed" && session ? failureActions(session) : null;
  // Without a session there is nothing to judge the retry by: don't offer it.
  const canRetry = Boolean(actions?.retry && onRetryProposal);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2 px-6 py-10 text-center">
        <p role="status" className="text-sm font-medium">
          {MESSAGES[kind]}
        </p>
      </div>

      <DialogFooter className="mx-0 mb-0 px-6 py-4">
        {kind === "quota" ? (
          <>
            {canBuyTopUp ? (
              <Button asChild variant="outline">
                <Link href="/settings/billing#recarga">Comprar créditos</Link>
              </Button>
            ) : null}
            <Button type="button" onClick={onUseTemplate}>
              Usar um modelo
            </Button>
          </>
        ) : null}

        {kind === "unavailable" ? (
          <Button type="button" onClick={onUseTemplate}>
            Usar um modelo
          </Button>
        ) : null}

        {kind === "failed" ? (
          <>
            <Button type="button" variant="ghost" onClick={onStartFromScratch}>
              Começar do zero
            </Button>
            {onShowSimilar ? (
              <Button type="button" variant="outline" onClick={onShowSimilar}>
                Ver modelos parecidos
              </Button>
            ) : null}
            {canRetry ? (
              <Button type="button" onClick={onRetryProposal}>
                Tentar de novo
              </Button>
            ) : null}
          </>
        ) : null}

        {kind === "expired" ? (
          <>
            <Button type="button" variant="ghost" onClick={onStartFromScratch}>
              Começar do zero
            </Button>
            {onStartOver ? (
              <Button type="button" onClick={onStartOver}>
                Começar outra
              </Button>
            ) : null}
          </>
        ) : null}
      </DialogFooter>
    </div>
  );
}
