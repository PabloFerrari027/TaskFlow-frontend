import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { invitationRoleLabel, WORKSPACE_ROLE_LABEL } from "./role-labels.ts";

describe("invitationRoleLabel", () => {
  it("traduz os papéis conhecidos", () => {
    assert.equal(invitationRoleLabel("OWNER"), WORKSPACE_ROLE_LABEL.OWNER);
    assert.equal(invitationRoleLabel("ADMIN"), "Administrador");
    assert.equal(invitationRoleLabel("MEMBER"), "Membro");
    assert.equal(invitationRoleLabel("GUEST"), "Convidado");
  });
  it("papel desconhecido volta como veio", () => {
    assert.equal(invitationRoleLabel("OUTRO"), "OUTRO");
  });
});
