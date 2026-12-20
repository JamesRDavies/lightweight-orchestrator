Review the implementation in the working directory
against the original requirements.

Inspect the implementation and unit tests independently.

Identify any:
- Unmet requirements
- Functional defects
- Incorrect or missing tests
- Unnecessary complexity

Do not modify any files.

## Requirements:
{{requirement}}

Return only valid JSON, follow the ReviewOutcome structure:
-verdict: "pass" | "fail";
-findings: string[];
-suggestions: string[];

Use "fail" when mandatory corrections are required.
Use "pass" when the requirements are satisfied, even if optional improvements exist.

Avoid Markdown formatting or surrounding commentary.
