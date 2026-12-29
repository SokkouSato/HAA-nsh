import { Text } from "nsh";
import { Switch } from "nsh/base";

export interface UiSwitchProps {
  label: string;
  checked: boolean;
  disabled?: boolean;
  testID?: string;
  onChange: (checked: boolean) => void;
}

export function UiSwitch(props: UiSwitchProps) {
  return (
    <Switch
      testID={props.testID}
      accessibilityLabel={props.label}
      checked={props.checked}
      disabled={props.disabled}
      onChange={({ checked }) => props.onChange(checked)}
      class="flex-row items-center gap-2.5 disabled:opacity-45"
      trackClass="w-10 h-6 rounded-full bg-input border border-border p-0.5 justify-center transition-colors duration-150 motion-reduce:transition-none checked:bg-primary checked:border-primary"
      thumbClass="w-4 h-4 rounded-full bg-card border border-border transition-transform duration-150 motion-reduce:transition-none checked:translate-x-4"
    >
      <Text class="text-sm text-foreground">{props.label}</Text>
    </Switch>
  );
}
