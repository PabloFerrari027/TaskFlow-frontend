export const PENDING_LOGIN_EMAIL_KEY = "taskflow.pendingLoginEmail";

type Store = Pick<Storage, "getItem" | "setItem">;

function defaultStore(): Store | undefined {
  return typeof window === "undefined" ? undefined : window.sessionStorage;
}

/** Guarda o e-mail do passo da senha para a tela do código (fora da URL). */
export function savePendingLoginEmail(
  email: string,
  store: Store | undefined = defaultStore()
): void {
  try {
    store?.setItem(PENDING_LOGIN_EMAIL_KEY, email);
  } catch {
    // ignore unavailable storage
  }
}

/** E-mail guardado, ou null (aba nova/limpa): quem chama manda de volta ao login. */
export function readPendingLoginEmail(store: Store | undefined = defaultStore()): string | null {
  try {
    return store?.getItem(PENDING_LOGIN_EMAIL_KEY) || null;
  } catch {
    return null;
  }
}
