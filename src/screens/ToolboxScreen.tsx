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
import {
  cn,
  radius,
  rowColumn,
  text,
  UiButton,
  UiEmptyState,
  UiInput,
  UiRailNav,
  UiSection,
  UiStat,
  UiSwitch,
  type UiTabItem,
} from "../ui";
import { useState } from "../ui/useState";

const TOOLBOX_RAIL: readonly UiTabItem[] = [
  { id: "all", label: "全部", testID: "nav-toolbox-all" },
  { id: "planner", label: "体力规划", testID: "nav-toolbox-planner" },
  { id: "inventory", label: "库存查询", testID: "nav-toolbox-inventory" },
];

/** Exact ToolboxView.xaml replica: 205px left search+nav rail | 1px divider | right workspace. */
export function ToolboxScreen() {
  const section = useState<"all" | "planner" | "inventory">("all");
  const railQuery = useState("");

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

  const queryMatch = (keywords: string[]) => {
    const q = railQuery().trim().toLowerCase();
    if (!q) return true;
    return keywords.some((k) => k.toLowerCase().includes(q));
  };

  const showPlanner = () =>
    (section() === "all" || section() === "planner") && queryMatch(["体力", "规划", "ap", "plan"]);

  const showInventory = () =>
    (section() === "all" || section() === "inventory") &&
    queryMatch(["库存", "材料", "inventory"]);

  return (
    <View testID="screen-toolbox" class="flex-1 basis-0 bg-card flex-row">
      <UiRailNav
        testID="toolbox-rail"
        accessibilityLabel="小工具导航"
        items={TOOLBOX_RAIL}
        active={section()}
        searchQuery={railQuery()}
        searchPlaceholder="搜索工具"
        searchTestID="toolbox-search"
        onSearchChange={(v) => railQuery.set(v)}
        onSelect={(id) => section.set(id as "all" | "planner" | "inventory")}
      />

      <View testID="toolbox-divider" class="w-[1px] bg-border shrink-0" />

      <Scroll style={{ flexGrow: 1, flexBasis: 0 }} contentClass="px-[22px] py-[16px]">
        <View class="w-full max-w-[660px] flex-col" style={{ gap: 20 }}>
          <If when={showPlanner()}>
            <UiSection
              title="体力计算"
              titleRowTestID="planner-title-row"
              actionTestID="planner-title-actions"
              action={
                <UiButton
                  testID="btn-run-plan"
                  label="计算"
                  size="sm"
                  variant="primary"
                  disabled={isBusy()}
                  onPress={() => void runApPlan()}
                />
              }
            >
              <View class="flex-row" style={{ gap: 12 }}>
                <View class="flex-1 basis-0">
                  <UiInput
                    testID="plan-current-ap"
                    label="当前体力"
                    value={planCurrentAp()}
                    placeholder="92"
                    width="full"
                    onChange={(v) => setPlanInputs("current", v)}
                  />
                </View>
                <View class="flex-1 basis-0">
                  <UiInput
                    testID="plan-max-ap"
                    label="体力上限"
                    value={planMaxAp()}
                    placeholder="120"
                    width="full"
                    onChange={(v) => setPlanInputs("max", v)}
                  />
                </View>
                <View class="flex-1 basis-0">
                  <UiInput
                    testID="plan-horizon"
                    label="时间范围 (分)"
                    value={planHorizon()}
                    placeholder="60"
                    width="full"
                    onChange={(v) => setPlanInputs("horizon", v)}
                  />
                </View>
              </View>

              <UiSwitch
                testID="plan-allow-potions"
                label="使用体力药"
                checked={allowPotions()}
                onChange={(checked) => setAllowPotions(checked)}
              />

              <If when={planResult()}>
                {(plan) => (
                  <UiSection
                    testID="plan-result-card"
                    title="方案"
                    action={
                      <UiButton
                        testID="btn-send-plan-preview"
                        label="载入预览"
                        size="sm"
                        variant="secondary"
                        disabled={!plan().suggestedDraft || isBusy()}
                        onPress={() => void sendPlanToPreview()}
                      />
                    }
                  >
                    <View class="flex-row justify-between" style={{ gap: 16 }}>
                      <UiStat label="预估体力" value={`${plan().estimatedApMin}-${plan().estimatedApMax}`} />
                      <UiStat label="消耗" value={`${plan().totalSpentAp}`} />
                      <UiStat label="剩余" value={`${plan().expectedRemainingAp}`} />
                      <UiStat label="回满" value={`${plan().minutesToFullMin}-${plan().minutesToFullMax}分`} />
                    </View>

                    <View class="gap-1">
                      <Each of={plan().runs} key={(r) => r.stageId}>
                        {(r) => (
                          <View
                            class={cn(
                              "flex-row items-center justify-between px-2.5 py-1.5 bg-muted",
                              radius.controlClass,
                            )}
                            style={{ gap: 12 }}
                          >
                            <Text class={text.body}>{r().label}</Text>
                            <Text class={text.mono}>
                              {`${r().count ?? r().runs ?? 0} 次 / ${r().subtotalAp ?? (r().count ?? 0) * r().apCost} 体力`}
                            </Text>
                          </View>
                        )}
                      </Each>
                    </View>
                  </UiSection>
                )}
              </If>
            </UiSection>
          </If>

          <If when={showInventory()}>
            <UiSection title="库存查询">
              <UiInput
                testID="inventory-filter-input"
                label="筛选"
                hideLabel
                value={inventoryFilter()}
                placeholder="筛选名称或分类"
                width="medium"
                onChange={(v) => setInventoryFilter(v)}
              />

              <View class={cn(radius.surfaceClass, "border border-border bg-card p-[6px]")}>
                <List
                  testID="inventory-list"
                  each={filteredInventory()}
                  keyExtractor={(item) => item.itemId}
                  estimatedItemSize={36}
                  style={{ height: 260 }}
                  empty={<UiEmptyState title="无匹配物品" />}
                >
                  {(item) => (
                    <View
                      testID={`inventory-row-${item().itemId}`}
                      class={cn(
                        "flex-row items-center h-[36px] px-2",
                        radius.controlClass,
                        "hover:bg-accent",
                      )}
                      style={{ gap: 12 }}
                    >
                      <Text class={cn(text.body, "flex-1 basis-0 min-w-0 truncate")}>
                        {item().name || item().itemId}
                      </Text>
                      <Text class={cn(text.caption, "w-[72px] shrink-0 truncate")}>
                        {item().category || "-"}
                      </Text>
                      <Text
                        testID={`inventory-count-${item().itemId}`}
                        class={cn(text.num, rowColumn.count)}
                      >
                        {String(item().quantity)}
                      </Text>
                    </View>
                  )}
                </List>
              </View>
            </UiSection>
          </If>
        </View>
      </Scroll>
    </View>
  );
}
