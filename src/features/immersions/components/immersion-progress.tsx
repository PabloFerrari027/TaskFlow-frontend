"use client";

import * as React from "react";
import { InstantiationProgress } from "@/features/folder-templates/components/template-choices-fields";
import { useTemplateInstantiationQuery } from "@/features/folder-templates/hooks/use-folder-templates";
import type { Immersion } from "@/types/immersion";

function ApplyProgress({ session }: { session: Immersion }): React.JSX.Element {
  const workspaceId = session.workspaceId ?? session.result?.workspaceId ?? "";
  const { data } = useTemplateInstantiationQuery(workspaceId, session.instantiationId);

  if (!session.instantiationId) {
    return <InstantiationProgress label="Preparando…" done={0} total={0} />;
  }
  return (
    <InstantiationProgress
      label="Criando pasta…"
      done={data?.progressDone ?? 0}
      total={data?.progressTotal ?? 0}
    />
  );
}

export function ImmersionProgress({ session }: { session: Immersion }): React.JSX.Element {
  return (
    <div className="flex min-h-0 flex-1 flex-col justify-center px-6 py-10">
      {session.status === "APPLYING" ? (
        <ApplyProgress session={session} />
      ) : (
        <InstantiationProgress
          label="Desenhando as etapas…"
          done={session.progressDone}
          total={session.progressTotal}
        />
      )}
    </div>
  );
}
