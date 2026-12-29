import type { JSX } from "nsh";
import { Text, View } from "nsh";

export interface UiCardProps {
  title?: string;
  subtitle?: string;
  testID?: string;
  class?: string;
  children?: JSX.Element;
}

export function UiCard(props: UiCardProps) {
  return (
    <View
      testID={props.testID}
      class={`rounded-(--radius) border border-border bg-card p-4 gap-3 ${props.class ?? ""}`}
    >
      <If when={props.title}>
        <View class="gap-0.5">
          <Text class="text-sm font-semibold text-card-foreground">{props.title}</Text>
          <If when={props.subtitle}>
            <Text class="text-xs text-muted-foreground">{props.subtitle}</Text>
          </If>
        </View>
      </If>
      {props.children}
    </View>
  );
}
