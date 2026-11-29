import { buildPrompt } from './promptBuilder.js';
import { generateJSON } from './llmService.js';
import { Blueprint } from './Blueprint.js';

export const generateArchitecture = async (userId, projectData, llmGenerator = generateJSON) => {
  const { projectName } = projectData;
  const { systemPrompt, userPrompt } = buildPrompt(projectData);
  const architectureData = await llmGenerator(systemPrompt, userPrompt);

  const lastBlueprint = await Blueprint.findOne(
    { userId, projectName },
    { version: 1 },
    { sort: { version: -1 } }
  );

  const nextVersion = lastBlueprint ? lastBlueprint.version + 1 : 1;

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
