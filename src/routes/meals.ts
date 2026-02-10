import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import crypto from 'node:crypto'
import { db } from '../database.js'
import { checkSessionsIdExists as checkSessionIdCookieExists } from '../middlewares/check-sessions-id-exists.js'

export async function mealsRoutes(app: FastifyInstance) {
  app.addHook('preHandler', async (request) => {
    console.log(`[${request.method}] ${request.url}`)
  })

  app.get(
    '/',
    {
      preHandler: [checkSessionIdCookieExists],
    },
    async (request) => {
      const sessionId = request.sessionId

      const meals = await db('meals')
        .where({ session_id: sessionId })
        .select(
          'id',
          'name',
          'description',
          'is_on_diet',
          'created_at',
          'updated_at',
          'session_id',
        )
        .orderBy('created_at', 'asc')

      return meals
    },
  )

  app.get(
    '/summary',
    {
      preHandler: [checkSessionIdCookieExists],
    },
    async (request) => {
      const sessionId = request.sessionId

      const totalMeals = await db('meals')
        .where({ session_id: sessionId })
        .count<{ count: number }>('id as count')
        .first()

      const mealsOnDiet = await db('meals')
        .where({ session_id: sessionId, is_on_diet: true })
        .count<{ count: number }>('id as count')
        .first()

      const mealsOffDiet = await db('meals')
        .where({ session_id: sessionId, is_on_diet: false })
        .count<{ count: number }>('id as count')
        .first()

      const sequenceRows = await db('meals')
        .where({ session_id: sessionId })
        .select('is_on_diet', 'created_at')
        .orderBy('created_at', 'asc')

      let currentSequence = 0
      let bestSequence = 0

      for (const row of sequenceRows) {
        if (row.is_on_diet) {
          currentSequence += 1
          if (currentSequence > bestSequence) {
            bestSequence = currentSequence
          }
        } else {
          currentSequence = 0
        }
      }

      return {
        summary: {
          totalMeals: Number(totalMeals?.count ?? 0),
          mealsOnDiet: Number(mealsOnDiet?.count ?? 0),
          mealsOffDiet: Number(mealsOffDiet?.count ?? 0),
          bestOnDietSequence: bestSequence,
        },
      }
    },
  )

  app.get(
    '/:id',
    {
      preHandler: [checkSessionIdCookieExists],
    },
    async (request) => {
      const sessionId = request.sessionId

      const getMealParamsSchema = z.object({
        id: z.string().uuid(),
      })

      const { id } = getMealParamsSchema.parse(request.params)

      const meal = await db('meals')
        .where({
          session_id: sessionId,
          id,
        })
        .first()

      return { meal }
    },
  )

  app.post(
    '/',
    {
      preHandler: [checkSessionIdCookieExists],
    },
    async (request, reply) => {
      const createMealBodySchema = z.object({
        name: z.string().min(1),
        description: z.string().min(1),
        is_on_diet: z.boolean().optional(),
        isOnDiet: z.boolean().optional(),
      })

      const body = createMealBodySchema
        .refine(
          (data) =>
            data.is_on_diet !== undefined || data.isOnDiet !== undefined,
          {
            message: 'is_on_diet is required',
            path: ['is_on_diet'],
          },
        )
        .parse(request.body)

      const isOnDiet = body.is_on_diet ?? body.isOnDiet

      const sessionId = request.sessionId

      await db('meals').insert({
        id: crypto.randomUUID(),
        name: body.name,
        description: body.description,
        is_on_diet: Boolean(isOnDiet),
        created_at: new Date(),
        updated_at: new Date(),
        session_id: sessionId,
      })

      reply.status(201).send()
    },
  )

  app.put(
    '/:id',
    {
      preHandler: [checkSessionIdCookieExists],
    },
    async (request, reply) => {
      const sessionId = request.sessionId

      const updateMealParamsSchema = z.object({
        id: z.string().uuid(),
      })

      const updateMealBodySchema = z
        .object({
          name: z.string().min(1).optional(),
          description: z.string().min(1).optional(),
          is_on_diet: z.boolean().optional(),
          isOnDiet: z.boolean().optional(),
        })
        .refine((data) => Object.keys(data).length > 0, {
          message: 'At least one field must be provided',
        })

      const { id } = updateMealParamsSchema.parse(request.params)
      const data = updateMealBodySchema.parse(request.body)

      const existingMeal = await db('meals')
        .where({
          session_id: sessionId,
          id,
        })
        .first()

      if (!existingMeal) {
        return reply.status(404).send({ message: 'Meal not found' })
      }

      const { isOnDiet, ...rest } = data
      const onDietValue = rest.is_on_diet ?? isOnDiet

      const updateData: Record<string, unknown> = {
        ...rest,
        updated_at: new Date(),
      }

      if (onDietValue !== undefined) {
        updateData.is_on_diet = onDietValue
      }

      await db('meals')
        .where({
          session_id: sessionId,
          id,
        })
        .update(updateData)

      return reply.status(204).send()
    },
  )

  app.delete(
    '/:id',
    {
      preHandler: [checkSessionIdCookieExists],
    },
    async (request, reply) => {
      const sessionId = request.sessionId

      const deleteMealParamsSchema = z.object({
        id: z.string().uuid(),
      })

      const { id } = deleteMealParamsSchema.parse(request.params)

      const existingMeal = await db('meals')
        .where({
          session_id: sessionId,
          id,
        })
        .first()

      if (!existingMeal) {
        return reply.status(404).send({ message: 'Meal not found' })
      }

      await db('meals')
        .where({
          session_id: sessionId,
          id,
        })
        .delete()

      return reply.status(204).send()
    },
  )
}
