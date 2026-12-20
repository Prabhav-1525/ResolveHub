// Local Postman fixture. Never load .env or connect to the application's database.
import { randomBytes } from 'node:crypto'
import { createServer } from 'node:http'
import { once } from 'node:events'
import bcrypt from 'bcryptjs'
import mongoose from 'mongoose'
import { MongoMemoryReplSet } from 'mongodb-memory-server'
import User from '../src/models/User.js'

process.env.NODE_ENV = 'test'
process.env.JWT_SECRET = randomBytes(32).toString('hex')
process.env.JWT_EXPIRES_IN = '30m'
const { default: app } = await import('../src/app.js')

const server = createServer(app)
// On Windows Ctrl+C can also reach mongod before the driver sends shutdown.
const spawn = process.platform === 'win32' ? { detached: true, windowsHide: true } : {}
const replica = await MongoMemoryReplSet.create({ replSet: { count: 1, spawn } })
let stopping = false

async function stop() {
  if (stopping) return
  stopping = true
  process.stdin.pause()
  if (server.listening) {
    server.close()
    await once(server, 'close')
  }
  try {
    await mongoose.disconnect()
  } finally {
    await replica.stop()
  }
}

try {
  await mongoose.connect(replica.getUri('resolvehub_postman'))
  await Promise.all(Object.values(mongoose.models).map(model => model.init()))

  // Public sample data used only in this disposable replica set.
  const passwordHash = await bcrypt.hash('DisposableFixture48!', 10)
  const accounts = [
    ['owner', 'user'], ['other', 'user'], ['agent', 'agent'], ['admin', 'admin']
  ]
  await User.insertMany(accounts.map(([name, role]) => ({
    name, role, email: name + '@resolvehub.test', passwordHash
  })))

  server.listen(5051, '127.0.0.1')
  await once(server, 'listening')
  process.stdin.once('data', stop)
  process.once('SIGINT', stop)
  process.once('SIGTERM', stop)
  console.log('Postman ready on http://127.0.0.1:5051/api/health')
  console.log('Temporary MongoDB replica set. Press Enter to stop and discard test data.')
} catch (error) {
  await stop()
  throw error
}
