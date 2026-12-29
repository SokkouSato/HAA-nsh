import { Text, View } from "nsh";
import { Input } from "nsh/base";

export interface UiInputProps {
  label: string;
  value: string;
  placeholder?: string;
  disabled?: boolean;
  testID?: string;
  onChange: (value: string) => void;
}

export function UiInput(props: UiInputProps) {
  return (
    <View class="gap-1">
      <Text class="text-xs font-medium text-muted-foreground">{props.label}</Text>
      <Input
        testID={props.testID}
        accessibilityLabel={props.label}
        value={props.value}
        placeholder={props.placeholder}
        readonly={props.disabled}
        onChange={({ value }) => props.onChange(value)}
        class="h-9 rounded-(--radius) border border-input bg-card px-3 text-sm text-foreground"
      />
    </View>
  );
}
