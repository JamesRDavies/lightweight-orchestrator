import { readFileSync } from "node:fs";

type PromptName = "plan" | "implement" | "review" | "repair";

export function loadPrompt(
    name: PromptName,
    variables: Record<string, string>
): string {

    const filePath = new URL(
        `./prompts/${name}.md`,
        import.meta.url
    );

    const template = readFileSync(filePath, "utf-8");

    return template.replace(/\{\{(\w+)\}\}/g, (_match, key) => {
        const value = variables[key];

        if (value === undefined) {
            throw new Error(`Missing prompt variable: ${key}`);
        }

        return value;
    });
}