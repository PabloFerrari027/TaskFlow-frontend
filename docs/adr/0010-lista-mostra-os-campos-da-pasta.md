# 0010. A lista da pasta mostra os campos da pasta

- **Status:** Aceita
- **Data:** 2026-12-08
- **Módulo:** itens-da-pasta
- **PR:** feat/itens-como-ficha

## Contexto

O item virou um dado genérico da pasta e todo campo é um `CustomFieldDefinition` (com ou sem papel), mas o cartão continuava com "Sem responsável", seletor de etapa e "Atualizado há X", e a visão Linhas tinha quatro colunas fixas (etapa, prioridade, responsável, prazo). Campos comuns criados pela pasta (ex.: "Valor") só apareciam com o item aberto. O usuário quer uma lista que não passe a ideia de tarefa e que não esconda campos personalizados.

## Decisão

- **A pasta decide o que aparece.** O cartão e as Linhas mostram os campos ativos da pasta, na ordem e com os nomes da aba Campos.
- **Valores em lote (abordagem A).** O back-end ganhou `GET /folders/:folderId/custom-field-values?itemIds=` (teto de 200 ids). O front busca uma vez por coluna do quadro, em pedaços de 100 (o teto do back-end é 200), e só para campos comuns; os papéis vêm do próprio item (que já tem atualização otimista).
- **Cartão só leitura, até 6 campos preenchidos**, depois "+N campos"; campo vazio não aparece (0 aparece). Etapa vira chip; a mudança de etapa segue no item aberto, nas Linhas e arrastando entre colunas.
- **Linhas com todos os campos ativos**, largura mínima somada por coluna, e a coluna do quadro cresce junto. **Edição no lugar só** de etapa, prioridade, responsável e prazo.
- **Revisão de layout (2026-12-08, após o usuário reclamar do alinhamento):** a primeira revisão pôs os campos comuns antes dos papéis nas Linhas; o usuário revisou e **decidiu em 2026-12-08** que as colunas devem refletir a realidade dos campos, então as Linhas voltam a seguir à risca a ordem da aba Campos. Também decidiu que campos não têm descrição (some a dica por papel) e que "Mais detalhes" deixa de ser uma dobra no item aberto. Células vazias ficam vazias (sem "Sem responsável"/"dd/mm/aaaa"), título fixo, números à direita, larguras por tipo. No cartão, rótulo em trilha fixa de 6rem para alinhar todos os cartões, e a lista vira grade de cartões quando a coluna é larga.
- **Se o lote falhar**, o cartão fica só com os papéis, sem mensagem por cartão.
- **`config.columns` das visões salvas continua ignorado**, como já era.
- Campos só do item ficam fora da lista; aparecem no item aberto.

## Alternativas consideradas

- **B. Valores embutidos no `ItemDto` da listagem** (`fieldValues` em `GET /sections/:id/items`): uma requisição a menos, mas muda o contrato do item, usado também pelo sync e pela API pública. Descartada.
- **C. Só no front, buscando por item:** N+1 requisições por coluna. Descartada.
- **Honrar `config.columns` já agora:** aumentaria o escopo e mudaria visões que já existem; fica para depois.
- **Editar todos os campos nas Linhas:** exigiria editores de célula novos; fica para depois.

## Consequências

- **Positivas:** campos comuns visíveis sem abrir o item; uma requisição por coluna (por 100 itens); contrato do item e do sync intactos; a pasta controla a ficha pela aba Campos.
- **Negativas / trade-offs:** com os 9 papéis ativos a visão Linhas tem 9 ou mais colunas e rola na horizontal até a pessoa tirar campos; só 4 colunas são editáveis no lugar; `config.columns` das visões salvas segue sem efeito; o cartão perde o seletor de etapa; sem o lote (falha ou carregando) os campos comuns não aparecem no cartão.
