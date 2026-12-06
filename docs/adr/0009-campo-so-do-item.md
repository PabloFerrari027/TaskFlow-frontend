# 0009. Campo só do item: criar, levar para a pasta e deixar só em um item

- **Status:** Proposto
- **Data:** 2026-12-05
- **Módulo:** campos-da-pasta
- **PR:** feat/campos-da-pasta

## Contexto

Na fase 4 o backend passou a aceitar campos que valem só em um item (`itemId` preenchido), além de promover um deles para a pasta, restringir um campo da pasta a um item e levar os campos junto quando o item muda de pasta (ADR 0026 do backend). O front precisa mostrar esses campos no item, oferecer as três ações a quem pode fazê-las e tratar as recusas (409) sem perder o que a pessoa estava fazendo.

## Decisão

- **Onde aparecem.** Campos só do item vêm no detalhe do item, depois dos campos da pasta, com a marca "Só deste item" (`itemFieldRows`). Nunca entram na aba Campos da pasta.
- **Quem vê cada ação.** "+ Campo neste item", renomear e tirar: quem pode editar itens da pasta (`canEditFolderItems`, papel diferente de `GUEST`). "Levar para a pasta" e "Deixar só em um item": só quem gerencia campos da pasta (mesma regra do "Novo campo"). O backend revalida tudo.
- **Deixar só em um item fica na aba Campos**, só para campos comuns (papel não pode ser restringido). O item é escolhido pela busca do workspace filtrada pela pasta (`useWorkspaceSearchQuery`), descartando resultados de subpastas; não há chamada nova no backend.
- **Recusas tratadas no diálogo, o resto em toast.** As mutations de promover e restringir não têm toast de erro: o diálogo mostra o 409 que sabe resolver (conflito de tipo pede "Levar mesmo assim"; campo usado em visões salvas ou recorrências lista quem usa) e manda qualquer outro erro para `getErrorMessage`. O sucesso de restringir cita o item e quantos itens ganharam cópia.
- **Privacidade das visões.** Visões pessoais de outras pessoas chegam sem nome (`restricted: true`); o front só as conta ("2 visões pessoais de outras pessoas"), em `fieldInUseSentence`, função pura testada.
- **Sem fila offline.** Criar no item, promover e restringir vão direto pela REST (o sync de definição não aceita `itemId` e as ações mudam a estrutura da pasta).

## Alternativas consideradas

- **Restringir pelo detalhe do item ("deixar só aqui"):** dispensaria o seletor, mas a ação muda a pasta inteira e pertence a quem configura os campos; ficou na aba Campos.
- **Listar todos os itens da pasta no seletor:** a lista de itens é paginada e pode ser grande; a busca por título já existe e é usada no seletor de dependências.
- **Toast genérico de erro na mutation:** esconderia as listas de conflito e de visões que a pessoa precisa para resolver a recusa.
- **Mostrar o nome das visões de outras pessoas:** o backend não manda, de propósito.

## Consequências

- **Positivas:** nenhuma chamada nova; regras de texto em funções puras testadas; a pessoa vê no próprio diálogo o que impede a ação.
- **Negativas / trade-offs:** escolher o item exige digitar ao menos 2 letras; restringir só funciona depois de editar as visões e as recorrências que usam o campo; o conflito de promoção agrupa por tipo, sem nomes de itens; nada disso funciona offline.
