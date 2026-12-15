import { Lock } from "lucide-react";
import type { Metadata } from "next";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { DEMO_LOCKED_MESSAGE, isDemoAccount } from "@/lib/demo";
import { getViewer } from "@/lib/viewer";
import { ChangePasswordForm } from "./change-password-form";

export const metadata: Metadata = { title: "Ganti Password · KPI Plus" };

export default async function ChangePasswordPage() {
  const { user } = await getViewer();
  return (
    <>
      <PageHeader title="Ganti password" description="Minimal 8 karakter, berisi huruf dan angka." />
      {isDemoAccount(user.email) ? (
        <EmptyState icon={Lock} title="Akun demo" description={DEMO_LOCKED_MESSAGE} />
      ) : (
        <Card className="max-w-md">
          <CardContent>
            <ChangePasswordForm />
          </CardContent>
        </Card>
      )}
    </>
  );
}
