import type { FastifyReply, FastifyRequest } from 'fastify'
import crypto from 'node:crypto'

export async function checkSessionsIdExists(
  request: FastifyRequest,
  reply: FastifyReply,
) {
  let sessionId = request.cookies.sessionId

  if (!sessionId) {
    sessionId = crypto.randomUUID()
    reply.setCookie('sessionId', sessionId, {
      path: '/',
      maxAge: 60 * 60 * 24 * 7, // 7 dias
    })
  }

  // Don't rely on mutating `request.cookies` (it may not be writable).
  request.sessionId = sessionId
}
