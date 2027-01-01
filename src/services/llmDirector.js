// Multi-Provider LLM Director Orchestrator & Public API Facade
import {
  DEFAULT_OLLAMA_MODEL,
  DEFAULT_GROQ_MODEL,
  DEFAULT_GROQ_STAGE2_MODEL,
  DEFAULT_GEMINI_MODEL,
  OUTCOME_MODES,
  MAX_WISH_LENGTH
} from './llm/constants.js';
import {
  SYSTEM_PROMPT_TEMPLATE,
  populateSystemPrompt,
  STAGE1_WISH_TWISTER_PROMPT,
  STAGE1_TWISTER_PROMPT_TEMPLATE,
  populateStage1Prompt,
  STAGE2_ANIMATION_COMPILER_PROMPT,
  STAGE2_COMPILER_PROMPT_TEMPLATE,
  buildStage2CompilerPrompt,
  formatWishHistoryBlock
} from './llm/prompts.js';
import {
  validateOllamaEndpoint,
  sanitizeGeminiModelId,
  sanitizeCloudModelId,
  formatUpstreamError,
  createAbortError,
  isAbortError,
  isCloudAuthError,
  parseJsonResponse
} from './llm/httpUtils.js';
import {
  enforceNonLethalTimeline,
  normalizeOutcomeMode,
  reconcileScoreWithSurvival,
  clampTimelineBudget,
  sanitizeStage1Output,
  normalizeChoreographySteps,
  validateAndRepairChoreography,
  sanitizeDirectorSchema
} from './llm/sanitizer.js';
import {
  queryGroq,
  queryGroqStage2,
  queryGemini,
  queryGeminiStage2,
  queryOllama,
  testProviderConnection,
  fetchProviderModels
} from './llm/providers.js';

export {
  DEFAULT_OLLAMA_MODEL,
  DEFAULT_GROQ_MODEL,
  DEFAULT_GROQ_STAGE2_MODEL,
  DEFAULT_GEMINI_MODEL,
  OUTCOME_MODES,
  SYSTEM_PROMPT_TEMPLATE,
  populateSystemPrompt,
  STAGE1_WISH_TWISTER_PROMPT,
  STAGE1_TWISTER_PROMPT_TEMPLATE,
  populateStage1Prompt,
  STAGE2_ANIMATION_COMPILER_PROMPT,
  STAGE2_COMPILER_PROMPT_TEMPLATE,
  buildStage2CompilerPrompt,
  formatWishHistoryBlock,
  validateOllamaEndpoint,
  sanitizeGeminiModelId,
  sanitizeCloudModelId,
  formatUpstreamError,
  enforceNonLethalTimeline,
  normalizeOutcomeMode,
  clampTimelineBudget,
  sanitizeStage1Output,
  normalizeChoreographySteps,
  validateAndRepairChoreography,
  sanitizeDirectorSchema,
  testProviderConnection,
  fetchProviderModels
};

export async function interpretWishWithDirector(
  wishText,
  provider = 'groq',
  credentials = {},
  themeContext = null,
  wishNumber = 1
) {
  const cleanWish = typeof wishText === 'string' ? wishText.trim().slice(0, MAX_WISH_LENGTH) : '';
  if (!cleanWish) return null;

  const signal = credentials?.signal || null;
  const onProgress = typeof credentials?.onProgress === 'function' ? credentials.onProgress : null;
  if (signal?.aborted) {
    throw createAbortError();
  }

  const isOllama = provider === 'ollama' || provider === 'ollama_weak';
  const isCloud = provider === 'groq' || provider === 'gemini';
  const twistSeed = Math.floor(Math.random() * 1_000_000_000);

  if (!isOllama && !isCloud) {
    throw new Error(`Unsupported LLM provider "${provider}". Select Local Model, Groq Cloud, or Gemini 3.8 in Settings.`);
  }

  const resolvedApiKey = String(credentials?.apiKey || '').trim();
  const groqStage1Model = sanitizeCloudModelId(credentials?.groqModel, DEFAULT_GROQ_MODEL);
  const groqStage2Model = sanitizeCloudModelId(credentials?.groqHybridModel || credentials?.groqModel, DEFAULT_GROQ_STAGE2_MODEL);
  const geminiStage1Model = sanitizeCloudModelId(credentials?.geminiModel, DEFAULT_GEMINI_MODEL);
  const geminiStage2Model = sanitizeCloudModelId(credentials?.geminiHybridModel || credentials?.geminiModel, DEFAULT_GEMINI_MODEL);

  if (isCloud && !resolvedApiKey) {
    throw new Error(`Missing ${provider === 'groq' ? 'Groq' : 'Gemini'} API key. Open Settings to configure your API key.`);
  }

  const maxWishes = themeContext?.maxWishes || 3;
  const isFinalWish = wishNumber >= maxWishes;
  const wishHistory = Array.isArray(credentials?.wishHistory) ? credentials.wishHistory : [];

  const finalizeScenario = (result) => {
    const survived = Boolean(result.survived);
    const outcome_mode = normalizeOutcomeMode(result.outcome_mode, survived);
    const loophole_score = reconcileScoreWithSurvival(survived, result.loophole_score);
    const is_true_ending = Boolean(isFinalWish && survived && result.is_true_ending);
    const opening_line = String(result.opening_line || result.genie_taunt || '').trim();
    const aftermath_line = String(result.aftermath_line || '').trim();
    const safeTimeline = validateAndRepairChoreography(result.choreography_timeline, { survived });

    return {
      ...result,
      survived,
      outcome_mode,
      is_true_ending,
      loophole_score,
      genie_taunt: opening_line,
      opening_line,
      aftermath_line,
      choreography_timeline: safeTimeline
    };
  };

  if (isOllama) {
    const endpoint = validateOllamaEndpoint(
      credentials.endpoint || (typeof import.meta !== 'undefined' && import.meta.env?.VITE_OLLAMA_ENDPOINT) || 'http://localhost:11434'
    );
    const weakModel = credentials.ollamaWeakModel || (typeof import.meta !== 'undefined' && import.meta.env?.VITE_OLLAMA_WEAK_MODEL) || DEFAULT_OLLAMA_MODEL;
    const stage1Model = weakModel;

    let stage1 = null;
    try {
      const stage1Prompt = populateStage1Prompt(themeContext, wishNumber, maxWishes, wishHistory);
      onProgress?.('Weighing your words...');
      const stage1Raw = await queryOllama(cleanWish, endpoint, stage1Model, stage1Prompt, twistSeed, {
        numPredict: 450,
        temperature: 0.9,
        think: false,
        timeoutMs: 60000,
        signal
      });
      stage1 = sanitizeStage1Output(stage1Raw, cleanWish);
      if (!stage1) {
        throw new Error(`Stage 1 (${stage1Model}) returned empty, invalid, or unparseable JSON.`);
      }
    } catch (err) {
      if (isAbortError(err)) throw err;
      throw new Error(`Ollama Stage 1 (${stage1Model}) failed: ${err?.message || 'Provider unavailable'}. Make sure "ollama serve" is running at ${endpoint}.`);
    }

    const compileAndValidateStage2 = (stage2Parsed) => {
      const compiledTimeline = normalizeChoreographySteps(stage2Parsed?.choreography_timeline);
      if (!stage2Parsed || typeof stage2Parsed !== 'object' || compiledTimeline.length === 0) {
        throw new Error('Stage 2 returned empty or invalid choreography timeline.');
      }

      const rawCustomProp = stage2Parsed.custom_prop && typeof stage2Parsed.custom_prop === 'object'
        ? {
            ...stage2Parsed.custom_prop,
            anim_style: stage2Parsed.custom_prop.anim_style || stage1.anim_style
          }
        : undefined;

      return sanitizeDirectorSchema({
        survived: stage1.survived,
        outcome_mode: stage1.outcome_mode,
        is_true_ending: stage1.is_true_ending,
        loophole_score: stage1.loophole_score,
        genie_taunt: stage1.genie_taunt,
        opening_line: stage1.opening_line || stage1.genie_taunt,
        aftermath_line: stage1.aftermath_line || '',
        loophole_explanation: stage1.loophole_explanation,
        voice_pitch: stage1.voice_pitch,
        ...(rawCustomProp ? { custom_prop: rawCustomProp } : {}),
        choreography_timeline: compiledTimeline
      }, cleanWish);
    };

    let stage2UsedModel = weakModel;
    let usedHybridGroq = false;
    let usedHybridGemini = false;
    let fallbackReason = '';
    let sanitized = null;

    try {
      const stage2Prompt = buildStage2CompilerPrompt(cleanWish, stage1, twistSeed);
      const stage2Mode =
        credentials.stage2Provider === 'groq'
          ? 'hybrid_groq'
          : credentials.stage2Provider === 'gemini'
          ? 'hybrid_gemini'
          : credentials.stage2Provider === 'ollama_weak'
          ? 'dual_local'
          : (
              credentials.ollamaStage2Mode === 'hybrid_groq' ||
              credentials.ollamaStage2Mode === 'hybrid_gemini'
            )
          ? credentials.ollamaStage2Mode
          : 'dual_local';
      const candidateHybridGroqKey = (
        credentials.groqApiKey ||
        (credentials.apiKey && !String(credentials.apiKey).trim().startsWith('AIza') ? credentials.apiKey : '') ||
        ''
      ).trim();
      const candidateHybridGeminiKey = (
        credentials.geminiApiKey ||
        (credentials.apiKey && String(credentials.apiKey).trim().startsWith('AIza') ? credentials.apiKey : '') ||
        ''
      ).trim();
      const isOnline = typeof navigator === 'undefined' || navigator.onLine !== false;

      if (stage2Mode === 'hybrid_groq') {
        if (!isOnline) {
          fallbackReason = 'offline';
          onProgress?.('Offline — finishing locally...');
        } else if (!candidateHybridGroqKey) {
          fallbackReason = 'missing_groq_key';
          console.warn(`Hybrid Groq Stage 2 skipped (missing Groq API key); running Stage 2 on local LLM ${weakModel}`);
          onProgress?.('No Groq key — finishing locally...');
        } else {
          try {
            onProgress?.('Conjuring your curse...');
            const groqRaw = await queryGroqStage2(candidateHybridGroqKey, stage2Prompt, groqStage2Model, signal);
            const groqParsed = parseJsonResponse(groqRaw);
            sanitized = compileAndValidateStage2(groqParsed);
            stage2UsedModel = `groq:${groqStage2Model}`;
            usedHybridGroq = true;
          } catch (hybridErr) {
            if (isAbortError(hybridErr) || isCloudAuthError(hybridErr)) throw hybridErr;
            fallbackReason = 'groq_error';
            console.warn(`Hybrid Groq Stage 2 failed (${hybridErr?.message}); retrying on local LLM ${weakModel}`);
            onProgress?.('Groq unavailable — finishing locally...');
          }
        }
      } else if (stage2Mode === 'hybrid_gemini') {
        if (!isOnline) {
          fallbackReason = 'offline';
          onProgress?.('Offline — finishing locally...');
        } else if (!candidateHybridGeminiKey) {
          fallbackReason = 'missing_gemini_key';
          console.warn(`Hybrid Gemini Stage 2 skipped (missing Gemini API key); running Stage 2 on local LLM ${weakModel}`);
          onProgress?.('No Gemini key — finishing locally...');
        } else {
          try {
            onProgress?.('Conjuring your curse...');
            const geminiRaw = await queryGeminiStage2(candidateHybridGeminiKey, stage2Prompt, geminiStage2Model, signal, onProgress);
            const geminiParsed = parseJsonResponse(geminiRaw);
            sanitized = compileAndValidateStage2(geminiParsed);
            stage2UsedModel = `gemini:${geminiStage2Model}`;
            usedHybridGemini = true;
          } catch (hybridErr) {
            if (isAbortError(hybridErr) || isCloudAuthError(hybridErr)) throw hybridErr;
            fallbackReason = 'gemini_error';
            console.warn(`Hybrid Gemini Stage 2 failed (${hybridErr?.message}); retrying on local LLM ${weakModel}`);
            onProgress?.('Gemini unavailable — finishing locally...');
          }
        }
      }

      if (!usedHybridGroq && !usedHybridGemini) {
        if (!fallbackReason) onProgress?.('Conjuring your curse...');
        const stage2Raw = await queryOllama(cleanWish, endpoint, weakModel, STAGE2_ANIMATION_COMPILER_PROMPT, twistSeed + 1, {
          numPredict: 1400,
          temperature: 0.75,
          prompt: stage2Prompt,
          think: false,
          timeoutMs: 120000,
          signal
        });
        const weakParsed = parseJsonResponse(stage2Raw);
        sanitized = compileAndValidateStage2(weakParsed);
      }

      return {
        ...finalizeScenario(sanitized),
        generation_source: 'local_llm',
        pipeline: usedHybridGroq ? 'hybrid_groq' : usedHybridGemini ? 'hybrid_gemini' : 'dual_stage',
        stage1_model: stage1Model,
        stage2_model: stage2UsedModel,
        stage1_think: false,
        ...(usedHybridGroq || usedHybridGemini ? {} : { stage2_think: false }),
        ...(fallbackReason ? { fallback_reason: fallbackReason } : {})
      };
    } catch (stage2Err) {
      if (isAbortError(stage2Err)) throw stage2Err;
      throw new Error(`Ollama Stage 2 (${stage2UsedModel}) failed: ${stage2Err?.message || 'Failed to compile choreography'}.`);
    }
  }

  const explicitStage2 =
    credentials?.stage2Provider === 'ollama_weak' ||
    credentials?.stage2Provider === 'groq' ||
    credentials?.stage2Provider === 'gemini'
      ? credentials.stage2Provider
      : null;

  if (isCloud && explicitStage2 && explicitStage2 !== provider) {
    const stage1Prompt = populateStage1Prompt(themeContext, wishNumber, maxWishes, wishHistory);
    const candidateGroqKey = (credentials.groqApiKey || (provider === 'groq' ? resolvedApiKey : '')).trim();
    const candidateGeminiKey = (credentials.geminiApiKey || (provider === 'gemini' ? resolvedApiKey : '')).trim();

    let validatedOllamaEndpoint = '';
    if (explicitStage2 === 'groq' && !candidateGroqKey) {
      throw new Error('Missing Groq API key for Executing Model. Open Settings to configure your Groq API key.');
    }
    if (explicitStage2 === 'gemini' && !candidateGeminiKey) {
      throw new Error('Missing Gemini API key for Executing Model. Open Settings to configure your Gemini API key.');
    }
    if (explicitStage2 === 'ollama_weak') {
      validatedOllamaEndpoint = validateOllamaEndpoint(
        credentials.endpoint || (typeof import.meta !== 'undefined' && import.meta.env?.VITE_OLLAMA_ENDPOINT) || 'http://localhost:11434'
      );
    }

    onProgress?.('Reading the fine print...');
    let stage1Raw = '';
    if (provider === 'groq') {
      stage1Raw = await queryGroq(cleanWish, candidateGroqKey || resolvedApiKey, groqStage1Model, stage1Prompt, twistSeed, signal);
    } else {
      stage1Raw = await queryGemini(cleanWish, candidateGeminiKey || resolvedApiKey, geminiStage1Model, stage1Prompt, twistSeed, signal, onProgress);
    }

    const stage1 = sanitizeStage1Output(stage1Raw, cleanWish);
    if (!stage1) {
      throw new Error(`Stage 1 (${provider}) returned empty, invalid, or unparseable JSON.`);
    }

    const stage2Prompt = buildStage2CompilerPrompt(cleanWish, stage1, twistSeed);
    let stage2Raw = '';
    let stage2UsedModel = explicitStage2;
    if (explicitStage2 === 'groq') {
      onProgress?.('Sealing the pact...');
      stage2UsedModel = `groq:${groqStage2Model}`;
      stage2Raw = await queryGroqStage2(candidateGroqKey, stage2Prompt, groqStage2Model, signal);
    } else if (explicitStage2 === 'gemini') {
      onProgress?.('Sealing the pact...');
      stage2UsedModel = `gemini:${geminiStage2Model}`;
      stage2Raw = await queryGeminiStage2(candidateGeminiKey, stage2Prompt, geminiStage2Model, signal, onProgress);
    } else {
      const weakModel = credentials.ollamaWeakModel || (typeof import.meta !== 'undefined' && import.meta.env?.VITE_OLLAMA_WEAK_MODEL) || DEFAULT_OLLAMA_MODEL;
      onProgress?.('Sealing the pact...');
      stage2UsedModel = weakModel;
      stage2Raw = await queryOllama(cleanWish, validatedOllamaEndpoint, weakModel, STAGE2_ANIMATION_COMPILER_PROMPT, twistSeed + 1, {
        numPredict: 1400,
        temperature: 0.75,
        prompt: stage2Prompt,
        think: false,
        timeoutMs: 120000,
        signal
      });
    }

    const stage2Parsed = parseJsonResponse(stage2Raw);
    const compiledTimeline = normalizeChoreographySteps(stage2Parsed?.choreography_timeline);
    if (!stage2Parsed || typeof stage2Parsed !== 'object' || compiledTimeline.length === 0) {
      throw new Error(`Stage 2 (${stage2UsedModel}) returned empty or invalid choreography timeline.`);
    }
    const rawCustomProp = stage2Parsed.custom_prop && typeof stage2Parsed.custom_prop === 'object'
      ? {
          ...stage2Parsed.custom_prop,
          anim_style: stage2Parsed.custom_prop.anim_style || stage1.anim_style
        }
      : undefined;
    const sanitized = sanitizeDirectorSchema({
      survived: stage1.survived,
      outcome_mode: stage1.outcome_mode,
      is_true_ending: stage1.is_true_ending,
      loophole_score: stage1.loophole_score,
      genie_taunt: stage1.genie_taunt,
      opening_line: stage1.opening_line || stage1.genie_taunt,
      aftermath_line: stage1.aftermath_line || '',
      loophole_explanation: stage1.loophole_explanation,
      voice_pitch: stage1.voice_pitch,
      ...(rawCustomProp ? { custom_prop: rawCustomProp } : {}),
      choreography_timeline: compiledTimeline
    }, cleanWish);

    return {
      ...finalizeScenario(sanitized),
      generation_source: provider,
      pipeline: `hybrid_${explicitStage2}`,
      stage1_model: provider,
      stage2_model: stage2UsedModel
    };
  }

  const systemPrompt = populateSystemPrompt(themeContext, wishNumber, maxWishes, wishHistory);

  let rawResponse = '';
  if (provider === 'groq') {
    onProgress?.('Weaving your wish...');
    rawResponse = await queryGroq(cleanWish, resolvedApiKey, groqStage1Model, systemPrompt, twistSeed, signal);
  } else if (provider === 'gemini') {
    onProgress?.('Weaving your wish...');
    rawResponse = await queryGemini(cleanWish, resolvedApiKey, geminiStage1Model, systemPrompt, twistSeed, signal, onProgress);
  }

  if (!parseJsonResponse(rawResponse)) {
    throw new Error(`Provider "${provider}" returned empty or unparseable JSON.`);
  }

  const sanitized = sanitizeDirectorSchema(rawResponse, cleanWish);
  return {
    ...finalizeScenario(sanitized),
    generation_source: provider
  };
}
