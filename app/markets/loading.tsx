import { Screen } from "@/app/_components/ui";

/** Shown the instant Markets (or an asset page) is tapped, while the server answers. */
export default function MarketsLoading() {
  return (
    <Screen>
      <div role="status" aria-label="Loading markets" className="flex flex-col gap-2 px-5 pt-5">
        <div className="flex h-11 items-center justify-between">
          <div className="h-7 w-32 rounded-lg bg-card-border motion-safe:animate-pulse" />
          <div className="h-11 w-11 rounded-full bg-card-border motion-safe:animate-pulse" />
        </div>
        <div className="mt-3 h-4 w-full rounded bg-card-border motion-safe:animate-pulse" />
        <div className="h-4 w-2/3 rounded bg-card-border motion-safe:animate-pulse" />
        <div className="mt-4 h-3 w-16 rounded bg-card-border motion-safe:animate-pulse" />
        <div className="flex flex-col divide-y divide-divider rounded-[18px] border border-card-border bg-card px-3.5">
          {Array.from({ length: 7 }, (_, i) => (
            <div key={i} className="flex min-h-[64px] items-center gap-3">
              <div className="h-10 w-10 flex-none rounded-full bg-card-border motion-safe:animate-pulse" />
              <div className="flex flex-1 flex-col gap-1.5">
                <div className="h-3.5 w-24 rounded bg-card-border motion-safe:animate-pulse" />
                <div className="h-3 w-16 rounded bg-card-border/70 motion-safe:animate-pulse" />
              </div>
              <div className="h-4 w-16 rounded bg-card-border motion-safe:animate-pulse" />
            </div>
          ))}
        </div>
      </div>
    </Screen>
  );
}
