// HTTP timeout, AbortError, URL/model validation, error redaction, and JSON extraction utilities
import { DEFAULT_GEMINI_MODEL } from './constants.js';

const GEMINI_MODEL_ID_RE = /^[a-zA-Z0-9._-]+$/;
const CLOUD_MODEL_ID_RE = /^[a-zA-Z0-9._/-]+$/;

/**
 * Validates and normalizes an Ollama server endpoint URL.
 * Allows only http:/https: loopback origins (localhost or 127.0.0.1) without embedded credentials.
 */
export function validateOllamaEndpoint(rawEndpoint) {
  const candidate = String(rawEndpoint || 'http://localhost:11434').trim();
  let parsed;
  try {
    parsed = new URL(candidate);
  } catch {
    throw new Error('Invalid Ollama endpoint URL. Use a valid http:// or https:// URL.');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(`Unsupported Ollama endpoint scheme "${parsed.protocol}". Use http:// or https://.`);
  }
  if (parsed.username || parsed.password) {
    throw new Error('Ollama endpoint URL must not include embedded credentials.');
  }
  if (parsed.hostname !== 'localhost' && parsed.hostname !== '127.0.0.1') {
    throw new Error('Ollama endpoint must use localhost or 127.0.0.1 (non-loopback hosts are blocked by CSP).');
  }
  const cleanPath = parsed.pathname.replace(/\/+$/, '');
  return `${parsed.origin}${cleanPath}`;
}

/**
 * Validates and URL-encodes a Gemini model identifier for safe URL path interpolation.
 */
export function sanitizeGeminiModelId(rawModel) {
  const stripped = String(rawModel || DEFAULT_GEMINI_MODEL).trim().replace(/^models\//, '');
  if (!stripped || !GEMINI_MODEL_ID_RE.test(stripped)) {
    return DEFAULT_GEMINI_MODEL;
  }
  return encodeURIComponent(stripped);
}

/**
 * Validates a user-configured cloud model ID (e.g. Groq "openai/gpt-oss-120b" or Gemini "gemini-3.8-flash").
 */
export function sanitizeCloudModelId(rawModel, fallback = '') {
  const trimmed = String(rawModel || '').trim();
  if (!trimmed || trimmed.length > 120 || !CLOUD_MODEL_ID_RE.test(trimmed) || trimmed.includes('..')) {
    return fallback;
  }
  return trimmed;
}

/**
 * Redacts API-key-like tokens and extracts a concise upstream error message for UI/logs.
 */
export function formatUpstreamError(rawText, status = 0, statusText = '') {
  let message = '';
  const trimmed = String(rawText || '').trim();
  if (trimmed) {
    try {
      const parsed = JSON.parse(trimmed);
      if (typeof parsed?.error?.message === 'string') {
        message = parsed.error.message;
      } else if (typeof parsed?.error === 'string') {
        message = parsed.error;
      } else if (typeof parsed?.message === 'string') {
        message = parsed.message;
      }
    } catch {
      message = trimmed;
    }
  }
  if (!message) {
    message = statusText || (status ? `HTTP ${status}` : 'Unknown upstream error');
  }
  const redacted = message
    .replace(/\bgsk_[A-Za-z0-9_-]{8,}\b/g, '[REDACTED]')
    .replace(/\bAIza[0-9A-Za-z_-]{8,}\b/g, '[REDACTED]')
    .replace(/([?&]key=)[^&\s]+/gi, '$1[REDACTED]')
    .replace(/\s+/g, ' ')
    .trim();
  return redacted.length > 180 ? `${redacted.slice(0, 177)}...` : redacted;
}

export function createAbortError(message = 'Request cancelled') {
  const err = new Error(message);
  err.name = 'AbortError';
  err.isAborted = true;
  return err;
}

export function isAbortError(err) {
  return Boolean(err && (err.isAborted || err.name === 'AbortError'));
}

export function isCloudAuthError(err) {
  return /\b(?:HTTP |failed \()(?:401|403)\b/i.test(String(err?.message || ''));
}

export async function readCloudResponse(res) {
  if (!res.ok) {
    return {
      ok: false,
      status: res.status,
      statusText: res.statusText,
      bodyText: await res.text()
    };
  }
  return {
    ok: true,
    status: res.status,
    statusText: res.statusText,
    data: await res.json()
  };
}

export async function fetchWithTimeout(url, options = {}, timeoutMs = 20000, readBody = null) {
  const externalSignal = options.signal || null;
  if (externalSignal?.aborted) {
    throw createAbortError();
  }

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  let timer = null;
  let cancelledByCaller = false;
  let timedOut = false;
  let onExternalAbort = null;

  let guardPromise = null;
  if (controller || externalSignal) {
    guardPromise = new Promise((_, reject) => {
      if (controller) {
        timer = setTimeout(() => {
          timedOut = true;
          controller.abort();
          const timeoutErr = new Error(`Request timed out after ${Math.round(timeoutMs / 1000)}s`);
          timeoutErr.isTimeout = true;
          reject(timeoutErr);
        }, timeoutMs);
      }
      if (externalSignal && typeof externalSignal.addEventListener === 'function') {
        onExternalAbort = () => {
          cancelledByCaller = true;
          controller?.abort();
          reject(createAbortError());
        };
        externalSignal.addEventListener('abort', onExternalAbort, { once: true });
      }
    });
    guardPromise.catch(() => {});
  }

  try {
    const work = (async () => {
      const res = await fetch(url, {
        ...options,
        signal: controller ? controller.signal : externalSignal || undefined
      });
      if (typeof readBody === 'function') {
        return await readBody(res);
      }
      return res;
    })();
    work.catch(() => {});
    return guardPromise ? await Promise.race([work, guardPromise]) : await work;
  } catch (err) {
    if (cancelledByCaller || externalSignal?.aborted) {
      throw createAbortError();
    }
    if (timedOut || err?.name === 'AbortError' || err?.isTimeout) {
      const timeoutErr = new Error(`Request timed out after ${Math.round(timeoutMs / 1000)}s`);
      timeoutErr.isTimeout = true;
      throw timeoutErr;
    }
    throw err;
  } finally {
    if (timer) clearTimeout(timer);
    if (externalSignal && onExternalAbort && typeof externalSignal.removeEventListener === 'function') {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
  }
}

export function parseJsonResponse(rawText) {
  if (typeof rawText === 'object' && rawText !== null) return rawText;
  if (typeof rawText !== 'string' || !rawText.trim()) return null;

  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    let idx = cleaned.indexOf('{');
    while (idx !== -1) {
      let depth = 0;
      let inString = false;
      let escaped = false;
      let closed = false;
      for (let i = idx; i < cleaned.length; i++) {
        const ch = cleaned[i];
        if (escaped) {
          escaped = false;
          continue;
        }
        if (ch === '\\') {
          escaped = true;
          continue;
        }
        if (ch === '"') {
          inString = !inString;
          continue;
        }
        if (!inString) {
          if (ch === '{') depth++;
          else if (ch === '}') {
            depth--;
            if (depth === 0) {
              try {
                return JSON.parse(cleaned.slice(idx, i + 1));
              } catch {
                closed = true;
                break;
              }
            }
          }
        }
      }
      idx = closed ? cleaned.indexOf('{', idx + 1) : -1;
    }
    return null;
  }
}
