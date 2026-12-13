const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/**
 * Prefixes public asset paths with `NEXT_PUBLIC_BASE_PATH` (e.g. `/pp-baseball` on GitHub Pages),
 * because Next.js `images.unoptimized` / `<img>` does not automatically prepend `basePath`.
 */
export function assetPath(path: string): string {
  if (!BASE_PATH || !path.startsWith("/") || path.startsWith("//")) {
    return path;
  }
  return `${BASE_PATH}${path}`;
}
