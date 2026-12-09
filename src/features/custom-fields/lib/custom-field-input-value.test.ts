import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { numberBlurAction, personLabel, toInputText } from "./custom-field-input-value.ts";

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

describe("numberBlurAction", () => {
  it("entrada inválida do navegador (badInput) não salva: restaura o valor do servidor", () => {
    assert.deepEqual(numberBlurAction("", true, 42), { kind: "restore" });
  });

  it("campo esvaziado de verdade limpa (null)", () => {
    assert.deepEqual(numberBlurAction("", false, 42), { kind: "save", value: null });
  });

  it("número novo salva o número", () => {
    assert.deepEqual(numberBlurAction("7.5", false, 42), { kind: "save", value: 7.5 });
  });

  it("mesmo valor ou vazio sobre vazio não faz nada", () => {
    assert.deepEqual(numberBlurAction("42", false, 42), { kind: "none" });
    assert.deepEqual(numberBlurAction("", false, null), { kind: "none" });
    assert.deepEqual(numberBlurAction("", false, undefined), { kind: "none" });
  });
});
