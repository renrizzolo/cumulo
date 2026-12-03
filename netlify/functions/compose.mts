import {
  ComposeError,
  composeCumuloUi,
  describeUpstreamError,
  parseInitialSpecResult,
  resolveServerClient,
  type ComposeErrorDetail,
} from '../../apps/docs/src/generative-ui/compose';
import { highlightComposeOutputs } from '../../apps/docs/src/generative-ui/highlightServer';

const MAX_PROMPT_CHARS = 1_000;
const FUNCTION_TIMEOUT_MS = 26_000;
const COMPOSE_TIMEOUT_MS = 24_500;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function jsonError(message: string, status: number, detail?: Record<string, unknown>): Response {
  return new Response(JSON.stringify({ error: message, ...(detail ? { detail } : {}) }), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

function formatErrorPayload(
  error: unknown,
  startedAt: number,
  timedOut: boolean,
): { message: string; detail: ComposeErrorDetail } {
  const elapsedMs = Date.now() - startedAt;

  if (timedOut) {
    const baseDetail = error instanceof ComposeError ? error.detail : undefined;
    return {
      message: `Generation timed out after ${(elapsedMs / 1000).toFixed(1)}s.`,
      detail: {
        stage: baseDetail?.stage ?? 'generate',
        ...(baseDetail?.model ? { model: baseDetail.model } : {}),
        status: 504,
        code: 'TIMEOUT',
        elapsedMs,
        ...(baseDetail?.patchCount !== undefined ? { patchCount: baseDetail.patchCount } : {}),
      },
    };
  }

  if (error instanceof ComposeError) {
    return {
      message: error.message,
      detail: error.detail,
    };
  }

  const info = describeUpstreamError(error);
  return {
    message: info.message,
    detail: {
      stage: 'generate',
      ...(info.status !== undefined ? { status: info.status } : {}),
      ...(info.code !== undefined ? { code: info.code } : {}),
      elapsedMs,
    },
  };
}

export default async function handler(request: Request): Promise<Response> {
  if (request.method !== 'POST') {
    return jsonError(`Method "${request.method}" not allowed. Use POST.`, 405);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch (error) {
    const reason = error instanceof Error ? error.message : 'Malformed JSON body.';
    return jsonError(`Invalid JSON request payload: ${reason}`, 400);
  }

  if (!isRecord(body) || typeof body.prompt !== 'string' || body.prompt.trim().length === 0) {
    return jsonError('A non-empty "prompt" string is required.', 400);
  }

  const prompt = body.prompt.trim();
  if (prompt.length > MAX_PROMPT_CHARS) {
    return jsonError(
      `Prompt exceeds maximum length (${prompt.length}/${MAX_PROMPT_CHARS} characters).`,
      400,
    );
  }

  let initialSpec: ReturnType<typeof parseInitialSpecResult>['spec'];
  if (body.initialSpec !== undefined) {
    const parsedInitial = parseInitialSpecResult(body.initialSpec);
    if ('error' in parsedInitial) {
      return jsonError(`Invalid "initialSpec": ${parsedInitial.error}`, 400);
    }
    initialSpec = parsedInitial.spec;
  }

  const client = resolveServerClient();
  if (!client) {
    return jsonError(
      'Composition service is not configured (missing server GEMINI_API_KEY environment variable).',
      503,
    );
  }

  const startedAt = Date.now();
  const encoder = new TextEncoder();
  const controller = new AbortController();
  const timeoutSignal = AbortSignal.timeout(FUNCTION_TIMEOUT_MS);
  const signal = AbortSignal.any([request.signal, controller.signal, timeoutSignal]);

  const stream = new ReadableStream<Uint8Array>({
    async start(output) {
      const send = (payload: unknown): void => {
        output.enqueue(encoder.encode(`${JSON.stringify(payload)}\n`));
      };

      // Flush an initial byte immediately so streaming starts without idle timeout.
      send({ type: 'status', phase: 'routing' });

      try {
        for await (const event of composeCumuloUi({
          prompt,
          initialSpec,
          client,
          signal,
          timeoutMs: COMPOSE_TIMEOUT_MS,
        })) {
          if (event.type === 'step') {
            send({ type: 'step', spec: event.spec });
          } else {
            let highlighted: Awaited<ReturnType<typeof highlightComposeOutputs>> | null = null;
            if (event.spec) {
              try {
                highlighted = await highlightComposeOutputs(event.spec);
              } catch (highlightError) {
                console.warn('[compose] Highlight skipped:', highlightError);
              }
            }
            send({
              type: 'complete',
              spec: event.spec,
              stopReason: event.stopReason,
              ...(event.message ? { message: event.message } : {}),
              ...(event.detail ? { detail: event.detail } : {}),
              ...(highlighted ? highlighted : {}),
            });
          }
        }
      } catch (error) {
        if (!controller.signal.aborted && !request.signal.aborted) {
          const payload = formatErrorPayload(error, startedAt, timeoutSignal.aborted);
          console.error('[compose]', payload, error);
          send({
            type: 'error',
            message: payload.message,
            detail: payload.detail,
          });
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
