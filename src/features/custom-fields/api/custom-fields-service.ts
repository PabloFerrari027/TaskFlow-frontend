import { apiClient } from "@/lib/api/client";
import type { PaginatedResult, PaginationParams } from "@/types/common";
import type {
  CreateCustomFieldDefinitionRequest,
  CustomFieldDefinition,
  FieldDependents,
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

  async listItemValues(itemId: string, params?: PaginationParams) {
    const { data } = await apiClient.get<PaginatedResult<ItemCustomFieldValue>>(
      `/items/${itemId}/custom-field-values`,
      { params, headers: FIELD_ROLES_HEADERS }
    );
    return data;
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
