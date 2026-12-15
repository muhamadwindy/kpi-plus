"use client";

import { useActionState } from "react";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { forgotPasswordAction } from "../actions";

export function ForgotPasswordForm() {
  const [state, action, pending] = useActionState(forgotPasswordAction, {});
  if (state.success) {
    return (
      <p role="status" className="rounded-md bg-muted px-3 py-2 text-sm">
        {state.success}
      </p>
    );
  }
  return (
    <form action={action} className="grid gap-4">
      <FormField name="email" label="Email" type="email" autoComplete="email" required errors={state.fieldErrors?.email} />
      {state.error && (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      )}
      <Button type="submit" disabled={pending}>
        {pending ? "Memproses…" : "Kirim link"}
      </Button>
    </form>
  );
}
