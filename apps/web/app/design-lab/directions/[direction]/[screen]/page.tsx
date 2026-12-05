import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { type ReactNode, Suspense } from "react";
import { assertDesignLab } from "../../../assert-design-lab";
import { FieldGuideJournal, FieldGuideQuest, FieldGuideSignIn } from "../../field-guide";
import { DIRECTIONS, type Direction, type Phase } from "../../palettes";
import { PrintJournal, PrintQuest, PrintSignIn } from "../../print";
import { SignageJournal, SignageQuest, SignageSignIn } from "../../signage";

// Static comps of the three design directions. The layout above 404s them in production.

const SCREENS = ["quest", "quest-night", "sign-in", "journal"] as const;
type Screen = (typeof SCREENS)[number];

type Comps = {
  quest: (props: { phase: Phase }) => ReactNode;
  signIn: () => ReactNode;
  journal: () => ReactNode;
};

const COMPS: Record<Direction, Comps> = {
  signage: { quest: SignageQuest, signIn: SignageSignIn, journal: SignageJournal },
  print: { quest: PrintQuest, signIn: PrintSignIn, journal: PrintJournal },
  "field-guide": { quest: FieldGuideQuest, signIn: FieldGuideSignIn, journal: FieldGuideJournal },
};

type Params = Promise<{ direction: string; screen: string }>;

export function generateStaticParams() {
  return DIRECTIONS.flatMap((direction) => SCREENS.map((screen) => ({ direction, screen })));
}

export const metadata: Metadata = { title: "Design directions (comp)" };

// Reading params is runtime data, so it sits inside Suspense.
export default function DirectionCompPage({ params }: { params: Params }) {
  assertDesignLab();
  return <Suspense fallback={null}><DirectionComp params={params} /></Suspense>;
}

async function DirectionComp({ params }: { params: Params }) {
  const { direction, screen } = await params;
  if (!DIRECTIONS.includes(direction as Direction) || !SCREENS.includes(screen as Screen)) notFound();
  const comps = COMPS[direction as Direction];
  switch (screen as Screen) {
    case "quest":
      return <comps.quest phase="day" />;
    case "quest-night":
      return <comps.quest phase="night" />;
    case "sign-in":
      return <comps.signIn />;
    case "journal":
      return <comps.journal />;
  }
}
