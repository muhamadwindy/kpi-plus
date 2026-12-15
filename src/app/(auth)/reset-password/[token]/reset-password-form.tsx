"use client";

import Link from "next/link";
import { useActionState } from "react";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { resetPasswordAction } from "../../actions";

export function ResetPasswordForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState(resetPasswordAction, {});
  if (state.success) {
    return (
      <div className="grid gap-4">
        <p role="status" className="rounded-md bg-muted px-3 py-2 text-sm">
          {state.success}
        </p>
        <Button asChild>
          <Link href="/login">Masuk</Link>
        </Button>
      </div>
    );
  }
  return (
    <form action={action} className="grid gap-4">
      <input type="hidden" name="token" value={token} />
      <FormField
        name="newPassword"
        label="Password baru"
        type="password"
        autoComplete="new-password"
        required
        errors={state.fieldErrors?.newPassword}
      />
      <FormField
        name="confirmPassword"
        label="Ulangi password baru"
        type="password"
        autoComplete="new-password"
        required
        errors={state.fieldErrors?.confirmPassword}
      />
      {state.error && (
        <p role="alert" className="text-sm text-destructive">
          {state.error}{" "}
          <Link href="/forgot-password" className="underline underline-offset-2">
            Minta link baru
          </Link>
        </p>
      )}
      <Button type="submit" disabled={pending}>
        {pending ? "Memproses…" : "Simpan password"}
      </Button>
    </form>
  );
}
