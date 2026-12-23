import { z } from 'zod';
import type { Env } from './env.ts';
import { ApiError, checkVisitor } from './limits.ts';
import { askJson } from './openrouter.ts';
import { loadFoods, normalizeName } from './products.ts';

export type Meal = { title: string; uses: string[]; steps: string[] };

const request = z.object({ foods: z.array(z.string().max(80)).min(1).max(30) });

const reply = z.object({
  meal: z.object({ title: z.string(), uses: z.array(z.string()), steps: z.array(z.string()) }).nullable(),
});

const instructions = `You suggest one simple meal a student could cook.
The user message is a JSON list of foods they have, the ones to use up first at the top.
Reply with JSON {"meal": {"title": "<short name>", "uses": ["<food names copied from the list>"], "steps": ["<short step>"]}}.
At most 6 steps. Pantry basics such as oil, salt and water are fine. Reply {"meal": null} if nothing sensible can be made.`;

export async function suggestMeal(env: Env, req: Request): Promise<{ meal: Meal | null }> {
  const body = request.safeParse(await req.json().catch(() => null));
  if (!body.success) throw new ApiError(400, 'bad-request');
  // Only names from our own list reach the model, so nothing typed by a person does.
  const foods = await loadFoods(env);
  const sent = new Map<string, string>();
  for (const id of body.data.foods) {
    const food = foods.byId.get(id);
    if (!food) throw new ApiError(400, 'bad-request');
    sent.set(normalizeName(food.name), id);
  }
  if (!env.OPENROUTER_API_KEY) throw new ApiError(503, 'ai-off');

  await checkVisitor(env, req);
  const { meal } = await askJson(env, {
    model: env.MEAL_MODEL,
    messages: [
      { role: 'system', content: instructions },
      { role: 'user', content: JSON.stringify([...sent.keys()]) },
    ],
    schema: reply,
    reserveMicros: 5000,
    timeoutMs: 30_000,
  });
  const uses = [...new Set((meal?.uses ?? []).flatMap((name) => sent.get(normalizeName(name)) ?? []))];
  if (!meal || !uses.length) return { meal: null };
  return { meal: { title: meal.title.slice(0, 80), uses, steps: meal.steps.slice(0, 6).map((s) => s.slice(0, 200)) } };
}
