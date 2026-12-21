import { readFileSync } from "node:fs";
import type { OrchestratorConfig, DevelopmentWorkflowRequest } from "./types.ts";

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

        if (provider.adapter !== "codex" && provider.adapter !== "antigravity") {
            throw new Error(`Invalid adapter for provider ${providerName}.`);
        }

        if (provider.adapter === "codex" && provider.config !== undefined) {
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

        if (provider.adapter === "antigravity" && provider.config !== undefined) {
            if (!isRecord(provider.config)) {
                throw new Error(`Invalid config for provider ${providerName}.`);
            }

            const settings = provider.config;

            if (
                settings.binaryPath !== undefined &&
                (typeof settings.binaryPath !== "string" || !settings.binaryPath.trim())
            ) {
                throw new Error(`Invalid binaryPath for ${providerName}.`);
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


export function loadWorkflowRequest(
    filePath: string
): DevelopmentWorkflowRequest {
    const content = readFileSync(filePath, "utf-8");

    const parsed: unknown = JSON.parse(content);

    if (!isRecord(parsed)) {
        throw new Error("Invalid workflow request: not an object.");
    }

    if (
        typeof parsed.workingDirectory !== "string" ||
        !parsed.workingDirectory.trim()
    ) {
        throw new Error("Invalid workingDirectory for workflow request.");
    }

    if (
        typeof parsed.requirement !== "string" ||
        !parsed.requirement.trim()
    ) {
        throw new Error("Invalid or missing requirement.");
    }

    if (!isRecord(parsed.validationCommand)) {
        throw new Error("Invalid validationCommand for workflow request.");
    }

    if (
        typeof parsed.validationCommand.command !== "string" ||
        !parsed.validationCommand.command.trim()
    ) {
        throw new Error("Invalid validationCommand.command for workflow request.");
    }

    if (
        !Array.isArray(parsed.validationCommand.args) ||
        !parsed.validationCommand.args.every((item) => typeof item === "string")
    ) {
        throw new Error("Invalid validationCommand.args for workflow request: must be an array of strings.");
    }

    if (!isRecord(parsed.agents)) {
        throw new Error("Invalid agents for workflow request.");
    }

    const { planner, implementer, reviewer } = parsed.agents;

    if (
        typeof planner !== "string" || !planner.trim() ||
        typeof implementer !== "string" || !implementer.trim() ||
        typeof reviewer !== "string" || !reviewer.trim()
    ) {
        throw new Error("Invalid workflow agent selection.");
    }

    if (parsed.limits !== undefined && !isRecord(parsed.limits)) {
        throw new Error("Invalid limits for workflow request.");
    }

    const rawLimits = parsed.limits ?? {};
    const limits = {
        agentTimeoutMs: readIntegerOption(
            rawLimits.agentTimeoutMs,
            "limits.agentTimeoutMs",
            300000,
            1,
            3600000
        ),
        validationTimeoutMs: readIntegerOption(
            rawLimits.validationTimeoutMs,
            "limits.validationTimeoutMs",
            120000,
            1,
            3600000
        ),
        maxRepairAttempts: readIntegerOption(
            rawLimits.maxRepairAttempts,
            "limits.maxRepairAttempts",
            3,
            0,
            10
        )
    };

    return {
        workingDirectory: parsed.workingDirectory,
        requirement: parsed.requirement,
        validationCommand: {
            command: parsed.validationCommand.command,
            args: parsed.validationCommand.args
        },
        agents: {
            planner,
            implementer,
            reviewer
        },
        limits
    };
}

function readIntegerOption(
    value: unknown,
    name: string,
    defaultValue: number,
    min: number,
    max: number
): number {
    if (value === undefined) {
        return defaultValue;
    }

    if (
        typeof value !== "number" ||
        !Number.isInteger(value) ||
        value < min ||
        value > max
    ) {
        throw new Error(
            `Invalid ${name}: expected an integer between ${min} and ${max}.`
        );
    }

    return value;
}

export function validateWorkflowAgents(
    request: DevelopmentWorkflowRequest,
    config: OrchestratorConfig
): void {

    const requiredPermissions = {
        planner: "read-only",
        implementer: "workspace-write",
        reviewer: "read-only"
    } as const;

    for (const role of [
        "planner",
        "implementer",
        "reviewer"
    ] as const) {

        const agentName = request.agents[role];

        if (!Object.hasOwn(config.agents, agentName)) {
            throw new Error(
                `Unknown ${role} agent: ${agentName}`
            );
        }

        const agentConfig = config.agents[agentName];

        if (agentConfig.sandboxMode !== requiredPermissions[role]) {
            throw new Error(
                `Agent ${agentName} must use ${requiredPermissions[role]} for the ${role} role.`
            );
        }
    }
}