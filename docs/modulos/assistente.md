# Módulo assistente — ações (tools) no frontend

Estado atual. Contrato do backend: `API.md`, seção 16 ("Tools disponíveis"); catálogos das tools no
backend em `src/modules/actions/application/catalogs/`. Decisão do backend sobre as tools de campos,
automações e páginas: ADR 0023 do backend.

## O que o usuário vê

O assistente lê dados e **propõe** escritas. Cada escrita chega como uma ação pendente e aparece num
cartão de confirmação (`components/pending-action-card.tsx`) com a descrição em português escrita pelo
backend (`humanDescription`) **e** os parâmetros (`PendingActionDetails`). Ações `critical` (apagar espaço,
arquivar pasta, arquivar campo, apagar automação, apagar página, encerrar sessão...) abrem o
`ReauthDialog` e pedem a senha (ou Google, quando configurado). Depois de confirmada, a ação aparece com
um "✅ <rótulo>" na mensagem e no resumo da sessão.

## Regra de segurança

O cartão mostra sempre `humanDescription` **e todos** os `params`. É a mitigação de prompt injection que o
`API.md` deixa a cargo do front: os params podem ficar mais legíveis, nunca escondidos.

O backend só atende o assistente de quem é membro do espaço ou convidado de alguma pasta dele; para os demais responde `FORBIDDEN_ASSISTANT_WORKSPACE`, que o front mostra como "Você não tem acesso ao assistente deste espaço. Peça para ser adicionado como membro ou convidado de uma pasta." (`lib/errors.ts`).

## Rótulos (`lib/tool-labels.ts`)

`TOOL_PAST_LABEL` dá o rótulo leigo no passado de cada tool ("Pasta arquivada", "Campo criado",
"Automação apagada", "Página criada", "Gráfico adicionado"...). Leituras também têm rótulo, porque
aparecem como executadas ("Campos consultados", "Automações consultadas", "Páginas consultadas").
Sem entrada, aparece "Ação concluída". `toggle_automation_rule` usa "Automação ligada ou desligada"
porque o rótulo é estático. Teste: `lib/tool-labels.test.ts`.

Enquanto uma leitura roda, `READ_TOOL_LABEL` (`components/assistant-message.tsx`) mostra o texto de
"rodando"; as escritas mostram "Preparando a ação para você confirmar...".

## Tela atualizada depois de confirmar (`hooks/use-assistant.ts`)

`applyConfirmedActionEffects` tem um `case` explícito por tool de escrita (nunca "invalida tudo"). O
`result` tem o formato da resposta REST do use case equivalente. Como alguns resultados não trazem o id do
pai, o cartão envia os `params` da ação junto da confirmação (`useConfirmPendingActionMutation`).

| Tools | O que atualiza |
|---|---|
| `create_custom_field`, `update_custom_field_details` | campos da pasta (`folderId` dos params) |
| `update_custom_field_options`, `archive_custom_field` | campos da pasta e os itens (valores exibidos) |
| `set_item_custom_field_value` | valores de campos e detalhe do item (`itemId`), cartões das seções |
| `create/update/toggle/delete_automation_rule` | lista de automações do espaço |
| `create_dashboard_page` | lista de páginas do espaço |
| `update_dashboard_page`, `delete_dashboard_page` | lista de páginas e o detalhe da página (removido no delete) |
| `add_chart`, `update_chart`, `delete_chart` | detalhe da página (`pageId`) |

Tools que rodam sem confirmação (catálogo de guardar/achar) chegam em `executedActions` e passam pelo
mesmo `applyConfirmedActionEffects`.

## Params legíveis (`lib/describe-params.ts`)

`FIELD_LABEL` traduz o nome de cada param (inclusive `fieldId`, `pageId`, `chartId`, `ruleId`, `charts`,
`chartType`, `trigger`, `action`, `options`, `value`, `enabled`); tipos de campo e de gráfico têm mapa de
rótulo. Ids sem nome no cache aparecem abreviados — a descrição do backend já traz o nome. O `diff` das
tools de edição usa o mesmo formatador ("de → para").

## Manter em dia

Tool nova no backend: rodar `node .claude/skills/taskflow-web-assistant/scripts/check-assistant-tools.mjs
--backend <caminho>` (lista tools sem rótulo e sem `case`) e seguir a skill `taskflow-web-assistant`.
Ainda sem rótulo ou `case` próprio: `add_subitems`, `add_comment`, `change_items_status`, `delete_item`,
`restore_item`, `decide_approval`, `create_folder_from_template` e `apply_workspace_blueprint`.
