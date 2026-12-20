import { Codex } from "@openai/codex-sdk";
import { createCodexProvider } from './providers/codex.ts'
import { loadConfig } from "./config.ts";
import { createRunDirectory, createRunLogger, saveAgentResult, saveRunMetaData } from "./logger.ts";
import type { AgentResult } from "./types.ts";

export async function runAgent(
    agentName: string,
    workingDirectory: string,
    prompt: string,
    timeoutMs: number = 120000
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

    const controller = new AbortController();
    const timeout = setTimeout(() => {
        controller.abort();
    }, timeoutMs);

    try{
        const result = await provider.run({
            model: agentConfig.model,
            workingDirectory: workingDirectory,
            prompt: prompt,
            sandboxMode: agentConfig.sandboxMode,
            log,
            signal: controller.signal
        });

        if(controller.signal.aborted){
            throw new Error("Agent execution was cancelled.");
        }

        saveAgentResult(runDirectory, result);

        return result;

    } catch (error) {

        if (controller.signal.aborted){
            log(`[TIMEOUT] Agent exceeded ${timeoutMs}ms.`);
            throw new Error("Agent execution timed out.", { cause:error });
        }

        throw error;

    } finally {

        clearTimeout(timeout);

    }

}