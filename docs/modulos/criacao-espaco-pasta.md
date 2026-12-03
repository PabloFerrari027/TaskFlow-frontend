# Módulo criação de espaço e de pasta (frontend)

Estado atual da fase F1: a **etapa 0** ("Como você quer começar?") dos diálogos de novo espaço e de nova pasta. Spec: `criacao-workspace-pasta-opcoes.md` §4–5 (decisões D19 e D20), na spec do workspace de orquestração (fora deste repo). Não há endpoint novo além de **ler** `GET /features/me`: "do zero" e "modelo" fazem as mesmas chamadas de antes.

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
- Passo da IA: hoje é um **placeholder** ("A conversa com a IA chega em breve…") com os atalhos "Começar do zero" e "Usar um modelo". A F4a o substitui.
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
| `features/immersions/components/immersion-step.tsx` | `ImmersionStepProps` e o placeholder do passo da IA |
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

## Contratos para a F4a

```ts
// features/creation/components/creation-step-props.ts
interface CreationStepProps {
  onBack?: () => void;                      // ausente quando o passo não veio da etapa 0
  onBusyChange: (busy: boolean) => void;    // true trava fechar/voltar durante chamada não idempotente
  onClose: () => void;                      // o diálogo respeita o travamento
}
```

**`ImmersionStepProps` é a fronteira com a F4a** (`features/immersions/components/immersion-step.tsx`). A F4a substitui o componente mantendo nome, caminho e props:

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

Ao terminar, `onFinished` leva o usuário à estrutura criada: espaço vai para `/folders` (via `useFinishWorkspaceCreation`, que troca o espaço atual); pasta fecha o diálogo e vai para `/folders/{folderId}/items`. O placeholder nunca chama a API nem `onBusyChange(true)`. O `CreationMethodPicker` já tem o slot `banner` para a faixa "você tem uma conversa com a IA em andamento" da F4a.

**Cota esgotada é responsabilidade do `ImmersionStep` da F4a.** O cartão 3 só fica desabilitado quando a cota já está no cache. Com `initialMethod="immersion"` (botão da home) e a cota ainda fora do cache, `resolveStartStep` abre o passo da IA mesmo que a cota esteja esgotada. A F4a precisa tratar por conta própria o 429 do backend (cota esgotada) ao iniciar a conversa, com a mensagem e o link de recarga quando houver, e oferecer "Usar um modelo" e "Começar do zero".

## `localStorage`

Chave `taskflow:creation-method:<target>` (`workspace` ou `folder`), valor `scratch`, `template` ou `immersion`. Leitura e escrita sempre em try/catch (SSR, janela privada, dados bloqueados); valor desconhecido lê como "nenhum". Só pré-seleciona, nunca decide nada.

## Como testar

- `npm run test:unit` (`node --test`, ADR 0002; Node >= 22.18, o `.nvmrc` fixa a 24): cobre as regras puras (`creation-methods.test.ts`), o nome automático (`autofill-name.test.ts`), a persistência (`last-creation-method.test.ts`) e `isAiQuotaExhausted` (`features/plans/lib/ai-quota.test.ts`). Componentes e hooks não têm teste automático.
- Roteiro manual (flags `immersions`, `immersions.workspace` e `immersions.folder` ligadas e desligadas):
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

- O passo da IA é um placeholder até a F4a. O editor local da proposta (ADR 0005, D20) ainda não existe.
- Backend sem a F3a (sem as chaves `immersions*` em `GET /features/me`) equivale a flag desligada: o cartão 3 nunca aparece.
- A contagem de modelos (N) depende de consultas ao catálogo; sem resposta, o cartão usa o texto genérico.
