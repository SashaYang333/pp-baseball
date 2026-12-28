/**
 * Controls whether the /quiz and /api/quiz routes are accessible.
 *
 * Important (`cacheComponents: true` & standalone builds):
 * `NEXT_PUBLIC_ENABLE_QUIZ` and `NODE_ENV` are inlined at build time (and baked
 * into statically/cached routes such as `/api/quiz/catalog` and prerendered shells).
 * Toggling this flag in a production standalone deployment requires a full rebuild,
 * not merely a runtime environment variable change.
 *
 * - Enabled automatically in local development so scenarios can be reviewed and debugged.
 * - Blocked with 404 in production builds until Phase 2 launches (or override via NEXT_PUBLIC_ENABLE_QUIZ=true).
 */
export function isQuizRouteEnabled(): boolean {
  return process.env.NODE_ENV !== "production" || process.env.NEXT_PUBLIC_ENABLE_QUIZ === "true";
}
