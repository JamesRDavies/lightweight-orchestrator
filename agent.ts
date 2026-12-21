import { Codex } from "@openai/codex-sdk";
import { createCodexProvider } from './providers/codex.ts'
import { createAntigravityProvider } from './providers/antigravity.ts'
import { loadConfig } from "./config.ts";
import { createRunDirectory, createRunLogger, saveAgentResult, saveRunMetaData } from "./logger.ts";
import type { AgentProvider, AgentResult, ProviderConfig } from "./types.ts";

function createProvider(providerConfig: ProviderConfig): AgentProvider {
    switch (providerConfig.adapter) {
        case "codex": {
            const codex = new Codex({
                config: { ...providerConfig.config }
            });
            return createCodexProvider(codex);
        }
        case "antigravity":
            return createAntigravityProvider(providerConfig.config);
    }
}

export async function runAgent(
    agentName: string,
    workingDirectory: string,
    prompt: string,
    timeoutMs: number = 120000,
    existingRunDirectory?: string
): Promise<AgentResult>{
    const config = loadConfig("config.json")
    const agentConfig = config.agents[agentName];

    if (!agentConfig) {
        throw new Error(`Unknown agent: ${agentName}`);
    }

    const localProviderConfig = config.providers[agentConfig.provider];

    const provider = createProvider(localProviderConfig);

    const runDirectory = existingRunDirectory ?? createRunDirectory();
    const startedAt = new Date().toISOString();
    const startDurationMs = performance.now();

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
            reasoningEffort: agentConfig.reasoningEffort,
            log,
            signal: controller.signal
        });

        if(controller.signal.aborted){
            throw new Error("Agent execution was cancelled.");
        }

        saveAgentResult(runDirectory, result);

        return result;

    } catch (error) {

        const errorMessage = error instanceof Error
            ? error.message
            : String(error);

        const timedOut = controller.signal.aborted;

        const result: AgentResult = {
            response: "",
            durationMs: performance.now() - startDurationMs,
            success: false,
            error: errorMessage,
            failureType: timedOut ? "timeout" : "execution-error"
        };

        saveAgentResult(runDirectory, result);

        if (timedOut) {
            log(`[TIMEOUT] Agent exceeded ${timeoutMs}ms.`);
            throw new Error("Agent execution timed out.", { cause: error });
        }

        log(`[ERROR] ${errorMessage}`);
        throw error;

    } finally {
        clearTimeout(timeout);
    }

}