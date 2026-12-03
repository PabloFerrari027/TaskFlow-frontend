import assert from "node:assert/strict";
import { test } from "node:test";

import type { ProposalDraft } from "@/types/immersion";

import {
  canRemoveSection,
  canRemoveStatus,
  moveSection,
  moveStatus,
  removeField,
  removeItem,
  removeSection,
  removeStatus,
  renameField,
  renameItem,
  renameSection,
  renameStatus,
} from "./skeleton-edit.ts";

function fixture(): ProposalDraft {
  return {
    guide: null,
    sections: [
      { name: "A", parentIndex: null, position: 0 },
      { name: "B", parentIndex: null, position: 1 },
      { name: "A1", parentIndex: 0, position: 0 },
    ],
    customFields: [{ name: "Valor", type: "NUMBER" }],
    statuses: [
      { name: "A fazer", category: "TODO" },
      { name: "Fazendo", category: "IN_PROGRESS" },
      { name: "Revisão", category: "IN_PROGRESS" },
      { name: "Feito", category: "DONE" },
    ],
    items: [
      { title: "I0", sectionIndex: 1, status: "IN_PROGRESS", statusName: "Revisão", customFieldValues: { Valor: 10 } },
      { title: "I1", sectionIndex: 1, parentItemIndex: 0 },
      { title: "I2", sectionIndex: 0, dependsOn: [0] },
      { title: "I3", sectionIndex: 2, dependsOn: [2] },
    ],
  };
}

test("remover status move os itens para o primeiro restante da mesma categoria", () => {
  const d = removeStatus(fixture(), 2);
  assert.deepEqual(d.statuses.map((s) => s.name), ["A fazer", "Fazendo", "Feito"]);
  assert.equal(d.items[0].statusName, "Fazendo");
  assert.equal(d.items[0].status, "IN_PROGRESS");
});

test("não deixa remover o último status de uma categoria", () => {
  const d = fixture();
  assert.equal(canRemoveStatus(d, 3), false);
  assert.equal(removeStatus(d, 3), d);
  assert.equal(canRemoveStatus(d, 2), true);
});

test("renomear status atualiza os itens", () => {
  const d = renameStatus(fixture(), 2, "  Em revisão ");
  assert.equal(d.statuses[2].name, "Em revisão");
  assert.equal(d.items[0].statusName, "Em revisão");
});

test("mover status troca no array", () => {
  const d = moveStatus(fixture(), 1, 1);
  assert.deepEqual(d.statuses.map((s) => s.name), ["A fazer", "Revisão", "Fazendo", "Feito"]);
  const f = fixture();
  assert.equal(moveStatus(f, 0, -1), f);
  assert.equal(moveStatus(f, 3, 1), f);
});

test("remover seção move itens para a primeira raiz restante, sobe subseções e reindexa", () => {
  const d = removeSection(fixture(), 0);
  assert.deepEqual(d.sections.map((s) => s.name), ["B", "A1"]);
  assert.equal(d.sections[1].parentIndex, null);
  assert.equal(d.items[2].sectionIndex, 0);
  assert.equal(d.items[0].sectionIndex, 0);
  assert.equal(d.items[1].sectionIndex, 0);
  assert.equal(d.items[3].sectionIndex, 1);
});

test("remover subseção move os itens para a seção pai", () => {
  const d = removeSection(fixture(), 2);
  assert.deepEqual(d.sections.map((s) => s.name), ["A", "B"]);
  assert.equal(d.items[3].sectionIndex, 0);
});

test("não deixa remover a única seção raiz", () => {
  const base = fixture();
  const d: ProposalDraft = { ...base, sections: [base.sections[0], base.sections[2]], items: [] };
  assert.equal(canRemoveSection(d, 0), false);
  assert.equal(removeSection(d, 0), d);
  assert.equal(canRemoveSection(d, 1), true);
  assert.equal(canRemoveSection(fixture(), 0), true);
});

test("renomear seção", () => {
  const d = renameSection(fixture(), 1, " Beta ");
  assert.equal(d.sections[1].name, "Beta");
});

test("mover seção troca a posição com a irmã", () => {
  const f = fixture();
  const d = moveSection(f, 0, 1);
  assert.equal(d.sections[0].position, 1);
  assert.equal(d.sections[1].position, 0);
  assert.equal(f.sections[0].position, 0);
  const g = fixture();
  assert.equal(moveSection(g, 1, 1), g);
  assert.equal(moveSection(g, 2, -1), g);
});

test("remover campo limpa os valores", () => {
  const d = removeField(fixture(), 0);
  assert.equal(d.customFields.length, 0);
  assert.equal("Valor" in (d.items[0].customFieldValues ?? {}), false);
});

test("renomear campo renomeia a chave dos valores", () => {
  const d = renameField(fixture(), 0, "Orçamento");
  assert.equal(d.customFields[0].name, "Orçamento");
  assert.deepEqual(d.items[0].customFieldValues, { Orçamento: 10 });
});

test("renomear campo para nome já usado não muda nada", () => {
  const base = fixture();
  const f: ProposalDraft = { ...base, customFields: [...base.customFields, { name: "Outro", type: "TEXT" }] };
  assert.equal(renameField(f, 1, "Valor"), f);
});

test("remover item remove os subitens e as dependências e reindexa", () => {
  const d = removeItem(fixture(), 0);
  assert.deepEqual(d.items.map((i) => i.title), ["I2", "I3"]);
  assert.deepEqual(d.items[0].dependsOn, []);
  assert.deepEqual(d.items[1].dependsOn, [0]);
});

test("remover item reindexa parentItemIndex dos sobreviventes", () => {
  const f = fixture();
  const d: ProposalDraft = {
    ...f,
    items: [{ title: "X", sectionIndex: 0 }, ...f.items.map((i) => ({ ...i, parentItemIndex: i.parentItemIndex === undefined ? undefined : i.parentItemIndex + 1, dependsOn: i.dependsOn?.map((n) => n + 1) })), { title: "Y", sectionIndex: 0, parentItemIndex: 4 }],
  };
  const r = removeItem(d, 0);
  assert.deepEqual(r.items.map((i) => i.title), ["I0", "I1", "I2", "I3", "Y"]);
  assert.equal(r.items[1].parentItemIndex, 0);
  assert.equal(r.items[4].parentItemIndex, 3);
});

test("renomear item", () => {
  assert.equal(renameItem(fixture(), 0, " Novo ").items[0].title, "Novo");
});

test("nome vazio ou longo demais não muda nada", () => {
  const d = fixture();
  assert.equal(renameSection(d, 0, "   "), d);
  assert.equal(renameStatus(d, 0, ""), d);
  assert.equal(renameField(d, 0, "  "), d);
  assert.equal(renameItem(d, 0, " "), d);
  assert.equal(renameSection(d, 0, "x".repeat(101)), d);
  assert.equal(renameItem(d, 0, "x".repeat(201)), d);
  assert.notEqual(renameItem(d, 0, "x".repeat(200)), d);
});
