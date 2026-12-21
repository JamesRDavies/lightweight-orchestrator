import { runDevelopmentWorkflow } from "./workflows/development.ts";
import { loadWorkflowRequest } from "./config.ts";

const [workflowName, jobFile] = process.argv.slice(2);

if (workflowName === "development" && jobFile) {
    const request = loadWorkflowRequest(jobFile);
    await runDevelopmentWorkflow(request);
} else {
    console.error("Usage: npm start -- development <job-file>");
    process.exitCode = 1;
}