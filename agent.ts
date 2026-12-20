import { Codex } from "@openai/codex-sdk";
import { createCodexProvider } from './providers/codex.ts'
import { loadConfig } from "./config.ts";
import { createRunDirectory, createRunLogger, saveAgentResult, saveRunMetaData } from "./logger.ts";
import type { AgentResult } from "./types.ts";

export async function runAgent(
    agentName: string,
    workingDirectory: string,
    prompt: string,
): Promise<AgentResult>{
    const config = loadConfig("config.json")
    const agentConfig = config.agents[agentName];

    const localProviderConfig = config.providers[agentConfig.provider];

    const codex = new Codex({
        config: { ...localProviderConfig.config }
    });

    
    const provider = createCodexProvider(codex);

    const runDirectory = createRunDirectory();
    const startedAt = new Date().toISOString();
    const log = createRunLogger(runDirectory);

    const metadata = {
        agent: agentName,
        provider: agentConfig.provider,
        model: agentConfig.model,
        prompt,
        workingDirectory,
        startedAt
    };

    saveRunMetaData(runDirectory, metadata);

    
    const result = await provider.run({
        model: agentConfig.model,
        workingDirectory: workingDirectory,
        prompt: prompt,
        sandboxMode: agentConfig.sandboxMode,
        log,
    });


    saveAgentResult(runDirectory, result);

    return result;
}