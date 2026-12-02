import type { Metadata } from "next";
import Constellation from "@/components/constellation";

export const metadata: Metadata = {
  title: "Constellation",
  description: "A 3D map of the verified notes, sources and concepts from a research run.",
};

export default function ConstellationPage() {
  return <Constellation />;
}
