/**
 * requirementService.js
 * 
 * Orchestrates the AI generation process.
 * 1. Fetches the prompt from promptBuilder.
 * 2. Calls llmService to get the generated architecture.
 * 3. Manages versioning and saves the blueprint to MongoDB.
 */

import { buildPrompt } from './promptBuilder.js';
import { generateJSON } from './llmService.js';
import { Blueprint } from '../models/Blueprint.js';

export const generateArchitecture = async (userId, projectData) => {
  const { projectName } = projectData;

  // 1. Build the prompt
  const { systemPrompt, userPrompt } = buildPrompt(projectData);

  // 2. Call the LLM Provider wrapper
  const architectureData = await generateJSON(systemPrompt, userPrompt);

  // 3. Find the latest version for this user's project
  const lastBlueprint = await Blueprint.findOne(
    { userId, projectName },
    { version: 1 },
    { sort: { version: -1 } }
  );

  const nextVersion = lastBlueprint ? lastBlueprint.version + 1 : 1;

  // 4. Save the new Blueprint to the database
  const newBlueprint = new Blueprint({
    userId,
    projectName,
    description: projectData.description,
    version: nextVersion,
    architecture: architectureData
  });

  await newBlueprint.save();

  return newBlueprint;
};
