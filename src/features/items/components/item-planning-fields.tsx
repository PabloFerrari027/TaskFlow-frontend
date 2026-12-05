"use client";

import * as React from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { fromDateInputValue, toDateInputValue } from "@/lib/format";
import { useUpdateItemMutation } from "@/features/items/hooks/use-items";
import type { Item } from "@/types/item";

/** Start date (optional, clearable). `maxDate` (the due date) only applies when the folder has that field. */
export function ItemStartDateField({
  item,
  maxDate,
}: {
  item: Pick<Item, "id" | "startDate">;
  maxDate?: string | null;
}) {
  const updateMutation = useUpdateItemMutation(item.id);
  const maxStart = maxDate ? toDateInputValue(maxDate) : undefined;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-1">
        <Input
          type="date"
          value={toDateInputValue(item.startDate)}
          max={maxStart}
          disabled={updateMutation.isPending}
          onChange={(e) => {
            if (!e.target.value) return;
            updateMutation.mutate({ startDate: fromDateInputValue(e.target.value) });
          }}
        />
        {item.startDate ? (
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Tirar a data de início"
            title="Tirar a data de início"
            disabled={updateMutation.isPending}
            onClick={() => updateMutation.mutate({ startDate: null })}
          >
            <X />
          </Button>
        ) : null}
      </div>
      <p className="text-xs text-muted-foreground">
        Opcional. Com início e prazo, o item aparece como uma barra no Cronograma.
      </p>
    </div>
  );
}

/** The milestone switch. */
export function ItemMilestoneField({
  item,
  label,
}: {
  item: Pick<Item, "id" | "isMilestone">;
  label: string;
}) {
  const updateMutation = useUpdateItemMutation(item.id);

  return (
    <label className="flex items-center justify-between gap-3">
      <span className="text-xs text-muted-foreground">
        Um ponto importante, como uma entrega ou aprovação — não um período de trabalho.
      </span>
      <Switch
        checked={item.isMilestone}
        disabled={updateMutation.isPending}
        onCheckedChange={(isMilestone) => updateMutation.mutate({ isMilestone })}
        aria-label={label}
      />
    </label>
  );
}

function toParts(minutes: number | null) {
  if (minutes === null) return { hours: "", mins: "" };
  return { hours: String(Math.floor(minutes / 60)), mins: String(minutes % 60) };
}

/** How long it should take (hours + minutes). */
export function ItemEstimateField({
  item,
  label = "Tempo estimado",
}: {
  item: Pick<Item, "id" | "estimateMinutes">;
  label?: string;
}) {
  const updateMutation = useUpdateItemMutation(item.id);
  const [parts, setParts] = React.useState(() => toParts(item.estimateMinutes));

  function saveEstimate(next = parts) {
    const hours = Number(next.hours || 0);
    const mins = Number(next.mins || 0);
    if (!Number.isFinite(hours) || !Number.isFinite(mins) || hours < 0 || mins < 0) return;
    const total = next.hours === "" && next.mins === "" ? null : Math.round(hours * 60 + mins);
    if (total === item.estimateMinutes) return;
    updateMutation.mutate({ estimateMinutes: total });
  }

  return (
    <div className="flex items-center gap-2">
      <Input
        type="number"
        min={0}
        inputMode="numeric"
        className="w-20"
        aria-label={`${label}: horas`}
        value={parts.hours}
        onChange={(e) => setParts((p) => ({ ...p, hours: e.target.value }))}
        onBlur={() => saveEstimate()}
      />
      <span className="text-sm text-muted-foreground">h</span>
      <Input
        type="number"
        min={0}
        max={59}
        inputMode="numeric"
        className="w-20"
        aria-label={`${label}: minutos`}
        value={parts.mins}
        onChange={(e) => setParts((p) => ({ ...p, mins: e.target.value }))}
        onBlur={() => saveEstimate()}
      />
      <span className="text-sm text-muted-foreground">min</span>
    </div>
  );
}

/** Effort points, for teams that size items in points. */
export function ItemStoryPointsField({
  item,
  label = "Pontos de esforço",
}: {
  item: Pick<Item, "id" | "storyPoints">;
  label?: string;
}) {
  const updateMutation = useUpdateItemMutation(item.id);
  const [points, setPoints] = React.useState(item.storyPoints?.toString() ?? "");

  function savePoints() {
    const value = points.trim() === "" ? null : Number(points.replace(",", "."));
    if (value !== null && (!Number.isFinite(value) || value < 0)) {
      setPoints(item.storyPoints?.toString() ?? "");
      return;
    }
    if (value === item.storyPoints) return;
    updateMutation.mutate({ storyPoints: value });
  }

  return (
    <div className="space-y-1.5">
      <Input
        type="text"
        inputMode="decimal"
        className="w-24"
        placeholder="—"
        aria-label={label}
        value={points}
        onChange={(e) => setPoints(e.target.value)}
        onBlur={savePoints}
      />
      <p className="text-xs text-muted-foreground">
        Opcional — para equipes que medem o tamanho dos itens em pontos.
      </p>
    </div>
  );
}
