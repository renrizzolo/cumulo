import { z } from 'zod';

import { highlightComposeOutputs } from '../../apps/docs/src/generative-ui/highlightServer';
import { specSchema } from '../../apps/docs/src/generative-ui/spec';

const highlightRequestSchema = z.object({
  spec: specSchema,
});

export default async function handler(request: Request): Promise<Response> {
  if (request.method !== 'POST') {
    return Response.json({ error: `Method "${request.method}" not allowed.` }, { status: 405 });
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return Response.json({ error: 'Invalid JSON request payload.' }, { status: 400 });
  }

  const parsed = highlightRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return Response.json({ error: 'Invalid spec payload.' }, { status: 400 });
  }

  const highlighted = await highlightComposeOutputs(parsed.data.spec);
  return Response.json(highlighted, {
    headers: { 'Cache-Control': 'no-store' },
  });
}

export const config = {
  path: '/api/highlight',
};
