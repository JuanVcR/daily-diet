import setupKnex, { type Knex } from 'knex'
import { env } from './env/index.js'

const config: Knex.Config = {
  client: 'sqlite3',
  connection: {
    filename: env.DATABASE_URL,
  },
  useNullAsDefault: true,
  migrations: {
    directory: './db/migrations',
    loadExtensions: ['.js'],
  },
}

export const db = setupKnex(config)
