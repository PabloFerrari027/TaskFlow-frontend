// Pure rules for step 0 of the "new workspace / new folder" wizard.
// No runtime imports: this file is exercised by `node --test`.

export type CreationTarget = "workspace" | "folder";
export type CreationMethod = "scratch" | "template" | "immersion";
export type CreationStep = "pick" | CreationMethod;

export const CREATION_METHODS: readonly CreationMethod[] = ["scratch", "template", "immersion"];

export const AI_QUOTA_EXHAUSTED_REASON = "Seu limite de IA deste período acabou";

export interface CreationAvailability {
  canUseTemplate: boolean;
  canStartImmersion: boolean;
  immersionEnabled: boolean;
  aiQuotaExhausted: boolean;
}

export interface CreationMethodCard {
  method: CreationMethod;
  disabled: boolean;
  disabledReason: string | null;
}

// "Scratch" is always offered; the others depend on permission and flags. An
// exhausted AI quota keeps the immersion card visible but disabled.
export function resolveCreationCards(availability: CreationAvailability): CreationMethodCard[] {
  const cards: CreationMethodCard[] = [{ method: "scratch", disabled: false, disabledReason: null }];
  if (availability.canUseTemplate) {
    cards.push({ method: "template", disabled: false, disabledReason: null });
  }
  if (availability.immersionEnabled && availability.canStartImmersion) {
    cards.push(
      availability.aiQuotaExhausted
        ? { method: "immersion", disabled: true, disabledReason: AI_QUOTA_EXHAUSTED_REASON }
        : { method: "immersion", disabled: false, disabledReason: null }
    );
  }
  return cards;
}

// Step 0 is skipped when a usable `initialMethod` is given or when at most one
// card is enabled; an unavailable `initialMethod` is ignored.
export function resolveStartStep(
  cards: CreationMethodCard[],
  initialMethod?: CreationMethod
): CreationStep {
  const enabled = cards.filter((card) => !card.disabled);
  if (initialMethod && enabled.some((card) => card.method === initialMethod)) {
    return initialMethod;
  }
  if (enabled.length <= 1) return enabled[0]?.method ?? "scratch";
  return "pick";
}

export function pickDefaultMethod(
  cards: CreationMethodCard[],
  stored: CreationMethod | null
): CreationMethod {
  const match = cards.find((card) => card.method === stored && !card.disabled);
  return match ? match.method : "scratch";
}

// A missing key (backend without the flag) or a failed query means "off".
export function isImmersionEnabled(
  features: Record<string, boolean> | undefined,
  target: CreationTarget
): boolean {
  return features?.["immersions"] === true && features[`immersions.${target}`] === true;
}

function baseTitle(target: CreationTarget, parentName: string | null): string {
  if (target === "workspace") return "Novo espaço";
  return parentName ? `Nova subpasta em “${parentName}”` : "Nova pasta";
}

export function creationDialogHeader(
  target: CreationTarget,
  step: CreationStep,
  parentName: string | null
): { title: string; description: string } {
  const base = baseTitle(target, parentName);
  switch (step) {
    case "pick":
      return { title: base, description: "Como você quer começar?" };
    case "immersion":
      return {
        title: "Montar com a IA",
        description: "Conte o que você quer resolver e revise a estrutura antes de criar.",
      };
    case "scratch":
      if (target === "workspace") {
        return {
          title: base,
          description: "Um espaço vazio para montar do seu jeito. Você será o proprietário.",
        };
      }
      return {
        title: base,
        description: parentName
          ? `Crie uma subpasta dentro de “${parentName}”.`
          : "Crie uma pasta dentro deste espaço.",
      };
    case "template":
      if (target === "workspace") {
        return {
          title: "Novo espaço a partir de um modelo",
          description:
            "O TaskFlow cria as pastas e o que liga uma à outra. Você será o proprietário.",
        };
      }
      return {
        title: base,
        description: "Escolha um modelo com colunas e itens já organizados.",
      };
  }
}

export function creationDialogWidth(step: CreationStep): string {
  switch (step) {
    case "pick":
      return "sm:max-w-2xl";
    case "scratch":
      return "sm:max-w-lg";
    case "template":
      return "sm:max-w-3xl";
    case "immersion":
      return "sm:max-w-4xl";
  }
}

export function creationCardCopy(
  target: CreationTarget,
  method: CreationMethod,
  templateCount: number | null
): { title: string; text: string; badge: string | null } {
  switch (method) {
    case "scratch":
      return {
        title: "Começar do zero",
        text:
          target === "workspace"
            ? "Um espaço vazio para montar do seu jeito."
            : "Uma pasta em branco com uma coluna. Você adiciona o resto.",
        badge: null,
      };
    case "template": {
      const lead =
        templateCount === null
          ? "Escolha entre os modelos prontos"
          : `Escolha entre ${templateCount} ${templateCount === 1 ? "modelo pronto" : "modelos prontos"}`;
      const tail =
        target === "workspace"
          ? "com as pastas já organizadas."
          : "com colunas e itens já organizados.";
      return { title: "Usar um modelo", text: `${lead}, ${tail}`, badge: null };
    }
    case "immersion":
      return {
        title: "Montar com a IA",
        text: "Conte em uma conversa rápida (3 a 5 min) o que você quer resolver. A IA propõe a estrutura e você revisa antes de criar.",
        badge: "Novo",
      };
  }
}
