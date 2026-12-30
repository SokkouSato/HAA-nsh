import { expect, open, test } from "nsh/test";
import {
  avatarInitials,
  avatarSpriteStyle,
  isAvatarAtlasManifest,
  lookupAtlasCell,
  resolveAtlasTile,
  type AvatarAtlasManifest,
} from "./src/ui/AvatarAtlas";

function sampleManifest(): AvatarAtlasManifest {
  return {
    schema_version: 1,
    atlas: "assets/avatars_atlas.webp",
    tile_w: 128,
    tile_h: 128,
    cols: 8,
    width: 1024,
    height: 256,
    characters: {
      shizuku: [0, 0],
      ema: [1, 0],
      rio: [7, 1],
    },
    ar: {
      ar_50: [2, 0],
      ar_99: [5, 1],
    },
  };
}

test("resolveAtlasTile maps sprite cells to sheet pixel rects for both characters and ar", () => {
  const manifest = sampleManifest();

  expect(resolveAtlasTile(manifest, "character", "shizuku")).toEqual({
    x: 0,
    y: 0,
    tileW: 128,
    tileH: 128,
    sheetW: 1024,
    sheetH: 256,
  });
  expect(resolveAtlasTile(manifest, "character", "ema")).toEqual({
    x: 128,
    y: 0,
    tileW: 128,
    tileH: 128,
    sheetW: 1024,
    sheetH: 256,
  });
  // Last column of the last row stays inside the sheet.
  expect(resolveAtlasTile(manifest, "character", "rio")).toEqual({
    x: 896,
    y: 128,
    tileW: 128,
    tileH: 128,
    sheetW: 1024,
    sheetH: 256,
  });
  // The ar table is a separate namespace resolved with the same grid.
  expect(resolveAtlasTile(manifest, "ar", "ar_50")).toEqual({
    x: 256,
    y: 0,
    tileW: 128,
    tileH: 128,
    sheetW: 1024,
    sheetH: 256,
  });
  expect(resolveAtlasTile(manifest, "ar", "ar_99")).toEqual({
    x: 640,
    y: 128,
    tileW: 128,
    tileH: 128,
    sheetW: 1024,
    sheetH: 256,
  });
  // Character keys are not visible through the ar namespace and vice versa.
  expect(resolveAtlasTile(manifest, "ar", "shizuku")).toBe(null);
  expect(resolveAtlasTile(manifest, "character", "ar_50")).toBe(null);
});

test("resolveAtlasTile returns null for unknown, empty, or prototype keys and clamps out-of-range cells", () => {
  const manifest = sampleManifest();

  expect(resolveAtlasTile(manifest, "character", "no_such_sprite")).toBe(null);
  expect(resolveAtlasTile(manifest, "character", "")).toBe(null);
  // Inherited object members must not resolve to a tile.
  expect(resolveAtlasTile(manifest, "character", "toString")).toBe(null);
  expect(resolveAtlasTile(manifest, "ar", "constructor")).toBe(null);
  expect(resolveAtlasTile(null, "character", "shizuku")).toBe(null);
  expect(resolveAtlasTile(undefined, "ar", "ar_50")).toBe(null);

  const offGrid: AvatarAtlasManifest = {
    ...manifest,
    characters: { past_edge: [99, 99], negative: [-4, -3] },
  };
  expect(resolveAtlasTile(offGrid, "character", "past_edge")).toEqual({
    x: 896,
    y: 128,
    tileW: 128,
    tileH: 128,
    sheetW: 1024,
    sheetH: 256,
  });
  expect(resolveAtlasTile(offGrid, "character", "negative")).toEqual({
    x: 0,
    y: 0,
    tileW: 128,
    tileH: 128,
    sheetW: 1024,
    sheetH: 256,
  });

  // A sheet narrower than cols * tile_w still keeps resolved rects inside it.
  const narrow: AvatarAtlasManifest = { ...manifest, width: 384 };
  expect(resolveAtlasTile(narrow, "character", "rio")?.x).toBe(256);
});

test("manifest validation and cell lookup reject malformed input", () => {
  expect(isAvatarAtlasManifest(sampleManifest())).toBe(true);
  expect(isAvatarAtlasManifest({ atlas: "a.webp", tile_w: 1, tile_h: 1, cols: 1 })).toBe(true);
  expect(isAvatarAtlasManifest(null)).toBe(false);
  expect(isAvatarAtlasManifest({})).toBe(false);
  expect(isAvatarAtlasManifest({ atlas: "a.webp" })).toBe(false);

  const manifest = sampleManifest();
  expect(lookupAtlasCell(manifest, "character", "ema")).toEqual([1, 0]);
  expect(lookupAtlasCell(manifest, "character", "missing")).toBe(null);
  expect(lookupAtlasCell(null, "character", "ema")).toBe(null);
});

test("avatarSpriteStyle scales the sheet and offsets it so one tile fills the viewport", () => {
  const manifest = sampleManifest();
  const tile = resolveAtlasTile(manifest, "character", "rio");
  expect(tile).not.toBe(null);
  if (!tile) {
    return;
  }

  // 40 point tile from a 128 px cell: the sheet shrinks by 40/128.
  const style = avatarSpriteStyle(tile, 40);
  const scale = 40 / 128;
  expect(style.width).toBe(1024 * scale);
  expect(style.height).toBe(256 * scale);
  expect(style.marginLeft).toBe(-896 * scale);
  expect(style.marginTop).toBe(-128 * scale);
  // The viewport is fully covered by the shifted sheet.
  expect(-style.marginLeft + 40).toBe(style.width);
  expect(-style.marginTop + 40).toBe(style.height);
});

test("avatarInitials derives a compact fallback label", () => {
  expect(avatarInitials("shizuku")).toBe("SH");
  expect(avatarInitials("ema")).toBe("EM");
  expect(avatarInitials("ar_50")).toBe("A5");
  expect(avatarInitials("ar_99")).toBe("A9");
  expect(avatarInitials("my friend id")).toBe("MF");
  expect(avatarInitials("")).toBe("?");
  expect(avatarInitials("   ")).toBe("?");
});

test("AvatarTile clips the atlas in a viewport and falls back to initials when the atlas is unavailable", async () => {
  const app = await open("./src/ui/AvatarAtlasTestApp.tsx", {
    platform: "windows",
    width: 320,
    height: 320,
  });

  // A resolvable sprite draws the clipped sheet, not the initials chip.
  await app.waitFor("id:atlas-live");
  expect(app.shows("id:atlas-live-fallback")).toBe(false);
  await app.waitFor("id:atlas-ar");
  expect(app.shows("id:atlas-ar-fallback")).toBe(false);

  // An unknown sprite resolves to no tile and falls back to its initials.
  await app.waitFor("id:atlas-missing-fallback");

  // Live rendering, then the offline signal swaps the same tile to initials.
  expect(app.shows("id:atlas-offline-fallback")).toBe(false);
  await app.press("id:fixture-toggle");
  await app.waitFor("id:atlas-offline-fallback");
  expect(app.shows("id:atlas-offline")).toBe(false);

  // Coming back restores the clipped sprite viewport.
  await app.press("id:fixture-toggle");
  await app.waitFor("id:atlas-offline");
  expect(app.shows("id:atlas-offline-fallback")).toBe(false);
});
