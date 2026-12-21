import {
  Archivo, DotGothic16, Figtree, Gaegu, Geist_Mono, Hanken_Grotesk, IBM_Plex_Mono,
  IBM_Plex_Sans_Condensed, Libre_Barcode_39_Text, Newsreader, Public_Sans, Schibsted_Grotesk, Silkscreen, Yellowtail,
} from "next/font/google";

// Each direction brings its own faces. None of them is the app's current type.
const figtree = Figtree({ subsets: ["latin"], variable: "--f-figtree" });
const silkscreen = Silkscreen({ subsets: ["latin"], weight: "400", variable: "--f-silk" });
const hanken = Hanken_Grotesk({ subsets: ["latin"], variable: "--f-hanken" });
const gaegu = Gaegu({ subsets: ["latin"], weight: ["400", "700"], variable: "--f-gaegu" });
const dotgothic = DotGothic16({ subsets: ["latin"], weight: "400", variable: "--f-dot" });
const newsreader = Newsreader({ subsets: ["latin"], style: ["normal", "italic"], axes: ["opsz"], variable: "--f-news" });
const publicSans = Public_Sans({ subsets: ["latin"], variable: "--f-public" });
const yellowtail = Yellowtail({ subsets: ["latin"], weight: "400", variable: "--f-tail" });
const plexCond = IBM_Plex_Sans_Condensed({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--f-plexc" });
const schibsted = Schibsted_Grotesk({ subsets: ["latin"], variable: "--f-schibsted" });
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--f-geistmono" });
const archivo = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--f-archivo" });
const plexMono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--f-plexm" });
const barcode = Libre_Barcode_39_Text({ subsets: ["latin"], weight: "400", variable: "--f-barcode" });

export const labFontVars = [
  figtree, silkscreen, hanken, gaegu, dotgothic, newsreader, publicSans, yellowtail, plexCond,
  schibsted, geistMono, archivo, plexMono, barcode,
].map((f) => f.variable).join(" ");
