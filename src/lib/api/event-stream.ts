import { AxiosError, AxiosHeaders, type AxiosResponse } from "axios";

// Generic reader for `POST` routes answered as Server-Sent Events. The
// assistant chat has its own copy (assistant-service.ts); this one is
// payload-agnostic: it resolves with the whole `done` frame.

// The server writes a `:ping` every 15 s while it works. Nothing at all for
// this long means the connection died without closing.
const STREAM_IDLE_TIMEOUT_MS = 60_000;

export type EventStreamFrame = { type: string } & Record<string, unknown>;

/**
 * Splits a buffer into the `data` payloads of its complete frames (frames end
 * with a blank line) and the unfinished remainder, which the caller keeps for
 * the next chunk. Comment lines (`:ping`) carry no data and are dropped;
 * several `data:` lines of one frame are joined with `\n`.
 */
export function parseSseChunk(buffer: string): { data: string[]; rest: string } {
  const frames = buffer.split(/\r?\n\r?\n/);
  const rest = frames.pop() ?? "";
  const data: string[] = [];
  for (const frame of frames) {
    const payload = frame
      .split(/\r?\n/)
      .filter((line) => line.startsWith("data:"))
      .map((line) => line.slice(5).trimStart())
      .join("\n");
    if (payload) data.push(payload);
  }
  return { data, rest };
}

// `fetch` failures are rebuilt as AxiosErrors carrying the same
// `{ statusCode, code, message }` body, so `getErrorCode`/`getErrorMessage`
// work unchanged.
function toAxiosError(status: number, data: unknown): AxiosError {
  const config = { headers: new AxiosHeaders() };
  const response: AxiosResponse = { data, status, statusText: "", headers: {}, config };
  return new AxiosError(`Request failed with status code ${status}`, undefined, config, null, response);
}

async function readWithin<T>(reader: ReadableStreamDefaultReader<T>, timeoutMs: number) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new AxiosError("Event stream stopped responding", AxiosError.ERR_NETWORK)),
      timeoutMs
    );
  });
  try {
    return await Promise.race([reader.read(), timeout]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * `POST path` with a JSON body, read as SSE. Every frame but `done`/`error`
 * goes to `onFrame`; resolves with the whole `done` frame (minus `type`).
 * An `error` frame, or an HTTP error before the stream starts, throws an
 * AxiosError with `{ statusCode, code, message }`; a stream that closes
 * without `done`, or stays silent for 60 s, throws `ERR_NETWORK`.
 */
export async function postEventStream<TDone>(
  path: string,
  body: unknown,
  opts: { onFrame: (frame: EventStreamFrame) => void; signal?: AbortSignal }
): Promise<TDone> {
  // Loaded lazily so the pure parser above stays importable by `node --test`
  // (the client module relies on the `@/` alias).
  const { apiClient, attemptSessionRefresh, redirectToLogin } = await import(
    "@/lib/api/client"
  );
  const { getAccessToken, getRefreshCredentials } = await import("@/lib/auth/token-store");

  const url = `${apiClient.defaults.baseURL}${path}`;
  const send = (token: string | null) => {
    const headers: Record<string, string> = {
      Accept: "text/event-stream",
      "Content-Type": "application/json",
    };
    if (token) headers.Authorization = `Bearer ${token}`;
    return fetch(url, { method: "POST", headers, body: JSON.stringify(body), signal: opts.signal });
  };

  let response = await send(getAccessToken());
  // Same one-shot refresh the axios interceptor does for every other call.
  if (response.status === 401) {
    const refreshed = await attemptSessionRefresh();
    if (refreshed) response = await send(refreshed);
    else if (!getRefreshCredentials()) redirectToLogin();
  }

  if (!response.ok || !response.body) {
    const data: unknown = await response.json().catch(() => null);
    throw toAxiosError(response.status, data);
  }

  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  try {
    for (;;) {
      const { value, done } = await readWithin(reader, STREAM_IDLE_TIMEOUT_MS);
      if (done) break;
      const parsed = parseSseChunk(buffer + value);
      buffer = parsed.rest;

      for (const data of parsed.data) {
        const frame = JSON.parse(data) as EventStreamFrame;
        if (frame.type === "done") {
          const { type: _type, ...rest } = frame;
          void _type;
          return rest as TDone;
        }
        if (frame.type === "error") {
          throw toAxiosError(Number(frame.statusCode), {
            statusCode: frame.statusCode,
            code: frame.code,
            message: frame.message,
          });
        }
        opts.onFrame(frame);
      }
    }
  } finally {
    // Closes the connection if we stopped early; a no-op once the server ended it.
    reader.cancel().catch(() => {});
  }

  throw new AxiosError("Event stream ended unexpectedly", AxiosError.ERR_NETWORK);
}
