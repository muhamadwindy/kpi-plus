"use client";

import { useActionState } from "react";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { changePasswordAction } from "../../../(auth)/actions";

export function ChangePasswordForm() {
  const [state, action, pending] = useActionState(changePasswordAction, {});
  const errors = state.fieldErrors;
  return (
    <form action={action} className="grid gap-4">
      <FormField
        name="currentPassword"
        label="Password lama"
        type="password"
        autoComplete="current-password"
        required
        errors={errors?.currentPassword}
      />
      <FormField
        name="newPassword"
        label="Password baru"
        type="password"
        autoComplete="new-password"
        required
        errors={errors?.newPassword}
      />
      <FormField
        name="confirmPassword"
        label="Ulangi password baru"
        type="password"
        autoComplete="new-password"
        required
        errors={errors?.confirmPassword}
      />
      {state.error && (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      )}
      {state.success && (
        <p role="status" className="text-sm text-primary">
          {state.success}
        </p>
      )}
      <Button type="submit" disabled={pending} className="justify-self-start">
        {pending ? "Menyimpan…" : "Simpan password"}
      </Button>
    </form>
  );
}
