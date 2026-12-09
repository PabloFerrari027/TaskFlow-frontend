export const CURRENT_WORKSPACE_STORAGE_KEY = "taskflow.currentWorkspaceId";

type StorageLike = Pick<Storage, "setItem">;

/**
 * Grava o espaço ativo para o próximo carregamento do provider (ex.: depois de
 * aceitar um convite, antes de navegar). Storage indisponível é ignorado.
 */
export function rememberCurrentWorkspaceId(
  workspaceId: string,
  storage: StorageLike | undefined = typeof window === "undefined"
    ? undefined
    : window.localStorage
): void {
  if (!workspaceId) return;
  try {
    storage?.setItem(CURRENT_WORKSPACE_STORAGE_KEY, workspaceId);
  } catch {
    // ignore unavailable storage
  }
}
