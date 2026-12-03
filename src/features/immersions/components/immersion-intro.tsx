"use client";

import * as React from "react";
import Link from "next/link";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";

export interface ImmersionIntroProps {
  onStart: () => void;
  isStarting: boolean;
  onBack?: () => void;
  /** Message of a failed start, shown inline. */
  error?: string | null;
}

export function ImmersionIntro({
  onStart,
  isStarting,
  onBack,
  error,
}: ImmersionIntroProps): React.JSX.Element {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex min-h-0 flex-1 flex-col items-center gap-4 overflow-y-auto px-6 py-8 text-center">
        <span
          aria-hidden
          className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary"
        >
          <Sparkles className="size-6" />
        </span>
        <p className="max-w-md text-sm">
          Vamos entender o que você quer resolver. São algumas perguntas rápidas sobre o seu
          desafio, seus objetivos e como você trabalha hoje. No fim, a IA propõe uma estrutura e{" "}
          <strong>nada é criado antes de você revisar</strong>.
        </p>
        <p className="max-w-md text-xs text-muted-foreground">
          Suas respostas vão para o nosso provedor de IA para montar a proposta. A conversa fica
          guardada por 30 dias para você poder retomar. Não inclua senhas, dados de clientes ou
          documentos pessoais.{" "}
          <Link
            href="/privacy#assistente-ia"
            target="_blank"
            rel="noopener noreferrer"
            className="underline underline-offset-2"
          >
            Saiba mais
          </Link>
        </p>
        {error ? (
          <p role="alert" className="max-w-md text-sm text-destructive">
            {error}
          </p>
        ) : null}
      </div>

      <DialogFooter className="mx-0 mb-0 px-6 py-4">
        {onBack ? (
          <Button
            type="button"
            variant="ghost"
            className="sm:mr-auto"
            disabled={isStarting}
            onClick={onBack}
          >
            Voltar
          </Button>
        ) : null}
        <Button type="button" onClick={onStart} disabled={isStarting} loading={isStarting}>
          Começar conversa
        </Button>
      </DialogFooter>
    </div>
  );
}
