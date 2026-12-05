"use client";

import * as React from "react";
import { useFolderFieldRoles } from "@/features/custom-fields/hooks/use-custom-fields";
import { hasRole, withoutAbsentRoleFilters } from "@/lib/field-roles";
import {
  countActiveFilters,
  EMPTY_ITEM_FILTERS,
  type ItemFilters,
} from "@/features/items/lib/item-filters";

// Filters are a working view over what's already loaded, not a preference:
// they reset on reload and are never persisted or shared.
export function useItemFilters(folderId: string) {
  const [stored, setFilters] = React.useState<ItemFilters>(EMPTY_ITEM_FILTERS);
  const { fields } = useFolderFieldRoles(folderId);
  // A filter on a role the folder no longer has is ignored (never queried or
  // counted); the stored state — and any saved view — stays untouched.
  const filters = React.useMemo(
    () => withoutAbsentRoleFilters(stored, (role) => hasRole(fields, role), EMPTY_ITEM_FILTERS),
    [stored, fields]
  );

  const patchFilters = React.useCallback((patch: Partial<ItemFilters>) => {
    setFilters((current) => ({ ...current, ...patch }));
  }, []);

  const resetFilters = React.useCallback(() => setFilters(EMPTY_ITEM_FILTERS), []);

  return {
    filters,
    patchFilters,
    resetFilters,
    activeCount: countActiveFilters(filters),
  };
}
