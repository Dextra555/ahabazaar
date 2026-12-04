const dotenv = require('dotenv')

dotenv.config()

const databaseUrl = process.env.DATABASE_URL

if (!databaseUrl) {
  throw new Error('DATABASE_URL is required.')
}

let parsedDatabaseUrl

try {
  parsedDatabaseUrl = new URL(databaseUrl)
} catch {
  throw new Error('DATABASE_URL must be a valid MySQL connection URL.')
}

if (
  parsedDatabaseUrl.protocol !== 'mysql:' ||
  !parsedDatabaseUrl.hostname ||
  parsedDatabaseUrl.pathname.length < 2
) {
  throw new Error('DATABASE_URL must be a valid MySQL connection URL.')
}

const port = Number(process.env.PORT || 3000)

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT must be an integer between 1 and 65535.')
}

const nodeEnv = process.env.NODE_ENV || 'development'

if (!['development', 'production', 'test'].includes(nodeEnv)) {
  throw new Error('NODE_ENV must be development, production, or test.')
}

const corsOrigins = (process.env.CORS_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean)
const adminJwtSecret = process.env.ADMIN_JWT_SECRET || null

if (adminJwtSecret && adminJwtSecret.length < 32) {
  throw new Error('ADMIN_JWT_SECRET must contain at least 32 characters.')
}

module.exports = Object.freeze({
  port,
  nodeEnv,
  corsOrigins,
  adminJwtSecret,
})
