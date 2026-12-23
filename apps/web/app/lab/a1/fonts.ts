import { Figtree, Inter } from "next/font/google";

// Inter and Figtree are the two web faces the tweaks panel offers. Not preloaded: Next put
// the preload on the home page too.
const inter = Inter({ subsets: ["latin"], preload: false, variable: "--a1-inter" });
const figtree = Figtree({ subsets: ["latin"], preload: false, variable: "--a1-figtree" });

export const a1FontVars = `${inter.variable} ${figtree.variable}`;
