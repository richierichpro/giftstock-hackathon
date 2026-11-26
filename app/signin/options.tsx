import { SubmitButton } from "@/app/_components/client";
import { isPracticeAuth, PRACTICE_USERS } from "@/lib/auth";

import { practiceSignIn, signInWithGoogle } from "./actions";
import { EmailForm } from "./email-form";

/**
 * Google + email sign-in buttons (or the two practice accounts when running locally without
 * Supabase). Used on /signin and on the dark claim screen.
 */
export function SignInOptions({ next, dark = false }: { next: string; dark?: boolean }) {
  if (isPracticeAuth()) {
    return (
      <div className="flex flex-col gap-2.5">
        {PRACTICE_USERS.map((u, i) => (
          <form key={u.id} action={practiceSignIn}>
            <input type="hidden" name="next" value={next} />
            <input type="hidden" name="user" value={u.id} />
            <SubmitButton
              pendingText="Signing in…"
              className={
                i === 0
                  ? `flex h-14 w-full items-center justify-center rounded-2xl text-base font-semibold ${dark ? "bg-marigold text-ink" : "bg-ink text-white"}`
                  : `flex h-14 w-full items-center justify-center rounded-2xl border text-base font-semibold ${dark ? "border-dark-border text-dark-text" : "border-input-border bg-card text-ink"}`
              }
            >
              Practice as {u.name.split(" ")[0]} ({u.role.toLowerCase()})
            </SubmitButton>
          </form>
        ))}
        <p className={`m-0 text-center text-[13px] ${dark ? "text-dark-secondary" : "text-muted"}`}>
          Practice accounts only exist on this computer. Google sign-in turns on when Supabase is set up.
        </p>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-2.5">
      <form action={signInWithGoogle}>
        <input type="hidden" name="next" value={next} />
        <SubmitButton
          pendingText="Opening Google…"
          className={`flex h-14 w-full items-center justify-center rounded-2xl text-base font-semibold ${dark ? "bg-marigold text-ink" : "bg-ink text-white"}`}
        >
          Continue with Google
        </SubmitButton>
      </form>
      <EmailForm next={next} dark={dark} />
    </div>
  );
}
