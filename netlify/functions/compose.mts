import {
  createComposeStream,
  formatErrorMessage,
  resolveGoogleProvider,
} from '../../apps/docs/src/generative-ui/compose';
import { composeRequestSchema, parseAndValidateSpec } from '../../apps/docs/src/generative-ui/spec';

const FUNCTION_TIMEOUT_MS = 26_000;

function jsonError(message: string, status: number): Response {
  return Response.json(
    { error: message },
    {
      status,
      headers: { 'Cache-Control': 'no-store' },
    },
  );
}

export default async function handler(request: Request): Promise<Response> {
  if (request.method !== 'POST') {
    return jsonError(`Method "${request.method}" not allowed. Use POST.`, 405);
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch (error) {
    const reason = error instanceof Error ? error.message : 'Malformed JSON body.';
    return jsonError(`Invalid JSON request payload: ${reason}`, 400);
  }

  const parsedBody = composeRequestSchema.safeParse(rawBody);
  if (!parsedBody.success) {
    const first = parsedBody.error.issues[0];
    const path = first?.path.length ? ` at "${first.path.join('.')}"` : '';
    return jsonError(`Invalid request: ${first?.message ?? 'Validation failed'}${path}`, 400);
  }

  const rawCurrentSpec = parsedBody.data.context?.previousSpec ?? parsedBody.data.currentSpec;
  let currentSpec: ReturnType<typeof parseAndValidateSpec>['spec'];
  if (rawCurrentSpec && rawCurrentSpec.root.length > 0) {
    const validated = parseAndValidateSpec(rawCurrentSpec);
    if ('error' in validated) {
      return jsonError(`Invalid spec: ${validated.error}`, 400);
    }
    currentSpec = validated.spec;
  }

  const google = resolveGoogleProvider();
  if (!google) {
    return jsonError(
      'Composition service is not configured (missing GEMINI_API_KEY environment variable).',
      503,
    );
  }

  try {
    const signal = AbortSignal.any([request.signal, AbortSignal.timeout(FUNCTION_TIMEOUT_MS)]);
    const composed = await createComposeStream({
      google,
      prompt: parsedBody.data.prompt,
      currentSpec,
      signal,
    });

    if (composed.rejected) {
      return jsonError(composed.message, 422);
    }

    return composed.toTextStreamResponse({
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (error) {
    const { message, status } = formatErrorMessage(error);
    console.error('[compose]', error);
    return jsonError(message, status);
  }
}

export const config = {
  path: '/api/compose',
};
