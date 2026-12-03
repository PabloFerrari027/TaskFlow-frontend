import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  AI_QUOTA_EXHAUSTED_REASON,
  creationCardCopy,
  creationDialogHeader,
  creationDialogWidth,
  isImmersionEnabled,
  pickDefaultMethod,
  resolveCreationCards,
  resolveStartStep,
  type CreationAvailability,
  type CreationMethodCard,
} from "./creation-methods.ts";

const all: CreationAvailability = {
  canUseTemplate: true,
  canStartImmersion: true,
  immersionEnabled: true,
  aiQuotaExhausted: false,
};

const card = (method: CreationMethodCard["method"], disabled = false): CreationMethodCard => ({
  method,
  disabled,
  disabledReason: disabled ? "motivo" : null,
});

const threeCards = [card("scratch"), card("template"), card("immersion")];

describe("resolveCreationCards", () => {
  it("lista os 3 cartões na ordem quando tudo está liberado", () => {
    const cards = resolveCreationCards(all);
    assert.deepEqual(
      cards.map((c) => c.method),
      ["scratch", "template", "immersion"]
    );
    assert.ok(cards.every((c) => !c.disabled && c.disabledReason === null));
  });

  it("omite a imersão quando a flag está desligada", () => {
    const cards = resolveCreationCards({ ...all, immersionEnabled: false });
    assert.deepEqual(cards.map((c) => c.method), ["scratch", "template"]);
  });

  it("deixa só 'do zero' sem permissão de modelo e de imersão", () => {
    const cards = resolveCreationCards({ ...all, canUseTemplate: false, canStartImmersion: false });
    assert.deepEqual(cards.map((c) => c.method), ["scratch"]);
  });

  it("desabilita a imersão com cota esgotada, com o motivo", () => {
    const immersion = resolveCreationCards({ ...all, aiQuotaExhausted: true }).find(
      (c) => c.method === "immersion"
    );
    assert.equal(immersion?.disabled, true);
    assert.equal(immersion?.disabledReason, AI_QUOTA_EXHAUSTED_REASON);
  });

  it("não mostra a imersão com cota esgotada se a flag está desligada", () => {
    const cards = resolveCreationCards({ ...all, aiQuotaExhausted: true, immersionEnabled: false });
    assert.ok(cards.every((c) => c.method !== "immersion"));
  });
});

describe("resolveStartStep", () => {
  it("abre a etapa 0 com 3 cartões habilitados", () => {
    assert.equal(resolveStartStep(threeCards), "pick");
  });

  it("member pula a etapa 0 (só 'do zero')", () => {
    assert.equal(resolveStartStep([card("scratch")]), "scratch");
  });

  it("abre direto no initialMethod habilitado", () => {
    assert.equal(resolveStartStep(threeCards, "scratch"), "scratch");
  });

  it("ignora initialMethod desabilitado", () => {
    const cards = [card("scratch"), card("template"), card("immersion", true)];
    assert.equal(resolveStartStep(cards, "immersion"), "pick");
  });

  it("initialMethod indisponível é ignorado", () => {
    assert.equal(resolveStartStep([card("scratch")], "template"), "scratch");
  });

  it("mantém a etapa 0 se sobram 2 habilitados e 1 desabilitado", () => {
    const cards = [card("scratch"), card("template"), card("immersion", true)];
    assert.equal(resolveStartStep(cards), "pick");
  });
});

describe("pickDefaultMethod", () => {
  it("usa o valor guardado se estiver habilitado", () => {
    assert.equal(pickDefaultMethod(threeCards, "template"), "template");
  });

  it("cai em 'do zero' se o guardado está ausente", () => {
    assert.equal(pickDefaultMethod([card("scratch"), card("template")], "immersion"), "scratch");
  });

  it("cai em 'do zero' se o guardado está desabilitado", () => {
    const cards = [card("scratch"), card("template"), card("immersion", true)];
    assert.equal(pickDefaultMethod(cards, "immersion"), "scratch");
  });

  it("usa 'do zero' sem valor guardado", () => {
    assert.equal(pickDefaultMethod(threeCards, null), "scratch");
  });
});

describe("isImmersionEnabled", () => {
  it("é falso sem flags", () => {
    assert.equal(isImmersionEnabled(undefined, "folder"), false);
    assert.equal(isImmersionEnabled({}, "folder"), false);
  });

  it("exige a flag mãe e a do alvo", () => {
    const features = { immersions: true, "immersions.folder": true };
    assert.equal(isImmersionEnabled(features, "folder"), true);
    assert.equal(isImmersionEnabled(features, "workspace"), false);
  });

  it("é falso com a flag mãe desligada", () => {
    const features = { immersions: false, "immersions.workspace": true };
    assert.equal(isImmersionEnabled(features, "workspace"), false);
  });
});

describe("creationDialogHeader", () => {
  it("etapa 0 do espaço", () => {
    assert.deepEqual(creationDialogHeader("workspace", "pick", null), {
      title: "Novo espaço",
      description: "Como você quer começar?",
    });
  });

  it("etapa 0 da pasta e da subpasta", () => {
    assert.equal(creationDialogHeader("folder", "pick", null).title, "Nova pasta");
    assert.equal(creationDialogHeader("folder", "pick", "Vendas").title, "Nova subpasta em “Vendas”");
  });

  it("passos do espaço", () => {
    assert.deepEqual(creationDialogHeader("workspace", "scratch", null), {
      title: "Novo espaço",
      description: "Um espaço vazio para montar do seu jeito. Você será o proprietário.",
    });
    assert.deepEqual(creationDialogHeader("workspace", "template", null), {
      title: "Novo espaço a partir de um modelo",
      description: "O TaskFlow cria as pastas e o que liga uma à outra. Você será o proprietário.",
    });
  });

  it("passos da pasta mantêm o título base", () => {
    assert.deepEqual(creationDialogHeader("folder", "scratch", null), {
      title: "Nova pasta",
      description: "Crie uma pasta dentro deste espaço.",
    });
    assert.deepEqual(creationDialogHeader("folder", "scratch", "Vendas"), {
      title: "Nova subpasta em “Vendas”",
      description: "Crie uma subpasta dentro de “Vendas”.",
    });
    assert.deepEqual(creationDialogHeader("folder", "template", "Vendas"), {
      title: "Nova subpasta em “Vendas”",
      description: "Escolha um modelo com colunas e itens já organizados.",
    });
  });

  it("passo da imersão é igual nos dois alvos", () => {
    const expected = {
      title: "Montar com a IA",
      description: "Conte o que você quer resolver e revise a estrutura antes de criar.",
    };
    assert.deepEqual(creationDialogHeader("workspace", "immersion", null), expected);
    assert.deepEqual(creationDialogHeader("folder", "immersion", "Vendas"), expected);
  });
});

describe("creationDialogWidth", () => {
  it("define a largura por passo", () => {
    assert.equal(creationDialogWidth("pick"), "sm:max-w-2xl");
    assert.equal(creationDialogWidth("scratch"), "sm:max-w-lg");
    assert.equal(creationDialogWidth("template"), "sm:max-w-3xl");
    assert.equal(creationDialogWidth("immersion"), "sm:max-w-4xl");
  });
});

describe("creationCardCopy", () => {
  it("texto do cartão 'do zero' por alvo", () => {
    const workspace = creationCardCopy("workspace", "scratch", null);
    assert.equal(workspace.title, "Começar do zero");
    assert.equal(workspace.text, "Um espaço vazio para montar do seu jeito.");
    assert.equal(workspace.badge, null);
    assert.equal(
      creationCardCopy("folder", "scratch", null).text,
      "Uma pasta em branco com uma coluna. Você adiciona o resto."
    );
  });

  it("texto do cartão de modelo usa a contagem da API", () => {
    assert.equal(creationCardCopy("folder", "template", 95).title, "Usar um modelo");
    assert.equal(
      creationCardCopy("folder", "template", 95).text,
      "Escolha entre 95 modelos prontos, com colunas e itens já organizados."
    );
    assert.equal(
      creationCardCopy("workspace", "template", 1).text,
      "Escolha entre 1 modelo pronto, com as pastas já organizadas."
    );
    assert.equal(
      creationCardCopy("workspace", "template", null).text,
      "Escolha entre os modelos prontos, com as pastas já organizadas."
    );
  });

  it("cartão da IA tem selo 'Novo'", () => {
    const copy = creationCardCopy("folder", "immersion", null);
    assert.equal(copy.title, "Montar com a IA");
    assert.equal(copy.badge, "Novo");
    assert.equal(
      copy.text,
      "Conte em uma conversa rápida (3 a 5 min) o que você quer resolver. A IA propõe a estrutura e você revisa antes de criar."
    );
  });
});
