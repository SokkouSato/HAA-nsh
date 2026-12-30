import { Text, View } from "nsh";
import { Button, Dialog, Input, Tab, Tabs } from "nsh/base";
import { UiIcon } from "./Icons";
import { button, cn, control, elev, motion, radius, text } from "./theme";

export interface UiTabItem {
  id: string;
  label: string;
  testID?: string;
}

export interface UiTabBarProps {
  items: readonly UiTabItem[];
  active: string;
  accessibilityLabel: string;
  testID?: string;
  onSelect: (id: string) => void;
}

/** Exact MainWindow.xaml 4-tab underline bar built on nsh/base Tabs + Tab (`HaaUnderlineTabItemStyle`). */
export function UiTabBar(props: UiTabBarProps) {
  return (
    <Tabs
      testID={props.testID}
      orientation="horizontal"
      accessibilityLabel={props.accessibilityLabel}
      indicatorClass="bottom-0 h-[2.5px] bg-accent-border"
      class="flex-row items-center px-[12px] bg-card border-b border-border"
      style={{ gap: 2 }}
    >
      <Each of={props.items} key={(item) => item.id}>
        {(item) => {
          const selected = () => props.active === item().id;
          return (
            <Tab
              testID={item().testID}
              accessibilityLabel={item().label}
              selected={selected()}
              onPress={() => props.onSelect(item().id)}
              class={cn(
                "h-[40px] px-[18px] rounded-t-[4px] flex-row items-center justify-center",
                "bg-transparent hover:bg-accent",
                motion.soft,
                "focus-visible:border-2 focus-visible:border-ring",
              )}
            >
              <Text
                class={cn(
                  "text-[14px] leading-[20px] font-medium",
                  selected() ? "text-accent-text" : "text-muted-foreground",
                )}
              >
                {item().label}
              </Text>
            </Tab>
          );
        }}
      </Each>
    </Tabs>
  );
}

/** Centered sub-tab bar matching CopilotView.xaml `HaaUnderlineTabRadioStyle` built on nsh/base Tabs + Tab. */
export function UiSubTabs(props: UiTabBarProps) {
  return (
    <Tabs
      testID={props.testID}
      orientation="horizontal"
      accessibilityLabel={props.accessibilityLabel}
      indicatorClass="bottom-0 h-[2.5px] bg-accent-border"
      class="flex-row items-center justify-center"
      style={{ gap: 4 }}
    >
      <Each of={props.items} key={(item) => item.id}>
        {(item) => {
          const selected = () => props.active === item().id;
          return (
            <Tab
              testID={item().testID}
              accessibilityLabel={item().label}
              selected={selected()}
              onPress={() => props.onSelect(item().id)}
              class={cn(
                "h-[32px] min-w-[96px] px-[14px] rounded-t-[4px] flex-row items-center justify-center",
                "bg-transparent selected:bg-muted hover:bg-accent",
                motion.soft,
                "focus-visible:border-2 focus-visible:border-ring",
              )}
            >
              <Text
                class={cn(
                  "text-[13px] leading-[19px] font-medium",
                  selected() ? "text-accent-text" : "text-muted-foreground",
                )}
              >
                {item().label}
              </Text>
            </Tab>
          );
        }}
      </Each>
    </Tabs>
  );
}

export interface UiRailNavProps {
  items: readonly UiTabItem[];
  active: string;
  searchQuery?: string;
  searchPlaceholder?: string;
  onSearchChange?: (val: string) => void;
  searchTestID?: string;
  accessibilityLabel: string;
  testID?: string;
  onSelect: (id: string) => void;
}

/**
 * Exact 205px left navigation rail matching SettingsView.xaml & ToolboxView.xaml:
 * nsh/base vertical Tabs + Tab with native #FFF6E6 selection indicator and 3x14px #F0A020 bar.
 */
export function UiRailNav(props: UiRailNavProps) {
  return (
    <View
      testID={props.testID}
      class="w-[205px] shrink-0 bg-card p-[10px] flex-col"
      style={{ gap: 8 }}
    >
      <If when={props.onSearchChange !== undefined}>
        <View
          class={cn(
            "flex-row items-center px-[8px] bg-card border border-input focus-within:border-accent-border",
            radius.controlClass,
          )}
          style={{ height: control.inputHeight, gap: 6 }}
        >
          <UiIcon name="search" size={13} colorToken="muted-foreground" />
          <Input
            testID={props.searchTestID}
            accessibilityLabel={props.searchPlaceholder ?? "搜索"}
            value={props.searchQuery ?? ""}
            placeholder={props.searchPlaceholder ?? "搜索"}
            onChange={({ value }) => props.onSearchChange?.(value)}
            class="flex-1 min-w-0 bg-transparent text-[13px] leading-[19px] font-normal text-foreground placeholder:text-muted-foreground"
          />
        </View>
      </If>

      <Tabs
        orientation="vertical"
        accessibilityLabel={props.accessibilityLabel}
        indicatorClass="inset-x-0 rounded-[4px] bg-accent-soft"
        class="flex-col"
        style={{ gap: 2 }}
      >
        <Each of={props.items} key={(item) => item.id}>
          {(item) => {
            const selected = () => props.active === item().id;
            return (
              <Tab
                testID={item().testID}
                accessibilityLabel={item().label}
                selected={selected()}
                onPress={() => props.onSelect(item().id)}
                class={cn(
                  "flex-row items-center h-[34px] pr-[10px] pl-0 rounded-[4px]",
                  "bg-transparent hover:bg-accent",
                  motion.soft,
                  "focus-visible:border-2 focus-visible:border-ring",
                )}
                style={{ gap: 7 }}
              >
                <View
                  class={cn(
                    "w-[3px] h-[14px] rounded-[1.5px] shrink-0",
                    selected() ? "bg-primary" : "bg-transparent",
                  )}
                />
                <Text
                  class={cn(
                    "flex-1 text-[13px] leading-[20px] font-normal truncate",
                    selected() ? "text-accent-text" : "text-foreground",
                  )}
                >
                  {item().label}
                </Text>
              </Tab>
            );
          }}
        </Each>
      </Tabs>
    </View>
  );
}

export interface UiConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel: string;
  busy?: boolean;
  testID?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export function UiConfirmDialog(props: UiConfirmDialogProps) {
  return (
    <Dialog
      testID={props.testID}
      open={props.open}
      animation="fade"
      accessibilityLabel={props.title}
      accessibilityDescription={props.description}
      role="alertdialog"
      closeOnEscape={true}
      closeOnBackdropPress={true}
      onCancel={() => props.onCancel()}
      backdropClass="bg-[#1f232966]"
      class={cn(radius.surfaceClass, "bg-card border border-border p-4 gap-4 w-[360px]", elev.overlay)}
    >
      <View class="gap-1">
        <Text class={text.title}>{props.title}</Text>
        <Text class={text.body}>{props.description}</Text>
      </View>
      <View class="flex-row items-center justify-end" style={{ gap: 8 }}>
        <Button
          testID={props.testID ? `${props.testID}-cancel` : undefined}
          accessibilityLabel={props.cancelLabel}
          onPress={() => props.onCancel()}
          class={cn(button.base, radius.controlClass, "h-[30px] px-3.5", button.secondary)}
        >
          <Text class={button.label.secondary}>{props.cancelLabel}</Text>
        </Button>
        <Button
          testID={props.testID ? `${props.testID}-confirm` : undefined}
          accessibilityLabel={props.confirmLabel}
          disabled={props.busy}
          busy={props.busy}
          onPress={() => props.onConfirm()}
          class={cn(
            button.base,
            radius.buttonClass,
            "h-[30px] px-3.5",
            props.busy ? "opacity-55" : "",
            button.dangerSolid,
          )}
        >
          <Text class={button.label.dangerSolid}>{props.confirmLabel}</Text>
        </Button>
      </View>
    </Dialog>
  );
}
