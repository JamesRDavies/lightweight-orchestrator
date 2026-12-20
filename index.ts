import { runAgent } from "./agent.ts";
import { parseReviewOutcome } from "./review.ts";
import { runCommand } from "./commands.ts";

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

const maxRepairAttempts = 3;

for (let attempt = 0; attempt <= maxRepairAttempts; attempt++) {
    console.log(`Review attempt ${attempt +1}`);

    const validation = runCommand(
        "python",
        ["-m", "unittest", "-v"],
        workingDirectory
    );

    if (validation.error || validation.exitCode === null) {
        throw new Error(
            `Validation could not execute: ${validation.error}`
        );
    }

    console.log(`[VALIDATION] Exit code: ${validation.exitCode}`);
    console.log(validation.stdout);
    console.log(validation.stderr);

    const review = await runAgent(
        "reviewer",
        workingDirectory,
        reviewPrompt
    );

    if (!review.success) {
        throw new Error("Review execution failed.");
    }

    const reviewOutcome = parseReviewOutcome(review.response);

    if (reviewOutcome.verdict === "pass" && validation.success) {
        console.log("Implementation approved.");
        break;
    }

    console.log(`Review response: ${review.response}`);

    
    if (attempt === maxRepairAttempts) {
        throw new Error("Maximum repair attempts reached.");
    }

    const repairPrompt = `
Repair the implementation based on the following review feedback.

Make the smallest possible change necessary.
Preserve the existing architecture and public API.
Do not refactor unrelated code.
Do not add, remove or modify existing tests.
Run the existing unit tests after making corrections.

The working environment is Windows PowerShell.
Use Windows-compatible commands.

If the same tool operation fails twice, change your approach.
If you cannot complete the repair, stop and report the blocker.
Do not repeatedly execute unsuccessful commands.

Requirements:
${requirement}

Validation:
Exit code: ${validation.exitCode}
Stdout: ${validation.stdout}
Stderr: ${validation.stderr}

Review Feedback:
${reviewOutcome.findings.join("\n")}
`;

    console.log(`Repair attempt ${attempt + 1}/${maxRepairAttempts}`);

    const repair = await runAgent(
        "worker-pc",
        workingDirectory,
        repairPrompt
    );

    console.log(`Repair response: ${repair.response}`);
    
    if (!repair.success) {
        throw new Error(`Repair failed. Review number ${attempt + 1}`);
    }   
}