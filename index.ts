import { Codex } from "@openai/codex-sdk";
import { createCodexProvider } from './providers/codex.ts'

const cloudCodex = new Codex();

const localCodex = new Codex({
    config: {
        model_provider: "lmstudio",
        model_context_window: 32768,
        model_auto_compact_token_limit: 26000
    }
});

const localProvider = createCodexProvider(localCodex);

const result = await localProvider.run({
    model: "qwen3.5-9b-claude-4.6-highiq-instruct-heretic-uncensored",
    workingDirectory: "C:\\Github Projects\\local-agent-test",
    prompt: "Respond with hello.",
    sandboxMode: "read-only",
});

console.log(result);