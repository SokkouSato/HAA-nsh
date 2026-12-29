import { Scroll, Text, View } from "nsh";
import { validateInputVerify } from "../engine/rules";
import {
  appliedSupportPreset,
  catalogData,
  checkboxChoices,
  hasInvalidVisibleInputs,
  inputValues,
  isBusy,
  optionChoices,
  previewCommitment,
  previewDraft,
  resolveEffectiveCheckboxCases,
  resolveEffectiveOptionCase,
  resolveInputFieldValue,
  resolveVisibleOptions,
  selectedTaskEntry,
  setActiveTab,
  setInputValue,
  setOptionChoice,
  setSelectedTask,
  toggleCheckboxCase,
} from "../engine/store";
import {
  type CatalogOptionSpec,
  getTaskCapabilityLabels,
  taskSupportsFormation,
} from "../engine/types";
import {
  UiBadge,
  UiButton,
  UiCard,
  UiCheckbox,
  UiInput,
  UiSelect,
  UiSwitch,
} from "../ui";

function resolveSwitchCases(spec: CatalogOptionSpec) {
  const cases = spec.cases ?? [];
  const onCase =
    cases.find((c) => c.name === "Yes" || c.name === "true" || c.name === "on") ?? cases[0];
  const offCase = cases.find((c) => c.name !== onCase?.name) ?? cases[1];
  return { onCase, offCase };
}

export function TasksScreen() {
  const taskItems = () =>
    (catalogData()?.tasks ?? []).map((t) => ({
      value: t.entry,
      title: t.label || t.name || t.entry,
    }));

  const currentTask = () =>
    catalogData()?.tasks.find((t) => t.entry === selectedTaskEntry()) ?? null;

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

  return (
    <Scroll class="flex-1">
      <View class="p-4 gap-4">
        <UiCard
          title="Data-Driven Task Builder"
          subtitle="Entries, recursive childOptions, inputs, switches, and checkboxes from catalog.describe"
        >
          <UiSelect
            testID="task-select"
            label="Task Entry"
            value={selectedTaskEntry()}
            items={taskItems()}
            placeholder="Select a task"
            onChange={(val) => {
              if (val) setSelectedTask(val);
            }}
          />

          <If when={currentTask()}>
            {(task) => (
              <View class="flex-row flex-wrap gap-2">
                <UiBadge label={task().entry} tone="neutral" />
                <Each of={getTaskCapabilityLabels(task())} key={(cap) => cap}>
                  {(cap) => <UiBadge label={cap()} tone="primary" />}
                </Each>
                <If when={taskSupportsFormation(task()) && appliedSupportPreset()}>
                  <UiBadge
                    testID="tasks-support-badge"
                    label={`Support: ${appliedSupportPreset()?.presetId ?? ""}`}
                    tone="primary"
                  />
                </If>
              </View>
            )}
          </If>

          <If
            when={visibleOptions().length > 0}
            else={<Text class="text-xs text-muted-foreground">This task has no selectable options.</Text>}
          >
            <View class="gap-3">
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
                      class={
                        isNested()
                          ? "ml-3 pl-3 border-l border-border gap-2"
                          : "gap-2"
                      }
                    >
                      <If when={isTwoCaseSwitch()}>
                        <View class="gap-1">
                          <Text class="text-xs font-medium text-muted-foreground">
                            {spec()?.label || node().name}
                          </Text>
                          <UiSwitch
                            testID={`option-${node().name}`}
                            label={
                              switchChecked()
                                ? switchCases().onCase?.label || switchCases().onCase?.name || ""
                                : switchCases().offCase?.label || switchCases().offCase?.name || ""
                            }
                            checked={switchChecked()}
                            onChange={(checked) => {
                              const pair = switchCases();
                              const target = checked ? pair.onCase : pair.offCase;
                              if (target) setOptionChoice(node().name, target.name);
                            }}
                          />
                        </View>
                      </If>

                      <If when={isSelectOrSwitch()}>
                        <UiSelect
                          testID={`option-${node().name}`}
                          label={spec()?.label || node().name}
                          value={selectedOptionValue(node().name)}
                          items={optionItems(node().name)}
                          onChange={(val) => {
                            if (val) setOptionChoice(node().name, val);
                          }}
                        />
                      </If>

                      <If when={isCheckbox()}>
                        <View class="gap-1.5">
                          <Text class="text-xs font-medium text-muted-foreground">
                            {spec()?.label || node().name}
                          </Text>
                          <View class="rounded-(--radius) border border-border bg-muted p-2.5 gap-1">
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
                        <View class="gap-2">
                          <Text class="text-xs font-medium text-muted-foreground">
                            {spec()?.label || node().name}
                          </Text>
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
                                <View class="gap-1">
                                  <UiInput
                                    testID={`input-${node().name}-${f().name}`}
                                    label={f().label || f().name}
                                    value={currentVal()}
                                    placeholder={f().default ?? ""}
                                    onChange={(val) => setInputValue(node().name, f().name, val)}
                                  />
                                  <If when={!validation().valid && validation().hint}>
                                    <Text
                                      testID={`hint-${node().name}-${f().name}`}
                                      class="text-xs text-destructive"
                                    >
                                      {validation().hint}
                                    </Text>
                                  </If>
                                </View>
                              );
                            }}
                          </Each>
                        </View>
                      </If>
                    </View>
                  );
                }}
              </Each>
            </View>
          </If>

          <View class="flex-row gap-2">
            <UiButton
              testID="tasks-preview-btn"
              label="Compile Preview"
              variant="primary"
              disabled={isBusy() || hasInvalidVisibleInputs()}
              onPress={() => {
                void previewDraft().then(() => {
                  if (previewCommitment()) setActiveTab("overview");
                });
              }}
            />
          </View>
        </UiCard>
      </View>
    </Scroll>
  );
}
