import { Scroll, Text, View } from "nsh";
import { SUPPORT_RULE_PRESETS } from "../engine/rules";
import {
  appliedSupportPreset,
  applySupportPresetToDraft,
  catalogData,
  isBusy,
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
import { UiBadge, UiButton, UiCard, UiInput } from "../ui";

export function RulesScreen() {
  const currentTask = () =>
    catalogData()?.tasks.find((t) => t.entry === selectedTaskEntry()) ?? null;

  const supportsFormation = () => taskSupportsFormation(currentTask());

  const allExpressionsValid = () =>
    supportFilterValidation().valid &&
    supportScoreValidation().valid &&
    stopConditionValidation().valid;

  const currentPresetDescription = () =>
    SUPPORT_RULE_PRESETS.find((p) => p.id === selectedPresetId())?.description ??
    "Custom support filter, score, and stop condition.";

  return (
    <Scroll class="flex-1">
      <View class="p-4 gap-4">
        <UiCard
          title="Preset Templates"
          subtitle="Select a strategy preset for Support Filter, Support Score, and stop_condition.v1"
        >
          <View class="flex-row flex-wrap gap-2">
            <Each of={SUPPORT_RULE_PRESETS} key={(p) => p.id}>
              {(preset) => (
                <UiButton
                  testID={`preset-btn-${preset().id}`}
                  label={preset().label}
                  size="sm"
                  variant={selectedPresetId() === preset().id ? "primary" : "secondary"}
                  onPress={() => selectSupportPreset(preset().id)}
                />
              )}
            </Each>
          </View>
          <Text class="text-xs text-muted-foreground">{currentPresetDescription()}</Text>
        </UiCard>

        <UiCard
          title="Formula & Expression Validator"
          subtitle="Live client-side syntax, balanced parentheses, and operator validation"
        >
          <View class="gap-1.5">
            <View class="flex-row items-center justify-between">
              <Text class="text-xs font-medium text-foreground">Support Filter</Text>
              <UiBadge
                testID="rules-filter-status"
                label={supportFilterValidation().valid ? "Valid" : "Invalid"}
                tone={supportFilterValidation().valid ? "primary" : "danger"}
              />
            </View>
            <UiInput
              testID="rules-filter-input"
              label="Filter Expression"
              value={supportFilterExpr()}
              placeholder="is_friend && level >= 80"
              onChange={(v) => setRuleExpression("filter", v)}
            />
            <If when={!supportFilterValidation().valid}>
              <Each of={supportFilterValidation().errors} key={(err) => err}>
                {(err) => (
                  <Text testID="rules-filter-error" class="text-xs text-destructive">
                    {err()}
                  </Text>
                )}
              </Each>
            </If>
          </View>

          <View class="gap-1.5">
            <View class="flex-row items-center justify-between">
              <Text class="text-xs font-medium text-foreground">Support Score</Text>
              <UiBadge
                testID="rules-score-status"
                label={supportScoreValidation().valid ? "Valid" : "Invalid"}
                tone={supportScoreValidation().valid ? "primary" : "danger"}
              />
            </View>
            <UiInput
              testID="rules-score-input"
              label="Score Formula"
              value={supportScoreExpr()}
              placeholder="level * 2 + skill * 15 + is_friend * 100"
              onChange={(v) => setRuleExpression("score", v)}
            />
            <If when={!supportScoreValidation().valid}>
              <Each of={supportScoreValidation().errors} key={(err) => err}>
                {(err) => (
                  <Text testID="rules-score-error" class="text-xs text-destructive">
                    {err()}
                  </Text>
                )}
              </Each>
            </If>
          </View>

          <View class="gap-1.5">
            <View class="flex-row items-center justify-between">
              <Text class="text-xs font-medium text-foreground">Stop Condition (stop_condition.v1)</Text>
              <UiBadge
                testID="rules-stop-status"
                label={stopConditionValidation().valid ? "Valid" : "Invalid"}
                tone={stopConditionValidation().valid ? "primary" : "danger"}
              />
            </View>
            <UiInput
              testID="rules-stop-input"
              label="Stop Expression"
              value={stopConditionExpr()}
              placeholder="runs >= 3 || remaining_ap < 25"
              onChange={(v) => setRuleExpression("stop", v)}
            />
            <If when={!stopConditionValidation().valid}>
              <Each of={stopConditionValidation().errors} key={(err) => err}>
                {(err) => (
                  <Text testID="rules-stop-error" class="text-xs text-destructive">
                    {err()}
                  </Text>
                )}
              </Each>
            </If>
          </View>

          <Text class="text-xs text-muted-foreground">
            Operators: == != ~= !~ &gt;= &lt;= &gt; &lt; &amp;&amp; || ! and or not + - * / % ( ) [ ]
          </Text>
        </UiCard>

        <UiCard
          title="Draft Integration"
          subtitle="Attach haa_support_enabled and haa_support_preset when supportsFormation is enabled"
        >
          <View class="flex-row items-center justify-between">
            <View class="gap-1">
              <Text class="text-xs text-muted-foreground">
                Selected Task: {selectedTaskEntry()}
              </Text>
              <UiBadge
                testID="rules-formation-badge"
                label={supportsFormation() ? "Formation Supported" : "Formation Unsupported"}
                tone={supportsFormation() ? "primary" : "warn"}
              />
            </View>
            <UiButton
              testID="btn-apply-support-preset"
              label="Apply Support Preset to Draft"
              variant="primary"
              disabled={isBusy() || !supportsFormation() || !allExpressionsValid()}
              onPress={() => applySupportPresetToDraft()}
            />
          </View>

          <If when={appliedSupportPreset()}>
            {(applied) => (
              <View
                testID="applied-support-card"
                class="rounded-(--radius) border border-border bg-muted p-3 gap-1.5"
              >
                <View class="flex-row items-center justify-between">
                  <Text class="text-xs font-semibold text-foreground">
                    Applied: {applied().label}
                  </Text>
                  <UiButton
                    testID="btn-rules-preview"
                    label="Compile Preview"
                    size="sm"
                    variant="secondary"
                    disabled={isBusy()}
                    onPress={() => {
                      void previewDraft().then(() => {
                        if (previewCommitment()) setActiveTab("overview");
                      });
                    }}
                  />
                </View>
                <Text class="text-xs text-muted-foreground">
                  haa_support_enabled=true | haa_support_preset={applied().presetId}
                </Text>
                <Text class="text-xs text-muted-foreground">
                  stop_condition.v1: {applied().stopCondition}
                </Text>
              </View>
            )}
          </If>
        </UiCard>
      </View>
    </Scroll>
  );
}
