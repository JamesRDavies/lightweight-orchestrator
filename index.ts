import { Codex } from "@openai/codex-sdk";

const cloudCodex = new Codex();

const localCodex = new Codex({
    config: {
        model_provider: "lmstudio",
        model_context_window: 32768,
        model_auto_compact_token_limit: 26000
    }
});


const result = await runAgent(
     localCodex,
    "qwen3.5-9b-claude-4.6-highiq-instruct-heretic-uncensored",
    "C:/Github Projects/local-agent-test",
    "Respond with Hello.",
    "read-only"
);


console.log(result);

async function runAgent(
    provider: Codex,
    model: string,
    workingDirectory: string,
    prompt: string,
    sandboxMode: "read-only" | "workspace-write" | "danger-full-access",
): Promise<{
    response: string;
    durationMs: number;
    success: boolean;
}>{

    let finalResponse = '';
    let turnCompleted = false;
    const startDurationMs = performance.now();

    const thread = provider.startThread({
        model,
        workingDirectory,
        sandboxMode,
        approvalPolicy: "never"
    });

    const { events } = await thread.runStreamed(
        prompt
    )

    for await (const event of events) {
        switch(event.type){
            case "thread.started":
                console.log("Thread started...")
                break;

            case "turn.started":
                console.log("Turn started...")
                break;

            case "item.completed":
                if(event.item.type === "agent_message"){
                    finalResponse = event.item.text;
                }
                break;

            case "turn.completed":
                turnCompleted = true;
                break;

            case "error":
                throw new Error(`Codex stream error: ${event.message}`);

            case "turn.failed":
                throw new Error(`Codex turn failed: ${event.error.message}`)
        }

    }

    if (!turnCompleted || !finalResponse.trim()){
        throw new Error("Agent failed to complete successfully.");
    }


    return{
        response: finalResponse,
        durationMs: performance.now() - startDurationMs,
        success: turnCompleted
    }
}