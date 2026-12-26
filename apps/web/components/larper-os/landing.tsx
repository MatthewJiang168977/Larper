import { LandingQuestIdeas } from "./landing-quest-ideas";
import { LegalLinks } from "./legal-links";
import type { ReactNode } from "react";
import { larperOsClassName } from "@/app/larper-os";
import { OSMenuBar, OSQuestPanel, OSWindow } from "./primitives";
import "./landing.css";

export function LarperLanding({ actions, preview = false }: { actions: ReactNode; preview?: boolean }) {
  return (
    <main className={`${larperOsClassName} larper-landing`}>
      <OSMenuBar>{preview && <span>design preview</span>}</OSMenuBar>
      <div className="larper-landing-stage">
        <div className="larper-landing-dock">
          <OSWindow title="side_quests.txt" footer="New York City, for now">
            <OSQuestPanel>
              <h1 className="larper-landing-title">larper</h1>
              <p>one quest a day: the most niche spot near you that fits your taste.</p>
            </OSQuestPanel>
            <OSQuestPanel>
              <LandingQuestIdeas />
            </OSQuestPanel>
            <div className="larper-landing-actions">{actions}</div>
            <LegalLinks />
          </OSWindow>
        </div>
      </div>
    </main>
  );
}

/** Until the page knows who's asking, signed in or not. */
export function LarperLandingLoading() {
  return (
    <main className={`${larperOsClassName} larper-landing`}>
      <OSMenuBar />
      <div className="larper-landing-stage">
        <div className="larper-landing-dock">
          <OSWindow title="larper" titleAs="h1"><p role="status">loading larper…</p></OSWindow>
        </div>
      </div>
    </main>
  );
}
