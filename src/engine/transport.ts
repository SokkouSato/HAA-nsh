// Engine transport layer: zero-port stdio JSON-RPC over NSH's supervised process.spawn,
// plus a deterministic offline demo transport for standalone previews and fast UI tests.
import process, { type ChildProcess } from "process";
import type {
  ApPlanRequest,
  ApPlanResult,
  CatalogDescribeResult,
  CompiledCommitment,
  DiagnosticReport,
  EngineStateSnapshot,
  EventsReadResult,
  HostPingResult,
  InventoryQueryResult,
  RunCancelResult,
  RunDraft,
  RunEventRecord,
  RunPreviewResult,
  RunSubmitResult,
} from "./types";

export interface EngineTransport {
  readonly mode: "live" | "demo";
  ping(): Promise<HostPingResult>;
  diagnose(): Promise<DiagnosticReport>;
  catalog(languageCode: string): Promise<CatalogDescribeResult>;
  state(): Promise<EngineStateSnapshot>;
  inventoryQuery(): Promise<InventoryQueryResult>;
  planAp(req: ApPlanRequest): Promise<ApPlanResult>;
  preview(draft: RunDraft): Promise<RunPreviewResult>;
  submit(previewDigest: string, idempotencyKey: string): Promise<RunSubmitResult>;
  cancel(intentId: string, force: boolean): Promise<RunCancelResult>;
  readEvents(afterSeq: number, limit: number, waitTimeoutMs: number, intentId?: string): Promise<EventsReadResult>;
  dispose(): void;
}

interface PendingRpc {
  resolve: (value: unknown) => void;
  reject: (err: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

export interface SubprocessLaunchConfig {
  command: string;
  args: string[];
  cwd?: string;
}

/** Resolves live HAA-engine command from allowlisted environment variables when present. */
export function resolveLiveLaunchConfig(
  env: Record<string, string | undefined> = process.env,
): SubprocessLaunchConfig | null {
  const dll = env.HAA_ENGINE_DLL;
  const root = env.HAA_WORKSPACE_ROOT;
  const assets = env.HAA_ASSETS_DIR;
  const mode = env.HAA_SHELL_MODE;

  if (mode !== "live" && !dll) {
    return null;
  }

  const baseArgs = ["rpc-stdio", "--allow-run"];
  if (env.HAA_STANDALONE === "1") {
    baseArgs.push("--standalone");
  }
  if (env.HAA_BACKEND && env.HAA_BACKEND.trim() !== "") {
    baseArgs.push("--backend", env.HAA_BACKEND.trim());
  }
  if (env.HAA_NO_AGENT === "1") {
    baseArgs.push("--no-agent");
  }
  // Default to the full native handler set so HaaTextOcr and its 17 siblings activate.
  baseArgs.push("--native-handlers", env.HAA_NATIVE_HANDLERS?.trim() || "all");
  if (root) {
    baseArgs.push("--root", root);
  }
  if (assets) {
    baseArgs.push("--assets", assets);
  }

  if (dll) {
    return { command: "dotnet", args: [dll, ...baseArgs] };
  }
  const bin = env.HAA_ENGINE_BIN && env.HAA_ENGINE_BIN.trim() !== "" ? env.HAA_ENGINE_BIN.trim() : "haa";
  return { command: bin, args: baseArgs };
}

/** Resolves side-by-side auto-probe launch config for packaged desktop execution when HAA_SHELL_MODE is unset. */
export function resolveAutoLaunchConfig(
  env: Record<string, string | undefined> = process.env,
): SubprocessLaunchConfig | null {
  if (env.HAA_SHELL_MODE === "demo" || env.HAA_SHELL_MODE === "live" || Boolean(env.HAA_ENGINE_DLL)) {
    return null;
  }
  const backend = env.HAA_BACKEND && env.HAA_BACKEND.trim() !== "" ? env.HAA_BACKEND.trim() : "maa";
  const baseArgs = ["rpc-stdio", "--allow-run", "--backend", backend];
  if (env.HAA_NO_AGENT !== "0") {
    baseArgs.push("--no-agent");
  }
  if (env.HAA_STANDALONE === "1") {
    baseArgs.push("--standalone");
  }
  // Default to the full native handler set so HaaTextOcr and its 17 siblings activate.
  baseArgs.push("--native-handlers", env.HAA_NATIVE_HANDLERS?.trim() || "all");
  if (env.HAA_WORKSPACE_ROOT) {
    baseArgs.push("--root", env.HAA_WORKSPACE_ROOT);
  }
  if (env.HAA_ASSETS_DIR) {
    baseArgs.push("--assets", env.HAA_ASSETS_DIR);
  }
  const bin = env.HAA_ENGINE_BIN && env.HAA_ENGINE_BIN.trim() !== "" ? env.HAA_ENGINE_BIN.trim() : "haa-engine";
  return { command: bin, args: baseArgs };
}

export type SpawnLike = (
  command: string,
  args?: string[] | null,
  options?: { cwd?: string | null; stdin?: "pipe" | "null" | null; lines?: boolean | null } | null,
) => Pick<ChildProcess, "on" | "write" | "end" | "kill">;

export class SubprocessStdioTransport implements EngineTransport {
  readonly mode = "live" as const;
  private child: Pick<ChildProcess, "on" | "write" | "end" | "kill"> | null = null;
  private nextId = 1;
  private readonly pending = new Map<number, PendingRpc>();
  private closed = false;

  constructor(
    private readonly config: SubprocessLaunchConfig,
    private readonly spawnImpl: SpawnLike = process.spawn,
    private defaultTimeoutMs = 15000,
  ) {}

  setDefaultTimeoutMs(ms: number): void {
    this.defaultTimeoutMs = ms;
  }

  private ensureStarted(): Pick<ChildProcess, "on" | "write" | "end" | "kill"> {
    if (this.closed) {
      throw new Error("Engine transport has been disposed.");
    }
    if (this.child) {
      return this.child;
    }
    const child = this.spawnImpl(this.config.command, this.config.args, {
      stdin: "pipe",
      lines: true,
      cwd: this.config.cwd ?? null,
    });
    child.on("stdout", (line) => this.handleLine(line));
    child.on("stderr", (line) => {
      if (line.trim().length > 0) {
        console.debug(`[haa-engine] ${line}`);
      }
    });
    child.on("exit", ({ code, signal, error }) => {
      this.child = null;
      (child as { dispose?: () => void }).dispose?.();
      const reason = error ?? `Engine exited (code=${code ?? "null"}, signal=${signal ?? "null"})`;
      for (const [, entry] of this.pending) {
        clearTimeout(entry.timer);
        entry.reject(new Error(reason));
      }
      this.pending.clear();
    });
    this.child = child;
    return child;
  }

  private handleLine(rawLine: string): void {
    const trimmed = rawLine.trim();
    if (!trimmed) return;
    let parsed: { id?: number | null; result?: unknown; error?: { message?: string; errorCode?: string; code?: number } };
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      return;
    }
    if ((parsed.id === null || parsed.id === undefined) && parsed.error) {
      const codeTag = parsed.error.errorCode ?? (parsed.error.code !== undefined ? String(parsed.error.code) : "");
      const prefix = codeTag ? `[${codeTag}] ` : "";
      const err = new Error(`${prefix}${parsed.error.message ?? "RPC error"}`);
      for (const [, entry] of this.pending) {
        clearTimeout(entry.timer);
        entry.reject(err);
      }
      this.pending.clear();
      return;
    }
    if (typeof parsed.id !== "number") return;
    const entry = this.pending.get(parsed.id);
    if (!entry) return;
    this.pending.delete(parsed.id);
    clearTimeout(entry.timer);
    if (parsed.error) {
      const codeTag = parsed.error.errorCode ?? (parsed.error.code !== undefined ? String(parsed.error.code) : "");
      const prefix = codeTag ? `[${codeTag}] ` : "";
      entry.reject(new Error(`${prefix}${parsed.error.message ?? "RPC error"}`));
    } else {
      entry.resolve(parsed.result);
    }
  }

  private call<T>(method: string, params: Record<string, unknown> = {}, timeoutMs = this.defaultTimeoutMs): Promise<T> {
    const child = this.ensureStarted();
    const id = this.nextId++;
    const payload = JSON.stringify({ jsonrpc: "2.0", id, method, params });
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        const entry = this.pending.get(id);
        if (!entry) return;
        this.pending.delete(id);
        entry.reject(new Error(`RPC call '${method}' timed out after ${timeoutMs}ms.`));
      }, timeoutMs);
      this.pending.set(id, {
        resolve: (value) => {
          clearTimeout(timer);
          resolve(value as T);
        },
        reject: (err) => {
          clearTimeout(timer);
          reject(err);
        },
        timer,
      });
      try {
        child.write(payload + "\n");
      } catch (err) {
        clearTimeout(timer);
        this.pending.delete(id);
        reject(err instanceof Error ? err : new Error(String(err)));
      }
    });
  }

  ping() {
    return this.call<HostPingResult>("host.ping");
  }
  diagnose() {
    return this.call<DiagnosticReport>("diagnose.inspect");
  }
  catalog(languageCode: string) {
    return this.call<CatalogDescribeResult>("catalog.describe", { languageCode });
  }
  state() {
    return this.call<EngineStateSnapshot>("state.snapshot");
  }
  inventoryQuery() {
    return this.call<InventoryQueryResult>("inventory.query", { limit: 100 });
  }
  planAp(req: ApPlanRequest) {
    return this.call<ApPlanResult>("plan.ap", req as unknown as Record<string, unknown>);
  }
  preview(draft: RunDraft) {
    return this.call<RunPreviewResult>("run.preview", { draft });
  }
  submit(previewDigest: string, idempotencyKey: string) {
    return this.call<RunSubmitResult>("run.submit", { previewDigest, idempotencyKey, caller: "haa-shell" });
  }
  cancel(intentId: string, force: boolean) {
    return this.call<RunCancelResult>("run.cancel", { intentId, force });
  }
  readEvents(afterSeq: number, limit: number, waitTimeoutMs: number, intentId?: string) {
    const params: Record<string, unknown> = { afterSeq, limit, waitTimeoutMs };
    if (intentId) params.intentId = intentId;
    return this.call<EventsReadResult>("events.read", params, Math.max(15000, waitTimeoutMs + 10000));
  }

  dispose(): void {
    this.closed = true;
    if (this.child) {
      const child = this.child;
      this.child = null;
      try {
        child.end();
        child.kill();
        (child as { dispose?: () => void }).dispose?.();
      } catch {
        // Ignore teardown races.
      }
    }
    for (const [, entry] of this.pending) {
      clearTimeout(entry.timer);
      entry.reject(new Error("Engine transport disposed."));
    }
    this.pending.clear();
  }
}

function stableHash(input: string): string {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `sha256:demo_${(h >>> 0).toString(16).padStart(8, "0")}`;
}

/** Deterministic offline demo transport honoring preview-before-submit commitment digests. */
export class InMemoryDemoTransport implements EngineTransport {
  readonly mode = "demo" as const;
  private seq = 2;
  private activeIntentId: string | null = null;
  private readonly commitments = new Map<string, CompiledCommitment>();
  private readonly events: RunEventRecord[] = [
    {
      seq: 1,
      intentId: "boot",
      eventType: "engine.ready",
      state: "Succeeded",
      reasonCode: "DEMO_MODE",
      message: "Demo transport ready (connect live HAA-engine via HAA_SHELL_MODE=live).",
      occurredAtUtc: "2026-12-29T05:00:00Z",
    },
    {
      seq: 2,
      intentId: "run_prev_01",
      eventType: "run.completed",
      state: "Succeeded",
      reasonCode: "COMPLETED",
      message: "Previous daily routine completed safely (0 premium spend).",
      occurredAtUtc: "2026-12-29T05:10:00Z",
    },
  ];

  async ping(): Promise<HostPingResult> {
    return {
      ok: true,
      transportMode: "demo",
      allowRun: true,
      allowConfigWrite: false,
      allowScreen: false,
      serverTimeUtc: new Date().toISOString(),
    };
  }

  async diagnose(): Promise<DiagnosticReport> {
    return {
      ok: true,
      overallStatus: "ok",
      installHash: "demo0000",
      pipeName: "HAA_ENGINE_DEMO",
      checks: [
        { id: "engine.transport", category: "core", status: "ok", message: "Zero-port stdio RPC protocol ready (demo simulation)." },
        { id: "native_agent.handlers", category: "native_agent", status: "ok", message: "17/17 native C# handlers declared (zero Python)." },
        { id: "native_agent.tiny_ocr", category: "native_agent", status: "info", message: "TinyOCR diagnostics activate on live Windows runtime." },
        { id: "maa.runtime", category: "maa", status: "info", message: "Offline preview mode active; set HAA_ENGINE_DLL for live execution." },
      ],
    };
  }

  async catalog(languageCode: string): Promise<CatalogDescribeResult> {
    return {
      version: "v1.0.22-demo",
      languageCode,
      tasks: [
        {
          entry: "Combat.Entry",
          stableId: "daily_combat",
          name: "Daily Combat",
          label: "Daily Combat",
          options: ["choose_stage_AP", "challenge_goal", "select_team", "use_potion_prompt"],
          capabilities: {
            supportsFormation: true,
            supportTargetNode: "Combat.SelectSupport",
            supportsCombatScript: true,
            supportsChallengeGoal: true,
            replacedHiddenOptions: [],
          },
        },
        {
          entry: "Weekly.Entry",
          stableId: "weekly_mission",
          name: "Weekly Missions",
          label: "Weekly Missions",
          options: [],
          capabilities: {
            replacedHiddenOptions: [],
          },
        },
      ],
      options: {
        choose_stage_AP: {
          name: "choose_stage_AP",
          type: "select",
          label: "Stage",
          defaultCase: "coin.n3",
          cases: [
            { name: "coin.n3", label: "Coin Quest (AP 25)" },
            { name: "exp.n3", label: "EXP Quest (AP 25)" },
            { name: "event.daily", label: "Event Daily (AP 15)" },
          ],
        },
        challenge_goal: {
          name: "challenge_goal",
          type: "select",
          label: "Goal",
          defaultCase: "count_3",
          cases: [
            { name: "count_1", label: "1 Run" },
            { name: "count_3", label: "3 Runs" },
            { name: "exhaust_ap", label: "Natural AP Only" },
          ],
        },
        select_team: {
          name: "select_team",
          type: "input",
          label: "Team Configuration",
          inputs: [
            {
              name: "team_id",
              label: "Team Slot (1-15)",
              default: "1",
              pipelineType: "int",
              verify: "^([1-9]|1[0-5])$",
            },
          ],
        },
        use_potion_prompt: {
          name: "use_potion_prompt",
          type: "switch",
          label: "Allow Potion Prompt",
          defaultCase: "No",
          cases: [
            { name: "Yes", label: "Yes", childOptions: ["potion_types"] },
            { name: "No", label: "No" },
          ],
        },
        potion_types: {
          name: "potion_types",
          type: "checkbox",
          label: "Potion Types",
          defaultCases: ["mini"],
          cases: [
            { name: "mini", label: "Mini Stamina Drink" },
            { name: "half", label: "Half Stamina Drink" },
          ],
        },
      },
    };
  }

  async state(): Promise<EngineStateSnapshot> {
    return {
      installHash: "demo0000",
      pipeName: "HAA_ENGINE_DEMO",
      appState: {
        ap: { value: 92, upperLimit: 120, updatedAtUtc: "2026-12-29T05:10:00Z", isFresh: true },
        stone: 145,
        coin: 1840000,
      },
      activeIntentId: this.activeIntentId,
      activeState: this.activeIntentId ? "Running" : null,
      activeRun: this.activeIntentId
        ? {
            intentId: this.activeIntentId,
            contentDigest: "sha256:demo_active",
            state: "Running",
            createdAtUtc: new Date().toISOString(),
            updatedAtUtc: new Date().toISOString(),
          }
        : null,
      recentIntents: [],
      lastEventSeq: this.seq,
    };
  }

  async inventoryQuery(): Promise<InventoryQueryResult> {
    return {
      ok: true,
      totalSpacesMatched: 1,
      truncated: false,
      spaces: [
        {
          playerSpaceId: "default",
          items: [
            { itemId: "potion_mini", name: "Mini Stamina Drink", category: "stamina", quantity: 42 },
            { itemId: "potion_half", name: "Half Stamina Drink", category: "stamina", quantity: 18 },
            { itemId: "coin_medal", name: "Event Medal", category: "event", quantity: 640 },
          ],
        },
      ],
    };
  }

  async planAp(req: ApPlanRequest): Promise<ApPlanResult> {
    const horizon = Math.max(0, req.horizonMinutes ?? 0);
    const maxAp = Math.max(1, req.maxAp);
    const gainedMin = Math.floor(horizon / 8);
    const gainedMax = horizon > 0 ? Math.floor((horizon + 7) / 8) : 0;
    const estMin = Math.min(maxAp, req.currentAp + gainedMin);
    const estMax = Math.min(maxAp, req.currentAp + gainedMax);
    const missing = Math.max(0, maxAp - req.currentAp);
    const cost = 25;
    const runs = Math.floor(estMin / cost);
    const spent = runs * cost;
    return {
      estimatedApMin: estMin,
      estimatedApMax: estMax,
      minutesToFullMin: missing === 0 ? 0 : Math.max(0, (missing - 1) * 8 + 1),
      minutesToFullMax: missing * 8,
      runs:
        runs > 0
          ? [{ stageId: "coin.n3", label: "Coin Quest (AP 25)", count: runs, apCost: cost }]
          : [],
      totalSpentAp: spent,
      expectedRemainingAp: estMin - spent,
      warnings: req.allowPotions ? ["POTIONS_CLAMPED_DEMO"] : ["POTIONS_DISABLED"],
      suggestedDraft: {
        tasks: [
          {
            taskEntry: "Combat.Entry",
            options: {
              choose_stage_AP: { value: "coin.n3" },
              challenge_goal: { value: runs >= 3 ? "count_3" : "count_1" },
            },
          },
        ],
        budget: {
          maxSpentAp: spent,
          maxRuns: Math.max(1, runs),
          allowPremium: false,
          maxMiniPotions: 0,
          maxHalfPotions: 0,
          maxFullPotions: 0,
        },
        languageCode: req.languageCode ?? "en_us",
      },
    };
  }

  async preview(draft: RunDraft): Promise<RunPreviewResult> {
    const digest = stableHash(JSON.stringify(draft));
    const commitment: CompiledCommitment = {
      previewId: `prv_${digest.slice(-8)}`,
      contentDigest: digest,
      interfaceVersion: "v1.0.22-demo",
      languageCode: draft.languageCode ?? "en_us",
      playerSpaceId: draft.playerSpaceId ?? "default",
      tasks: draft.tasks.map((t) => {
        const selections: Record<string, string> = {};
        if (t.options) {
          for (const key of Object.keys(t.options)) {
            const opt = t.options[key];
            if (opt.inputs) {
              selections[key] = Object.entries(opt.inputs)
                .map(([k, v]) => `${k}=${v}`)
                .join(",");
            } else if (opt.selectedCases) {
              selections[key] = opt.selectedCases.join(",");
            } else {
              selections[key] = opt.value ?? "";
            }
          }
        }
        return { entry: t.taskEntry, name: t.taskEntry, resolvedSelections: selections };
      }),
      budget: {
        maxSpentAp: draft.budget?.maxSpentAp ?? 75,
        maxRuns: draft.budget?.maxRuns ?? 3,
        allowPremium: false,
        maxMiniPotions: 0,
        maxHalfPotions: 0,
        maxFullPotions: 0,
      },
      policy: {
        strictMode: true,
        closeController: false,
        scriptsStripped: true,
        strippedFields: [],
      },
      warnings: [],
      expiresAtUtc: new Date(Date.now() + 30 * 60_000).toISOString(),
    };
    this.commitments.set(digest, commitment);
    return { ok: true, commitment, errors: [], warnings: [] };
  }

  async submit(previewDigest: string, _idempotencyKey: string): Promise<RunSubmitResult> {
    if (!this.commitments.has(previewDigest)) {
      return {
        ok: false,
        errorCode: "PREVIEW_NOT_FOUND",
        message: "Preview digest not found. Run Preview first.",
        idempotentReplay: false,
      };
    }
    const intentId = `run_demo_${++this.seq}`;
    this.activeIntentId = null;
    this.events.push({
      seq: this.seq,
      intentId,
      eventType: "run.completed",
      state: "Succeeded",
      reasonCode: "COMPLETED",
      message: `Executed demo commitment ${previewDigest.slice(0, 18)}.`,
      occurredAtUtc: new Date().toISOString(),
    });
    return {
      ok: true,
      intentId,
      state: "Succeeded",
      idempotentReplay: false,
      contentDigest: previewDigest,
      message: "Demo run completed cleanly.",
    };
  }

  async cancel(intentId: string, force: boolean): Promise<RunCancelResult> {
    this.activeIntentId = null;
    return {
      ok: true,
      intentId,
      state: "Stopped",
      forceRequested: force,
      message: force ? "Force stop acknowledged." : "Graceful cancel acknowledged.",
    };
  }

  async readEvents(afterSeq: number, limit: number, _waitTimeoutMs: number, intentId?: string): Promise<EventsReadResult> {
    const filtered = this.events.filter((e) => e.seq > afterSeq && (!intentId || e.intentId === intentId));
    const slice = filtered.slice(0, limit);
    return {
      events: slice,
      nextAfterSeq: slice.length > 0 ? slice[slice.length - 1].seq : afterSeq,
      hasMore: filtered.length > slice.length,
      latestReceipt: null,
    };
  }

  dispose(): void {
    // Nothing to clean up in demo mode.
  }
}
