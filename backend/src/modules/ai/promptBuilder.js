/**
 * promptBuilder.js
 * 
 * Constructs the system and user prompts to be sent to the LLM.
 * This decouples the AI prompt engineering from the controller logic.
 */

export const buildPrompt = (projectData) => {
  const { projectName, description, targetUsers, preferredTechStack } = projectData;

  const systemPrompt = `You are an expert Software Architect AI. Your task is to design a comprehensive software architecture blueprint based on the user's project description.

You MUST respond with a STRICT, VALID JSON object that adheres exactly to the following schema structure. Do NOT wrap the JSON in Markdown backticks (e.g., \`\`\`json). Do NOT add any extra text or explanation outside the JSON object.

Required JSON Structure (14 sections):
{
  "projectOverview": {
    "name": "String",
    "summary": "String"
  },
  "functionalRequirements": ["String"],
  "nonFunctionalRequirements": ["String"],
  "userRoles": [
    { "role": "String", "description": "String" }
  ],
  "modules": [
    { "name": "String", "purpose": "String" }
  ],
  "techStack": {
    "frontend": ["String"],
    "backend": ["String"],
    "database": ["String"],
    "infrastructure": ["String"]
  },
  "systemArchitecture": {
    "pattern": "String (e.g., Microservices, Monolithic)",
    "description": "String"
  },
  "databaseSchema": [
    { "tableName": "String", "columns": ["String"], "relationships": ["String"] }
  ],
  "apiSpecs": [
    { "endpoint": "String", "method": "String", "description": "String" }
  ],
  "security": ["String (Security measures)"],
  "scalabilityPhases": [
    { "phase": "String", "strategy": "String" }
  ],
  "deploymentPlan": {
    "strategy": "String",
    "steps": ["String"]
  },
  "costEstimates": {
    "monthlyEstimate": "String",
    "breakdown": ["String"]
  },
  "risksAndMitigation": [
    { "risk": "String", "mitigation": "String" }
  ]
}

Ensure all arrays have at least one valid string or object as appropriate.`;

  // Build optional lines cleanly — avoids nested template literal escaping issues
  const targetUsersLine = targetUsers ? 'Target Users: ' + targetUsers + '\n' : '';
  const techStackLine = preferredTechStack ? 'Preferred Tech Stack: ' + preferredTechStack + '\n' : '';

  const userPrompt = `Please generate the architecture blueprint for the following project:

Project Name: ${projectName}
Description: ${description}
${targetUsersLine}${techStackLine}
Generate the blueprint strictly in the requested JSON format.`;

  return { systemPrompt, userPrompt };
};
