import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { app } from '../app.js'
import { db } from '../database.js'

function cookiesToObject(
  cookies: Array<{ name: string; value: string }>,
): Record<string, string> {
  return Object.fromEntries(cookies.map((c) => [c.name, c.value]))
}

describe('Meals routes', () => {
  beforeAll(async () => {
    try {
      console.log('DATABASE_URL', process.env.DATABASE_URL)
      console.log('NODE_ENV', process.env.NODE_ENV)
      await db.migrate.latest()
      await app.ready()
    } catch (error) {
      console.error('Error during test setup:', error)
      throw error
    }
  })
  beforeEach(async () => {
    await db('meals').delete()
  })

  afterAll(async () => {
    await db.destroy()
    await app.close()
  })

  it('should be able to create a meal', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/meals',
      payload: {
        name: 'Breakfast',
        description: 'Eggs',
        is_on_diet: true,
      },
    })

    expect(response.statusCode).toBe(201)
    expect(response.cookies.length).toBeGreaterThan(0)
  })

  it('should list only meals from the current session', async () => {
    const createMealResponseSessionA = await app.inject({
      method: 'POST',
      url: '/meals',
      payload: {
        name: 'Session A meal',
        description: 'A',
        is_on_diet: true,
      },
    })

    const cookiesA = cookiesToObject(createMealResponseSessionA.cookies)

    await app.inject({
      method: 'POST',
      url: '/meals',
      payload: {
        name: 'Session B meal',
        description: 'B',
        is_on_diet: false,
      },
    })

    const listMealsResponseA = await app.inject({
      method: 'GET',
      url: '/meals',
      cookies: cookiesA,
    })

    expect(listMealsResponseA.statusCode).toBe(200)
    expect(listMealsResponseA.json()).toEqual([
      expect.objectContaining({
        name: 'Session A meal',
      }),
    ])
  })

  it('should be able to get a specific meal', async () => {
    const createMealResponse = await app.inject({
      method: 'POST',
      url: '/meals',
      payload: {
        name: 'Specific meal',
        description: 'Test',
        is_on_diet: true,
      },
    })

    const cookies = cookiesToObject(createMealResponse.cookies)

    const listMealsResponse = await app.inject({
      method: 'GET',
      url: '/meals',
      cookies,
    })

    const id = listMealsResponse.json()[0].id

    const getMealResponse = await app.inject({
      method: 'GET',
      url: `/meals/${id}`,
      cookies,
    })

    expect(getMealResponse.statusCode).toBe(200)
    expect(getMealResponse.json()).toEqual({
      meal: expect.objectContaining({
        name: 'Specific meal',
      }),
    })
  })

  it('should update a meal', async () => {
    const createMealResponse = await app.inject({
      method: 'POST',
      url: '/meals',
      payload: {
        name: 'Old name',
        description: 'Old desc',
        is_on_diet: true,
      },
    })

    const cookies = cookiesToObject(createMealResponse.cookies)

    const listMealsResponse = await app.inject({
      method: 'GET',
      url: '/meals',
      cookies,
    })

    const id = listMealsResponse.json()[0].id

    const updateResponse = await app.inject({
      method: 'PUT',
      url: `/meals/${id}`,
      cookies,
      payload: {
        name: 'New name',
      },
    })

    expect(updateResponse.statusCode).toBe(204)

    const getMealResponse = await app.inject({
      method: 'GET',
      url: `/meals/${id}`,
      cookies,
    })

    expect(getMealResponse.json().meal.name).toBe('New name')
  })

  it('should delete a meal', async () => {
    const createMealResponse = await app.inject({
      method: 'POST',
      url: '/meals',
      payload: {
        name: 'To delete',
        description: 'X',
        is_on_diet: true,
      },
    })

    const cookies = cookiesToObject(createMealResponse.cookies)

    const listMealsResponse = await app.inject({
      method: 'GET',
      url: '/meals',
      cookies,
    })

    const id = listMealsResponse.json()[0].id

    const deleteResponse = await app.inject({
      method: 'DELETE',
      url: `/meals/${id}`,
      cookies,
    })

    expect(deleteResponse.statusCode).toBe(204)

    const getMealResponse = await app.inject({
      method: 'GET',
      url: `/meals/${id}`,
      cookies,
    })

    expect(getMealResponse.statusCode).toBe(200)
    expect(getMealResponse.json()).toEqual({ meal: undefined })
  })

  it('should return the correct summary', async () => {
    const createMealResponse = await app.inject({
      method: 'POST',
      url: '/meals',
      payload: {
        name: 'Meal 1',
        description: 'A',
        is_on_diet: true,
      },
    })

    const cookies = cookiesToObject(createMealResponse.cookies)

    await app.inject({
      method: 'POST',
      url: '/meals',
      cookies,
      payload: {
        name: 'Meal 2',
        description: 'B',
        is_on_diet: true,
      },
    })

    await app.inject({
      method: 'POST',
      url: '/meals',
      cookies,
      payload: {
        name: 'Meal 3',
        description: 'C',
        is_on_diet: false,
      },
    })

    await app.inject({
      method: 'POST',
      url: '/meals',
      cookies,
      payload: {
        name: 'Meal 4',
        description: 'D',
        is_on_diet: true,
      },
    })

    const summaryResponse = await app.inject({
      method: 'GET',
      url: '/meals/summary',
      cookies,
    })

    expect(summaryResponse.statusCode).toBe(200)
    expect(summaryResponse.json()).toEqual({
      summary: {
        totalMeals: 4,
        mealsOnDiet: 3,
        mealsOffDiet: 1,
        bestOnDietSequence: 2,
      },
    })
  })
})
