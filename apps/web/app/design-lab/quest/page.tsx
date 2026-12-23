import { Suspense } from "react";
import { assertDesignLab } from "../assert-design-lab";
import { QuestLab } from "./quest-lab";

type SearchParams = Promise<{ look?: string; state?: string }>;

async function Lab({ searchParams }: { searchParams: SearchParams }) {
  const { look, state } = await searchParams;
  return <QuestLab scrapbook={look === "scrapbook"} state={state} />;
}

// ?look=scrapbook shows the scrapbook look, and ?state= picks where it starts. No sign-in, and
// 404 in production.
export default function QuestPreviewPage({ searchParams }: { searchParams: SearchParams }) {
  assertDesignLab();
  return <Suspense fallback={null}><Lab searchParams={searchParams} /></Suspense>;
}
