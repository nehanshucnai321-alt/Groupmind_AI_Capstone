/**
 * AI Scoring Service
 * Integrates with various LLM APIs (OpenAI, Claude, local Ollama, etc.)
 * Provides structured scoring for debate arguments
 * 
 * Environment Variables Required:
 * - AI_PROVIDER: 'openai' | 'claude' | 'ollama' | 'local' (default)
 * - OPENAI_API_KEY: Required if AI_PROVIDER='openai'
 * - ANTHROPIC_API_KEY: Required if AI_PROVIDER='claude'
 * - OLLAMA_API_URL: Required if AI_PROVIDER='ollama'
 */

// Scoring rubric for debate arguments
const SCORING_RUBRIC = {
  logic: {
    description: 'Clarity and coherence of logical reasoning',
    criteria: [
      'Arguments follow a clear logical structure',
      'Premises support the conclusion',
      'No logical fallacies present',
      'Reasoning is easy to follow'
    ]
  },
  evidence: {
    description: 'Quality and relevance of supporting evidence',
    criteria: [
      'Uses specific, verifiable data or examples',
      'Evidence is recent and relevant',
      'Sources are credible and cited',
      'Sufficient evidence provided'
    ]
  },
  tone: {
    description: 'Professionalism, respectfulness, and clarity of communication',
    criteria: [
      'Respectful and constructive language',
      'Professional and appropriate tone',
      'Clear and easy to understand',
      'Avoids personal attacks or ad hominem'
    ]
  },
  persuasiveness: {
    description: 'Overall persuasive impact and argument strength',
    criteria: [
      'Compelling and convincing argument',
      'Effectively addresses counterarguments',
      'Strong emotional resonance (when appropriate)',
      'Likely to convince an informed audience'
    ]
  }
};

/**
 * Get system prompt for AI scoring
 */
export const getScoringSystemPrompt = () => {
  const rubricJson = JSON.stringify(SCORING_RUBRIC, null, 2);
  
  return `You are an expert debate judge and argumentation analyst. Your task is to evaluate debate arguments using the following scoring rubric and provide constructive feedback.

SCORING RUBRIC:
${rubricJson}

For each argument, you must:
1. Score each category (Logic, Evidence, Tone, Persuasiveness) on a scale of 0-100
2. Calculate an Overall score (average of the four categories, weighted: Logic 30%, Evidence 30%, Tone 20%, Persuasiveness 20%)
3. Provide 2-3 sentences of constructive feedback focusing on strengths and areas for improvement

You MUST respond with ONLY a valid JSON object (no markdown, no extra text) in this exact format:
{
  "logic_score": <number 0-100>,
  "evidence_score": <number 0-100>,
  "tone_score": <number 0-100>,
  "persuasiveness_score": <number 0-100>,
  "overall_score": <number 0-100>,
  "feedback": "<2-3 sentences of constructive feedback>"
}`;
};

/**
 * Score an argument using AI
 * @param {string} argumentText - The debate argument to score
 * @param {string} debateTopic - The topic of the debate for context
 * @param {string} provider - AI provider (openai, claude, ollama, or mock for testing)
 * @returns {Promise<Object>} Scoring results
 */
export const scoreArgument = async (argumentText, debateTopic = '', provider = 'mock') => {
  try {
    // Validate input
    if (!argumentText || argumentText.trim().length < 10) {
      throw new Error('Argument must be at least 10 characters long');
    }

    if (argumentText.length > 5000) {
      throw new Error('Argument exceeds maximum length of 5000 characters');
    }

    const userPrompt = `Debate Topic: ${debateTopic}

Argument to Score:
"${argumentText}"

Please evaluate this argument according to the rubric and respond with ONLY the JSON object.`;

    let response;

    switch ((provider || process.env.AI_PROVIDER || 'mock').toLowerCase()) {
      case 'openai':
        response = await scoreWithOpenAI(userPrompt);
        break;
      case 'claude':
        response = await scoreWithClaude(userPrompt);
        break;
      case 'ollama':
        response = await scoreWithOllama(userPrompt);
        break;
      case 'mock':
      default:
        response = await scoreWithMockAI(argumentText);
        break;
    }

    // Validate response structure
    validateScoringResponse(response);

    return {
      success: true,
      scores: response,
      provider: provider || process.env.AI_PROVIDER || 'mock',
      timestamp: new Date().toISOString()
    };
  } catch (error) {
    console.error('❌ Scoring error:', error.message);
    throw error;
  }
};

/**
 * Score using OpenAI API
 */
export const scoreWithOpenAI = async (userPrompt) => {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error('OPENAI_API_KEY not configured');
  }

  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model: 'gpt-4-turbo',
      messages: [
        {
          role: 'system',
          content: getScoringSystemPrompt()
        },
        {
          role: 'user',
          content: userPrompt
        }
      ],
      temperature: 0.7,
      max_tokens: 500
    })
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(`OpenAI API error: ${error.error?.message || 'Unknown error'}`);
  }

  const data = await response.json();
  const content = data.choices[0].message.content.trim();

  // Parse JSON response
  try {
    return JSON.parse(content);
  } catch {
    throw new Error('Invalid JSON response from OpenAI');
  }
};

/**
 * Score using Claude API
 */
export const scoreWithClaude = async (userPrompt) => {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new Error('ANTHROPIC_API_KEY not configured');
  }

  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json'
    },
    body: JSON.stringify({
      model: 'claude-3-opus-20240229',
      max_tokens: 500,
      system: getScoringSystemPrompt(),
      messages: [
        {
          role: 'user',
          content: userPrompt
        }
      ]
    })
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(`Claude API error: ${error.error?.message || 'Unknown error'}`);
  }

  const data = await response.json();
  const content = data.content[0].text.trim();

  // Parse JSON response
  try {
    return JSON.parse(content);
  } catch {
    throw new Error('Invalid JSON response from Claude');
  }
};

/**
 * Score using Ollama (local LLM)
 */
export const scoreWithOllama = async (userPrompt) => {
  const ollamaUrl = process.env.OLLAMA_API_URL || 'http://localhost:11434';

  const response = await fetch(`${ollamaUrl}/api/generate`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model: process.env.OLLAMA_MODEL || 'llama2',
      prompt: `${getScoringSystemPrompt()}\n\nUser: ${userPrompt}\n\nAssistant:`,
      stream: false
    })
  });

  if (!response.ok) {
    throw new Error(`Ollama API error: ${response.statusText}`);
  }

  const data = await response.json();
  const content = data.response.trim();

  // Extract JSON from response (Ollama might add extra text)
  const jsonMatch = content.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    throw new Error('No JSON found in Ollama response');
  }

  try {
    return JSON.parse(jsonMatch[0]);
  } catch {
    throw new Error('Invalid JSON response from Ollama');
  }
};

/**
 * Mock AI scoring for testing/development
 * Generates plausible scores based on argument characteristics
 */
export const scoreWithMockAI = async (argumentText) => {
  // Simulate network delay
  await new Promise(resolve => setTimeout(resolve, 500 + Math.random() * 1500));

  // Basic heuristics for scoring
  const length = argumentText.length;
  const wordCount = argumentText.split(/\s+/).length;
  
  // More detailed arguments tend to score higher
  const lengthFactor = Math.min(length / 500, 1); // Normalize to 0-1
  const wordFactor = Math.min(wordCount / 100, 1);
  
  // Check for certain keywords
  const hasEvidence = /\b(data|study|research|evidence|shows|found|according|demonstrated)\b/i.test(argumentText);
  const hasLogicalStructure = /\b(therefore|thus|hence|because|since|if|then)\b/i.test(argumentText);
  const hasRespectfulTone = !/\b(idiot|stupid|ridiculous|obviously)\b/i.test(argumentText);
  
  // Base scores with randomness
  const randomFactor = () => (Math.random() - 0.5) * 20; // ±10 variance
  
  const logicScore = Math.min(100, Math.max(40, hasLogicalStructure ? 65 : 50) + (lengthFactor * 20) + randomFactor());
  const evidenceScore = Math.min(100, Math.max(35, hasEvidence ? 70 : 45) + (wordFactor * 15) + randomFactor());
  const toneScore = Math.min(100, Math.max(55, hasRespectfulTone ? 75 : 50) + randomFactor());
  const persuasivenessScore = Math.min(100, Math.max(40, (logicScore + evidenceScore + toneScore) / 3 * 0.8) + randomFactor());
  
  const overallScore = Math.round(
    logicScore * 0.3 + 
    evidenceScore * 0.3 + 
    toneScore * 0.2 + 
    persuasivenessScore * 0.2
  );

  const feedbackTemplates = [
    'Strong logical flow with clear reasoning. Consider adding more specific evidence to strengthen your argument further.',
    'Well-articulated position with good supporting details. The structure makes your point easy to follow.',
    'Compelling argument that builds well. Adding data or research citations would significantly enhance credibility.',
    'Thoughtful perspective presented respectfully. Strengthen by addressing potential counterarguments more directly.'
  ];

  const feedback = feedbackTemplates[Math.floor(Math.random() * feedbackTemplates.length)];

  return {
    logic_score: Math.round(logicScore),
    evidence_score: Math.round(evidenceScore),
    tone_score: Math.round(toneScore),
    persuasiveness_score: Math.round(persuasivenessScore),
    overall_score: overallScore,
    feedback: feedback
  };
};

/**
 * Validate scoring response structure
 */
export const validateScoringResponse = (response) => {
  const requiredFields = ['logic_score', 'evidence_score', 'tone_score', 'persuasiveness_score', 'overall_score', 'feedback'];
  
  for (const field of requiredFields) {
    if (!(field in response)) {
      throw new Error(`Missing required field in scoring response: ${field}`);
    }
  }

  const numericFields = ['logic_score', 'evidence_score', 'tone_score', 'persuasiveness_score', 'overall_score'];
  for (const field of numericFields) {
    const value = response[field];
    if (typeof value !== 'number' || value < 0 || value > 100) {
      throw new Error(`Invalid ${field}: must be a number between 0 and 100`);
    }
  }

  if (typeof response.feedback !== 'string' || response.feedback.length < 10) {
    throw new Error('Feedback must be a non-empty string with at least 10 characters');
  }
};

export default {
  scoreArgument,
  scoreWithOpenAI,
  scoreWithClaude,
  scoreWithOllama,
  scoreWithMockAI,
  validateScoringResponse,
  getScoringSystemPrompt
};
