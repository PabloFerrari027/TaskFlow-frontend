"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { useSimilarTemplatesQuery } from "@/features/immersions/hooks/use-immersions";

const MAX_SHOWN = 3;
const MAX_NAMES = 4;

function summarize(label: string, names: string[]): string | null {
  if (names.length === 0) return null;
  const shown = names.slice(0, MAX_NAMES).join(", ");
  const extra = names.length > MAX_NAMES ? ` e mais ${names.length - MAX_NAMES}` : "";
  return `${label}: ${shown}${extra}`;
}

export interface SimilarTemplatesProps {
  immersionId: string;
  onUseTemplate: () => void;
}

export function SimilarTemplates({ immersionId, onUseTemplate }: SimilarTemplatesProps): React.JSX.Element | null {
  const { data } = useSimilarTemplatesQuery(immersionId, true);
  const templates = (data ?? []).slice(0, MAX_SHOWN);
  if (templates.length === 0) return null;

  return (
    <section className="space-y-2" aria-labelledby="similar-templates-title">
      <h3 id="similar-templates-title" className="text-sm font-medium">
        Modelos prontos parecidos
      </h3>
      <ul className="grid gap-2 sm:grid-cols-3">
        {templates.map((template) => (
          <li key={template.id} className="flex flex-col gap-2 rounded-lg border border-border/60 p-3">
            <div className="min-w-0 flex-1 space-y-1">
              <p className="text-sm font-medium break-words">{template.name}</p>
              <p className="line-clamp-3 text-xs text-muted-foreground">{template.description}</p>
              {[summarize("Colunas", template.sectionNames), summarize("Status", template.statusNames)].map(
                (line) =>
                  line ? (
                    <p key={line} className="text-xs text-muted-foreground">
                      {line}
                    </p>
                  ) : null,
              )}
            </div>
            <Button type="button" variant="outline" size="sm" onClick={onUseTemplate}>
              Usar este modelo
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}
