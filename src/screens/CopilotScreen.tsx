import { Scroll, Text, View } from "nsh";
import { Toolbar, ToolbarSeparator } from "nsh/base";
import { SUPPORT_RULE_PRESETS } from "../engine/rules";
import {
  appliedSupportPreset,
  applySupportPresetToDraft,
  catalogData,
  isBusy,
  isRunActive,
  previewCommitment,
  previewDraft,
  selectedPresetId,
  selectedTaskEntry,
  selectSupportPreset,
  setActiveTab,
  setRuleExpression,
  stopConditionExpr,
  stopConditionValidation,
  supportFilterExpr,
  supportFilterValidation,
  supportScoreExpr,
  supportScoreValidation,
} from "../engine/store";
import { taskSupportsFormation } from "../engine/types";
import {
  radius,
  text,
  UiButton,
  UiInput,
  UiSelect,
  UiSubTabs,
  type UiTabItem,
} from "../ui";
import { useState } from "../ui/useState";

const COPILOT_SUBTABS: readonly UiTabItem[] = [
  { id: "support", label: "助战策略", testID: "subtab-support" },
  { id: "stop", label: "停止条件", testID: "subtab-stop" },
];

interface ExpressionFieldProps {
  label: string;
  statusID: string;
  inputID: string;
  errorID: string;
  value: string;
  errors: string[];
  placeholder: string;
  onChange: (value: string) => void;
}

function ExpressionField(props: ExpressionFieldProps) {
  return (
    <View class="gap-1.5">
      <View class="flex-row items-center" style={{ gap: 8 }}>
        <Text class={text.caption}>{props.label}</Text>
        <If when={props.errors.length > 0}>
          <Text testID={props.statusID} class={text.error}>
            语法错误
          </Text>
        </If>
      </View>
      <UiInput
        testID={props.inputID}
        label={props.label}
        hideLabel
        width="wide"
        value={props.value}
        placeholder={props.placeholder}
        invalid={props.errors.length > 0}
        onChange={props.onChange}
      />
      <Each of={props.errors} key={(err) => err}>
        {(err) => (
          <Text testID={props.errorID} class={text.error}>
            {err()}
          </Text>
        )}
      </Each>
    </View>
  );
}

/** Exact CopilotView.xaml replica: top centered sub-tabs + toolbar row + scrollable rule workspace. */
export function CopilotScreen() {
  const subTab = useState<"support" | "stop">("support");

  const presetItems = () => [
    ...SUPPORT_RULE_PRESETS.map((p) => ({ value: p.id, title: p.label })),
    { value: "custom", title: "自定义" },
  ];

  const taskLabel = () => {
    const spec = catalogData()?.tasks.find((t) => t.entry === selectedTaskEntry());
    return spec?.label || spec?.name || selectedTaskEntry();
  };

  const supportsFormation = () =>
    taskSupportsFormation(
      catalogData()?.tasks.find((t) => t.entry === selectedTaskEntry()) ?? null,
    );

  const expressionsValid = () =>
    supportFilterValidation().valid &&
    supportScoreValidation().valid &&
    stopConditionValidation().valid;

  return (
    <View testID="screen-copilot" class="flex-1 basis-0 bg-card flex-col">
      <View
        class="bg-card border-b border-border px-[16px] pt-[4px] pb-[10px] flex-col items-center"
        style={{ gap: 8 }}
      >
        <UiSubTabs
          testID="copilot-subtabs"
          accessibilityLabel="策略分类"
          items={COPILOT_SUBTABS}
          active={subTab()}
          onSelect={(id) => subTab.set(id as "support" | "stop")}
        />

        <Toolbar
          accessibilityLabel="策略操作"
          class="flex-row items-center justify-center"
          style={{ gap: 8 }}
        >
          <View testID="rules-preset-field" class="w-[220px]">
            <UiSelect
              testID="preset-select"
              controlTestID="preset-select-control"
              label="预设"
              hideLabel
              value={selectedPresetId()}
              items={presetItems()}
              width="full"
              onChange={(val) => {
                if (val) selectSupportPreset(val);
              }}
            />
          </View>
          <ToolbarSeparator class="w-[1px] h-[18px] bg-border mx-[2px] self-center" />
          <UiButton
            testID="btn-apply-support-preset"
            label="应用到队列"
            size="md"
            variant="primary"
            class="self-center"
            disabled={isBusy() || isRunActive() || !supportsFormation() || !expressionsValid()}
            onPress={() => applySupportPresetToDraft()}
          />
          <If when={appliedSupportPreset()}>
            <UiButton
              testID="btn-rules-preview"
              label="生成预览"
              size="md"
              variant="secondary"
              class="self-center"
              disabled={isBusy() || isRunActive()}
              onPress={() => {
                void previewDraft().then(() => {
                  if (previewCommitment()) setActiveTab("run");
                });
              }}
            />
          </If>
        </Toolbar>
      </View>

      <Scroll style={{ flexGrow: 1, flexBasis: 0 }} contentClass="px-[24px] py-[18px]">
        <View class="w-full max-w-[660px] flex-col" style={{ gap: 14 }}>
          <If when={!supportsFormation()}>
            <Text testID="rules-formation-badge" class={text.caption}>
              {`${taskLabel()} 不使用助战编队`}
            </Text>
          </If>

          <If when={appliedSupportPreset()}>
            {(applied) => (
              <View
                testID="applied-support-card"
                class={`px-[12px] py-[8px] bg-accent-soft ${radius.controlClass}`}
              >
                <Text testID="applied-support-label" class={text.body}>
                  {`已应用：${applied().label}`}
                </Text>
              </View>
            )}
          </If>

          <If when={subTab() === "support"}>
            <View class="flex-col" style={{ gap: 14 }}>
              <ExpressionField
                label="助战筛选"
                statusID="rules-filter-status"
                inputID="rules-filter-input"
                errorID="rules-filter-error"
                value={supportFilterExpr()}
                errors={supportFilterValidation().errors}
                placeholder="is_friend && level >= 80"
                onChange={(v) => setRuleExpression("filter", v)}
              />
              <ExpressionField
                label="助战评分"
                statusID="rules-score-status"
                inputID="rules-score-input"
                errorID="rules-score-error"
                value={supportScoreExpr()}
                errors={supportScoreValidation().errors}
                placeholder="level * 2 + skill * 15 + is_friend * 100"
                onChange={(v) => setRuleExpression("score", v)}
              />
            </View>
          </If>

          <If when={subTab() === "stop"}>
            <ExpressionField
              label="停止条件"
              statusID="rules-stop-status"
              inputID="rules-stop-input"
              errorID="rules-stop-error"
              value={stopConditionExpr()}
              errors={stopConditionValidation().errors}
              placeholder="runs >= 3 || remaining_ap < 25"
              onChange={(v) => setRuleExpression("stop", v)}
            />
          </If>
        </View>
      </Scroll>
    </View>
  );
}
