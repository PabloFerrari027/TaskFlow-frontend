import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { workspaceNameSchema } from "./schemas.ts";

describe("workspaceNameSchema", () => {
  it("aceita 100 e recusa 101 caracteres", () => {
    assert.equal(workspaceNameSchema.safeParse({ name: "a".repeat(100) }).success, true);
    assert.equal(workspaceNameSchema.safeParse({ name: "a".repeat(101) }).success, false);
  });
});
