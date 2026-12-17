import { Codex } from "@openai/codex-sdk";

const cloudCodex = new Codex();

const localCodex = new Codex({
    config: {
        model_provider: "lmstudio",
        model_context_window: 32768,
        model_auto_compact_token_limit: 26000
    }
});

const thread = localCodex.startThread({
    model: "qwen3.5-9b-claude-4.6-highiq-instruct-heretic-uncensored",
    workingDirectory: "C:/Github Projects/local-agent-test",
    sandboxMode: "workspace-write",
    approvalPolicy: "never"
});

const { events } = await thread.runStreamed(`
Create a small Python calculator project using only the Python standard library.

Requirements:
- Create calculator.py with add, subtract, multiply and divide functions.
- Raise ValueError when attempting to divide by zero.
- Create test_calculator.py using unittest.
- Include at least eight meaningful tests covering normal operations and edge cases.
- Execute the tests using python -m unittest -v.
- Resolve any test failures before completing the task.

Constraints:
- Do not install dependencies.
- Do not modify files outside the current working directory.
`);

for await (const event of events) {
    console.log(JSON.stringify(event, null, 2));
}
