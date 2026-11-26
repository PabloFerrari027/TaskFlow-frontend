"use client";

import * as React from "react";
import Link from "next/link";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { BookOpen, Building2, LayoutTemplate, Plus, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { useSelfIdentity } from "@/features/auth/hooks/use-current-user";
import { HomeStatTiles } from "@/features/home/components/home-stat-tiles";
import { HomeItemsByFolder } from "@/features/home/components/home-items-by-folder";
import { HomeRecentFolders } from "@/features/home/components/home-recent-folders";
import { AssistantPromptCard } from "@/features/assistant/components/assistant-prompt-card";
import { PendingApprovalsCard } from "@/features/approvals/components/pending-approvals-card";
import { MyRemindersCard } from "@/features/reminders/components/my-reminders-card";
import { useHomeStats } from "@/features/home/hooks/use-home-stats";
import { readCount } from "@/features/home/lib/home-queries";
import { CreateFolderDialog } from "@/features/folders/components/create-folder-dialog";
import { useFoldersQuery } from "@/features/folders/hooks/use-folders";
import { CreateWorkspaceDialog } from "@/features/workspaces/components/create-workspace-dialog";
import { useCurrentWorkspace } from "@/features/workspaces/context/current-workspace-context";
import { isImmersionEnabled, type CreationMethod } from "@/features/creation/lib/creation-methods";
import { useMyFeaturesQuery } from "@/features/feature-flags/hooks/use-my-features";
import { useAuth } from "@/lib/auth/auth-context";

function greetingFor(date: Date) {
  const hour = date.getHours();
  if (hour < 12) return "Bom dia";
  if (hour < 18) return "Boa tarde";
  return "Boa noite";
}

function todayLabel(date: Date) {
  const label = format(date, "EEEE, d 'de' MMMM", { locale: ptBR });
  return label.charAt(0).toUpperCase() + label.slice(1);
}

/** One line that tells the user what matters most right now. */
function nudge(open: number, overdue: number, dueSoon: number) {
  if (overdue > 0) {
    return overdue === 1
      ? "Você tem 1 item atrasado. Que tal começar por ele?"
      : `Você tem ${overdue} itens atrasados. Que tal começar por eles?`;
  }
  if (dueSoon > 0) {
    return dueSoon === 1
      ? "Tudo em dia! 1 item vence nesta semana."
      : `Tudo em dia! ${dueSoon} itens vencem nesta semana.`;
  }
  if (open > 0) return "Tudo em dia. Continue assim!";
  return "Nada pendente com você por enquanto.";
}

export default function HomePage() {
  const { workspace, workspaceId, isLoading: workspaceLoading } = useCurrentWorkspace();
  const { userId } = useAuth();
  const { name } = useSelfIdentity();
  const [createOpen, setCreateOpen] = React.useState(false);
  const [createWorkspaceOpen, setCreateWorkspaceOpen] = React.useState(false);
  const [initialMethod, setInitialMethod] = React.useState<CreationMethod | undefined>();
  const foldersQuery = useFoldersQuery(workspaceId);
  const stats = useHomeStats(workspaceId, userId);

  // The flags only matter for the empty state's "Montar com a IA" button.
  const isEmpty = !workspaceLoading && !workspace;
  const featuresQuery = useMyFeaturesQuery(null, { enabled: isEmpty });
  // Same reading as the dialog: only a successful answer counts.
  const features = featuresQuery.status === "success" ? featuresQuery.data : undefined;

  const now = new Date();
  const firstName = name?.split(/\s+/)[0];
  const title = firstName ? `${greetingFor(now)}, ${firstName}` : greetingFor(now);
  const statsReady = !stats.open.isPending && !stats.overdue.isPending && !stats.dueSoon.isPending;
  const description = statsReady
    ? `${todayLabel(now)} · ${nudge(
        readCount(stats.open.data),
        readCount(stats.overdue.data),
        readCount(stats.dueSoon.data)
      )}`
    : todayLabel(now);

  if (isEmpty) {
    return (
      <div className="space-y-8">
        <PageHeader title={title} description={todayLabel(now)} />
        <EmptyState
          icon={<Building2 className="size-6" />}
          title="Vamos começar criando um espaço"
          description="Um espaço reúne suas pastas, itens e as pessoas com quem você divide: da casa, do trabalho ou da equipe."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button
                onClick={() => {
                  setInitialMethod(undefined);
                  setCreateWorkspaceOpen(true);
                }}
              >
                <Plus /> Criar espaço
              </Button>
              {isImmersionEnabled(features, "workspace") ? (
                <Button
                  variant="outline"
                  onClick={() => {
                    setInitialMethod("immersion");
                    setCreateWorkspaceOpen(true);
                  }}
                >
                  <Sparkles /> Montar com a IA
                </Button>
              ) : null}
            </div>
          }
        />
        <CreateWorkspaceDialog
          open={createWorkspaceOpen}
          onOpenChange={setCreateWorkspaceOpen}
          initialMethod={initialMethod}
        />
      </div>
    );
  }

  const folders = foldersQuery.data?.data ?? [];

  return (
    <div className="space-y-8">
      <PageHeader
        title={title}
        description={description}
        actions={
          workspaceId ? (
            <Button onClick={() => setCreateOpen(true)}>
              <Plus /> Nova pasta
            </Button>
          ) : null
        }
      />

      <AssistantPromptCard />

      <HomeStatTiles
        progress={stats.progress}
        open={stats.open}
        overdue={stats.overdue}
        dueSoon={stats.dueSoon}
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <PendingApprovalsCard />
          <HomeItemsByFolder
            openByFolder={stats.openByFolder}
            overdueByFolder={stats.overdueByFolder}
            folders={folders}
          />
        </div>
        <div className="space-y-6">
          <MyRemindersCard />
          <HomeRecentFolders
            folders={folders}
            isLoading={workspaceLoading || foldersQuery.isLoading}
          />
          <Card>
            <CardHeader>
              <CardTitle>Atalhos</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-1">
              <ShortcutLink href="/templates" icon={<LayoutTemplate />}>
                Começar de um modelo
              </ShortcutLink>
              <ShortcutLink href="/tutorial" icon={<BookOpen />}>
                Aprender a usar o TaskFlow
              </ShortcutLink>
            </CardContent>
          </Card>
        </div>
      </div>

      {workspaceId ? (
        <CreateFolderDialog workspaceId={workspaceId} open={createOpen} onOpenChange={setCreateOpen} />
      ) : null}
    </div>
  );
}

function ShortcutLink({
  href,
  icon,
  children,
}: {
  href: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-2 text-sm font-medium transition-colors hover:bg-muted/60 [&_svg]:size-4 [&_svg]:text-primary"
    >
      {icon}
      {children}
    </Link>
  );
}
