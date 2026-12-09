"use client";

import * as React from "react";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAuth } from "@/lib/auth/auth-context";
import { useAssignableMembers } from "@/features/items/hooks/use-assignable-members";
import { OptionChip } from "@/features/custom-fields/components/option-chip";
import { getOptionColor } from "@/features/custom-fields/lib/option-colors";
import {
  numberBlurAction,
  personLabel,
  toInputText,
} from "@/features/custom-fields/lib/custom-field-input-value";
import type { CustomFieldDefinition, CustomFieldValue } from "@/types/custom-field";

interface ItemCustomFieldValueInputProps {
  folderId: string;
  definition: CustomFieldDefinition;
  value: CustomFieldValue;
  /** `onError` runs if the save fails, so the input can go back to the server value. */
  onSave: (value: CustomFieldValue, options?: { onError?: () => void }) => void;
  isSaving: boolean;
}

export function ItemCustomFieldValueInput({
  folderId,
  definition,
  value,
  onSave,
  isSaving,
}: ItemCustomFieldValueInputProps) {
  const { userId: currentUserId } = useAuth();
  const { userIds, names } = useAssignableMembers(folderId);
  // Parent keys this component by item+definition, so a fresh mount (and
  // thus a fresh initializer) happens whenever the underlying value's
  // identity should change — no effect needed to resync `text`.
  const [text, setText] = React.useState(toInputText(definition.type, value));

  const serverText = toInputText(definition.type, value);
  // Clearing sends null; if the PATCH fails the server still holds `value`, so
  // put the input back instead of leaving it empty and out of sync.
  const save = (next: CustomFieldValue) =>
    onSave(next, { onError: () => setText(serverText) });

  switch (definition.type) {
    case "TEXT":
      return (
        <Input
          value={text}
          disabled={isSaving}
          onChange={(e) => setText(e.target.value)}
          onBlur={() => {
            if (text !== serverText) save(text === "" ? null : text);
          }}
        />
      );

    case "NUMBER":
      return (
        <Input
          type="number"
          value={text}
          disabled={isSaving}
          onChange={(e) => setText(e.target.value)}
          onBlur={(e) => {
            const action = numberBlurAction(text, e.currentTarget.validity.badInput, value);
            if (action.kind === "restore") {
              // O texto inválido vive só no DOM (o estado já é ""): limpa os dois.
              e.currentTarget.value = serverText;
              setText(serverText);
            }
            else if (action.kind === "save") save(action.value);
          }}
        />
      );

    case "DATE":
      return (
        <Input
          type="date"
          value={text}
          disabled={isSaving}
          onChange={(e) => {
            setText(e.target.value);
            save(e.target.value || null);
          }}
        />
      );

    case "SINGLE_SELECT":
      return (
        <Select
          value={typeof value === "string" ? value : undefined}
          disabled={isSaving}
          onValueChange={(v) => onSave(v)}
        >
          <SelectTrigger className="w-full">
            <SelectValue placeholder="Selecionar…" />
          </SelectTrigger>
          <SelectContent>
            {(definition.options ?? []).map((option) => (
              <SelectItem key={option} value={option}>
                <OptionChip label={option} color={getOptionColor(definition, option)} />
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      );

    case "MULTI_SELECT": {
      const selected = Array.isArray(value) ? value : [];
      return (
        <div className="flex flex-wrap gap-3">
          {(definition.options ?? []).map((option) => (
            <label key={option} className="flex items-center gap-1.5 text-sm">
              <Checkbox
                checked={selected.includes(option)}
                disabled={isSaving}
                onCheckedChange={(checked) => {
                  const next = checked
                    ? [...selected, option]
                    : selected.filter((v) => v !== option);
                  onSave(next);
                }}
              />
              <OptionChip label={option} color={getOptionColor(definition, option)} />
            </label>
          ))}
        </div>
      );
    }

    case "CHECKBOX":
      return (
        <Checkbox
          checked={Boolean(value)}
          disabled={isSaving}
          onCheckedChange={(checked) => onSave(Boolean(checked))}
        />
      );

    case "PEOPLE": {
      const selected = Array.isArray(value) ? value : [];
      return (
        <div className="flex flex-wrap gap-3">
          {userIds.map((userId) => (
            <label key={userId} className="flex items-center gap-1.5 text-sm">
              <Checkbox
                checked={selected.includes(userId)}
                disabled={isSaving}
                onCheckedChange={(checked) => {
                  const next = checked
                    ? [...selected, userId]
                    : selected.filter((v) => v !== userId);
                  onSave(next);
                }}
              />
              {personLabel(userId, currentUserId, names)}
            </label>
          ))}
        </div>
      );
    }

    default:
      return null;
  }
}
