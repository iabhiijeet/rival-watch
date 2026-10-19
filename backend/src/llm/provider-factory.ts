import type { BaseChatModel } from '@langchain/core/language_models/chat_models';
import { ChatMistralAI } from '@langchain/mistralai';
import { ChatOpenAI } from '@langchain/openai';
import type { LlmProvider } from '@rivalwatch/shared';

import type { ApiConfig } from '../config/env.js';
import { AppError } from '../utils/app-error.js';

export function createChatModel(
  config: ApiConfig,
  provider: LlmProvider = config.LLM_PROVIDER,
): BaseChatModel {
  const key = provider === 'mistral' ? config.MISTRAL_API_KEY : config.NVIDIA_API_KEY;
  if (!key)
    throw new AppError(`The ${provider} provider is not configured`, 503, 'LLM_NOT_CONFIGURED');
  if (provider === 'mistral') {
    return new ChatMistralAI({
      apiKey: key,
      model: config.MISTRAL_MODEL,
      temperature: 0,
      maxRetries: 0,
    });
  }
  return new ChatOpenAI({
    apiKey: key,
    model: config.NVIDIA_MODEL,
    temperature: 0,
    maxRetries: 0,
    timeout: config.LLM_TIMEOUT_MS,
    configuration: { baseURL: config.NVIDIA_BASE_URL },
  });
}
