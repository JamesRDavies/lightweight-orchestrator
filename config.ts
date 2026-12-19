import { readFileSync } from "node:fs";
import type { OrchestratorConfig } from "./types.ts";

const validSandboxModes = [
    "read-only",
    "workspace-write",
    "danger-full-access"
];

const validReasoningEfforts = [
    "minimal",
    "low",
    "medium",
    "high",
    "xhigh"
];

function isRecord(value: unknown): value is Record<string, unknown> {
    return (
        value !== null &&
        typeof value === "object" &&
        !Array.isArray(value)
    );
}

function isPositiveInteger(value: unknown): value is number {
    return (
        typeof value === "number" &&
        Number.isInteger(value) &&
        value > 0
    );
}

export function loadConfig(file: string): OrchestratorConfig {
    const content = readFileSync(file, "utf-8");
    const parsedConfig: unknown = JSON.parse(content);

    if (!isRecord(parsedConfig)) {
        throw new Error("Invalid config file: not an object.");
    }

    const { providers, agents } = parsedConfig;

    if (!isRecord(providers) || !isRecord(agents)) {
        throw new Error(
            "Invalid config file: agents and providers must be objects."
        );
    }

    // Validate providers
    for (const [providerName, provider] of Object.entries(providers)) {
        if (!isRecord(provider)) {
            throw new Error(`Invalid provider: ${providerName}.`);
        }

        if (provider.adapter !== "codex") {
            throw new Error(`Invalid adapter for provider ${providerName}.`);
        }

        if (provider.config !== undefined) {
            if (!isRecord(provider.config)) {
                throw new Error(`Invalid config for provider ${providerName}.`);
            }

            const settings = provider.config;

            if (
                typeof settings.model_provider !== "string" ||
                !settings.model_provider.trim()
            ) {
                throw new Error(`Invalid model_provider for ${providerName}.`);
            }

            if (!isPositiveInteger(settings.model_context_window)) {
                throw new Error(`Invalid model_context_window for ${providerName}.`);
            }

            if (!isPositiveInteger(settings.model_auto_compact_token_limit)) {
                throw new Error(`Invalid model_auto_compact_token_limit for ${providerName}.`);
            }
        }
    }

    // Validate agents
    for (const [agentName, agent] of Object.entries(agents)) {
        if (!isRecord(agent)) {
            throw new Error(`Invalid agent: ${agentName}.`);
        }

        if (typeof agent.model !== "string" || !agent.model.trim()) {
            throw new Error(`Invalid model for agent ${agentName}.`);
        }

        if (typeof agent.provider !== "string" || !agent.provider.trim()) {
            throw new Error(`Invalid provider for agent ${agentName}.`);
        }

        if (!Object.hasOwn(providers, agent.provider)) {
            throw new Error(
                `Agent ${agentName} references unknown provider ${agent.provider}.`
            );
        }

        if (
            typeof agent.sandboxMode !== "string" ||
            !validSandboxModes.includes(agent.sandboxMode)
        ) {
            throw new Error(`Invalid sandboxMode for agent ${agentName}.`);
        }

        if (
            agent.reasoningEffort !== undefined &&
            (
                typeof agent.reasoningEffort !== "string" ||
                !validReasoningEfforts.includes(agent.reasoningEffort)
            )
        ) {
            throw new Error(`Invalid reasoningEffort for agent ${agentName}.`);
        }
    }

    return { providers, agents } as OrchestratorConfig;
}