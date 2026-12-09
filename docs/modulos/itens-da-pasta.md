# Módulo itens da pasta (frontend)

Estado atual. A lista da pasta mostra os campos da pasta, em vez de campos fixos de tarefa. Decisão: [ADR 0010](../adr/0010-lista-mostra-os-campos-da-pasta.md). Campos e papéis: [campos-da-pasta](campos-da-pasta.md). Endpoint de valores em lote: `GET /folders/:folderId/custom-field-values?itemIds=` (back-end, `API.md`).

## O que o usuário vê

### Cartão (quadro em colunas)

`item-card-item.tsx`: título em destaque e, abaixo, os campos ativos da pasta como pares "rótulo · valor", na ordem e com os nomes da aba **Campos**.

- Mostra no máximo **6 campos preenchidos**; os demais viram "+N campos".
- Campo **vazio não aparece** (null, texto vazio, lista vazia, `false`). O **0 não é vazio** e aparece.
- Sem "Sem responsável" e sem a linha fixa "Atualizado há X". Descrição em até 2 linhas; capa e contagem de anexos continuam.
- Valores são **só leitura** (`item-field-value.tsx`): etapa como chip (não é mais seletor), prazo com o selo de prazo, pessoas como avatares, prioridade com a cor da opção, estimativa com ícone de relógio. MILESTONE e CHECKBOX mostram o ícone e "Sim" (só aparecem quando verdadeiros). Campos comuns usam `formatCustomFieldValue` e chips de opção.
- **Layout da ficha:** título em semibold (até 2 linhas) e contagem de anexos à direita; descrição apagada; abaixo de um separador, os campos numa grade de duas trilhas com o **rótulo em largura fixa de 6rem** em todos os cartões (os valores começam no mesmo x em todos), rótulos em 12px apagados que **quebram linha em vez de cortar** quando o nome do campo é longo (o mesmo vale no item aberto, com rótulo de 6,5rem/9rem, e no cabeçalho das Linhas, que quebra em até 2 linhas com o nome completo no `title`), valores em 12px medium com algarismos tabulares, cada linha com **altura mínima de 24px** (texto, chips de 20px e avatares de 24px seguem o mesmo ritmo). "+N campos" fica alinhado com os valores.
- **Grade de cartões:** a lista da coluna é uma grade `auto-fill` com trilhas de no mínimo ~17rem (`section-column.tsx`): uma coluna estreita do quadro mostra um cartão por linha; uma coluna larga (quadro com uma só coluna, página da coluna) mostra vários lado a lado, em vez de cartões esticados com metade vazia. Soltar um item sobre outro continua inserindo antes/depois dele na ordem de leitura. Numa lista de uma trilha a metade de cima/baixo decide e a linha aparece em cima/embaixo; com várias trilhas lado a lado a metade esquerda/direita decide e a linha aparece na lateral (`itemDropEdge`/`gridTrackCount` em `src/lib/item-drop-edge.ts`, usados por `use-item-drop-target.ts`).
- Cabeçalho da coluna: o nome começa rente aos cartões; a alça de arrastar a coluna fica no recuo à esquerda (ícone de 12px, área de toque de 20px) e o "selecionar todos" fica com os controles da direita (aparecem ao passar o mouse, ou sempre se já houver seleção).
- Clicar no cartão abre o item. Arrastar, seleção múltipla, filtros e `data-tour` continuam como antes.

### Linhas (tabela)

`item-table.tsx`: **uma coluna por campo ativo da pasta**, com os nomes dela, no lugar das quatro colunas fixas. Regras puras em `src/lib/item-table-columns.ts` (testadas).

- **Ordem:** as colunas são os campos ativos da pasta, **na mesma ordem e com os mesmos nomes da aba Campos**, comuns e papéis misturados (`tableColumns`; decisão do usuário em 2026-12-08). A ordem não depende dos valores, para uma coluna não pular de lugar quando alguém a preenche.
- **Seleção e título fixos** (`sticky`) ao rolar na horizontal; a rolagem continua sendo a do quadro. A borda direita do título é uma sombra interna (a borda da célula some ao rolar numa tabela de bordas colapsadas). O rolador do quadro (no modo Linhas) e o da tabela na página da coluna têm `scroll-padding-left` de 320px (`STICKY_COLUMNS_WIDTH`): um editor focado com Tab que estava todo embaixo das colunas fixas rola para a vista.
- **Altura de linha fixa** (40px) e **largura por tipo** (`columnWidth`: caixa/marco 112, pontos 128, número 136, data 144, prazo/início/estimativa 152, etapa/prioridade/seleção única/pessoas 160, responsável 184, texto/múltipla 224, demais 176).
- **Números** (NUMBER, estimativa, pontos) à direita, com algarismos tabulares, cabeçalho incluído (`isNumericColumn`).
- **Vazio é vazio:** sem "Sem responsável", "Sem prioridade" ou "dd/mm/aaaa" nas células (o seletor de responsável tem `aria-label` "Responsável do item", já que não mostra texto). As opções do seletor usam `personLabel` com os nomes de `useAssignableMembers` ("Você", o nome ou o id abreviado), então um GUEST de pasta aparece pelo nome. A seta do seletor e o ícone de calendário aparecem ao passar o mouse na linha ou com foco (e sempre em telas de toque). O cabeçalho de uma coluna que **nenhum item mostrado preenche** fica apagado (70% de opacidade), com dica (`emptyColumnKeys`); enquanto o lote de valores não chegou ou falhou (`isLoaded` de `useFolderItemsFieldValuesQuery`), os campos comuns não contam como vazios, para o cabeçalho não piscar; a coluna continua lá, porque quem decide as colunas é a pasta.

- Como toda pasta nasce com os 9 papéis ativos, são 9 ou mais colunas até a pessoa tirar campos na aba Campos.
- **Editáveis no lugar só** STATUS, PRIORITY, ASSIGNEE e DUE_DATE (os editores de célula que já existiam). Os demais papéis e os campos comuns são só leitura; o botão de abrir leva ao item.
- A largura mínima da tabela cresce com as colunas (`tableMinWidth`: seleção 40 + título 280 + a soma das larguras por tipo + abrir 48). No quadro, a **largura mínima da coluna cresce junto** (`section-column.tsx`, somada à moldura da coluna), então a tabela nunca fica mais larga que a coluna.

## De onde vêm os valores

- **Campos com papel** (etapa, prazo, responsável, prioridade, quem acompanha, início, marco, estimativa, pontos): do próprio item (`roleValue` em `src/lib/item-card-fields.ts`), com a atualização otimista de sempre.
- **Campos comuns**: do endpoint em lote, buscado por `useFolderItemsFieldValuesQuery(folderId, itemIds)` (`use-custom-fields.ts`) uma vez por coluna do quadro, com os ids de todos os itens que ela carregou (antes dos filtros, para os valores não piscarem ao filtrar), mantendo os dados anteriores enquanto a nova lista chega (`keepPreviousData`). Os ids vão **em pedaços de 100** (`chunkIds`; o back-end aceita até 200, e 100 mantém a URL abaixo dos limites de proxy), um `useQuery` por pedaço, e `indexFieldValues` monta o mapa `itemId → definitionId → valor`.
- `section-column.tsx` chama o hook e passa os valores a cada cartão/linha; gravar um valor no item aberto (`useSetItemCustomFieldValueMutation`) invalida também os valores em lote, e o cartão se atualiza.
- **Se o lote falhar ou ainda não chegou**, o cartão mostra só os campos com papel, sem mensagem por cartão. Os comuns entram quando o lote chega.
- O lote ignora o cabeçalho de capacidade e devolve só os campos comuns da pasta (os papéis vêm do item); a permissão de leitura é a da pasta.

## O que fica só no item aberto

- Campos **só deste item** (fase 4): aparecem apenas no item aberto, nunca no cartão nem nas Linhas.
- Bastidores (coluna, quem criou, dependências, aprovações e tempo), em linha logo abaixo dos campos, sem dobra; só o "Histórico" fica dobrado.

## Limites de tamanho

Título até 500 caracteres e descrição até 50.000 (`features/items/lib/item-limits.ts`), os mesmos da API (`INVALID_ITEM_FIELD`). O formulário de item (`itemFormSchema`) apara o título e recusa vazio ou acima do limite; os campos de título e descrição do formulário e do painel têm `maxLength`; o título novo digitado na tabela é cortado em 500 antes de enviar.

## Limitações conhecidas

- `config.columns` das visões salvas continua **ignorado** (`src/features/items/lib/saved-view-mapping.ts` não aplica): a ordem e os campos da pasta mandam.
- Edição no lugar só de 4 colunas; o resto só pelo item aberto.
- O teto de 6 campos no cartão vale para os preenchidos; quem controla quais aparecem primeiro é a ordem da aba Campos.
- Sem teste automatizado de componente (o repositório só testa `.ts` puro); conferido no navegador em 2026-12-08 (ficha, grade de cartões, Linhas na ordem da aba Campos com rolagem do quadro e título fixo, aba Campos sem descrições, item aberto sem a dobra "Mais detalhes", atualização do cartão ao gravar valor no item aberto, tema escuro); tema claro não conferido.
