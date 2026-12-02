import {
  composeCumuloUi,
  parseInitialSpec,
  resolveServerEvaluator,
} from '../../apps/docs/src/generative-ui/compose';

const MAX_PROMPT_CHARS = 2_000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function jsonError(message: string, status: number): Response {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

export default async function handler(request: Request): Promise<Response> {
  if (request.method !== 'POST') {
    return jsonError('Method not allowed.', 405);
  }

  const evaluate = resolveServerEvaluator();
  if (!evaluate) {
    return jsonError('Composition service unavailable.', 503);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError('Invalid request payload.', 400);
  }

  if (!isRecord(body) || typeof body.prompt !== 'string' || body.prompt.trim().length === 0) {
    return jsonError('A non-empty prompt is required.', 400);
  }

  const prompt = body.prompt.trim();
  if (prompt.length > MAX_PROMPT_CHARS) {
    return jsonError('Prompt is too long.', 400);
  }

  const initialSpec =
    body.initialSpec !== undefined ? parseInitialSpec(body.initialSpec) : undefined;

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (payload: unknown): void => {
        controller.enqueue(encoder.encode(`${JSON.stringify(payload)}\n`));
      };

      try {
        for await (const event of composeCumuloUi({
          prompt,
          initialSpec,
          evaluate,
          signal: AbortSignal.timeout(45_000),
        })) {
          if (event.type === 'step') {
            send({ type: 'step', spec: event.spec });
          } else {
            send({
              type: 'complete',
              spec: event.spec,
              stopReason: event.stopReason,
            });
          }
        }
      } catch {
        send({ type: 'error', message: 'Unable to generate UI right now.' });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    status: 200,
    headers: {
      'Content-Type': 'application/x-ndjson; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

export const config = {
  path: '/api/compose',
};
