"use client";

import { useState } from "react";
import type { PawnPose } from "./types";
import { ShowcaseCanvas } from "./showcase/ShowcaseCanvas";
import { ShowcaseCards } from "./showcase/ShowcaseCards";
import { ShowcaseToolbar, type ShowcaseTab } from "./showcase/ShowcaseToolbar";
import { SHOWCASE_SLOTS } from "./showcase/showcaseSlots";
import { StadiumShowcaseCanvas } from "./showcase/StadiumShowcaseCanvas";

export function CharacterShowcase3D() {
  const [activeTab, setActiveTab] = useState<ShowcaseTab>("characters");
  const [pose, setPose] = useState<PawnPose>("action");
  const [focusedId, setFocusedId] = useState<string>("all");
  const [resetSignal, setResetSignal] = useState(0);

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
      <ShowcaseToolbar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        pose={pose}
        onPoseChange={setPose}
        onResetView={() => {
          setFocusedId("all");
          setResetSignal((n) => n + 1);
        }}
      />

      {activeTab === "characters" ? (
        <>
          <ShowcaseCanvas
            pose={pose}
            focusedId={focusedId}
            resetSignal={resetSignal}
            onSelectFocus={setFocusedId}
          />

          <ShowcaseCards
            slots={SHOWCASE_SLOTS}
            focusedId={focusedId}
            onSelect={setFocusedId}
          />
        </>
      ) : (
        <StadiumShowcaseCanvas />
      )}
    </div>
  );
}
