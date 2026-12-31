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

export async function queryGroq(wishText, apiKey, model, systemPrompt, twistSeed = Date.now(), signal = null) {
  const candidateModels = [
    model,
    'openai/gpt-oss-120b',
    'qwen/qwen3.8-27b',
    'openai/gpt-oss-20b',
    'llama-3.3-70b-versatile',
    'llama-3.1-8b-instant'
  ].filter((m, i, arr) => m && arr.indexOf(m) === i);

  const sendRequest = async (m, { useJsonFormat = true, maxTokens = 2048 } = {}) => {
    const payload = {
      model: m,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: `PLAYER WISH: "${wishText}"\nTWIST SEED: ${twistSeed}` }
      ],
      temperature: 0.9,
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
    }, 20000, readCloudResponse);
  };

  let lastError = null;
  for (const m of candidateModels) {
    try {
      const initialMaxTokens = isGroqReasoningModel(m) ? 4096 : 2048;
      let res = await sendRequest(m, { useJsonFormat: true, maxTokens: initialMaxTokens });

      if (!res.ok) {
        let errText = res.bodyText ?? '';
        if (isGroqJsonValidationError(res.status, errText)) {
          res = await sendRequest(m, { useJsonFormat: false, maxTokens: 4096 });
          if (!res.ok) {
            errText = res.bodyText ?? '';
          }
        }
        if (!res.ok) {
          const safeErr = formatUpstreamError(errText, res.status, res.statusText);
          lastError = new Error(`Groq model ${m} failed (${res.status}): ${safeErr}`);
          if (
            res.status !== 404 &&
            !/model_not_found/i.test(errText) &&
            !isGroqDecommissionedError(errText) &&
            !isGroqJsonValidationError(res.status, errText)
          ) {
            throw lastError;
          }
          continue;
        }
      }

      const content = res.data?.choices?.[0]?.message?.content;
      if (content) return content;
      lastError = new Error(`Groq model ${m} returned empty content`);
    } catch (err) {
      if (isAbortError(err)) throw err;
      lastError = err;
      if (/failed \((?!404\))\d+\)/.test(String(err?.message || ''))) {
        throw err;
      }
    }
  }

  throw lastError || new Error('All Groq candidate models failed');
}

export async function queryGroqStage2(apiKey, stage2UserPrompt, model = DEFAULT_GROQ_STAGE2_MODEL, signal = null) {
  const candidateModels = [
    model,
    'qwen/qwen3.8-27b',
    'openai/gpt-oss-120b',
    'openai/gpt-oss-20b'
  ].filter((m, i, arr) => m && arr.indexOf(m) === i);

  const sendRequest = async (m, { useJsonFormat = true, maxTokens = 2400 } = {}) => {
    const payload = {
      model: m,
      messages: [
        { role: 'system', content: STAGE2_ANIMATION_COMPILER_PROMPT },
        { role: 'user', content: stage2UserPrompt }
      ],
      temperature: 0.7,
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
    }, 15000, readCloudResponse);
  };

  let lastError = null;
  for (const m of candidateModels) {
    try {
      const initialMaxTokens = isGroqReasoningModel(m) ? 4096 : 2400;
      let res = await sendRequest(m, { useJsonFormat: true, maxTokens: initialMaxTokens });

      if (!res.ok) {
        let errText = res.bodyText ?? '';
        if (isGroqJsonValidationError(res.status, errText)) {
          res = await sendRequest(m, { useJsonFormat: false, maxTokens: 4096 });
          if (!res.ok) {
            errText = res.bodyText ?? '';
          }
        }
        if (!res.ok) {
          const safeErr = formatUpstreamError(errText, res.status, res.statusText);
          lastError = new Error(`Groq Stage 2 (${m}) HTTP ${res.status}: ${safeErr}`);
          if (
            res.status !== 404 &&
            !/model_not_found/i.test(errText) &&
            !isGroqDecommissionedError(errText) &&
            !isGroqJsonValidationError(res.status, errText)
          ) {
            throw lastError;
          }
          continue;
        }
      }

      const content = res.data?.choices?.[0]?.message?.content;
      if (content) return content;
      lastError = new Error(`Groq Stage 2 (${m}) returned empty content`);
    } catch (err) {
      if (isAbortError(err)) throw err;
      lastError = err;
      if (/HTTP (?!404)\d+/.test(String(err?.message || ''))) {
        throw err;
      }
    }
  }
  throw lastError || new Error('All Groq Stage 2 candidate models failed');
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

  const sendRequest = async (targetModel, includeThinking) => {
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
        contents: [
          { role: 'user', parts: [{ text: `PLAYER WISH: "${wishText}"\nTWIST SEED: ${twistSeed}` }] }
        ],
        generationConfig: buildGeminiGenerationConfig(targetModel, {
          temperature: 0.9,
          maxOutputTokens: 8192,
          includeThinking
        })
      })
    }, 20000, readCloudResponse);
  };

  let lastError = null;
  for (let i = 0; i < candidateModels.length; i++) {
    const m = candidateModels[i];
    try {
      const targetModel = sanitizeGeminiModelId(m);
      if (i > 0) {
        onProgress?.(`Retrying on ${targetModel}...`);
      }
      let res = await sendRequest(targetModel, true);

      if (!res.ok) {
        let errText = res.bodyText ?? '';
        if (res.status === 400 && /thinking/i.test(errText)) {
          res = await sendRequest(targetModel, false);
          if (!res.ok) {
            errText = res.bodyText ?? '';
          }
        }
        if (!res.ok) {
          const safeErr = formatUpstreamError(errText, res.status, res.statusText);
          lastError = new Error(`Gemini model ${targetModel} failed (${res.status}): ${safeErr}`);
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
      lastError = new Error(`Gemini model ${targetModel} returned empty or unparseable JSON (${diag}).`);
    } catch (err) {
      if (isAbortError(err)) throw err;
      lastError = err;
      const msg = String(err?.message || '');
      const statusMatch = msg.match(/failed \((\d+)\)/);
      if (statusMatch && !isGeminiRetryableStatus(Number(statusMatch[1]), msg)) {
        throw err;
      }
    }
  }

  throw lastError || new Error('All Gemini candidate models failed');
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

  const sendRequest = async (targetModel, includeThinking) => {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${targetModel}:generateContent`;
    return fetchWithTimeout(url, {
      method: 'POST',
      signal,
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: STAGE2_ANIMATION_COMPILER_PROMPT }] },
        contents: [{ role: 'user', parts: [{ text: stage2UserPrompt }] }],
        generationConfig: buildGeminiGenerationConfig(targetModel, {
          temperature: 0.7,
          maxOutputTokens: 8192,
          includeThinking
        })
      })
    }, 15000, readCloudResponse);
  };

  let lastError = null;
  for (let i = 0; i < candidateModels.length; i++) {
    const m = candidateModels[i];
    try {
      const targetModel = sanitizeGeminiModelId(m);
      if (i > 0) {
        onProgress?.(`Retrying on ${targetModel}...`);
      }
      let res = await sendRequest(targetModel, true);

      if (!res.ok) {
        let errText = res.bodyText ?? '';
        if (res.status === 400 && /thinking/i.test(errText)) {
          res = await sendRequest(targetModel, false);
          if (!res.ok) {
            errText = res.bodyText ?? '';
          }
        }
        if (!res.ok) {
          const safeErr = formatUpstreamError(errText, res.status, res.statusText);
          lastError = new Error(`Gemini Stage 2 (${targetModel}) HTTP ${res.status}: ${safeErr}`);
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
      lastError = new Error(`Gemini Stage 2 (${targetModel}) returned empty or unparseable JSON (${diag}).`);
    } catch (err) {
      if (isAbortError(err)) throw err;
      lastError = err;
      const msg = String(err?.message || '');
      const statusMatch = msg.match(/HTTP (\d+)/);
      if (statusMatch && !isGeminiRetryableStatus(Number(statusMatch[1]), msg)) {
        throw err;
      }
    }
  }
  throw lastError || new Error('All Gemini Stage 2 candidate models failed');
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
      }, 6000);
      if (!res.ok) {
        return { success: false, models: [], message: `Groq error (${res.status}): ${res.statusText || 'Request failed'}` };
      }
      const data = await res.json();
      const models = (Array.isArray(data?.data) ? data.data : [])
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
        6000
      );
      if (!res.ok) {
        return { success: false, models: [], message: `Gemini error (${res.status}): ${res.statusText || 'Request failed'}` };
      }
      const data = await res.json();
      const models = (Array.isArray(data?.models) ? data.models : [])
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
      const res = await fetchWithTimeout(`${ep}/api/tags`, {}, 6000);
      if (!res.ok) {
        return { success: false, models: [], message: `Ollama error (${res.status}): ${res.statusText || 'Request failed'}` };
      }
      const data = await res.json();
      const models = (Array.isArray(data?.models) ? data.models : [])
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
      }, 6000);
      const label = targetModel ? ` (${targetModel})` : '';
      if (!res.ok) {
        return { success: false, message: `Groq error (${res.status}): ${res.statusText || 'Request failed'}` };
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
        6000
      );
      const label = targetModel ? ` (${targetModel})` : '';
      if (!res.ok) {
        return { success: false, message: `Gemini error (${res.status}): ${res.statusText || 'Request failed'}` };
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
      const res = await fetchWithTimeout(`${ep}/api/tags`, {}, 6000);
      if (!res.ok) {
        return { success: false, message: `Ollama error (${res.status}): ${res.statusText || 'Request failed'}` };
      }
      const data = await res.json();
      const installedModels = (data.models || []).map((m) => m.name || m.model || '');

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
          const cleanHybridGroqKey = typeof hybridGroqKey === 'string' ? hybridGroqKey.trim() : '';
          if (cleanHybridGroqKey) {
            try {
              const groqRes = await fetchWithTimeout('https://api.groq.com/openai/v1/models', {
                headers: { 'Authorization': `Bearer ${cleanHybridGroqKey}` }
              }, 6000);
              if (!groqRes.ok) {
                return {
                  success: false,
                  message: `Ollama Online ("${targetModel}" ready), but Hybrid Groq key failed: ${groqRes.statusText || groqRes.status}`
                };
              }
              return {
                success: true,
                message: `Ollama Online! Model "${targetModel}" & Hybrid Groq Stage 2 verified.`
              };
            } catch (groqErr) {
              return {
                success: false,
                message: `Ollama Online ("${targetModel}" ready), but Hybrid Groq check failed: ${formatUpstreamError(groqErr.message)}`
              };
            }
          }
          const cleanHybridGeminiKey = typeof hybridGeminiKey === 'string' ? hybridGeminiKey.trim() : '';
          if (cleanHybridGeminiKey) {
            try {
              const gemRes = await fetchWithTimeout('https://generativelanguage.googleapis.com/v1beta/models', {
                headers: { 'x-goog-api-key': cleanHybridGeminiKey }
              }, 6000);
              if (!gemRes.ok) {
                return {
                  success: false,
                  message: `Ollama Online ("${targetModel}" ready), but Hybrid Gemini key failed: ${gemRes.statusText || gemRes.status}`
                };
              }
              return {
                success: true,
                message: `Ollama Online! Model "${targetModel}" & Hybrid Gemini Stage 2 verified.`
              };
            } catch (gemErr) {
              return {
                success: false,
                message: `Ollama Online ("${targetModel}" ready), but Hybrid Gemini check failed: ${formatUpstreamError(gemErr.message)}`
              };
            }
          }
          return {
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

      return {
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
