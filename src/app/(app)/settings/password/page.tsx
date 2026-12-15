import type { Metadata } from "next";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ChangePasswordForm } from "./change-password-form";

export const metadata: Metadata = { title: "Ganti Password · KPI Plus" };

export default function ChangePasswordPage() {
  return (
    <Card className="max-w-md">
      <CardHeader>
        <CardTitle>Ganti password</CardTitle>
        <CardDescription>Minimal 8 karakter, berisi huruf dan angka.</CardDescription>
      </CardHeader>
      <CardContent>
        <ChangePasswordForm />
      </CardContent>
    </Card>
  );
}
