"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { AuthShell } from "@/features/auth/components/auth-shell";
import { VerifyForm } from "@/features/auth/components/verify-form";
import { readPendingLoginEmail } from "@/features/auth/lib/pending-login";
import { RequireGuest } from "@/features/auth/components/require-guest";

export function VerifyPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const challengeId = searchParams.get("challengeId");
  // O e-mail vem do sessionStorage (passo da senha), não da URL. Sem ele
  // (aba nova, storage limpo) não há como reenviar o código: volta ao login.
  const [email, setEmail] = React.useState<string | null | undefined>(undefined);

  React.useEffect(() => {
    Promise.resolve().then(() => setEmail(readPendingLoginEmail()));
  }, []);

  const missing = !challengeId || email === null;

  React.useEffect(() => {
    if (missing) {
      router.replace("/login");
    }
  }, [missing, router]);

  if (!challengeId || !email) return null;

  return (
    <RequireGuest>
      <AuthShell
        title="Verifique seu e-mail"
        description={
          email
            ? `Enviamos um código de 6 dígitos para ${email}.`
            : "Enviamos um código de 6 dígitos para o seu e-mail."
        }
        footer={
          <Link
            href="/login"
            className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
          >
            <ArrowLeft className="size-3.5" />
            Voltar ao login
          </Link>
        }
      >
        <VerifyForm challengeId={challengeId} />
      </AuthShell>
    </RequireGuest>
  );
}
