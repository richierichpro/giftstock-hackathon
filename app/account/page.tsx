import { ChevronRight, LogOut } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { SubmitButton } from "@/app/_components/client";
import { BottomNav, TopBar } from "@/app/_components/nav";
import { buttonClass, Screen, stagger } from "@/app/_components/ui";
import { signOutAction } from "@/app/signin/actions";
import { requireUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Account" };

export default async function AccountPage() {
  const user = await requireUser("/account");
  const links = [
    { href: "/gifts", label: "Gifts you sent" },
    { href: "/add-money", label: "Add money" },
    { href: "/proof", label: "Proof of real trades" },
  ];
  return (
    <Screen>
      <TopBar title="Account" />
      <section className="gs-in flex flex-col gap-1 px-5 pt-6">
        <p className="m-0 font-display text-[28px] font-bold tracking-[-0.02em]">{user.name}</p>
        {user.email ? <p className="m-0 text-[15px] text-secondary">{user.email}</p> : null}
      </section>
      <nav aria-label="Account" className="mx-5 mt-6 flex flex-col divide-y divide-divider rounded-[18px] border border-card-border bg-card px-4">
        {links.map((l) => (
          <Link key={l.href} href={l.href} className="flex min-h-[52px] items-center justify-between text-[15px] font-medium">
            {l.label}
            <ChevronRight size={18} aria-hidden="true" className="text-muted" />
          </Link>
        ))}
      </nav>
      <form action={signOutAction} className="gs-in px-5 pt-6 pb-6" style={stagger(2)}>
        <SubmitButton pendingText="Signing out…" className={buttonClass.secondary}>
          <LogOut size={18} aria-hidden="true" />
          Sign out
        </SubmitButton>
      </form>
      <BottomNav active="home" />
    </Screen>
  );
}
