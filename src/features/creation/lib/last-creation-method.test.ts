import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { lastCreationMethodKey, parseStoredCreationMethod } from "./last-creation-method.ts";

describe("parseStoredCreationMethod", () => {
  it("aceita os métodos válidos", () => {
    assert.equal(parseStoredCreationMethod("template"), "template");
    assert.equal(parseStoredCreationMethod("immersion"), "immersion");
    assert.equal(parseStoredCreationMethod("scratch"), "scratch");
  });

  it("rejeita ausente, vazio, caixa errada e lixo", () => {
    for (const raw of [null, "", "TEMPLATE", "{}"]) {
      assert.equal(parseStoredCreationMethod(raw), null);
    }
  });
});

describe("lastCreationMethodKey", () => {
  it("separa a chave por alvo", () => {
    assert.equal(lastCreationMethodKey("folder"), "taskflow:creation-method:folder");
    assert.equal(lastCreationMethodKey("workspace"), "taskflow:creation-method:workspace");
  });
});
