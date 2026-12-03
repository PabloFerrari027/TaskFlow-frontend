/**
 * Whether picking a template may overwrite the name field: only when it is
 * empty or still holds the name last filled in automatically. A name the user
 * edited is kept across "Trocar modelo".
 */
export function shouldAutofillName(currentName: string, lastAutofilled: string | null): boolean {
  const current = currentName.trim();
  return current === "" || current === lastAutofilled;
}
