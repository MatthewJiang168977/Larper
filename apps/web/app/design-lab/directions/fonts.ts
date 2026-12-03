import { Archivo, Courier_Prime, DM_Mono, EB_Garamond, Public_Sans, Young_Serif } from "next/font/google";

// All six are SIL Open Font License 1.1 (Google Fonts). next/font downloads them at build
// time and serves them from this site, so no request goes to Google at runtime.
// Design lab only: nothing outside app/design-lab/directions imports this file.

// Signage: a variable grotesk with a width axis (condensed for sign bands) + a civic text face.
const archivo = Archivo({
  variable: "--dir-font-sign",
  subsets: ["latin"],
  axes: ["wdth"],
  preload: false,
});
const publicSans = Public_Sans({ variable: "--dir-font-civic", subsets: ["latin"], preload: false });

// Print: a heavy old-style serif (menu boards, zine titles) + a mono for ticket data and prices.
const youngSerif = Young_Serif({ variable: "--dir-font-menu", weight: "400", subsets: ["latin"], preload: false });
const dmMono = DM_Mono({ variable: "--dir-font-stub", weight: ["400", "500"], subsets: ["latin"], preload: false });

// Field guide: a book serif with a true italic (specimen names) + a typewriter for labels.
const garamond = EB_Garamond({
  variable: "--dir-font-book",
  subsets: ["latin"],
  style: ["normal", "italic"],
  preload: false,
});
const courier = Courier_Prime({
  variable: "--dir-font-type",
  weight: ["400", "700"],
  subsets: ["latin"],
  preload: false,
});

export const directionFonts = {
  signage: `${archivo.variable} ${publicSans.variable}`,
  print: `${youngSerif.variable} ${dmMono.variable}`,
  "field-guide": `${garamond.variable} ${courier.variable}`,
} as const;
