# HAA Shell Design System

Ultra-light Native Shell (Mode 1 Pure-TSX) desktop and terminal shell for `HAA-engine`.

## Targets
- Desktop (`windows` Win32 + Direct2D, `macos`, `linux`): compact pointer controls, crisp single-pixel borders, neutral surface hierarchy.
- Terminal (`tui`): whole-cell keyboard-first navigation via `nsh/base` semantic roles (`Tabs`, `Button`, `Select`, `Switch`, `Input`, `List`).

## Link-Kit Lean Constraints
- Pure TSX static named imports from `nsh`, `nsh/base`, `nsh/desktop`, and `process` only.
- Zero heavy optional modules referenced so `runner_link` dead-strips GPU compilers, browser engines, highlighters, and math renderers.
- Zero raw hex colors in screen files; every color comes from semantic `nsh.json` theme tokens.
- Zero emoji or Unicode symbol icons in GUI chrome; clear labels and semantic badges only.

## Motion Inventory
- `UiButton`: background and opacity transition (`transition-opacity duration-150 motion-reduce:transition-none`) with `active:opacity-75`.
- `UiTabs`: native traveling indicator pill/underline driven by `Tabs` `indicatorClass`, muted-to-foreground label color transition (`transition-colors duration-150 motion-reduce:transition-none`).
- `UiSwitch`: track color transition (`transition-colors duration-150 motion-reduce:transition-none`) and sliding thumb transform (`transition-transform duration-150 motion-reduce:transition-none checked:translate-x-4`).
- `UiSelect`: popup fade/offset transition via Tailwind classes honoring `motion-reduce:transition-none`.
