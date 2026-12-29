import { Text, View } from "nsh";

export type UiBadgeTone = "neutral" | "primary" | "warn" | "danger";

export interface UiBadgeProps {
  label: string;
  tone?: UiBadgeTone;
  testID?: string;
}

export function UiBadge(props: UiBadgeProps) {
  const containerClass = () => {
    switch (props.tone ?? "neutral") {
      case "primary":
        return "bg-primary border border-primary";
      case "danger":
        return "bg-card border border-destructive";
      case "warn":
        return "bg-accent border border-border";
      default:
        return "bg-muted border border-border";
    }
  };

  const textClass = () => {
    switch (props.tone ?? "neutral") {
      case "primary":
        return "text-primary-foreground";
      case "danger":
        return "text-destructive";
      default:
        return "text-foreground";
    }
  };

  return (
    <View
      testID={props.testID}
      class={`self-start rounded-full px-2.5 py-0.5 ${containerClass()}`}
    >
      <Text class={`text-xs font-medium ${textClass()}`}>{props.label}</Text>
    </View>
  );
}
