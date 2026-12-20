import { describe, expect, it } from 'vitest'
import request from 'supertest'
import app from '../src/app.js'

describe('Express error responses', () => {
  it('returns one JSON response for an unknown route', async () => {
    const res = await request(app).get('/api/does-not-exist')
    expect(res.status).toBe(404)
    expect(res.body).toEqual({ success: false, message: 'Route not found' })
  })

  it('handles invalid JSON without exposing a parser error', async () => {
    const res = await request(app).post('/api/tickets')
      .type('json').send('{"title":')
    expect(res.status).toBe(400)
    expect(res.body).toEqual({ success: false, message: 'Malformed JSON request body' })
  })

  it('rejects JSON bodies above the 1 MB limit before routing', async () => {
    const res = await request(app).post('/api/tickets')
      .send({ description: 'a'.repeat(1024 * 1024) })
    expect(res.status).toBe(413)
    expect(res.body).toEqual({ success: false, message: 'Request body too large' })
  })
})
