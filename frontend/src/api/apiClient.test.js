import { describe, expect, it } from 'vitest'
import apiClient from './apiClient'

describe('apiClient', () => {
  it('uses the configured Vite API base URL', () => {
    expect(apiClient.defaults.baseURL).toBe(import.meta.env.VITE_API_BASE_URL)
  })
})
