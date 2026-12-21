import { Codex } from "@openai/codex-sdk";
import { type AgentProvider, type AgentRequest, type AgentResult } from '../types.ts'


export function createCodexProvider(codex: Codex): AgentProvider{
    return {
        async run(request: AgentRequest): Promise<AgentResult>{
            const { model, workingDirectory, prompt, sandboxMode } = request;

            let finalResponse = '';
            let turnCompleted = false;
            const startDurationMs = performance.now();

            const log = request.log ?? console.log;

            const thread = codex.startThread({
                model,
                workingDirectory,
                sandboxMode,
                approvalPolicy: "never",
                modelReasoningEffort: request.reasoningEffort
            });

            const { events } = await thread.runStreamed(
                prompt,
                {
                    signal: request.signal
                }
            )

            for await (const event of events) {

                switch(event.type){
                    case "thread.started":
                        log("Thread started...")
                        break;

                    case "turn.started":
                        log("Turn started...")
                        break;

                    case "item.completed":
                        if (event.item.type === "agent_message") {
                            finalResponse = event.item.text;
                            log(`[MESSAGE] ${event.item.text}`);
                        }

                        if (event.item.type === "command_execution") {
                            log(`[EXIT CODE] ${event.item.exit_code}`);
                            log(`[OUTPUT] ${event.item.aggregated_output}`);
                        }

                        if (event.item.type === "error") {
                            log(`[SDK NOTICE] ${event.item.message}`);
                        }
                        break;

                    case "item.started":
                        if (event.item.type === "command_execution") {
                            log(`[COMMAND] ${event.item.command}`);
                        }
                        break;

                    case "turn.completed":
                        turnCompleted = true;

                        log(
                            `[USAGE] Input: ${event.usage.input_tokens} | ` +
                            `Output: ${event.usage.output_tokens} | ` +
                            `Cached: ${event.usage.cached_input_tokens}`
                        );
                        break;

                    case "error":
                        log(`[ERROR] ${event.message}`);
                        throw new Error(`Codex stream error: ${event.message}`);

                    case "turn.failed":
                        log(`[ERROR] ${event.error.message}`);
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