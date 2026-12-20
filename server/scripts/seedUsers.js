import bcrypt from 'bcryptjs'

import User from '../src/models/User.js'

import {
  connectDB,
  closeDB
} from '../src/config/db.js'

import {
  registerSchema
} from '../src/validators/authValidator.js'

async function seed() {
  const {
    MONGODB_URI,
    ADMIN_PASSWORD,
    AGENT_PASSWORD
  } = process.env

  // Verify target database
  if (
    !MONGODB_URI ||
    new URL(MONGODB_URI).pathname !== '/resolvehub'
  ) {
    console.error('Check that MONGODB_URI selects /resolvehub')
    process.exitCode = 1
    return
  }

  // Validate seed passwords
  if (
    !ADMIN_PASSWORD ||
    !AGENT_PASSWORD ||
    ADMIN_PASSWORD === AGENT_PASSWORD
  ) {
    console.error('Two different seed passwords are required')
    process.exitCode = 1
    return
  }

  // Define initial accounts
  const accounts = [
    {
      role: 'admin',
      name: 'ResolveHub Admin',
      password: ADMIN_PASSWORD
    },
    {
      role: 'agent',
      name: 'Support Agent',
      password: AGENT_PASSWORD
    }
  ].map(({ role, name, password }) => ({
    role,
    ...registerSchema.parse({
      name,
      email: role + '@example.com',
      password
    })
  }))

  // Connect to MongoDB
  await connectDB()

  // Ensure database indexes are ready
  await User.init()

  const pending = []

  // Check existing accounts
  for (const account of accounts) {
    const user = await User.findOne({
      email: account.email
    }).select('+passwordHash')

    if (!user) {
      pending.push(account)
      continue
    }

    if (
      user.role !== account.role ||
      !user.isActive ||
      !(await bcrypt.compare(
        account.password,
        user.passwordHash
      ))
    ) {
      console.error(
        'Existing account conflict:',
        account.email
      )

      process.exitCode = 1
      return
    }

    console.log('Verified, unchanged:', user.email)
  }

  // Create missing accounts
  for (const { password, ...profile } of pending) {
    const passwordHash = await bcrypt.hash(
      password,
      12
    )

    await User.create({
      ...profile,
      passwordHash
    })

    console.log(
      'Created:',
      profile.email,
      profile.role
    )
  }
}

// Execute seed script
try {
  await seed()
} catch (error) {
  console.error(
    'Seed execution failed:',
    error.name,
    error.code ?? ''
  )

  process.exitCode = 1
} finally {
  await closeDB()
}