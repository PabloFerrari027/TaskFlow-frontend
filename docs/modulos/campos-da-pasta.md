# Módulo campos da pasta (frontend)

Estado atual. Contrato do backend: `API.md`, seção 10 "Custom Fields" e "Pasta sem um papel"; conceito em `docs/concepts/field-roles.md` do backend. Decisões: [ADR 0008](../adr/0008-lista-unica-de-campos-pelo-papel.md) e [ADR 0009](../adr/0009-campo-so-do-item.md) (backend: ADR 0026).

## O que o usuário vê

Cada pasta tem uma **lista única de campos**, na ordem e com o nome que a pasta definir. Os campos nativos do item (status/etapa, prioridade, responsável, prazo, início, marco, estimativa, pontos) e os campos personalizados comuns aparecem juntos. Cada campo nativo tem um **papel** (`FieldRole`); o campo comum não tem papel. Duração (`DURATION`) é um **tipo** de campo comum, não um papel.

- **Configurar campos** (`custom-fields-list.tsx`, na aba **Campos** da pasta): lista única (sem descrição nem dica por campo), setas para reordenar (`PUT /folders/:id/custom-fields/order`), Renomear (`PATCH /custom-fields/:id/details`), Editar opções (comuns de seleção e PRIORITY; em PRIORITY não se adiciona nem remove, e toda opção precisa de nome), **Deixar só em um item** (só campos comuns; abaixo) e **Tirar da pasta**.
- **Tirar/devolver:** tirar um campo com papel mostra antes os dependentes (visões salvas, gráficos, recorrências, automações e formulários) e exige confirmação; o campo vai para a seção "Campos tirados da pasta" (arquivados, sem `itemId`) com o botão Devolver. Campos com papel exigem os dependentes carregados, então o botão fica desabilitado sem conexão.
- **Detalhe do item** (`item-fields-list.tsx`): a mesma lista, no painel e na página, na ordem da pasta. Logo abaixo ficam, sem dobra, coluna, quem criou, dependências, aprovações e tempo. Enquanto as definições faltam ou falham, `folderFieldRows` devolve linhas de fallback (`ROLE_FALLBACK_LABELS`) para os campos nativos não sumirem.
- **Criação, cartão, tabela, filtros, subitens e cronograma** respeitam os papéis presentes (abaixo). Como a lista da pasta (cartão e Linhas) mostra esses campos: [itens-da-pasta](itens-da-pasta.md).

## Campo só do item

Campo com `itemId` preenchido vale só naquele item: nunca tem papel nem valor padrão, não aparece na aba Campos e não entra em item novo. Regras do backend na ADR 0026; decisões do front na [ADR 0009](../adr/0009-campo-so-do-item.md).

- **Na aba Campos** (`custom-fields-list.tsx`): só nome, tipo e opções de cada campo, sem descrição; o botão **+ Novo campo** fica abaixo de todos os campos, largo e tracejado (com a pasta vazia, continua no estado vazio).
- **No item** (`item-fields-list.tsx`): depois dos campos da pasta vêm os campos só do item (`itemFieldRows`: ativos, por posição, marcados com "Só deste item"). Quem pode editar itens da pasta (`canEditFolderItems`, papel diferente de `GUEST`) vê o botão de destaque **+ Campo neste item**, largo e tracejado logo abaixo dos campos (`add-item-field-dialog.tsx`, que reusa `CustomFieldFormDialog`, sem valor padrão) e o menu do campo (`item-only-field-menu.tsx`): renomear e tirar (só confirmação, sem dependentes). Lista em `GET /items/:id/custom-fields`, criação em `POST /items/:id/custom-fields`.
- **Levar para a pasta** (`promote-field-dialog.tsx`, menu do campo só do item, só para quem gerencia campos da pasta): `POST /custom-fields/:id/promote`. O campo vai para o fim da lista da pasta; os outros itens ficam com ele vazio, e quem tinha campo só do item de mesmo nome e tipo tem o valor fundido. 409 `CUSTOM_FIELD_PROMOTION_CONFLICT` (mesmo nome, outro tipo) mostra a lista por tipo ("Número — 2 itens") e pede "Levar mesmo assim" (`confirm: true`); 409 `CUSTOM_FIELD_NAME_TAKEN` pede renomear antes.
- **Deixar só em um item** (`restrict-field-dialog.tsx`, aba Campos, só campos comuns da pasta, para quem gerencia campos): busca o item pelo título com `useWorkspaceSearchQuery` (`types: ["ITEM"]`, `folderId`; resultados de subpastas são descartados) e chama `POST /custom-fields/:id/restrict` com `{ itemId }`. Os outros itens que já tinham valor ganham uma cópia só deles; o valor padrão é descartado. O sucesso cita o item e `copies` (`restrictedMessage`: "Campo deixado só em “X”. 3 itens ganharam uma cópia."; sem cópias, "Nenhum outro item tinha valor."). 409 `CUSTOM_FIELD_IN_USE` mostra no diálogo as visões salvas que usam o campo e as recorrências que o preenchem (`fieldInUse` lê `savedViews` e `recurrences` no nível de cima do corpo; `fieldInUseSentence` monta "Usado nas visões: A, B. Tire o filtro dessas visões antes. Usado nas recorrências: X."); visões pessoais de outras pessoas vêm sem nome e só são contadas. Os demais erros viram toast (`getErrorMessage`).
- **Mover item de pasta** leva os campos (feito no backend): campos só do item vão junto; valor de campo comum casa com campo de mesmo nome e tipo no destino ou vira campo só do item; papel que o destino não tem vira campo só do item; na volta, o campo só do item é fundido de novo no papel.
- Promover e restringir invalidam os campos da pasta e a raiz de itens.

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

`X-TaskFlow-Capabilities: field-roles` é enviado em `GET /folders/:id/custom-fields`, `GET /items/:id/custom-field-values` e nas chamadas de campo só do item (listar e criar no item, promover, restringir) (`FIELD_ROLES_HEADERS` em `custom-fields-service.ts`). Sem ele o backend devolve só os campos comuns, como antes. As demais chamadas não o enviam. As telas antigas que listam campos comuns usam `commonFields`/inline `role === null && itemId === null` (esta última mantém arquivados comuns).

## Offline

Arquivar um campo com papel exige confirmação do servidor (`{definitionId, confirm}`) e editar opções de PRIORITY rejeita offline: nenhum dos dois entra na fila. Renomear, reordenar e devolver pausam offline e rodam ao reconectar. Campos comuns seguem o comportamento anterior.

Arquivar/devolver invalida toda a raiz de itens (`queryKeys.items.root()`), para cards, detalhe, timeline, subitens e valores de campos refletirem a mudança.

## Valor no item (ficha)

`item-custom-field-value-input.tsx` edita o valor de cada campo no item aberto; a lógica pura fica em `lib/custom-field-input-value.ts` (com teste).

- **Data:** a API devolve DATE como ISO completo; `toInputText` corta para `yyyy-MM-dd`, o único formato que o `<input type="date">` aceita (antes o campo aparecia vazio).
- **Pessoas:** o rótulo vem de `personLabel`: "Você", o nome de `useAssignableMembers().names` ou, sem nome, o id abreviado.
- **Limpar:** esvaziar texto, número ou data envia `PATCH /items/:id/custom-field-values/:definitionId` com `{ "value": null }`. A resposta tem `id: null` quando não havia valor guardado (`ItemCustomFieldValue.id` é `string | null`). Se o PATCH falhar, o campo volta ao valor do servidor (`onSave(value, { onError })`), em vez de ficar vazio e dessincronizado.
- **Número inválido:** texto que o navegador não lê (ex.: "1e") chega ao `<input type="number">` como `""` com `validity.badInput`. `numberBlurAction` trata isso como "não salvar": nada é enviado (um `null` apagaria o número guardado) e o input volta ao valor do servidor.

- **Valor recusado:** `CUSTOM_FIELD_VALUE_INVALID` mostra "Valor inválido para este campo. Confira o tipo, o tamanho do texto (até 10.000 caracteres) e se o número é válido." (`lib/errors.ts`).

## Limitações conhecidas

- Visibilidade em cartão e tabela = papel presente; não há flag por campo nesta fase.
- Criar, promover e restringir campo só do item exigem conexão (REST direto; o sync não aceita `itemId`).
- O conflito de promoção não traz nomes de itens: a lista agrupa por tipo, com contagem.
- Para escolher o item em "Deixar só em um item" é preciso digitar ao menos 2 letras do título (busca do workspace).
- Restringir é recusado enquanto alguma visão salva usa o campo ou alguma recorrência da pasta o preenche; a pessoa precisa editar as visões e as recorrências antes (inclusive pedir a outra pessoa, no caso de visão pessoal dela).
- Os textos "Campo tirado da pasta." e "Campo devolvido à pasta." são redação do implementador; revisar com produto.
- O rótulo de STATUS fica "Status" em cabeçalho e filtro (fallback atual), não "Etapa".
- Sem verificação visual no navegador nas tasks desta fase.
