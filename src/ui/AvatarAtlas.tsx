// WebP sprite atlas helper: resolves grid tiles out of one `avatars_atlas.webp`
// manifest and draws them through native viewport clipping (no per-avatar files).
import { Image, Text, View } from "nsh";
import type { Accessor } from "nsh";
import type { ImageAsset } from "nsh";

export type AtlasKind = "character" | "ar";

/** One tile's grid cell: `[column, row]` inside the atlas grid. */
export type AtlasCell = readonly [column: number, row: number];

/**
 * Sprite atlas metadata emitted next to `avatars_atlas.webp`. The atlas is a
 * uniform `cols` wide grid of `tile_w` x `tile_h` cells; every sprite name maps
 * to its `[column, row]` cell.
 */
export interface AvatarAtlasManifest {
  schema_version: 1;
  atlas: string;
  tile_w: number;
  tile_h: number;
  cols: number;
  width: number;
  height: number;
  characters: Record<string, AtlasCell>;
  ar: Record<string, AtlasCell>;
}

/** A resolved tile: where it starts in the atlas and how big the atlas is. */
export interface AtlasTileRect {
  x: number;
  y: number;
  tileW: number;
  tileH: number;
  sheetW: number;
  sheetH: number;
}

function toInteger(value: unknown, fallback: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return fallback;
  }
  return Math.trunc(value);
}

function isCell(value: unknown): value is AtlasCell {
  return (
    Array.isArray(value) &&
    value.length >= 2 &&
    Number.isFinite(value[0]) &&
    Number.isFinite(value[1])
  );
}

/** True when `value` carries the fields the atlas resolver needs. */
export function isAvatarAtlasManifest(value: unknown): value is AvatarAtlasManifest {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const candidate = value as Partial<AvatarAtlasManifest>;
  return (
    typeof candidate.atlas === "string" &&
    Number.isFinite(candidate.tile_w) &&
    Number.isFinite(candidate.tile_h) &&
    Number.isFinite(candidate.cols)
  );
}

/** Reads one sprite's grid cell from the requested kind, or `null` when absent. */
export function lookupAtlasCell(
  manifest: AvatarAtlasManifest | null | undefined,
  kind: AtlasKind,
  key: string,
): AtlasCell | null {
  if (!manifest || typeof key !== "string" || key.length === 0) {
    return null;
  }
  const table = kind === "ar" ? manifest.ar : manifest.characters;
  if (!table || !Object.prototype.hasOwnProperty.call(table, key)) {
    return null;
  }
  const cell = table[key];
  return isCell(cell) ? [toInteger(cell[0], 0), toInteger(cell[1], 0)] : null;
}

/**
 * Resolves a sprite key to its pixel rect inside the atlas. Returns `null` when
 * the atlas is unusable or the key has no cell, so callers fall back to
 * initials. Out-of-range cells clamp inside the grid instead of pointing past
 * the sheet.
 */
export function resolveAtlasTile(
  manifest: AvatarAtlasManifest | null | undefined,
  kind: AtlasKind,
  key: string,
): AtlasTileRect | null {
  if (!isAvatarAtlasManifest(manifest)) {
    return null;
  }
  const cell = lookupAtlasCell(manifest, kind, key);
  if (!cell) {
    return null;
  }
  const tileW = Math.max(1, toInteger(manifest.tile_w, 1));
  const tileH = Math.max(1, toInteger(manifest.tile_h, 1));
  const cols = Math.max(1, toInteger(manifest.cols, 1));
  const sheetW = Math.max(tileW, toInteger(manifest.width, tileW * cols));
  const sheetH = Math.max(tileH, toInteger(manifest.height, tileH));
  const maxColumn = Math.max(0, Math.min(cols, Math.floor(sheetW / tileW)) - 1);
  const maxRow = Math.max(0, Math.floor(sheetH / tileH) - 1);
  const column = Math.min(Math.max(0, toInteger(cell[0], 0)), maxColumn);
  const row = Math.min(Math.max(0, toInteger(cell[1], 0)), maxRow);
  return {
    x: column * tileW,
    y: row * tileH,
    tileW,
    tileH,
    sheetW,
    sheetH,
  };
}

/**
 * Up to two initials for a sprite key, used while the atlas is unavailable:
 * an underscore or separator starts a new word, so `ar_50` reads as `A5`.
 */
export function avatarInitials(key: string): string {
  const parts = (key ?? "")
    .replace(/[^A-Za-z0-9]+/g, " ")
    .replace(/([A-Za-z])([0-9])/g, "$1 $2")
    .trim()
    .split(/\s+/)
    .filter((part) => part.length > 0);
  if (parts.length === 0) {
    return "?";
  }
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

/** Layout for the negative-margin sprite offset; `null` when nothing to offset. */
export interface AvatarSpriteStyle {
  width: number;
  height: number;
  marginLeft: number;
  marginTop: number;
}

/**
 * Scales the whole sheet so one `tile_w` cell spans `size` points, then shifts
 * it by the tile origin: the viewport shows exactly that cell.
 */
export function avatarSpriteStyle(rect: AtlasTileRect, size: number): AvatarSpriteStyle {
  const scale = size / rect.tileW;
  return {
    width: rect.sheetW * scale,
    height: rect.sheetH * scale,
    marginLeft: -rect.x * scale,
    marginTop: -rect.y * scale,
  };
}

export interface AvatarTileProps {
  manifest: AvatarAtlasManifest | null | undefined;
  /** Imported atlas asset or an `asset:/` URL; absent renders the initials. */
  atlasSource?: string | ImageAsset | null;
  kind?: AtlasKind;
  /** Sprite name inside `manifest.characters` (or `manifest.ar`). */
  spriteKey: string;
  /** Side length of the square viewport, in points. */
  size?: number;
  /** Forces the initials chip (offline or demo runs). */
  offline?: boolean;
  /** Optional live source for `offline` (kept out of the rendered props). */
  offlineSignal?: Accessor<boolean>;
  /** Native view `testID` for the clipping viewport. */
  testID?: string;
  /** Test hook receiving the resolved tile (null when falling back). */
  onTileResolved?: (rect: AtlasTileRect | null) => void;
}

/**
 * One avatar drawn by clipping the sprite atlas with `overflow: "hidden"` and
 * shifting the scaled sheet with negative margins, falling back to initials
 * when the atlas, the source, or the sprite is missing.
 */
export function AvatarTile(props: AvatarTileProps) {
  const size = props.size ?? 40;
  const rect = () => resolveAtlasTile(props.manifest, props.kind ?? "character", props.spriteKey);
  const isOffline = () => (props.offlineSignal ? props.offlineSignal() : Boolean(props.offline));
  const showingSprite = () => !isOffline() && Boolean(props.atlasSource) && rect() !== null;
  const spriteStyle = () => {
    const tile = rect();
    return tile ? avatarSpriteStyle(tile, size) : { width: size, height: size, marginLeft: 0, marginTop: 0 };
  };

  props.onTileResolved?.(rect());

  return (
    <If
      when={showingSprite()}
      else={
        <View
          testID={props.testID ? `${props.testID}-fallback` : undefined}
          class="items-center justify-center bg-muted border border-border"
          style={{ width: size, height: size, borderRadius: 8 }}
        >
          <Text class="text-xs font-semibold text-muted-foreground">
            {avatarInitials(props.spriteKey)}
          </Text>
        </View>
      }
    >
      <View
        testID={props.testID}
        class="bg-muted"
        style={{ width: size, height: size, overflow: "hidden", borderRadius: 8 }}
      >
        <Image
          src={props.atlasSource ?? undefined}
          style={{ ...spriteStyle(), imageRendering: "auto" }}
        />
      </View>
    </If>
  );
}
