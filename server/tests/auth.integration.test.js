import { randomBytes } from 'node:crypto'
import { beforeAll, afterAll, it, expect, vi } from 'vitest'
import { MongoMemoryServer } from 'mongodb-memory-server'
import mongoose from 'mongoose'
import bcrypt from 'bcryptjs'
import request from 'supertest'
import app from '../src/app.js'
import User from '../src/models/User.js'

let db
const password = 'TestOnly123!'
const register = data => request(app).post('/api/auth/register').send(data)

beforeAll(async () => {
  vi.stubEnv('JWT_SECRET', randomBytes(32).toString('hex'))
  vi.stubEnv('JWT_EXPIRES_IN', '5m')
  db = await MongoMemoryServer.create()
  await mongoose.connect(db.getUri('resolvehub_test'))
  await User.init()
}, 120000)

afterAll(async () => {
  await mongoose.disconnect()
  await db?.stop()
  vi.unstubAllEnvs()
}, 30000)

it('stores a bcrypt hash and returns a safe user', async () => {
  const email = 'hash@example.com'
  const res = await register({ name: 'Demo', email, password }).expect(201)
  const user = await User.findOne({ email }).select('+passwordHash')
  expect(await bcrypt.compare(password, user.passwordHash)).toBe(true)
  expect(user.role).toBe('user')
  expect(res.body.user).not.toHaveProperty('passwordHash')
})

it('prevents duplicate emails regardless of case', async () => {
  const data = { name: 'Demo', email: 'demo@example.com', password }
  await register(data).expect(201)
  await register({ ...data, email: 'DEMO@example.com' }).expect(409)
  expect(await User.countDocuments({ email: data.email })).toBe(1)
})

it('rejects admin registration without creating a document', async () => {
  const email = 'blocked@example.com'
  await register({ name: 'Demo', email, password, role: 'admin' }).expect(400)
  expect(await User.exists({ email })).toBeNull()
})

it('logs in and blocks the same token after account deactivation', async () => {
  const email = 'agent@example.com'
  const passwordHash = await bcrypt.hash(password, 4)
  const user = await User.create({ name: 'Agent', email, passwordHash, role: 'agent' })
  const login = await request(app).post('/api/auth/login')
    .send({ email, password }).expect(200)
  const me = () => request(app).get('/api/auth/me')
    .auth(login.body.token, { type: 'bearer' })
  const profile = await me().expect(200)
  expect(profile.body.user).toMatchObject({ id: user.id, role: 'agent' })
  await User.updateOne({ _id: user.id }, { isActive: false })
  await me().expect(401)
})
