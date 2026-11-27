import { Screen } from "@/app/_components/ui";

/** Shown the instant an asset is tapped: its header, price and chart shapes. */
export default function AssetLoading() {
  return (
    <Screen>
      <div role="status" aria-label="Loading price" className="flex flex-col gap-5 px-5 pt-5">
        <div className="h-11 w-11 rounded-full bg-card-border/60 motion-safe:animate-pulse" />
        <div className="flex items-center gap-3.5">
          <div className="h-[52px] w-[52px] rounded-full bg-card-border motion-safe:animate-pulse" />
          <div className="flex flex-col gap-2">
            <div className="h-5 w-28 rounded bg-card-border motion-safe:animate-pulse" />
            <div className="h-3 w-40 rounded bg-card-border/70 motion-safe:animate-pulse" />
          </div>
        </div>
        <div className="flex flex-col gap-2">
          <div className="h-11 w-48 rounded-lg bg-card-border motion-safe:animate-pulse" />
          <div className="h-4 w-36 rounded bg-card-border/70 motion-safe:animate-pulse" />
        </div>
        <div className="h-[232px] rounded-[18px] bg-card-border/50 motion-safe:animate-pulse" />
        <div className="h-11 rounded-full bg-card-border/60 motion-safe:animate-pulse" />
      </div>
    </Screen>
  );
}
