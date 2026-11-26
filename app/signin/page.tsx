import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { TopBar } from "@/app/_components/nav";
import { LogoMark, Notice, Screen, stagger } from "@/app/_components/ui";
import { getSessionUser, safeNext } from "@/lib/auth";

import { SignInOptions } from "./options";

export const metadata: Metadata = { title: "Sign in" };

const ERRORS: Record<string, string> = {
  google: "Google sign-in didn't start. Try again.",
  link: "That sign-in link didn't work or has expired. Try again.",
  config: "Sign-in isn't set up yet.",
};

export default async function SignInPage(props: PageProps<"/signin">) {
  const params = await props.searchParams;
  const next = safeNext(typeof params.next === "string" ? params.next : "/");
  const error = typeof params.error === "string" ? ERRORS[params.error] : undefined;

  if (await getSessionUser()) redirect(next);

  return (
    <Screen>
      <TopBar back="/" />
      <section className="gs-in flex flex-col gap-3 px-5 pt-6">
        <LogoMark size={40} />
        <h1 className="m-0 font-display text-[34px] leading-[1.05] font-bold tracking-[-0.03em]">Sign in to GiftStock</h1>
        <p className="m-0 text-[15px] leading-normal text-secondary">
          We create your wallet the first time you sign in. No seed phrase, no app to install.
        </p>
      </section>
      <div className="gs-in mt-auto flex flex-col gap-4 px-5 pt-8 pb-7" style={stagger(3)}>
        {error ? <Notice tone="warn">{error}</Notice> : null}
        <SignInOptions next={next} />
      </div>
    </Screen>
  );
}
