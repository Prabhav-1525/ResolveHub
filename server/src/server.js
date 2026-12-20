import 'dotenv/config'
import http from 'node:http'

import app from './app.js'
import { connectDB, closeDB } from './config/db.js'

let httpServer

// Validate environment configuration
function validateEnvironment() {
  if (!process.env.MONGODB_URI) {
    throw new Error('Missing MONGODB_URI')
  }

  if (!process.env.CLIENT_URL) {
    throw new Error('Missing CLIENT_URL')
  }

  if (!process.env.JWT_SECRET) {
    throw new Error('Missing JWT_SECRET')
  }

  const port = Number(process.env.PORT || 5000)

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('Invalid PORT configuration')
  }

  return port
}

// Graceful shutdown
async function shutdown(signal) {
  console.log(`${signal} received. Shutting down...`)

  if (httpServer) {
    await new Promise((resolve) => {
      httpServer.close(resolve)
    })
  }

  await closeDB()

  console.log('Server shutdown completed')
  process.exit(0)
}

// Start application
async function startServer() {
  try {
    const port = validateEnvironment()

    await connectDB()

    console.log('MongoDB connected successfully')

    httpServer = http.createServer(app)

    httpServer.on('error', async (error) => {
      console.error('HTTP server error:', error.code)
      await closeDB()
      process.exit(1)
    })

    httpServer.listen(port, () => {
      console.log(`ResolveHub server running on port ${port}`)
      console.log(`http://localhost:${port}/api/health`)
    })

    process.once('SIGINT', () => shutdown('SIGINT'))
    process.once('SIGTERM', () => shutdown('SIGTERM'))

  } catch (error) {
    if (error.message.startsWith('Missing ') ||
        error.message === 'Invalid PORT configuration') {
      console.error(error.message)
    } else {
      console.error('Server startup failed:', error.name)
    }

    process.exit(1)
  }
}

startServer()