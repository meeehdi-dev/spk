import { beforeEach, describe, expect, it, vi } from 'vitest'

import { stubNitro } from '~~/tests/fixtures/nitro'

const get = vi.hoisted(() => vi.fn())

let handler: (event: never) => unknown
let headers: Record<string, string>
let status: number | undefined
let responseHeaders: Record<string, string>

beforeEach(async () => {
  vi.resetModules()
  get.mockReset()
  headers = { host: 'localhost:3000' }
  status = undefined
  responseHeaders = {}
  stubNitro({
    getRequestHeader: (_: unknown, name: string) => headers[name],
    setResponseHeader: (_: unknown, name: string, value: string) => (responseHeaders[name] = value),
    setResponseStatus: (_: unknown, code: number) => (status = code),
    useDb: () => ({ $client: { prepare: () => ({ get }) } }),
  })
  handler = (await import('~~/server/api/health/db.get')).default as typeof handler
})

describe('GET /api/health/db', () => {
  it('answers ok for a local request', () => {
    expect(handler({} as never)).toEqual({ status: 'ok' })
    expect(status).toBeUndefined()
    expect(responseHeaders['Cache-Control']).toBe('no-store')
  })

  it.each(['127.0.0.1:3000', 'localhost'])('answers ok for host %s', host => {
    headers = { host }
    expect(handler({} as never)).toEqual({ status: 'ok' })
  })

  it('answers 503 without details when the database throws', () => {
    get.mockImplementation(() => {
      throw new Error('disk I/O error')
    })
    expect(handler({} as never)).toEqual({ status: 'error' })
    expect(status).toBe(503)
  })

  it('answers 404 to proxied or non-local requests', () => {
    for (const h of <Record<string, string>[]>[
      { host: 'localhost:3000', 'x-forwarded-for': '1.2.3.4' },
      { host: 'spk.example.com' },
      { host: 'localhost.evil.com' },
      {},
    ]) {
      headers = h
      expect(() => handler({} as never)).toThrow(expect.objectContaining({ statusCode: 404 }))
    }
    expect(get).not.toHaveBeenCalled()
  })
})
