"use client";

import Link from "next/link";
import { useActionState, useEffect } from "react";
import { DEMO_EMAIL_KEY, fillLoginEmail } from "@/components/demo-picker";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { loginAction } from "../actions";

export function LoginForm() {
  const [state, action, pending] = useActionState(loginAction, {});

  // Email demo yang dipilih di landing.
  useEffect(() => {
    const email = sessionStorage.getItem(DEMO_EMAIL_KEY);
    if (!email) return;
    sessionStorage.removeItem(DEMO_EMAIL_KEY);
    fillLoginEmail(email);
  }, []);
  return (
    <form action={action} className="grid gap-4">
      <FormField name="email" label="Email" type="email" autoComplete="email" required errors={state.fieldErrors?.email} />
      <FormField
        name="password"
        label="Password"
        type="password"
        autoComplete="current-password"
        required
        errors={state.fieldErrors?.password}
      />
      {state.error && (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      )}
      <Button type="submit" disabled={pending}>
        {pending ? "Memproses…" : "Masuk"}
      </Button>
      <Link href="/forgot-password" className="justify-self-start text-sm text-primary underline-offset-2 hover:underline">
        Lupa password?
      </Link>
    </form>
  );
}
