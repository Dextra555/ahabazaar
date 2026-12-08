const bcrypt = require('bcrypt')
const readline = require('node:readline')
const { adminJwtSecret } = require('../config/environment')
const { prisma } = require('../config/database')

function ask(question) {
  const prompt = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  })

  return new Promise((resolve) => {
    prompt.question(question, (answer) => {
      prompt.close()
      resolve(answer.trim())
    })
  })
}

function askSecret(question) {
  if (!process.stdin.isTTY || typeof process.stdin.setRawMode !== 'function') {
    return Promise.reject(
      new Error('Run this command in an interactive terminal to enter the password safely.'),
    )
  }

  return new Promise((resolve, reject) => {
    let value = ''
    process.stdout.write(question)
    process.stdin.setRawMode(true)
    process.stdin.resume()

    function finish(error) {
      process.stdin.removeListener('data', onData)
      process.stdin.setRawMode(false)
      process.stdin.pause()
      process.stdout.write('\n')
      if (error) reject(error)
      else resolve(value)
    }

    function onData(buffer) {
      for (const character of buffer.toString()) {
        if (character === '\u0003') {
          finish(new Error('Admin creation cancelled.'))
          return
        }
        if (character === '\r' || character === '\n') {
          finish()
          return
        }
        if (character === '\u007f' || character === '\b') {
          value = value.slice(0, -1)
        } else if (character >= ' ') {
          value += character
        }
      }
    }

    process.stdin.on('data', onData)
  })
}

async function assignAdminRole(transaction, userId) {
  const role = await transaction.role.upsert({
    where: { key: 'ADMIN' },
    update: {},
    create: {
      key: 'ADMIN',
      name: 'Administrator',
      description: 'Manages the Aha Bazaar catalog.',
    },
  })

  await transaction.userRoleAssignment.upsert({
    where: { userId_roleId: { userId, roleId: role.id } },
    update: {},
    create: { userId, roleId: role.id },
  })
}

async function createAdmin() {
  if (!adminJwtSecret) {
    throw new Error('Set ADMIN_JWT_SECRET in backend/.env before creating an admin.')
  }

  const email = (await ask('Admin email: ')).toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 191) {
    throw new Error('Enter a valid email address.')
  }

  const existingUser = await prisma.user.findUnique({
    where: { email },
    select: {
      id: true,
      isActive: true,
      roles: {
        where: { role: { key: 'ADMIN' } },
        select: { roleId: true },
      },
    },
  })
  if (existingUser) {
    if (!existingUser.isActive) {
      throw new Error('That account is inactive. Reactivate it before granting admin access.')
    }

    if (existingUser.roles.length) {
      console.log(`Administrator access is already enabled for ${email}.`)
      return
    }

    const confirmation = await ask(
      `That account already exists. Type GRANT to give ${email} admin access: `,
    )
    if (confirmation !== 'GRANT') {
      throw new Error('Admin access grant cancelled.')
    }

    await prisma.$transaction((transaction) =>
      assignAdminRole(transaction, existingUser.id),
    )
    console.log(`Administrator access granted for ${email}.`)
    return
  }

  const password = await askSecret('Admin password (12+ characters): ')
  const confirmation = await askSecret('Confirm password: ')
  if (password.length < 12 || password.length > 200) {
    throw new Error('Admin password must contain between 12 and 200 characters.')
  }
  if (password !== confirmation) {
    throw new Error('Passwords do not match.')
  }

  const passwordHash = await bcrypt.hash(password, 12)
  await prisma.$transaction(async (transaction) => {
    const user = await transaction.user.create({
      data: { email, passwordHash },
      select: { id: true },
    })
    await assignAdminRole(transaction, user.id)
  })

  console.log(`Administrator created for ${email}.`)
}

createAdmin()
  .catch((error) => {
    console.error(`[admin bootstrap] ${error.message}`)
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
