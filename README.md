# HAA-nsh

Ultra-lightweight cross-platform Native Shell (Pure TSX) client for `HAA-engine`, built on `longbridge/nsh` (`v0.11.1`).

- Pure Win32 + Direct2D / AppKit / GTK4 / TUI rendering with zero WebView2, zero Chromium, zero Electron, and zero local Rust/Cargo compilation.
- Connects over zero-port `stdio` JSON-RPC 2.0 to side-by-side `haa-engine.exe` / `haa` (`HAA-engine`).
- Shares config, state, inventory, and live `HAA_ENGINE_<hash>` Named Pipe state when packaged alongside `HAA-engine` in `HAA-exp` / `HAA`.

## Runtime Modes

1. **Auto (`auto`, default when `HAA_SHELL_MODE` is unset)**:
   Probes side-by-side `haa-engine` (`haa-engine.exe`, avoiding Windows NTFS case collision with `HAA.exe`, running `haa-engine rpc-stdio --allow-run --backend maa --no-agent --native-handlers all` to join any active `HAA_ENGINE_<hash>` Named Pipe or launch standalone zero-Python mode) and falls back cleanly to offline Demo mode if `haa-engine` is absent.
2. **Strict Live (`HAA_SHELL_MODE=live` or `HAA_ENGINE_DLL=<path>`)**:
   Requires a live `HAA-engine` process (`haa`, `haa-engine` via `HAA_ENGINE_BIN`, or `dotnet <HAA_ENGINE_DLL>`) and surfaces connection errors directly. Optional flags are forwarded from `HAA_BACKEND`, `HAA_NO_AGENT`, `HAA_STANDALONE`, `HAA_NATIVE_HANDLERS`, `HAA_WORKSPACE_ROOT`, and `HAA_ASSETS_DIR`.
3. **Offline Demo (`HAA_SHELL_MODE=demo`)**:
   Runs entirely against the deterministic in-memory `InMemoryDemoTransport` simulation.

Every launch passes `--native-handlers` with `HAA_NATIVE_HANDLERS` (trimmed), defaulting to `all` so `haa-engine` activates all 18 native handlers, `HaaTextOcr` included.

## Avatar Sprite Atlas

`src/ui/AvatarAtlas.tsx` reads one `avatars_atlas.webp` grid instead of thousands of loose avatar files:

- `AvatarAtlasManifest` (`schema_version: 1`, `atlas`, `tile_w`, `tile_h`, `cols`, `width`, `height`, `characters`, `ar`) describes the uniform grid.
- `resolveAtlasTile(manifest, kind, key)` returns `{ x, y, tileW, tileH, sheetW, sheetH }`, or `null` for an unknown key so callers can fall back.
- `<AvatarTile>` draws one tile by clipping the scaled sheet in an `overflow: "hidden"` viewport with negative margins, and shows the sprite's initials when the atlas is missing, the sprite is unknown, or the app runs offline or in demo mode.

## Development and Verification

```powershell
nsh check
nsh build
nsh test
nsh package App.tsx --target windows
```

Packaged Windows output lands at `.nsh/out/HAA-nsh/` (`HAA-nsh.exe`, `nsh/bundle.nshc`, `nsh/capabilities.json`, `nsh/app.json`) with zero `dxcompiler.dll` or `WebView2Loader.dll`.

## License and Third-Party Notices

- `HAA-nsh` source code is licensed under GNU GPL v3.0 (see `LICENSE`).
- Powered by Native Shell (`longbridge/nsh`), licensed under the Apache License 2.0.
