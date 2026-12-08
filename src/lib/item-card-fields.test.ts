import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  cardFields,
  chunkIds,
  indexFieldValues,
  isEmptyFieldValue,
  roleValue,
} from "./item-card-fields.ts";
import type { FieldRow } from "./field-roles.ts";
import type { Item } from "../types/item.ts";

function item(partial: Partial<Item> = {}): Item {
  return {
    status: "TODO",
    statusId: null,
    assigneeIds: [],
    dueDate: null,
    startDate: null,
    isMilestone: false,
    estimateMinutes: null,
    storyPoints: null,
    priority: null,
    participantIds: [],
    ...partial,
  } as Item;
}

const row = (key: string, label: string, role: FieldRow["role"] = null): FieldRow => ({
  key,
  label,
  role,
});

describe("isEmptyFieldValue", () => {
  it("considera vazios null, undefined, string vazia, lista vazia e false", () => {
    for (const v of [null, undefined, "", [], false]) assert.equal(isEmptyFieldValue(v), true);
  });
  it("0 e texto não são vazios", () => {
    assert.equal(isEmptyFieldValue(0), false);
    assert.equal(isEmptyFieldValue("a"), false);
    assert.equal(isEmptyFieldValue(true), false);
  });
});

describe("roleValue", () => {
  it("lê cada papel do item", () => {
    const it1 = item({ statusId: "s1", dueDate: "2026-01-01", priority: "HIGH", storyPoints: 3 });
    assert.equal(roleValue(it1, "STATUS"), "s1");
    assert.equal(roleValue(item(), "STATUS"), "TODO");
    assert.equal(roleValue(it1, "DUE_DATE"), "2026-01-01");
    assert.equal(roleValue(it1, "PRIORITY"), "HIGH");
    assert.equal(roleValue(it1, "STORY_POINTS"), 3);
    assert.deepEqual(roleValue(item({ assigneeIds: ["u"] }), "ASSIGNEE"), ["u"]);
    assert.deepEqual(roleValue(item({ participantIds: ["u"] }), "PARTICIPANTS"), ["u"]);
    assert.equal(roleValue(item({ startDate: "x" }), "START_DATE"), "x");
    assert.equal(roleValue(item({ isMilestone: true }), "MILESTONE"), true);
    assert.equal(roleValue(item({ estimateMinutes: 30 }), "ESTIMATE"), 30);
  });
});

describe("cardFields", () => {
  it("segue a ordem e o rótulo das linhas", () => {
    const rows = [row("a", "Alfa"), row("b", "Beta")];
    const values = new Map<string, unknown>([["a", "x"], ["b", "y"]]);
    const { visible, hiddenCount } = cardFields(rows, item(), values);
    assert.deepEqual(visible.map((f) => [f.key, f.label, f.value]), [["a", "Alfa", "x"], ["b", "Beta", "y"]]);
    assert.equal(hiddenCount, 0);
  });
  it("esconde vazios e mostra 0", () => {
    const rows = ["a", "b", "c", "d", "e", "f"].map((k) => row(k, k));
    const values = new Map<string, unknown>([
      ["a", null], ["b", ""], ["c", []], ["d", false], ["e", 0],
    ]);
    const { visible } = cardFields(rows, item(), values);
    assert.deepEqual(visible.map((f) => f.key), ["e"]);
  });
  it("limita a 6 e conta os escondidos", () => {
    const keys = ["a", "b", "c", "d", "e", "f", "g", "h"];
    const rows = keys.map((k) => row(k, k));
    const values = new Map<string, unknown>(keys.map((k) => [k, "v"]));
    const { visible, hiddenCount } = cardFields(rows, item(), values);
    assert.equal(visible.length, 6);
    assert.equal(hiddenCount, 2);
  });
  it("ignora valor de definição fora das linhas", () => {
    const { visible } = cardFields([row("a", "A")], item(), new Map([["arquivada", "x"]]));
    assert.equal(visible.length, 0);
  });
  it("papel lê do item, mesmo sem values", () => {
    const rows = [row("d1", "Prazo", "DUE_DATE")];
    const { visible } = cardFields(rows, item({ dueDate: "2026-01-01" }), undefined);
    assert.equal(visible[0].value, "2026-01-01");
    assert.equal(visible[0].role, "DUE_DATE");
  });
});

describe("chunkIds", () => {
  it("quebra 401 ids em 200, 200 e 1", () => {
    const ids = Array.from({ length: 401 }, (_, i) => `i${i}`);
    assert.deepEqual(chunkIds(ids).map((c) => c.length), [200, 200, 1]);
    assert.deepEqual(chunkIds([]), []);
  });
});

describe("indexFieldValues", () => {
  it("indexa por item e definição", () => {
    const idx = indexFieldValues([
      { itemId: "i1", fieldDefinitionId: "d1", value: "x" },
      { itemId: "i1", fieldDefinitionId: "d2", value: 2 },
    ]);
    assert.equal(idx.get("i1")?.get("d2"), 2);
  });
});
