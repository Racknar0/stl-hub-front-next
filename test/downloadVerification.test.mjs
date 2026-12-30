import test from 'node:test';
import assert from 'node:assert/strict';
import { remainingSeconds, requiresVerification, resendForDownload } from '../src/helpers/downloadVerification.mjs';

const failure = (status, code) => ({ response: { status, data: { code } } });
const email = 'prueba@example.invalid';

function fixture(t) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage');
  const storage = new Map();
  Object.defineProperty(globalThis, 'sessionStorage', {
    configurable: true,
    value: { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) },
  });
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'sessionStorage', previous);
    else delete globalThis.sessionStorage;
  });
  const calls = [];
  const http = {
    async getRaw(...args) { calls.push(args); return { data: { email } }; },
    async postData(...args) { calls.push(args); },
  };
  return { calls, storage, options: { userId: 72, currentUser: () => 72, http } };
}

test('solo interviene ante el bloqueo de verificación emitido por el servidor', () => {
  assert.equal(requiresVerification(failure(403, 'VERIFICATION_REQUIRED')), true);
  for (const code of ['NO_SUB', 'EXPIRED', 'DAILY_LIMIT_REACHED', 'ANONYMOUS_BLOCKED', undefined]) {
    assert.equal(requiresVerification(failure(403, code)), false);
  }
  assert.equal(requiresVerification(failure(401, 'VERIFICATION_REQUIRED')), false);
  assert.equal(requiresVerification(null), false);
});

test('reenvío explícito, correo enmascarado y espera por cuenta sin guardar datos de contacto', async t => {
  const { calls, storage, options } = fixture(t);
  const result = await resendForDownload(options);
  assert.deepEqual(result, { state: 'sent', address: 'p•••@example.invalid', seconds: 60 });
  const config = { silent: true, timeout: 15000 };
  assert.deepEqual(calls, [
    ['/me/profile', config],
    ['/auth/resend-activation', { email, language: 'es' }, config],
  ]);
  assert.equal((await resendForDownload(options)).state, 'wait');
  assert.equal(calls.length, 2);
  assert.equal(remainingSeconds(73), 0);
  assert.equal(remainingSeconds(72, Date.now() + 60001), 0);
  assert.match([...storage.values()][0], /^\d+$/);
  assert.doesNotMatch(JSON.stringify([...storage]), /@/);
  storage.clear();
  await resendForDownload({ ...options, isEn: true });
  assert.equal(calls.at(-1)[1].language, 'en');
});

test('sin sesión, con otra cuenta o sin correo válido no se envía nada', async t => {
  const { calls, options } = fixture(t);
  assert.equal((await resendForDownload({ ...options, currentUser: () => null })).state, 'session');
  options.http.getRaw = async () => ({ data: { email: 'invalido' } });
  assert.equal((await resendForDownload(options)).state, 'failed');
  let account = 72;
  options.currentUser = () => account;
  options.http.getRaw = async () => {
    account = 73;
    return { data: { email } };
  };
  assert.equal((await resendForDownload(options)).state, 'session');
  assert.equal(calls.length, 0);
});

test('un error de reenvío nunca concede acceso ni muestra envío exitoso', async t => {
  const { options } = fixture(t);
  for (const [status, state] of [[400, 'check'], [401, 'session'], [429, 'wait'], [500, 'failed'], [null, 'failed']]) {
    options.http.postData = async () => { throw status ? failure(status) : new Error('network'); };
    assert.equal((await resendForDownload(options)).state, state);
  }
});
