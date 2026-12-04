import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { toolLabel } from "./tool-labels.ts";

const EXPECTED: Record<string, string> = {
  create_custom_field: "Campo criado",
  update_custom_field_details: "Campo atualizado",
  update_custom_field_options: "Opções do campo atualizadas",
  archive_custom_field: "Campo arquivado",
  set_item_custom_field_value: "Campo preenchido",
  list_custom_fields: "Campos consultados",
  get_item_custom_field_values: "Valores de campos consultados",
  create_automation_rule: "Automação criada",
  update_automation_rule: "Automação atualizada",
  toggle_automation_rule: "Automação ligada ou desligada",
  delete_automation_rule: "Automação apagada",
  list_automation_rules: "Automações consultadas",
  create_dashboard_page: "Página criada",
  update_dashboard_page: "Página renomeada",
  delete_dashboard_page: "Página apagada",
  add_chart: "Gráfico adicionado",
  update_chart: "Gráfico atualizado",
  delete_chart: "Gráfico removido",
  list_dashboard_pages: "Páginas consultadas",
  get_dashboard_page: "Página consultada",
};

describe("toolLabel", () => {
  for (const [tool, label] of Object.entries(EXPECTED)) {
    it(`rotula ${tool}`, () => assert.equal(toolLabel(tool), label));
  }

  it("cai num texto genérico, nunca no nome técnico", () => {
    assert.equal(toolLabel("ferramenta_desconhecida"), "Ação concluída");
  });
});
