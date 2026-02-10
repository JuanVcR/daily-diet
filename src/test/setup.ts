import 'dotenv/config'

// Important: define the environment BEFORE loading any app/env modules in tests.
process.env.NODE_ENV = 'test'

const dotenv = await import('dotenv')
dotenv.config({ path: '.env.test', override: true })
