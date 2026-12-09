import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { itemFormSchema } from "./schemas.ts";
import { workspaceNameSchema } from "../workspaces/schemas.ts";

const base = { sectionId: "s1", mentionedUserIds: [] as string[] };

describe("itemFormSchema", () => {
  it("recusa título só com espaços", () => {
    assert.equal(itemFormSchema.safeParse({ ...base, title: "   " }).success, false);
  });
  it("aceita título de 500 e recusa 501 caracteres", () => {
    assert.equal(itemFormSchema.safeParse({ ...base, title: "a".repeat(500) }).success, true);
    assert.equal(itemFormSchema.safeParse({ ...base, title: "a".repeat(501) }).success, false);
  });
  it("aceita descrição de 50.000 e recusa 50.001 caracteres", () => {
    const ok = { ...base, title: "x", description: "a".repeat(50_000) };
    assert.equal(itemFormSchema.safeParse(ok).success, true);
    assert.equal(itemFormSchema.safeParse({ ...ok, description: "a".repeat(50_001) }).success, false);
  });
});

describe("workspaceNameSchema", () => {
  it("aceita 100 e recusa 101 caracteres", () => {
    assert.equal(workspaceNameSchema.safeParse({ name: "a".repeat(100) }).success, true);
    assert.equal(workspaceNameSchema.safeParse({ name: "a".repeat(101) }).success, false);
  });
});
