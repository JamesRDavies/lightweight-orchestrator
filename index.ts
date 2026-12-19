import { Codex } from "@openai/codex-sdk";
import { createCodexProvider } from './providers/codex.ts'
import { loadConfig } from "./config.ts";
import { createRunDirectory, saveAgentResult, saveRunMetaData } from "./logger.ts";


const config = loadConfig("config.json")

const workingDirectory = "C:\\Github Projects\\local-agent-test";
const prompt = "Respond with hello.";

const agentName = "worker-pc";
const implementerAgent = config.agents[agentName];

const localProviderConfig = config.providers[implementerAgent.provider];

const localCodex = new Codex({
    config: { ...localProviderConfig.config }
});

const localProvider = createCodexProvider(localCodex);
const cloudCodex = new Codex();

const runDirectory = createRunDirectory();
const startedAt = new Date().toISOString();

const metadata = {
    agent: agentName,
    provider: implementerAgent.provider,
    model: implementerAgent.model,
    prompt,
    workingDirectory,
    startedAt
};

saveRunMetaData(runDirectory, metadata);

const result = await localProvider.run({
    model: implementerAgent.model,
    workingDirectory: workingDirectory,
    prompt: prompt,
    sandboxMode: implementerAgent.sandboxMode,
});


saveAgentResult(runDirectory, result);


console.log(`Agent response: ${result.response}`);