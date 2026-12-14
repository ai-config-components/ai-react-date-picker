import { parseConfig } from '../../src/engine/parse-config'

describe('parseConfig', () => {
  it('returns the object for valid JSON', () => {
    expect(parseConfig('{ "inline": true, "monthsShown": 2 }')).toEqual({
      ok: true,
      config: { inline: true, monthsShown: 2 },
    })
  })

  it('accepts an empty object', () => {
    expect(parseConfig('  {}  ')).toEqual({ ok: true, config: {} })
  })

  it.each(['', '   \n  '])('rejects empty text %j', (text) => {
    expect(parseConfig(text)).toEqual({
      ok: false,
      error: 'The config is empty. Use {} for no settings.',
    })
  })

  it('reports invalid JSON', () => {
    const result = parseConfig('{ "inline": true, }')
    expect(result.ok).toBe(false)
    expect(!result.ok && result.error).toMatch(/^Not valid JSON: /)
  })

  it.each(['[]', '"text"', '42', 'null', 'true'])('rejects non-object JSON %s', (text) => {
    expect(parseConfig(text)).toEqual({
      ok: false,
      error: 'The config must be a JSON object, such as { "inline": true }.',
    })
  })
})
