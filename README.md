# Lightweight Orchestrator

A TypeScript-based agent orchestrator for software development supporting Codex SDK and Antigravity CLI (`agy`) providers. Supports cloud models, local models through LM Studio, and Antigravity models.

## Features

- Configurable planner, implementer and reviewer agents
- Multiple provider adapters (`codex` and `antigravity`)
- Independent automated test execution
- Automated repair loops with configurable limits
- Agent execution timeouts and cancellation
- Markdown prompt templates
- Persistent execution logs and workflow results

## Requirements

- Node.js and npm
- Codex authentication for Codex cloud models
- LM Studio for local Codex models
- Antigravity CLI (`agy`) authenticated on your machine for Antigravity agents

## Getting Started

Install dependencies:

```bash
npm install
```

Configure your providers and agents in `config.json`.

### Antigravity Provider Setup

Add an `antigravity` provider entry to `config.json`. If `agy` is not on your `PATH`, specify `binaryPath`:

```json
"providers": {
  "antigravity": {
    "adapter": "antigravity",
    "config": {
      "binaryPath": "C:\\Users\\<you>\\AppData\\Local\\agy\\bin\\agy.exe"
    }
  }
}
```

Then configure agents referencing `"provider": "antigravity"` with a model from `agy models`:
- `"read-only"` maps to `--mode plan --sandbox` (blocks file writes and `run_command`).
- `"workspace-write"` maps to `--mode auto --sandbox` (allows workspace edits and sandboxed commands).
- `"danger-full-access"` is explicitly rejected to avoid bypassing permission controls.
- If a model ID already encodes reasoning effort (e.g., `gemini-4-hydrogen-medium`), ensure `reasoningEffort` matches or is omitted so `agy` does not reject conflicting `--effort` flags.

### Running Workflows & Local Jobs

Update the example job in `jobs/calculator.json`, or create a git-ignored local job file matching `jobs/*.local.json` (e.g. `jobs/my-task.local.json`), with your project directory, requirements, validation command and agent selection.

Run the development workflow:

```bash
npm start -- development jobs/calculator.json
```

Run automated tests and typecheck:

```bash
npm test
npm run typecheck
```

## Workflow

```text
Planner → Implementer → Validation → Reviewer
                           ↑            |
                           └── Repair ──┘
```

A workflow completes successfully when both validation and review pass. Failed validation or review triggers a bounded repair loop.

## Configuration

- `config.json` — Providers, models, agents and permissions.
- `jobs/` — Project-specific workflow requests and execution limits.
- `prompts/` — Markdown templates for each agent task.
- `runs/` — Execution logs, metadata, validation results and workflow outcomes.

## Limitations

Local model reliability varies. Review generated changes before accepting them, and only execute workflows against trusted repositories.