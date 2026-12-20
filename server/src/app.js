import express from 'express'
import helmet from 'helmet'
import cors from 'cors'

import healthRoutes from './routes/healthRoutes.js'

import {
  notFound,
  errorHandler
} from './middleware/errorMiddleware.js'

const app = express()

// Security headers
app.use(helmet())

// Cross-origin configuration
app.use(
  cors({
    origin: process.env.CLIENT_URL || false
  })
)

// Request body parsing
app.use(express.json({ limit: '1mb' }))

app.use(
  express.urlencoded({
    extended: true,
    limit: '1mb'
  })
)

// API routes
app.use('/api/health', healthRoutes)

// Handle unknown routes
app.use(notFound)

// Centralized error handling
app.use(errorHandler)

export default app