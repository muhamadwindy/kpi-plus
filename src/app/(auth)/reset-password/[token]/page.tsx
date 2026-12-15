import type { Metadata } from "next";
import { Suspense } from "react";
import { ResetPasswordForm } from "./reset-password-form";

export const metadata: Metadata = { title: "Password Baru · KPI Plus" };

async function Form({ params }: { params: PageProps<"/reset-password/[token]">["params"] }) {
  const { token } = await params;
  return <ResetPasswordForm token={token} />;
}

export default function ResetPasswordPage({ params }: PageProps<"/reset-password/[token]">) {
  return (
    <main className="flex min-h-full flex-1 items-center justify-center p-6">
      <div className="w-full max-w-sm">
        <h1 className="text-2xl font-semibold">Buat password baru</h1>
        <p className="mt-1 mb-6 text-sm text-muted-foreground">Minimal 8 karakter, berisi huruf dan angka.</p>
        <Suspense>
          <Form params={params} />
        </Suspense>
      </div>
    </main>
  );
}
