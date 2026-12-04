import { CharacterShowcase3D } from "@/components/characters/3d/CharacterShowcase3D";

export default function CharactersPreviewPage() {
  return (
    <div
      className="min-h-[calc(100vh-4rem)]"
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
