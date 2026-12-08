import { afterEach, beforeEach, vi } from 'vitest'

// Stub environment variables for every test of a file and restore them after.
export function useEnv(values: Record<string, string>) {
  beforeEach(() => {
    Object.entries(values).forEach(([key, value]) => vi.stubEnv(key, value))
  })

  afterEach(() => vi.unstubAllEnvs())
}

// a protected dashboard in a production build
export const protected_env = {
  NODE_ENV: 'production',
  PASSWORD: 'pass',
  API_SECRET: 's3cret',
  PASSWORD_PROTECTED: 'true',
}
