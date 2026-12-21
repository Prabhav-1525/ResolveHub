import assert from 'node:assert/strict'
import { test } from 'node:test'
import { auth, createClient } from '../src/services/api.js'

// An inert stand-in for the expected token format. No network calls are made.
const token = 'header.payload.signature'

test('rejects absent and malformed tokens before creating a private client', () => {
  for (const value of [null, undefined, '', 'null', {}, 'incomplete.token',
    'a.b.c.d', 'a..c', 'a.b.c ', 'a.b.c\n', 'a.b.c\r\nother']) {
    assert.equal(createClient(value, () => {}), null)
  }
})

test('sends the bearer header only through the private client', () => {
  const client = createClient(token, () => {})
  assert.equal(client.defaults.headers.Authorization, 'Bearer ' + token)
  assert.equal(auth.defaults.headers.Authorization, undefined)
  assert.equal(auth.defaults.headers.common.Authorization, undefined)
})

test('only a 401 expires the session and the caller still receives the error', async () => {
  let expired = 0
  const client = createClient(token, () => { expired += 1 })
  for (const status of [403, 500, 401]) {
    const error = Object.assign(new Error('Simulated HTTP response'), { response: { status } })
    await assert.rejects(client.get('/auth/me', { adapter: () => Promise.reject(error) }),
      reason => reason === error)
    assert.equal(expired, status === 401 ? 1 : 0)
  }
})
