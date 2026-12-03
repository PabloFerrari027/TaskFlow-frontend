"use client";

import * as React from "react";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useDeleteImmersion } from "@/features/immersions/hooks/use-immersions";
import { getErrorMessage } from "@/lib/errors";
import type { ImmersionSummary } from "@/types/immersion";

export interface ResumeImmersionBannerProps {
  session: ImmersionSummary;
  onContinue: () => void;
  onDiscarded: () => void;
}

/** Strip shown above the creation cards when an AI conversation is still open. */
export function ResumeImmersionBanner({
  session,
  onContinue,
  onDiscarded,
}: ResumeImmersionBannerProps) {
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const remove = useDeleteImmersion();
  const when = formatDistanceToNow(new Date(session.lastActivityAt), {
    addSuffix: true,
    locale: ptBR,
  });

  function discard() {
    remove.mutate(session.id, {
      onSuccess: () => {
        setConfirmOpen(false);
        onDiscarded();
      },
      onError: (error) => {
        setConfirmOpen(false);
        toast.error(getErrorMessage(error));
      },
    });
  }

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-primary/30 bg-primary/5 p-3 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-sm">Você tem uma conversa com a IA em andamento ({when}).</p>
      <div className="flex shrink-0 gap-2">
        <Button type="button" size="sm" onClick={onContinue}>
          Continuar
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => setConfirmOpen(true)}
          disabled={remove.isPending}
        >
          Descartar
        </Button>
      </div>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Descartar a conversa?</AlertDialogTitle>
            <AlertDialogDescription>O que você contou será apagado.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={remove.isPending}>Cancelar</AlertDialogCancel>
            <Button type="button" onClick={discard} disabled={remove.isPending}>
              Descartar
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
