"use client";

import { keepPreviousData, useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import { toast } from "sonner";
import { customFieldsService } from "@/features/custom-fields/api/custom-fields-service";
import { queryKeys } from "@/lib/query-keys";
import { hasRole, roleField, sortFields } from "@/lib/field-roles";
import { chunkIds, indexFieldValues, type FieldValuesByItem } from "@/lib/item-card-fields";
import { getErrorMessage } from "@/lib/errors";
import { MAX_PAGE_SIZE } from "@/types/common";
import { useCurrentWorkspace } from "@/features/workspaces/context/current-workspace-context";
import { isOffline, OFFLINE_CAPABLE_MUTATION, queueEntityUpdate } from "@/features/sync/lib/sync-engine";
import type { PaginatedResult } from "@/types/common";
import type {
  CreateCustomFieldDefinitionRequest,
  CustomFieldDefinition,
  FieldRole,
  SetItemCustomFieldValueRequest,
  UpdateCustomFieldOptionsRequest,
} from "@/types/custom-field";

// Custom field definitions per folder are realistically few — fetch the
// max page size once rather than paging.
export function useCustomFieldsQuery(folderId: string) {
  return useQuery({
    queryKey: queryKeys.customFields.all(folderId),
    queryFn: () => customFieldsService.listByFolder(folderId, { limit: MAX_PAGE_SIZE }),
    select: (result) => result.data,
  });
}

// Lista única da pasta (papéis + comuns) e as regras de presença de papel.
export function useFolderFieldRoles(folderId: string) {
  const query = useCustomFieldsQuery(folderId);
  const fields = useMemo(() => sortFields(query.data ?? []), [query.data]);
  return {
    fields,
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error,
    refetch: query.refetch,
    hasRole: (role: FieldRole) => hasRole(fields, role),
    roleField: (role: FieldRole) => roleField(fields, role),
  };
}

// Valores dos campos comuns de vários itens da pasta, em pedaços de 100 ids.
export function useFolderItemsFieldValuesQuery(folderId: string, itemIds: string[]) {
  const chunks = useMemo(() => chunkIds([...itemIds].sort()), [itemIds]);
  const results = useQueries({
    queries: chunks.map((chunk) => ({
      queryKey: queryKeys.items.folderFieldValues(folderId, chunk),
      queryFn: () => customFieldsService.listFolderItemsValues(folderId, chunk),
      enabled: Boolean(folderId) && chunk.length > 0,
      placeholderData: keepPreviousData,
    })),
  });
  const datas = results.map((result) => result.data);
  // `datas` muda de identidade a cada render; a chave abaixo muda só quando os dados mudam.
  const dataKey = results.map((result) => result.dataUpdatedAt).join(",");
  const byItem = useMemo<FieldValuesByItem>(
    () => indexFieldValues(datas.flatMap((data) => data ?? [])),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dataKey]
  );
  return {
    byItem,
    isError: results.some((result) => result.isError),
    // Todos os pedaços já trouxeram dados (sem ids não há o que esperar).
    isLoaded: results.every((result) => result.data !== undefined),
  };
}

export function useCreateCustomFieldMutation(folderId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateCustomFieldDefinitionRequest) =>
      customFieldsService.create(folderId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.customFields.all(folderId) });
      toast.success("Campo personalizado criado.");
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });
}

// Arquivar/reativar campo com papel mascara atributos nos itens da pasta.
function invalidateFolderFieldsAndItems(
  queryClient: ReturnType<typeof useQueryClient>,
  folderId: string
) {
  queryClient.invalidateQueries({ queryKey: queryKeys.customFields.all(folderId) });
  // Cards, detalhe, timeline, subitens e valores de campos ficam sob a raiz `items`.
  queryClient.invalidateQueries({ queryKey: queryKeys.items.root() });
}

function findCachedDefinition(
  queryClient: ReturnType<typeof useQueryClient>,
  folderId: string,
  definitionId: string
) {
  const cached = queryClient.getQueryData<{ data: CustomFieldDefinition[] }>(
    queryKeys.customFields.all(folderId)
  );
  return cached?.data.find((definition) => definition.id === definitionId);
}

// Campos só do item (fase 4): leitura e as ações de criar, promover e restringir.
export function useItemOwnFieldsQuery(itemId: string) {
  return useQuery({
    queryKey: queryKeys.items.ownFields(itemId),
    queryFn: () => customFieldsService.listItemFields(itemId),
    select: (result) => result.data,
  });
}

export function useCreateItemFieldMutation(itemId: string, folderId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateCustomFieldDefinitionRequest) =>
      customFieldsService.createItemField(itemId, payload),
    onSuccess: () => {
      invalidateFolderFieldsAndItems(queryClient, folderId);
      queryClient.invalidateQueries({ queryKey: queryKeys.items.ownFields(itemId) });
      toast.success("Campo criado neste item.");
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });
}

// A raiz `items` já cobre a chave de campos só do item (queryKeys.items.ownFields).
// Sem toast de erro: a tela trata CUSTOM_FIELD_PROMOTION_CONFLICT (pede `confirm`)
// e CUSTOM_FIELD_NAME_TAKEN (pede renomear) com o próprio diálogo.
export function usePromoteFieldMutation(folderId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ definitionId, confirm }: { definitionId: string; confirm?: boolean }) =>
      customFieldsService.promoteField(definitionId, { confirm }),
    onSuccess: () => {
      invalidateFolderFieldsAndItems(queryClient, folderId);
      toast.success("Campo levado para a pasta.");
    },
  });
}

// Sem toasts: a tela lista as visões do 409 CUSTOM_FIELD_IN_USE e o sucesso
// cita o item escolhido e quantas cópias foram criadas.
export function useRestrictFieldMutation(folderId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ definitionId, itemId }: { definitionId: string; itemId: string }) =>
      customFieldsService.restrictField(definitionId, itemId),
    onSuccess: () => invalidateFolderFieldsAndItems(queryClient, folderId),
  });
}

// Offline updates only reach the server on the next sync pull, and
// invalidateQueries' refetch stays paused (networkMode: "online") until
// then — without this optimistic patch, an offline options change or
// archive wouldn't show up in the list until reconnect.
async function patchCachedDefinition(
  queryClient: ReturnType<typeof useQueryClient>,
  folderId: string,
  definitionId: string,
  patch: Partial<CustomFieldDefinition>
) {
  await queryClient.cancelQueries({ queryKey: queryKeys.customFields.all(folderId) });
  const previous = queryClient.getQueryData<PaginatedResult<CustomFieldDefinition>>(
    queryKeys.customFields.all(folderId)
  );
  if (previous) {
    queryClient.setQueryData<PaginatedResult<CustomFieldDefinition>>(
      queryKeys.customFields.all(folderId),
      {
        ...previous,
        data: previous.data.map((definition) =>
          definition.id === definitionId ? { ...definition, ...patch } : definition
        ),
      }
    );
  }
  return { previous };
}

export function useUpdateCustomFieldOptionsMutation(folderId: string) {
  const queryClient = useQueryClient();
  const { workspaceId } = useCurrentWorkspace();

  return useMutation({
    ...OFFLINE_CAPABLE_MUTATION,
    mutationFn: ({
      definitionId,
      payload,
    }: {
      definitionId: string;
      payload: UpdateCustomFieldOptionsRequest;
    }) => {
      const current = findCachedDefinition(queryClient, folderId, definitionId);
      // Campo com papel (PRIORITY) só muda online: nunca entra na fila offline.
      if (isOffline() && current?.role) {
        return Promise.reject(new Error("Editar as opções deste campo precisa de conexão."));
      }
      if (isOffline() && workspaceId && current) {
        queueEntityUpdate({
          workspaceId,
          entityType: "CUSTOM_FIELD_DEFINITION",
          entityId: definitionId,
          payload: payload as unknown as Record<string, unknown>,
          current,
          meta: { folderId },
        });
        return Promise.resolve();
      }
      // Colors live on a separate endpoint and are validated against the
      // saved options, so they go second — after any rename has landed.
      const { optionColors, ...options } = payload;
      return customFieldsService.updateOptions(definitionId, options).then(() =>
        optionColors !== undefined
          ? customFieldsService.updateDetails(definitionId, { optionColors }).then(() => undefined)
          : undefined
      );
    },
    onMutate: ({ definitionId, payload }) => {
      // Campo com papel (PRIORITY) mantém as chaves por nome: sem patch otimista,
      // o servidor devolve o mapa novo e os seletores não perdem a opção renomeada.
      if (findCachedDefinition(queryClient, folderId, definitionId)?.role) return undefined;
      return patchCachedDefinition(queryClient, folderId, definitionId, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.customFields.all(folderId) });
      toast.success(
        isOffline()
          ? "Alteração salva offline — será sincronizada quando a conexão voltar."
          : "Opções atualizadas."
      );
    },
    onError: (error, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(queryKeys.customFields.all(folderId), context.previous);
      }
      toast.error(getErrorMessage(error));
    },
  });
}

export function useArchiveCustomFieldMutation(folderId: string) {
  const queryClient = useQueryClient();
  const { workspaceId } = useCurrentWorkspace();

  return useMutation({
    ...OFFLINE_CAPABLE_MUTATION,
    mutationFn: ({ definitionId, confirm }: { definitionId: string; confirm?: boolean }) => {
      const current = findCachedDefinition(queryClient, folderId, definitionId);
      // Campo com papel exige confirmação do servidor: nunca vai para a fila offline.
      if (isOffline() && workspaceId && current && !current.role) {
        queueEntityUpdate({
          workspaceId,
          entityType: "CUSTOM_FIELD_DEFINITION",
          entityId: definitionId,
          payload: { archived: true },
          current,
          meta: { folderId },
        });
        return Promise.resolve();
      }
      return customFieldsService.archive(definitionId, { confirm }).then(() => undefined);
    },
    onMutate: ({ definitionId }) =>
      patchCachedDefinition(queryClient, folderId, definitionId, { archived: true }),
    onSuccess: (_data, { definitionId }) => {
      const hasRole = Boolean(findCachedDefinition(queryClient, folderId, definitionId)?.role);
      invalidateFolderFieldsAndItems(queryClient, folderId);
      toast.success(
        isOffline()
          ? "Arquivamento salvo offline — será sincronizado quando a conexão voltar."
          : hasRole
            ? "Campo tirado da pasta."
            : "Campo arquivado."
      );
    },
    onError: (error, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(queryKeys.customFields.all(folderId), context.previous);
      }
      toast.error(getErrorMessage(error));
    },
  });
}

export function useUnarchiveCustomFieldMutation(folderId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (definitionId: string) =>
      customFieldsService.unarchive(definitionId).then(() => undefined),
    onSuccess: () => {
      invalidateFolderFieldsAndItems(queryClient, folderId);
      toast.success("Campo devolvido à pasta.");
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });
}

export function useRenameCustomFieldMutation(folderId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      definitionId,
      name,
    }: {
      definitionId: string;
      name: string;
      /** Campo só de um item: atualiza também a lista própria do item. */
      itemId?: string | null;
    }) => customFieldsService.rename(definitionId, name),
    onSuccess: (_data, { itemId }) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.customFields.all(folderId) });
      if (itemId) queryClient.invalidateQueries({ queryKey: queryKeys.items.ownFields(itemId) });
      toast.success("Campo renomeado.");
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });
}

export function useReorderCustomFieldsMutation(folderId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (definitionIds: string[]) => customFieldsService.reorder(folderId, definitionIds),
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: queryKeys.customFields.all(folderId) }),
    onError: (error) => toast.error(getErrorMessage(error)),
  });
}

// O que a remoção do papel afeta; só consulta quando o diálogo abre.
export function useFieldDependentsQuery(definitionId: string, enabled: boolean) {
  return useQuery({
    queryKey: [...queryKeys.customFields.byFolderAll(), "dependents", definitionId] as const,
    queryFn: () => customFieldsService.dependents(definitionId),
    enabled,
    gcTime: 0,
  });
}

// Bounded by the number of field definitions on the folder — always small.
export function useItemCustomFieldValuesQuery(itemId: string) {
  return useQuery({
    queryKey: queryKeys.items.customFieldValues(itemId),
    queryFn: () => customFieldsService.listItemValues(itemId, { limit: MAX_PAGE_SIZE }),
    select: (result) => result.data,
  });
}

export function useSetItemCustomFieldValueMutation(itemId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      definitionId,
      payload,
    }: {
      definitionId: string;
      payload: SetItemCustomFieldValueRequest;
    }) => customFieldsService.setItemValue(itemId, definitionId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.items.customFieldValues(itemId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.items.folderFieldValuesAll() });
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });
}
