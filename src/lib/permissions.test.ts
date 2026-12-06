import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { canEditFolderItems } from "./permissions.ts";

describe("canEditFolderItems", () => {
  it("o papel no espaço vale primeiro: só GUEST não edita", () => {
    assert.equal(canEditFolderItems("OWNER", undefined), true);
    assert.equal(canEditFolderItems("MEMBER", "GUEST"), true);
    assert.equal(canEditFolderItems("GUEST", "MEMBER"), false);
  });

  it("sem papel no espaço, vale o papel na pasta", () => {
    assert.equal(canEditFolderItems(undefined, "GUEST"), false);
    assert.equal(canEditFolderItems(null, "MEMBER"), true);
  });

  it("sem nenhum papel conhecido, não esconde (o servidor decide)", () => {
    assert.equal(canEditFolderItems(undefined, undefined), true);
  });
});
