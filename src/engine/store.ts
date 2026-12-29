// Single-owner reactive store for HAA Shell.
import { computed, signal } from "nsh";
import {
  type EngineTransport,
  InMemoryDemoTransport,
  resolveLiveLaunchConfig,
  SubprocessStdioTransport,
} from "./transport";
import {
  type ApPlanResult,
  type CatalogDescribeResult,
  type CompiledCommitment,
  type DiagnosticReport,
  type EngineStateSnapshot,
  getReplacedHiddenOptions,
  type InventoryItemRecord,
  type RunDraft,
  type RunEventRecord,
} from "./types";

export type ShellTab = "overview" | "tasks" | "planner" | "diagnostics";

let transport: EngineTransport | null = null;
let pollActive = false;
let storeEpoch = 0;

function isTerminalRunState(state?: string | null): boolean {
  return state === "Succeeded" || state === "Failed" || state === "Stopped" || state === "OutcomeUnknown";
}

function getTransport(): EngineTransport {
  if (transport) return transport;
  const liveCfg = resolveLiveLaunchConfig();
  transport = liveCfg ? new SubprocessStdioTransport(liveCfg) : new InMemoryDemoTransport();
  return transport;
}

const activeTabSig = signal<ShellTab>("overview");
const transportModeSig = signal<"live" | "demo">("demo");
const connectedSig = signal(false);
const busySig = signal(false);
const errorSig = signal<string | null>(null);
const statusTextSig = signal("Initializing");

const stateSig = signal<EngineStateSnapshot | null>(null);
const catalogSig = signal<CatalogDescribeResult | null>(null);
const diagnosticsSig = signal<DiagnosticReport | null>(null);
const inventorySig = signal<InventoryItemRecord[]>([]);
const eventsSig = signal<RunEventRecord[]>([]);
const eventCursorSig = signal(0);

const selectedTaskSig = signal<string>("Combat.Entry");
const optionChoicesSig = signal<Record<string, string>>({});
const allowPotionsSig = signal(false);
const previewCommitmentSig = signal<CompiledCommitment | null>(null);
const lastIntentIdSig = signal<string | null>(null);
const lastIntentStateSig = signal<string | null>(null);

const planCurrentApSig = signal("92");
const planMaxApSig = signal("120");
const planHorizonSig = signal("60");
const planResultSig = signal<ApPlanResult | null>(null);

export const activeTab = () => activeTabSig();
export const transportMode = () => transportModeSig();
export const isConnected = () => connectedSig();
export const isBusy = () => busySig();
export const lastError = () => errorSig();
export const statusText = () => statusTextSig();
export const engineState = () => stateSig();
export const catalogData = () => catalogSig();
export const diagnosticsData = () => diagnosticsSig();
export const inventoryItems = () => inventorySig();
export const eventRecords = () => eventsSig();
export const selectedTaskEntry = () => selectedTaskSig();
export const optionChoices = () => optionChoicesSig();
export const allowPotions = () => allowPotionsSig();
export const previewCommitment = () => previewCommitmentSig();
export const lastIntentId = () => lastIntentIdSig();
export const lastIntentState = () => lastIntentStateSig();
export const planCurrentAp = () => planCurrentApSig();
export const planMaxAp = () => planMaxApSig();
export const planHorizon = () => planHorizonSig();
export const planResult = () => planResultSig();

export const hasOutcomeUnknown = computed(() => {
  const active = stateSig()?.activeRun?.state;
  const recent = stateSig()?.recentIntents?.some((r) => r.state === "OutcomeUnknown") ?? false;
  return active === "OutcomeUnknown" || lastIntentStateSig() === "OutcomeUnknown" || recent;
});

export function setActiveTab(tab: ShellTab): void {
  activeTabSig.set(tab);
}

export function setSelectedTask(entry: string): void {
  selectedTaskSig.set(entry);
  previewCommitmentSig.set(null);
}

export function setOptionChoice(optionName: string, value: string): void {
  optionChoicesSig.update((prev) => ({ ...prev, [optionName]: value }));
  previewCommitmentSig.set(null);
}

export function setAllowPotions(enabled: boolean): void {
  allowPotionsSig.set(enabled);
}

export function setPlanInputs(field: "current" | "max" | "horizon", value: string): void {
  if (field === "current") planCurrentApSig.set(value);
  else if (field === "max") planMaxApSig.set(value);
  else planHorizonSig.set(value);
}

export function resolveEffectiveOptionCase(
  cat: CatalogDescribeResult | null,
  optName: string,
  choices: Record<string, string>,
): string | null {
  const spec = cat?.options[optName];
  if (!spec || (spec.type !== "select" && spec.type !== "switch")) return null;
  const explicit = choices[optName];
  if (explicit !== undefined && explicit !== "") return explicit;
  if (spec.defaultCase) return spec.defaultCase;
  const cases = spec.cases ?? [];
  const leafCases = cases.filter((c) => !c.childOptions || c.childOptions.length === 0);
  const preferred = leafCases.find((c) => c.name === "金币n3" || c.name === "coin.n3");
  if (preferred) return preferred.name;
  if (leafCases.length > 0) return leafCases[0].name;
  return cases[0]?.name ?? null;
}

function buildCurrentDraft(): RunDraft {
  const entry = selectedTaskSig();
  const cat = catalogSig();
  const taskSpec = cat?.tasks.find((t) => t.entry === entry);
  const hidden = getReplacedHiddenOptions(taskSpec);
  const choices = optionChoicesSig();
  const options: Record<string, { value: string }> = {};
  if (cat && taskSpec) {
    const visited = new Set<string>();
    const visitOption = (optName: string) => {
      if (hidden.has(optName) || visited.has(optName)) return;
      visited.add(optName);
      const effective = resolveEffectiveOptionCase(cat, optName, choices);
      if (!effective) return;
      options[optName] = { value: effective };
      const spec = cat.options[optName];
      const chosenCase = spec?.cases?.find((c) => c.name === effective);
      for (const childOpt of chosenCase?.childOptions ?? []) {
        visitOption(childOpt);
      }
    };
    for (const optName of taskSpec.options) {
      visitOption(optName);
    }
  }
  return {
    tasks: [{ taskEntry: entry, options }],
    budget: {
      maxSpentAp: 75,
      maxRuns: 3,
      allowPremium: false,
      maxMiniPotions: 0,
      maxHalfPotions: 0,
      maxFullPotions: 0,
    },
    languageCode: "zh_cn",
  };
}

export async function refreshAll(): Promise<void> {
  const t = getTransport();
  transportModeSig.set(t.mode);
  errorSig.set(null);
  busySig.set(true);
  try {
    const ping = await t.ping();
    connectedSig.set(ping.ok);
    const [cat, snap, diag, inv, ev] = await Promise.all([
      t.catalog("zh_cn"),
      t.state(),
      t.diagnose(),
      t.inventoryQuery(),
      t.readEvents(0, 100, 0),
    ]);
    catalogSig.set(cat);
    stateSig.set(snap);
    diagnosticsSig.set(diag);
    inventorySig.set(inv.spaces.flatMap((s) => s.items));
    eventsSig.set(ev.events);
    eventCursorSig.set(ev.nextAfterSeq);
    if (cat.tasks.length > 0 && !cat.tasks.some((x) => x.entry === selectedTaskSig())) {
      selectedTaskSig.set(cat.tasks[0].entry);
    }
    const ap = snap.appState?.ap;
    if (ap) {
      planCurrentApSig.set(String(ap.value));
      if (ap.upperLimit) planMaxApSig.set(String(ap.upperLimit));
    }
    statusTextSig.set(t.mode === "live" ? "Connected to HAA-engine (stdio RPC)" : "Ready (Demo mode)");
  } catch (err) {
    connectedSig.set(false);
    errorSig.set(err instanceof Error ? err.message : String(err));
    statusTextSig.set("Connection failed");
  } finally {
    busySig.set(false);
  }
}

export async function pollEventsOnce(waitTimeoutMs = 5000): Promise<void> {
  if (pollActive) return;
  pollActive = true;
  try {
    const t = getTransport();
    const res = await t.readEvents(eventCursorSig(), 100, waitTimeoutMs);
    if (res.events.length > 0) {
      eventsSig.update((prev) => [...prev, ...res.events].slice(-200));
      eventCursorSig.set(res.nextAfterSeq);
    }
  } catch (err) {
    errorSig.set(err instanceof Error ? err.message : String(err));
  } finally {
    pollActive = false;
  }
}

export async function previewDraft(customDraft?: RunDraft): Promise<void> {
  const t = getTransport();
  errorSig.set(null);
  busySig.set(true);
  try {
    const draft = customDraft ?? buildCurrentDraft();
    const res = await t.preview(draft);
    if (res.ok && res.commitment) {
      previewCommitmentSig.set(res.commitment);
      statusTextSig.set(`Preview compiled: ${res.commitment.contentDigest.slice(0, 18)}`);
    } else {
      previewCommitmentSig.set(null);
      const firstErr = res.errors[0];
      errorSig.set(firstErr ? `${firstErr.code}: ${firstErr.message}` : "Preview compilation failed.");
    }
  } catch (err) {
    errorSig.set(err instanceof Error ? err.message : String(err));
  } finally {
    busySig.set(false);
  }
}

async function watchIntentUntilTerminal(intentId: string, epoch: number): Promise<void> {
  const t = getTransport();
  for (let i = 0; i < 30; i++) {
    if (epoch !== storeEpoch) return;
    try {
      const ev = await t.readEvents(eventCursorSig(), 100, 500);
      if (epoch !== storeEpoch) return;
      if (ev.events.length > 0) {
        eventsSig.update((prev) => [...prev, ...ev.events].slice(-200));
        eventCursorSig.set(ev.nextAfterSeq);
      }
      const matchEvt = [...ev.events].reverse().find((e) => e.intentId === intentId && isTerminalRunState(e.state));
      const snap = await t.state();
      if (epoch !== storeEpoch) return;
      stateSig.set(snap);
      const receiptState = ev.latestReceipt?.intentId === intentId ? ev.latestReceipt.terminalState : null;
      const snapState =
        snap.activeRun?.intentId === intentId
          ? snap.activeRun.state
          : snap.recentIntents.find((r) => r.intentId === intentId)?.state ?? null;
      const resolved = matchEvt?.state ?? receiptState ?? snapState;
      if (resolved) {
        lastIntentStateSig.set(resolved);
        if (isTerminalRunState(resolved)) {
          statusTextSig.set(`Run ${intentId} ${resolved}`);
          return;
        }
      }
    } catch {
      if (epoch !== storeEpoch) return;
    }
  }
}

export async function submitPreviewedRun(): Promise<void> {
  const commitment = previewCommitmentSig();
  if (!commitment) {
    errorSig.set("Compile a preview commitment before submitting.");
    return;
  }
  const t = getTransport();
  const epoch = storeEpoch;
  errorSig.set(null);
  busySig.set(true);
  try {
    const key = `shell_${Date.now()}_${commitment.previewId}`;
    const res = await t.submit(commitment.contentDigest, key);
    if (res.ok) {
      lastIntentIdSig.set(res.intentId ?? null);
      lastIntentStateSig.set(res.state ?? null);
      statusTextSig.set(`Submitted ${res.intentId ?? ""} (${res.state ?? "Pending"})`);
      const ev = await t.readEvents(eventCursorSig(), 100, 0);
      if (ev.events.length > 0) {
        eventsSig.update((prev) => [...prev, ...ev.events].slice(-200));
        eventCursorSig.set(ev.nextAfterSeq);
      }
      if (res.intentId && !isTerminalRunState(res.state)) {
        void watchIntentUntilTerminal(res.intentId, epoch);
      }
    } else {
      errorSig.set(`${res.errorCode ?? "SUBMIT_FAILED"}: ${res.message ?? "Submit failed."}`);
    }
  } catch (err) {
    errorSig.set(err instanceof Error ? err.message : String(err));
  } finally {
    busySig.set(false);
  }
}

export async function cancelActiveRun(force: boolean): Promise<void> {
  const intentId = stateSig()?.activeRun?.intentId ?? lastIntentIdSig();
  if (!intentId) return;
  const t = getTransport();
  busySig.set(true);
  errorSig.set(null);
  try {
    const res = await t.cancel(intentId, force);
    if (res.ok) {
      lastIntentStateSig.set(res.state ?? "Stopped");
      statusTextSig.set(res.message ?? "Cancel requested.");
    } else {
      errorSig.set(`${res.errorCode ?? "CANCEL_FAILED"}: ${res.message ?? "Cancel failed."}`);
    }
  } catch (err) {
    errorSig.set(err instanceof Error ? err.message : String(err));
  } finally {
    busySig.set(false);
  }
}

export async function runApPlan(): Promise<void> {
  const t = getTransport();
  errorSig.set(null);
  busySig.set(true);
  try {
    const currentAp = Math.max(0, Number.parseInt(planCurrentApSig(), 10) || 0);
    const maxAp = Math.max(1, Number.parseInt(planMaxApSig(), 10) || 120);
    const horizonMinutes = Math.max(0, Number.parseInt(planHorizonSig(), 10) || 0);
    const stageOpt = catalogData()?.options["choose_stage_AP"];
    const leafCases = (stageOpt?.cases ?? []).filter((c) => !c.childOptions || c.childOptions.length === 0);
    const picked: typeof leafCases = [];
    const coinCase = leafCases.find((c) => c.name === "金币n3" || c.name === "coin.n3");
    const expCase = leafCases.find((c) => c.name === "经验n3" || c.name === "exp.n3");
    if (coinCase) picked.push(coinCase);
    if (expCase) picked.push(expCase);
    for (const c of leafCases) {
      if (picked.length >= 2) break;
      if (!picked.some((p) => p.name === c.name)) picked.push(c);
    }
    const stages =
      picked.length > 0
        ? picked.map((c, idx) => ({
            stageId: c.name,
            label: c.label || c.name,
            apCost: 25,
            utility: idx === 0 ? 25 : 22,
            taskEntry: "Combat.Entry",
            taskOptions: { choose_stage_AP: { value: c.name } },
          }))
        : [
            { stageId: "coin.n3", label: "Coin Quest (AP 25)", apCost: 25, utility: 25, taskEntry: "Combat.Entry" },
            { stageId: "exp.n3", label: "EXP Quest (AP 25)", apCost: 25, utility: 22, taskEntry: "Combat.Entry" },
          ];
    const res = await t.planAp({
      currentAp,
      maxAp,
      horizonMinutes,
      allowPotions: allowPotionsSig(),
      stages,
      languageCode: "en_us",
    });
    planResultSig.set(res);
    statusTextSig.set(`AP plan computed: ${res.totalSpentAp} AP across ${res.runs.length} stage(s)`);
  } catch (err) {
    errorSig.set(err instanceof Error ? err.message : String(err));
  } finally {
    busySig.set(false);
  }
}

export async function sendPlanToPreview(): Promise<void> {
  const draft = planResultSig()?.suggestedDraft;
  if (!draft) {
    errorSig.set("No suggested draft available from the current AP plan.");
    return;
  }
  await previewDraft(draft);
  setActiveTab("overview");
}

export function disposeStore(): void {
  storeEpoch++;
  if (transport) {
    transport.dispose();
    transport = null;
  }
}
