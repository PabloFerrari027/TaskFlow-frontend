import * as React from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { COVERAGE_TOPICS } from "@/features/immersions/lib/immersion-flow";
import type { ImmersionCoverage as Coverage } from "@/types/immersion";

export function ImmersionCoverage({ coverage }: { coverage: Coverage }): React.JSX.Element {
  return (
    <ul className="flex flex-wrap gap-x-3 gap-y-1 text-xs">
      {COVERAGE_TOPICS.map(({ key, label }) => {
        const covered = coverage[key];
        return (
          <li
            key={key}
            className={cn(
              "flex items-center gap-1",
              covered ? "text-foreground" : "text-muted-foreground"
            )}
          >
            {covered ? (
              <Check aria-hidden className="size-3 text-primary" />
            ) : (
              <span aria-hidden className="size-1.5 rounded-full bg-muted-foreground/40" />
            )}
            {label}
            <span className="sr-only">{covered ? "coberto" : "ainda não"}</span>
          </li>
        );
      })}
    </ul>
  );
}
