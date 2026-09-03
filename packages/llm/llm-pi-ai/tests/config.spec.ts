import { describe, expect, it } from 'vitest'
import { assertServiceable, Config, resolveProfiles, resolveProviderDefaults } from '../src/config.ts'

/** Validate one hand-declared route, with the caller's fields layered onto it. */
const routeWith = (profile: Record<string, unknown>): (() => unknown) =>
  () => Config({
    providers: {
      'acme-gateway': {
        api: 'openai-completions',
        baseURL: 'https://acme.test',
        models: [{ id: 'm' }],
        ...profile,
      },
    },
  })

/** Validate that route with the caller's fields on its single model entry. */
const configWith = (model: Record<string, unknown>): (() => unknown) =>
  routeWith({ models: [{ id: 'm', ...model }] })

describe('reasoning schema boundary', () => {
  it('rejects a level pi-ai does not know at the write that produced it', () => {
    expect(configWith({ reasoningEfforts: { ultra: 'x' } })).toThrow(/"off"/)
    expect(configWith({ reasoningEfforts: { high: 42 } })).toThrow()
  })

  it('keeps false distinguishable from an absent declaration', () => {
    type Materialized = { providers: Record<string, { models?: { reasoningEfforts?: unknown }[] }> }
    const withFalse = configWith({ reasoningEfforts: false })() as Materialized
    expect(withFalse.providers['acme-gateway']?.models?.[0]?.reasoningEfforts).toBe(false)
    const absent = configWith({})() as Materialized
    expect(absent.providers['acme-gateway']?.models?.[0]?.reasoningEfforts).toBeUndefined()
  })

  it('rejects a thinking format outside the offered set', () => {
    expect(configWith({ compat: { thinkingFormat: 'quantum' } })).toThrow(/expected/)
  })
})

describe('modality schema boundary', () => {
  it('rejects a modality pi-ai does not know, at either level', () => {
    expect(configWith({ input: ['audio'] })).toThrow(/expected/)
    expect(routeWith({ defaultInput: ['text', 'audio'] })).toThrow(/expected/)
  })

  it('refuses a route whose models could accept nothing', () => {
    // The pair the settings seam runs: the schema accepts the empty list as
    // well-typed, and the namespace validator is what refuses it. Asserting
    // only the schema would report this route as writable.
    expect(routeWith({ defaultInput: [] })).not.toThrow()
    expect(() => { assertServiceable(routeWith({ defaultInput: [] })() as Config) })
      .toThrow(/defaultInput must name at least one modality/)
  })

  type Materialized = {
    providers: Record<string, { defaultInput?: unknown; models?: { input?: unknown }[] }>
  }

  it('materializes an absent entry list as empty and an absent route list as text', () => {
    // The empty-list inheritance rule exists because of exactly this: an entry
    // that declares nothing reaches resolution as `[]`, not as `undefined`.
    const absent = configWith({})() as Materialized
    expect(absent.providers['acme-gateway']?.models?.[0]?.input).toEqual([])
    expect(absent.providers['acme-gateway']?.defaultInput).toEqual(['text'])
  })
})

describe('inactive provider defaults', () => {
  const template = {
    displayName: 'Acme Router',
    apiKeyEnv: 'ACME_ROUTER_API_KEY',
    api: 'openai-completions',
    baseURL: 'https://router.acme.test/v1',
    models: [{ id: 'acme/free', name: 'Acme Free' }],
  }

  it('validates a template without activating its route', () => {
    const config = Config({ providerDefaults: { 'acme-router': template } })

    expect(() => { assertServiceable(config) }).not.toThrow()
    expect(resolveProviderDefaults(config.providerDefaults).get('acme-router')).toMatchObject({
      displayName: 'Acme Router',
      baseURL: 'https://router.acme.test/v1',
    })
    expect(resolveProfiles(config.providers, config.providerDefaults)).toEqual(new Map())
  })

  it('layers an active profile over its matching template', () => {
    const config = Config({
      providerDefaults: { 'acme-router': template },
      providers: { 'acme-router': { displayName: 'My Router' } },
    })
    const profile = resolveProfiles(config.providers, config.providerDefaults).get('acme-router')

    expect(profile).toMatchObject({
      displayName: 'My Router',
      baseURL: 'https://router.acme.test/v1',
    })
    expect(profile?.piProvider.getModels()).toMatchObject([{ id: 'acme/free', name: 'Acme Free' }])
  })

  it('refuses an unserviceable template even while it is inactive', () => {
    const config = Config({ providerDefaults: { incomplete: {} } })
    expect(() => { assertServiceable(config) }).toThrow(/resolves no models/)
  })
})
