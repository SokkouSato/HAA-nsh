// Exact pixel tokens transcribed from Haa.Wpf/Themes/HaaStyles.xaml.
//
// Font scale: HaaFontTitle 14, HaaFontBody 13, HaaFontCaption 12.
// Font weight stays constant on tab/row/nav selection (no bolding jitter).
// Spacing hazard: `gap-2` resolves to 0 in NSH; always use numeric `style={{ gap: 8 }}`.

export const windowSize = {
  width: 980,
  height: 660,
  minWidth: 840,
  minHeight: 560,
} as const;

export const text = {
  title: "text-[14px] leading-[22px] font-medium text-foreground",
  body: "text-[13px] leading-[20px] font-normal text-foreground",
  bodyMuted: "text-[13px] leading-[20px] font-normal text-muted-foreground",
  caption: "text-[12px] leading-[18px] font-normal text-muted-foreground",
  captionInk: "text-[12px] leading-[18px] font-normal text-foreground",
  error: "text-[12px] leading-[18px] font-normal text-destructive",
  num: "text-[13px] leading-[20px] font-normal text-foreground tabular-nums",
  numTitle: "text-[14px] leading-[22px] font-medium text-foreground tabular-nums",
  mono: "text-[12px] leading-[18px] font-normal text-muted-foreground tabular-nums",
} as const;

export const space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
} as const;

export const gap = {
  xs: "gap-1",
  md: "gap-3",
  lg: "gap-4",
  xl: "gap-6",
} as const;

export const radius = {
  control: 4,
  button: 5,
  surface: 8,
  controlClass: "rounded-[4px]",
  buttonClass: "rounded-[5px]",
  surfaceClass: "rounded-[8px]",
} as const;

export const control = {
  inputHeight: 30,
  selectHeight: 32,
  buttonHeight: 32,
  compactHeight: 26,
  startButtonHeight: 38,
  iconBox: 24,
} as const;

export const elev = {
  overlay: "shadow-[0_10px_30px_rgba(31,35,41,0.16)]",
} as const;

export const motion = {
  soft: "transition-colors duration-150 motion-reduce:transition-none",
  press: "transition-opacity duration-150 motion-reduce:transition-none active:opacity-[0.88]",
  disabled: "disabled:opacity-[0.55]",
} as const;

export const button = {
  base: `flex-row items-center justify-center ${motion.soft} ${motion.press}`,
  primary: "bg-primary hover:bg-primary-hover",
  secondary: "bg-transparent hover:bg-accent",
  quiet: "bg-transparent hover:bg-accent",
  danger: "bg-danger-soft hover:bg-danger-line",
  dangerSolid: "bg-danger-strong hover:bg-danger-hover",
  label: {
    primary: "text-[13px] leading-[20px] font-medium text-primary-foreground",
    secondary: "text-[13px] leading-[20px] font-normal text-foreground",
    quiet: "text-[13px] leading-[20px] font-normal text-foreground",
    danger: "text-[13px] leading-[20px] font-normal text-destructive",
    dangerSolid: "text-[13px] leading-[20px] font-medium text-card",
  },
} as const;

export const pageAction = {
  row: "flex-row items-center justify-between gap-4 w-full",
  title: "flex-1 basis-0 min-w-0",
  gap: 8,
  zone: "flex-row items-center justify-end shrink-0",
  trailing: 24,
} as const;

export const fieldAction = {
  gap: 8,
  stack: "flex-col items-start",
  row: "flex-row items-center gap-1",
} as const;

export const rowColumn = {
  count: "w-[64px] shrink-0 text-right tabular-nums pr-2",
  actions: "flex-row items-center justify-end gap-1 shrink-0",
} as const;

export const field = {
  group: "gap-1",
  edgeIdle: "border border-input hover:border-accent-border focus:border-accent-border",
  edgeInvalid: "border border-destructive",
} as const;

export function cn(...parts: readonly (string | false | null | undefined)[]): string {
  const out: string[] = [];
  for (const part of parts) {
    if (!part) continue;
    const trimmed = part.trim();
    if (trimmed.length > 0) out.push(trimmed);
  }
  return out.join(" ");
}
