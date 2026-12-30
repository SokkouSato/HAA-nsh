import process, { type ChildProcess } from "process";
import { expect, open, test } from "nsh/test";
import { resolveAutoLaunchConfig, resolveLiveLaunchConfig, type SpawnLike, SubprocessStdioTransport } from "./src/engine/transport";

function createFakeSpawn() {
  const sentLines: string[] = [];
  let stdoutHandler: ((line: string) => void) | null = null;
  let exitHandler: ((result: { code?: number | null; signal?: string | null; error?: string | null }) => void) | null = null;
  let ended = false;
  let killed = false;
  let disposed = false;
  let lastCommand = "";
  let lastArgs: string[] = [];

  const child = {
    on(event: string, handler: (...args: any[]) => void) {
      if (event === "stdout") stdoutHandler = handler as (line: string) => void;
      if (event === "exit") exitHandler = handler as typeof exitHandler;
      return child;
    },
    write(text: string) {
      sentLines.push(text);
    },
    end() {
      ended = true;
    },
    kill() {
      killed = true;
    },
    dispose() {
      disposed = true;
    },
  } as unknown as Pick<ChildProcess, "on" | "write" | "end" | "kill">;

  const spawnImpl: SpawnLike = (command, args) => {
    lastCommand = command;
    lastArgs = args ? [...args] : [];
    return child;
  };

  return {
    spawnImpl,
    sentLines,
    get lastCommand() {
      return lastCommand;
    },
    get lastArgs() {
      return lastArgs;
    },
    get ended() {
      return ended;
    },
    get killed() {
      return killed;
    },
    get disposed() {
      return disposed;
    },
    emitStdout(line: string) {
      stdoutHandler?.(line);
    },
    emitExit(code: number | null, error?: string | null) {
      exitHandler?.({ code, signal: null, error: error ?? null });
    },
  };
}

test("SubprocessStdioTransport frames JSON-RPC 2.0, correlates out-of-order IDs, forwards waitTimeoutMs, surfaces errors, and disposes cleanly", async () => {
  const fake = createFakeSpawn();
  const transport = new SubprocessStdioTransport(
    { command: "haa", args: ["rpc-stdio", "--allow-run"] },
    fake.spawnImpl,
  );

  // Fire two calls concurrently and reply out of order.
  const pPing = transport.ping();
  const pEvents = transport.readEvents(5, 20, 1500, "intent_42");

  expect(fake.lastCommand).toBe("haa");
  expect(fake.lastArgs).toEqual(["rpc-stdio", "--allow-run"]);
  expect(fake.sentLines.length).toBe(2);

  const req1 = JSON.parse(fake.sentLines[0]);
  const req2 = JSON.parse(fake.sentLines[1]);
  expect(req1.jsonrpc).toBe("2.0");
  expect(req1.method).toBe("host.ping");
  expect(req2.method).toBe("events.read");
  expect(req2.params).toEqual({ afterSeq: 5, limit: 20, waitTimeoutMs: 1500, intentId: "intent_42" });

  // Ignore stray blank/non-JSON lines on stdout.
  fake.emitStdout("");
  fake.emitStdout("not json noise");

  // Reply to req2 first, then req1.
  fake.emitStdout(JSON.stringify({ jsonrpc: "2.0", id: req2.id, result: { events: [], nextAfterSeq: 5, hasMore: false, latestReceipt: null } }));
  fake.emitStdout(JSON.stringify({ jsonrpc: "2.0", id: req1.id, result: { ok: true, transportMode: "standalone", allowRun: true, allowConfigWrite: false, allowScreen: false, serverTimeUtc: "2026-12-29T00:00:00Z" } }));

  const [ping, events] = await Promise.all([pPing, pEvents]);
  expect(ping.ok).toBe(true);
  expect(ping.transportMode).toBe("standalone");
  expect(events.nextAfterSeq).toBe(5);

  // Structured RPC error propagation.
  const pSubmit = transport.submit("sha256:abc", "idem_1");
  const req3 = JSON.parse(fake.sentLines[2]);
  fake.emitStdout(JSON.stringify({ jsonrpc: "2.0", id: req3.id, error: { code: -32003, errorCode: "PERMISSION_DENIED", message: "Run disallowed." } }));
  await expect(pSubmit).rejects.toThrow("[PERMISSION_DENIED] Run disallowed.");

  // "id": null RPC error rejects all currently pending calls.
  const pPendingNull1 = transport.state();
  const pPendingNull2 = transport.ping();
  fake.emitStdout(JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }));
  await Promise.all([
    expect(pPendingNull1).rejects.toThrow("[-32700] Parse error"),
    expect(pPendingNull2).rejects.toThrow("[-32700] Parse error"),
  ]);

  // dispose() ends, kills, disposes child, and rejects pending calls.
  const pPending = transport.diagnose();
  transport.dispose();
  await expect(pPending).rejects.toThrow("disposed");
  expect(fake.ended).toBe(true);
  expect(fake.killed).toBe(true);
  expect(fake.disposed).toBe(true);
});

test("SubprocessStdioTransport rejects calls on per-call timeout and resolveLiveLaunchConfig gates --standalone", async () => {
  const fake = createFakeSpawn();
  const transport = new SubprocessStdioTransport(
    { command: "haa", args: ["rpc-stdio", "--allow-run"] },
    fake.spawnImpl,
    40,
  );

  const pTimedOut = transport.ping();
  await expect(pTimedOut).rejects.toThrow("timed out");
  transport.dispose();

  expect(resolveLiveLaunchConfig({ HAA_SHELL_MODE: "live" })?.args).toEqual([
    "rpc-stdio",
    "--allow-run",
    "--native-handlers",
    "all",
  ]);
  expect(
    resolveLiveLaunchConfig({ HAA_SHELL_MODE: "live", HAA_STANDALONE: "1" })?.args,
  ).toEqual(["rpc-stdio", "--allow-run", "--standalone", "--native-handlers", "all"]);
  expect(
    resolveLiveLaunchConfig({ HAA_SHELL_MODE: "live", HAA_BACKEND: "maa", HAA_NO_AGENT: "1" })?.args,
  ).toEqual([
    "rpc-stdio",
    "--allow-run",
    "--backend",
    "maa",
    "--no-agent",
    "--native-handlers",
    "all",
  ]);

  expect(resolveAutoLaunchConfig({})).toEqual({
    command: "haa-engine",
    args: ["rpc-stdio", "--allow-run", "--backend", "maa", "--no-agent", "--native-handlers", "all"],
  });
  expect(resolveAutoLaunchConfig({ HAA_SHELL_MODE: "demo" })).toBe(null);
  expect(resolveAutoLaunchConfig({ HAA_SHELL_MODE: "live" })).toBe(null);
  expect(resolveAutoLaunchConfig({ HAA_ENGINE_DLL: "C:/haa.dll" })).toBe(null);
  expect(
    resolveAutoLaunchConfig({ HAA_BACKEND: "dry-run", HAA_NO_AGENT: "0", HAA_STANDALONE: "1" }),
  ).toEqual({
    command: "haa-engine",
    args: [
      "rpc-stdio",
      "--allow-run",
      "--backend",
      "dry-run",
      "--standalone",
      "--native-handlers",
      "all",
    ],
  });
  expect(resolveAutoLaunchConfig({ HAA_ENGINE_BIN: "haa" })?.command).toBe("haa");
});

test("launch configs default to --native-handlers all and honor the HAA_NATIVE_HANDLERS override", () => {
  const live = resolveLiveLaunchConfig({ HAA_SHELL_MODE: "live" });
  expect(live?.args.join(" ")).toContain("--native-handlers all");
  expect(live?.args.indexOf("--native-handlers")).toBe(live!.args.indexOf("all") - 1);

  const auto = resolveAutoLaunchConfig({});
  expect(auto?.args.join(" ")).toContain("--native-handlers all");

  // An explicit override replaces the default verbatim, keeping the pair together.
  const overridden = resolveLiveLaunchConfig({
    HAA_SHELL_MODE: "live",
    HAA_NATIVE_HANDLERS: "  HaaTextOcr,Wave4TextOcrModule  ",
  });
  expect(overridden?.args).toEqual([
    "rpc-stdio",
    "--allow-run",
    "--native-handlers",
    "HaaTextOcr,Wave4TextOcrModule",
  ]);
  expect(overridden?.args.includes("all")).toBe(false);

  // Blank or whitespace-only overrides fall back to all.
  expect(
    resolveAutoLaunchConfig({ HAA_NATIVE_HANDLERS: "   " })?.args.join(" "),
  ).toContain("--native-handlers all");
});

test("connects to live HAA-engine over zero-port rpc-stdio on desktop host when HAA_SHELL_MODE=live", async () => {
  if (process.env?.HAA_SHELL_MODE !== "live") {
    return;
  }

  const app = await open("./App.tsx");
  await app.waitFor("text:Live RPC", { timeout: 15000 });
  await app.waitFor("text:Connected to HAA-engine (stdio RPC)", { timeout: 15000 });

  await app.press("id:btn-preview");
  await app.waitFor("text:Compiled Commitment", { timeout: 10000 });

  const digestText = app.texts("id:commitment-digest").join(" ");
  expect(digestText).toContain("sha256:");
  expect(digestText.includes("sha256:demo_")).toBe(false);

  await app.press("id:btn-submit");
  await app.waitFor("text:Succeeded", { timeout: 10000 });

  await app.press("text:Diagnostics");
  await app.waitFor("text:Health Checks", { timeout: 10000 });
});
