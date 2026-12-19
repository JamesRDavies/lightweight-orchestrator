import { join } from "node:path";
import { mkdirSync, writeFileSync } from "node:fs";
import type { AgentResult, RunMetaData } from "./types.ts";


export function createRunDirectory(): string{
    const timestamp = new Date().toISOString();
    const runDirectory = join("runs", timestamp.replace(/[:.]/g, "-"));

    mkdirSync(runDirectory, { recursive: true });
    return runDirectory;
}


export function saveAgentResult(
    runDirectory: string, 
    result: AgentResult
): void{
    const resultFilePath = join(runDirectory, "result.json");
    const resultJson = JSON.stringify(result, null, 2);
    writeFileSync(resultFilePath, resultJson, "utf-8");
}


export function saveRunMetaData(
    runDirectory: string,
    metadata: RunMetaData
): void{
    const metadataFilePath = join(runDirectory, "metadata.json");
    const metadataJson = JSON.stringify(metadata, null, 2);
    writeFileSync(metadataFilePath, metadataJson, "utf-8");
}