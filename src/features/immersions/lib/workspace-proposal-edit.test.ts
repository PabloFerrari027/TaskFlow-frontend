import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { ProposalDraft, WorkspaceProposal } from "@/types/immersion";
import {
  canRemoveWorkspaceFolder,
  removeWorkspaceFolder,
  renameWorkspaceFolder,
  updateWorkspaceFolderDraft,
} from "./workspace-proposal-edit.ts";

const draft = (n: string): ProposalDraft => ({ name: n, sections: [], statuses: [], customFields: [], items: [] }) as unknown as ProposalDraft;
const folder = (name: string) => ({
  key: name.toLowerCase(),
  name,
  purpose: "p",
  addressesPains: [],
  supportsGoals: [],
  draft: draft(name),
});
const prop = (...names: string[]): WorkspaceProposal => ({
  kind: "WORKSPACE",
  workspaceName: "Espaço",
  welcomeGuide: { title: "t", description: "d" },
  folders: names.map(folder),
});

describe("renameWorkspaceFolder", () => {
  it("renomeia com trim", () => {
    const r = renameWorkspaceFolder(prop("Vendas", "Estoque"), 1, "  Compras ");
    assert.equal(r.folders[1].name, "Compras");
    assert.equal(r.folders[0].name, "Vendas");
  });
  it("nome igual a outra pasta (case-insensitive) não muda", () => {
    const p = prop("Vendas", "Estoque");
    assert.equal(renameWorkspaceFolder(p, 1, "vendas"), p);
  });
  it("nome vazio, longo ou índice inválido não muda", () => {
    const p = prop("Vendas");
    assert.equal(renameWorkspaceFolder(p, 0, "   "), p);
    assert.equal(renameWorkspaceFolder(p, 0, "x".repeat(101)), p);
    assert.equal(renameWorkspaceFolder(p, 5, "ok"), p);
  });
  it("mudar a caixa do próprio nome é permitido", () => {
    const r = renameWorkspaceFolder(prop("Vendas"), 0, "VENDAS");
    assert.equal(r.folders[0].name, "VENDAS");
  });
});

describe("removeWorkspaceFolder", () => {
  it("não remove a única pasta", () => {
    const p = prop("A");
    assert.equal(canRemoveWorkspaceFolder(p, 0), false);
    assert.equal(removeWorkspaceFolder(p, 0), p);
  });
  it("remove a 2ª de 3 mantendo a ordem", () => {
    const p = prop("A", "B", "C");
    assert.equal(canRemoveWorkspaceFolder(p, 1), true);
    assert.deepEqual(removeWorkspaceFolder(p, 1).folders.map((f) => f.name), ["A", "C"]);
  });
  it("índice inválido", () => {
    const p = prop("A", "B");
    assert.equal(canRemoveWorkspaceFolder(p, 9), false);
    assert.equal(removeWorkspaceFolder(p, 9), p);
  });
});

describe("updateWorkspaceFolderDraft", () => {
  it("troca só o draft daquela pasta", () => {
    const p = prop("A", "B");
    const d = draft("novo");
    const r = updateWorkspaceFolderDraft(p, 1, d);
    assert.equal(r.folders[1].draft, d);
    assert.equal(r.folders[0], p.folders[0]);
  });
  it("índice inválido", () => {
    const p = prop("A");
    assert.equal(updateWorkspaceFolderDraft(p, 3, draft("x")), p);
  });
});
