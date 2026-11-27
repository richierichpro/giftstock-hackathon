import { ButtonLink, LogoMark, Screen } from "@/app/_components/ui";

export default function NotFound() {
  return (
    <Screen>
      <header className="px-5 pt-5">
        <LogoMark />
      </header>
      <section className="gs-in flex flex-1 flex-col justify-center gap-3 px-5">
        <h1 className="m-0 font-display text-[34px] leading-[1.05] font-bold tracking-[-0.03em]">Nothing here</h1>
        <p className="m-0 text-base leading-normal text-secondary">
          This page doesn&rsquo;t exist. If someone sent you a gift link, check you copied all of it.
        </p>
      </section>
      <div className="px-5 pb-7">
        <ButtonLink href="/">Go home</ButtonLink>
      </div>
    </Screen>
  );
}
