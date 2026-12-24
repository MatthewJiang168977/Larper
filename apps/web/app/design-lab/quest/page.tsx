import { Suspense } from "react";
import { assertDesignLab } from "../assert-design-lab";
import { QuestLab } from "./quest-lab";

type SearchParams = Promise<{ look?: string; state?: string; time?: string }>;

async function Lab({ searchParams }: { searchParams: SearchParams }) {
  const { look, state, time } = await searchParams;
  return <QuestLab scrapbook={look === "scrapbook"} state={state} time={time} />;
}

// ?look=scrapbook shows the scrapbook look, ?state= picks where it starts, and ?time=night
// the time of day on its map. No sign-in, and
// 404 in production.
export default function QuestPreviewPage({ searchParams }: { searchParams: SearchParams }) {
  assertDesignLab();
  return <Suspense fallback={null}><Lab searchParams={searchParams} /></Suspense>;
}
