# HAA Shell Design System

Pixel-level Pure-TSX Native Shell replica of `Haa.Wpf`
(`MainWindow.xaml`, `TaskQueueView.xaml`, `CopilotView.xaml`,
`ToolboxView.xaml`, `SettingsView.xaml`, `HaaStyles.xaml`) combined with the
Chinese typography rules at `https://cuvii.dev/notes/zh/typography/`.

## Principles

1. **Zero redundant clutter**: no subtitles, no helper prose, no green dots,
   no `OK` / `INFO` / `Valid` / connection pills, no version hashes.
2. **Built-in `nsh/base` controls and `<Canvas>` vector icons**: tabs use
   `Tabs` + `Tab`, collapsible settings use `Accordion` + `AccordionItem` +
   `AccordionHeader` + `AccordionTrigger` + `AccordionPanel`, action bars use
   `Toolbar` + `ToolbarSeparator`, and all icons use 20x20 theme-aware
   `<Canvas>` paths in `src/ui/Icons.tsx` (zero CSS-border triangles, zero
   rotated `<View>` glyphs, zero fake `<View onPress>` buttons).
3. **Pure white unified surface**: `#ffffff` paper with amber-gold (`#f0a020`)
   primary action fills, `#1f2329` dark ink on gold, `#fff6e6` soft amber wash
   on active rows/rail items, and `#e5e7eb` hairline dividers matching
   `HaaCardBorderStyle` and `205px` side rails.
4. **Restrained three-tier scale**: `14/22` section title, `13/21` body, `12/18`
   caption/label, `tabular-nums` on figures.
5. **No font-weight shift on selection**: active tabs use accent ink (`#9a5c00`)
   plus a `2.5px` `#a66300` native `Tabs` indicator; active queue rows and rail
   items keep constant font weight.

## Layout Hazard

In NSH, Tailwind `gap-2` and `gap-2.5` resolve to `0`. Always pass numeric
`style={{ gap: 8 }}` (or `space.sm`) for `8px` spacing.
