import type { JSX } from "nsh";
import { Text, View } from "nsh";
import {
  Accordion,
  AccordionHeader,
  AccordionItem,
  AccordionPanel,
  AccordionTrigger,
} from "nsh/base";
import { UiIcon } from "./Icons";
import { cn, motion, pageAction, text } from "./theme";

export interface UiSectionProps {
  title?: string;
  action?: JSX.Element;
  testID?: string;
  titleRowTestID?: string;
  actionTestID?: string;
  class?: string;
  children?: JSX.Element;
}

export function UiSection(props: UiSectionProps) {
  return (
    <View testID={props.testID} class={props.class} style={{ gap: 8 }}>
      <If when={props.title}>
        <View testID={props.titleRowTestID} class={pageAction.row}>
          <View class={pageAction.title}>
            <Text class={cn(text.title, "truncate")}>{props.title ?? ""}</Text>
          </View>
          <If when={props.action}>
            <View
              testID={props.actionTestID}
              class={pageAction.zone}
              style={{ gap: pageAction.gap }}
            >
              {props.action}
            </View>
          </If>
        </View>
      </If>
      <View class="gap-3">{props.children}</View>
    </View>
  );
}

/** Exact replica of HaaLabeledDividerStyle (`─── 标题 ──────────`). */
export function UiLabeledDivider(props: { label: string; class?: string }) {
  return (
    <View class={cn("flex-row items-center my-[10px]", props.class)} style={{ gap: 8 }}>
      <View class="w-[18px] h-[1px] bg-border shrink-0" />
      <Text class={text.caption}>{props.label}</Text>
      <View class="flex-1 h-[1px] bg-border" />
    </View>
  );
}

export interface UiAccordionProps {
  value: string[];
  multiple?: boolean;
  onChange: (value: string[]) => void;
  testID?: string;
  class?: string;
  children?: JSX.Element;
}

/** Native nsh/base Accordion container matching SettingsView.xaml collapsibles. */
export function UiAccordion(props: UiAccordionProps) {
  return (
    <Accordion
      testID={props.testID}
      multiple={props.multiple ?? true}
      value={props.value}
      onChange={({ value }) => props.onChange(value)}
      class={cn("flex-col", props.class)}
    >
      {props.children}
    </Accordion>
  );
}

export interface UiAccordionItemProps {
  value: string;
  title: string;
  level?: number;
  action?: JSX.Element;
  testID?: string;
  triggerTestID?: string;
  titleRowTestID?: string;
  actionTestID?: string;
  children?: JSX.Element;
}

/**
 * Exact replica of HaaSettingsExpanderStyle using nsh/base AccordionItem/Header/Trigger/Panel:
 * 1px bottom border, hover tint, reveal animation, vector chevron rotating on expand.
 */
export function UiAccordionItem(props: UiAccordionItemProps) {
  return (
    <AccordionItem
      testID={props.testID}
      value={props.value}
      class="border-b border-border pb-[14px] mb-[6px]"
    >
      <AccordionHeader
        level={props.level ?? 2}
        testID={props.titleRowTestID}
        class="flex-row items-center justify-between"
        style={{ gap: 8 }}
      >
        <AccordionTrigger
          testID={props.triggerTestID ?? (props.testID ? `${props.testID}-trigger` : undefined)}
          accessibilityLabel={props.title}
          class={cn(
            "group flex-1 basis-0 min-w-0 flex-row items-center justify-between px-[4px] py-[10px] rounded-[4px]",
            "bg-transparent hover:bg-accent focus-visible:border-2 focus-visible:border-ring",
            motion.soft,
          )}
        >
          <Text class={cn(text.title, "truncate")}>{props.title}</Text>
          <View class="transition-transform duration-150 group-aria-expanded:rotate-180 ml-2 shrink-0">
            <UiIcon name="chevron-down" size={14} colorToken="muted-foreground" />
          </View>
        </AccordionTrigger>
        <If when={props.action}>
          <View testID={props.actionTestID} class={pageAction.zone} style={{ gap: pageAction.gap }}>
            {props.action}
          </View>
        </If>
      </AccordionHeader>

      <AccordionPanel reveal accessibilityLabel={props.title}>
        <View class="px-[4px] pt-[6px]" style={{ gap: 10 }}>
          {props.children}
        </View>
      </AccordionPanel>
    </AccordionItem>
  );
}

export interface UiStatProps {
  label: string;
  value: string;
  testID?: string;
  valueTestID?: string;
}

export function UiStat(props: UiStatProps) {
  return (
    <View testID={props.testID} class="gap-0.5">
      <Text class={text.caption}>{props.label}</Text>
      <Text testID={props.valueTestID} class={text.numTitle}>
        {props.value}
      </Text>
    </View>
  );
}
