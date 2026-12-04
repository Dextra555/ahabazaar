const { checkDatabaseConnection } = require('../../config/database')

async function getHealth(_req, res) {
  let databaseConnected = true

  try {
    await checkDatabaseConnection()
  } catch (error) {
    databaseConnected = false
    const errorType = error instanceof Error ? error.name : 'UnknownError'
    console.error(
      `[database] Health check failed (${errorType}); database is unavailable.`,
    )
  }

  const status = databaseConnected ? 'ok' : 'degraded'

  res.status(databaseConnected ? 200 : 503).json({
    status,
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    services: {
      database: databaseConnected ? 'connected' : 'disconnected',
    },
  })
}

module.exports = { getHealth }
