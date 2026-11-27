import type { Metadata } from "next";

import { DemoExperience } from "./demo";

export const metadata: Metadata = {
  title: "Demo",
  description: "Watch a GiftStock gift travel from sender to friend, with pretend money. Nothing is bought.",
};

/** Demo mode: pretend money, no sign-in, no calls to True Markets. Everything runs in the browser. */
export default function DemoPage() {
  return <DemoExperience />;
}
