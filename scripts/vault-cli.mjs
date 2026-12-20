#!/usr/bin/env node
// Local CLI for encrypting and decrypting garden letters between
// letters.private.js (gitignored) and config.js (committed).
//
// Usage:
//   node scripts/vault-cli.mjs <init|encrypt|decrypt> [--force] [--rotate-salt]
//
// Sealed formats:
//   reply.sealed        -> AES-256-GCM JSON string "<https://...>" with aad "__reply__"
//   bouquet.sealed      -> AES-256-GCM JSON object of sensitive fields with aad "<bouquet.id>"
//   encryption.check    -> AES-256-GCM sentinel {"ok":"for-you-vault-v1"} with aad "__check__"

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { pathToFileURL } from 'node:url';
import {
  createVaultHeader,
  deriveVaultKey,
  verifyVaultKey,
  sealJson,
  unsealJson,
  isSealedToken,
} from '../src/vault.js';
import { validateConfig } from '../src/garden.js';

const CONFIG_FILENAME = 'config.js';
const PRIVATE_FILENAME = 'letters.private.js';
const REPLY_AAD = '__reply__';

const SENSITIVE_FIELDS = [
  'letter',
  'bloomWhispers',
  'budWhisper',
  'allWhispersFound',
  'music',
];

const STRUCTURAL_FIELDS = [
  'id',
  'occasion',
  'heading',
  'opensOn',
  'hidden',
  'flower',
  'palette',
];

const TOP_LEVEL_ORDER = [
  'pageTitle',
  'headerEyebrow',
  'headerSubtitle',
  'recipient',
  'sender',
  'monthsaries',
  'reply',
  'encryption',
  'bouquets',
];

const CONFIG_HEADER = `// ============================================================================
//  Garden settings (public metadata only; letters & secrets are encrypted).
//  Edit private letters, whispers, music links, and replyEndpoint inside
//  letters.private.js (gitignored), then run:
//    npm run encrypt
//  To restore letters.private.js from an encrypted config.js, run:
//    npm run decrypt
// ============================================================================
`;

const PRIVATE_HEADER = `// ============================================================================
//  Private letters and secrets (DO NOT COMMIT — listed in .gitignore).
//  Edit replyEndpoint and each bouquet's letter, bloomWhispers, budWhisper,
//  allWhispersFound, and music here, then run:
//    npm run encrypt
//  to seal your changes into config.js.
// ============================================================================
`;

function usage() {
  return 'Usage: node scripts/vault-cli.mjs <init|encrypt|decrypt> [--force] [--rotate-salt]';
}

function parseArgs(argv) {
  let command = null;
  let force = false;
  let rotateSalt = false;
  for (const arg of argv) {
    if (arg === '--force') {
      force = true;
    } else if (arg === '--rotate-salt') {
      rotateSalt = true;
    } else if (arg === '-h' || arg === '--help') {
      console.log(usage());
      process.exit(0);
    } else if (arg.startsWith('-')) {
      throw new Error(`Unknown flag "${arg}".\n${usage()}`);
    } else if (!command) {
      command = arg;
    } else {
      throw new Error(`Unexpected argument "${arg}".\n${usage()}`);
    }
  }
  if (!command || !['init', 'encrypt', 'decrypt'].includes(command)) {
    throw new Error(usage());
  }
  return { command, force, rotateSalt };
}

function promptHidden(label) {
  if (!process.stdin.isTTY) {
    throw new Error(
      'No interactive TTY detected. Set VAULT_PASSPHRASE in the environment or run in a terminal.'
    );
  }
  return new Promise((resolve, reject) => {
    const stdin = process.stdin;
    const stdout = process.stdout;
    const prevRaw = stdin.isRaw;
    const chars = [];
    let settled = false;

    const cleanup = () => {
      stdin.removeListener('data', onData);
      if (typeof stdin.setRawMode === 'function') {
        stdin.setRawMode(Boolean(prevRaw));
      }
      stdin.pause();
    };

    const finish = (err, value) => {
      if (settled) return;
      settled = true;
      cleanup();
      stdout.write('\n');
      if (err) {
        reject(err);
      } else {
        resolve(value);
      }
    };

    let inEscape = false;
    const onData = (chunk) => {
      const str = typeof chunk === 'string' ? chunk : chunk.toString('utf8');
      for (const ch of str) {
        if (inEscape) {
          if ((ch >= 'A' && ch <= 'Z') || (ch >= 'a' && ch <= 'z') || ch === '~') {
            inEscape = false;
          }
          continue;
        }
        if (ch === '\u001b') {
          inEscape = true;
          continue;
        }
        if (ch === '\u0003') {
          const err = new Error('Cancelled.');
          err.exitCode = 130;
          finish(err);
          return;
        }
        if (ch === '\r' || ch === '\n') {
          finish(null, chars.join(''));
          return;
        }
        if (ch === '\u0004') {
          finish(null, chars.join(''));
          return;
        }
        if (ch === '\u007f' || ch === '\b') {
          chars.pop();
          continue;
        }
        if (ch.codePointAt(0) < 0x20) {
          continue;
        }
        chars.push(ch);
      }
    };

    stdin.setEncoding('utf8');
    if (typeof stdin.setRawMode === 'function') {
      stdin.setRawMode(true);
    }
    stdin.resume();
    stdin.on('data', onData);
    stdout.write(label);
  });
}

async function getPassphrase({ confirm = false } = {}) {
  if (process.env.VAULT_PASSPHRASE !== undefined) {
    if (!process.env.VAULT_PASSPHRASE) {
      throw new Error('VAULT_PASSPHRASE must not be empty.');
    }
    return process.env.VAULT_PASSPHRASE;
  }
  const first = await promptHidden('Passphrase: ');
  if (!first) {
    throw new Error('Passphrase cannot be empty.');
  }
  if (confirm) {
    const second = await promptHidden('Confirm passphrase: ');
    if (first !== second) {
      throw new Error('Passphrases do not match.');
    }
  }
  return first;
}

function readConfig(configPath) {
  if (!fs.existsSync(configPath)) {
    throw new Error(`${CONFIG_FILENAME} not found at ${configPath}`);
  }
  const code = fs.readFileSync(configPath, 'utf8');
  const sandbox = { window: {} };
  try {
    vm.runInNewContext(code, sandbox, { timeout: 500, filename: CONFIG_FILENAME });
  } catch (err) {
    throw new Error(`Could not read ${CONFIG_FILENAME}: ${err.message}`);
  }
  const cfg = sandbox.window.BOUQUET_CONFIG;
  if (!cfg || typeof cfg !== 'object') {
    throw new Error(`${CONFIG_FILENAME} must set window.BOUQUET_CONFIG`);
  }
  return cfg;
}

async function readPrivateFile(privatePath) {
  const url = `${pathToFileURL(privatePath).href}?t=${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const mod = await import(url);
  const data = mod && mod.default;
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error(`${PRIVATE_FILENAME} must default-export an object`);
  }
  if (
    data.bouquets !== undefined &&
    (!data.bouquets || typeof data.bouquets !== 'object' || Array.isArray(data.bouquets))
  ) {
    throw new Error(`${PRIVATE_FILENAME}: "bouquets" must be an object keyed by bouquet id`);
  }
  return data;
}

function stringifySafe(value) {
  return JSON.stringify(value, null, 2)
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function formatConfigJs(cfg) {
  return `${CONFIG_HEADER}\nwindow.BOUQUET_CONFIG = ${stringifySafe(cfg)};\n`;
}

function formatPrivateJs(data) {
  return `${PRIVATE_HEADER}\nexport default ${stringifySafe(data)};\n`;
}

function writeFileAtomic(filePath, content, mode) {
  const dir = path.dirname(filePath);
  const tmp = path.join(dir, `.${path.basename(filePath)}.${process.pid}.${Date.now()}.tmp`);
  try {
    fs.writeFileSync(tmp, content, mode !== undefined ? { encoding: 'utf8', mode } : 'utf8');
    fs.renameSync(tmp, filePath);
  } catch (err) {
    try {
      fs.unlinkSync(tmp);
    } catch {
      // ignore cleanup error
    }
    throw err;
  }
}

function computeHasSong(music) {
  return Boolean(
    music &&
    typeof music === 'object' &&
    music.enabled !== false &&
    typeof music.url === 'string' &&
    music.url.trim()
  );
}

function pickSensitiveFields(source) {
  const out = {};
  for (const field of SENSITIVE_FIELDS) {
    if (source && source[field] !== undefined) {
      out[field] = structuredClone(source[field]);
    }
  }
  return out;
}

function hasAnySensitiveField(entry) {
  return SENSITIVE_FIELDS.some((field) => entry && entry[field] !== undefined);
}

function buildStructuralEntry(entry, id) {
  const out = {};
  for (const field of STRUCTURAL_FIELDS) {
    if (field === 'id') {
      out.id = id;
    } else if (entry && entry[field] !== undefined) {
      out[field] = structuredClone(entry[field]);
    }
  }
  if (entry && typeof entry === 'object') {
    for (const [k, v] of Object.entries(entry)) {
      if (
        STRUCTURAL_FIELDS.includes(k) ||
        SENSITIVE_FIELDS.includes(k) ||
        k === 'sealed' ||
        k === 'hasSong'
      ) {
        continue;
      }
      if (v !== undefined) {
        out[k] = structuredClone(v);
      }
    }
  }
  return out;
}

function assembleConfig(baseCfg, { reply, encryption, bouquets }) {
  const out = {};
  for (const key of TOP_LEVEL_ORDER) {
    if (key === 'reply') {
      out.reply = reply;
    } else if (key === 'encryption') {
      out.encryption = encryption;
    } else if (key === 'bouquets') {
      out.bouquets = bouquets;
    } else if (baseCfg[key] !== undefined) {
      out[key] = structuredClone(baseCfg[key]);
    }
  }
  for (const [k, v] of Object.entries(baseCfg)) {
    if (!TOP_LEVEL_ORDER.includes(k) && v !== undefined) {
      out[k] = structuredClone(v);
    }
  }
  return out;
}

function getReplyLabel(cfg) {
  return cfg.reply && typeof cfg.reply.label === 'string' && cfg.reply.label
    ? cfg.reply.label
    : 'Send a heart back';
}

function assertValidNewConfig(newCfg) {
  const { errors, warnings } = validateConfig(newCfg);
  if (errors.length) {
    throw new Error(`Refusing to write invalid ${CONFIG_FILENAME}:\n  - ${errors.join('\n  - ')}`);
  }
  return warnings;
}

async function runInit(cfg, configPath, privatePath, { force }) {
  if (cfg.encryption !== undefined) {
    throw new Error(
      `${CONFIG_FILENAME} is already encrypted. Run "npm run decrypt" to restore ${PRIVATE_FILENAME}, or "npm run encrypt" to re-encrypt edits.`
    );
  }
  if (fs.existsSync(privatePath) && !force) {
    throw new Error(
      `${PRIVATE_FILENAME} already exists. Pass --force to overwrite it, or run "npm run encrypt" instead.`
    );
  }

  const replyEndpoint =
    cfg.reply && typeof cfg.reply.endpoint === 'string' ? cfg.reply.endpoint.trim() : '';
  if (replyEndpoint && !/^https:\/\//i.test(replyEndpoint)) {
    throw new Error('reply.endpoint should start with https://');
  }

  const privateData = {
    replyEndpoint,
    bouquets: {},
  };

  const rawBouquets = Array.isArray(cfg.bouquets) ? cfg.bouquets : [];
  const entriesWithPrivate = rawBouquets.map((entry, i) => {
    const id = (entry && entry.id) || `bouquet-${i}`;
    const priv = pickSensitiveFields(entry);
    if (Object.keys(priv).length > 0) {
      privateData.bouquets[id] = priv;
    }
    return { entry, id, priv };
  });

  const passphrase = await getPassphrase({ confirm: true });
  const { header, key } = await createVaultHeader(passphrase);

  const reply = { label: getReplyLabel(cfg) };
  if (replyEndpoint) {
    reply.sealed = await sealJson(replyEndpoint, key, REPLY_AAD);
  }

  const newBouquets = [];
  for (const { entry, id, priv } of entriesWithPrivate) {
    const out = buildStructuralEntry(entry, id);
    if (Object.keys(priv).length > 0) {
      out.hasSong = computeHasSong(priv.music);
      out.sealed = await sealJson(priv, key, id);
    } else if (entry && entry.sealed !== undefined) {
      out.sealed = entry.sealed;
      if (entry.hasSong !== undefined) {
        out.hasSong = Boolean(entry.hasSong);
      }
    }
    newBouquets.push(out);
  }

  const newCfg = assembleConfig(cfg, { reply, encryption: header, bouquets: newBouquets });
  const warnings = assertValidNewConfig(newCfg);

  writeFileAtomic(privatePath, formatPrivateJs(privateData), 0o600);
  writeFileAtomic(configPath, formatConfigJs(newCfg));

  console.log(
    `[vault] Initialized encryption: wrote ${Object.keys(privateData.bouquets).length} bouquet(s) to ${PRIVATE_FILENAME} and sealed ${CONFIG_FILENAME}.`
  );
  warnings.forEach((w) => console.warn(`[config.js] ${w}`));
}

async function runEncrypt(cfg, configPath, privatePath, { force, rotateSalt }) {
  if (!fs.existsSync(privatePath)) {
    if (cfg.encryption === undefined) {
      return runInit(cfg, configPath, privatePath, { force });
    }
    throw new Error(
      `${PRIVATE_FILENAME} not found. Run "npm run decrypt" first to restore it.`
    );
  }

  const privateData = await readPrivateFile(privatePath);
  const privateBouquets = privateData.bouquets || {};
  const rawBouquets = Array.isArray(cfg.bouquets) ? cfg.bouquets : [];
  const hasExistingEncryption = cfg.encryption !== undefined;

  if (hasExistingEncryption && rotateSalt) {
    const missingSealed = [];
    rawBouquets.forEach((entry, i) => {
      const id = (entry && entry.id) || `bouquet-${i}`;
      if (
        entry &&
        entry.sealed !== undefined &&
        !Object.prototype.hasOwnProperty.call(privateBouquets, id)
      ) {
        missingSealed.push(id);
      }
    });
    if (missingSealed.length > 0) {
      throw new Error(
        `Cannot rotate salt: sealed bouquet(s) missing from ${PRIVATE_FILENAME} (${missingSealed.join(', ')}). Run "npm run decrypt" first so nothing becomes unrecoverable.`
      );
    }
    if (
      cfg.reply &&
      cfg.reply.sealed !== undefined &&
      !Object.prototype.hasOwnProperty.call(privateData, 'replyEndpoint')
    ) {
      throw new Error(
        `Cannot rotate salt: reply.sealed is present in ${CONFIG_FILENAME} but replyEndpoint is missing from ${PRIVATE_FILENAME}. Run "npm run decrypt" first.`
      );
    }
  }

  let header;
  let key;
  if (hasExistingEncryption && !rotateSalt) {
    const passphrase = await getPassphrase({ confirm: false });
    key = await deriveVaultKey(passphrase, cfg.encryption.salt, cfg.encryption.iterations);
    const ok = await verifyVaultKey(cfg.encryption, key);
    if (!ok) {
      throw new Error(`Wrong passphrase. ${CONFIG_FILENAME} was not modified.`);
    }
    header = cfg.encryption;
  } else {
    const passphrase = await getPassphrase({ confirm: true });
    const created = await createVaultHeader(passphrase);
    header = created.header;
    key = created.key;
  }

  const reply = { label: getReplyLabel(cfg) };
  if (Object.prototype.hasOwnProperty.call(privateData, 'replyEndpoint')) {
    const ep =
      typeof privateData.replyEndpoint === 'string' ? privateData.replyEndpoint.trim() : '';
    if (ep) {
      if (!/^https:\/\//i.test(ep)) {
        throw new Error(`replyEndpoint in ${PRIVATE_FILENAME} should start with https://`);
      }
      reply.sealed = await sealJson(ep, key, REPLY_AAD);
    }
  } else if (cfg.reply && cfg.reply.sealed !== undefined) {
    reply.sealed = cfg.reply.sealed;
  }

  const matchedIds = new Set();
  const newBouquets = [];
  let sealedCount = 0;

  for (let i = 0; i < rawBouquets.length; i += 1) {
    const entry = rawBouquets[i];
    const id = (entry && entry.id) || `bouquet-${i}`;
    const out = buildStructuralEntry(entry, id);

    if (Object.prototype.hasOwnProperty.call(privateBouquets, id)) {
      const privObj = privateBouquets[id];
      if (!privObj || typeof privObj !== 'object' || Array.isArray(privObj)) {
        throw new Error(`${PRIVATE_FILENAME}: bouquet "${id}" must be an object`);
      }
      matchedIds.add(id);
      const payload = pickSensitiveFields(privObj);
      out.hasSong = computeHasSong(payload.music);
      out.sealed = await sealJson(payload, key, id);
      sealedCount += 1;
    } else if (entry && entry.sealed !== undefined) {
      if (entry.hasSong !== undefined) {
        out.hasSong = Boolean(entry.hasSong);
      }
      out.sealed = entry.sealed;
    } else if (hasAnySensitiveField(entry)) {
      throw new Error(
        `Bouquet "${id}" in ${CONFIG_FILENAME} has plaintext sensitive fields not found in ${PRIVATE_FILENAME}. Move them into ${PRIVATE_FILENAME} before running "npm run encrypt".`
      );
    }
    newBouquets.push(out);
  }

  for (const id of Object.keys(privateBouquets)) {
    if (!matchedIds.has(id)) {
      console.warn(
        `[vault] Warning: ${PRIVATE_FILENAME} has data for "${id}", which has no matching entry in ${CONFIG_FILENAME}.`
      );
    }
  }

  const newCfg = assembleConfig(cfg, { reply, encryption: header, bouquets: newBouquets });
  const warnings = assertValidNewConfig(newCfg);

  writeFileAtomic(configPath, formatConfigJs(newCfg));
  console.log(
    `[vault] Encrypted ${sealedCount} bouquet(s) into ${CONFIG_FILENAME}${rotateSalt ? ' with a rotated salt' : ''}.`
  );
  warnings.forEach((w) => console.warn(`[config.js] ${w}`));
}

async function runDecrypt(cfg, privatePath, { force }) {
  if (cfg.encryption === undefined) {
    throw new Error(`${CONFIG_FILENAME} does not have an encryption block.`);
  }
  if (fs.existsSync(privatePath) && !force) {
    throw new Error(
      `${PRIVATE_FILENAME} already exists. Pass --force to overwrite it.`
    );
  }

  const passphrase = await getPassphrase({ confirm: false });
  const key = await deriveVaultKey(passphrase, cfg.encryption.salt, cfg.encryption.iterations);
  const ok = await verifyVaultKey(cfg.encryption, key);
  if (!ok) {
    throw new Error(`Wrong passphrase. ${PRIVATE_FILENAME} was not written.`);
  }

  let replyEndpoint = '';
  if (cfg.reply && cfg.reply.sealed !== undefined) {
    if (!isSealedToken(cfg.reply.sealed)) {
      throw new Error(`reply.sealed in ${CONFIG_FILENAME} is not a valid sealed token.`);
    }
    const decryptedReply = await unsealJson(cfg.reply.sealed, key, REPLY_AAD);
    if (typeof decryptedReply !== 'string') {
      throw new Error('Decrypted reply.sealed payload is not a string.');
    }
    replyEndpoint = decryptedReply;
  }

  const bouquets = {};
  const rawBouquets = Array.isArray(cfg.bouquets) ? cfg.bouquets : [];
  for (let i = 0; i < rawBouquets.length; i += 1) {
    const entry = rawBouquets[i];
    if (!entry || entry.sealed === undefined) {
      continue;
    }
    const id = entry.id || `bouquet-${i}`;
    if (!isSealedToken(entry.sealed)) {
      throw new Error(`bouquet "${id}": sealed value is not a valid sealed token.`);
    }
    const payload = await unsealJson(entry.sealed, key, id);
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      throw new Error(`bouquet "${id}": decrypted payload is not an object.`);
    }
    bouquets[id] = pickSensitiveFields(payload);
  }

  writeFileAtomic(privatePath, formatPrivateJs({ replyEndpoint, bouquets }), 0o600);
  console.log(
    `[vault] Decrypted ${Object.keys(bouquets).length} bouquet(s) into ${PRIVATE_FILENAME}.`
  );
}

async function main() {
  const { command, force, rotateSalt } = parseArgs(process.argv.slice(2));
  const cwd = process.cwd();
  const configPath = path.join(cwd, CONFIG_FILENAME);
  const privatePath = path.join(cwd, PRIVATE_FILENAME);
  const cfg = readConfig(configPath);

  if (command === 'init') {
    await runInit(cfg, configPath, privatePath, { force });
  } else if (command === 'encrypt') {
    await runEncrypt(cfg, configPath, privatePath, { force, rotateSalt });
  } else if (command === 'decrypt') {
    await runDecrypt(cfg, privatePath, { force });
  }
}

main().catch((err) => {
  console.error(`[vault] Error: ${err && err.message ? err.message : err}`);
  process.exit(err && Number.isInteger(err.exitCode) ? err.exitCode : 1);
});
