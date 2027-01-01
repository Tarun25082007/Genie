// Multi-provider HTTP clients (Groq, Gemini, Ollama) + connection tester + model discovery
import { DEFAULT_GEMINI_MODEL, DEFAULT_GROQ_STAGE2_MODEL } from './constants.js';
import { STAGE2_ANIMATION_COMPILER_PROMPT } from './prompts.js';
import {
  validateOllamaEndpoint,
  sanitizeGeminiModelId,
  formatUpstreamError,
  isAbortError,
  fetchWithTimeout,
  parseJsonResponse,
  readCloudResponse
} from './httpUtils.js';

function isGroqReasoningModel(modelName = '') {
  return /gpt-oss|qwen|r1|reasoning/i.test(String(modelName));
}

function isGroqJsonValidationError(status, errText = '') {
  return status === 400 && /json_validate_failed|failed to validate json/i.test(String(errText));
}

function isGroqDecommissionedError(errText = '') {
  return /model_decommissioned/i.test(String(errText));
}

function isGroqRetryableStatus(status, errText = '', retryTransient = true) {
  if (
    status === 404 ||
    /model_not_found/i.test(String(errText || '')) ||
    isGroqDecommissionedError(errText) ||
    isGroqJsonValidationError(status, errText)
  ) {
    return true;
  }
  if (!retryTransient) return false;
  return status === 429 || status === 500 || status === 502 || status === 503 || status === 504;
}

function extractGeminiResponseText(data) {
  const parts = data?.candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts)) return '';
  return parts
    .filter((part) => part && typeof part.text === 'string' && !part.thought)
    .map((part) => part.text)
    .join('');
}

function buildGeminiGenerationConfig(modelId, { temperature, maxOutputTokens, includeThinking = true }) {
  const config = {
    responseMimeType: 'application/json',
    temperature,
    maxOutputTokens
  };
  if (includeThinking) {
    const cleanId = String(modelId || '').replace(/^models\//, '');
    if (/^gemini-3/i.test(cleanId)) {
      config.thinkingConfig = { thinkingLevel: 'LOW' };
    } else if (/^gemini-2\.5/i.test(cleanId)) {
      config.thinkingConfig = { thinkingBudget: 0 };
    }
  }
  return config;
}

function describeGeminiInvalidResponse(data) {
  const details = [];
  const finishReason = data?.candidates?.[0]?.finishReason;
  const blockReason = data?.promptFeedback?.blockReason;
  const thoughtsTokens = data?.usageMetadata?.thoughtsTokenCount;
  if (blockReason) details.push(`blockReason=${blockReason}`);
  if (finishReason) details.push(`finishReason=${finishReason}`);
  if (typeof thoughtsTokens === 'number' && thoughtsTokens > 0) details.push(`thoughts=${thoughtsTokens}`);
  return details.length > 0 ? details.join(', ') : 'no text returned';
}

function isGeminiRetryableStatus(status, errText = '') {
  return (
    status === 404 ||
    status === 429 ||
    status === 500 ||
    status === 502 ||
    status === 503 ||
    status === 504 ||
    /not_found|overloaded|high demand|try again later/i.test(String(errText || ''))
  );
}

async function runGroqChatRequest({
  apiKey,
  candidateModels,
  systemPrompt,
  userPrompt,
  temperature,
  initialMaxTokensBase,
  timeoutMs,
  totalDeadlineMs,
  retryTransient = true,
  signal,
  errorPrefix
}) {
  const deadlineAt = Date.now() + totalDeadlineMs;
  const sendRequest = async (m, { useJsonFormat = true, maxTokens = initialMaxTokensBase, attemptTimeoutMs = timeoutMs } = {}) => {
    const payload = {
      model: m,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt }
      ],
      temperature,
      max_tokens: maxTokens
    };
    if (useJsonFormat) {
      payload.response_format = { type: 'json_object' };
    }
    if (/gpt-oss/i.test(String(m))) {
      payload.reasoning_effort = 'low';
    }
    return fetchWithTimeout('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      signal,
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify(payload)
    }, attemptTimeoutMs, readCloudResponse);
  };

  let lastError = null;
  for (let i = 0; i < candidateModels.length; i++) {
    const remainingMs = deadlineAt - Date.now();
    if (i > 0 && remainingMs <= 1000) {
      break;
    }
    const perAttemptTimeoutMs = Math.max(1000, Math.min(timeoutMs, remainingMs));
    const m = candidateModels[i];
    try {
      const initialMaxTokens = isGroqReasoningModel(m) ? 4096 : initialMaxTokensBase;
      let res = await sendRequest(m, {
        useJsonFormat: true,
        maxTokens: initialMaxTokens,
        attemptTimeoutMs: perAttemptTimeoutMs
      });

      if (!res.ok) {
        let errText = res.bodyText ?? '';
        const retryRemainingMs = deadlineAt - Date.now();
        if (isGroqJsonValidationError(res.status, errText) && retryRemainingMs > 1000) {
          res = await sendRequest(m, {
            useJsonFormat: false,
            maxTokens: 4096,
            attemptTimeoutMs: Math.min(timeoutMs, retryRemainingMs)
          });
          if (!res.ok) {
            errText = res.bodyText ?? '';
          }
        }
        if (!res.ok) {
          const safeErr = formatUpstreamError(errText, res.status, res.statusText);
          lastError = new Error(`${errorPrefix(m, res.status)}: ${safeErr}`);
          if (!isGroqRetryableStatus(res.status, errText, retryTransient)) {
            throw lastError;
          }
          continue;
        }
      }

      const content = res.data?.choices?.[0]?.message?.content;
      if (content) return content;
      lastError = new Error(`${errorPrefix(m, 0)} returned empty content`);
    } catch (err) {
      if (isAbortError(err)) throw err;
      lastError = err;
      const msg = String(err?.message || '');
      const statusMatch = msg.match(/(?:failed \(|HTTP )(\d+)/);
      if (statusMatch && !isGroqRetryableStatus(Number(statusMatch[1]), msg, retryTransient)) {
        throw err;
      }
    }
  }

  throw lastError || new Error(`All Groq candidate models failed`);
}

export async function queryGroq(wishText, apiKey, model, systemPrompt, twistSeed = Date.now(), signal = null) {
  const candidateModels = [
    model,
    'openai/gpt-oss-120b',
    'qwen/qwen3.8-27b',
    'openai/gpt-oss-20b',
    'llama-3.3-70b-versatile',
    'llama-3.1-8b-instant'
  ].filter((m, i, arr) => m && arr.indexOf(m) === i);

  return runGroqChatRequest({
    apiKey,
    candidateModels,
    systemPrompt,
    userPrompt: `PLAYER WISH: "${wishText}"\nTWIST SEED: ${twistSeed}`,
    temperature: 0.9,
    initialMaxTokensBase: 2048,
    timeoutMs: 20000,
    totalDeadlineMs: 35000,
    signal,
    errorPrefix: (m, status) => (status ? `Groq model ${m} failed (${status})` : `Groq model ${m}`)
  });
}

export async function queryGroqStage2(apiKey, stage2UserPrompt, model = DEFAULT_GROQ_STAGE2_MODEL, signal = null) {
  const candidateModels = [
    model,
    'qwen/qwen3.8-27b',
    'openai/gpt-oss-120b',
    'openai/gpt-oss-20b'
  ].filter((m, i, arr) => m && arr.indexOf(m) === i);

  return runGroqChatRequest({
    apiKey,
    candidateModels,
    systemPrompt: STAGE2_ANIMATION_COMPILER_PROMPT,
    userPrompt: stage2UserPrompt,
    temperature: 0.7,
    initialMaxTokensBase: 2400,
    timeoutMs: 15000,
    totalDeadlineMs: 25000,
    retryTransient: false,
    signal,
    errorPrefix: (m, status) => (status ? `Groq Stage 2 (${m}) HTTP ${status}` : `Groq Stage 2 (${m})`)
  });
}

async function runGeminiGenerateContent({
  apiKey,
  candidateModels,
  systemPrompt,
  userPrompt,
  temperature,
  attemptTimeoutMs,
  totalDeadlineMs,
  signal,
  onProgress,
  errorPrefix
}) {
  const deadlineAt = Date.now() + totalDeadlineMs;
  const sendRequest = async (targetModel, includeThinking, timeoutMs) => {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${targetModel}:generateContent`;
    return fetchWithTimeout(url, {
      method: 'POST',
      signal,
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        generationConfig: buildGeminiGenerationConfig(targetModel, {
          temperature,
          maxOutputTokens: 8192,
          includeThinking
        })
      })
    }, timeoutMs, readCloudResponse);
  };

  let lastError = null;
  for (let i = 0; i < candidateModels.length; i++) {
    const remainingMs = deadlineAt - Date.now();
    if (i > 0 && remainingMs <= 1000) {
      break;
    }
    const perAttemptTimeoutMs = Math.max(1000, Math.min(attemptTimeoutMs, remainingMs));
    const m = candidateModels[i];
    try {
      const targetModel = sanitizeGeminiModelId(m);
      if (i > 0) {
        onProgress?.(`Retrying on ${targetModel}...`);
      }
      let res = await sendRequest(targetModel, true, perAttemptTimeoutMs);

      if (!res.ok) {
        let errText = res.bodyText ?? '';
        const retryRemainingMs = deadlineAt - Date.now();
        if (res.status === 400 && /thinking/i.test(errText) && retryRemainingMs > 1000) {
          res = await sendRequest(targetModel, false, Math.min(attemptTimeoutMs, retryRemainingMs));
          if (!res.ok) {
            errText = res.bodyText ?? '';
          }
        }
        if (!res.ok) {
          const safeErr = formatUpstreamError(errText, res.status, res.statusText);
          lastError = new Error(`${errorPrefix(targetModel, res.status)}: ${safeErr}`);
          if (!isGeminiRetryableStatus(res.status, errText)) {
            throw lastError;
          }
          continue;
        }
      }

      const text = extractGeminiResponseText(res.data);
      if (text && parseJsonResponse(text)) {
        return text;
      }
      const diag = describeGeminiInvalidResponse(res.data);
      lastError = new Error(`${errorPrefix(targetModel, 0)} returned empty or unparseable JSON (${diag}).`);
    } catch (err) {
      if (isAbortError(err)) throw err;
      lastError = err;
      const msg = String(err?.message || '');
      const statusMatch = msg.match(/(?:failed \(|HTTP )(\d+)/);
      if (statusMatch && !isGeminiRetryableStatus(Number(statusMatch[1]), msg)) {
        throw err;
      }
    }
  }

  throw lastError || new Error('All Gemini candidate models failed');
}

export async function queryGemini(wishText, apiKey, model, systemPrompt, twistSeed = Date.now(), signal = null, onProgress = null) {
  const candidateModels = [
    model,
    DEFAULT_GEMINI_MODEL,
    'gemini-3.5-flash',
    'gemini-3.5-flash-lite',
    'gemini-flash-latest',
    'gemini-2.5-flash'
  ].filter((m, i, arr) => m && arr.indexOf(m) === i);

  return runGeminiGenerateContent({
    apiKey,
    candidateModels,
    systemPrompt,
    userPrompt: `PLAYER WISH: "${wishText}"\nTWIST SEED: ${twistSeed}`,
    temperature: 0.9,
    attemptTimeoutMs: 20000,
    totalDeadlineMs: 35000,
    signal,
    onProgress,
    errorPrefix: (targetModel, status) => (status ? `Gemini model ${targetModel} failed (${status})` : `Gemini model ${targetModel}`)
  });
}

export async function queryGeminiStage2(apiKey, stage2UserPrompt, model = DEFAULT_GEMINI_MODEL, signal = null, onProgress = null) {
  const candidateModels = [
    model,
    DEFAULT_GEMINI_MODEL,
    'gemini-3.5-flash',
    'gemini-3.5-flash-lite',
    'gemini-flash-latest',
    'gemini-2.5-flash'
  ].filter((m, i, arr) => m && arr.indexOf(m) === i);

  return runGeminiGenerateContent({
    apiKey,
    candidateModels,
    systemPrompt: STAGE2_ANIMATION_COMPILER_PROMPT,
    userPrompt: stage2UserPrompt,
    temperature: 0.7,
    attemptTimeoutMs: 15000,
    totalDeadlineMs: 25000,
    signal,
    onProgress,
    errorPrefix: (targetModel, status) => (status ? `Gemini Stage 2 (${targetModel}) HTTP ${status}` : `Gemini Stage 2 (${targetModel})`)
  });
}

export async function queryOllama(wishText, endpoint, model, systemPrompt, twistSeed = Date.now(), ollamaConfig = {}) {
  const {
    numPredict = 1800,
    temperature = 0.85,
    prompt = `PLAYER WISH: "${wishText}"\nTWIST SEED: ${twistSeed}`,
    timeoutMs = 60000,
    think,
    signal = null
  } = ollamaConfig;

  const payload = {
    model,
    system: systemPrompt,
    prompt,
    stream: false,
    keep_alive: '30m',
    format: 'json',
    ...(typeof think === 'boolean' ? { think } : {}),
    options: {
      num_predict: numPredict,
      temperature,
      seed: twistSeed
    }
  };

  const cleanEndpoint = validateOllamaEndpoint(endpoint);
  const data = await fetchWithTimeout(`${cleanEndpoint}/api/generate`, {
    method: 'POST',
    signal,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  }, timeoutMs, async (res) => {
    if (!res.ok) {
      const safeErr = formatUpstreamError(await res.text(), res.status, res.statusText);
      throw new Error(`Ollama HTTP ${res.status}: ${safeErr}`);
    }
    return res.json();
  });
  return data.response || '';
}

/**
 * Queries the provider's live model-list API so users can discover valid cloud model IDs.
 */
export async function fetchProviderModels(provider, apiKey = '', endpoint = '') {
  const cleanKey = String(apiKey || '').trim();
  if (provider === 'groq') {
    if (!cleanKey) return { success: false, models: [], message: 'Groq API key is required.' };
    try {
      const res = await fetchWithTimeout('https://api.groq.com/openai/v1/models', {
        headers: { 'Authorization': `Bearer ${cleanKey}` }
      }, 6000, readCloudResponse);
      if (!res.ok) {
        const safeErr = formatUpstreamError(res.bodyText, res.status, res.statusText);
        return { success: false, models: [], message: `Groq error (${res.status}): ${safeErr}` };
      }
      const models = (Array.isArray(res.data?.data) ? res.data.data : [])
        .map((m) => String(m?.id || '').trim())
        .filter((id) => id && !/whisper|guard|tts|audio/i.test(id))
        .sort();
      return { success: true, models, message: `Loaded ${models.length} Groq models.` };
    } catch (err) {
      return { success: false, models: [], message: `Failed to fetch Groq models: ${formatUpstreamError(err.message)}` };
    }
  }

  if (provider === 'gemini') {
    if (!cleanKey) return { success: false, models: [], message: 'Gemini API key is required.' };
    try {
      const res = await fetchWithTimeout(
        'https://generativelanguage.googleapis.com/v1beta/models',
        { headers: { 'x-goog-api-key': cleanKey } },
        6000,
        readCloudResponse
      );
      if (!res.ok) {
        const safeErr = formatUpstreamError(res.bodyText, res.status, res.statusText);
        return { success: false, models: [], message: `Gemini error (${res.status}): ${safeErr}` };
      }
      const models = (Array.isArray(res.data?.models) ? res.data.models : [])
        .filter((m) => !Array.isArray(m?.supportedGenerationMethods) || m.supportedGenerationMethods.includes('generateContent'))
        .map((m) => String(m?.name || '').replace(/^models\//, '').trim())
        .filter(Boolean)
        .sort();
      return { success: true, models, message: `Loaded ${models.length} Gemini models.` };
    } catch (err) {
      return { success: false, models: [], message: `Failed to fetch Gemini models: ${formatUpstreamError(err.message)}` };
    }
  }

  if (provider === 'ollama' || provider === 'ollama_weak') {
    let ep;
    try {
      ep = validateOllamaEndpoint(endpoint || 'http://localhost:11434');
    } catch (err) {
      return { success: false, models: [], message: err.message };
    }
    try {
      const res = await fetchWithTimeout(`${ep}/api/tags`, {}, 6000, readCloudResponse);
      if (!res.ok) {
        const safeErr = formatUpstreamError(res.bodyText, res.status, res.statusText);
        return { success: false, models: [], message: `Ollama error (${res.status}): ${safeErr}` };
      }
      const models = (Array.isArray(res.data?.models) ? res.data.models : [])
        .map((m) => String(m?.name || m?.model || '').trim())
        .filter(Boolean)
        .sort();
      return { success: true, models, message: `Loaded ${models.length} local models.` };
    } catch (err) {
      return { success: false, models: [], message: `Failed to reach Ollama: ${formatUpstreamError(err.message)}` };
    }
  }

  return { success: false, models: [], message: 'Unknown provider.' };
}

export async function testProviderConnection(
  provider,
  apiKey,
  endpoint = '',
  targetModel = '',
  hybridGroqKey = '',
  hybridGeminiKey = '',
  stage2Provider = null,
  stage2TargetModel = ''
) {
  const resolvedApiKey = String(apiKey || '').trim();
  const verifyStage2IfNeeded = async (stage1Label) => {
    if (!stage2Provider || stage2Provider === provider) return null;
    if (stage2Provider === 'groq') {
      const s2Key = String(hybridGroqKey || '').trim();
      if (!s2Key) return { success: false, message: `${stage1Label} ok, but Row 2 Groq API Key is required.` };
      const r = await testProviderConnection('groq', s2Key);
      return r.success
        ? { success: true, message: `${stage1Label} & Row 2 Groq Cloud verified!` }
        : { success: false, message: `${stage1Label} ok, but Row 2 failed: ${r.message}` };
    }
    if (stage2Provider === 'gemini') {
      const s2Key = String(hybridGeminiKey || '').trim();
      if (!s2Key) return { success: false, message: `${stage1Label} ok, but Row 2 Gemini API Key is required.` };
      const r = await testProviderConnection('gemini', s2Key);
      return r.success
        ? { success: true, message: `${stage1Label} & Row 2 Gemini Cloud verified!` }
        : { success: false, message: `${stage1Label} ok, but Row 2 failed: ${r.message}` };
    }
    if (stage2Provider === 'ollama_weak') {
      const r = await testProviderConnection('ollama_weak', '', endpoint, stage2TargetModel || targetModel);
      return r.success
        ? { success: true, message: `${stage1Label} & Row 2 Local Model verified!` }
        : { success: false, message: `${stage1Label} ok, but Row 2 Local Model failed: ${r.message}` };
    }
    return null;
  };

  if (provider === 'groq') {
    if (!resolvedApiKey) return { success: false, message: 'Groq API Key is required.' };
    try {
      const res = await fetchWithTimeout('https://api.groq.com/openai/v1/models', {
        headers: { 'Authorization': `Bearer ${resolvedApiKey}` }
      }, 6000, readCloudResponse);
      const label = targetModel ? ` (${targetModel})` : '';
      if (!res.ok) {
        const safeErr = formatUpstreamError(res.bodyText, res.status, res.statusText);
        return { success: false, message: `Groq error (${res.status}): ${safeErr}` };
      }
      const s2Res = await verifyStage2IfNeeded('Groq Cloud');
      return s2Res || { success: true, message: `Groq API connection verified!${label}` };
    } catch (err) {
      return { success: false, message: `Failed to connect to Groq: ${formatUpstreamError(err.message)}` };
    }
  }

  if (provider === 'gemini') {
    if (!resolvedApiKey) return { success: false, message: 'Gemini API Key is required.' };
    try {
      const res = await fetchWithTimeout(
        'https://generativelanguage.googleapis.com/v1beta/models',
        { headers: { 'x-goog-api-key': resolvedApiKey } },
        6000,
        readCloudResponse
      );
      const label = targetModel ? ` (${targetModel})` : '';
      if (!res.ok) {
        const safeErr = formatUpstreamError(res.bodyText, res.status, res.statusText);
        return { success: false, message: `Gemini error (${res.status}): ${safeErr}` };
      }
      const s2Res = await verifyStage2IfNeeded('Google Gemini');
      return s2Res || { success: true, message: `Google Gemini API connection verified!${label}` };
    } catch (err) {
      return { success: false, message: `Failed to connect to Gemini: ${formatUpstreamError(err.message)}` };
    }
  }

  if (provider === 'ollama' || provider === 'ollama_weak') {
    let ep;
    try {
      ep = validateOllamaEndpoint(endpoint || 'http://localhost:11434');
    } catch (urlErr) {
      return { success: false, message: urlErr.message };
    }
    try {
      const res = await fetchWithTimeout(`${ep}/api/tags`, {}, 6000, readCloudResponse);
      if (!res.ok) {
        const safeErr = formatUpstreamError(res.bodyText, res.status, res.statusText);
        return { success: false, message: `Ollama error (${res.status}): ${safeErr}` };
      }
      const data = res.data || {};
      const installedModels = (data.models || []).map((m) => m.name || m.model || '');

      const verifyOllamaStage2 = async (stage1Label) => {
        if (stage2Provider === 'ollama_weak') {
          return null;
        }
        if (stage2Provider === 'groq' || stage2Provider === 'gemini') {
          return verifyStage2IfNeeded(stage1Label);
        }
        const cleanHybridGroqKey = typeof hybridGroqKey === 'string' ? hybridGroqKey.trim() : '';
        if (cleanHybridGroqKey) {
          try {
            const groqRes = await fetchWithTimeout('https://api.groq.com/openai/v1/models', {
              headers: { 'Authorization': `Bearer ${cleanHybridGroqKey}` }
            }, 6000, readCloudResponse);
            if (!groqRes.ok) {
              const safeErr = formatUpstreamError(groqRes.bodyText, groqRes.status, groqRes.statusText);
              return {
                success: false,
                message: `${stage1Label}, but Hybrid Groq key failed: ${safeErr}`
              };
            }
            return {
              success: true,
              message: `${stage1Label} & Hybrid Groq Stage 2 verified.`
            };
          } catch (groqErr) {
            return {
              success: false,
              message: `${stage1Label}, but Hybrid Groq check failed: ${formatUpstreamError(groqErr.message)}`
            };
          }
        }
        const cleanHybridGeminiKey = typeof hybridGeminiKey === 'string' ? hybridGeminiKey.trim() : '';
        if (cleanHybridGeminiKey) {
          try {
            const gemRes = await fetchWithTimeout('https://generativelanguage.googleapis.com/v1beta/models', {
              headers: { 'x-goog-api-key': cleanHybridGeminiKey }
            }, 6000, readCloudResponse);
            if (!gemRes.ok) {
              const safeErr = formatUpstreamError(gemRes.bodyText, gemRes.status, gemRes.statusText);
              return {
                success: false,
                message: `${stage1Label}, but Hybrid Gemini key failed: ${safeErr}`
              };
            }
            return {
              success: true,
              message: `${stage1Label} & Hybrid Gemini Stage 2 verified.`
            };
          } catch (gemErr) {
            return {
              success: false,
              message: `${stage1Label}, but Hybrid Gemini check failed: ${formatUpstreamError(gemErr.message)}`
            };
          }
        }
        return null;
      };

      if (targetModel) {
        const targetClean = targetModel.trim().toLowerCase();
        const found = installedModels.some((m) => {
          const mClean = m.toLowerCase();
          return (
            mClean === targetClean ||
            mClean === `${targetClean}:latest` ||
            (!targetClean.includes(':') && mClean.split(':')[0] === targetClean)
          );
        });

        if (found) {
          const s2Res = await verifyOllamaStage2(`Ollama Online ("${targetModel}" ready)`);
          return s2Res || {
            success: true,
            message: `Ollama Online! Model "${targetModel}" is verified & ready.`
          };
        }
        const list = installedModels.length > 0 ? installedModels.slice(0, 3).join(', ') : 'none';
        return {
          success: false,
          message: `Ollama Online, but "${targetModel}" not installed yet. Run "ollama run ${targetModel}". (Installed: ${list})`
        };
      }

      const s2Res = await verifyOllamaStage2(`Ollama connection verified at ${ep}`);
      return s2Res || {
        success: true,
        message: `Ollama connection verified at ${ep}! (${installedModels.length} models detected)`
      };
    } catch (err) {
      return {
        success: false,
        message: `Could not reach Ollama at ${ep}. Make sure "ollama serve" is running (${formatUpstreamError(err.message)}).`
      };
    }
  }

  return { success: false, message: 'Unknown provider.' };
}
