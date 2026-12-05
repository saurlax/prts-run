import { z } from "zod";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
  }
}

export function apiRoute<Args extends unknown[]>(
  handler: (...args: Args) => Promise<Response>,
) {
  return async (...args: Args) => {
    try {
      return await handler(...args);
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      const headers = error.status === 401 && error.code === "invalid_token"
        ? { "WWW-Authenticate": "Bearer" }
        : undefined;
      return json({ error: { code: error.code, message: error.message, details: error.details } }, error.status, headers);
    }
  };
}

export function json(data: unknown, status = 200, headers?: Record<string, string>) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store", ...headers } });
}

export function parseInput<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) {
    const issue = result.error.issues[0];
    const path = issue.path.join(".");
    throw new ApiError(400, "invalid_input", path ? `${path}: ${issue.message}` : issue.message);
  }
  return result.data;
}

export async function readJson<T>(request: Request, schema: z.ZodType<T>): Promise<T> {
  let value: unknown;
  try {
    value = await request.json();
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    throw new ApiError(400, "invalid_json", "Expected a JSON request body.");
  }
  return parseInput(schema, value);
}

export type IdContext = { params: Promise<{ id: string }> };

export async function readId(context: IdContext) {
  return parseInput(z.uuid(), (await context.params).id);
}
