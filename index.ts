import { runAgent } from "./agent.ts";

const workingDirectory = "C:\\Github Projects\\local-agent-test";
const prompt = "Respond with hello.";

const agentName = "worker-pc";

const result = await runAgent(
    agentName,
    workingDirectory,
    prompt
);

console.log(`Agent response: ${result.response}`);








