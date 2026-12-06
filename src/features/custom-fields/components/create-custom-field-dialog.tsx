"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useFieldArray, useWatch } from "react-hook-form";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  CUSTOM_FIELD_TYPES,
  CUSTOM_FIELD_TYPE_LABEL,
  createCustomFieldSchema,
  sanitizeOptions,
  type CreateCustomFieldFormValues,
} from "@/features/custom-fields/schemas";
import { useCreateCustomFieldMutation } from "@/features/custom-fields/hooks/use-custom-fields";
import type { CreateCustomFieldDefinitionRequest } from "@/types/custom-field";
import { OptionColorPicker } from "@/features/custom-fields/components/option-color-picker";
import {
  buildOptionColors,
  suggestOptionColor,
} from "@/features/custom-fields/lib/option-colors";

interface CreateCustomFieldDialogProps {
  folderId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CreateCustomFieldDialog({
  folderId,
  open,
  onOpenChange,
}: CreateCustomFieldDialogProps) {
  const createMutation = useCreateCustomFieldMutation(folderId);
  return (
    <CustomFieldFormDialog
      title="Novo campo personalizado"
      open={open}
      onOpenChange={onOpenChange}
      isPending={createMutation.isPending}
      onSubmit={(payload, onDone) => createMutation.mutate(payload, { onSuccess: onDone })}
    />
  );
}

interface CustomFieldFormDialogProps {
  title: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isPending: boolean;
  /** Recebe o campo pronto; `onDone` fecha e limpa o formulário após salvar. */
  onSubmit: (payload: CreateCustomFieldDefinitionRequest, onDone: () => void) => void;
}

// Formulário de nome, tipo e opções (com cores), sem valor padrão — usado na
// aba Campos e no "+ Campo neste item".
export function CustomFieldFormDialog({
  title,
  open,
  onOpenChange,
  isPending,
  onSubmit: submit,
}: CustomFieldFormDialogProps) {
  const form = useForm<CreateCustomFieldFormValues>({
    resolver: zodResolver(createCustomFieldSchema),
    defaultValues: {
      name: "",
      type: "TEXT",
      options: [{ value: "", color: suggestOptionColor(0) }],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "options",
  });

  const type = useWatch({ control: form.control, name: "type" });
  const needsOptions = type === "SINGLE_SELECT" || type === "MULTI_SELECT";

  function onSubmit(values: CreateCustomFieldFormValues) {
    submit(
      {
        name: values.name,
        type: values.type,
        options: needsOptions ? sanitizeOptions(values.options) : undefined,
        optionColors: needsOptions ? buildOptionColors(values.options ?? []) : undefined,
      },
      () => {
        form.reset();
        onOpenChange(false);
      }
    );
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) form.reset();
        onOpenChange(next);
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Nome</FormLabel>
                  <FormControl>
                    <Input placeholder="Prioridade" autoFocus {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="type"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Tipo</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {CUSTOM_FIELD_TYPES.map((t) => (
                        <SelectItem key={t} value={t}>
                          {CUSTOM_FIELD_TYPE_LABEL[t]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            {needsOptions ? (
              <div className="space-y-2">
                <Label>Opções</Label>
                <div className="space-y-2">
                  {fields.map((optionField, index) => (
                    <FormField
                      key={optionField.id}
                      control={form.control}
                      name={`options.${index}.value`}
                      render={({ field }) => (
                        <FormItem>
                          <div className="flex items-center gap-2">
                            <FormField
                              control={form.control}
                              name={`options.${index}.color`}
                              render={({ field: colorField }) => (
                                <OptionColorPicker
                                  value={colorField.value ?? null}
                                  onChange={colorField.onChange}
                                />
                              )}
                            />
                            <FormControl>
                              <Input placeholder={`Opção ${index + 1}`} {...field} />
                            </FormControl>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-xs"
                              disabled={fields.length === 1}
                              onClick={() => remove(index)}
                            >
                              <X />
                            </Button>
                          </div>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  ))}
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => append({ value: "", color: suggestOptionColor(fields.length) })}
                >
                  <Plus /> Adicionar opção
                </Button>
                {form.formState.errors.options?.root ? (
                  <p className="text-sm text-destructive">
                    {form.formState.errors.options.root.message}
                  </p>
                ) : null}
              </div>
            ) : null}

            <DialogFooter>
              <Button type="submit" disabled={isPending} loading={isPending}>
                Criar campo
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
