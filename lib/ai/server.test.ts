import { afterEach, describe, expect, it, vi } from 'vitest'
import Anthropic from '@anthropic-ai/sdk'
import { aiErrorResponse, getAiAvailability, isOutOfCreditsError, resetAiAvailability } from './server'

afterEach(() => {
  vi.unstubAllEnvs()
  resetAiAvailability()
})

describe('isOutOfCreditsError', () => {
  it('reconhece a mensagem de saldo insuficiente da API', () => {
    expect(
      isOutOfCreditsError(400, 'Your credit balance is too low to access the Anthropic API. Please go to Plans & Billing'),
    ).toBe(true)
  })
  it('não confunde outros erros 400', () => {
    expect(isOutOfCreditsError(400, 'max_tokens: must be positive')).toBe(false)
    expect(isOutOfCreditsError(500, 'credit balance')).toBe(false)
    expect(isOutOfCreditsError(400, undefined)).toBe(false)
  })
})

describe('getAiAvailability', () => {
  it('sem chave, fica indisponível por falta de configuração', () => {
    vi.stubEnv('ANTHROPIC_API_KEY', '')
    expect(getAiAvailability()).toEqual({ available: false, reason: 'not_configured' })
  })

  it('depois de um erro de crédito, fica indisponível por um tempo e depois volta', async () => {
    vi.stubEnv('ANTHROPIC_API_KEY', 'chave-de-teste')
    expect(getAiAvailability()).toEqual({ available: true })

    const error = new Anthropic.BadRequestError(
      400,
      { type: 'error', error: { type: 'invalid_request_error', message: 'Your credit balance is too low' } },
      'Your credit balance is too low to access the Anthropic API.',
      new Headers(),
    )
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const response = aiErrorResponse(error, 'teste')
    expect(response.status).toBe(503)
    expect(await response.json()).toEqual({ error: 'unavailable', reason: 'no_credit' })

    expect(getAiAvailability()).toEqual({ available: false, reason: 'no_credit' })
    expect(getAiAvailability(Date.now() + 11 * 60_000)).toEqual({ available: true })
  })
})
