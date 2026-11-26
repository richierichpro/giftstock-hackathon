"use client";

import { Mail } from "lucide-react";
import { useActionState } from "react";

import { SubmitButton } from "@/app/_components/client";

import { signInWithEmail, type EmailSignInState } from "./actions";

export function EmailForm({ next, dark = false }: { next: string; dark?: boolean }) {
  const [state, action] = useActionState<EmailSignInState, FormData>(signInWithEmail, {});
  if (state.sent) {
    return (
      <p role="status" className={`m-0 text-center text-[15px] leading-relaxed ${dark ? "text-dark-soft" : "text-secondary"}`}>
        Check <strong className={dark ? "text-dark-text" : "text-ink"}>{state.sent}</strong> for a sign-in link. Open it on
        this device.
      </p>
    );
  }
  return (
    <form action={action} className="flex flex-col gap-2.5">
      <input type="hidden" name="next" value={next} />
      <label htmlFor="email" className="sr-only">
        Email address
      </label>
      <input
        id="email"
        name="email"
        type="email"
        required
        autoComplete="email"
        inputMode="email"
        placeholder="you@example.com"
        aria-invalid={state.error ? true : undefined}
        aria-describedby={state.error ? "email-error" : undefined}
        className={`h-[52px] rounded-[14px] border px-4 text-base ${
          dark ? "border-dark-border bg-transparent text-dark-text placeholder:text-dark-secondary" : "border-input-border bg-card text-ink"
        }`}
      />
      {state.error ? (
        <p id="email-error" role="alert" className={`m-0 text-sm ${dark ? "text-marigold" : "text-ink"}`}>
          {state.error}
        </p>
      ) : null}
      <SubmitButton
        pendingText="Sending link…"
        className={`flex h-14 w-full items-center justify-center gap-2 rounded-2xl border text-base font-semibold disabled:opacity-60 ${
          dark ? "border-dark-border text-dark-text" : "border-input-border bg-card text-ink"
        }`}
      >
        <Mail size={18} aria-hidden="true" />
        Continue with email
      </SubmitButton>
    </form>
  );
}
