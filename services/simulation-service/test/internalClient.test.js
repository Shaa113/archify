import test from 'node:test';
import assert from 'node:assert/strict';
import { internalFetch, InternalServiceError } from '../src/clients/internalClient.js';

test('retries GET and DELETE on 5xx, does not retry POST', async () => {
  let getCalls = 0;
  await assert.rejects(
    () => internalFetch({
      baseUrl: 'http://example.test',
      path: '/internal/test',
      method: 'GET',
      internalKey: 'secret_internal_key_123',
      maxRetries: 2,
      fetchImpl: async () => {
        getCalls += 1;
        return new Response(JSON.stringify({ message: 'down' }), { status: 503 });
      }
    }),
    (err) => err instanceof InternalServiceError && err.statusCode === 502 && err.code === 'BAD_GATEWAY'
  );
  assert.equal(getCalls, 3);

  let deleteCalls = 0;
  const delRes = await internalFetch({
    baseUrl: 'http://example.test',
    path: '/internal/test',
    method: 'DELETE',
    internalKey: 'secret_internal_key_123',
    maxRetries: 2,
    fetchImpl: async () => {
      deleteCalls += 1;
      if (deleteCalls === 1) return new Response(JSON.stringify({ message: 'busy' }), { status: 500 });
      return new Response(JSON.stringify({ status: 'success' }), { status: 200 });
    }
  });
  assert.equal(deleteCalls, 2);
  assert.equal(delRes.status, 200);

  let postCalls = 0;
  await assert.rejects(
    () => internalFetch({
      baseUrl: 'http://example.test',
      path: '/internal/test',
      method: 'POST',
      internalKey: 'secret_internal_key_123',
      maxRetries: 2,
      fetchImpl: async () => {
        postCalls += 1;
        return new Response(JSON.stringify({ message: 'err' }), { status: 500 });
      }
    }),
    (err) => err instanceof InternalServiceError && err.statusCode === 502
  );
  assert.equal(postCalls, 1);
});

test('maps timeout to 504 GATEWAY_TIMEOUT and network error to 503 SERVICE_UNAVAILABLE', async () => {
  await assert.rejects(
    () => internalFetch({
      baseUrl: 'http://example.test',
      path: '/internal/slow',
      method: 'POST',
      internalKey: 'secret_internal_key_123',
      timeoutMs: 10,
      fetchImpl: (_url, { signal }) => new Promise((_resolve, reject) => {
        signal.addEventListener('abort', () => {
          const err = new Error('Aborted');
          err.name = 'AbortError';
          reject(err);
        });
      })
    }),
    (err) => err instanceof InternalServiceError && err.statusCode === 504 && err.code === 'GATEWAY_TIMEOUT'
  );

  await assert.rejects(
    () => internalFetch({
      baseUrl: 'http://example.test',
      path: '/internal/down',
      method: 'POST',
      internalKey: 'secret_internal_key_123',
      fetchImpl: async () => {
        throw new Error('ECONNREFUSED');
      }
    }),
    (err) => err instanceof InternalServiceError && err.statusCode === 503 && err.code === 'SERVICE_UNAVAILABLE'
  );
});
