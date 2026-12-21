export interface AgentRequest{
    model: string,
    workingDirectory: string,
    prompt: string,
    sandboxMode: SandboxMode,
    reasoningEffort?: "minimal" | "low" | "medium" | "high" | "xhigh",
    log?: (message: string) => void,
    signal?: AbortSignal
}

export interface AgentResult{
    response: string,
    durationMs: number,
    success: boolean,
    error?: string,
    failureType?: "timeout" | "execution-error";
}

export interface AgentProvider{
    run(request: AgentRequest): Promise<AgentResult>;
}

export interface CodexProviderConfig{
    adapter: "codex";
    config?: CodexConfig;
}

export interface AntigravityConfig{
    binaryPath?: string;
}

export interface AntigravityProviderConfig{
    adapter: "antigravity";
    config?: AntigravityConfig;
}

export type ProviderConfig = CodexProviderConfig | AntigravityProviderConfig;

export interface CodexConfig{
    model_provider: string;
    model_context_window: number;
    model_auto_compact_token_limit: number;
}

export interface AgentConfig{
    provider: string,
    model: string,
    sandboxMode: SandboxMode,
    reasoningEffort?: "minimal" | "low" | "medium" | "high" | "xhigh"
}

export interface OrchestratorConfig {
    providers: Record<string, ProviderConfig>;
    agents: Record<string, AgentConfig>;
}

export type SandboxMode =
    | "read-only"
    | "workspace-write"
    | "danger-full-access";


export interface RunMetaData{
    agent: string;
    provider: string;
    model: string;
    prompt: string;
    workingDirectory: string;
    startedAt: string;
}


export interface ReviewOutcome{
    verdict: "pass" | "fail";
    findings: string[];
    suggestions: string[];
}

export interface CommandResult {
    exitCode: number | null;
    stdout: string;
    stderr: string;
    durationMs: number;
    success: boolean;
    error?: string;
}

export interface DevelopmentWorkflowRequest {
    workingDirectory: string;
    requirement: string;
    validationCommand: {
        command: string;
        args: string[];
    };
    agents: {
        planner: string;
        implementer: string;
        reviewer: string;
    };
    limits: WorkflowLimits;
}

export interface WorkflowResult {
    success: boolean;
    durationMs: number;
    reviewAttempts: number;
    repairAttempts: number;
    error?: string;
}

export interface WorkflowLimits {
    agentTimeoutMs: number;
    validationTimeoutMs: number;
    maxRepairAttempts: number;
}