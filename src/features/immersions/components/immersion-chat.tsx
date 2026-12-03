"use client";

import * as React from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { DialogFooter } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { TypingIndicator } from "@/features/assistant/components/typing-indicator";
import { ImmersionCoverage } from "@/features/immersions/components/immersion-coverage";
import { useImmersionTurn } from "@/features/immersions/hooks/use-immersions";
import {
  canFinishInterview,
  chatFailureAction,
  fallbackFor,
  hasReachedTurnLimit,
  isAwaitingReply,
} from "@/features/immersions/lib/immersion-flow";
import { getErrorCode, getErrorMessage } from "@/lib/errors";
import { queryKeys } from "@/lib/query-keys";
import { cn } from "@/lib/utils";
import type { Immersion } from "@/types/immersion";

const MAX_LENGTH = 2000;
const COUNTER_FROM = 1800;
const SKIP_TEXT = "Prefiro pular esta pergunta.";

export interface ImmersionChatProps {
  session: Immersion;
  onFinish: () => void;
  onRestart: () => void;
  onFallback: (kind: "quota" | "unavailable") => void;
  onBack?: () => void;
}

function Bubble({ role, children }: { role: "user" | "assistant"; children: React.ReactNode }) {
  const isUser = role === "user";
  return (
    <div className={cn("flex", isUser ? "justify-end" : "justify-start")}>
      <div
        className={cn(
          "max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-sm",
          isUser
            ? "rounded-br-md bg-primary text-primary-foreground"
            : "rounded-tl-md bg-muted/70"
        )}
      >
        {children}
      </div>
    </div>
  );
}

export function ImmersionChat({
  session,
  onFinish,
  onRestart,
  onFallback,
  onBack,
}: ImmersionChatProps): React.JSX.Element {
  const queryClient = useQueryClient();
  const turn = useImmersionTurn(session.id);
  const { pendingUserText, streamingText, lastBrief, isStreaming, error, send, retry } = turn;

  const [draft, setDraft] = React.useState("");
  const [restartOpen, setRestartOpen] = React.useState(false);
  const listRef = React.useRef<HTMLDivElement>(null);
  const inputRef = React.useRef<HTMLTextAreaElement>(null);

  const coverage = lastBrief?.coverage ?? session.coverage;
  const limitReached = hasReachedTurnLimit(session);
  const canFinish = canFinishInterview({
    coverage,
    userTurns: session.userTurns,
    maxUserTurns: session.maxUserTurns,
  });

  const errorCode = error ? getErrorCode(error) : null;
  const failureAction = error ? chatFailureAction(errorCode) : null;
  const fallbackKind = failureAction === "fallback" ? fallbackFor(errorCode) : null;

  // The reply to the person's last line was lost (aborted stream, closed tab,
  // resumed session): sending again would get a silent 409, so offer `retry`.
  // Once the server refuses more retries it accepts a new line instead.
  const awaitingReply =
    isAwaitingReply(session.messages, isStreaming) &&
    !pendingUserText &&
    errorCode !== "IMMERSION_RETRY_LIMIT_REACHED";
  const showRetry = !isStreaming && (awaitingReply || (error !== null && failureAction === "retry"));
  // Input, chips and "Pular" stay off while a reply is pending or failed.
  const inputLocked = isStreaming || limitReached || showRetry;

  // Quota / no-credit failures leave the chat for the fallback screen.
  React.useEffect(() => {
    if (fallbackKind) onFallback(fallbackKind);
  }, [fallbackKind, onFallback]);

  // The session moved on server-side: reload instead of staying stuck.
  React.useEffect(() => {
    if (failureAction === "reload") {
      void queryClient.invalidateQueries({ queryKey: queryKeys.immersions.detail(session.id) });
    }
  }, [failureAction, queryClient, session.id]);

  // Follow the conversation as it grows.
  React.useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [session.messages.length, pendingUserText, streamingText, isStreaming, error]);

  // Focus returns to the field after each round.
  const wasStreaming = React.useRef(false);
  React.useEffect(() => {
    if (wasStreaming.current && !isStreaming) inputRef.current?.focus();
    wasStreaming.current = isStreaming;
  }, [isStreaming]);

  const lastAssistant = [...session.messages].reverse().find((m) => m.role === "assistant");
  const quickReplies = !inputLocked ? (lastAssistant?.quickReplies ?? []) : [];

  const trimmed = draft.trim();
  const canSend = !inputLocked && trimmed.length > 0 && trimmed.length <= MAX_LENGTH;

  function submit(text: string) {
    if (inputLocked) return;
    setDraft("");
    void send(text);
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      if (canSend) submit(trimmed);
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="border-b px-6 py-3">
        <ImmersionCoverage coverage={coverage} />
      </div>

      <div
        ref={listRef}
        aria-live="polite"
        // Screen readers hold the announcement until the reply is complete,
        // instead of re-reading the bubble on every streamed delta.
        aria-busy={isStreaming}
        className="min-h-0 flex-1 space-y-3 overflow-y-auto px-6 py-4"
      >
        {session.messages.map((message) => (
          <Bubble key={message.id} role={message.role}>
            {message.content}
          </Bubble>
        ))}
        {pendingUserText ? <Bubble role="user">{pendingUserText}</Bubble> : null}
        {isStreaming ? (
          streamingText ? (
            <Bubble role="assistant">{streamingText}</Bubble>
          ) : (
            <TypingIndicator />
          )
        ) : null}

        {showRetry ? (
          <div role="alert" className="flex flex-wrap items-center gap-2 text-sm">
            <span>Tive um problema para responder.</span>
            <Button type="button" size="sm" variant="outline" onClick={() => void retry()}>
              Tentar de novo
            </Button>
          </div>
        ) : null}
        {error && failureAction === "message" ? (
          <p role="alert" className="text-sm text-destructive">
            {getErrorMessage(error)}
          </p>
        ) : null}
      </div>

      <div className="space-y-2 px-6 pb-3">
        {quickReplies.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {quickReplies.map((reply) => (
              <button
                key={reply}
                type="button"
                onClick={() => submit(reply)}
                className="rounded-full border border-border bg-background px-3 py-1 text-xs transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                {reply}
              </button>
            ))}
          </div>
        ) : null}

        {limitReached ? (
          <p className="text-sm text-muted-foreground">
            Você chegou ao limite de respostas desta conversa.
          </p>
        ) : null}

        <div className="relative">
          <Textarea
            ref={inputRef}
            rows={2}
            value={draft}
            maxLength={MAX_LENGTH}
            disabled={inputLocked}
            aria-label="Sua resposta"
            placeholder="Escreva sua resposta"
            autoFocus
            className="pr-12"
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={onKeyDown}
          />
          <Button
            type="button"
            size="icon-sm"
            aria-label="Enviar resposta"
            disabled={!canSend}
            className="absolute right-2 bottom-2"
            onClick={() => submit(trimmed)}
          >
            <ArrowUp />
          </Button>
        </div>
        {draft.length > COUNTER_FROM ? (
          <p className="text-right text-xs text-muted-foreground">
            {draft.length}/{MAX_LENGTH}
          </p>
        ) : null}
      </div>

      <DialogFooter className="mx-0 mb-0 px-6 py-4">
        {onBack ? (
          <Button type="button" variant="ghost" className="sm:mr-auto" onClick={onBack}>
            Voltar
          </Button>
        ) : null}
        <Button
          type="button"
          variant="ghost"
          className={onBack ? undefined : "sm:mr-auto"}
          disabled={isStreaming}
          onClick={() => setRestartOpen(true)}
        >
          Recomeçar
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={inputLocked}
          onClick={() => submit(SKIP_TEXT)}
        >
          Pular esta pergunta
        </Button>
        <Button type="button" disabled={isStreaming || !canFinish} onClick={onFinish}>
          Já contei o suficiente
        </Button>
      </DialogFooter>

      <AlertDialog open={restartOpen} onOpenChange={setRestartOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Recomeçar a conversa?</AlertDialogTitle>
            <AlertDialogDescription>
              O que você contou até aqui será apagado.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={onRestart}>Recomeçar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
