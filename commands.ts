import { spawnSync } from "node:child_process";
import type { CommandResult } from "./types.ts";

export function runCommand(
    command: string,
    args: string[],
    workingDirectory: string
): CommandResult {

    const startDurationMs = performance.now();

    const result = spawnSync(command, args, {
        cwd: workingDirectory,
        encoding: "utf-8",
        timeout: 30000
    });

    // Construct and return CommandResult here
    return {
        exitCode: result.status,
        stdout: result.stdout ?? "",
        stderr: result.stderr ?? "",
        durationMs: performance.now() - startDurationMs,
        success: result.status === 0 && !result.error,
        error: result.error ? result.error.message : undefined
    }
}