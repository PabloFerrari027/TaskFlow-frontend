# 0011. E-mail pendente do login no sessionStorage, fora da URL

- **Status:** Proposta
- **Data:** 2026-12-09
- **Módulo:** autenticacao
- **PR:** fix/correcoes-qa-2026-12-08

## Contexto

Depois da senha, o front navegava para `/login/verify?challengeId=...&email=<e-mail>&expiresIn=...`. A tela do código usava o e-mail só para o texto "Enviamos um código para {e-mail}". Com o e-mail na query string, ele ia para o histórico do navegador, para logs de acesso e podia seguir em `Referer`. O que identifica o login é o `challengeId`.

## Decisão

O e-mail do passo da senha fica em `sessionStorage` (`taskflow.pendingLoginEmail`) e sai da URL. A tela do código o lê só para o texto; sem ele, usa o texto genérico e continua funcionando. O valor é apagado quando o código é aceito e quando o desafio expira ou estoura as tentativas. Falhas do storage são ignoradas.

## Alternativas consideradas

- **Manter o e-mail na URL:** expõe o e-mail em histórico, logs e `Referer` sem necessidade, já que só serve de rótulo.
- **Voltar ao login quando falta o e-mail:** foi a primeira versão do código; trocada por texto genérico para não gerar loop de login com storage bloqueado nem exigir novo login ao abrir a verificação em outra aba.
- **Remover o e-mail do texto:** perde a confirmação visual de para onde o código foi enviado.

## Consequências

- **Positivas:** o e-mail não vaza pela URL; a verificação não depende dele.
- **Negativas / trade-offs:** o e-mail só aparece na aba que fez o login (`sessionStorage` é por aba).
- **Riscos e mitigação:** storage bloqueado só degrada o texto; o `challengeId` continua sendo exigido na URL.
