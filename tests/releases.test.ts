import { describe, expect, test } from "bun:test";
import { pickReleases, releasesResponse, type GitHubRelease } from "../src/lib/releases";

const release = (tag: string, prerelease: boolean): GitHubRelease => ({
  tag_name: tag,
  name: `Release ${tag}`,
  html_url: `https://github.com/Love-Rox/rox/releases/tag/${tag}`,
  prerelease,
  published_at: "2026-12-17T00:00:00Z",
});

describe("pickReleases", () => {
  test("picks the first stable and the first prerelease", () => {
    const info = pickReleases([
      release("v2027.1.0-rc.1", true),
      release("v2026.12.2", false),
      release("v2027.1.0-beta.1", true),
      release("v2026.12.1", false),
    ]);
    expect(info.stable?.version).toBe("v2026.12.2");
    expect(info.prerelease?.version).toBe("v2027.1.0-rc.1");
    expect(info.stable).toEqual({
      version: "v2026.12.2",
      name: "Release v2026.12.2",
      url: "https://github.com/Love-Rox/rox/releases/tag/v2026.12.2",
      publishedAt: "2026-12-17T00:00:00Z",
    });
  });

  test("returns null for a missing kind", () => {
    expect(pickReleases([release("v2026.12.2", false)]).prerelease).toBeNull();
    expect(pickReleases([release("v2027.1.0-rc.1", true)]).stable).toBeNull();
    expect(pickReleases([])).toEqual({ stable: null, prerelease: null });
  });
});

describe("releasesResponse", () => {
  test("returns JSON with the given max-age and extra headers", async () => {
    const res = releasesResponse({ stable: null, prerelease: null }, 3600, { "X-Test": "1" });
    expect(res.headers.get("Content-Type")).toBe("application/json");
    expect(res.headers.get("Cache-Control")).toBe("public, max-age=3600");
    expect(res.headers.get("X-Test")).toBe("1");
    expect(await res.json()).toEqual({ stable: null, prerelease: null });
  });
});
