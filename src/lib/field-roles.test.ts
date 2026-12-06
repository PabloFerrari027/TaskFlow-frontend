import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  activeFolderFields,
  commonFields,
  fieldInUse,
  restrictedMessage,
  fieldInUseSentence,
  folderFieldRows,
  hasRole,
  ITEM_PRIORITY_LABEL,
  itemFieldRows,
  priorityLabel,
  priorityOptions,
  promotionConflicts,
  reorderIds,
  roleField,
  sortFields,
  roleLabel,
  withoutAbsentRoleFilters,
} from "./field-roles.ts";
import type { CustomFieldDefinition, FieldRole } from "../types/custom-field.ts";

let seq = 0;
function def(partial: Partial<CustomFieldDefinition> = {}): CustomFieldDefinition {
  seq += 1;
  return {
    id: `d${seq}`,
    folderId: "f1",
    name: `Campo ${seq}`,
    type: "TEXT",
    options: null,
    archived: false,
    version: 1,
    role: null,
    position: seq,
    itemId: null,
    optionKeys: null,
    ...partial,
  };
}

const ROLES: FieldRole[] = [
  "STATUS",
  "DUE_DATE",
  "START_DATE",
  "ASSIGNEE",
  "PARTICIPANTS",
  "PRIORITY",
  "MILESTONE",
  "ESTIMATE",
  "STORY_POINTS",
];

function withRoles(): CustomFieldDefinition[] {
  return ROLES.map((role, i) => def({ id: `r-${role}`, role, position: i }));
}

describe("sortFields", () => {
  it("ordena por position", () => {
    const p2 = def({ id: "p2", position: 2 });
    const p0 = def({ id: "p0", position: 0 });
    const p1 = def({ id: "p1", position: 1 });
    assert.deepEqual(sortFields([p2, p0, p1]).map((d) => d.id), ["p0", "p1", "p2"]);
  });

  it("empate mantém a ordem recebida", () => {
    const a = def({ id: "a", position: 1 });
    const b = def({ id: "b", position: 1 });
    assert.deepEqual(sortFields([b, a]).map((d) => d.id), ["b", "a"]);
  });
});

describe("hasRole / roleField", () => {
  it("sem definição, o papel está presente", () => {
    assert.equal(hasRole([], "PRIORITY"), true);
  });

  it("papel arquivado está ausente", () => {
    assert.equal(hasRole([def({ role: "PRIORITY", archived: true })], "PRIORITY"), false);
  });

  it("papel ativo está presente", () => {
    const active = def({ role: "PRIORITY" });
    assert.equal(hasRole([active], "PRIORITY"), true);
    assert.equal(roleField([active], "PRIORITY"), active);
    assert.equal(roleField([def({ role: "PRIORITY", archived: true })], "PRIORITY"), undefined);
  });
});

describe("commonFields / activeFolderFields", () => {
  it("definição sem as chaves role/itemId conta como campo comum", () => {
    const legacy = { ...def({ id: "L1" }) } as Partial<CustomFieldDefinition>;
    delete legacy.role;
    delete legacy.itemId;
    assert.deepEqual(commonFields([legacy as CustomFieldDefinition]).map((d) => d.id), ["L1"]);
  });

  it("commonFields devolve só os comuns ativos da pasta", () => {
    const defs = [
      ...withRoles(),
      def({ id: "c1", position: 9 }),
      def({ id: "c2", position: 10 }),
      def({ id: "item", position: 11, itemId: "i1" }),
      def({ id: "arq", position: 12, archived: true }),
    ];
    assert.deepEqual(commonFields(defs).map((d) => d.id), ["c1", "c2"]);
  });

  it("activeFolderFields devolve papéis e comuns em ordem de position", () => {
    const defs = [...withRoles(), def({ id: "c1", position: 9 }), def({ id: "c2", position: 10 })].reverse();
    const result = activeFolderFields(defs);
    assert.equal(result.length, 11);
    assert.deepEqual(result.map((d) => d.position), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });
});

describe("priorityOptions / priorityLabel", () => {
  const priority = def({
    role: "PRIORITY",
    type: "SINGLE_SELECT",
    options: ["Baixa", "Média", "Importante", "Urgente"],
    optionKeys: { Baixa: "LOW", Média: "MEDIUM", Importante: "HIGH", Urgente: "URGENT" },
  });

  it("usa os rótulos e a ordem da definição", () => {
    const options = priorityOptions(priority);
    assert.deepEqual(options.map((o) => o.label), ["Baixa", "Média", "Importante", "Urgente"]);
    assert.ok(options.some((o) => o.key === "HIGH" && o.label === "Importante"));
    assert.equal(priorityLabel(priority, "HIGH"), "Importante");
  });

  it("sem definição cai nos rótulos padrão", () => {
    assert.deepEqual(
      priorityOptions(undefined).map((o) => o.label),
      Object.values(ITEM_PRIORITY_LABEL)
    );
    assert.equal(priorityLabel(undefined, "HIGH"), ITEM_PRIORITY_LABEL.HIGH);
  });
});

describe("reorderIds", () => {
  const a = def({ id: "a", position: 0 });
  const b = def({ id: "b", position: 1, archived: true });
  const c = def({ id: "c", position: 2 });

  it("move um passo ignorando arquivados", () => {
    assert.deepEqual(reorderIds([a, b, c], "c", "up"), ["c", "a"]);
    assert.deepEqual(reorderIds([a, b, c], "a", "down"), ["c", "a"]);
  });

  it("nos extremos devolve a ordem inalterada", () => {
    assert.deepEqual(reorderIds([a, b, c], "a", "up"), ["a", "c"]);
    assert.deepEqual(reorderIds([a, b, c], "c", "down"), ["a", "c"]);
  });
});

describe("folderFieldRows", () => {
  const FALLBACK = [
    "Etapa",
    "Prazo",
    "Responsável",
    "Prioridade",
    "Quem acompanha",
    "Começa em",
    "Marco",
    "Tempo estimado",
    "Pontos de esforço",
  ];

  it("sem definições: nove linhas padrão na ordem padrão", () => {
    const rows = folderFieldRows([]);
    assert.deepEqual(rows.map((r) => r.label), FALLBACK);
    assert.ok(rows.every((r) => r.definition === undefined && r.role !== null));
  });

  it("nove papéis ativos e dois comuns: onze linhas na ordem da pasta", () => {
    const defs = [
      def({ name: "Texto B", position: 50 }),
      ...ROLES.map((role, i) => def({ role, name: `R-${role}`, position: i + 1 })),
      def({ name: "Texto A", position: 20 }),
    ];
    const rows = folderFieldRows(defs);
    assert.equal(rows.length, 11);
    assert.deepEqual(
      rows.map((r) => r.definition?.position),
      [...rows.map((r) => r.definition?.position)].sort((a, b) => (a ?? 0) - (b ?? 0))
    );
    assert.ok(rows.every((r) => r.definition));
    assert.equal(rows[rows.length - 1].label, "Texto B");
  });

  it("PRIORITY arquivado e demais sem definição: oito padrão, sem PRIORITY", () => {
    const rows = folderFieldRows([def({ role: "PRIORITY", archived: true })]);
    assert.equal(rows.length, 8);
    assert.ok(rows.every((r) => r.role !== "PRIORITY"));
  });
});

describe("withoutAbsentRoleFilters", () => {
  const empty = { statuses: [], priorities: [], assignees: [], due: "any", dueFrom: "", dueTo: "" };
  const active = {
    ...empty,
    statuses: ["DONE"],
    priorities: ["HIGH"],
    assignees: ["u1"],
    due: "today",
    dueFrom: "2026-01-01",
    dueTo: "2026-02-01",
    search: "x",
  };

  it("papel ausente zera só o filtro dele e não muta a entrada", () => {
    const out = withoutAbsentRoleFilters(active, (r) => r !== "PRIORITY", empty);
    assert.deepEqual(out.priorities, []);
    assert.deepEqual(out.statuses, ["DONE"]);
    assert.equal(out.search, "x");
    assert.deepEqual(active.priorities, ["HIGH"]);
  });

  it("DUE_DATE ausente zera prazo e intervalo", () => {
    const out = withoutAbsentRoleFilters(active, (r) => r !== "DUE_DATE", empty);
    assert.equal(out.due, "any");
    assert.equal(out.dueFrom, "");
    assert.equal(out.dueTo, "");
  });

  it("todos presentes: nada muda", () => {
    assert.deepEqual(withoutAbsentRoleFilters(active, () => true, empty), active);
  });
});

describe("roleLabel", () => {
  it("usa o nome da definição ou o rótulo padrão", () => {
    assert.equal(roleLabel(def({ role: "DUE_DATE", name: "Entrega" }), "DUE_DATE"), "Entrega");
    assert.equal(roleLabel(undefined, "DUE_DATE"), "Prazo");
  });
});

// Formato real do back (DomainExceptionFilter): os detalhes vêm no nível de
// cima do corpo, ao lado de `code` — `{ statusCode, code, message, ...details }`.
function apiError(code: string, details: unknown, status = 409) {
  const extra = typeof details === "object" && details !== null ? details : {};
  return {
    isAxiosError: true,
    response: { status, data: { statusCode: status, code, message: "x", ...extra } },
  };
}

function nestedApiError(code: string, details: unknown, status = 409) {
  return { isAxiosError: true, response: { status, data: { code, message: "x", details } } };
}

describe("promotionConflicts", () => {
  it("lê os conflitos do 409 CUSTOM_FIELD_PROMOTION_CONFLICT", () => {
    const conflicts = [{ definitionId: "d1", itemId: "i1", type: "NUMBER" }];
    assert.deepEqual(
      promotionConflicts(apiError("CUSTOM_FIELD_PROMOTION_CONFLICT", { conflicts })),
      conflicts
    );
  });

  it("outro erro, outro código ou corpo malformado: null", () => {
    assert.equal(promotionConflicts(new Error("x")), null);
    assert.equal(promotionConflicts(apiError("CUSTOM_FIELD_NAME_TAKEN", { definitionId: "d" })), null);
    assert.equal(promotionConflicts(apiError("CUSTOM_FIELD_PROMOTION_CONFLICT", { conflicts: "x" })), null);
    assert.equal(promotionConflicts(apiError("CUSTOM_FIELD_PROMOTION_CONFLICT", undefined)), null);
    assert.equal(promotionConflicts(null), null);
  });

  it("também aceita os detalhes aninhados em `details`", () => {
    const conflicts = [{ definitionId: "d1", itemId: "i1", type: "NUMBER" }];
    assert.deepEqual(
      promotionConflicts(nestedApiError("CUSTOM_FIELD_PROMOTION_CONFLICT", { conflicts })),
      conflicts
    );
  });
});

describe("fieldInUse", () => {
  const savedViews = [
    { id: "v1", name: "Minha", restricted: false },
    { id: "v2", name: null, restricted: true },
  ];
  const recurrences = [{ id: "r1", title: "Relatório semanal" }];

  it("lê visões e recorrências do 409 CUSTOM_FIELD_IN_USE (nome da visão pode ser null)", () => {
    assert.deepEqual(fieldInUse(apiError("CUSTOM_FIELD_IN_USE", { savedViews, recurrences })), {
      savedViews,
      recurrences,
    });
    assert.deepEqual(fieldInUse(nestedApiError("CUSTOM_FIELD_IN_USE", { savedViews, recurrences })), {
      savedViews,
      recurrences,
    });
  });

  it("back sem `recurrences` (versão anterior): lista vazia", () => {
    assert.deepEqual(fieldInUse(apiError("CUSTOM_FIELD_IN_USE", { savedViews })), {
      savedViews,
      recurrences: [],
    });
  });

  it("outro erro ou corpo malformado: null", () => {
    assert.equal(fieldInUse(new Error("x")), null);
    assert.equal(fieldInUse(apiError("CUSTOM_FIELD_PROMOTION_CONFLICT", { conflicts: [] })), null);
    assert.equal(fieldInUse(apiError("CUSTOM_FIELD_IN_USE", { savedViews: [{ id: 1 }] })), null);
    assert.equal(
      fieldInUse(apiError("CUSTOM_FIELD_IN_USE", { savedViews, recurrences: [{ id: "r1" }] })),
      null
    );
  });
});

describe("fieldInUseSentence", () => {
  const view = (name: string | null) => ({ id: name ?? "x", name, restricted: name === null });
  const views = (...list: ReturnType<typeof view>[]) => ({ savedViews: list, recurrences: [] });

  it("lista os nomes das visões", () => {
    assert.equal(
      fieldInUseSentence(views(view("A"), view("B"))),
      "Usado nas visões: A, B. Tire o filtro dessas visões antes."
    );
  });

  it("visão pessoal de outra pessoa entra sem nome, contada", () => {
    assert.equal(
      fieldInUseSentence(views(view("A"), view(null))),
      "Usado nas visões: A, uma visão pessoal de outra pessoa. Tire o filtro dessas visões antes."
    );
    assert.equal(
      fieldInUseSentence(views(view(null), view("A"), view(null))),
      "Usado nas visões: A, 2 visões pessoais de outras pessoas. Tire o filtro dessas visões antes."
    );
  });

  it("restrita conta como de outra pessoa mesmo com nome", () => {
    assert.equal(
      fieldInUseSentence({ savedViews: [{ name: "Oculta", restricted: true }], recurrences: [] }),
      "Usado nas visões: uma visão pessoal de outra pessoa. Tire o filtro dessas visões antes."
    );
  });

  it("recorrências entram depois das visões", () => {
    assert.equal(
      fieldInUseSentence({
        savedViews: [view("A")],
        recurrences: [{ title: "Relatório" }, { title: "Backup" }],
      }),
      "Usado nas visões: A. Tire o filtro dessas visões antes. Usado nas recorrências: Relatório, Backup."
    );
  });

  it("só recorrências", () => {
    assert.equal(
      fieldInUseSentence({ savedViews: [], recurrences: [{ title: "Relatório" }] }),
      "Usado nas recorrências: Relatório."
    );
  });
});

describe("itemFieldRows", () => {
  it("campos da pasta primeiro; depois os só do item, ativos e por posição, marcados", () => {
    const folder = [def({ name: "Cliente", position: 1 })];
    const own = [
      def({ name: "B", itemId: "i1", position: 5 }),
      def({ name: "Velho", itemId: "i1", position: 1, archived: true }),
      def({ name: "A", itemId: "i1", position: 2 }),
    ];
    const rows = itemFieldRows(folder, own);
    const labels = rows.map((r) => r.label);
    assert.equal(labels[0], "Cliente");
    assert.deepEqual(labels.slice(-2), ["A", "B"]);
    assert.ok(!labels.includes("Velho"));
    assert.ok(rows.slice(0, -2).every((r) => !r.itemOnly));
    assert.ok(rows.slice(-2).every((r) => r.itemOnly === true && r.role === null));
  });

  it("ignora na lista própria um campo que já é da pasta", () => {
    const shared = def({ name: "Cliente" });
    const rows = itemFieldRows([shared], [shared]);
    assert.equal(rows.filter((r) => r.key === shared.id).length, 1);
  });
});

describe("restrictedMessage", () => {
  it("sem cópias: diz que nenhum outro item tinha valor", () => {
    assert.equal(
      restrictedMessage("Casa", 0),
      "Campo deixado só em “Casa”. Nenhum outro item tinha valor."
    );
  });

  it("com cópias: singular e plural", () => {
    assert.equal(restrictedMessage("Casa", 1), "Campo deixado só em “Casa”. 1 item ganhou uma cópia.");
    assert.equal(restrictedMessage("Casa", 3), "Campo deixado só em “Casa”. 3 itens ganharam uma cópia.");
  });
});
