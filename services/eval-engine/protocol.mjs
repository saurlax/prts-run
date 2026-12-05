export const upstream = new URL('../../engine/stronghold-protocol/', import.meta.url);

export class EngineError extends Error {
  constructor(status, code, message, details) {
    super(message);
    Object.assign(this, { status, code, details });
  }

  response() {
    return { status: this.status, body: { error: {
      code: this.code, message: this.message, ...(this.details && { details: this.details }),
    } } };
  }
}

export const missingSession = () => new EngineError(410, 'session_expired', 'The engine session has ended or expired.');

export function integerEnv(name, fallback, min, max) {
  const value = Number(process.env[name] ?? fallback);
  if (!Number.isInteger(value) || value < min || value > max) throw new Error(`${name} must be in ${min}..${max}`);
  return value;
}
