// Initial settings loader & migration helper (keeps App.jsx lean)
import { DEFAULT_OLLAMA_MODEL } from '../services/llmDirector';
import {
  safeGetItem,
  safeSetItem,
  safeRemoveItem,
  safeGetSessionItem,
  safeSetSessionItem,
  safeRemoveSessionItem
} from './safeStorage';

function readClampedNumber(key, fallback, min, max) {
  const raw = safeGetItem(key);
  if (raw === null || raw === '') return fallback;
  const parsed = parseFloat(raw);
  return Number.isFinite(parsed) ? Math.max(min, Math.min(max, parsed)) : fallback;
}

export function loadInitialSettings() {
  const VALID_PROVIDERS = new Set(['ollama_weak', 'groq', 'gemini']);
  let savedProvider = safeGetItem('genie_provider');
  const migratedFromStrong = savedProvider === 'ollama_strong';
  if (!savedProvider || migratedFromStrong || !VALID_PROVIDERS.has(savedProvider)) {
    savedProvider = 'groq';
    safeSetItem('genie_provider', 'groq');
  }

  const migratedModelsV2 = safeGetItem('genie_model_migrated_v2') === 'true';
  const LEGACY_MODELS = new Set(['llama3.3', 'llama3.2', 'qwen2.5:7b', 'llama3.2:3b']);
  const envWeakModel = (import.meta.env?.VITE_OLLAMA_WEAK_MODEL || '').trim();
  let weakModel = safeGetItem('genie_ollamaWeakModel');
  if (!weakModel || (!migratedModelsV2 && LEGACY_MODELS.has(weakModel))) {
    weakModel = envWeakModel || DEFAULT_OLLAMA_MODEL;
    safeSetItem('genie_ollamaWeakModel', weakModel);
  }
  if (!migratedModelsV2) {
    safeSetItem('genie_model_migrated_v2', 'true');
  }

  const rememberApiKeys = safeGetItem('genie_rememberApiKeys') === 'true';
  const rawStage2Mode = safeGetItem('genie_ollamaStage2Mode');
  let savedStage2Mode = (rawStage2Mode === 'hybrid_groq' || rawStage2Mode === 'hybrid_gemini') ? rawStage2Mode : 'dual_local';
  const rawStage2Provider = safeGetItem('genie_stage2Provider');
  const VALID_STAGE2 = new Set(['ollama_weak', 'groq', 'gemini']);
  const savedStage2Provider = VALID_STAGE2.has(rawStage2Provider)
    ? rawStage2Provider
    : savedProvider === 'groq'
    ? 'groq'
    : savedProvider === 'gemini'
    ? 'gemini'
    : savedStage2Mode === 'hybrid_groq'
    ? 'groq'
    : savedStage2Mode === 'hybrid_gemini'
    ? 'gemini'
    : 'ollama_weak';

  if (migratedFromStrong && !VALID_STAGE2.has(rawStage2Provider)) {
    savedStage2Mode = savedStage2Provider === 'groq' ? 'hybrid_groq' : savedStage2Provider === 'gemini' ? 'hybrid_gemini' : 'dual_local';
    safeSetItem('genie_ollamaStage2Mode', savedStage2Mode);
  }

  // Load keys from sessionStorage first; fall back to localStorage when opted in (or legacy migration)
  const legacySharedKey = safeGetItem('genie_apiKey') || '';
  const storedGroqKey = safeGetItem('genie_groqApiKey') || '';
  const storedGeminiKey = safeGetItem('genie_geminiApiKey') || '';
  const savedGroqKey =
    safeGetSessionItem('genie_groqApiKey') ||
    storedGroqKey ||
    (legacySharedKey.startsWith('gsk_') ? legacySharedKey : '') ||
    '';
  const savedGeminiKey =
    safeGetSessionItem('genie_geminiApiKey') ||
    storedGeminiKey ||
    (legacySharedKey.startsWith('AIza') ? legacySharedKey : '') ||
    '';

  if (savedGroqKey) safeSetSessionItem('genie_groqApiKey', savedGroqKey);
  else safeRemoveSessionItem('genie_groqApiKey');
  if (savedGeminiKey) safeSetSessionItem('genie_geminiApiKey', savedGeminiKey);
  else safeRemoveSessionItem('genie_geminiApiKey');
  if (legacySharedKey) safeRemoveItem('genie_apiKey');
  if (rememberApiKeys) {
    if (savedGroqKey) safeSetItem('genie_groqApiKey', savedGroqKey);
    if (savedGeminiKey) safeSetItem('genie_geminiApiKey', savedGeminiKey);
  } else {
    if (storedGroqKey) safeRemoveItem('genie_groqApiKey');
    if (storedGeminiKey) safeRemoveItem('genie_geminiApiKey');
  }

  return {
    masterVolume: readClampedNumber('genie_masterVolume', 0.7, 0, 1),
    sfxVolume: readClampedNumber('genie_sfxVolume', 0.8, 0, 1),
    ambientVolume: readClampedNumber('genie_ambientVolume', 0.3, 0, 1),
    isMuted: safeGetItem('genie_isMuted') === 'true',
    rememberApiKeys,
    provider: savedProvider,
    credentials: {
      apiKey: savedProvider === 'gemini' ? savedGeminiKey : savedProvider === 'groq' ? savedGroqKey : '',
      geminiApiKey: savedGeminiKey,
      groqApiKey: savedGroqKey,
      groqModel: safeGetItem('genie_groqModel') || '',
      geminiModel: safeGetItem('genie_geminiModel') || '',
      endpoint: safeGetItem('genie_endpoint') || import.meta.env?.VITE_OLLAMA_ENDPOINT || 'http://localhost:11434',
      model: safeGetItem('genie_model') || '',
      ollamaWeakModel: weakModel,
      ollamaStage2Mode: savedStage2Mode,
      stage2Provider: savedStage2Provider
    }
  };
}
