import type { Metadata } from "next";
import { LarperOsPageShell } from "@/components/larper-os/page-shell";
import { SharedQuestView } from "@/components/quest/shared-quest";

export const metadata: Metadata = { title: "A quest for you · Larper", robots: { index: false, follow: false } };

// Where "copy link" on a quest points. Public: no sign-in and no API call.
export default function SharedQuestPage() {
  return (
    <LarperOsPageShell title="a quest for you">
      <SharedQuestView />
    </LarperOsPageShell>
  );
}
