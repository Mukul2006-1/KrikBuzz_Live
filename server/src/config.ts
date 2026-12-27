export const config = {
  port: Number(process.env.PORT || 3000),
  nodeEnv: process.env.NODE_ENV || 'development',
  databaseUrl:
    process.env.DATABASE_URL || 'postgres://krikbuzz:krikbuzz@localhost:5432/krikbuzz',
  pgSslMode: process.env.PGSSLMODE || '',
  jwtSecret: process.env.JWT_SECRET || 'krikbuzz-dev-secret-change-in-prod',
  jwtExpiresInSeconds: Number(process.env.JWT_EXPIRES_IN_SECONDS || 60 * 60 * 24 * 7),
  adminEmail: (process.env.ADMIN_EMAIL || 'admin@krikbuzz.live').toLowerCase(),
  adminPassword: process.env.ADMIN_PASSWORD || 'Admin@12345',
  adminName: process.env.ADMIN_NAME || 'Krikbuzz Admin',
  simulatorEnabled: process.env.SIMULATOR_ENABLED !== 'false',
  simulatorIntervalMs: Math.max(500, Number(process.env.SIMULATOR_INTERVAL_MS || 2500)),
  redisUrl: process.env.REDIS_URL || '',
  geminiApiKey: process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-2.0-flash',
  groqApiKey: process.env.GROQ_API_KEY || '',
  groqModel: process.env.GROQ_MODEL || 'llama-3.1-8b-instant',
  openRouterApiKey: process.env.OPENROUTER_API_KEY || '',
  openRouterModel: process.env.OPENROUTER_MODEL || 'meta-llama/llama-3.1-8b-instruct:free',
};

export interface AiProviderStatus {
  provider: 'gemini' | 'groq' | 'openrouter' | 'fallback';
  model: string | null;
}

export function getAiProviderStatus(): AiProviderStatus {
  if (config.geminiApiKey) {
    return { provider: 'gemini', model: config.geminiModel };
  }
  if (config.groqApiKey) {
    return { provider: 'groq', model: config.groqModel };
  }
  if (config.openRouterApiKey) {
    return { provider: 'openrouter', model: config.openRouterModel };
  }
  return { provider: 'fallback', model: null };
}
