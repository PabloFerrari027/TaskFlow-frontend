import { apiClient } from "@/lib/api/client";
import { postEventStream, type EventStreamFrame } from "@/lib/api/event-stream";
import type {
  ApplyImmersionInput,
  Immersion,
  ImmersionSummary,
  ImmersionTurnResult,
  SimilarTemplate,
  StartImmersionInput,
} from "@/types/immersion";

interface StreamOptions {
  onFrame: (frame: EventStreamFrame) => void;
  signal?: AbortSignal;
}

// API.md § 47. Failures before the stream (403/404/409/429) are plain HTTP
// errors; after it starts they arrive as an `error` frame — both reach the
// caller as AxiosErrors.
export const immersionsService = {
  async start(input: StartImmersionInput) {
    const { data } = await apiClient.post<Immersion>("/immersions", input);
    return data;
  },

  async listActive() {
    const { data } = await apiClient.get<ImmersionSummary[]>("/immersions", {
      params: { status: "active" },
    });
    return data;
  },

  async get(id: string) {
    const { data } = await apiClient.get<Immersion>(`/immersions/${id}`);
    return data;
  },

  streamMessage(id: string, content: string, { onFrame, signal }: StreamOptions) {
    return postEventStream<ImmersionTurnResult>(
      `/immersions/${id}/messages/stream`,
      { content },
      { onFrame, signal }
    );
  },

  retryMessage(id: string, { onFrame, signal }: StreamOptions) {
    return postEventStream<ImmersionTurnResult>(
      `/immersions/${id}/messages/retry`,
      {},
      { onFrame, signal }
    );
  },

  async updateBrief(id: string, understandingSummary: string) {
    const { data } = await apiClient.patch<Immersion>(`/immersions/${id}/brief`, {
      understandingSummary,
    });
    return data;
  },

  async requestProposal(id: string) {
    const { data } = await apiClient.post<Immersion>(`/immersions/${id}/proposal`);
    return data;
  },

  async reopen(id: string) {
    const { data } = await apiClient.post<Immersion>(`/immersions/${id}/reopen`);
    return data;
  },

  async apply(id: string, input: ApplyImmersionInput) {
    const { data } = await apiClient.post<{ status: "APPLYING" }>(
      `/immersions/${id}/apply`,
      input
    );
    return data;
  },

  async remove(id: string) {
    await apiClient.delete(`/immersions/${id}`);
  },

  async similarTemplates(id: string) {
    const { data } = await apiClient.get<SimilarTemplate[]>(
      `/immersions/${id}/similar-templates`
    );
    return data;
  },
};
