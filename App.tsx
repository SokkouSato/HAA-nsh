// HAA Shell: ultra-light Native Shell (Pure TSX) desktop + terminal client for HAA-engine.
import { cleanup, mount, Text, View } from "nsh";
import { Window } from "nsh/desktop";
import {
  activeTab,
  disposeStore,
  lastError,
  refreshAll,
  setActiveTab,
  type ShellTab,
  statusText,
  transportMode,
} from "./src/engine/store";
import { DiagnosticsScreen } from "./src/screens/DiagnosticsScreen";
import { OverviewScreen } from "./src/screens/OverviewScreen";
import { PlannerScreen } from "./src/screens/PlannerScreen";
import { RulesScreen } from "./src/screens/RulesScreen";
import { TasksScreen } from "./src/screens/TasksScreen";
import { UiBadge, UiTabs, type UiTabOption } from "./src/ui";

const TABS: readonly UiTabOption<ShellTab>[] = [
  { id: "overview", label: "Overview" },
  { id: "tasks", label: "Tasks" },
  { id: "planner", label: "Planner" },
  { id: "rules", label: "Rules" },
  { id: "diagnostics", label: "Diagnostics" },
];

function ShellRoot() {
  cleanup(() => disposeStore());
  void refreshAll();

  return (
    <View class="flex-1 bg-background">
      <View class="flex-row items-center justify-between border-b border-border bg-card px-4 py-3">
        <View class="gap-0.5">
          <Text class="text-base font-semibold text-foreground">HAA Shell</Text>
          <Text testID="shell-status" class="text-xs text-muted-foreground">
            {statusText()}
          </Text>
        </View>
        <UiBadge
          testID="transport-badge"
          label={transportMode() === "live" ? "Live RPC" : "Demo"}
          tone={transportMode() === "live" ? "primary" : "neutral"}
        />
      </View>

      <View class="px-4 pt-3">
        <UiTabs
          accessibilityLabel="Main Sections"
          items={TABS}
          active={activeTab()}
          onSelect={(tab) => setActiveTab(tab)}
        />
      </View>

      <If when={lastError()}>
        {(err) => (
          <View class="mx-4 mt-3 rounded-(--radius) border border-destructive bg-card px-3 py-2">
            <Text testID="shell-error" class="text-xs text-destructive">
              {err()}
            </Text>
          </View>
        )}
      </If>

      <View class="flex-1">
        {activeTab() === "overview" ? (
          <OverviewScreen />
        ) : activeTab() === "tasks" ? (
          <TasksScreen />
        ) : activeTab() === "planner" ? (
          <PlannerScreen />
        ) : activeTab() === "rules" ? (
          <RulesScreen />
        ) : (
          <DiagnosticsScreen />
        )}
      </View>
    </View>
  );
}

mount(() => (
  <Window id="main" title="HAA Shell" defaultSize={{ width: 960, height: 660 }}>
    <ShellRoot />
  </Window>
));
