// Avatar atlas test fixture: renders the three AvatarTile states the headless
// app tests assert on (resolved sprite, unknown sprite, offline chip).
import { mount, signal, Text, View } from "nsh";
import { AvatarTile, type AvatarAtlasManifest } from "./AvatarAtlas";

const SAMPLE_MANIFEST: AvatarAtlasManifest = {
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

const atlasSource = "asset:/avatars_atlas.webp";
const offline = signal(false);

function FixtureRoot() {
  return (
    <View style={{ flexDirection: "column", rowGap: 8, padding: 8 }}>
      <AvatarTile
        testID="atlas-live"
        manifest={SAMPLE_MANIFEST}
        atlasSource={atlasSource}
        spriteKey="ema"
        size={40}
      />
      <AvatarTile
        testID="atlas-missing"
        manifest={SAMPLE_MANIFEST}
        atlasSource={atlasSource}
        spriteKey="no_such_sprite"
        size={40}
      />
      <AvatarTile
        testID="atlas-ar"
        manifest={SAMPLE_MANIFEST}
        atlasSource={atlasSource}
        kind="ar"
        spriteKey="ar_99"
        size={40}
      />
      <AvatarTile
        testID="atlas-offline"
        manifest={SAMPLE_MANIFEST}
        atlasSource={atlasSource}
        spriteKey="shizuku"
        size={40}
        offlineSignal={offline}
      />
      <Text
        testID="fixture-toggle"
        accessibilityLabel="Toggle offline"
        onPress={() => offline.update((value) => !value)}
      >
        {offline() ? "go-live" : "go-offline"}
      </Text>
    </View>
  );
}

mount(() => <FixtureRoot />);
