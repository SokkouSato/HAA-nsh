import { Text, View } from "nsh";
import { Checkbox, Input, Select, Switch, type SelectItem } from "nsh/base";
import { UiIcon } from "./Icons";
import { cn, control, field, motion, radius, text } from "./theme";

function widthClass(width?: "short" | "medium" | "wide" | "full"): string {
  if (width === "short") return "w-[96px]";
  if (width === "wide") return "w-[560px]";
  if (width === "full") return "w-full";
  return "w-[240px]";
}

export interface UiInputProps {
  label: string;
  value: string;
  placeholder?: string;
  width?: "short" | "medium" | "wide" | "full";
  disabled?: boolean;
  invalid?: boolean;
  error?: string;
  errorTestID?: string;
  hideLabel?: boolean;
  testID?: string;
  controlTestID?: string;
  onChange: (value: string) => void;
}

/** WPF TextBox replica: #FFFFFF surface, 1px #858C97 border, 4px radius, 30px height. */
export function UiInput(props: UiInputProps) {
  return (
    <View class={cn(widthClass(props.width), field.group)}>
      <If when={!props.hideLabel}>
        <Text class={text.bodyMuted}>{props.label}</Text>
      </If>
      <View testID={props.controlTestID} class="w-full">
        <Input
          testID={props.testID}
          accessibilityLabel={props.label}
          value={props.value}
          placeholder={props.placeholder}
          readonly={props.disabled}
          onChange={({ value }) => props.onChange(value)}
          class={cn(
            radius.controlClass,
            "px-[6px] bg-card",
            props.invalid ? field.edgeInvalid : field.edgeIdle,
            props.disabled ? "opacity-55" : "",
            "text-[13px] leading-[19px] font-normal text-foreground placeholder:text-muted-foreground",
          )}
          style={{ height: control.inputHeight }}
        />
      </View>
      <If when={props.error}>
        <Text testID={props.errorTestID} class={text.error}>
          {props.error ?? ""}
        </Text>
      </If>
    </View>
  );
}

export interface UiSelectProps {
  label: string;
  value: string | null;
  items: SelectItem[];
  placeholder?: string;
  disabled?: boolean;
  hideLabel?: boolean;
  width?: "short" | "medium" | "wide" | "full";
  testID?: string;
  controlTestID?: string;
  onChange: (value: string | null) => void;
}

/** WPF ComboBox replica: #FFFFFF surface, 1px #858C97 border, 4px radius, 32px height. */
export function UiSelect(props: UiSelectProps) {
  const selectedLabel = () => {
    const found = props.items.find((item) => item.value === props.value);
    return found?.title ?? props.placeholder ?? "";
  };

  return (
    <View class={cn(widthClass(props.width), field.group)}>
      <If when={!props.hideLabel}>
        <Text class={text.bodyMuted}>{props.label}</Text>
      </If>
      <Select
        testID={props.testID}
        accessibilityLabel={props.label}
        items={props.items}
        value={props.value}
        disabled={props.disabled}
        onChange={({ value }) => props.onChange(value)}
        offset={4}
        margin={8}
        popupClass={cn(radius.controlClass, "bg-popover border border-border p-1 shadow-lg")}
        itemClass="px-[8px] py-[5px] rounded-[4px] text-[13px] leading-[19px] font-normal text-foreground hover:bg-accent focus:bg-accent-soft"
        trigger={
          <View
            testID={props.controlTestID}
            class={cn(
              "flex-row items-center justify-between",
              radius.controlClass,
              "px-[8px] bg-card border border-input hover:border-accent-border",
              props.disabled ? "opacity-55" : "",
              motion.soft,
            )}
            style={{ height: control.selectHeight, gap: 6 }}
          >
            <Text class="flex-1 text-[13px] leading-[19px] font-normal text-foreground truncate">
              {selectedLabel()}
            </Text>
            <UiIcon name="chevron-down" size={13} colorToken="muted-foreground" />
          </View>
        }
      />
    </View>
  );
}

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
      class={cn("flex-row-reverse items-center self-start py-1", props.disabled ? "opacity-55" : "")}
      style={{ gap: 10 }}
      trackClass={cn(
        "w-[34px] h-[18px] rounded-full p-[2px] justify-center bg-input",
        motion.soft,
        "checked:bg-primary",
      )}
      thumbClass={cn(
        "w-[14px] h-[14px] rounded-full bg-card",
        "transition-transform duration-150 motion-reduce:transition-none",
        "checked:translate-x-[16px]",
      )}
    >
      <Text class={text.body}>{props.label}</Text>
    </Switch>
  );
}

export interface UiCheckboxProps {
  label?: string;
  accessibilityLabel?: string;
  checked: boolean;
  indeterminate?: boolean;
  disabled?: boolean;
  testID?: string;
  onChange: (checked: boolean) => void;
}

/** WPF CheckBox replica: 16x16 #FFFFFF box with #858C97 border, #F0A020 fill + #1F2329 vector tick. */
export function UiCheckbox(props: UiCheckboxProps) {
  return (
    <Checkbox
      testID={props.testID}
      accessibilityLabel={props.accessibilityLabel ?? props.label ?? "选择"}
      checked={props.checked}
      indeterminate={props.indeterminate}
      disabled={props.disabled}
      onChange={({ checked }) => props.onChange(checked)}
      class={cn("flex-row items-center py-0.5", props.disabled ? "opacity-55" : "")}
      style={{ gap: 8 }}
      indicatorClass={cn(
        "w-[16px] h-[16px] rounded-[3px] items-center justify-center bg-card",
        "border border-input shrink-0",
        motion.soft,
        "checked:bg-primary checked:border-primary",
        "indeterminate:bg-primary indeterminate:border-primary",
      )}
      indicator={
        props.indeterminate ? (
          <View class="w-[8px] h-[2px] rounded-[1px] bg-primary-foreground" />
        ) : props.checked ? (
          <UiIcon name="check" size={12} colorToken="primary-foreground" strokeWidth={2.6} />
        ) : undefined
      }
    >
      <If when={Boolean(props.label)}>
        <Text class={text.body}>{props.label ?? ""}</Text>
      </If>
    </Checkbox>
  );
}
