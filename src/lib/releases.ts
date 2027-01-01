/**
 * Helpers for the `/api/releases` route.
 *
 * The route calls the GitHub REST API without authentication. Cloudflare
 * Workers share egress IPs, so GitHub's per-IP rate limit is hit often.
 * These helpers pick the latest releases and keep a cached copy so the
 * route can answer from the cache, and fall back to the last good value
 * when GitHub refuses a request.
 *
 * @module lib/releases
 */

/** A release as returned by the GitHub REST API (only the fields we use). */
export interface GitHubRelease {
  tag_name: string;
  name: string;
  html_url: string;
  prerelease: boolean;
  published_at: string;
}

/** Summary of one release, as sent to the browser. */
export interface ReleaseSummary {
  version: string;
  name: string;
  url: string;
  publishedAt: string;
}

/** Latest stable and prerelease versions. */
export interface ReleaseInfo {
  stable: ReleaseSummary | null;
  prerelease: ReleaseSummary | null;
}

/** How long a fresh copy is served from the cache, in seconds. */
export const FRESH_TTL_SECONDS = 60 * 60;

/** How long the last good copy is kept as a fallback, in seconds. */
export const STALE_TTL_SECONDS = 7 * 24 * 60 * 60;

/** Cache keys. The Cache API needs absolute URLs; they are never fetched. */
export const FRESH_CACHE_KEY = "https://love-rox.cc/__cache/api/releases/fresh";
export const STALE_CACHE_KEY = "https://love-rox.cc/__cache/api/releases/stale";

const toSummary = (release: GitHubRelease): ReleaseSummary => ({
  version: release.tag_name,
  name: release.name,
  url: release.html_url,
  publishedAt: release.published_at,
});

/**
 * Pick the latest stable release and the latest prerelease.
 *
 * GitHub returns releases newest first, so the first match of each kind wins.
 *
 * @param releases - Releases from the GitHub API, newest first
 * @returns The latest stable release and prerelease, or `null` for each kind that is missing
 */
export function pickReleases(releases: GitHubRelease[]): ReleaseInfo {
  let stable: ReleaseSummary | null = null;
  let prerelease: ReleaseSummary | null = null;

  for (const release of releases) {
    if (release.prerelease) {
      prerelease ??= toSummary(release);
    } else {
      stable ??= toSummary(release);
    }
    if (stable && prerelease) break;
  }

  return { stable, prerelease };
}

/**
 * Build a JSON response for release info.
 *
 * @param info - Release info to send
 * @param maxAge - `Cache-Control` max-age in seconds
 * @param extraHeaders - Additional headers, such as a marker for stale data
 * @returns A JSON `Response`
 */
export function releasesResponse(
  info: ReleaseInfo,
  maxAge: number,
  extraHeaders: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(info), {
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": `public, max-age=${maxAge}`,
      ...extraHeaders,
    },
  });
}
