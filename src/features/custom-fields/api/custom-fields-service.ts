import { apiClient } from "@/lib/api/client";
import type { PaginatedResult, PaginationParams } from "@/types/common";
import type {
  CreateCustomFieldDefinitionRequest,
  CustomFieldDefinition,
  FieldDependents,
  RestrictFieldResult,
  SetItemCustomFieldValueRequest,
  ItemCustomFieldValue,
  UpdateCustomFieldDetailsRequest,
  UpdateCustomFieldOptionsRequest,
} from "@/types/custom-field";

// Sem o cabeçalho o back devolve só os campos comuns, como antes.
const FIELD_ROLES_HEADERS = { "X-TaskFlow-Capabilities": "field-roles" };

export const customFieldsService = {
  async listByFolder(folderId: string, params?: PaginationParams) {
    const { data } = await apiClient.get<PaginatedResult<CustomFieldDefinition>>(
      `/folders/${folderId}/custom-fields`,
      { params, headers: FIELD_ROLES_HEADERS }
    );
    return data;
  },

  async create(folderId: string, payload: CreateCustomFieldDefinitionRequest) {
    const { data } = await apiClient.post<CustomFieldDefinition>(
      `/folders/${folderId}/custom-fields`,
      payload
    );
    return data;
  },

  async updateOptions(definitionId: string, payload: UpdateCustomFieldOptionsRequest) {
    const { data } = await apiClient.patch<CustomFieldDefinition>(
      `/custom-fields/${definitionId}/options`,
      payload
    );
    return data;
  },

  async updateDetails(definitionId: string, payload: UpdateCustomFieldDetailsRequest) {
    const { data } = await apiClient.patch<CustomFieldDefinition>(
      `/custom-fields/${definitionId}/details`,
      payload
    );
    return data;
  },

  async rename(definitionId: string, name: string) {
    const { data } = await apiClient.patch<CustomFieldDefinition>(
      `/custom-fields/${definitionId}/details`,
      { name }
    );
    return data;
  },

  async reorder(folderId: string, definitionIds: string[]) {
    await apiClient.put(`/folders/${folderId}/custom-fields/order`, { definitionIds });
  },

  async dependents(definitionId: string) {
    const { data } = await apiClient.get<FieldDependents>(
      `/custom-fields/${definitionId}/dependents`
    );
    return data;
  },

  // Campo com papel exige `confirm: true` (senão 409 FIELD_ROLE_REMOVAL_UNCONFIRMED).
  async archive(definitionId: string, opts?: { confirm?: boolean }) {
    const { data } = await apiClient.patch<CustomFieldDefinition>(
      `/custom-fields/${definitionId}/archive`,
      opts?.confirm ? { confirm: true } : undefined
    );
    return data;
  },

  async unarchive(definitionId: string) {
    const { data } = await apiClient.patch<CustomFieldDefinition>(
      `/custom-fields/${definitionId}/unarchive`
    );
    return data;
  },

  // Campos só do item (fase 4): sem o cabeçalho o back devolve lista vazia.
  async listItemFields(itemId: string) {
    const { data } = await apiClient.get<{ data: CustomFieldDefinition[] }>(
      `/items/${itemId}/custom-fields`,
      { headers: FIELD_ROLES_HEADERS }
    );
    return data;
  },

  async createItemField(itemId: string, payload: CreateCustomFieldDefinitionRequest) {
    const { data } = await apiClient.post<CustomFieldDefinition>(
      `/items/${itemId}/custom-fields`,
      payload,
      { headers: FIELD_ROLES_HEADERS }
    );
    return data;
  },

  // 409 CUSTOM_FIELD_NAME_TAKEN / CUSTOM_FIELD_PROMOTION_CONFLICT (sem `confirm`).
  async promoteField(definitionId: string, opts?: { confirm?: boolean }) {
    const { data } = await apiClient.post<CustomFieldDefinition>(
      `/custom-fields/${definitionId}/promote`,
      opts?.confirm ? { confirm: true } : {},
      { headers: FIELD_ROLES_HEADERS }
    );
    return data;
  },

  // 409 CUSTOM_FIELD_IN_USE quando uma visão salva usa o campo.
  async restrictField(definitionId: string, itemId: string) {
    const { data } = await apiClient.post<RestrictFieldResult>(
      `/custom-fields/${definitionId}/restrict`,
      { itemId },
      { headers: FIELD_ROLES_HEADERS }
    );
    return data;
  },

  async listItemValues(itemId: string, params?: PaginationParams) {
    const { data } = await apiClient.get<PaginatedResult<ItemCustomFieldValue>>(
      `/items/${itemId}/custom-field-values`,
      { params, headers: FIELD_ROLES_HEADERS }
    );
    return data;
  },

  /** Valores dos campos comuns da pasta para até 200 itens (sem paginação). */
  async listFolderItemsValues(folderId: string, itemIds: string[]) {
    const { data } = await apiClient.get<{ data: ItemCustomFieldValue[] }>(
      `/folders/${folderId}/custom-field-values`,
      { params: { itemIds: itemIds.join(",") } }
    );
    return data.data;
  },

  async setItemValue(
    itemId: string,
    definitionId: string,
    payload: SetItemCustomFieldValueRequest
  ) {
    const { data } = await apiClient.patch<ItemCustomFieldValue>(
      `/items/${itemId}/custom-field-values/${definitionId}`,
      payload
    );
    return data;
  },
};
