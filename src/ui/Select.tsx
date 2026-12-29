import { Text, View } from "nsh";
import { Select, type SelectItem } from "nsh/base";

export interface UiSelectProps {
  label: string;
  value: string | null;
  items: SelectItem[];
  placeholder?: string;
  disabled?: boolean;
  testID?: string;
  onChange: (value: string | null) => void;
}

export function UiSelect(props: UiSelectProps) {
  const selectedLabel = () => {
    const found = props.items.find((i) => i.value === props.value);
    return found?.title ?? props.placeholder ?? "Select";
  };

  return (
    <View class="gap-1">
      <Text class="text-xs font-medium text-muted-foreground">{props.label}</Text>
      <Select
        testID={props.testID}
        accessibilityLabel={props.label}
        items={props.items}
        value={props.value}
        disabled={props.disabled}
        onChange={({ value }) => props.onChange(value)}
        offset={4}
        margin={8}
        popupClass="rounded-(--radius) border border-border bg-popover p-1.5"
        itemClass="rounded-(--radius) px-2.5 py-2 focus:bg-accent active:opacity-75 disabled:opacity-45"
        trigger={
          <View class="h-9 flex-row items-center justify-between rounded-(--radius) border border-input bg-card px-3">
            <Text class="text-sm text-foreground">{selectedLabel()}</Text>
            <Text class="text-xs text-muted-foreground">[v]</Text>
          </View>
        }
      />
    </View>
  );
}
