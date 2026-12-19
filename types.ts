export interface AgentRequest{
    model: string,
    workingDirectory: string,
    prompt: string,
    sandboxMode: "read-only" | "workspace-write" | "danger-full-access",
}

export interface AgentResult{
    response: string,
    durationMs: number,
    success: boolean
}

export interface AgentProvider{
    run(request: AgentRequest): Promise<AgentResult>;
}


