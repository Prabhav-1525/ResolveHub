import { randomBytes } from 'node:crypto'
import express from 'express'
import jwt from 'jsonwebtoken'
import request from 'supertest'

import {
  afterEach,
  expect,
  it,
  vi
} from 'vitest'

import User from '../src/models/User.js'

import {
  getMe
} from '../src/controllers/authController.js'

import {
  authenticate,
  authorize
} from '../src/middleware/authMiddleware.js'

import {
  errorHandler
} from '../src/middleware/errorMiddleware.js'

// Create isolated test application
const app = express()

app.get('/me', authenticate, getMe)

app.get(
  '/admin',
  authenticate,
  authorize('admin'),
  getMe
)

app.use(errorHandler)

// Test-only JWT configuration
const secret = randomBytes(32).toString('hex')

const id = '507f1f77bcf86cd799439011'

// Create mock users and tokens
function setup(
  role = 'user',
  isActive = true,
  expiresIn = '5m'
) {
  vi.stubEnv('JWT_SECRET', secret)

  const user = {
    id,
    role,
    isActive,
    passwordHash: 'hidden'
  }

  vi.spyOn(User, 'findById')
    .mockResolvedValue(user)

  return jwt.sign(
    { sub: id },
    secret,
    {
      expiresIn,
      algorithm: 'HS256'
    }
  )
}

// Restore mocks after every test
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
})

// Test 1
it('rejects missing tokens', async () => {
  await request(app)
    .get('/me')
    .expect(401)
})

// Test 2
it('rejects expired tokens before querying MongoDB',
  async () => {
    const token = setup('user', true, -60)

    await request(app)
      .get('/me')
      .auth(token, { type: 'bearer' })
      .expect(401)

    expect(User.findById).not.toHaveBeenCalled()
  }
)

// Test 3
it('rejects inactive accounts', async () => {
  const token = setup('user', false)

  await request(app)
    .get('/me')
    .auth(token, { type: 'bearer' })
    .expect(401)
})

// Test 4
it('returns a safe profile', async () => {
  const token = setup()

  const res = await request(app)
    .get('/me')
    .auth(token, { type: 'bearer' })
    .expect(200)

  expect(res.body.user.id).toBe(id)

  expect(res.body.user)
    .not.toHaveProperty('passwordHash')
})

// Test 5
it('blocks regular users from admin routes',
  async () => {
    const token = setup()

    await request(app)
      .get('/admin')
      .auth(token, { type: 'bearer' })
      .expect(403)
  }
)

// Test 6
it('allows admins', async () => {
  const token = setup('admin')

  await request(app)
    .get('/admin')
    .auth(token, { type: 'bearer' })
    .expect(200)
})