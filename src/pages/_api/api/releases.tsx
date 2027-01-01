import {
  FRESH_CACHE_KEY,
  FRESH_TTL_SECONDS,
  STALE_CACHE_KEY,
  STALE_TTL_SECONDS,
  pickReleases,
  releasesResponse,
  type GitHubRelease,
} from "../../../lib/releases";

export const getConfig = async () => {
  return {
    render: "dynamic",
  };
};

/**
 * Cloudflare's default cache, or `undefined` outside Workers (e.g. in tests).
 */
const getCache = (): Cache | undefined =>
  (globalThis as { caches?: CacheStorage & { default?: Cache } }).caches?.default;

export const GET = async function ReleasesAPI() {
  const cache = getCache();

  // 1. Serve a fresh copy from the cache when we have one
  const fresh = await cache?.match(FRESH_CACHE_KEY).catch(() => undefined);
  if (fresh) return fresh;

  try {
    const response = await fetch("https://api.github.com/repos/Love-Rox/rox/releases?per_page=20", {
      headers: {
        Accept: "application/vnd.github.v3+json",
        "User-Agent": "Rox-Homepage",
      },
    });

    if (!response.ok) {
      throw new Error(`GitHub API error: ${response.status}`);
    }

    const info = pickReleases((await response.json()) as GitHubRelease[]);

    // 2. Store a fresh copy (1 hour) and a fallback copy (7 days)
    if (cache) {
      await Promise.all([
        cache.put(FRESH_CACHE_KEY, releasesResponse(info, FRESH_TTL_SECONDS)),
        cache.put(STALE_CACHE_KEY, releasesResponse(info, STALE_TTL_SECONDS)),
      ]).catch((error) => console.error("Failed to cache releases:", error));
    }

    return releasesResponse(info, FRESH_TTL_SECONDS);
  } catch (error) {
    console.error("Failed to fetch releases:", error);

    // 3. GitHub refused or failed: fall back to the last good copy
    const stale = await cache?.match(STALE_CACHE_KEY).catch(() => undefined);
    if (stale) {
      const body = await stale.text();
      return new Response(body, {
        headers: {
          "Content-Type": "application/json",
          // Let browsers retry soon instead of holding stale data for long
          "Cache-Control": "public, max-age=300",
          "X-Releases-Stale": "1",
        },
      });
    }

    return new Response(
      JSON.stringify({ error: "Failed to fetch releases", stable: null, prerelease: null }),
      {
        status: 503,
        headers: {
          "Content-Type": "application/json",
          "Cache-Control": "no-cache",
        },
      },
    );
  }
};
