/**
 * aiController.js
 * 
 * Handles incoming requests for AI generation, extracts payload,
 * interacts with services, and formats the response.
 */

import { generateArchitecture } from '../services/requirementService.js';
import { env } from '../config/env.js';

export const generateRequirements = async (req, res) => {
  if (!env.GEMINI_API_KEY) {
    return res.status(503).json({
      status: 'error',
      code: 'AI_NOT_CONFIGURED',
      message: 'AI blueprint generation is unavailable until GEMINI_API_KEY is configured on the backend.'
    });
  }

  try {
    const { projectName, description, targetUsers, preferredTechStack } = req.body;
    
    // We assume req.user is set by authMiddleware
    const userId = req.user?.userId || 'anonymous';

    if (!projectName || !description) {
      return res.status(400).json({
        status: 'error',
        message: 'projectName and description are required fields.'
      });
    }

    const projectData = { projectName, description, targetUsers, preferredTechStack };

    // Call the core service
    const blueprint = await generateArchitecture(userId, projectData);

    return res.status(201).json({
      status: 'success',
      message: 'Architecture blueprint generated successfully.',
      data: blueprint
    });

  } catch (error) {
    console.error('AI Generation Controller Error:', error);
    
    // Check if it's our specific parsing error or generation failure
    if (error.message.includes('parse') || error.message.includes('Failed to generate')) {
      return res.status(500).json({
        status: 'error',
        code: 'AI_PARSING_ERROR',
        message: 'The AI model returned an unparsable or incomplete response. Please try again.'
      });
    }

    // Generic fallback error
    return res.status(500).json({
      status: 'error',
      message: 'An internal server error occurred while processing your request.'
    });
  }
};
