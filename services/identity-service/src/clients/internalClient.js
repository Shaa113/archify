const DEFAULT_TIMEOUT_MS = 3000;
const IDEMPOTENT_METHODS = new Set(['GET', 'DELETE']);

export class InternalServiceError extends Error {
  constructor(message, code, statusCode) {
    super(message);
    this.code = code;
    this.statusCode = statusCode;
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function internalFetch({
  baseUrl,
  path,
  method = 'GET',
  internalKey,
  userId,
  requestId,
  body,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  maxRetries = 2,
  fetchImpl = fetch
}) {
  const canRetry = IDEMPOTENT_METHODS.has(method.toUpperCase());
  const attempts = canRetry ? maxRetries + 1 : 1;

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    const headers = { 'x-internal-key': internalKey };
    if (userId) headers['x-user-id'] = userId;
    if (requestId) headers['x-request-id'] = requestId;
    if (body !== undefined) headers['content-type'] = 'application/json';

    try {
      const res = await fetchImpl(`${baseUrl}${path}`, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
        signal: controller.signal
      });
      clearTimeout(timer);

      const text = await res.text();
      let json = null;
      try {
        json = text ? JSON.parse(text) : null;
      } catch {
        throw new InternalServiceError('Downstream service returned invalid JSON.', 'BAD_GATEWAY', 502);
      }

      if (res.status >= 500) {
        if (attempt < attempts) {
          await sleep(150 * attempt);
          continue;
        }
        throw new InternalServiceError(
          json?.message || `Downstream service failed with status ${res.status}.`,
          'BAD_GATEWAY',
          502
        );
      }

      return { status: res.status, json };
    } catch (error) {
      clearTimeout(timer);
      if (error instanceof InternalServiceError) throw error;

      const isTimeout = error?.name === 'AbortError';
      if (attempt < attempts) {
        await sleep(150 * attempt);
        continue;
      }
      if (isTimeout) {
        throw new InternalServiceError('Downstream service timed out.', 'GATEWAY_TIMEOUT', 504);
      }
      throw new InternalServiceError('Downstream service is unreachable.', 'SERVICE_UNAVAILABLE', 503);
    }
  }
}
