import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { ChangePasswordForm } from "./change-password-form";

export const metadata: Metadata = { title: "Ganti Password · KPI Plus" };

export default function ChangePasswordPage() {
  return (
    <>
      <PageHeader title="Ganti password" description="Minimal 8 karakter, berisi huruf dan angka." />
      <Card className="max-w-md">
        <CardContent>
          <ChangePasswordForm />
        </CardContent>
      </Card>
    </>
  );
}
