import { runAgent } from "./agent.ts";

const workingDirectory = "C:\\Github Projects\\local-agent-test";
const prompt = "Respond with hello.";
const agentName = "worker-pc";


const requirement = `
Create a Python calculator supporting addition,
subtraction, multiplication and division.
Include unit tests using unittest.
Handle division by zero.
`;

const planningPrompt = `
Create a concise implementation plan for the following requirements.
Inspect the working directory first.
Do not modify any files.

Requirements:
${requirement}
`;

const plan = await runAgent(
    "planner",
    workingDirectory,
    planningPrompt
);

if (!plan.success) {
    throw new Error("Planning failed.");
}

console.log(plan.response);


const implementationPrompt = `
Implement the solution based on the following plan.
Inspect the working directory first.

Plan:
${plan.response}

Requirements:
${requirement}
`;


const implementation = await runAgent(
    "worker-pc",
    workingDirectory,
    implementationPrompt
);

console.log(`Agent response: ${implementation.response}`);








