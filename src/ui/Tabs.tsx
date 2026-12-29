import { Text } from "nsh";
import { Tab, Tabs } from "nsh/base";

export interface UiTabOption<T extends string> {
  id: T;
  label: string;
}

export interface UiTabsProps<T extends string> {
  items: readonly UiTabOption<T>[];
  active: T;
  accessibilityLabel: string;
  onSelect: (id: T) => void;
}

export function UiTabs<T extends string>(props: UiTabsProps<T>) {
  return (
    <Tabs
      orientation="horizontal"
      accessibilityLabel={props.accessibilityLabel}
      class="flex-row items-center gap-1 rounded-(--radius) border border-border bg-muted p-1"
      indicatorClass="inset-y-1 rounded-(--radius) bg-card border border-border"
    >
      <Each of={props.items} key={(item) => item.id}>
        {(item) => {
          const isSelected = () => props.active === item().id;
          return (
            <Tab
              selected={isSelected()}
              accessibilityLabel={item().label}
              onPress={() => props.onSelect(item().id)}
              class="flex-1 h-8 px-3 rounded-(--radius) items-center justify-center active:opacity-75"
            >
              <Text
                class={
                  isSelected()
                    ? "text-xs font-semibold text-foreground transition-colors duration-150 motion-reduce:transition-none"
                    : "text-xs font-medium text-muted-foreground transition-colors duration-150 motion-reduce:transition-none"
                }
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
