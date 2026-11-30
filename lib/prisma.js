import { PrismaClient } from '@prisma/client'

const globalForPrisma = globalThis

function buildPooledDatabaseUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return rawUrl
  try {
    const url = new URL(rawUrl)
    if (!url.searchParams.has('connection_limit')) {
      url.searchParams.set('connection_limit', '2')
    }
    if (!url.searchParams.has('pool_timeout')) {
      url.searchParams.set('pool_timeout', '20')
    }
    if (!url.searchParams.has('connect_timeout')) {
      url.searchParams.set('connect_timeout', '30')
    }
    return url.toString()
  } catch {
    return rawUrl
  }
}

const pooledUrl = buildPooledDatabaseUrl(process.env.DATABASE_URL)

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    ...(pooledUrl ? { datasources: { db: { url: pooledUrl } } } : {}),
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  })

globalForPrisma.prisma = prisma

export default prisma
