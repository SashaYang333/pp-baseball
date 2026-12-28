import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { RenderQuizCoverLoader } from "@/components/dev/RenderQuizCoverLoader";

export const metadata: Metadata = {
  title: "Render Quiz Cover",
  robots: { index: false, follow: false },
};

export default function RenderQuizCoverPage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }

  return <RenderQuizCoverLoader />;
}
