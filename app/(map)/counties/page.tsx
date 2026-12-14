import type { Metadata } from "next";
import { placeHomePage } from "@/components/home/placeHomePage";

export const metadata: Metadata = { title: "Counties", description: "California's 58 counties: what is inside each, a page for each, and a Map button that outlines it." };
export default function Page() { return placeHomePage("/counties"); }
