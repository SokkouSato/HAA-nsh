import { Scroll, Text, View } from "nsh";
import {
  cancelActiveRun,
  engineState,
  hasOutcomeUnknown,
  isBusy,
  isCancelBusy,
  lastIntentId,
  lastIntentState,
  previewCommitment,
  previewDraft,
  refreshAll,
  submitPreviewedRun,
} from "../engine/store";
import type { ResourceMetric } from "../engine/types";
import { UiBadge, UiButton, UiCard } from "../ui";

function formatScalarOrMetric(val: number | ResourceMetric | null | undefined): string {
  if (val === null || val === undefined) return "-";
  if (typeof val === "number") return String(val);
  return val.value === null || val.value === undefined ? "-" : String(val.value);
}

export function OverviewScreen() {
  const apText = () => {
    const ap = engineState()?.appState?.ap;
    if (!ap) return "Unknown";
    return ap.upperLimit ? `${ap.value} / ${ap.upperLimit}` : String(ap.value);
  };

  const stoneText = () => formatScalarOrMetric(engineState()?.appState?.stone);

  const coinText = () => formatScalarOrMetric(engineState()?.appState?.coin);

  const runStatusLabel = () => {
    if (hasOutcomeUnknown()) return "OutcomeUnknown";
    const snap = engineState();
    return snap?.activeState ?? snap?.activeRun?.state ?? lastIntentState() ?? "Idle";
  };

  const runBadgeTone = () => {
    if (hasOutcomeUnknown()) return "danger" as const;
    const st = runStatusLabel();
    if (st === "Running" || st === "Succeeded") return "primary" as const;
    return "neutral" as const;
  };

  const activeIntent = () => {
    const snap = engineState();
    return snap?.activeIntentId ?? snap?.activeRun?.intentId ?? lastIntentId();
  };

  return (
    <Scroll class="flex-1">
      <View class="p-4 gap-4">
        <If when={hasOutcomeUnknown()}>
          <UiCard title="Manual Verification Required" subtitle="Previous run ended in OutcomeUnknown">
            <Text class="text-xs text-destructive">
              Never auto-retry after an interrupted dispatch. Check in-game AP and items before submitting a new plan.
            </Text>
          </UiCard>
        </If>

        <View class="flex-row gap-3">
          <UiCard class="flex-1" title="AP">
            <Text testID="overview-ap" class="text-2xl font-semibold text-foreground">
              {apText()}
            </Text>
            <Text class="text-xs text-muted-foreground">Observed stamina balance</Text>
          </UiCard>
          <UiCard class="flex-1" title="Stones">
            <Text class="text-2xl font-semibold text-foreground">{stoneText()}</Text>
            <Text class="text-xs text-muted-foreground">Premium spend locked OFF</Text>
          </UiCard>
          <UiCard class="flex-1" title="Coins">
            <Text class="text-2xl font-semibold text-foreground">{coinText()}</Text>
            <Text class="text-xs text-muted-foreground">From state.json snapshot</Text>
          </UiCard>
        </View>

        <UiCard title="Execution Control" subtitle="Strict preview-before-submit commitment flow">
          <View class="flex-row items-center justify-between">
            <View class="gap-1">
              <Text class="text-xs text-muted-foreground">Current Run State</Text>
              <UiBadge testID="overview-run-state" label={runStatusLabel()} tone={runBadgeTone()} />
            </View>
            <View class="flex-row gap-2">
              <UiButton
                testID="btn-refresh"
                label="Refresh"
                variant="secondary"
                disabled={isBusy()}
                onPress={() => void refreshAll()}
              />
              <UiButton
                testID="btn-preview"
                label="Preview Run"
                variant="secondary"
                disabled={isBusy()}
                onPress={() => void previewDraft()}
              />
              <UiButton
                testID="btn-submit"
                label="Submit"
                variant="primary"
                disabled={isBusy() || !previewCommitment()}
                onPress={() => void submitPreviewedRun()}
              />
            </View>
          </View>

          <If when={activeIntent()}>
            {(id) => (
              <View class="flex-row items-center justify-between rounded-(--radius) bg-muted p-2.5">
                <Text class="text-xs text-muted-foreground">Intent: {id()}</Text>
                <View class="flex-row gap-2">
                  <UiButton
                    label="Cancel"
                    size="sm"
                    variant="secondary"
                    disabled={isCancelBusy()}
                    onPress={() => void cancelActiveRun(false)}
                  />
                  <UiButton
                    label="Force Stop"
                    size="sm"
                    variant="danger"
                    disabled={isCancelBusy()}
                    onPress={() => void cancelActiveRun(true)}
                  />
                </View>
              </View>
            )}
          </If>
        </UiCard>

        <If when={previewCommitment()}>
          {(c) => (
            <UiCard
              testID="commitment-card"
              title="Compiled Commitment"
              subtitle={`Interface ${c().interfaceVersion} - scripts stripped`}
            >
              <Text testID="commitment-digest" class="text-xs font-medium text-foreground">
                Digest: {c().contentDigest}
              </Text>
              <View class="flex-row gap-3">
                <Text class="text-xs text-muted-foreground">Tasks: {c().tasks.length}</Text>
                <Text class="text-xs text-muted-foreground">
                  Max AP: {c().budget.maxSpentAp ?? "unbounded"}
                </Text>
                <Text class="text-xs text-muted-foreground">
                  Premium: {c().budget.allowPremium ? "ALLOWED" : "OFF"}
                </Text>
              </View>
            </UiCard>
          )}
        </If>
      </View>
    </Scroll>
  );
}
