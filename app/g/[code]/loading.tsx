import { LogoMark, Screen } from "@/app/_components/ui";

/** The claim screen is dark; keep the loading state dark too, so it doesn't flash light. */
export default function Loading() {
  return (
    <Screen dark>
      <div role="status" aria-label="Loading your gift" className="flex flex-1 flex-col items-center justify-center gap-4">
        <span className="motion-safe:animate-bounce">
          <LogoMark size={48} />
        </span>
        <p className="m-0 text-sm text-dark-secondary">Finding your gift…</p>
      </div>
    </Screen>
  );
}
