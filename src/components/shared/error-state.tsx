"use client";

import { AlertTriangle, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getErrorMessage } from "@/lib/errors";
import { cn } from "@/lib/utils";

interface ErrorStateProps {
  error?: unknown;
  title?: string;
  onRetry?: () => void;
  className?: string;
}

export function ErrorState({ error, title, onRetry, className }: ErrorStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-xl border border-dashed border-destructive/30 bg-destructive/5 px-6 py-14 text-center",
        className
      )}
    >
      <div className="mb-4 flex size-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
        <AlertTriangle className="size-5" />
      </div>
      <h3 className="text-sm font-medium text-foreground">
        {title ?? "Não foi possível carregar os dados"}
      </h3>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">
        {error ? getErrorMessage(error) : "Tente novamente em instantes."}
      </p>
      {onRetry ? (
        <Button type="button" variant="outline" size="sm" className="mt-5" onClick={onRetry}>
          <RotateCw />
          Tentar novamente
        </Button>
      ) : null}
    </div>
  );
}
