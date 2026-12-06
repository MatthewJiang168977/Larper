import { Figtree, Inter } from "next/font/google";

// Inter and Figtree are the two web faces the tweaks panel offers.
const inter = Inter({ subsets: ["latin"], variable: "--a1-inter" });
const figtree = Figtree({ subsets: ["latin"], variable: "--a1-figtree" });

export const a1FontVars = `${inter.variable} ${figtree.variable}`;
