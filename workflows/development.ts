import type { DevelopmentWorkflowRequest, WorkflowResult } from "../types.ts";
import { runAgent } from "../agent.ts";
import { parseReviewOutcome } from "../review.ts";
import { runCommand } from "../commands.ts";
import { loadPrompt } from "../prompts.ts";
import { createRunDirectory, saveJson } from "../logger.ts";
import { loadConfig, validateWorkflowAgents } from "../config.ts";
import { statSync } from 'node:fs'


export async function runDevelopmentWorkflow(
    request: DevelopmentWorkflowRequest
): Promise<void> {
    const workflowDirectory = createRunDirectory();
    const startDurationMs = performance.now();
    let reviewAttempts = 0;
    let repairAttempts = 0;

    try{
        
        saveJson(workflowDirectory, "metadata.json", {
            ...request,
            startedAt: new Date().toISOString()
        });

        const config = loadConfig("config.json");

        validateWorkflowAgents(request, config);

        const {
            workingDirectory,
            requirement,
            validationCommand,
            agents,
            limits
        } = request;

        const directoryStats = statSync(workingDirectory, {
            throwIfNoEntry: false
        });

        if (!directoryStats?.isDirectory()) {
            throw new Error(`Invalid working directory: ${workingDirectory}`);
        }

        const planningPrompt = loadPrompt("plan", {
            requirement
        });

        const plan = await runAgent(
            agents.planner,
            workingDirectory,
            planningPrompt,
            limits.agentTimeoutMs,
            createRunDirectory(workflowDirectory, "plan")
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
            implementationPrompt,
            limits.agentTimeoutMs,
            createRunDirectory(workflowDirectory, "implementation")
        );

        console.log(`Implementation response: ${implementation.response}`);


        if (!implementation.success) {
            throw new Error("Implementation failed.");
        }


        const reviewPrompt = loadPrompt("review", {
            requirement
        });

        const maxRepairAttempts = limits.maxRepairAttempts;

        for (let attempt = 0; attempt <= maxRepairAttempts; attempt++) {
            console.log(`Review attempt ${attempt +1}`);

            const validation = runCommand(
                validationCommand.command,
                validationCommand.args,
                workingDirectory,
                limits.validationTimeoutMs
            );

            saveJson(
                workflowDirectory,
                `validation-${attempt + 1}.json`,
                validation
            );

            if (validation.error || validation.exitCode === null) {
                throw new Error(
                    `Validation could not execute: ${validation.error}`
                );
            }

            console.log(`[VALIDATION] Exit code: ${validation.exitCode}`);
            console.log(validation.stdout);
            console.log(validation.stderr);

            reviewAttempts++;
            const review = await runAgent(
                agents.reviewer,
                workingDirectory,
                reviewPrompt,
                limits.agentTimeoutMs,
                createRunDirectory(workflowDirectory, `review-${attempt + 1}`)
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

            repairAttempts++;
            const repair = await runAgent(
                agents.implementer,
                workingDirectory,
                repairPrompt,
                limits.agentTimeoutMs,
                createRunDirectory(workflowDirectory, `repair-${attempt + 1}`)
            );

            console.log(`Repair response: ${repair.response}`);
            
            if (!repair.success) {
                throw new Error(`Repair failed. Review number ${attempt + 1}`);
            }   
        }

        const workflowResult: WorkflowResult = {
            success: true,
            durationMs: performance.now() - startDurationMs,
            reviewAttempts,
            repairAttempts
        };

        saveJson(
            workflowDirectory,
            "workflow-result.json",
            workflowResult
        );
        
    } catch (error) {
        const errorMessage = error instanceof Error
            ? error.message
            : String(error);

        const workflowResult: WorkflowResult = {
            success: false,
            durationMs: performance.now() - startDurationMs,
            reviewAttempts,
            repairAttempts,
            error: errorMessage
        };

        saveJson(
            workflowDirectory,
            "workflow-result.json",
            workflowResult
        );

        throw error;
    }
}