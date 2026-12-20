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

    return parsed;
}