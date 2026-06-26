import type { ErrorHandler } from 'hono';

export const errorHandler: ErrorHandler = (err, c) => {
  console.error(`[ERROR] ${c.req.method} ${c.req.path}:`, err.message);

  if (err.message.includes('not found') || err.message.includes('Not found')) {
    return c.json({ error: err.message }, 404);
  }

  return c.json(
    { error: 'Internal server error', message: err.message },
    500
  );
};
