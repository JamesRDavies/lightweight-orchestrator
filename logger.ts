import { join } from "node:path";
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import type { AgentResult, RunMetaData } from "./types.ts";

export function saveJson(
    directory: string,
    filename: string,
    data: object
): void {
    const filePath = join(directory, filename);
    writeFileSync(filePath, JSON.stringify(data, null, 2), "utf-8");
}

export function createRunDirectory(
    parentDirectory: string = "runs",
    directoryName?: string
): string {

    const timestamp = new Date().toISOString();
    const name = directoryName ?? timestamp.replace(/[:.]/g, "-");

    const runDirectory = join(parentDirectory, name);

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

export function createRunLogger(
    runDirectory: string
): (message: string) => void{

    const logFilePath = join(runDirectory, "execution.log");
    return (message: string) => {
        const timestamp = new Date().toISOString();
        const logEntry = `[${timestamp}] ${message}\n`;

        console.log(logEntry);
        appendFileSync(logFilePath, logEntry, { flag: "a", encoding: "utf-8" });
    };
}