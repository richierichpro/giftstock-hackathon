import { LogoMark, Screen } from "@/app/_components/ui";

/** Shown at once while a screen waits on True Markets or the database. Shapes match a typical screen. */
export default function Loading() {
  return (
    <Screen>
      <div role="status" aria-label="Loading" className="flex flex-1 flex-col gap-5 px-5 pt-5">
        <span className="motion-safe:animate-pulse">
          <LogoMark />
        </span>
        <div className="mt-4 h-9 w-3/4 rounded-xl bg-card-border motion-safe:animate-pulse" />
        <div className="h-[92px] rounded-[20px] border border-card-border bg-card motion-safe:animate-pulse" />
        <div className="grid grid-cols-2 gap-2.5">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-[72px] rounded-[18px] border border-card-border bg-card motion-safe:animate-pulse" />
          ))}
        </div>
      </div>
    </Screen>
  );
}
