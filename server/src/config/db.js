import mongoose from 'mongoose'

export async function connectDB() {
  const uri = process.env.MONGODB_URI

  if (!uri) {
    throw new Error('Missing MONGODB_URI')
  }

  mongoose.connection.on('disconnected', () => {
    console.log('MongoDB disconnected')
  })

  mongoose.connection.on('error', (error) => {
    console.error('MongoDB connection error:', error.name)
  })

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 10000,
    socketTimeoutMS: 45000
  })

  return mongoose.connection
}

export async function closeDB() {
  await mongoose.disconnect()
}