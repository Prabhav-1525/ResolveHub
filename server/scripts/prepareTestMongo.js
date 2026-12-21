import { MongoBinary } from 'mongodb-memory-server'

// Fetch a missing binary once, before Vitest starts the timed setup hooks.
console.log('Preparing the test database executable. The first download may take a few minutes.')
await MongoBinary.getPath()
