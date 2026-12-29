import { List, Scroll, Text, View } from "nsh";
import {
  allowPotions,
  inventoryFilter,
  inventoryItems,
  isBusy,
  planCurrentAp,
  planHorizon,
  planMaxAp,
  planResult,
  runApPlan,
  sendPlanToPreview,
  setAllowPotions,
  setInventoryFilter,
  setPlanInputs,
} from "../engine/store";
import { UiBadge, UiButton, UiCard, UiInput, UiSwitch } from "../ui";

export function PlannerScreen() {
  const filteredInventory = () => {
    const query = inventoryFilter().trim().toLowerCase();
    const all = inventoryItems();
    if (!query) return all;
    return all.filter((item) => {
      const name = (item.name ?? "").toLowerCase();
      const id = item.itemId.toLowerCase();
      const category = (item.category ?? "").toLowerCase();
      return name.includes(query) || id.includes(query) || category.includes(query);
    });
  };

  return (
    <Scroll class="flex-1">
      <View class="p-4 gap-4">
        <UiCard
          title="AP Planner"
          subtitle="Deterministic regeneration bounds (8 min / AP, half potion = ceil(maxAp / 2))"
        >
          <View class="flex-row gap-3">
            <View class="flex-1">
              <UiInput
                testID="plan-current-ap"
                label="Current AP"
                value={planCurrentAp()}
                placeholder="92"
                onChange={(v) => setPlanInputs("current", v)}
              />
            </View>
            <View class="flex-1">
              <UiInput
                testID="plan-max-ap"
                label="Max AP"
                value={planMaxAp()}
                placeholder="120"
                onChange={(v) => setPlanInputs("max", v)}
              />
            </View>
            <View class="flex-1">
              <UiInput
                testID="plan-horizon"
                label="Horizon (min)"
                value={planHorizon()}
                placeholder="60"
                onChange={(v) => setPlanInputs("horizon", v)}
              />
            </View>
          </View>

          <View class="flex-row items-center justify-between">
            <UiSwitch
              testID="plan-allow-potions"
              label="Allow Stamina Potions (never stones)"
              checked={allowPotions()}
              onChange={(checked) => setAllowPotions(checked)}
            />
            <UiButton
              testID="btn-run-plan"
              label="Compute Plan"
              variant="primary"
              disabled={isBusy()}
              onPress={() => void runApPlan()}
            />
          </View>
        </UiCard>

        <If when={planResult()}>
          {(plan) => (
            <UiCard testID="plan-result-card" title="Projected Plan">
              <View class="flex-row gap-4">
                <Text class="text-sm font-medium text-foreground">
                  AP Range: {plan().estimatedApMin} - {plan().estimatedApMax}
                </Text>
                <Text class="text-sm text-muted-foreground">
                  Spend: {plan().totalSpentAp} AP
                </Text>
                <Text class="text-sm text-muted-foreground">
                  Remaining: {plan().expectedRemainingAp} AP
                </Text>
              </View>
              <Text class="text-xs text-muted-foreground">
                Time to Full: {plan().minutesToFullMin} - {plan().minutesToFullMax} min
              </Text>
              <Each of={plan().runs} key={(r) => r.stageId}>
                {(r) => (
                  <View class="flex-row items-center justify-between rounded-(--radius) bg-muted px-3 py-2">
                    <Text class="text-xs font-medium text-foreground">{r().label}</Text>
                    <Text class="text-xs text-muted-foreground">
                      {r().count ?? r().runs ?? 0} run(s) / {r().subtotalAp ?? (r().count ?? 0) * r().apCost} AP
                    </Text>
                  </View>
                )}
              </Each>
              <View class="flex-row gap-2">
                <UiButton
                  testID="btn-send-plan-preview"
                  label="Send to Preview"
                  variant="secondary"
                  disabled={!plan().suggestedDraft || isBusy()}
                  onPress={() => void sendPlanToPreview()}
                />
              </View>
            </UiCard>
          )}
        </If>

        <UiCard
          title="Inventory Summary"
          subtitle={`Showing ${filteredInventory().length} of ${inventoryItems().length} haa.inventory.v1 items`}
        >
          <UiInput
            testID="inventory-filter-input"
            label="Search / Category Filter"
            value={inventoryFilter()}
            placeholder="Filter by item name, id, or category..."
            onChange={(v) => setInventoryFilter(v)}
          />

          <List
            testID="inventory-list"
            each={filteredInventory()}
            keyExtractor={(item) => item.itemId}
            estimatedItemSize={48}
            viewport="parent"
            empty={
              <Text class="text-xs text-muted-foreground">
                {inventoryItems().length === 0
                  ? "No inventory items imported yet."
                  : "No matching inventory items."}
              </Text>
            }
          >
            {(item) => (
              <View class="flex-row items-center justify-between rounded-(--radius) border border-border px-3 py-2 mb-2">
                <View class="gap-0.5">
                  <Text class="text-xs font-medium text-foreground">
                    {item().name || item().itemId}
                  </Text>
                  <Text class="text-xs text-muted-foreground">{item().category || "item"}</Text>
                </View>
                <UiBadge label={`x${item().quantity}`} tone="neutral" />
              </View>
            )}
          </List>
        </UiCard>
      </View>
    </Scroll>
  );
}
