import { runDevelopmentWorkflow } from "./workflows/development.ts";

await runDevelopmentWorkflow({
    workingDirectory: "C:\\Github Projects\\local-agent-test",
    requirement: `
Create a Python calculator supporting addition,
subtraction, multiplication and division.
Include unit tests using unittest.
Handle division by zero.
`,
    validationCommand: {
        command: "python",
        args: ["-m", "unittest", "-v"]
    },
    agents: {
        planner: "planner",
        implementer: "worker-cloud",
        reviewer: "reviewer"
    }
});