# Módulo campos da pasta (frontend)

Estado atual. Contrato do backend: `API.md`, seção 10 "Custom Fields" e "Pasta sem um papel"; conceito em `docs/concepts/field-roles.md` do backend. Decisões: [ADR 0008](../adr/0008-lista-unica-de-campos-pelo-papel.md).

## O que o usuário vê

Cada pasta tem uma **lista única de campos**, na ordem e com o nome que a pasta definir. Os campos nativos do item (status/etapa, prioridade, responsável, prazo, início, marco, estimativa, pontos) e os campos personalizados comuns aparecem juntos. Cada campo nativo tem um **papel** (`FieldRole`); o campo comum não tem papel. Duração (`DURATION`) é um **tipo** de campo comum, não um papel.

- **Configurar campos** (`custom-fields-list.tsx`, na aba **Campos** da pasta): lista única com dica por papel (`ROLE_HINT`), setas para reordenar (`PUT /folders/:id/custom-fields/order`), Renomear (`PATCH /custom-fields/:id/details`), Editar opções (comuns de seleção e PRIORITY; em PRIORITY não se adiciona nem remove, e toda opção precisa de nome) e **Tirar da pasta**.
- **Tirar/devolver:** tirar um campo com papel mostra antes os dependentes (visões salvas, gráficos, recorrências, automações e formulários) e exige confirmação; o campo vai para a seção "Campos tirados da pasta" (arquivados, sem `itemId`) com o botão Devolver. Campos com papel exigem os dependentes carregados, então o botão fica desabilitado sem conexão.
- **Detalhe do item** (`item-fields-list.tsx`): a mesma lista, no painel e na página, na ordem da pasta. "Mais detalhes" guarda só a estrutura (não campos). Enquanto as definições faltam ou falham, `folderFieldRows` devolve linhas de fallback (`ROLE_FALLBACK_LABELS`) para os campos nativos não sumirem.
- **Criação, cartão, tabela, filtros, subitens e cronograma** respeitam os papéis presentes (abaixo).

## Papel presente e ausente

- Papel **ausente** = existe uma definição com o papel e `archived: true`. Papel **sem definição** = **presente** (carregamento, erro ou pasta ainda não migrada).
- `hasRole(defs, role)` e `roleField(defs, role)` (`src/lib/field-roles.ts`) são a fonte da verdade; os componentes chamam o hook de campos uma vez por coluna/lista (TanStack deduplica).
- Papel ausente **não aparece e nunca é enviado**:
  - `item-form-dialog`: prazo, prioridade e responsável somem e não vão no corpo (spread condicional, sem chaves `null`/`undefined`); no edit, desvincular responsável só com ASSIGNEE presente; o toggle "Mais campos" (coluna e responsável) vira "Coluna" sem ASSIGNEE.
  - `recurring-item-dialog` e `intake-form-dialog`: responsável, prioridade e prazo (e os destinos de prioridade/prazo das perguntas) só aparecem e são enviados com o papel presente, com o nome e as opções da pasta.
  - `item-card-item`: omite marco, prioridade, início, prazo, estimativa, responsável e seletor de etapa conforme o papel.
  - `item-table`: colunas condicionais, cabeçalhos pelo nome da definição, `colSpan` dinâmico.
  - Subitens: avatar e seletor de etapa só com ASSIGNEE/STATUS presentes.
  - Cronograma: só lê; ignora início/prazo/marco ausentes; sem START_DATE e DUE_DATE mostra estado vazio explicativo.
  - Tempo do item: só recebe a estimativa se ESTIMATE presente.
- Nomes e opções vêm da definição (`roleLabel`, `priorityLabel`, `priorityOptions`); sem definição, valem os rótulos padrão. `ITEM_PRIORITY_LABEL` mora em `lib/field-roles.ts` (reexportado por `status-badge`).

## Filtros e visões salvas

- Os filtros são client-side. `useItemFilters(folderId)` devolve os **filtros efetivos** (memoizados), sem os critérios de papéis ausentes (`withoutAbsentRoleFilters`, puro e testado); o estado guardado e as visões já salvas não são alterados.
- `item-filters-bar` esconde Status, Prioridade, Responsável, Prazo e "Prazo entre" ausentes e usa nomes/opções da definição.
- **Salvar/atualizar uma visão grava só os filtros efetivos**: o backend responderia 422 a critério de papel ausente. Custo: o critério não volta sozinho se o papel for devolvido.

## Cabeçalho de capacidade

`X-TaskFlow-Capabilities: field-roles` é enviado **somente** em `GET /folders/:id/custom-fields` e `GET /items/:id/custom-field-values` (`FIELD_ROLES_HEADERS` em `custom-fields-service.ts`). Sem ele o backend devolve só os campos comuns, como antes. As demais chamadas não o enviam. As telas antigas que listam campos comuns usam `commonFields`/inline `role === null && itemId === null` (esta última mantém arquivados comuns).

## Offline

Arquivar um campo com papel exige confirmação do servidor (`{definitionId, confirm}`) e editar opções de PRIORITY rejeita offline: nenhum dos dois entra na fila. Renomear, reordenar e devolver pausam offline e rodam ao reconectar. Campos comuns seguem o comportamento anterior.

Arquivar/devolver invalida toda a raiz de itens (`queryKeys.items.root()`), para cards, detalhe, timeline, subitens e valores de campos refletirem a mudança.

## Limitações conhecidas

- Visibilidade em cartão e tabela = papel presente; não há flag por campo nesta fase.
- Campos de item (`itemId` preenchido) são ignorados nesta fase.
- Textos de dica por papel (`ROLE_HINT`) e "Campo tirado da pasta." e "Campo devolvido à pasta." são redação do implementador; revisar com produto.
- O rótulo de STATUS fica "Status" em cabeçalho e filtro (fallback atual), não "Etapa".
- Sem verificação visual no navegador nas tasks desta fase.
