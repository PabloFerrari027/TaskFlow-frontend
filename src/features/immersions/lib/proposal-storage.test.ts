import assert from "node:assert/strict";
import { test } from "node:test";

import type { ImmersionProposal } from "@/types/immersion";

import { proposalStorageKey, readStoredProposal } from "./proposal-storage.ts";

const folder: ImmersionProposal = {
  kind: "FOLDER",
  name: "Pasta",
  purpose: "x",
  addressesPains: [0],
  supportsGoals: [],
  draft: { guide: null, sections: [], customFields: [], statuses: [], items: [] },
};

test("chave por imersão e versão", () => {
  assert.equal(proposalStorageKey("abc", 2), "immersion:abc:v2");
});

test("JSON inválido ou nulo devolve null", () => {
  assert.equal(readStoredProposal("{lixo", "FOLDER"), null);
  assert.equal(readStoredProposal(null, "FOLDER"), null);
  assert.equal(readStoredProposal("42", "FOLDER"), null);
});

test("proposta de outro tipo devolve null", () => {
  const ws = { kind: "WORKSPACE", workspaceName: "W", welcomeGuide: { title: "t", description: "d" }, folders: [] };
  assert.equal(readStoredProposal(JSON.stringify(ws), "FOLDER"), null);
  assert.equal(readStoredProposal(JSON.stringify(folder), "WORKSPACE"), null);
});

test("proposta sem draft ou sem folders devolve null", () => {
  assert.equal(readStoredProposal(JSON.stringify({ kind: "FOLDER", name: "x" }), "FOLDER"), null);
  assert.equal(readStoredProposal(JSON.stringify({ kind: "WORKSPACE" }), "WORKSPACE"), null);
});

test("proposta válida volta igual", () => {
  assert.deepEqual(readStoredProposal(JSON.stringify(folder), "FOLDER"), folder);
});
