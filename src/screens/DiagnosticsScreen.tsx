import { List, Text, View } from "nsh";
import { diagnosticsData, eventRecords, isBusy, pollEventsOnce } from "../engine/store";
import { UiBadge, UiButton, UiCard } from "../ui";

export function DiagnosticsScreen() {
  const checks = () => diagnosticsData()?.checks ?? [];

  const checkTone = (status: string) => {
    if (status === "ok") return "primary" as const;
    if (status === "error" || status === "fail") return "danger" as const;
    if (status === "warn") return "warn" as const;
    return "neutral" as const;
  };

  return (
    <View class="flex-1 p-4 gap-4">
      <UiCard
        title="Health Checks"
        subtitle={`Overall: ${diagnosticsData()?.overallStatus ?? "unknown"} / Pipe: ${diagnosticsData()?.pipeName ?? "-"}`}
      >
        <View class="gap-2">
          <Each of={checks()} key={(c) => c.id}>
            {(c) => (
              <View class="flex-row items-center justify-between gap-2 rounded-(--radius) bg-muted px-3 py-2">
                <View class="flex-1 gap-0.5">
                  <Text class="text-xs font-medium text-foreground">{c().id}</Text>
                  <Text class="text-xs text-muted-foreground">{c().message}</Text>
                </View>
                <UiBadge label={c().status} tone={checkTone(c().status)} />
              </View>
            )}
          </Each>
        </View>
      </UiCard>

      <View class="flex-1 rounded-(--radius) border border-border bg-card overflow-hidden">
        <View class="flex-row items-center justify-between border-b border-border px-4 py-2.5">
          <Text class="text-sm font-semibold text-card-foreground">Execution Events</Text>
          <UiButton
            testID="btn-poll-events"
            label="Long-Poll"
            size="sm"
            variant="secondary"
            disabled={isBusy()}
            onPress={() => void pollEventsOnce(500)}
          />
        </View>
        <List
          each={eventRecords()}
          keyExtractor={(item) => String(item.seq)}
          estimatedItemSize={54}
          class="flex-1"
        >
          {(evt) => (
            <View class="border-b border-border px-4 py-2.5 gap-0.5">
              <View class="flex-row items-center justify-between">
                <Text class="text-xs font-semibold text-foreground">
                  #{evt().seq} {evt().eventType}
                </Text>
                <Text class="text-xs text-muted-foreground">{evt().reasonCode}</Text>
              </View>
              <Text class="text-xs text-muted-foreground">{evt().message}</Text>
            </View>
          )}
        </List>
      </View>
    </View>
  );
}
