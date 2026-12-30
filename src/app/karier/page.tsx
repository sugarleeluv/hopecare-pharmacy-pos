import type { Metadata } from "next";
import { CareersListView } from "@/components/careers/CareersListView";

export const metadata: Metadata = {
  title: "Karier | HopeCare Apotek",
  description:
    "Temukan peluang karier kefarmasian, klinis, dan operasional terbaru bersama HopeCare Apotek.",
};

export default function KarierPage() {
  return <CareersListView />;
}
