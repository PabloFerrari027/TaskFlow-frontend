import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  CURRENT_WORKSPACE_STORAGE_KEY,
  rememberCurrentWorkspaceId,
} from "./current-workspace-storage.ts";

describe("rememberCurrentWorkspaceId", () => {
  it("grava o id na chave do espaço ativo", () => {
    const saved: Record<string, string> = {};
    rememberCurrentWorkspaceId("ws-1", { setItem: (k, v) => void (saved[k] = v) });
    assert.deepEqual(saved, { [CURRENT_WORKSPACE_STORAGE_KEY]: "ws-1" });
  });
  it("ignora id vazio e storage que falha", () => {
    rememberCurrentWorkspaceId("", {
      setItem: () => assert.fail("não deveria gravar"),
    });
    rememberCurrentWorkspaceId("ws-1", {
      setItem: () => {
        throw new Error("cheio");
      },
    });
  });
});
