# Campos da pasta — fase 3 (front: lista única de campos) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** O item mostra uma lista só de campos, na ordem e com os nomes da pasta, e a pasta configura os
seus campos (renomear, reordenar, tirar com aviso de dependentes, devolver) — usando a API das fases 1 e 2.

**Architecture:** O front passa a pedir os campos com o cabeçalho `X-TaskFlow-Capabilities: field-roles`
e recebe, numa só lista, os campos comuns e os de papel (`role`). Uma biblioteca pura
(`src/lib/field-roles.ts`, testada com `node --test`) decide ordem, papéis presentes e rótulos; os
componentes só a consomem. Os atributos do item (`priority`, `dueDate`…) continuam sendo lidos e escritos
pelo `Item` como hoje; o que muda é **se** e **com que nome** cada um aparece.

**Tech Stack:** Next.js 16 (ver `AGENTS.md`: ler `node_modules/next/dist/docs/` antes de mexer em rota),
React 19, TanStack Query 5, axios, shadcn/radix, testes `node --test` (`npm run test:unit`, só `.ts` puro).

**Spec:** `TaskFlow-backend/docs/superpowers/specs/2026-12-05-campos-da-pasta-design.md` (seções 4, 8, 9 e
"Fases" item 3). Contrato HTTP: `TaskFlow-backend/API.md` seção 10 e "Pasta sem um papel"
(`/Users/clickativomacpro/Developer/taskflow/TaskFlow-backend/API.md`).

## Global Constraints

- Nada que existe hoje pode parar de funcionar; pasta existente não perde campo nem valor. Mudança visual
  aceita: todos os campos abertos numa lista só, sem "Mais detalhes" para campos.
- "Mais detalhes" fica só para estrutura: coluna, dependências, aprovações, tempo, criado por.
- Todo campo é personalizado: o item não tem rótulo fixo "Prazo"/"Prioridade"; usa `definition.name`.
- Papel ausente na pasta ⇔ definição do papel com `archived: true`. Definição não encontrada (dados ainda
  carregando ou pasta sem definição) ⇒ tratar como **presente** (comportamento de hoje).
- Pasta sem o papel: o atributo não aparece em detalhe, criação, cartão, tabela nem filtro, e o front nunca
  envia esse atributo (o back responde `422 FIELD_ROLE_NOT_IN_FOLDER`).
- Cabeçalho: `X-TaskFlow-Capabilities: field-roles` em `GET /folders/:folderId/custom-fields` e
  `GET /items/:itemId/custom-field-values`.
- Rotas novas (OWNER/ADMIN): `PATCH /custom-fields/:id/details` com `{ name }`; `PUT
  /folders/:folderId/custom-fields/order` com `{ definitionIds }` (lista completa dos ativos não-de-item);
  `GET /custom-fields/:id/dependents`; `PATCH /custom-fields/:id/archive` com `{ confirm: true }`;
  `PATCH /custom-fields/:id/unarchive`.
- Erros: `409 FIELD_ROLE_REMOVAL_UNCONFIRMED` (com `details.dependents`), `409 CUSTOM_FIELD_ROLE_MANAGED`,
  `400 CUSTOM_FIELD_ORDER_MISMATCH`, `422 FIELD_ROLE_NOT_IN_FOLDER`.
- Opções da prioridade: rótulo vem de `definition.options` e a chave de `definition.optionKeys`
  (`{ "Baixa": "LOW", "Média": "MEDIUM", "Alta": "HIGH", "Urgente": "URGENT" }` por padrão, renomeáveis).
- Campos de item (`itemId != null`) são da fase 4: ignorar em toda tela desta fase.
- Textos de interface em português do Brasil, no tom das telas vizinhas. Comentários de código em
  português no estilo do arquivo.
- Commits Conventional em português, pequenos e atômicos, com
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. Pasta antiga sem nenhum papel removido: o detalhe mostra os mesmos 9 campos de papel + extras, com os
   mesmos valores e edições de hoje (só a disposição muda) — teste puro em `field-roles.test.ts`
   (`folderFieldRows` com 9 papéis ativos + 2 comuns devolve 11 linhas na ordem de `position`).
2. Campos ainda carregando ou erro na listagem: o item não pode sumir de campos nem esconder prioridade —
   `hasRole([], 'PRIORITY') === true` (Task 1).
3. Prioridade renomeada ("Alta" → "Importante"): cartão, tabela, filtro e seletor mostram "Importante" e
   continuam enviando `HIGH` — teste de `priorityLabel`/`priorityOptions` (Task 1).
4. Reordenar com campo arquivado na pasta: a ordem enviada contém só os ativos não-de-item, senão o back
   responde 400 — teste de `reorderIds` (Task 1).
5. Editor de valores extras (tela atual) não pode duplicar os campos de papel agora que a listagem os
   devolve — teste de `commonFields` (Task 1) e uso dele em todo consumidor antigo (Task 1, Step 6).

---

### Task 1: Base — tipos, serviço com cabeçalho, regras puras e hooks

**Files:**
- Create: `src/lib/field-roles.ts`, `src/lib/field-roles.test.ts`
- Modify: `src/types/custom-field.ts`, `src/features/custom-fields/api/custom-fields-service.ts`,
  `src/features/custom-fields/hooks/use-custom-fields.ts`,
  `src/features/custom-fields/components/item-custom-field-values-editor.tsx`,
  `src/features/custom-fields/components/custom-fields-list.tsx` (só o filtro `commonFields`)

**Interfaces:**
- Produces (`src/types/custom-field.ts`):
  - `type FieldRole = "STATUS" | "DUE_DATE" | "START_DATE" | "ASSIGNEE" | "PARTICIPANTS" | "PRIORITY" | "MILESTONE" | "ESTIMATE" | "STORY_POINTS"`
  - `CustomFieldType` ganha `"STATUS" | "DURATION"`.
  - `CustomFieldDefinition` ganha `role: FieldRole | null`, `position: number`, `itemId: string | null`,
    `optionKeys: Record<string, string> | null`, `description?: string | null`.
  - `interface FieldDependents { automations: { id: string; name: string; enabled: boolean; willPause: boolean }[]; savedViews: { id: string; name: string | null; scope: string; restricted?: boolean }[]; recurrences: { id: string; title?: string | null }[]; intakeForms: { id: string; name: string }[]; charts: { id: string; name: string | null; pageId: string; pageName: string | null; restricted?: boolean }[] }`
    (confirmar nomes exatos em `TaskFlow-backend/src/modules/custom-fields/application/dtos` — `FieldDependentsDto`; seguir o back se divergir).
- Produces (`src/lib/field-roles.ts`, funções puras):
  - `sortFields(defs: CustomFieldDefinition[]): CustomFieldDefinition[]` — por `position`, empate mantém a ordem recebida.
  - `folderFields(defs): CustomFieldDefinition[]` — `itemId === null`, ordenado.
  - `activeFolderFields(defs)` — `folderFields` sem `archived`.
  - `commonFields(defs)` — ativos com `role === null && itemId === null`, ordenados (o que as telas antigas mostravam).
  - `hasRole(defs, role): boolean` — `false` só se existir definição do papel com `archived: true` e nenhuma ativa.
  - `roleField(defs, role): CustomFieldDefinition | undefined` — a ativa.
  - `priorityOptions(def?: CustomFieldDefinition): { key: ItemPriority; label: string }[]` — da definição (ordem de `options`, chave de `optionKeys`); sem definição, `ITEM_PRIORITY_LABEL` de hoje.
  - `priorityLabel(def: CustomFieldDefinition | undefined, key: ItemPriority): string`.
  - `reorderIds(defs, movedId: string, direction: "up" | "down"): string[]` — ids de `activeFolderFields` após mover um passo; nos extremos devolve a ordem inalterada.
- Produces (serviço): `rename(definitionId, name)`, `reorder(folderId, definitionIds)`,
  `dependents(definitionId): Promise<FieldDependents>`, `archive(definitionId, opts?: { confirm?: boolean })`,
  `unarchive(definitionId)`; `listByFolder`/`listItemValues` enviam o cabeçalho.
- Produces (hooks): `useFolderFieldRoles(folderId): { fields: CustomFieldDefinition[]; isLoading: boolean; hasRole(role): boolean; roleField(role): CustomFieldDefinition | undefined }`
  (sobre `useCustomFieldsQuery`); `useRenameCustomFieldMutation(folderId)`, `useReorderCustomFieldsMutation(folderId)`,
  `useFieldDependentsQuery(definitionId, enabled)`, `useArchiveCustomFieldMutation(folderId)` (aceita `{ definitionId, confirm }`),
  `useUnarchiveCustomFieldMutation(folderId)`. Toda mutação invalida `queryKeys.customFields.all(folderId)` e, para
  archive/unarchive, também as listas de itens da pasta (o back mascara atributos).

- [ ] **Step 1: Write the failing tests** em `src/lib/field-roles.test.ts` (estilo de `src/lib/stripe-url.test.ts`), com uma fábrica `def(partial)`:
  - `sortFields` ordena por `position` (`[p2, p0, p1]` → `[p0, p1, p2]`).
  - `hasRole([], "PRIORITY") === true`; com PRIORITY `archived: true` → `false`; com PRIORITY ativa → `true`.
  - `commonFields` com 9 papéis + 2 comuns + 1 de item + 1 comum arquivado devolve só os 2 comuns ativos.
  - `activeFolderFields` com 9 papéis + 2 comuns devolve 11 em ordem de `position`.
  - `priorityOptions(def com options ["Baixa","Média","Importante","Urgente"] e optionKeys {"Importante":"HIGH",…})` contém `{ key: "HIGH", label: "Importante" }`; `priorityLabel(def, "HIGH") === "Importante"`; `priorityOptions(undefined)` = rótulos de `ITEM_PRIORITY_LABEL`.
  - `reorderIds([a(p0), b(p1, archived), c(p2)], "c", "up")` → `["c", "a"]`; mover o primeiro para cima → inalterado.
- [ ] **Step 2: Run** `npm run test:unit` — Expected: FAIL (módulo não existe).
- [ ] **Step 3: Implement** tipos, `src/lib/field-roles.ts` (importa `ITEM_PRIORITY_LABEL` só se não criar dependência de React; senão duplicar a tabela de rótulos padrão em `field-roles.ts` e fazer `status-badge.tsx` reutilizá-la), serviço com o cabeçalho via `headers` da chamada, hooks.
- [ ] **Step 4: Run** `npm run test:unit` — Expected: PASS.
- [ ] **Step 5: Mantenha as telas antigas iguais:** `item-custom-field-values-editor.tsx` e `custom-fields-list.tsx` passam a usar `commonFields(...)` onde hoje filtram/consomem a lista, para não mostrar os campos de papel duplicados nem os de item.
- [ ] **Step 6: Run** `npx tsc --noEmit` e `npm run lint` — Expected: sem erros novos.
- [ ] **Step 7: Commit** — `feat(campos): base de campos com papel no front` (regras + tipos + serviço) e `fix(campos): telas antigas mostram só campos comuns` (Step 5), separados.

### Task 2: Configuração dos campos da pasta

**Files:**
- Modify: `src/features/custom-fields/components/custom-fields-list.tsx`
- Create: `src/features/custom-fields/components/remove-field-dialog.tsx`, `src/features/custom-fields/components/rename-field-dialog.tsx` (ou edição inline, no padrão de `edit-options-dialog.tsx`)
- Modify (se preciso, rótulo da aba/página): `src/app/(dashboard)/folders/[folderId]/(folder)/custom-fields/page.tsx`

**Interfaces:**
- Consumes: Task 1 (`activeFolderFields`, `folderFields`, `reorderIds`, hooks de rename/reorder/dependents/archive/unarchive).
- Produces: `<CustomFieldsList folderId canManage />` mostrando **todos** os campos da pasta.

Comportamento:
- Lista única de `activeFolderFields`, na ordem da pasta; cada linha mostra nome, tipo legível (STATUS →
  "Etapa (fluxo)", DURATION → "Duração", demais como hoje) e, para campo de papel, uma dica discreta do que ele
  alimenta (ex.: DUE_DATE "usado em avisos de prazo, agenda e calendário") — sem rótulo "padrão"/"extra".
- `canManage`: botões subir/descer (usa `reorderIds` → `PUT order`), Renomear (todos), Editar opções (comuns
  SELECT como hoje; PRIORITY renomeia rótulos por posição, mesmo tamanho), Tirar da pasta.
- Tirar da pasta: abre `remove-field-dialog` que carrega `GET dependents` e lista automações (com "será pausada"
  quando `willPause`), visões salvas, recorrências, formulários e gráficos; entradas `restricted` aparecem como
  "Uma visão/gráfico que você não vê". Texto: os valores ficam guardados e voltam se o campo for devolvido. Botão
  "Tirar campo" → `archive { confirm: true }`. Sem dependentes: o diálogo mostra só o aviso dos valores.
- Seção "Campos tirados da pasta" (só `archived`, `itemId === null`) com "Devolver" → `unarchive`; avisar que
  automações pausadas e filtros limpos não voltam sozinhos.
- Sem `canManage`: só leitura (lista e tipos).
- Erros da API viram `toast.error(getErrorMessage(error))` como no resto da feature.

- [ ] **Step 1:** Implementar a lista e as ações acima.
- [ ] **Step 2: Run** `npx tsc --noEmit`, `npm run lint`, `npm run test:unit` — Expected: sem erros novos.
- [ ] **Step 3: Commit** em passos: `feat(campos): pasta lista todos os seus campos e reordena`, `feat(campos): renomear campo da pasta`, `feat(campos): tirar campo com aviso de dependentes e devolver`.

### Task 3: Detalhe do item — lista única de campos

**Files:**
- Create: `src/features/items/components/item-fields-list.tsx`
- Modify: `src/features/items/components/item-detail-view.tsx`, `src/features/items/components/item-planning-fields.tsx` (separar em editores por campo: `ItemStartDateField`, `ItemMilestoneField`, `ItemEstimateField`, `ItemStoryPointsField`), `src/features/items/components/item-priority-select.tsx` (rótulos via `priorityOptions(roleField("PRIORITY"))`), `src/features/items/components/participants-section.tsx` (aceitar ser usado como editor de linha, sem título próprio, se necessário)

**Interfaces:**
- Consumes: Task 1 (`useFolderFieldRoles`, `activeFolderFields`), editores existentes
  (`ItemStatusSelect`, `ItemDueDateInput`, `ItemAssigneesField`, `ItemPrioritySelect`, `ParticipantsSection`,
  `ItemCustomFieldValueInput`).
- Produces: `<ItemFieldsList folderId item />`.

Comportamento:
- Uma `PropertyRow` por campo de `activeFolderFields` (exclui `itemId != null`), na ordem da pasta, rótulo
  `definition.name`. Editor por papel: STATUS → `ItemStatusSelect`; DUE_DATE → `ItemDueDateInput`; ASSIGNEE →
  `ItemAssigneesField`; PRIORITY → `ItemPrioritySelect`; PARTICIPANTS → participantes; START_DATE →
  `ItemStartDateField` (mantém `max` = prazo **só se** DUE_DATE presente); MILESTONE → `ItemMilestoneField`;
  ESTIMATE → `ItemEstimateField`; STORY_POINTS → `ItemStoryPointsField`; campo comum → `ItemCustomFieldValueInput`
  com o valor de `GET /items/:id/custom-field-values` (mesma lógica de `item-custom-field-values-editor.tsx`,
  reaproveitar o hook dele).
- Enquanto os campos carregam: skeleton na área de campos (não mostrar lista vazia).
- `item-detail-view.tsx`: troca as 4 linhas fixas + "Campos extras" + participantes + início/marco + estimativa por
  `<ItemFieldsList>`; `FoldedSection` "Mais detalhes" fica com Coluna, dependências, aprovações, tempo e criado por
  (hint: "Coluna, dependências, aprovações, tempo e quem criou"). `ItemTimeSection` recebe `estimateMinutes` só se
  ESTIMATE presente (senão `null`).
- Manter os atributos `data-tour="item-fields"` no contêiner da lista.

- [ ] **Step 1:** Implementar `ItemFieldsList` e os editores separados (sem mudar a lógica de gravação de cada um).
- [ ] **Step 2:** Ligar no `item-detail-view.tsx`.
- [ ] **Step 3: Run** `npx tsc --noEmit`, `npm run lint`, `npm run test:unit` — Expected: sem erros novos.
- [ ] **Step 4: Commit** — `refactor(items): editores de planejamento separados por campo` e `feat(items): detalhe do item mostra os campos da pasta numa lista só`.

### Task 4: Criação, cartão, tabela e filtros respeitam os campos da pasta

**Files:**
- Modify: `src/features/items/components/item-form-dialog.tsx`, `item-card-item.tsx`, `item-table.tsx`,
  `item-filters-bar.tsx`, `src/components/shared/status-badge.tsx` (`ItemPriorityBadge` aceita `label?: string`),
  e quem monta esses componentes se precisar passar `folderId`.

**Interfaces:**
- Consumes: Task 1 (`useFolderFieldRoles`, `priorityOptions`, `priorityLabel`, `roleField`).

Comportamento (para cada papel, quando `hasRole` é `false`):
- Criação/edição (`item-form-dialog`): esconde o campo e **não envia** o atributo (nem `null`). Rótulos dos
  campos vêm de `roleField(role)?.name` (fallback: rótulo de hoje). Prioridade com `priorityOptions`.
- Cartão: não mostra badge/valor do papel ausente (prioridade, prazo, início, marco, estimativa, responsável).
  Seletor de etapa no cartão some se STATUS ausente. Prioridade presente usa `priorityLabel`.
- Tabela: coluna do papel ausente some; cabeçalho usa `roleField(role)?.name`; seletor de prioridade com `priorityOptions`.
- Filtros: filtro do papel ausente some (Status/Etapa, Prioridade, Responsável, Prazo, "Prazo entre"); se um filtro
  ativo for de papel ausente, ele é ignorado ao montar a consulta (não manda o parâmetro). Rótulos via nome da definição.

- [ ] **Step 1:** Implementar nos quatro componentes.
- [ ] **Step 2: Run** `npx tsc --noEmit`, `npm run lint`, `npm run test:unit` — Expected: sem erros novos.
- [ ] **Step 3: Commit** um por superfície: `feat(items): criação respeita os campos da pasta`, `feat(items): cartão e tabela respeitam os campos da pasta`, `feat(items): filtros respeitam os campos da pasta`.

### Task 5: Documentação e verificação

**Files:**
- Create: `docs/modulos/campos-da-pasta.md` (estado atual: lista única, configuração da pasta, regras de
  papel ausente no front, cabeçalho de capacidade), `docs/adr/0008-lista-unica-de-campos-pelo-papel.md`
  (decisões: cabeçalho só nas duas listagens; papel sem definição = presente; visibilidade em cartão/tabela =
  papel presente, sem flag por campo nesta fase; campos de item ficam para a fase 4).
- Modify: `README.md`/`ARCHITECTURE.md` só se listarem módulos/telas afetados.

- [ ] **Step 1:** Escrever os docs.
- [ ] **Step 2: Run** `npm run test:unit`, `npx tsc --noEmit`, `npm run lint`, `npm run build` — Expected: tudo verde (build sem erro).
- [ ] **Step 3: Commit** — `docs(campos): lista única de campos e configuração da pasta`.
