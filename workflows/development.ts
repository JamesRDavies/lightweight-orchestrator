import type { DevelopmentWorkflowRequest } from "../types.ts";
import { runAgent } from "../agent.ts";
import { parseReviewOutcome } from "../review.ts";
import { runCommand } from "../commands.ts";
import { loadPrompt } from "../prompts.ts";


export async function runDevelopmentWorkflow(
    request: DevelopmentWorkflowRequest
): Promise<void> {

    const {
        workingDirectory,
        requirement,
        validationCommand,
        agents
    } = request;

    const planningPrompt = loadPrompt("plan", {
        requirement
    });

    const plan = await runAgent(
        agents.planner,
        workingDirectory,
        planningPrompt
    );

    if (!plan.success) {
        throw new Error("Planning failed.");
    }

    console.log(`Plan response: ${plan.response}`);

    const implementationPrompt = loadPrompt("implement", {
        requirement,
        plan: plan.response
    });

    const implementation = await runAgent(
        agents.implementer,
        workingDirectory,
        implementationPrompt
    );

    console.log(`Implementation response: ${implementation.response}`);


    if (!implementation.success) {
        throw new Error("Implementation failed.");
    }


    const reviewPrompt = loadPrompt("review", {
        requirement
    });

    const maxRepairAttempts = 3;

    for (let attempt = 0; attempt <= maxRepairAttempts; attempt++) {
        console.log(`Review attempt ${attempt +1}`);

        const validation = runCommand(
            validationCommand.command,
            validationCommand.args,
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
            agents.reviewer,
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


        const repairPrompt = loadPrompt("repair", {
            requirement,
            findings: reviewOutcome.findings.join("\n"),
            validationStdout: validation.stdout,
            validationStderr: validation.stderr,
            validationExitCode: String(validation.exitCode)
        });

        console.log(`Repair attempt ${attempt + 1}/${maxRepairAttempts}`);

        const repair = await runAgent(
            agents.implementer,
            workingDirectory,
            repairPrompt
        );

        console.log(`Repair response: ${repair.response}`);
        
        if (!repair.success) {
            throw new Error(`Repair failed. Review number ${attempt + 1}`);
        }   
    }
}