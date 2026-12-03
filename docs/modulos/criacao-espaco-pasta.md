# Módulo criação de espaço e de pasta (frontend)

Estado atual das fases F1 (a **etapa 0**), F4a (a **imersão com IA para pasta**) e F4b (a **imersão com IA para espaço**), abaixo. A F1 cobre a **etapa 0** ("Como você quer começar?") dos diálogos de novo espaço e de nova pasta. Spec: `criacao-workspace-pasta-opcoes.md` §4–5 (decisões D19 e D20), na spec do workspace de orquestração (fora deste repo). Não há endpoint novo além de **ler** `GET /features/me`: "do zero" e "modelo" fazem as mesmas chamadas de antes.

## O que o usuário vê

Os diálogos "Novo espaço" e "Nova pasta" (e "Nova subpasta em “{pai}”") abrem numa etapa 0 com cartões de escolha (`radiogroup`: setas mudam a seleção, "Continuar" avança, "Cancelar" fecha). O diálogo é um só: trocar de passo troca o corpo, não a rota.

| Cartão | Título | Texto |
|---|---|---|
| 1 | Começar do zero | Espaço: "Um espaço vazio para montar do seu jeito." Pasta e subpasta: "Uma pasta em branco com uma coluna. Você adiciona o resto." |
| 2 | Usar um modelo | "Escolha entre {N} modelos prontos, …" (N vem da API; com N = 1, "1 modelo pronto"; sem N, "os modelos prontos"). Complemento: espaço "com as pastas já organizadas."; pasta "com colunas e itens já organizados." |
| 3 | Montar com a IA (selo "Novo") | "Conte em uma conversa rápida (3 a 5 min) o que você quer resolver. A IA propõe a estrutura e você revisa antes de criar." |

- Título da etapa 0: `Novo espaço`, `Nova pasta` ou `Nova subpasta em “{pai}”`. Descrição: `Como você quer começar?`.
- Cota de IA esgotada: o cartão 3 fica visível e desabilitado, com o motivo "Seu limite de IA deste período acabou". Só se `quota.topUp.purchasable`, aparece o link "Comprar créditos" (`/settings/billing#recarga`), que fecha o diálogo ao navegar.
- A última escolha fica em `localStorage` e só **pré-seleciona** o cartão (se ainda estiver habilitado; senão, "Começar do zero").
- Passo da IA: é a imersão completa, tanto para **pasta** (seção "Imersão com IA para pasta (F4a)") quanto para **espaço** (seção "Imersão com IA para espaço (F4b)").
- Passo "Usar um modelo": se o catálogo falha, aparece o `ErrorState` ("Não foi possível carregar os modelos", com "Tentar novamente", que refaz só a consulta que falhou); se vem vazio, aparece o `EmptyState` "Nenhum modelo disponível agora." com "Voltar" (quando o passo veio da etapa 0; sempre há "Cancelar"). Os passos leem o estado das mesmas consultas da galeria (mesma `queryKey`), sem request extra.
- Busca de modelo da pasta ("Buscar modelo"): uma busca concluída sem resultado mostra "Nenhum modelo encontrado para “{termo}”." acima da lista padrão.
- Nome preenchido pelo modelo: escolher um modelo preenche o nome se ele está vazio ou ainda é o último nome preenchido automaticamente (`shouldAutofillName`). Escolher A, "Trocar modelo" e escolher B deixa o nome de B; um nome editado pelo usuário é mantido.
- Home sem espaço: ao lado de "Criar espaço" há o botão "Montar com a IA", que abre o diálogo direto no passo da IA.

## Arquivos

| Arquivo | Papel |
|---|---|
| `features/creation/lib/creation-methods.ts` | Regras puras: `resolveCreationCards`, `resolveStartStep`, `pickDefaultMethod`, `isImmersionEnabled`, textos de título/descrição/cartão e largura do diálogo. Sem imports de runtime (testado com `node --test`) |
| `features/creation/lib/autofill-name.ts` | `shouldAutofillName`: decide se escolher um modelo pode sobrescrever o nome (testado com `node --test`) |
| `features/creation/lib/last-creation-method.ts` | Lê e grava a última escolha no `localStorage`, tudo em try/catch |
| `features/creation/hooks/use-creation-methods.ts` | Junta papel, flags e cota e devolve `{ cards, canBuyTopUp }` |
| `features/creation/hooks/use-template-count.ts` | N do cartão "modelo" (`null` enquanto carrega ou em erro); só monta na etapa 0 |
| `features/creation/components/creation-method-picker.tsx` | Etapa 0 (cartões, "Continuar", "Cancelar", "Comprar créditos") |
| `features/creation/components/creation-step-props.ts` | Contrato `CreationStepProps` dos passos |
| `features/immersions/components/immersion-step.tsx` | `ImmersionStepProps`; para pasta, orquestra as telas da imersão; para espaço, também; a revisão do espaço é `workspace-immersion-review.tsx` |
| `features/feature-flags/` | `featureFlagsService.getMine` e `useMyFeaturesQuery` (`GET /features/me`), `src/types/feature-flag.ts` |
| `lib/permissions.ts` | `canStartFolderImmersion` (= `canInstantiateFolderTemplate`) |
| `features/plans/lib/ai-quota.ts` | `isAiQuotaExhausted` (janela limitante em 100% e sem recarga ativa; sem dados = não esgotada) |
| `features/workspaces/components/create-workspace-dialog.tsx` | Diálogo de espaço com `step` local; passos em `create-workspace/workspace-from-scratch-step.tsx` e `workspace-from-blueprint-step.tsx`; `use-finish-workspace-creation.ts` |
| `features/folders/components/create-folder-dialog.tsx` | Diálogo de pasta/subpasta; passos `FolderFromScratchStep` e `FolderFromTemplateStep` |

Os passos "do zero" e "modelo" foram **movidos** dos diálogos antigos: chamadas, payloads, toasts, rótulos e destino da navegação continuam idênticos. Mudou o comportamento em volta deles: o "do zero" da pasta agora trava o fechamento durante o POST (antes, fechar nesse meio-tempo perdia a navegação até a pasta criada e permitia criar outra), o passo de modelo ganhou os estados de erro e de vazio, e o nome automático passou a acompanhar a troca de modelo.

## Regras de exibição

| Regra | Efeito |
|---|---|
| Espaço | Os 3 caminhos para qualquer usuário autenticado (ele vira proprietário) |
| Pasta, "do zero" | OWNER, ADMIN e MEMBER |
| Pasta, "modelo" | `canInstantiateFolderTemplate` (OWNER/ADMIN) |
| Pasta, "IA" | `canStartFolderImmersion` (= `canInstantiateFolderTemplate`) |
| Sem permissão | O cartão **não aparece** (D19) |
| Flag | Cartão 3 de espaço: `immersions` e `immersions.workspace` ligadas; de pasta: `immersions` e `immersions.folder`. Chave ausente, consulta pendente ou com erro = desligada |
| Cota | `isAiQuotaExhausted` → cartão 3 visível e desabilitado. A cota só é consultada se a flag e a permissão permitem |
| Um só cartão habilitado | A etapa 0 é pulada e o diálogo abre no passo desse cartão (D19: MEMBER em pasta cai direto no "do zero") |
| `initialMethod` habilitado | Abre direto no passo, sem etapa 0 e sem "Voltar" |
| `initialMethod` indisponível | É ignorado (por exemplo `"immersion"` com a cota esgotada ou a flag desligada) |

Comportamentos de reconciliação:

- **O passo inicial é calculado uma vez, ao abrir** (`useState` com `resolveStartStep`). Cartões que chegam depois nunca pulam a etapa 0 no meio do uso. "Voltar" só existe quando o diálogo abriu na etapa 0.
- **O seletor deriva a seleção a cada render.** A escolha explícita vale enquanto o cartão estiver habilitado; senão vale a última escolha guardada, senão "Começar do zero". Quando flags e cota chegam de forma assíncrona e mudam os cartões, a seleção se reconcilia sozinha. "Continuar" nunca envia um método desabilitado (fica desabilitado se não há seleção válida).
- O diálogo só monta quando está aberto, então cada abertura recomeça do zero, e fechar desmonta o passo (o `onSuccess` de uma mutation em voo não roda mais). Por isso todo passo que faz uma chamada não idempotente reporta `onBusyChange(true)` enquanto ela roda, e o diálogo ignora o fechamento (Esc, clique fora, X) e os passos desabilitam "Cancelar" e "Voltar":
  - espaço, "do zero": do POST até a troca de espaço e a navegação;
  - espaço, "modelo": do POST do espaço até o fim da aplicação do modelo;
  - pasta, "do zero": durante o POST;
  - pasta, "modelo": durante a instanciação e a execução em fila, até a navegação.

## Pontos de entrada e `initialMethod`

| Onde | Diálogo | `initialMethod` |
|---|---|---|
| Home (sem espaço), "Criar espaço" | espaço | nenhum |
| Home (sem espaço), "Montar com a IA" | espaço | `"immersion"` (a home só consulta `GET /features/me` no estado sem espaço; o botão só aparece com a consulta em `success` e `isImmersionEnabled(features, "workspace")`, o mesmo critério do diálogo) |
| Home, "Nova pasta" | pasta | nenhum |
| `/workspaces`, botão de criar | espaço | nenhum |
| `/folders` (sem espaço), "Criar espaço" | espaço | nenhum |
| `/folders`, "Nova pasta" | pasta | nenhum |
| Seletor de espaço da topbar (`workspace-switcher.tsx`) | espaço | nenhum |
| Layout da pasta, "Nova subpasta" | pasta (`parent`) | nenhum |
| Árvore de pastas (`folder-tree.tsx`), subpasta | pasta (`parent`) | nenhum |
| Tabela de pastas (`folder-table.tsx`), subpasta | pasta (`parent`) | nenhum |
| Página de um modelo sem espaço (`template-primary-action.tsx`) | espaço | `"scratch"`: cria o espaço direto do zero, porque o modelo só pode ser usado dentro de um espaço |

Só a home ("Montar com a IA") e `template-primary-action` passam `initialMethod`.

## Imersão com IA para pasta (F4a)

Spec: `criacao-workspace-pasta-opcoes.md` §4.5 e §7.3. Esta seção descreve o alvo **pasta** (`target="folder"` com `workspaceId`); a conversa, a confirmação, os fallbacks e a faixa são compartilhados com o espaço (seção seguinte). Backend: `/immersions` (serviço em `features/immersions/api/immersions-service.ts`, chaves em `queryKeys.immersions`).

### Telas por status

`screenForSession` (`lib/immersion-flow.ts`, puro) escolhe a tela a partir do status da sessão:

| Status | Tela |
|---|---|
| (sem sessão) | Introdução (`immersion-intro`): explica a conversa e inicia (`POST`). `409 IMMERSION_ALREADY_ACTIVE` mostra "Continuar a anterior" / "Descartar a anterior e começar outra"; `TOKEN_QUOTA_EXCEEDED` e `AI_INSUFFICIENT_CREDITS` levam ao fallback (ver abaixo); outros erros aparecem na própria introdução |
| `INTERVIEWING` | Conversa (`immersion-chat`) com cobertura dos tópicos (`immersion-coverage`). Vai para a "Confirmação do entendimento" (`immersion-understanding`) quando `readyToPropose` ou por "Já contei o suficiente"; a confirmação tem "Editar resumo" (`PATCH /brief`), "Corrigir" (volta à conversa; no teto de respostas reabre com +2) e "Está certo, montar proposta" |
| `PROPOSING` | Progresso "Desenhando as etapas…" (`immersion-progress`), com polling |
| `PROPOSED` | Revisão (`immersion-review`): editor da estrutura, modelos parecidos (`similar-templates`), "Corrigir entendimento" (com confirmação) e "Criar pasta" ("Tentar criar de novo" após falha, com o alerta "Não foi possível criar a pasta. Nada foi criado.") |
| `APPLYING` | Progresso: "Preparando…" sem `instantiationId`, depois `InstantiationProgress` "Criando pasta…"; polling |
| `APPLIED` | Toast de sucesso, invalidação das pastas do espaço e `onFinished`, que fecha o diálogo e navega para `/folders/{id}/items` (uma vez por sessão) |
| `FAILED` | "Não consegui montar a proposta." com "Tentar de novo" (nova proposta; só se `proposalCount < maxProposals` e `errorCode` não for `AI_INSUFFICIENT_CREDITS`), "Ver modelos parecidos" (galeria de modelos) e "Começar do zero" |
| `EXPIRED` / `ABANDONED` | "Esta conversa expirou." com "Começar outra" (volta à introdução) e "Começar do zero" |

- **Override de tela:** "Já contei o suficiente" e "Corrigir" escolhem entre conversa e confirmação enquanto a sessão está em `INTERVIEWING`. A escolha vale só na rodada em que foi feita (`interviewRoundKey`: status + `proposalCount` + `maxUserTurns`); pedir proposta ou reabrir começa outra rodada, então uma escolha antiga não reaparece.
- **"Corrigir" na confirmação** (`correctionAction`): abaixo do teto de respostas só volta à conversa, sem chamada. Com o teto atingido (`userTurns >= maxUserTurns`) chama `POST /reopen` (o backend também reabre de `INTERVIEWING`) e concede +2 respostas; no sucesso cai na conversa, no erro mostra toast. "Editar resumo" continua disponível para corrigir o entendimento.
- **"Corrigir entendimento" na revisão** chama `POST /reopen` (+2 respostas). No sucesso, apaga as edições locais da proposta e leva à confirmação (spec §4.5 item 5); no erro, mostra toast e mantém as edições.
- **Polling de 1,5 s** (`useImmersionQuery`) só enquanto o status é `PROPOSING` ou `APPLYING`; nos demais, sem refetch automático.
- **SSE na conversa:** cada resposta é um `POST` respondido em Server-Sent Events, lido por `postEventStream` (`lib/api/event-stream.ts`, leitor genérico: `parseSseChunk`, `:ping` ignorado, timeout ocioso de 60 s, falhas HTTP reconstruídas como `AxiosError` para `getErrorCode`/`getErrorMessage` funcionarem). A fala da pessoa aparece na hora e a resposta em streaming; ao terminar (ou falhar), a sessão é invalidada e buscada de novo (`GET`), sem regravar nada localmente. A rodada local é limpa se o streaming é abortado. A lista de mensagens tem `aria-live="polite"` e `aria-busy` durante o streaming, para o leitor de tela anunciar só a mensagem completa.
- **Falhas da rodada** (`chatFailureAction`): erro de rede, `IMMERSION_REPLY_FAILED` e `INTERNAL_ERROR` mostram "Tive um problema para responder." + "Tentar de novo" (`messages/retry`); `IMMERSION_INVALID_STATE`/`IMMERSION_NOT_FOUND` recarregam a sessão; `TOKEN_QUOTA_EXCEEDED`/`AI_INSUFFICIENT_CREDITS` levam ao fallback; os demais códigos mostram a mensagem do erro.
- **Resposta pendente:** se a última fala gravada é da pessoa e não há rodada em andamento (`isAwaitingReply`: stream abortado, aba fechada, sessão retomada), a conversa mostra o mesmo "Tentar de novo" e bloqueia o campo, as respostas rápidas e "Pular esta pergunta" (enviar daria `409`). Depois de `IMMERSION_RETRY_LIMIT_REACHED` o envio volta a ser liberado, como no contrato.
- **Limites da conversa:** mensagem de até 2000 caracteres (contador a partir de 1800); `maxUserTurns` por sessão (`hasReachedTurnLimit`: ao chegar, o campo fica desabilitado com "Você chegou ao limite de respostas desta conversa."); `canFinishInterview` habilita "Já contei o suficiente" quando "Desafio" e "Objetivos" estão cobertos ou o limite foi atingido.
- **Sessão que mudou de etapa:** `409 IMMERSION_INVALID_STATE` ou `404 IMMERSION_NOT_FOUND` em apply, proposta, reopen ou resumo invalidam o detalhe da sessão (`useReloadOnStaleSession`); a tela segue o status real (o 409 do apply leva ao progresso, a uma revisão nova ou à sessão expirada; o 404 volta à introdução).
- **Edições da proposta no `sessionStorage`** (`lib/proposal-storage.ts`): chave `immersion:<id>:v<versão>`, por aba e por versão da proposta (edição salva para outra versão nunca é lida). Leitura valida o formato (`kind`, `draft`); tudo em try/catch. Nada do editor vai ao servidor até "Criar pasta", que manda a proposta inteira editada, `proposalVersion`, `folderName`, `includeExampleItems` e `timezone`.
- **Editor da estrutura** (`lib/skeleton-edit.ts`, puro; `editable-structure-preview.tsx`): renomear, mover e remover seções, status, campos e itens, só no cliente. Regras de remoção: ao remover uma **subseção**, os itens dela vão para a seção pai; ao remover uma **seção raiz**, vão para a primeira raiz restante (decisão registrada, divergência do §4.5.1 da spec). Não se remove a última seção raiz nem o último status de uma etapa (`canRemoveSection`, `canRemoveStatus`). Na renomeação, Enter grava e Esc cancela sem fechar o diálogo (o campo tem `data-inline-edit`, e o `onEscapeKeyDown` do diálogo de pasta ignora o Esc vindo dele).
- **Faixa "continuar a conversa"** (`resume-immersion-banner.tsx`): no slot `banner` do `CreationMethodPicker`, mostra a sessão ativa mais recente do mesmo alvo, espaço e pasta-mãe (`findResumableSession` sobre o `GET` de ativas, `staleTime` 0; só com o cartão de IA disponível). "Continuar" abre o passo da IA com `resumeSessionId`; "Descartar" pede confirmação ("Descartar a conversa?"), faz o `DELETE` e esquece o `resumeSessionId`.
- **Fallbacks** (`immersion-fallback.tsx`, `fallbackFor`): cota esgotada (`TOKEN_QUOTA_EXCEEDED`) → "Seu limite de IA deste período acabou." + "Comprar créditos" (só com `canBuyTopUp`) + "Usar um modelo"; IA sem saldo (`AI_INSUFFICIENT_CREDITS`) → "A IA está indisponível agora." + "Usar um modelo", **nunca** com compra. O mesmo "IA indisponível" aparece quando a sessão não pode ser carregada (erro diferente de 404). Uma sessão em `INTERVIEWING` com `errorCode` de cota mantém a conversa e mostra o aviso de cota no topo.
- **Travamento do diálogo:** o passo reporta `onBusyChange(true)` só enquanto o "Criar pasta" está pendente na revisão e durante `APPLYING`. Conversa, confirmação, proposta e descarte não travam o diálogo.
- **Privacidade:** a página `/privacy` (`app/privacy/content.ts`) foi corrigida: o chat do assistente **é** salvo (uma conversa por pessoa; `DELETE` a apaga) e ganhou o texto de retenção da imersão.

## Imersão com IA para espaço (F4b)

Mesmo `ImmersionStep` e mesmas telas por status; o orquestrador (`TargetImmersion`) atende os dois alvos por um `spec` (`FOLDER` ou `WORKSPACE`). A sessão nasce com `{ target: "WORKSPACE", acceptNotice: true }` (sem `workspaceId`). O que muda para o espaço:

- **Revisão** (`workspace-immersion-review.tsx`, `PROPOSED`): campo "Nome do espaço" (2 a 100 caracteres; o botão de criar fica desabilitado se inválido), "Guia de boas-vindas" (título e descrição, só leitura), chave "Incluir itens de exemplo" (ligada por padrão) e **uma seção expansível por pasta** (a primeira abre aberta) com "Para que serve", "Responde a" (dores do resumo atendidas pela pasta) e o mesmo editor da estrutura da pasta. "Modelos parecidos" e "Corrigir entendimento" (com confirmação, `POST /reopen`) funcionam como na pasta.
- **Edição da proposta** (`lib/workspace-proposal-edit.ts`, puro): renomear pasta (nome vazio, acima de 100 caracteres ou repetido, sem diferenciar maiúsculas, é ignorado), remover pasta (`canRemoveWorkspaceFolder`: não se remove a última; a tela mostra "O espaço precisa de pelo menos uma pasta.") e trocar o rascunho de uma pasta. Mesmo `sessionStorage` da pasta (`immersion:<id>:v<versão>`), com `kind` `WORKSPACE`. Na renomeação, Enter grava e Esc cancela sem fechar o diálogo (`data-inline-edit`, tratado também no `onEscapeKeyDown` do diálogo de espaço).
- **Criar:** o botão diz "Criar espaço com {N} pasta(s)" (`applyButtonLabel`). O apply manda a proposta inteira editada, `proposalVersion`, `workspaceName`, `includeExampleItems` e `timezone`.
- **Progresso:** em `PROPOSING`, "Desenhando o espaço…" até haver total, depois "Pasta {n} de {total}: {nome}" (`proposingLabel`, a partir de `progressFolderNames`). Em `APPLYING`: "Preparando…" sem `applicationId`, depois "Montando o espaço…" com a contagem da aplicação do blueprint (`useBlueprintApplicationQuery`). O polling de 1,5 s é o mesmo.
- **Falha do apply e "Tentar criar de novo" (D11):** o espaço já pode ter sido criado vazio. A revisão mostra "Não foi possível montar o espaço. O espaço criado ficou vazio e será reaproveitado quando você tentar de novo." (mais o detalhe do `errorCode`, exceto o genérico `IMMERSION_APPLY_FAILED`) e o botão passa a "Tentar criar de novo". A nova tentativa **reutiliza** o espaço da sessão, em vez de criar outro.
- **Fim:** toast "Espaço criado com {N} pasta(s) pronta(s)." (ou "Espaço criado."), invalidação feita pelo diálogo e `onFinished`, que troca o espaço atual e navega para `/folders` (`useFinishWorkspaceCreation`). Uma vez por sessão. O alvo do fim é `result.workspaceId` ou, na falta, `workspaceId` da sessão.
- **Conflito `IMMERSION_ALREADY_ACTIVE`:** "Você já tem uma conversa com a IA em andamento para um novo espaço."
- **Faixa "continuar a conversa" independente do `workspaceId`:** como uma sessão de espaço que falhou já tem o espaço vazio, `findResumableSession` casa **qualquer** sessão aberta do alvo `WORKSPACE`, sem comparar `workspaceId` nem pasta-mãe (para pasta continua comparando os dois). A faixa fica no slot `banner` da etapa 0 do diálogo de espaço; "Continuar" abre o passo da IA com `resumeSessionId`; "Descartar" esquece o `resumeSessionId`. A consulta de sessões ativas só roda se o cartão de IA está disponível (flag ligada e sem cota esgotada).
- **Cota e saldo:** `canBuyTopUp` e `resumeSessionId` passam a ser repassados pelo diálogo de espaço; os fallbacks são os mesmos da pasta.
- **Travamento do diálogo:** `onBusyChange(true)` enquanto o "Criar espaço" está pendente na revisão e durante `APPLYING`.

### Rótulos de consumo de IA

Em "Consumo de IA" (`features/assistant/components/ai-usage-history.tsx`), `AI_USAGE_FEATURES` (`types/ai-usage.ts`) tem 8 valores, com estes rótulos: `assistant-chat`, `content-safety` e `analytics-query` (já existentes), `template-generation` "Gerar modelo com IA", `immersion-interview` "Montar com a IA: conversa", `immersion-brief` "Montar com a IA: entendimento", `immersion-proposal` "Montar com a IA: proposta" e `speech-to-text` "Transcrição de áudio". O filtro "Origem da chamada" lista todos. A referência de API para desenvolvedores (`GET /ai-usage/me`, parâmetro `feature`) lista os mesmos 8 valores.

### O que ainda não existe

- Avaliação de qualidade das propostas (spec §7.4) e rollout gradual (§8.2): não há nada disso no front.
- Migrar `assistant-service.ts`, que ainda tem o próprio leitor de SSE, para `postEventStream`.

### Roteiro manual (spec §7.3), a rodar com a flag `immersions.folder` (pasta) ou `immersions.workspace` (espaço) ligada, no diálogo correspondente

- (d) Conversa: enviar respostas, ver o streaming, a cobertura e as respostas rápidas; chegar ao limite de turnos e ver o envio bloqueado.
- (e) Entendimento: "Corrigir" (inclusive com o teto atingido) e "Está certo, montar proposta"; o progresso termina sozinho (polling). Na revisão, "Corrigir entendimento" volta à confirmação.
- (f) Revisão: editar (renomear, mover, remover seção, subseção, status, campo, item), recarregar a aba e ver as edições; abrir outra aba e ver que não vazam.
- (h) "Criar pasta": a pasta é criada e o diálogo navega para `/folders/{id}/items`. Para espaço: "Criar espaço com {N} pastas" mostra "Montando o espaço…", o espaço é criado com as pastas e o diálogo navega para `/folders` já no espaço novo; se a montagem falha, a revisão volta com o alerta e "Tentar criar de novo" reaproveita o espaço vazio.
- (f, espaço) Revisão do espaço: renomear pasta (nome repetido é ignorado), remover pasta (a última não pode ser removida), editar a estrutura de uma pasta, recarregar a aba e ver as edições.
- (i) Fallbacks: cota esgotada (com e sem recarga; "Usar um modelo"), IA sem saldo ("Usar um modelo", sem compra), proposta que falhou ("Tentar de novo", "Ver modelos parecidos", "Começar do zero") e sessão expirada ("Começar outra", "Começar do zero").
- (j) Faixa: fechar o diálogo no meio da conversa, reabrir a etapa 0 e usar "Continuar"; descartar a sessão. Para espaço, também depois de uma montagem que falhou.
- (k) Voltar, sessão 404 e erros de rede mostram mensagem e não deixam o diálogo travado; voltar durante o streaming e retomar a conversa mostra "Tentar de novo".
- (l) 375 px sem rolagem horizontal em todas as telas.

## Contratos para a F4a

```ts
// features/creation/components/creation-step-props.ts
interface CreationStepProps {
  onBack?: () => void;                      // ausente quando o passo não veio da etapa 0
  onBusyChange: (busy: boolean) => void;    // true trava fechar/voltar durante chamada não idempotente
  onClose: () => void;                      // o diálogo respeita o travamento
}
```

**`ImmersionStepProps` é a fronteira com a F4a** (`features/immersions/components/immersion-step.tsx`). A F4a substituiu o componente (para pasta) mantendo nome, caminho e props; `canBuyTopUp` e `resumeSessionId` são opcionais:

```ts
interface ImmersionStepProps extends CreationStepProps {
  target: "workspace" | "folder";
  workspaceId: string | null;                          // obrigatório para pasta; null para espaço
  parentFolder: { id: string; name: string } | null;
  onUseTemplate: () => void;                           // fallback: vai ao passo "template"
  onStartFromScratch: () => void;                      // fallback: vai ao passo "scratch"
  onFinished: (result: { workspaceId: string; folderId: string | null }) => void;
}
```

Ao terminar, `onFinished` leva o usuário à estrutura criada: espaço vai para `/folders` (via `useFinishWorkspaceCreation`, que troca o espaço atual); pasta fecha o diálogo e vai para `/folders/{folderId}/items`. A imersão com IA roda para espaço e pasta (atualização de 2026-12-03); o antigo placeholder foi removido. O `CreationMethodPicker` já tem o slot `banner` para a faixa "você tem uma conversa com a IA em andamento" da F4a.

**Cota esgotada é responsabilidade do `ImmersionStep` da F4a.** O cartão 3 só fica desabilitado quando a cota já está no cache. Com `initialMethod="immersion"` (botão da home) e a cota ainda fora do cache, `resolveStartStep` abre o passo da IA mesmo que a cota esteja esgotada. A F4a precisa tratar por conta própria o 429 do backend (cota esgotada) ao iniciar a conversa, com a mensagem e o link de recarga quando houver, e oferecer "Usar um modelo" e "Começar do zero".

## `localStorage`

Chave `taskflow:creation-method:<target>` (`workspace` ou `folder`), valor `scratch`, `template` ou `immersion`. Leitura e escrita sempre em try/catch (SSR, janela privada, dados bloqueados); valor desconhecido lê como "nenhum". Só pré-seleciona, nunca decide nada.

## Como testar

- `npm run test:unit` (`node --test`, ADR 0002; Node >= 22.18, o `.nvmrc` fixa a 24): cobre as regras puras (`creation-methods.test.ts`), o nome automático (`autofill-name.test.ts`), a persistência (`last-creation-method.test.ts`) e `isAiQuotaExhausted` (`features/plans/lib/ai-quota.test.ts`). Também `immersion-flow.test.ts`, `skeleton-edit.test.ts`, `workspace-proposal-edit.test.ts` e `proposal-storage.test.ts` (imersão) e o do leitor de SSE. Componentes e hooks não têm teste automático.
- Roteiro manual da etapa 0 (flags `immersions`, `immersions.workspace` e `immersions.folder` ligadas e desligadas):
  1. Espaço, flag ligada: 3 cartões; flag desligada: 2 cartões; "Continuar" abre o passo certo e "Voltar" retorna à etapa 0.
  2. Pasta como MEMBER: a etapa 0 é pulada e abre o "do zero". Como OWNER/ADMIN: 3 cartões.
  3. Cota esgotada: cartão 3 desabilitado com o motivo; "Comprar créditos" só se houver recarga disponível.
  4. Reabrir o diálogo: o cartão da última escolha vem marcado.
  5. Home sem espaço: "Montar com a IA" só depois das flags e abre direto no passo da IA, sem "Voltar".
  6. Página de um modelo sem espaço: "Criar espaço" abre direto no "do zero".
  7. "Do zero" e "modelo" criam como antes (mesmos toasts e navegação). Durante a criação, Esc, clique fora, "Cancelar" e "Voltar" não fecham o diálogo.
  8. Passo de modelo com o catálogo fora do ar: `ErrorState` com "Tentar novamente"; com o catálogo vazio: "Nenhum modelo disponível agora." com "Voltar".
  9. Modelo da pasta: buscar um termo sem resultado mostra "Nenhum modelo encontrado para “{termo}”." acima da lista padrão.
  10. Escolher o modelo A, "Trocar modelo" e escolher B: o nome vira o de B; se o nome foi editado, ele fica.
  11. 375 px: cartões em 1 coluna, sem rolagem horizontal.

## Decisões

- [0005 — Wizard de criação com 3 caminhos e editor local da proposta](../adr/0005-wizard-de-criacao-com-3-caminhos-e-editor-local-da-proposta.md)

## Limites

- O editor local da proposta (ADR 0005, D20), de pasta e de espaço, guarda as edições no cliente; elas só vão ao servidor no "Criar pasta" / "Criar espaço".
- Backend sem a F3a (sem as chaves `immersions*` em `GET /features/me`) equivale a flag desligada: o cartão 3 nunca aparece.
- A contagem de modelos (N) depende de consultas ao catálogo; sem resposta, o cartão usa o texto genérico.
