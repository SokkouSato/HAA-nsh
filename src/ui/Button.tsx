import type { JSX } from "nsh";
import { Text } from "nsh";
import { Button } from "nsh/base";
import { UiIcon, type UiIconColorToken, type UiIconName } from "./Icons";
import { button, cn, control, motion, radius } from "./theme";

export type UiButtonVariant = "primary" | "secondary" | "quiet" | "danger" | "dangerSolid";
export type UiButtonSize = "sm" | "md" | "lg";

export interface UiButtonProps {
  label: string;
  variant?: UiButtonVariant;
  size?: UiButtonSize;
  disabled?: boolean;
  busy?: boolean;
  testID?: string;
  accessibilityLabel?: string;
  selected?: boolean;
  full?: boolean;
  class?: string;
  onPress?: () => void;
  children?: JSX.Element;
}

function variantClass(variant: UiButtonVariant): string {
  switch (variant) {
    case "primary":
      return button.primary;
    case "danger":
      return button.danger;
    case "dangerSolid":
      return button.dangerSolid;
    case "quiet":
      return button.quiet;
    default:
      return button.secondary;
  }
}

function labelClass(variant: UiButtonVariant): string {
  switch (variant) {
    case "primary":
      return button.label.primary;
    case "danger":
      return button.label.danger;
    case "dangerSolid":
      return button.label.dangerSolid;
    case "quiet":
      return button.label.quiet;
    default:
      return button.label.secondary;
  }
}

function sizeClass(size: UiButtonSize): string {
  if (size === "sm") return "h-[26px] px-[10px]";
  if (size === "lg") return "h-[38px] px-[16px]";
  return "h-[30px] px-[12px]";
}

export function UiButton(props: UiButtonProps) {
  const variant = () => props.variant ?? "secondary";
  const size = () => props.size ?? "md";
  const roundClass = () =>
    variant() === "primary" || variant() === "dangerSolid"
      ? radius.buttonClass
      : radius.controlClass;

  return (
    <Button
      testID={props.testID}
      accessibilityLabel={props.accessibilityLabel ?? props.label}
      selected={props.selected}
      disabled={props.disabled}
      busy={props.busy}
      onPress={props.onPress}
      class={cn(
        button.base,
        props.full ? "w-full self-stretch" : "self-start",
        props.class,
        roundClass(),
        sizeClass(size()),
        variantClass(variant()),
        props.disabled ? motion.disabled : "",
        "focus-visible:border-2 focus-visible:border-ring",
      )}
    >
      <If when={props.children}>{props.children}</If>
      <Text class={labelClass(variant())}>{props.label}</Text>
    </Button>
  );
}

export interface UiIconButtonProps {
  icon: UiIconName;
  accessibilityLabel: string;
  size?: number;
  colorToken?: UiIconColorToken;
  disabled?: boolean;
  testID?: string;
  onPress?: () => void;
}

/** 24x24 flat icon button matching HaaIconActionButtonStyle (hover HaaAccentSoft + vector UiIcon). */
export function UiIconButton(props: UiIconButtonProps) {
  return (
    <Button
      testID={props.testID}
      accessibilityLabel={props.accessibilityLabel}
      disabled={props.disabled}
      onPress={props.onPress}
      class={cn(
        "flex-row items-center justify-center rounded-[4px]",
        motion.soft,
        motion.press,
        "bg-transparent hover:bg-accent-soft",
        props.disabled ? motion.disabled : "",
        "focus-visible:border-2 focus-visible:border-ring",
      )}
      style={{ width: control.iconBox, height: control.iconBox }}
    >
      <UiIcon
        name={props.icon}
        size={props.size ?? 14}
        colorToken={props.colorToken ?? "muted-foreground"}
      />
    </Button>
  );
}
