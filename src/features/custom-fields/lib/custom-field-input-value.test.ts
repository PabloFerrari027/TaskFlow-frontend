import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { personLabel, toInputText } from "./custom-field-input-value.ts";

describe("toInputText", () => {
  it("DATE ISO devolve só yyyy-MM-dd", () => {
    assert.equal(toInputText("DATE", "2026-12-25T00:00:00.000Z"), "2026-12-25");
  });

  it("DATE já em yyyy-MM-dd continua igual", () => {
    assert.equal(toInputText("DATE", "2026-12-25"), "2026-12-25");
  });

  it("NUMBER e TEXT viram string", () => {
    assert.equal(toInputText("NUMBER", 42), "42");
    assert.equal(toInputText("NUMBER", 0), "0");
    assert.equal(toInputText("TEXT", "olá"), "olá");
  });

  it("null e undefined viram vazio", () => {
    assert.equal(toInputText("DATE", null), "");
    assert.equal(toInputText("TEXT", null), "");
    assert.equal(toInputText("NUMBER", undefined), "");
  });
});

describe("personLabel", () => {
  const names = new Map([["u-2", "Maria Silva"]]);

  it("usuário atual é Você", () => {
    assert.equal(personLabel("u-1", "u-1", names), "Você");
  });

  it("usa o nome quando conhecido", () => {
    assert.equal(personLabel("u-2", "u-1", names), "Maria Silva");
  });

  it("cai no id abreviado quando não há nome", () => {
    assert.equal(personLabel("abcdef12-0000-0000-0000-000000000000", "u-1", names), "abcdef12");
  });
});
