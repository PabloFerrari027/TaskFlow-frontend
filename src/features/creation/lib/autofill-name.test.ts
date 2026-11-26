import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { shouldAutofillName } from "./autofill-name.ts";

describe("shouldAutofillName", () => {
  it("fills an empty name", () => {
    assert.equal(shouldAutofillName("", null), true);
    assert.equal(shouldAutofillName("   ", "Marketing"), true);
  });

  it("replaces the name filled from the previous template", () => {
    // Pick A, "Trocar modelo", pick B: the name follows B.
    assert.equal(shouldAutofillName("Marketing", "Marketing"), true);
    assert.equal(shouldAutofillName("  Marketing ", "Marketing"), true);
  });

  it("keeps a name the user typed", () => {
    assert.equal(shouldAutofillName("Meu espaço", null), false);
    assert.equal(shouldAutofillName("Marketing 2026", "Marketing"), false);
  });
});
