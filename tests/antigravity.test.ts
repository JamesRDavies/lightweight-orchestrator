import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadConfig } from "../config.ts";
import {
    buildAntigravityArgs,
    buildAntigravityPrompt,
    createAntigravityProvider,
    createStreamLineBuffer,
    extractAntigravityResponse,
    mapReasoningEffortToArgs,
    mapSandboxModeToArgs,
    processAntigravityStreamLine
} from "../providers/antigravity.ts";

describe("provider configuration validation", () => {
    it("accepts valid codex and antigravity provider configs", () => {
        const tempDir = mkdtempSync(join(tmpdir(), "orch-cfg-"));
        const configPath = join(tempDir, "config.json");
        try {
            writeFileSync(
                configPath,
                JSON.stringify({
                    providers: {
                        codexCloud: { adapter: "codex" },
                        agy: {
                            adapter: "antigravity",
                            config: { binaryPath: "C:\\path\\to\\agy.exe" }
                        }
                    },
                    agents: {
                        planner: {
                            provider: "agy",
                            model: "gemini-4-hydrogen-medium",
                            sandboxMode: "read-only"
                        }
                    }
                }),
                "utf-8"
            );

            const loaded = loadConfig(configPath);
            assert.equal(loaded.providers.codexCloud.adapter, "codex");
            assert.equal(loaded.providers.agy.adapter, "antigravity");
        } finally {
            rmSync(tempDir, { recursive: true, force: true });
        }
    });

    it("rejects unknown adapter and invalid antigravity binaryPath", () => {
        const tempDir = mkdtempSync(join(tmpdir(), "orch-cfg-bad-"));
        const badAdapterPath = join(tempDir, "bad-adapter.json");
        const badBinaryPath = join(tempDir, "bad-binary.json");
        try {
            writeFileSync(
                badAdapterPath,
                JSON.stringify({
                    providers: { unknown: { adapter: "other" } },
                    agents: {}
                }),
                "utf-8"
            );
            assert.throws(() => loadConfig(badAdapterPath), /Invalid adapter/);

            writeFileSync(
                badBinaryPath,
                JSON.stringify({
                    providers: {
                        agy: {
                            adapter: "antigravity",
                            config: { binaryPath: "   " }
                        }
                    },
                    agents: {}
                }),
                "utf-8"
            );
            assert.throws(() => loadConfig(badBinaryPath), /Invalid binaryPath/);
        } finally {
            rmSync(tempDir, { recursive: true, force: true });
        }
    });
});

describe("antigravity args and prompt mapping", () => {
    it("maps read-only and workspace-write sandbox modes and rejects danger-full-access", () => {
        assert.deepEqual(mapSandboxModeToArgs("read-only"), ["--mode", "plan", "--sandbox"]);
        assert.deepEqual(mapSandboxModeToArgs("workspace-write"), ["--mode", "auto", "--sandbox"]);
        assert.throws(
            () => mapSandboxModeToArgs("danger-full-access"),
            /Unsupported sandboxMode "danger-full-access"/
        );
    });

    it("maps reasoningEffort values", () => {
        assert.deepEqual(mapReasoningEffortToArgs(undefined), []);
        assert.deepEqual(mapReasoningEffortToArgs("minimal"), ["--effort", "none"]);
        assert.deepEqual(mapReasoningEffortToArgs("medium"), ["--effort", "medium"]);
    });

    it("adds generic read-only guidance only in read-only mode", () => {
        const roPrompt = buildAntigravityPrompt("Review this code", "read-only");
        assert.match(roPrompt, /read-only mode/i);
        assert.match(roPrompt, /available built-in read-only inspection tools/i);
        assert.doesNotMatch(roPrompt, /\b(list_dir|find_by_name|grep_search|view_file|run_command)\b/);
        assert.match(roPrompt, /Review this code$/);

        const rwPrompt = buildAntigravityPrompt("Write tests", "workspace-write");
        assert.equal(rwPrompt, "Write tests");
    });

    it("builds CLI arguments with stream-json output format", () => {
        const args = buildAntigravityArgs({
            model: "gemini-4-hydrogen-medium",
            workingDirectory: ".",
            prompt: "Hello",
            sandboxMode: "workspace-write",
            reasoningEffort: "medium"
        });
        assert.deepEqual(args, [
            "-p",
            "Hello",
            "--output-format",
            "stream-json",
            "--model",
            "gemini-4-hydrogen-medium",
            "--mode",
            "auto",
            "--sandbox",
            "--effort",
            "medium"
        ]);
    });
});

describe("antigravity stream parsing and response extraction", () => {
    it("logs init, tool events, usage, and message from stream-json lines", () => {
        const logs: string[] = [];
        const log = (msg: string) => logs.push(msg);

        assert.equal(
            processAntigravityStreamLine(
                JSON.stringify({ event: "init", conversation_id: "conv-1" }),
                log
            ),
            undefined
        );
        assert.equal(
            processAntigravityStreamLine(
                JSON.stringify({
                    event: "step_update",
                    step_update: {
                        step_type: "tool",
                        state: "ACTIVE",
                        tool_name: "write_file",
                        tool_info: { parameters: { Path: "math.js" } }
                    }
                }),
                log
            ),
            undefined
        );
        assert.equal(
            processAntigravityStreamLine(
                JSON.stringify({
                    event: "step_update",
                    step_update: {
                        step_type: "tool",
                        state: "ERROR",
                        tool_name: "run_command",
                        tool_info: { error: { message: "permission denied" } }
                    }
                }),
                log
            ),
            undefined
        );

        const result = processAntigravityStreamLine(
            JSON.stringify({
                event: "result",
                result: {
                    status: "SUCCESS",
                    response: "All done.",
                    usage: { input_tokens: 10, output_tokens: 5, cache_read_tokens: 2 }
                }
            }),
            log
        );

        assert.equal(extractAntigravityResponse(result), "All done.");
        assert.ok(logs.includes("Conversation started (conv-1)..."));
        assert.ok(logs.includes("[TOOL] write_file (math.js)"));
        assert.ok(logs.includes("[TOOL ERROR] run_command: permission denied"));
        assert.ok(logs.includes("[USAGE] Input: 10 | Output: 5 | Cached: 2"));
        assert.ok(logs.includes("[MESSAGE] All done."));
    });

    it("logs non-JSON lines as raw output", () => {
        const logs: string[] = [];
        processAntigravityStreamLine("not-json", (msg) => logs.push(msg));
        assert.deepEqual(logs, ["[RAW] not-json"]);
    });

    it("handles unexpected JSON event structures without throwing", () => {
        const logs: string[] = [];
        const log = (msg: string) => logs.push(msg);

        for (const payload of [
            "null",
            "123",
            "[]",
            JSON.stringify({ event: "init", conversation_id: 42 }),
            JSON.stringify({ event: "step_update", step_update: null }),
            JSON.stringify({
                event: "step_update",
                step_update: { step_type: "tool", state: "ACTIVE", tool_info: "bad" }
            }),
            JSON.stringify({
                event: "step_update",
                step_update: { step_type: "tool", state: "ERROR", tool_info: { error: "bad" } }
            }),
            JSON.stringify({ event: "result", result: null })
        ]) {
            assert.equal(processAntigravityStreamLine(payload, log), undefined);
        }

        const resultWithBadUsage = processAntigravityStreamLine(
            JSON.stringify({
                event: "result",
                result: { status: "SUCCESS", response: "ok", usage: "bad" }
            }),
            log
        );
        assert.equal(extractAntigravityResponse(resultWithBadUsage), "ok");
        assert.ok(logs.includes("Conversation started (unknown)..."));
    });

    it("decodes multibyte UTF-8 characters split across chunks", () => {
        const lines: string[] = [];
        const buffer = createStreamLineBuffer((line) => lines.push(line));
        const fullBytes = Buffer.from('{"event":"result","result":{"status":"SUCCESS","response":"🚀 café"}}\n', "utf-8");
        const rocketIndex = fullBytes.indexOf(Buffer.from("🚀", "utf-8"));

        buffer.push(fullBytes.subarray(0, rocketIndex + 2));
        buffer.push(fullBytes.subarray(rocketIndex + 2));
        buffer.flush();

        assert.equal(lines.length, 1);
        const parsed = processAntigravityStreamLine(lines[0], () => {});
        assert.equal(extractAntigravityResponse(parsed), "🚀 café");
    });

    it("throws clear errors for missing, failed, or denied-action results", () => {
        assert.throws(() => extractAntigravityResponse(undefined), /without a result event/);
        assert.throws(
            () => extractAntigravityResponse({ status: "ERROR", error: "boom" }),
            /Antigravity turn failed \(ERROR\): boom/
        );
        assert.throws(
            () =>
                extractAntigravityResponse({
                    status: "SUCCESS",
                    response: "",
                    denied_actions: [{ display_name: "Bash" }]
                }),
            /denied actions: Bash/
        );
    });
});

describe("antigravity execution failure handling", () => {
    it("fails when binary cannot be spawned", async () => {
        const provider = createAntigravityProvider({
            binaryPath: "nonexistent-agy-binary-xyz"
        });
        await assert.rejects(
            () =>
                provider.run({
                    model: "gemini-4-hydrogen-medium",
                    workingDirectory: process.cwd(),
                    prompt: "Hi",
                    sandboxMode: "read-only"
                }),
            /Failed to launch Antigravity CLI/
        );
    });

    it("fails immediately when AbortSignal is already aborted", async () => {
        const controller = new AbortController();
        controller.abort();
        const provider = createAntigravityProvider();
        await assert.rejects(
            () =>
                provider.run({
                    model: "gemini-4-hydrogen-medium",
                    workingDirectory: process.cwd(),
                    prompt: "Hi",
                    sandboxMode: "read-only",
                    signal: controller.signal
                }),
            /cancelled/i
        );
    });

    it("captures non-zero exit code and stderr from child process", async () => {
        const provider = createAntigravityProvider({ binaryPath: process.execPath });
        await assert.rejects(
            () =>
                provider.run({
                    model: "gemini-4-hydrogen-medium",
                    workingDirectory: process.cwd(),
                    prompt: "Hi",
                    sandboxMode: "read-only"
                }),
            /exited with code/
        );
    });
});
