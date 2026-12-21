# Lightweight Orchestrator

A TypeScript-based agent orchestrator for software development using the Codex SDK. Supports both cloud and local models through LM Studio.

## Features

- Configurable planner, implementer and reviewer agents
- Independent automated test execution
- Automated repair loops with configurable limits
- Agent execution timeouts and cancellation
- Markdown prompt templates
- Persistent execution logs and workflow results

## Requirements

- Node.js and npm
- Codex authentication for cloud models
- LM Studio for local models

## Getting Started

Install dependencies:

```bash
npm install
```

Configure your providers and agents in `config.json`.

Update the example job in `jobs/calculator.json` with your project directory, requirements, validation command and agent selection.

Run the development workflow:

```bash
npm start -- development jobs/calculator.json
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