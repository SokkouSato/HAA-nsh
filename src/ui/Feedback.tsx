import { Text, View } from "nsh";
import { Button } from "nsh/base";
import { button, cn, motion, text } from "./theme";

export interface UiErrorBarProps {
  label: string;
  actionLabel?: string;
  onAction?: () => void;
  testID?: string;
}

/** Exact MainWindow.xaml slim non-blocking error banner. */
export function UiErrorBar(props: UiErrorBarProps) {
  return (
    <View
      testID={props.testID}
      role="alert"
      class="flex-row items-center justify-between px-[12px] py-[6px] bg-danger-soft border-b border-danger-line"
      style={{ gap: 12 }}
    >
      <Text class={cn(text.error, "flex-1 min-w-0 truncate")}>{props.label}</Text>
      <If when={props.actionLabel}>
        <Button
          testID={props.testID ? `${props.testID}-action` : undefined}
          accessibilityLabel={props.actionLabel ?? ""}
          onPress={() => props.onAction?.()}
          class={cn(
            "px-[10px] py-[2px] rounded-[4px] shrink-0 bg-transparent hover:bg-danger-line",
            motion.soft,
            "focus-visible:border-2 focus-visible:border-ring",
          )}
        >
          <Text class={button.label.danger}>{props.actionLabel ?? ""}</Text>
        </Button>
      </If>
    </View>
  );
}

export interface UiEmptyStateProps {
  title: string;
  testID?: string;
}

export function UiEmptyState(props: UiEmptyStateProps) {
  return (
    <View testID={props.testID} class="items-center justify-center py-[18px]">
      <Text class={text.bodyMuted}>{props.title}</Text>
    </View>
  );
}
