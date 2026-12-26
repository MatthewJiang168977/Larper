import Link from "next/link";
import { Suspense } from "react";
import { landingClasses as today } from "@/components/front/landing";
import { landingClasses as scrapbook } from "@/components/front/landing.scrapbook";
import { LarperLanding } from "@/components/larper-os/landing";
import { ScrapbookLanding } from "@/components/looks/scrapbook/landing";
import { assertDesignLab } from "../assert-design-lab";

type SearchParams = Promise<{ look?: string }>;

async function Lab({ searchParams }: { searchParams: SearchParams }) {
  if ((await searchParams).look === "scrapbook") {
    return (
      <ScrapbookLanding actions={
        <>
          <Link href="/design-lab/quest?look=scrapbook" className={scrapbook.demo}>try the demo</Link>
          <Link href="/design-lab/auth?look=scrapbook" className={scrapbook.other}>sign in</Link>
        </>
      } />
    );
  }
  return (
    <LarperLanding preview actions={
      <>
        <Link href="/design-lab" className={today.main}>try the quest fixture</Link>
        <p>sign-in is available on the app’s landing page.</p>
      </>
    } />
  );
}

// ?look=scrapbook shows the scrapbook look. Its buttons lead around the lab.
export default function LandingFixture({ searchParams }: { searchParams: SearchParams }) {
  assertDesignLab();
  return <Suspense fallback={null}><Lab searchParams={searchParams} /></Suspense>;
}
