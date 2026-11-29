import { env } from '../config/env.js';

export async function forwardRequest(req, res, targetBaseUrl, timeoutMs = 10_000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const headers = {
    'x-internal-key': env.INTERNAL_API_KEY,
    'x-request-id': req.id
  };
  if (req.verifiedUserId) {
    headers['x-user-id'] = req.verifiedUserId;
  }
  if (req.headers['content-type']) {
    headers['content-type'] = req.headers['content-type'];
  }
  if (req.headers.cookie) {
    headers.cookie = req.headers.cookie;
  }

  const hasBody = !['GET', 'HEAD'].includes(req.method);
  const body = hasBody && req.body !== undefined && Object.keys(req.body).length > 0
    ? JSON.stringify(req.body)
    : (hasBody && typeof req.body === 'object' ? JSON.stringify(req.body) : undefined);

  try {
    const upstream = await fetch(`${targetBaseUrl}${req.originalUrl}`, {
      method: req.method,
      headers,
      body,
      signal: controller.signal
    });

    const setCookies = typeof upstream.headers.getSetCookie === 'function'
      ? upstream.headers.getSetCookie()
      : [];
    if (setCookies.length > 0) {
      res.setHeader('Set-Cookie', setCookies);
    }

    const contentType = upstream.headers.get('content-type') || 'application/json';
    res.setHeader('Content-Type', contentType);
    const text = await upstream.text();
    return res.status(upstream.status).send(text);
  } catch (error) {
    if (error?.name === 'AbortError') {
      return res.status(504).json({
        status: 'error',
        code: 'GATEWAY_TIMEOUT',
        message: 'Downstream service timed out.'
      });
    }
    return res.status(503).json({
      status: 'error',
      code: 'SERVICE_UNAVAILABLE',
      message: 'Downstream service is unreachable.'
    });
  } finally {
    clearTimeout(timer);
  }
}
