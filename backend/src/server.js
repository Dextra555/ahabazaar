const { port } = require('./config/environment')
const app = require('./app')
const { prisma } = require('./config/database')

let hasStartedListening = false

const server = app.listen(port, () => {
  hasStartedListening = true
  console.log(`[server] Listening on port ${port}.`)
})

server.on('error', (error) => {
  const errorCode =
    error && typeof error.code === 'string' ? error.code : 'UNKNOWN'
  const syscall =
    error && typeof error.syscall === 'string' ? ` during ${error.syscall}` : ''
  const context = hasStartedListening
    ? 'HTTP server error'
    : `Failed to listen on port ${port}`

  console.error(`[server] ${context} (${errorCode}${syscall}).`)
  process.exitCode = 1
})

function shutdown(signal) {
  console.log(`[server] Received ${signal}; shutting down.`)
  server.close(async () => {
    try {
      await prisma.$disconnect()
      process.exitCode = 0
    } catch {
      console.error('[database] Failed to disconnect cleanly.')
      process.exitCode = 1
    }
  })
}

process.once('SIGINT', () => shutdown('SIGINT'))
process.once('SIGTERM', () => shutdown('SIGTERM'))
