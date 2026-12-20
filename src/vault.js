// Pure-ESM client & CLI cryptography primitives for encrypting and verifying
// garden letters. Uses only Web Crypto + standard globals so it runs identically
// in modern browsers and Node 22 with zero DOM or Node-only dependencies.

export const VAULT_VERSION = 1;
export const DEFAULT_ITERATIONS = 250000;
export const CHECK_SENTINEL = '{"ok":"for-you-vault-v1"}';
export const SEALED_RE = /^v1\.[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]{22,}$/;

const CHECK_AAD = '__check__';
const CHECK_OK_VALUE = 'for-you-vault-v1';
const B64_CHUNK_SIZE = 0x8000;

const PREVIEW_VERIFIER = {
  salt: '2C9PB1xyN_aDoXDP1hZxoQ',
  iterations: 250000,
  hash: 'whx0A_IY3drxlaIcYyWeIx5N-x-3Cf6SS7WWyPHux30',
};

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function getSubtle() {
  const subtle = globalThis.crypto && globalThis.crypto.subtle;
  if (!subtle) {
    throw new Error('Web Crypto API (crypto.subtle) is unavailable in this environment');
  }
  return subtle;
}

export function bytesToBase64Url(bytes) {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let binary = '';
  for (let i = 0; i < view.length; i += B64_CHUNK_SIZE) {
    const chunk = view.subarray(i, i + B64_CHUNK_SIZE);
    binary += String.fromCharCode.apply(null, chunk);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function base64UrlToBytes(b64u) {
  if (typeof b64u !== 'string') {
    throw new Error('Expected a base64url string');
  }
  if (!/^[A-Za-z0-9_-]*$/.test(b64u)) {
    throw new Error('Invalid base64url characters');
  }
  let b64 = b64u.replace(/-/g, '+').replace(/_/g, '/');
  const rem = b64.length % 4;
  if (rem === 1) {
    throw new Error('Invalid base64url length');
  }
  if (rem > 0) {
    b64 += '='.repeat(4 - rem);
  }
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export function isSealedToken(value) {
  return typeof value === 'string' && SEALED_RE.test(value);
}

export async function deriveVaultKey(passphrase, saltB64, iterations = DEFAULT_ITERATIONS) {
  const subtle = getSubtle();
  const keyMaterial = await subtle.importKey(
    'raw',
    encoder.encode(String(passphrase)),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  const salt = base64UrlToBytes(saltB64);
  return subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt']
  );
}

export async function exportVaultKey(key) {
  const subtle = getSubtle();
  const raw = await subtle.exportKey('raw', key);
  return bytesToBase64Url(new Uint8Array(raw));
}

export async function importVaultKey(rawB64) {
  const subtle = getSubtle();
  const raw = base64UrlToBytes(rawB64);
  if (raw.byteLength !== 32) {
    throw new Error('Vault key must be exactly 32 bytes');
  }
  return subtle.importKey(
    'raw',
    raw,
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt']
  );
}

export async function sealJson(value, key, aad = '') {
  const subtle = getSubtle();
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const plaintext = encoder.encode(JSON.stringify(value));
  const params = { name: 'AES-GCM', iv };
  if (typeof aad === 'string' && aad.length > 0) {
    params.additionalData = encoder.encode(aad);
  }
  const cipherBuf = await subtle.encrypt(params, key, plaintext);
  return `v${VAULT_VERSION}.${bytesToBase64Url(iv)}.${bytesToBase64Url(new Uint8Array(cipherBuf))}`;
}

export async function unsealJson(token, key, aad = '') {
  if (!isSealedToken(token)) {
    throw new Error('Invalid sealed token format');
  }
  const subtle = getSubtle();
  const parts = token.split('.');
  const iv = base64UrlToBytes(parts[1]);
  const ciphertext = base64UrlToBytes(parts[2]);
  const params = { name: 'AES-GCM', iv };
  if (typeof aad === 'string' && aad.length > 0) {
    params.additionalData = encoder.encode(aad);
  }
  const plainBuf = await subtle.decrypt(params, key, ciphertext);
  return JSON.parse(decoder.decode(plainBuf));
}

export async function createVaultHeader(passphrase, { saltB64, iterations = DEFAULT_ITERATIONS } = {}) {
  const salt = saltB64 || bytesToBase64Url(globalThis.crypto.getRandomValues(new Uint8Array(16)));
  const key = await deriveVaultKey(passphrase, salt, iterations);
  const check = await sealJson(JSON.parse(CHECK_SENTINEL), key, CHECK_AAD);
  return {
    header: {
      v: VAULT_VERSION,
      kdf: 'PBKDF2-SHA256',
      iterations,
      salt,
      check,
    },
    key,
  };
}

export async function verifyVaultKey(header, key) {
  try {
    if (
      !header ||
      typeof header !== 'object' ||
      header.v !== VAULT_VERSION ||
      header.kdf !== 'PBKDF2-SHA256' ||
      !Number.isInteger(header.iterations) ||
      header.iterations < 1 ||
      typeof header.salt !== 'string' ||
      !header.salt.length ||
      !isSealedToken(header.check) ||
      !key
    ) {
      return false;
    }
    const res = await unsealJson(header.check, key, CHECK_AAD);
    return Boolean(res && res.ok === CHECK_OK_VALUE);
  } catch {
    return false;
  }
}

export async function verifyPreviewPassphrase(input) {
  if (typeof input !== 'string' || input.length === 0) {
    return false;
  }
  try {
    const subtle = getSubtle();
    const keyMaterial = await subtle.importKey(
      'raw',
      encoder.encode(input),
      'PBKDF2',
      false,
      ['deriveBits']
    );
    const salt = base64UrlToBytes(PREVIEW_VERIFIER.salt);
    const expected = base64UrlToBytes(PREVIEW_VERIFIER.hash);
    const derived = new Uint8Array(
      await subtle.deriveBits(
        {
          name: 'PBKDF2',
          salt,
          iterations: PREVIEW_VERIFIER.iterations,
          hash: 'SHA-256',
        },
        keyMaterial,
        256
      )
    );
    if (derived.length !== expected.length) {
      return false;
    }
    let diff = 0;
    for (let i = 0; i < expected.length; i += 1) {
      diff |= derived[i] ^ expected[i];
    }
    return diff === 0;
  } catch {
    return false;
  }
}
