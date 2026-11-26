import { SubmitButton } from "@/app/_components/client";

import { signInWithGoogle } from "./actions";
import { EmailForm } from "./email-form";

/** Google + email sign-in buttons. Used on /signin and on the dark claim screen. */
export function SignInOptions({ next, dark = false }: { next: string; dark?: boolean }) {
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
