import { runAgent } from "./agent.ts";
import { parseReviewOutcome } from "./review.ts";

const workingDirectory = "C:\\Github Projects\\local-agent-test";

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

console.log(`Plan response: ${plan.response}`);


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

console.log(`Implementation response: ${implementation.response}`);


if (!implementation.success) {
    throw new Error("Implementation failed.");
}


const reviewPrompt = `
Review the implementation in the working directory
against the original requirements.

Inspect the implementation and unit tests independently.

Identify any:
- Unmet requirements
- Functional defects
- Incorrect or missing tests
- Unnecessary complexity

Do not modify any files.

Requirements:
${requirement}

Return only valid JSON, follow the ReviewOutcome structure:
-verdict: "pass" | "fail";
-findings: string[];
-suggestions: string[];

Use "fail" when mandatory corrections are required.
Use "pass" when the requirements are satisfied, even if optional improvements exist.

Avoid Markdown formatting or surrounding commentary.

`;

const review = await runAgent(
    "reviewer",
    workingDirectory,
    reviewPrompt
);

console.log(`Review response: ${review.response}`);


if (!review.success) {
    throw new Error("Review failed.");
}

const reviewOutcome = parseReviewOutcome(review.response);

if (reviewOutcome.verdict === "pass") {
    console.log('Implementation approved.');
} else {
    console.log("Implementation requires corrections:");
    for (const finding of reviewOutcome.findings) {
        console.log(`- ${finding}`);
    }
}

