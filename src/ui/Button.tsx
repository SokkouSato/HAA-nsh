import type { JSX } from "nsh";
import { Text } from "nsh";
import { Button } from "nsh/base";

export type UiButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type UiButtonSize = "sm" | "md";

export interface UiButtonProps {
  label: string;
  variant?: UiButtonVariant;
  size?: UiButtonSize;
  disabled?: boolean;
  busy?: boolean;
  testID?: string;
  accessibilityLabel?: string;
  onPress?: () => void;
  children?: JSX.Element;
}

export function UiButton(props: UiButtonProps) {
  const variantClass = () => {
    switch (props.variant ?? "secondary") {
      case "primary":
        return "bg-primary border border-primary";
      case "danger":
        return "bg-card border border-destructive";
      case "ghost":
        return "bg-transparent border border-transparent hover:bg-muted";
      default:
        return "bg-secondary border border-border hover:bg-accent";
    }
  };

  const textClass = () => {
    switch (props.variant ?? "secondary") {
      case "primary":
        return "text-primary-foreground font-medium";
      case "danger":
        return "text-destructive font-medium";
      default:
        return "text-foreground font-medium";
    }
  };

  const sizeClass = () =>
    (props.size ?? "md") === "sm"
      ? "h-7 px-2.5 rounded-(--radius)"
      : "h-9 px-3.5 rounded-(--radius)";

  const labelSizeClass = () => ((props.size ?? "md") === "sm" ? "text-xs" : "text-sm");

  return (
    <Button
      testID={props.testID}
      accessibilityLabel={props.accessibilityLabel ?? props.label}
      disabled={props.disabled}
      busy={props.busy}
      onPress={props.onPress}
      class={`flex-row items-center justify-center gap-1.5 transition-opacity duration-150 motion-reduce:transition-none active:opacity-75 disabled:opacity-45 ${sizeClass()} ${variantClass()}`}
    >
      <If when={props.children}>{props.children}</If>
      <Text class={`${labelSizeClass()} ${textClass()}`}>{props.label}</Text>
    </Button>
  );
}
