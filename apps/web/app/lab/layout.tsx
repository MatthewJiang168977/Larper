import type { Metadata } from "next";
import type { ReactNode } from "react";
import { assertDesignLab } from "../design-lab/assert-design-lab";

export const metadata: Metadata = {
  title: "Larper lab",
  robots: { index: false, follow: false },
};

// Dev and preview only: 404 in production, same gate as the design lab.
export default function LabLayout({ children }: { children: ReactNode }) {
  assertDesignLab();
  return children;
}
