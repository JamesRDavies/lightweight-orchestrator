import { Codex } from "@openai/codex-sdk";
import { createCodexProvider } from './providers/codex.ts'
import { loadConfig } from "./config.ts";
import { createRunDirectory, saveAgentResult } from "./logger.ts";


const config = loadConfig("config.json")

const implementerAgent = config.agents["worker-pc"];
const localProviderConfig = config.providers[implementerAgent.provider];

const localCodex = new Codex({
    config: { ...localProviderConfig.config }
});

const localProvider = createCodexProvider(localCodex);
// const cloudCodex = new Codex();

const runDirectory = createRunDirectory();

const result = await localProvider.run({
    model: implementerAgent.model,
    workingDirectory: "C:\\Github Projects\\local-agent-test",
    prompt: "Respond with hello.",
    sandboxMode: implementerAgent.sandboxMode,
});


saveAgentResult(runDirectory, result);

console.log(`Agent response: ${result.response}`);