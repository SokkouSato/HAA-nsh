import { Scroll, Text, View } from "nsh";
import {
  catalogData,
  isBusy,
  optionChoices,
  previewCommitment,
  previewDraft,
  resolveEffectiveOptionCase,
  selectedTaskEntry,
  setActiveTab,
  setOptionChoice,
  setSelectedTask,
} from "../engine/store";
import { getReplacedHiddenOptions, getTaskCapabilityLabels } from "../engine/types";
import { UiBadge, UiButton, UiCard, UiSelect } from "../ui";

export function TasksScreen() {
  const taskItems = () =>
    (catalogData()?.tasks ?? []).map((t) => ({
      value: t.entry,
      title: t.label || t.name || t.entry,
    }));

  const currentTask = () =>
    catalogData()?.tasks.find((t) => t.entry === selectedTaskEntry()) ?? null;

  const optionSpec = (name: string) => catalogData()?.options[name] ?? null;

  const selectableOptionNames = () => {
    const task = currentTask();
    if (!task) return [];
    const hidden = getReplacedHiddenOptions(task);
    return task.options.filter((name) => {
      if (hidden.has(name)) return false;
      const spec = optionSpec(name);
      return !!spec && (spec.type === "select" || spec.type === "switch") && (spec.cases?.length ?? 0) > 0;
    });
  };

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
          subtitle="Entries and option cases come directly from catalog.describe (interface.json)"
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
              <View class="flex-row gap-2">
                <UiBadge label={task().entry} tone="neutral" />
                <Each of={getTaskCapabilityLabels(task())} key={(cap) => cap}>
                  {(cap) => <UiBadge label={cap()} tone="primary" />}
                </Each>
              </View>
            )}
          </If>

          <If
            when={selectableOptionNames().length > 0}
            else={<Text class="text-xs text-muted-foreground">This task has no selectable options.</Text>}
          >
            <View class="gap-3">
              <Each of={selectableOptionNames()} key={(name) => name}>
                {(name) => (
                  <UiSelect
                    testID={`option-${name()}`}
                    label={optionSpec(name())?.label || name()}
                    value={selectedOptionValue(name())}
                    items={optionItems(name())}
                    onChange={(val) => {
                      if (val) setOptionChoice(name(), val);
                    }}
                  />
                )}
              </Each>
            </View>
          </If>

          <View class="flex-row gap-2">
            <UiButton
              testID="tasks-preview-btn"
              label="Compile Preview"
              variant="primary"
              disabled={isBusy()}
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
