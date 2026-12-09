# Módulo convites (frontend)

Estado atual das páginas de convite por link: `/invite/workspace/[token]` (convite para um espaço) e `/invite/folder/[token]` (convite para uma pasta). Os e-mails do backend apontam para essas rotas (backend: ADR 0028, `FRONTEND_URL`).

## Como funciona

1. A página consulta a pré-visualização do convite (`useWorkspaceInvitationPreviewQuery` / `useFolderInvitationPreviewQuery`). Enquanto carrega mostra um spinner; se falha ou vem vazia, mostra o `ErrorState` "Convite não encontrado" com "Tentar novamente".
2. `InvitationAcceptPage` (corpo compartilhado pelas duas páginas) exibe o `InvitationPreviewCard` com espaço ou pasta, e-mail convidado, papel, status e validade.
3. Sem sessão, o cartão oferece entrar (`/login?next=<página do convite>&email=<e-mail do convite>`) ou criar conta (`/register?next=<página do convite>`), para voltar ao convite depois.
4. Com sessão, "aceitar" chama o endpoint de aceite; no sucesso mostra o toast "Você agora faz parte de {nome}." e navega.

## Regras de negócio

- **Papel em português:** o campo "Papel" do cartão usa `invitationRoleLabel(role)` (`lib/role-labels.ts`): OWNER "Proprietário", ADMIN "Administrador", MEMBER "Membro", GUEST "Convidado". Um papel desconhecido aparece como veio da API. Os mapas `WORKSPACE_ROLE_LABEL` e `FOLDER_ROLE_LABEL` ficam nesse arquivo e continuam exportados por `components/shared/status-badge.tsx`.
- **Aceitar convite de espaço troca o espaço ativo:** no sucesso, `useAcceptWorkspaceInvitationMutation` grava o id do espaço aceito em `localStorage` (`taskflow.currentWorkspaceId`, por `rememberCurrentWorkspaceId`, que ignora storage indisponível) e invalida a lista de espaços. O `CurrentWorkspaceProvider` lê esse valor ao montar o dashboard, então a pessoa entra no espaço do convite, não no que estava ativo antes. Em seguida a página navega para `/folders`.
- **Convite de pasta:** não troca o espaço ativo; navega para `/folders/<folderId>`.
- Erro ao aceitar vira toast com a mensagem do código de erro (`getErrorMessage`).

## Componentes

| Componente | Responsabilidade |
|---|---|
| `InvitationAcceptPage` | Estados de carga, erro e sucesso, links de login/cadastro com `next`, chamada de aceite |
| `InvitationPreviewCard` | Cartão com os dados do convite e as ações |
| `lib/role-labels.ts` | Rótulos de papel em português |
| `lib/current-workspace-storage.ts` | Chave do espaço ativo e `rememberCurrentWorkspaceId` |

## Limitações conhecidas

- A troca do espaço ativo depende do `localStorage`; sem ele, o provider escolhe o espaço pelo critério de sempre.

## Decisões

Não se aplica: nenhuma decisão registrada em ADR do frontend para este módulo.
