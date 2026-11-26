import { CREATION_METHODS, type CreationMethod, type CreationTarget } from "./creation-methods.ts";

export const lastCreationMethodKey = (target: CreationTarget) =>
  `taskflow:creation-method:${target}`;

// Stale or garbage values (e.g. a method that no longer exists) read as "none".
export function parseStoredCreationMethod(raw: string | null): CreationMethod | null {
  return CREATION_METHODS.find((method) => method === raw) ?? null;
}

// Storage can be missing or throw (SSR, private mode, blocked site data); the
// value only pre-selects a card, so every failure is silent.
export function readLastCreationMethod(target: CreationTarget): CreationMethod | null {
  if (typeof window === "undefined") return null;
  try {
    return parseStoredCreationMethod(window.localStorage.getItem(lastCreationMethodKey(target)));
  } catch {
    return null;
  }
}

export function writeLastCreationMethod(target: CreationTarget, method: CreationMethod): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(lastCreationMethodKey(target), method);
  } catch {
    // ignored: remembering the choice is a convenience only
  }
}
