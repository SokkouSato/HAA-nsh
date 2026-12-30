import { List, Scroll, Text, View } from "nsh";
import { diagnosticsData, eventRecords, isBusy, pollEventsOnce, refreshAll } from "../engine/store";
import {
  cn,
  radius,
  text,
  UiAccordion,
  UiAccordionItem,
  UiButton,
  UiEmptyState,
  UiRailNav,
  type UiTabItem,
} from "../ui";
import { useState } from "../ui/useState";

const SETTINGS_RAIL: readonly UiTabItem[] = [
  { id: "all", label: "全部", testID: "nav-settings-all" },
  { id: "diagnose", label: "环境检查", testID: "nav-settings-diagnose" },
  { id: "events", label: "事件明细", testID: "nav-settings-events" },
];

/** Exact SettingsView.xaml replica: 205px left search+nav rail | 1px divider | Accordion sections. */
export function SettingsScreen() {
  const section = useState<"all" | "diagnose" | "events">("all");
  const railQuery = useState("");
  const openGroups = useState<string[]>(["diagnose", "events"]);

  const checks = () => diagnosticsData()?.checks ?? [];

  const isTrouble = (status: string) =>
    status === "error" || status === "fail" || status === "warn";

  const queryMatch = (keywords: string[]) => {
    const q = railQuery().trim().toLowerCase();
    if (!q) return true;
    return keywords.some((k) => k.toLowerCase().includes(q));
  };

  const showDiagnose = () =>
    (section() === "all" || section() === "diagnose") &&
    queryMatch(["环境", "检查", "诊断", "diagnose", "doctor"]);

  const showEvents = () =>
    (section() === "all" || section() === "events") &&
    queryMatch(["事件", "明细", "日志", "event", "log"]);

  return (
    <View testID="screen-settings" class="flex-1 basis-0 bg-card flex-row">
      <UiRailNav
        testID="settings-rail"
        accessibilityLabel="设置导航"
        items={SETTINGS_RAIL}
        active={section()}
        searchQuery={railQuery()}
        searchPlaceholder="搜索设置"
        searchTestID="settings-search"
        onSearchChange={(v) => railQuery.set(v)}
        onSelect={(id) => {
          const next = id as "all" | "diagnose" | "events";
          section.set(next);
          if (next === "diagnose" && !openGroups().includes("diagnose")) {
            openGroups.update((prev) => [...prev, "diagnose"]);
          }
          if (next === "events" && !openGroups().includes("events")) {
            openGroups.update((prev) => [...prev, "events"]);
          }
        }}
      />

      <View testID="settings-divider" class="w-[1px] bg-border shrink-0" />

      <Scroll style={{ flexGrow: 1, flexBasis: 0 }} contentClass="px-[22px] py-[16px]">
        <View class="w-full max-w-[660px]">
          <UiAccordion
            testID="settings-accordion"
            multiple
            value={openGroups()}
            onChange={(val) => openGroups.set(val)}
          >
            <If when={showDiagnose()}>
              <UiAccordionItem
                testID="diagnostics-check"
                value="diagnose"
                title="环境检查"
                titleRowTestID="diag-title-row"
                actionTestID="diag-title-actions"
                action={
                  <UiButton
                    testID="btn-diag-refresh"
                    label="刷新"
                    size="sm"
                    variant="quiet"
                    disabled={isBusy()}
                    onPress={() => void refreshAll()}
                  />
                }
              >
                <If when={checks().length > 0} else={<UiEmptyState title="暂无检查结果" />}>
                  <View class="gap-3">
                    <Each of={checks()} key={(c) => c.id}>
                      {(c) => (
                        <View class="gap-0.5">
                          <Text class={isTrouble(c().status) ? text.error : text.body}>
                            {c().id}
                          </Text>
                          <Text class={text.caption}>{c().message}</Text>
                        </View>
                      )}
                    </Each>
                  </View>
                </If>
              </UiAccordionItem>
            </If>

            <If when={showEvents()}>
              <UiAccordionItem
                testID="diagnostics-events"
                value="events"
                title="事件明细"
                titleRowTestID="diagnostics-events-title-row"
                actionTestID="diagnostics-events-actions"
                action={
                  <UiButton
                    testID="btn-poll-events"
                    label="拉取"
                    size="sm"
                    variant="secondary"
                    disabled={isBusy()}
                    onPress={() => void pollEventsOnce(500)}
                  />
                }
              >
                <View class={cn(radius.surfaceClass, "border border-border bg-card p-[8px]")}>
                  <List
                    testID="event-list"
                    each={eventRecords()}
                    keyExtractor={(item) => String(item.seq)}
                    estimatedItemSize={44}
                    style={{ height: 260 }}
                    empty={<UiEmptyState title="暂无记录" />}
                  >
                    {(evt) => (
                      <View class="py-1.5 gap-0.5">
                        <Text class={text.mono}>{`#${evt().seq} ${evt().eventType}`}</Text>
                        <Text class={text.caption}>{evt().message}</Text>
                      </View>
                    )}
                  </List>
                </View>
              </UiAccordionItem>
            </If>
          </UiAccordion>
        </View>
      </Scroll>
    </View>
  );
}
