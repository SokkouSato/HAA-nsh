import { Text } from "nsh";
import { Checkbox } from "nsh/base";

export interface UiCheckboxProps {
  label: string;
  checked: boolean;
  disabled?: boolean;
  testID?: string;
  onChange: (checked: boolean) => void;
}

export function UiCheckbox(props: UiCheckboxProps) {
  return (
    <Checkbox
      testID={props.testID}
      accessibilityLabel={props.label}
      checked={props.checked}
      disabled={props.disabled}
      onChange={({ checked }) => props.onChange(checked)}
      class="flex-row items-center gap-2.5 py-1 disabled:opacity-45"
      indicatorClass="w-4 h-4 rounded border border-input bg-card items-center justify-center transition-colors duration-150 motion-reduce:transition-none checked:bg-primary checked:border-primary"
      indicator={
        props.checked ? (
          <Text class="text-xs font-bold text-primary-foreground">x</Text>
        ) : undefined
      }
    >
      <Text class="text-sm text-foreground">{props.label}</Text>
    </Checkbox>
  );
}
