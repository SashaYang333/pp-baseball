import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CharacterShowcase3D } from "@/components/characters/3d/CharacterShowcase3D";

export const metadata: Metadata = {
  title: "3D 角色工坊",
  robots: { index: false, follow: false },
};

export default function CharactersPreviewPage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }

  return (
    <div
      className="min-h-[calc(100svh-4rem)]"
      style={{
        backgroundColor: "#FAF8F5",
        backgroundImage:
          "radial-gradient(rgba(29, 53, 87, 0.08) 1.25px, transparent 1.25px)",
        backgroundSize: "18px 18px",
      }}
    >
      <CharacterShowcase3D />
    </div>
  );
}
