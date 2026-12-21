import type { ReviewOutcome } from "./types.ts";
    
export function parseReviewOutcome(response: string): ReviewOutcome {
    const parsed = JSON.parse(response);

    if (parsed === null || typeof parsed !== "object") {
        throw new Error("Invalid review response.");
    }

    if (parsed.verdict !== "pass" && parsed.verdict !== "fail") {
        throw new Error("Invalid review verdict.");
    }

    if (!Array.isArray(parsed.findings)) {
        throw new Error("Invalid review findings.");
    }

    if (!Array.isArray(parsed.suggestions)) {
        throw new Error("Invalid review suggestions.");
    }

    if (!parsed.findings.every((finding: unknown) => typeof finding === "string")) {
        throw new Error("Invalid review findings.");
    }

    if (!parsed.suggestions.every((suggestion: unknown) => typeof suggestion === "string")) {
        throw new Error("Invalid review suggestions.");
    }

    if (parsed.verdict === "pass" && parsed.findings.length > 0) {
        throw new Error("A passing review cannot have findings.");
    }

    if (parsed.verdict === "fail" && parsed.findings.length === 0) {
        throw new Error("A failing review must have at least one finding.");
    }
    

    return parsed;
}