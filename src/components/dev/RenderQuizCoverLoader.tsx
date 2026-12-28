"use client";

import dynamic from "next/dynamic";

const RenderQuizCoverClient =
  process.env.NODE_ENV !== "production"
    ? dynamic(
        () =>
          import("./RenderQuizCoverClient").then(
            (mod) => mod.RenderQuizCoverClient
          ),
        { ssr: false }
      )
    : null;

export function RenderQuizCoverLoader() {
  if (process.env.NODE_ENV === "production" || !RenderQuizCoverClient) {
    return null;
  }
  return <RenderQuizCoverClient />;
}
