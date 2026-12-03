# 0005. Wizard de criação com 3 caminhos e editor local da proposta

- **Status:** Proposto
- **Data:** 2026-11-26
- **Módulo:** criacao-espaco-pasta
- **PR:** feat/criacao-opcoes-front

## Contexto

Criar um espaço ou uma pasta tinha dois diálogos separados ("do zero" e "modelo"). A spec `criacao-workspace-pasta-opcoes.md` (no workspace de orquestração, fora deste repo) acrescenta um terceiro caminho, a montagem com a IA (imersão), e pede uma escolha explícita no começo. A F1 entrega essa etapa 0; o passo da IA (F4a) vem depois e precisa de um encaixe estável. Também é preciso definir como a F4a editará a proposta da IA antes de aplicá-la.

## Decisão

- **Wizard com `step` local no mesmo `Dialog`.** Cada diálogo guarda `step` (`pick`, `scratch`, `template`, `immersion`) em `useState` e troca só o corpo. Os passos existentes foram **movidos** para componentes próprios: chamadas, payloads, toasts, rótulos e destino da navegação seguem iguais. Como o corpo só fica montado com o diálogo aberto, fechar no meio de uma chamada perderia o `onSuccess` (e a navegação); por isso todo passo com chamada não idempotente, inclusive o "do zero" da pasta, reporta `onBusyChange(true)` e o diálogo ignora o fechamento enquanto ela roda. O passo de modelo mostra `ErrorState` (com nova tentativa) quando o catálogo falha e "Nenhum modelo disponível agora." quando vem vazio, lendo as mesmas consultas da galeria.
- **Regras puras e testáveis.** Quais cartões existem, qual o passo inicial e qual a pré-seleção saem de funções sem dependências em `features/creation/lib/creation-methods.ts`, cobertas por `node --test` (ADR 0002). O hook `useCreationMethods` só junta papel e cota.
- **Flags `immersions*` (removidas em 2026-12-03).** Originalmente `GET /features/me` alimentava `isImmersionEnabled` (chave ausente, consulta pendente ou erro = desligada). Por decisão de produto, as flags `immersions`, `immersions.workspace` e `immersions.folder` foram removidas e a imersão ficou sempre ligada, sujeita só à permissão e à cota de IA; o front não consulta mais `GET /features/me` no fluxo de criação.
- **D19: cartão ausente onde não há permissão.** Pasta: modelo e IA exigem `canInstantiateFolderTemplate` (`canStartFolderImmersion` é o mesmo critério). Se sobra um único cartão habilitado, a etapa 0 é pulada. Cota de IA esgotada é o único caso de cartão visível e desabilitado, com o motivo e, se a recarga é comprável, o link "Comprar créditos".
- **Passo inicial calculado uma vez; seleção derivada a cada render.** `initialMethod` indisponível é ignorado. O seletor reconcilia a seleção quando a cota chega depois, e "Continuar" nunca envia um método desabilitado.
- **Fronteira da F4a.** `ImmersionStepProps` (em `features/immersions/components/immersion-step.tsx`) é o contrato; hoje há um placeholder com os atalhos para "modelo" e "do zero". _Atualização (2026-12-03): o placeholder foi substituído; a imersão com IA agora roda para espaço e pasta._
- **Editor local da proposta (F4a, D20). Decisão para a F4a, ainda não implementada na F1.** A revisão da proposta da IA é um editor mínimo (renomear, remover, reordenar com setas, tirar exemplos) que vive **só no cliente**, com estado em memória e `sessionStorage` para sobreviver a um reload. As edições vão no corpo do `apply`. Não há autosave no servidor nem "Peça um ajuste".

## Alternativas consideradas

- **Rotas por passo** (`/folders/new/...`): dariam links diretos, mas quebram o uso a partir de qualquer tela (a subpasta, a topbar, a home) e exigem estado compartilhado entre rotas. Descartado.
- **3 cartões sempre, com os desabilitados para MEMBER:** deixaria o MEMBER diante de duas opções que ele não pode usar. A D19 prefere esconder e pular a etapa 0.
- **Autosave da proposta por `PUT /proposal`:** mais endpoints, conflitos de versão e custo de servidor para um editor pequeno; o `apply` com o corpo editado resolve. Descartado na v1 (D20).

## Consequências

- Os diálogos continuam sendo um componente por alvo, com a etapa 0 compartilhada; trocar de passo não perde o diálogo nem o foco.
- A F4a substitui só o `ImmersionStep`, sem tocar nos diálogos.
- (Quando a F4a implementar o editor.) Reload no meio da revisão da proposta recupera as edições do `sessionStorage`, mas elas não passam de uma aba para outra nem de um aparelho para outro.
- Regras novas (outro cartão, outra flag) entram em `creation-methods.ts` com teste, sem mexer nos componentes.
