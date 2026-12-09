import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { clearPendingLoginEmail, readPendingLoginEmail, savePendingLoginEmail } from "./pending-login.ts";

function fakeStore() {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  };
}

describe("pending login e-mail", () => {
  it("lê o que foi guardado", () => {
    const store = fakeStore();
    savePendingLoginEmail("a@b.co", store);
    assert.equal(readPendingLoginEmail(store), "a@b.co");
  });
  it("sem e-mail guardado devolve null", () => {
    assert.equal(readPendingLoginEmail(fakeStore()), null);
  });
  it("storage que falha devolve null", () => {
    const broken = {
      getItem: () => {
        throw new Error("x");
      },
      setItem: () => {
        throw new Error("x");
      },
      removeItem: () => {
        throw new Error("x");
      },
    };
    savePendingLoginEmail("a@b.co", broken);
    assert.equal(readPendingLoginEmail(broken), null);
    clearPendingLoginEmail(broken);
  });
  it("clear apaga o e-mail guardado", () => {
    const store = fakeStore();
    savePendingLoginEmail("a@b.co", store);
    clearPendingLoginEmail(store);
    assert.equal(readPendingLoginEmail(store), null);
  });
});
