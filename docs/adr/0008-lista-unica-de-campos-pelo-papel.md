# 0008. Lista única de campos decidida pelo papel

- **Status:** Proposto
- **Data:** 2026-12-05
- **Módulo:** campos-da-pasta
- **PR:** feat/campos-da-pasta

## Contexto

O backend passou a tratar os campos nativos do item (prioridade, prazo, responsável etc.) como campos da pasta com um papel (`FieldRole`), na mesma lista dos campos comuns. A pasta decide ordem, nome e se um papel está presente. O front precisa mostrar uma lista única, respeitar papéis ausentes e continuar funcionando com dados ainda sem definição.

## Decisão

- **Cabeçalho só nas duas listagens.** `X-TaskFlow-Capabilities: field-roles` vai apenas em `GET /folders/:id/custom-fields` e `GET /items/:id/custom-field-values`. Sem ele o back devolve só campos comuns, então telas e clientes antigos não mudam.
- **Papel sem definição = presente.** Papel ausente é só uma definição com `archived: true`. Sem definição (carregando, erro, pasta não migrada) o campo aparece, com rótulo de fallback, para nada sumir por engano.
- **Visibilidade em cartão e tabela = papel presente.** Não há flag por campo nesta fase; quem decide é a pasta, tirando ou devolvendo o campo.
- **Papel ausente nunca é enviado.** Formulários omitem a chave; filtros efetivos ignoram critérios do papel; salvar uma visão grava só os filtros efetivos (o back daria 422 de outra forma).
- **Offline.** Arquivar um campo com papel e editar opções de PRIORITY nunca entram na fila (exigem o servidor). Renomear, reordenar e devolver pausam offline e rodam ao reconectar.
- **Campos de item (`itemId`) ficam para a fase 4.** São ignorados aqui.

## Alternativas consideradas

- **Flag de visibilidade por campo (cartão/tabela):** mais flexível, mas amplia o contrato sem demanda; fica para a fase 5 se pedida.
- **Papel sem definição = ausente:** esconderia campos durante o carregamento e em pastas ainda não migradas.
- **Cabeçalho em todas as chamadas:** mudaria respostas que dependem do formato antigo sem ganho.
- **Preservar critérios de papel ausente nas visões salvas:** o back rejeitaria a visão (422).

## Consequências

- **Positivas:** nada que existia deixa de funcionar; a pasta controla a lista; a regra é uma função pura (`hasRole`) testável.
- **Negativas / trade-offs:** um campo pode aparecer por instantes antes de os dados chegarem; o critério de visão descartado não volta quando o papel é devolvido; se a visibilidade por campo for exigida, é preciso adicionar a flag depois.
