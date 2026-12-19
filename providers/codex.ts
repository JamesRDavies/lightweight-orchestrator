import { Codex } from "@openai/codex-sdk";
import { type AgentProvider, type AgentRequest, type AgentResult } from '../types.ts'


export function createCodexProvider(codex: Codex): AgentProvider{
    return {
        async run(request: AgentRequest): Promise<AgentResult>{
            const { model, workingDirectory, prompt, sandboxMode } = request;

            let finalResponse = '';
            let turnCompleted = false;
            const startDurationMs = performance.now();

            const thread = codex.startThread({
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
    };
}