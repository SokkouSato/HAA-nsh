import { List, Scroll, Text, View } from "nsh";
import { Button, Select, Toolbar, ToolbarSeparator } from "nsh/base";
import { validateInputVerify } from "../engine/rules";
import {
  addDraftTask,
  allDraftTasksEnabled,
  appliedSupportPreset,
  cancelActiveRun,
  catalogData,
  checkboxChoices,
  draftQueue,
  engineState,
  eventRecords,
  hasInvalidVisibleInputs,
  hasOutcomeUnknown,
  inputValues,
  isBusy,
  isCancelBusy,
  isRunActive,
  lastIntentState,
  moveDraftTask,
  optionChoices,
  pollEventsOnce,
  previewCommitment,
  previewDraft,
  refreshAll,
  removeDraftTask,
  resolveEffectiveCheckboxCases,
  resolveEffectiveOptionCase,
  resolveInputFieldValue,
  resolveVisibleOptions,
  selectDraftTask,
  selectedDraftKey,
  selectedTaskEntry,
  setAllDraftTasksEnabled,
  setInputValue,
  setOptionChoice,
  submitPreviewedRun,
  toggleCheckboxCase,
  toggleDraftTaskEnabled,
} from "../engine/store";
import { type CatalogOptionSpec, type ResourceMetric } from "../engine/types";
import {
  cn,
  control,
  motion,
  pageAction,
  radius,
  rowColumn,
  text,
  UiButton,
  UiCheckbox,
  UiConfirmDialog,
  UiEmptyState,
  UiIcon,
  UiIconButton,
  UiInput,
  UiLabeledDivider,
  UiSelect,
  UiSwitch,
} from "../ui";
import { useState } from "../ui/useState";

function resolveSwitchCases(spec: CatalogOptionSpec) {
  const cases = spec.cases ?? [];
  const onCase =
    cases.find((c) => c.name === "Yes" || c.name === "true" || c.name === "on") ?? cases[0];
  const offCase = cases.find((c) => c.name !== onCase?.name) ?? cases[1];
  return { onCase, offCase };
}

function formatMetric(val: number | ResourceMetric | null | undefined): string {
  if (val === null || val === undefined) return "-";
  const num = typeof val === "number" ? val : val.value;
  return num === null || num === undefined ? "-" : String(num);
}

/** Exact TaskQueueView.xaml 3-column replica: Queue (1.05*) | Options (1.25*) | Log (1.20*). */
export function RunScreen() {
  const askForceStop = useState(false);

  const taskItems = () =>
    (catalogData()?.tasks ?? []).map((t) => ({
      value: t.entry,
      title: t.label || t.name || t.entry,
    }));

  const taskLabel = (entry: string) => {
    const spec = catalogData()?.tasks.find((t) => t.entry === entry);
    return spec?.label || spec?.name || entry;
  };

  const currentTask = () => {
    const entry = selectedTaskEntry();
    return catalogData()?.tasks.find((t) => t.entry === entry) ?? null;
  };

  const optionSpec = (name: string): CatalogOptionSpec | null =>
    catalogData()?.options[name] ?? null;

  const visibleOptions = () =>
    resolveVisibleOptions(catalogData(), currentTask(), optionChoices(), checkboxChoices());

  const optionItems = (name: string) =>
    (optionSpec(name)?.cases ?? []).map((c) => ({
      value: c.name,
      title: c.label || c.name,
    }));

  const selectedOptionValue = (name: string) =>
    resolveEffectiveOptionCase(catalogData(), name, optionChoices());

  const taskSupportsFormation = () =>
    Boolean(currentTask()?.capabilities && !Array.isArray(currentTask()?.capabilities));

  const editingLocked = () => isBusy() || isRunActive();

  const apText = () => {
    const ap = engineState()?.appState?.ap;
    if (!ap) return "-";
    return ap.upperLimit ? `${ap.value}/${ap.upperLimit}` : String(ap.value);
  };

  const runState = () => {
    if (hasOutcomeUnknown()) return "OutcomeUnknown";
    const snap = engineState();
    return snap?.activeState ?? snap?.activeRun?.state ?? lastIntentState() ?? "Idle";
  };

  const hasActiveRun = () =>
    Boolean(engineState()?.activeIntentId ?? engineState()?.activeRun?.intentId) || isRunActive();

  const queueSelectAllState = () => allDraftTasksEnabled();

  const hasAnyEnabledTask = () => draftQueue().some((item) => item.enabled);

  return (
    <View
      testID="screen-run"
      class="flex-1 basis-0 bg-card px-[16px] pb-[14px] flex-row"
      style={{ gap: 12 }}
    >
      {/* Column 1: Rounded Task Queue Card + Summary + Start/Preview */}
      <View
        testID="run-col-queue"
        class="flex-col justify-between min-w-0"
        style={{ flexGrow: 105, flexBasis: 0, minWidth: 240, gap: 10 }}
      >
        <View
          testID="queue-card"
          class={cn(
            radius.surfaceClass,
            "flex-1 basis-0 flex-col bg-card border border-border overflow-hidden",
          )}
        >
          <View class="px-[10px] py-[8px] border-b border-border flex-row items-center justify-between">
            <UiCheckbox
              testID="queue-select-all"
              label="任务队列"
              checked={queueSelectAllState() === true}
              indeterminate={queueSelectAllState() === "mixed"}
              disabled={editingLocked() || draftQueue().length === 0}
              onChange={(checked) => setAllDraftTasksEnabled(checked)}
            />
          </View>

          <If when={draftQueue().length > 0} else={<UiEmptyState title="暂无任务" />}>
            <Scroll style={{ flexGrow: 1, flexBasis: 0 }}>
              <View class="p-[6px]" style={{ gap: 2 }}>
                <Each of={draftQueue()} key={(item) => item.key}>
                  {(item, index) => {
                    const isSelected = () => selectedDraftKey() === item().key;
                    return (
                      <View
                        testID={`queue-row-${item().key}`}
                        class={cn(
                          radius.controlClass,
                          "h-[34px] px-[8px] flex-row items-center justify-between",
                          isSelected() ? "bg-accent-soft" : "bg-transparent hover:bg-accent",
                        )}
                        style={{ gap: 6 }}
                      >
                        <UiCheckbox
                          testID={`queue-check-${item().key}`}
                          accessibilityLabel={`启用 ${taskLabel(item().entry)}`}
                          checked={item().enabled}
                          disabled={editingLocked()}
                          onChange={() => toggleDraftTaskEnabled(item().key)}
                        />
                        <Button
                          testID={`queue-select-${item().key}`}
                          accessibilityLabel={taskLabel(item().entry)}
                          onPress={() => selectDraftTask(item().key)}
                          class="flex-1 basis-0 min-w-0 h-[28px] px-[4px] flex-row items-center bg-transparent"
                        >
                          <Text
                            class={cn(
                              "truncate text-[13px] leading-[20px] font-normal",
                              isSelected() ? "text-accent-text" : "text-foreground",
                            )}
                          >
                            {taskLabel(item().entry)}
                          </Text>
                        </Button>
                        <View testID={`queue-actions-${item().key}`} class={rowColumn.actions}>
                          <UiIconButton
                            testID={`queue-up-${item().key}`}
                            icon="arrow-up"
                            accessibilityLabel="上移"
                            disabled={editingLocked() || index() === 0}
                            onPress={() => moveDraftTask(item().key, -1)}
                          />
                          <UiIconButton
                            testID={`queue-down-${item().key}`}
                            icon="arrow-down"
                            accessibilityLabel="下移"
                            disabled={editingLocked() || index() === draftQueue().length - 1}
                            onPress={() => moveDraftTask(item().key, 1)}
                          />
                          <UiIconButton
                            testID={`queue-remove-${item().key}`}
                            icon="trash"
                            accessibilityLabel="删除"
                            disabled={editingLocked()}
                            onPress={() => removeDraftTask(item().key)}
                          />
                        </View>
                      </View>
                    );
                  }}
                </Each>
              </View>
            </Scroll>
          </If>

          <Toolbar
            accessibilityLabel="队列工具"
            class="border-t border-border px-[8px] py-[6px] bg-card flex-row items-center"
            style={{ gap: 4 }}
          >
            <Select
              testID="task-select"
              accessibilityLabel="添加任务"
              items={taskItems()}
              value={null}
              disabled={editingLocked()}
              onChange={({ value }) => {
                if (value) addDraftTask(value);
              }}
              offset={4}
              margin={8}
              popupClass={cn(radius.controlClass, "bg-popover border border-border p-1 shadow-lg")}
              itemClass="px-[8px] py-[5px] rounded-[4px] text-[13px] leading-[19px] font-normal text-foreground hover:bg-accent focus:bg-accent-soft"
              trigger={
                <View
                  testID="task-select-control"
                  class={cn(
                    "h-[26px] px-[8px] rounded-[4px] flex-row items-center bg-transparent hover:bg-accent",
                    motion.soft,
                    editingLocked() ? motion.disabled : "",
                  )}
                  style={{ gap: 4 }}
                >
                  <UiIcon name="plus" size={12} colorToken="foreground" />
                  <Text class={text.body}>添加</Text>
                </View>
              }
            />
            <ToolbarSeparator class="w-[1px] h-[16px] bg-border mx-[2px]" />
            <UiButton
              testID="btn-select-all"
              label="全选"
              size="sm"
              variant="quiet"
              disabled={editingLocked() || draftQueue().length === 0}
              onPress={() => setAllDraftTasksEnabled(true)}
            />
            <ToolbarSeparator class="w-[1px] h-[16px] bg-border mx-[2px]" />
            <UiButton
              testID="btn-clear-all"
              label="清空"
              size="sm"
              variant="quiet"
              disabled={editingLocked() || draftQueue().length === 0}
              onPress={() => setAllDraftTasksEnabled(false)}
            />
          </Toolbar>
        </View>

        <View class="flex-col" style={{ gap: 10 }}>
          <View class="flex-row items-center justify-between px-[4px]" style={{ gap: 8 }}>
            <View class="flex-row items-center" style={{ gap: 4 }}>
              <Text class={text.caption}>体力</Text>
              <Text testID="overview-ap" class={text.mono}>
                {apText()}
              </Text>
            </View>
            <View class="flex-row items-center" style={{ gap: 4 }}>
              <Text class={text.caption}>源石</Text>
              <Text class={text.mono}>{formatMetric(engineState()?.appState?.stone)}</Text>
            </View>
            <View class="flex-row items-center" style={{ gap: 4 }}>
              <Text class={text.caption}>金币</Text>
              <Text class={text.mono}>{formatMetric(engineState()?.appState?.coin)}</Text>
            </View>
          </View>

          <If
            when={hasActiveRun()}
            else={
              <View testID="run-actions" class="flex-row items-center" style={{ gap: 8 }}>
                <View class="flex-1 basis-0">
                  <UiButton
                    testID="btn-preview"
                    label="预览"
                    size="lg"
                    variant="secondary"
                    full
                    disabled={editingLocked() || !hasAnyEnabledTask() || hasInvalidVisibleInputs()}
                    onPress={() => void previewDraft()}
                  />
                </View>
                <View class="flex-1 basis-0">
                  <UiButton
                    testID="btn-submit"
                    label="Link Start!"
                    size="lg"
                    variant="primary"
                    full
                    disabled={editingLocked() || !previewCommitment()}
                    onPress={() => void submitPreviewedRun()}
                  />
                </View>
              </View>
            }
          >
            <View testID="run-actions" class="flex-row items-center" style={{ gap: 8 }}>
              <View class="flex-1 basis-0">
                <UiButton
                  testID="btn-cancel"
                  label="停止"
                  size="lg"
                  variant="secondary"
                  full
                  disabled={isCancelBusy()}
                  onPress={() => void cancelActiveRun(false)}
                />
              </View>
              <View class="flex-1 basis-0">
                <UiButton
                  testID="btn-force-stop"
                  label="强制停止"
                  size="lg"
                  variant="danger"
                  full
                  disabled={isCancelBusy()}
                  onPress={() => askForceStop.set(true)}
                />
              </View>
            </View>
          </If>
        </View>
      </View>

      {/* Column 2: Selected Task Options */}
      <View
        testID="run-col-options"
        class="flex-col min-w-0"
        style={{ flexGrow: 125, flexBasis: 0, minWidth: 285, gap: 8 }}
      >
        <View class="h-[28px] justify-center px-[2px]">
          <Text class={cn(text.title, "truncate")}>
            {draftQueue().length > 0 ? taskLabel(selectedTaskEntry()) : "任务设置"}
          </Text>
        </View>

        <Scroll style={{ flexGrow: 1, flexBasis: 0 }} contentClass="pr-[8px] pb-[12px]">
          <View style={{ gap: 12 }}>
            <If
              when={draftQueue().length > 0}
              else={<Text class={text.caption}>请先在队列中添加任务</Text>}
            >
              <If
                when={visibleOptions().length > 0}
                else={<Text class={text.caption}>无可配置项</Text>}
              >
                <Each of={visibleOptions()} key={(node) => node.name}>
                  {(node) => {
                    const spec = () => optionSpec(node().name);
                    const isNested = () => node().depth > 0;
                    const isTwoCaseSwitch = () =>
                      spec()?.type === "switch" && (spec()?.cases?.length ?? 0) === 2;
                    const isSelectOrSwitch = () => {
                      const t = spec()?.type;
                      return (t === "select" || t === "switch") && !isTwoCaseSwitch();
                    };
                    const isCheckbox = () => spec()?.type === "checkbox";
                    const isInput = () => spec()?.type === "input";
                    const switchCases = () => {
                      const s = spec();
                      return s ? resolveSwitchCases(s) : { onCase: undefined, offCase: undefined };
                    };
                    const switchChecked = () =>
                      selectedOptionValue(node().name) === switchCases().onCase?.name;

                    return (
                      <View
                        class={cn(
                          isNested()
                            ? "ml-[16px] bg-muted border border-border rounded-[6px] p-[8px] gap-3"
                            : "gap-3",
                        )}
                      >
                        <If when={isTwoCaseSwitch()}>
                          <UiSwitch
                            testID={`option-${node().name}`}
                            label={spec()?.label || node().name}
                            checked={switchChecked()}
                            onChange={(checked) => {
                              const pair = switchCases();
                              const target = checked ? pair.onCase : pair.offCase;
                              if (target) setOptionChoice(node().name, target.name);
                            }}
                          />
                        </If>

                        <If when={isSelectOrSwitch()}>
                          <UiSelect
                            testID={`option-${node().name}`}
                            label={spec()?.label || node().name}
                            value={selectedOptionValue(node().name)}
                            items={optionItems(node().name)}
                            width="medium"
                            onChange={(val) => {
                              if (val) setOptionChoice(node().name, val);
                            }}
                          />
                        </If>

                        <If when={isCheckbox()}>
                          <View class="gap-1">
                            <Text class={text.caption}>{spec()?.label || node().name}</Text>
                            <View class="gap-0.5">
                              <Each of={spec()?.cases ?? []} key={(c) => c.name}>
                                {(c) => {
                                  const isChecked = () =>
                                    resolveEffectiveCheckboxCases(
                                      catalogData(),
                                      node().name,
                                      checkboxChoices(),
                                    ).includes(c().name);
                                  return (
                                    <UiCheckbox
                                      testID={`checkbox-${node().name}-${c().name}`}
                                      label={c().label || c().name}
                                      checked={isChecked()}
                                      onChange={() => toggleCheckboxCase(node().name, c().name)}
                                    />
                                  );
                                }}
                              </Each>
                            </View>
                          </View>
                        </If>

                        <If when={isInput()}>
                          <View class="flex-col gap-3">
                            <Each of={spec()?.inputs ?? []} key={(f) => f.name}>
                              {(f) => {
                                const currentVal = () =>
                                  resolveInputFieldValue(
                                    catalogData(),
                                    node().name,
                                    f().name,
                                    inputValues(),
                                  );
                                const validation = () =>
                                  validateInputVerify(
                                    currentVal(),
                                    f().verify,
                                    f().default,
                                    node().name,
                                    f().name,
                                  );
                                return (
                                  <UiInput
                                    testID={`input-${node().name}-${f().name}`}
                                    errorTestID={`hint-${node().name}-${f().name}`}
                                    label={f().label || f().name}
                                    value={currentVal()}
                                    placeholder={f().default ?? ""}
                                    width="short"
                                    invalid={!validation().valid}
                                    error={
                                      !validation().valid && validation().hint
                                        ? (validation().hint ?? undefined)
                                        : undefined
                                    }
                                    onChange={(val) => setInputValue(node().name, f().name, val)}
                                  />
                                );
                              }}
                            </Each>
                          </View>
                        </If>
                      </View>
                    );
                  }}
                </Each>
              </If>

              <If when={taskSupportsFormation() && appliedSupportPreset()}>
                <View>
                  <UiLabeledDivider label="编队与策略" />
                  <Text class={text.body}>
                    {`助战预设：${appliedSupportPreset()?.label ?? ""}`}
                  </Text>
                </View>
              </If>

              <If when={hasInvalidVisibleInputs()}>
                <Text testID="tasks-invalid-hint" class={text.error}>
                  请修正标红输入后预览
                </Text>
              </If>
            </If>
          </View>
        </Scroll>
      </View>

      {/* Column 3: Run Log */}
      <View
        testID="run-col-log"
        class="flex-col min-w-0"
        style={{ flexGrow: 120, flexBasis: 0, minWidth: 260, gap: 8 }}
      >
        <View testID="run-log-title-row" class={cn(pageAction.row, "h-[28px]")}>
          <View class={pageAction.title}>
            <Text class={cn(text.title, "truncate")}>运行记录</Text>
          </View>
          <View testID="run-log-actions" class={pageAction.zone} style={{ gap: pageAction.gap }}>
            <UiIconButton
              testID="btn-refresh"
              icon="refresh"
              accessibilityLabel="刷新"
              disabled={isBusy()}
              onPress={() => void refreshAll()}
            />
            <UiButton
              testID="btn-poll-events"
              label="拉取"
              size="sm"
              variant="quiet"
              disabled={isBusy()}
              onPress={() => void pollEventsOnce(500)}
            />
          </View>
        </View>

        <If when={hasOutcomeUnknown()}>
          <View testID="outcome-unknown-card" class={cn(radius.controlClass, "bg-danger-soft px-2.5 py-2")}>
            <Text class={text.error}>上次运行结果未知，请确认游戏状态后再开始</Text>
          </View>
        </If>

        <If when={previewCommitment()}>
          {(c) => (
            <View testID="commitment-card" class={cn(radius.controlClass, "bg-muted px-3 py-2 gap-0.5")}>
              <Text class={text.captionInk}>
                {`已预览 ${c().tasks.length} 项 / 上限 ${c().budget.maxSpentAp ?? "-"} 体力`}
              </Text>
              <Text testID="commitment-digest" class={cn(text.mono, "truncate")}>
                {c().contentDigest}
              </Text>
            </View>
          )}
        </If>

        <If when={runState() !== "Idle"}>
          <View class="flex-row items-center px-[2px]" style={{ gap: 6 }}>
            <Text class={text.caption}>状态</Text>
            <Text
              testID="overview-run-state"
              class={runState() === "Failed" || runState() === "OutcomeUnknown" ? text.error : text.captionInk}
            >
              {runState()}
            </Text>
          </View>
        </If>

        <View class={cn(radius.surfaceClass, "flex-1 basis-0 border border-border bg-card p-[8px]")}>
          <List
            testID="event-list"
            each={eventRecords()}
            keyExtractor={(item) => String(item.seq)}
            estimatedItemSize={42}
            style={{ height: control.iconBox * 17 }}
            empty={<UiEmptyState title="暂无记录" />}
          >
            {(evt) => (
              <View class="py-1.5 gap-0.5">
                <Text class={text.mono}>{`#${evt().seq} ${evt().eventType}`}</Text>
                <Text class={text.captionInk}>{evt().message}</Text>
              </View>
            )}
          </List>
        </View>
      </View>

      <UiConfirmDialog
        testID="confirm-force-stop"
        open={askForceStop()}
        title="确认强制停止？"
        description="立即中断当前执行，结果可能记为未知。"
        confirmLabel="强制停止"
        cancelLabel="继续运行"
        busy={isCancelBusy() || isBusy()}
        onCancel={() => askForceStop.set(false)}
        onConfirm={() => {
          askForceStop.set(false);
          void cancelActiveRun(true);
        }}
      />
    </View>
  );
}
