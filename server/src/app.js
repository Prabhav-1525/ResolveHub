import express from 'express'
import helmet from 'helmet'
import cors from 'cors'

// Import API routes
import dashboardRoutes from './routes/dashboardRoutes.js'
import healthRoutes from './routes/healthRoutes.js'
import userRoutes from './routes/userRoutes.js'
import ticketRoutes from './routes/ticketRoutes.js'
import authRoutes from './routes/authRoutes.js'

// Import error middleware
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

// JSON request body parsing
app.use(express.json({ limit: '1mb' }))

// URL-encoded request body parsing
app.use(
  express.urlencoded({
    extended: true,
    limit: '1mb'
  })
)

// Health check routes
app.use('/api/health', healthRoutes)

// Authentication routes
app.use('/api/auth', authRoutes)

app.use('/api/users', userRoutes)

// Ticket routes
app.use('/api/tickets', ticketRoutes)

app.use('/api/dashboard', dashboardRoutes)

// Handle unknown routes
app.use(notFound)

// Centralized error handling
app.use(errorHandler)

export default app
