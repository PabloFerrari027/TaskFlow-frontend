"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { immersionsService } from "@/features/immersions/api/immersions-service";
import type { EventStreamFrame } from "@/lib/api/event-stream";
import { getErrorCode } from "@/lib/errors";
import { queryKeys } from "@/lib/query-keys";
import type {
  ApplyImmersionInput,
  Immersion,
  ImmersionBriefFrame,
  ImmersionTextFrame,
  StartImmersionInput,
} from "@/types/immersion";

const POLLING_STATUSES = ["PROPOSING", "APPLYING"];

export function useActiveImmersionsQuery(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: queryKeys.immersions.active(),
    queryFn: () => immersionsService.listActive(),
    // The list drives the resume banner; always re-check on mount.
    staleTime: 0,
    enabled: options?.enabled,
  });
}

export function useImmersionQuery(id: string | null) {
  return useQuery({
    queryKey: queryKeys.immersions.detail(id ?? ""),
    queryFn: () => immersionsService.get(id as string),
    enabled: !!id,
    // PROPOSING / APPLYING finish in the background; poll until they settle.
    refetchInterval: (query) =>
      query.state.data && POLLING_STATUSES.includes(query.state.data.status)
        ? 1500
        : false,
  });
}

export function useSimilarTemplatesQuery(id: string | null, enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.immersions.similar(id ?? ""),
    queryFn: () => immersionsService.similarTemplates(id as string),
    enabled: !!id && enabled,
  });
}

// Mutations that return the updated session: write it to the cache and
// refresh the active list. Besides the stale-session reload below, errors are
// left to the caller to classify.
function useSessionCache() {
  const queryClient = useQueryClient();
  return (session: Immersion) => {
    queryClient.setQueryData(queryKeys.immersions.detail(session.id), session);
    void queryClient.invalidateQueries({ queryKey: queryKeys.immersions.active() });
  };
}

// The session moved on (another tab, expiry, a finished job) or is gone:
// refetch it so the screen follows the real status instead of staying stuck.
// A 404 makes the detail query fail, which sends the step back to the intro.
const STALE_SESSION_CODES = new Set(["IMMERSION_INVALID_STATE", "IMMERSION_NOT_FOUND"]);

function useReloadOnStaleSession(id: string) {
  const queryClient = useQueryClient();
  return (error: unknown) => {
    const code = getErrorCode(error);
    if (code && STALE_SESSION_CODES.has(code)) {
      void queryClient.invalidateQueries({ queryKey: queryKeys.immersions.detail(id) });
    }
  };
}

export function useStartImmersion() {
  const store = useSessionCache();
  return useMutation({
    mutationFn: (input: StartImmersionInput) => immersionsService.start(input),
    onSuccess: store,
  });
}

export function useUpdateImmersionBrief(id: string) {
  const store = useSessionCache();
  const reload = useReloadOnStaleSession(id);
  return useMutation({
    mutationFn: (understandingSummary: string) =>
      immersionsService.updateBrief(id, understandingSummary),
    onSuccess: store,
    onError: reload,
  });
}

export function useRequestImmersionProposal(id: string) {
  const store = useSessionCache();
  const reload = useReloadOnStaleSession(id);
  return useMutation({
    mutationFn: () => immersionsService.requestProposal(id),
    onSuccess: store,
    onError: reload,
  });
}

export function useReopenImmersion(id: string) {
  const store = useSessionCache();
  const reload = useReloadOnStaleSession(id);
  return useMutation({
    mutationFn: () => immersionsService.reopen(id),
    onSuccess: store,
    onError: reload,
  });
}

export function useApplyImmersion(id: string) {
  const queryClient = useQueryClient();
  const reload = useReloadOnStaleSession(id);
  return useMutation({
    mutationFn: (input: ApplyImmersionInput) => immersionsService.apply(id, input),
    // Returns only { status: "APPLYING" }: refetch the session, which then polls.
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.immersions.detail(id),
      });
      void queryClient.invalidateQueries({ queryKey: queryKeys.immersions.active() });
    },
    // 409 (another apply won, old version, expired): the refetch moves the
    // screen to the progress, a new review or the expired fallback.
    onError: reload,
  });
}

export function useDeleteImmersion() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => immersionsService.remove(id),
    onSuccess: (_data, id) => {
      queryClient.removeQueries({ queryKey: queryKeys.immersions.detail(id) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.immersions.active() });
    },
  });
}

// One interview turn over SSE. The user's line is shown immediately; the
// server persists it before streaming, so on failure we refetch the session
// instead of rolling anything back.
export function useImmersionTurn(id: string) {
  const queryClient = useQueryClient();
  const [pendingUserText, setPendingUserText] = useState<string | null>(null);
  const [streamingText, setStreamingText] = useState("");
  const [lastBrief, setLastBrief] = useState<ImmersionBriefFrame | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState<unknown | null>(null);
  const controllerRef = useRef<AbortController | null>(null);

  // Aborts the running turn, if any. The server already stored the user's
  // line once the turn was accepted, so refetch the session instead of
  // keeping a local copy. Returns whether a turn was running.
  const cancelRunning = useCallback(() => {
    const running = controllerRef.current;
    if (!running) return false;
    running.abort();
    controllerRef.current = null;
    void queryClient.invalidateQueries({ queryKey: queryKeys.immersions.detail(id) });
    return true;
  }, [id, queryClient]);

  const run = useCallback(
    async (
      pendingText: string | null,
      start: (opts: {
        onFrame: (frame: EventStreamFrame) => void;
        signal: AbortSignal;
      }) => Promise<unknown>
    ) => {
      cancelRunning();
      const controller = new AbortController();
      controllerRef.current = controller;
      setError(null);
      setStreamingText("");
      setLastBrief(null);
      setPendingUserText(pendingText);
      setIsStreaming(true);
      try {
        await start({
          signal: controller.signal,
          onFrame: (frame) => {
            if (controller.signal.aborted) return;
            if (frame.type === "text") {
              const { delta } = frame as unknown as ImmersionTextFrame;
              setStreamingText((prev) => prev + delta);
            } else if (frame.type === "brief") {
              setLastBrief(frame as unknown as ImmersionBriefFrame);
            }
          },
        });
        if (controller.signal.aborted) return;
        await queryClient.invalidateQueries({
          queryKey: queryKeys.immersions.detail(id),
        });
        setPendingUserText(null);
        setStreamingText("");
      } catch (err) {
        if (controller.signal.aborted) return;
        setError(err);
        setStreamingText("");
        // The user's line was already saved server-side.
        await queryClient
          .invalidateQueries({ queryKey: queryKeys.immersions.detail(id) })
          .catch(() => undefined);
        // Keep the line on screen if the refetch failed (it is not in the history yet).
        const refetched =
          queryClient.getQueryState(queryKeys.immersions.detail(id))?.status !== "error";
        if (refetched && !controller.signal.aborted) setPendingUserText(null);
      } finally {
        if (controllerRef.current === controller) {
          controllerRef.current = null;
          setIsStreaming(false);
        }
      }
    },
    [id, queryClient, cancelRunning]
  );

  const send = useCallback(
    (content: string) => {
      return run(content, (opts) => immersionsService.streamMessage(id, content, opts));
    },
    [id, run]
  );

  const retry = useCallback(
    () => run(null, (opts) => immersionsService.retryMessage(id, opts)),
    [id, run]
  );

  const abort = useCallback(() => {
    if (!cancelRunning()) return;
    setIsStreaming(false);
    setStreamingText("");
    setPendingUserText(null);
    setLastBrief(null);
  }, [cancelRunning]);

  // Unmount: abort and refetch, but no setState.
  useEffect(
    () => () => {
      cancelRunning();
    },
    [cancelRunning]
  );

  return {
    pendingUserText,
    streamingText,
    lastBrief,
    isStreaming,
    error,
    send,
    retry,
    abort,
  };
}
