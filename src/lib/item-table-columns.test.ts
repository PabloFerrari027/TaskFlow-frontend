import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  columnWidth,
  emptyColumnKeys,
  isNumericColumn,
  tableColumns,
  tableMinWidth,
} from "./item-table-columns.ts";
import type { FieldRow } from "./field-roles.ts";
import type { CustomFieldDefinition, CustomFieldType } from "../types/custom-field.ts";
import type { Item } from "../types/item.ts";

const def = (type: CustomFieldType) => ({ type }) as CustomFieldDefinition;

const row = (
  key: string,
  role: FieldRow["role"] = null,
  type: CustomFieldType = "TEXT"
): FieldRow => ({ key, label: key, role, definition: def(type) });

function item(id: string, partial: Partial<Item> = {}): Item {
  return {
    id,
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

describe("tableColumns", () => {
  it("põe os campos comuns logo depois do título e os papéis depois, cada grupo na ordem da pasta", () => {
    const rows = [
      row("etapa", "STATUS", "STATUS"),
      row("valor", null, "NUMBER"),
      row("prazo", "DUE_DATE", "DATE"),
      row("obs"),
    ];
    assert.deepEqual(
      tableColumns(rows).map((r) => r.key),
      ["valor", "obs", "etapa", "prazo"]
    );
  });
});

describe("isNumericColumn", () => {
  it("números, estimativa e pontos alinham à direita", () => {
    assert.equal(isNumericColumn(row("v", null, "NUMBER")), true);
    assert.equal(isNumericColumn(row("e", "ESTIMATE", "DURATION")), true);
    assert.equal(isNumericColumn(row("p", "STORY_POINTS", "NUMBER")), true);
    assert.equal(isNumericColumn(row("t")), false);
    assert.equal(isNumericColumn(row("d", "DUE_DATE", "DATE")), false);
  });
});

describe("columnWidth / tableMinWidth", () => {
  it("dá largura pelo tipo do campo", () => {
    assert.ok(columnWidth(row("c", null, "CHECKBOX")) < columnWidth(row("t")));
    assert.ok(columnWidth(row("n", null, "NUMBER")) < columnWidth(row("t")));
  });
  it("a largura mínima da tabela soma seleção, título, campos e abrir", () => {
    const rows = [row("a"), row("b", null, "NUMBER")];
    const fixed = tableMinWidth([]);
    assert.equal(tableMinWidth(rows), fixed + columnWidth(rows[0]) + columnWidth(rows[1]));
  });
});

describe("emptyColumnKeys", () => {
  it("marca as colunas vazias em todos os itens; papéis vêm do item e comuns dos valores", () => {
    const rows = [row("valor", null, "NUMBER"), row("obs"), row("prazo", "DUE_DATE", "DATE"), row("resp", "ASSIGNEE", "PEOPLE")];
    const items = [item("1", { dueDate: "2026-01-01" }), item("2")];
    const values = new Map([["2", new Map<string, unknown>([["valor", 0]])]]);
    assert.deepEqual([...emptyColumnKeys(rows, items, values)].sort(), ["obs", "resp"]);
  });
  it("sem os valores (carregando ou falhou) não marca as colunas comuns, só os papéis", () => {
    const rows = [row("valor", null, "NUMBER"), row("resp", "ASSIGNEE", "PEOPLE")];
    assert.deepEqual([...emptyColumnKeys(rows, [item("1")], undefined)], ["resp"]);
  });
  it("sem itens nenhuma coluna é marcada", () => {
    assert.equal(emptyColumnKeys([row("a")], [], undefined).size, 0);
  });
});
