import { spawn } from "node:child_process";
import { StringDecoder } from "node:string_decoder";
import type {
    AgentProvider,
    AgentRequest,
    AgentResult,
    AntigravityConfig,
    SandboxMode
} from "../types.ts";

function isRecord(value: unknown): value is Record<string, unknown> {
    return value !== null && typeof value === "object" && !Array.isArray(value);
}

export interface AntigravityUsage {
    input_tokens?: number;
    output_tokens?: number;
    thinking_tokens?: number;
    cache_read_tokens?: number;
    total_tokens?: number;
}

export interface AntigravityResultPayload {
    status?: string;
    response?: string;
    error?: string;
    usage?: AntigravityUsage;
    denied_actions?: Array<{
        action?: string;
        display_name?: string;
    }>;
}

export interface AntigravityStreamEvent {
    event?: string;
    conversation_id?: string;
    step_update?: {
        step_index?: number;
        state?: string;
        step_type?: string;
        tool_name?: string;
        tool_info?: {
            name?: string;
            parameters?: Record<string, unknown>;
            error?: {
                type?: string;
                message?: string;
            };
        };
    };
    result?: AntigravityResultPayload;
}

export function mapSandboxModeToArgs(sandboxMode: SandboxMode): string[] {
    switch (sandboxMode) {
        case "read-only":
            return ["--mode", "plan", "--sandbox"];
        case "workspace-write":
            return ["--mode", "auto", "--sandbox"];
        case "danger-full-access":
            throw new Error(
                'Unsupported sandboxMode "danger-full-access" for Antigravity provider: Antigravity CLI requires bypassing permission controls for unsandboxed full access.'
            );
        default: {
            const exhaustiveCheck: never = sandboxMode;
            throw new Error(`Unsupported sandboxMode: ${String(exhaustiveCheck)}`);
        }
    }
}

export function mapReasoningEffortToArgs(
    reasoningEffort?: AgentRequest["reasoningEffort"]
): string[] {
    if (!reasoningEffort) {
        return [];
    }

    if (reasoningEffort === "minimal") {
        return ["--effort", "none"];
    }

    return ["--effort", reasoningEffort];
}

export function buildAntigravityPrompt(
    prompt: string,
    sandboxMode: SandboxMode
): string {
    if (sandboxMode !== "read-only") {
        return prompt;
    }

    return [
        "Provider execution constraint (read-only mode):",
        "- Shell/command execution is disabled in this mode and will be denied.",
        "- Do NOT execute shell commands or attempt to create or modify files.",
        "- Use available built-in read-only inspection tools instead.",
        "",
        prompt
    ].join("\n");
}

export function buildAntigravityArgs(request: AgentRequest): string[] {
    const modeArgs = mapSandboxModeToArgs(request.sandboxMode);
    const effortArgs = mapReasoningEffortToArgs(request.reasoningEffort);
    const effectivePrompt = buildAntigravityPrompt(request.prompt, request.sandboxMode);

    return [
        "-p",
        effectivePrompt,
        "--output-format",
        "stream-json",
        "--model",
        request.model,
        ...modeArgs,
        ...effortArgs
    ];
}

function formatToolDetails(parameters: unknown): string {
    if (!isRecord(parameters)) {
        return "";
    }

    if (typeof parameters.CommandLine === "string") {
        return ` (${parameters.CommandLine})`;
    }

    if (typeof parameters.Path === "string") {
        return ` (${parameters.Path})`;
    }

    return "";
}

export function createStreamLineBuffer(onLine: (line: string) => void): {
    push: (chunk: Buffer) => void;
    flush: () => void;
} {
    const decoder = new StringDecoder("utf-8");
    let buffer = "";

    return {
        push(chunk: Buffer) {
            buffer += decoder.write(chunk);
            const lines = buffer.split(/\r?\n/);
            buffer = lines.pop() ?? "";
            for (const line of lines) {
                onLine(line);
            }
        },
        flush() {
            buffer += decoder.end();
            if (buffer.trim()) {
                onLine(buffer);
            }
            buffer = "";
        }
    };
}

export function processAntigravityStreamLine(
    line: string,
    log: (message: string) => void
): AntigravityResultPayload | undefined {
    const trimmed = line.trim();
    if (!trimmed) {
        return undefined;
    }

    let parsed: unknown;
    try {
        parsed = JSON.parse(trimmed);
    } catch {
        log(`[RAW] ${trimmed}`);
        return undefined;
    }

    if (!isRecord(parsed)) {
        return undefined;
    }

    if (parsed.event === "init") {
        const conversationId =
            typeof parsed.conversation_id === "string" ? parsed.conversation_id : "unknown";
        log(`Conversation started (${conversationId})...`);
        return undefined;
    }

    if (parsed.event === "step_update" && isRecord(parsed.step_update)) {
        const step = parsed.step_update;
        if (step.step_type === "tool") {
            const toolInfo = isRecord(step.tool_info) ? step.tool_info : undefined;
            const toolName =
                typeof step.tool_name === "string"
                    ? step.tool_name
                    : toolInfo && typeof toolInfo.name === "string"
                        ? toolInfo.name
                        : "unknown";
            if (step.state === "ACTIVE") {
                log(`[TOOL] ${toolName}${formatToolDetails(toolInfo?.parameters)}`);
            } else if (step.state === "DONE") {
                log(`[TOOL DONE] ${toolName}`);
            } else if (step.state === "ERROR") {
                const toolError = toolInfo && isRecord(toolInfo.error) ? toolInfo.error : undefined;
                const errMsg =
                    toolError && typeof toolError.message === "string"
                        ? toolError.message
                        : "Tool execution error";
                log(`[TOOL ERROR] ${toolName}: ${errMsg}`);
            }
        }
        return undefined;
    }

    if (parsed.event === "result" && isRecord(parsed.result)) {
        const result = parsed.result as AntigravityResultPayload;

        if (isRecord(result.usage)) {
            const usage = result.usage;
            const inputTokens = typeof usage.input_tokens === "number" ? usage.input_tokens : 0;
            const outputTokens = typeof usage.output_tokens === "number" ? usage.output_tokens : 0;
            const cachedTokens =
                typeof usage.cache_read_tokens === "number" ? usage.cache_read_tokens : 0;
            log(
                `[USAGE] Input: ${inputTokens} | ` +
                `Output: ${outputTokens} | ` +
                `Cached: ${cachedTokens}`
            );
        }

        if (typeof result.response === "string" && result.response) {
            log(`[MESSAGE] ${result.response}`);
        }

        return result;
    }

    return undefined;
}

export function extractAntigravityResponse(
    finalResult: AntigravityResultPayload | undefined
): string {
    if (!finalResult) {
        throw new Error("Antigravity CLI completed without a result event.");
    }

    if (finalResult.status !== "SUCCESS") {
        const statusText = typeof finalResult.status === "string" ? finalResult.status : "unknown";
        const errorText = typeof finalResult.error === "string" ? finalResult.error : "no error details";
        throw new Error(`Antigravity turn failed (${statusText}): ${errorText}`);
    }

    const responseText = typeof finalResult.response === "string" ? finalResult.response : "";
    if (!responseText.trim()) {
        const denied = Array.isArray(finalResult.denied_actions)
            ? finalResult.denied_actions
                .map((item) => {
                    if (!isRecord(item)) {
                        return "unknown";
                    }
                    if (typeof item.display_name === "string") {
                        return item.display_name;
                    }
                    if (typeof item.action === "string") {
                        return item.action;
                    }
                    return "unknown";
                })
                .join(", ")
            : "";
        if (denied) {
            throw new Error(`Antigravity turn produced no response; denied actions: ${denied}.`);
        }
        throw new Error("Agent failed to complete successfully.");
    }

    return responseText;
}

/**
 * Creates an AgentProvider backed by the local Antigravity CLI (`agy`).
 */
export function createAntigravityProvider(
    config: AntigravityConfig = {}
): AgentProvider {
    const binaryPath = config.binaryPath?.trim() || "agy";

    return {
        async run(request: AgentRequest): Promise<AgentResult> {
            const log = request.log ?? console.log;
            const startDurationMs = performance.now();

            if (request.signal?.aborted) {
                throw new Error("Agent execution was cancelled.");
            }

            const args = buildAntigravityArgs(request);

            return new Promise<AgentResult>((resolve, reject) => {
                const child = spawn(binaryPath, args, {
                    cwd: request.workingDirectory,
                    stdio: ["ignore", "pipe", "pipe"]
                });

                let settled = false;
                let stderrOutput = "";
                const stderrDecoder = new StringDecoder("utf-8");
                let finalResult: AntigravityResultPayload | undefined;

                const lineBuffer = createStreamLineBuffer((line) => {
                    const resultPayload = processAntigravityStreamLine(line, log);
                    if (resultPayload) {
                        finalResult = resultPayload;
                    }
                });

                const cleanup = () => {
                    request.signal?.removeEventListener("abort", onAbort);
                };

                const fail = (error: Error) => {
                    if (settled) {
                        return;
                    }
                    settled = true;
                    cleanup();
                    reject(error);
                };

                const onAbort = () => {
                    child.kill();
                    fail(new Error("Agent execution was cancelled."));
                };

                request.signal?.addEventListener("abort", onAbort, { once: true });

                child.stdout.on("data", (chunk: Buffer) => {
                    lineBuffer.push(chunk);
                });

                child.stderr.on("data", (chunk: Buffer) => {
                    stderrOutput += stderrDecoder.write(chunk);
                });

                child.on("error", (error) => {
                    fail(new Error(`Failed to launch Antigravity CLI (${binaryPath}): ${error.message}`));
                });

                child.on("close", (code) => {
                    lineBuffer.flush();
                    stderrOutput += stderrDecoder.end();

                    if (settled) {
                        return;
                    }

                    if (request.signal?.aborted) {
                        fail(new Error("Agent execution was cancelled."));
                        return;
                    }

                    if (code !== 0) {
                        const details = stderrOutput.trim();
                        fail(new Error(`Antigravity CLI exited with code ${code}${details ? `: ${details}` : ""}`));
                        return;
                    }

                    try {
                        const responseText = extractAntigravityResponse(finalResult);
                        settled = true;
                        cleanup();
                        resolve({
                            response: responseText,
                            durationMs: performance.now() - startDurationMs,
                            success: true
                        });
                    } catch (error) {
                        fail(error instanceof Error ? error : new Error(String(error)));
                    }
                });
            });
        }
    };
}
