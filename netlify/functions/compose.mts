import {
  composeCumuloUi,
  parseInitialSpec,
  resolveServerEvaluator,
} from '../../apps/docs/src/generative-ui/compose';
import { highlightComposeOutputs } from '../../apps/docs/src/generative-ui/highlightServer';

const MAX_PROMPT_CHARS = 1_000;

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
  if (body.initialSpec !== undefined && !initialSpec) {
    return jsonError('Invalid initial spec.', 400);
  }

  const evaluate = resolveServerEvaluator();
  if (!evaluate) {
    return jsonError('Composition service unavailable.', 503);
  }

  const encoder = new TextEncoder();
  const controller = new AbortController();
  const signal = AbortSignal.any([request.signal, controller.signal, AbortSignal.timeout(50_000)]);

  const stream = new ReadableStream<Uint8Array>({
    async start(output) {
      const send = (payload: unknown): void => {
        output.enqueue(encoder.encode(`${JSON.stringify(payload)}\n`));
      };

      try {
        for await (const event of composeCumuloUi({
          prompt,
          initialSpec,
          evaluate,
          signal,
        })) {
          if (event.type === 'step') {
            send({ type: 'step', spec: event.spec });
          } else {
            const highlighted = event.spec ? await highlightComposeOutputs(event.spec) : null;
            send({
              type: 'complete',
              spec: event.spec,
              stopReason: event.stopReason,
              ...(highlighted ? highlighted : {}),
            });
          }
        }
      } catch (error) {
        if (!controller.signal.aborted && !request.signal.aborted) {
          console.error('[compose]', error);
          send({ type: 'error', message: 'Unable to generate UI right now.' });
        }
      } finally {
        if (!controller.signal.aborted) {
          output.close();
        }
      }
    },
    cancel() {
      controller.abort();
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
