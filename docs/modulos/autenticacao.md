# Módulo autenticação (frontend)

Estado atual do login em duas etapas: senha e depois o código enviado por e-mail. Este documento cobre só o caminho entre `/login` e `/login/verify`; cadastro, verificação de e-mail e redefinição de senha têm páginas próprias (`/register`, `/verify-email`, `/forgot-password`, `/reset-password`) e não são descritos aqui.

## Conceitos

| Termo | Significado |
|---|---|
| Desafio (`challengeId`) | Identifica o código de 6 dígitos pedido no passo da senha. Vai na URL de `/login/verify` junto com `expiresIn`, e `next` quando existe |
| E-mail pendente | O e-mail digitado no passo da senha. Fica em `sessionStorage` (chave `taskflow.pendingLoginEmail`), nunca na URL |

## Como funciona

```mermaid
flowchart LR
  A[/login: e-mail e senha/] -->|sucesso| B[guarda e-mail no sessionStorage]
  B --> C[/login/verify?challengeId=...&expiresIn=.../]
  C -->|código válido| D[apaga e-mail, vai para next ou destino padrão]
  C -->|desafio expirado ou tentativas esgotadas| E[apaga e-mail, volta a /login]
```

1. `LoginForm` envia as credenciais. No sucesso chama `savePendingLoginEmail(email)` e navega para `/login/verify` com `challengeId` e `expiresIn` (e `next`, se havia).
2. `VerifyPageContent` lê o e-mail com `readPendingLoginEmail()` depois de montar e o usa só no texto: "Enviamos um código de 6 dígitos para {e-mail}." Sem e-mail guardado (aba nova, storage bloqueado ou indisponível) o texto é "Enviamos um código de 6 dígitos para o seu e-mail."
3. Sem `challengeId` na URL a página redireciona para `/login`. O desafio é que importa para o login; o e-mail é só rótulo.
4. `VerifyForm` envia `{ challengeId, code }`. No sucesso, apaga o e-mail guardado e navega para `next` (validado por `getSafeRedirectPath`). Nos erros `CHALLENGE_MAX_ATTEMPTS_EXCEEDED` e `CHALLENGE_EXPIRED` apaga o e-mail, mostra a mensagem do erro e volta a `/login`.

## Regras de negócio

- O e-mail do login não aparece na URL de `/login/verify` (histórico, logs de acesso e cabeçalho `Referer` não o recebem).
- Falha ao ler, gravar ou apagar o `sessionStorage` é ignorada: a verificação do código segue funcionando com o texto genérico.
- O e-mail pendente é apagado no sucesso do código e quando o desafio expira ou estoura as tentativas.

## Componentes

| Componente | Responsabilidade |
|---|---|
| `LoginForm` | Passo da senha; grava o e-mail pendente e monta a URL da verificação |
| `VerifyPageContent` | Página `/login/verify`: lê o e-mail pendente para o texto e exige `challengeId` |
| `VerifyForm` | Envia o código, apaga o e-mail pendente no fim do desafio e redireciona |
| `lib/pending-login.ts` | `savePendingLoginEmail`, `readPendingLoginEmail`, `clearPendingLoginEmail`, todas com try/catch (testadas com `node --test`) |

## Limitações conhecidas

- A página de convite leva a `/login?next=...&email=<e-mail do convite>` para pré-preencher o campo. Esse e-mail está na URL de `/login`, não na de `/login/verify`.
- O e-mail pendente vale só na aba que fez o login (`sessionStorage`); abrir a verificação em outra aba mostra o texto genérico.

## Decisões

- [0011 — E-mail pendente do login no sessionStorage, fora da URL](../adr/0011-email-pendente-do-login-no-session-storage.md)
