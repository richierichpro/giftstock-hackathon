"use client"; // Error boundaries must be Client Components.

import Link from "next/link";
import { useEffect } from "react";

import { buttonClass, LogoMark, Screen } from "@/app/_components/ui";

/** Any unexpected error on a screen. No details are shown (they could be sensitive); the server logs them. */
export default function ErrorScreen({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  const ref = error instanceof Error && "digest" in error ? String((error as Error & { digest?: string }).digest ?? "") : "";
  return (
    <Screen>
      <header className="px-5 pt-5">
        <LogoMark />
      </header>
      <section className="gs-in flex flex-1 flex-col justify-center gap-3 px-5">
        <h1 className="m-0 font-display text-[34px] leading-[1.05] font-bold tracking-[-0.03em]">Something went wrong</h1>
        <p className="m-0 text-base leading-normal text-secondary">
          This screen didn&rsquo;t load. Nothing is lost: if you were sending or opening a gift, open it again and it carries
          on from where it stopped.
        </p>
        {ref ? <p className="m-0 text-xs text-muted">Reference: {ref}</p> : null}
      </section>
      <div className="flex flex-col gap-2.5 px-5 pb-7">
        <button
          type="button"
          onClick={() => {
            // A form opened before a new deploy points at code that no longer exists; only a full
            // reload fixes that. A real reload also covers every other temporary failure.
            if (typeof window !== "undefined") window.location.reload();
            else retry();
          }}
          className={buttonClass.primary}
        >
          Try again
        </button>
        <Link href="/" className={buttonClass.secondary}>
          Go home
        </Link>
      </div>
    </Screen>
  );
}
