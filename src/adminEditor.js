// ============================================================================
//  In-app encrypted Admin Editor.
//  Unlocked via the secret bottom-left trigger (preview/admin passphrase).
//  Lets the owner edit bouquets, letters, whispers, music, and reply settings
//  right in the browser, encrypts all sensitive fields with AES-256-GCM
//  (100% compatible with scripts/vault-cli.mjs), and commits config.js
//  directly to GitHub via the Contents API.
// ============================================================================

import { FLOWERS, PALETTES } from './bouquetModel.js';
import { buildGarden, validateConfig, isOpenAt } from './garden.js';
import {
  createVaultHeader,
  deriveVaultKey,
  verifyVaultKey,
  sealJson,
  unsealJson,
  isSealedToken,
} from './vault.js';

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

const REPLY_AAD = '__reply__';
const GITHUB_TOKEN_SESSION_KEY = 'for-you-admin-gh-token-session';
const GITHUB_TOKEN_LOCAL_KEY = 'for-you-admin-gh-token-local';
const GITHUB_REPO_LOCAL_KEY = 'for-you-admin-gh-repo';

const DEFAULT_REPO = 'oldjoninn/for-you';
const DEFAULT_BRANCH = 'main';
const DEFAULT_PATH = 'config.js';

const CONFIG_HEADER = `// ============================================================================
//  Garden settings (public metadata only; letters & secrets are encrypted).
//  Edited via the in-app Admin Editor or local vault CLI:
//    npm run encrypt   /   npm run decrypt
// ============================================================================
`;

const FLOWER_LABELS = {
  lily: 'Lily',
  poinsettia: 'Poinsettia',
  peony: 'Peony',
  cosmos: 'Cosmos',
  chrysanthemum: 'Chrysanthemum',
  narcissus: 'Narcissus',
  carnation: 'Carnation',
  violet: 'Violet',
  daisy: 'Daisy',
  'lily-of-the-valley': 'Lily of the valley',
  rose: 'Rose',
  larkspur: 'Larkspur',
  poppy: 'Poppy',
  none: 'None (empty wrap)',
};

function deepClone(value) {
  if (typeof structuredClone === 'function') {
    return structuredClone(value);
  }
  return JSON.parse(JSON.stringify(value));
}

function stringifySafe(value) {
  return JSON.stringify(value, null, 2)
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function formatConfigJs(cfg) {
  return `${CONFIG_HEADER}\nwindow.BOUQUET_CONFIG = ${stringifySafe(cfg)};\n`;
}

function utf8ToBase64(text) {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function slugifyId(text, existingIds) {
  const base = String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'bouquet';
  if (!existingIds.has(base)) {
    return base;
  }
  let n = 2;
  while (existingIds.has(`${base}-${n}`)) {
    n += 1;
  }
  return `${base}-${n}`;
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

function normalizePages(letter) {
  if (!letter || typeof letter !== 'object') {
    return [['']];
  }
  if (Array.isArray(letter.pages) && letter.pages.length) {
    return letter.pages.map((page) => {
      if (Array.isArray(page)) {
        return page.map((p) => String(p == null ? '' : p));
      }
      if (page && Array.isArray(page.paragraphs)) {
        return page.paragraphs.map((p) => String(p == null ? '' : p));
      }
      return [String(page == null ? '' : page)];
    });
  }
  if (Array.isArray(letter.paragraphs) && letter.paragraphs.length) {
    return [letter.paragraphs.map((p) => String(p == null ? '' : p))];
  }
  return [['']];
}

function pageToTextarea(paragraphs) {
  return (Array.isArray(paragraphs) ? paragraphs : [])
    .map((p) => String(p == null ? '' : p))
    .join('\n\n');
}

function textareaToParagraphs(text) {
  const parts = String(text || '')
    .replace(/\r\n/g, '\n')
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
  return parts.length ? parts : [''];
}

function normalizeBouquetDraft(entry, senderDefault = '') {
  const letter = (entry && entry.letter && typeof entry.letter === 'object') ? entry.letter : {};
  const photo = (letter.photo && typeof letter.photo === 'object') ? letter.photo : {};
  const music = (entry && entry.music && typeof entry.music === 'object') ? entry.music : {};
  const rawWhispers = Array.isArray(entry && entry.bloomWhispers) ? entry.bloomWhispers : [];
  const bloomWhispers = Array.from({ length: 5 }, (_, i) => String(rawWhispers[i] || ''));

  return {
    id: String((entry && entry.id) || ''),
    occasion: String((entry && entry.occasion) || ''),
    heading: String((entry && entry.heading) || ''),
    opensOn: entry && entry.opensOn != null ? String(entry.opensOn) : '',
    hidden: Boolean(entry && entry.hidden),
    flower: entry && entry.flower ? String(entry.flower) : 'lily',
    palette: entry && entry.palette ? String(entry.palette) : '',
    letter: {
      date: String(letter.date || ''),
      greeting: String(letter.greeting || 'Dearest,'),
      pages: normalizePages(letter),
      closing: String(letter.closing || 'With all my heart,'),
      signature: String(letter.signature != null ? letter.signature : senderDefault),
      postscript: String(letter.postscript || ''),
      photo: {
        src: String(photo.src || ''),
        caption: String(photo.caption || ''),
      },
    },
    bloomWhispers,
    budWhisper: String((entry && entry.budWhisper) || ''),
    allWhispersFound: String((entry && entry.allWhispersFound) || ''),
    music: {
      enabled: Boolean(music.enabled),
      label: String(music.label || 'Our Song'),
      title: String(music.title || ''),
      artist: String(music.artist || ''),
      url: String(music.url || ''),
    },
    _generated: Boolean(entry && entry.generated),
    _explicit: Boolean(entry && !entry.generated),
    _dirty: false,
    _sealedRaw: entry && typeof entry.sealed === 'string' ? entry.sealed : null,
  };
}

function readStoredGitHubToken() {
  try {
    const local = window.localStorage.getItem(GITHUB_TOKEN_LOCAL_KEY);
    if (local) {
      return { token: local, remember: true };
    }
  } catch {
    // storage may be blocked
  }
  try {
    const session = window.sessionStorage.getItem(GITHUB_TOKEN_SESSION_KEY);
    if (session) {
      return { token: session, remember: false };
    }
  } catch {
    // storage may be blocked
  }
  return { token: '', remember: false };
}

function saveStoredGitHubToken(token, remember) {
  const clean = String(token || '').trim();
  try {
    window.sessionStorage.removeItem(GITHUB_TOKEN_SESSION_KEY);
    window.localStorage.removeItem(GITHUB_TOKEN_LOCAL_KEY);
    if (!clean) {
      return;
    }
    if (remember) {
      window.localStorage.setItem(GITHUB_TOKEN_LOCAL_KEY, clean);
    } else {
      window.sessionStorage.setItem(GITHUB_TOKEN_SESSION_KEY, clean);
    }
  } catch {
    // storage may be blocked
  }
}

function clearStoredGitHubToken() {
  try {
    window.sessionStorage.removeItem(GITHUB_TOKEN_SESSION_KEY);
    window.localStorage.removeItem(GITHUB_TOKEN_LOCAL_KEY);
  } catch {
    // storage may be blocked
  }
}

function readStoredRepoSettings() {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(GITHUB_REPO_LOCAL_KEY) || 'null');
    if (parsed && typeof parsed === 'object') {
      return {
        repo: typeof parsed.repo === 'string' && parsed.repo.trim() ? parsed.repo.trim() : DEFAULT_REPO,
        branch: typeof parsed.branch === 'string' && parsed.branch.trim() ? parsed.branch.trim() : DEFAULT_BRANCH,
        path: typeof parsed.path === 'string' && parsed.path.trim() ? parsed.path.trim() : DEFAULT_PATH,
      };
    }
  } catch {
    // ignore
  }
  return { repo: DEFAULT_REPO, branch: DEFAULT_BRANCH, path: DEFAULT_PATH };
}

function saveStoredRepoSettings(settings) {
  try {
    window.localStorage.setItem(GITHUB_REPO_LOCAL_KEY, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

function hasConfigEncryption(cfg) {
  const enc = cfg && cfg.encryption;
  return Boolean(
    enc &&
    typeof enc === 'object' &&
    typeof enc.salt === 'string' &&
    enc.salt &&
    typeof enc.check === 'string' &&
    enc.check
  );
}

/**
 * Builds an encrypted, schema-validated config object ready to write to config.js.
 * Plaintext sensitive fields are NEVER left on the returned object.
 */
export async function buildEncryptedConfig({
  baseConfig,
  draftBouquets,
  replyLabel,
  replyEndpoint,
  recipient,
  sender,
  vaultKey,
  encryptionHeader,
}) {
  if (!vaultKey || !encryptionHeader) {
    throw new Error('Encryption key and header are required before saving.');
  }

  const cleanReplyEndpoint = String(replyEndpoint || '').trim();
  if (cleanReplyEndpoint && !/^https:\/\//i.test(cleanReplyEndpoint)) {
    throw new Error('Reply endpoint must start with https://');
  }

  const reply = {
    label: String(replyLabel || '').trim() || 'Send a heart back',
  };
  if (cleanReplyEndpoint) {
    reply.sealed = await sealJson(cleanReplyEndpoint, vaultKey, REPLY_AAD);
  }

  const bouquets = [];
  for (let i = 0; i < draftBouquets.length; i += 1) {
    const b = draftBouquets[i];
    // Keep untouched generated monthsaries implicit so the monthsaries rule stays clean
    if (b._generated && !b._explicit && !b._dirty) {
      continue;
    }

    const structural = {};
    for (const field of STRUCTURAL_FIELDS) {
      if (field === 'id') {
        structural.id = b.id;
      } else if (field === 'hidden') {
        if (b.hidden) {
          structural.hidden = true;
        }
      } else if (field === 'palette') {
        if (b.palette) {
          structural.palette = b.palette;
        }
      } else if (field === 'opensOn') {
        if (b.opensOn && b.opensOn.trim()) {
          structural.opensOn = b.opensOn.trim();
        }
      } else if (b[field] !== undefined && b[field] !== '') {
        structural[field] = b[field];
      }
    }

    const sensitive = {
      letter: {
        date: b.letter.date,
        greeting: b.letter.greeting,
        pages: b.letter.pages.map((pg) => pg.map((p) => String(p))),
        closing: b.letter.closing,
        signature: b.letter.signature,
        postscript: b.letter.postscript,
        photo: {
          src: b.letter.photo.src.trim(),
          caption: b.letter.photo.caption,
        },
      },
      music: {
        enabled: Boolean(b.music.enabled),
        label: b.music.label || 'Our Song',
        title: b.music.title || '',
        artist: b.music.artist || '',
        url: b.music.url.trim(),
      },
    };

    if (b.flower !== 'none') {
      const whispers = b.bloomWhispers.map((w) => w.trim()).filter(Boolean);
      if (whispers.length) {
        sensitive.bloomWhispers = b.bloomWhispers.map((w) => w.trim());
      }
      if (b.budWhisper.trim()) {
        sensitive.budWhisper = b.budWhisper.trim();
      }
      if (b.allWhispersFound.trim()) {
        sensitive.allWhispersFound = b.allWhispersFound.trim();
      }
    }

    structural.hasSong = computeHasSong(sensitive.music);
    structural.sealed = await sealJson(sensitive, vaultKey, structural.id);
    bouquets.push(structural);
  }

  const out = {};
  const mergedBase = {
    ...baseConfig,
    recipient: String(recipient || '').trim() || baseConfig.recipient || 'My Love',
    sender: String(sender || '').trim() || baseConfig.sender || 'Yours Always',
  };

  for (const key of TOP_LEVEL_ORDER) {
    if (key === 'reply') {
      out.reply = reply;
    } else if (key === 'encryption') {
      out.encryption = deepClone(encryptionHeader);
    } else if (key === 'bouquets') {
      out.bouquets = bouquets;
    } else if (mergedBase[key] !== undefined) {
      out[key] = deepClone(mergedBase[key]);
    }
  }
  for (const [k, v] of Object.entries(mergedBase)) {
    if (!TOP_LEVEL_ORDER.includes(k) && v !== undefined) {
      out[k] = deepClone(v);
    }
  }

  const { errors } = validateConfig(out);
  if (errors.length) {
    throw new Error(`Invalid garden config:\n• ${errors.join('\n• ')}`);
  }

  return out;
}

/**
 * Builds an in-memory preview config (plain objects on bouquets) for immediate
 * live preview in the current admin tab without committing.
 */
function buildPreviewConfig({
  baseConfig,
  draftBouquets,
  replyLabel,
  replyEndpoint,
  recipient,
  sender,
}) {
  const bouquets = [];
  for (let i = 0; i < draftBouquets.length; i += 1) {
    const b = draftBouquets[i];
    if (b._generated && !b._explicit && !b._dirty) {
      continue;
    }
    const entry = {
      id: b.id,
      occasion: b.occasion,
      heading: b.heading,
      flower: b.flower,
      letter: deepClone(b.letter),
      music: deepClone(b.music),
    };
    if (b.opensOn && b.opensOn.trim()) {
      entry.opensOn = b.opensOn.trim();
    }
    if (b.palette) {
      entry.palette = b.palette;
    }
    if (b.hidden) {
      entry.hidden = true;
    }
    if (b.flower !== 'none') {
      entry.bloomWhispers = b.bloomWhispers.map((w) => w.trim());
      if (b.budWhisper.trim()) entry.budWhisper = b.budWhisper.trim();
      if (b.allWhispersFound.trim()) entry.allWhispersFound = b.allWhispersFound.trim();
    }
    bouquets.push(entry);
  }

  const next = deepClone(baseConfig);
  next.recipient = String(recipient || '').trim() || next.recipient || 'My Love';
  next.sender = String(sender || '').trim() || next.sender || 'Yours Always';
  next.reply = {
    label: String(replyLabel || '').trim() || 'Send a heart back',
    endpoint: String(replyEndpoint || '').trim(),
  };
  delete next.encryption;
  next.bouquets = bouquets;
  return next;
}

async function commitConfigToGitHub({ repo, branch, filePath, token, content, message }) {
  const cleanRepo = String(repo || '').trim().replace(/^https?:\/\/github\.com\//i, '').replace(/\.git$/, '');
  if (!/^[^/\s]+\/[^/\s]+$/.test(cleanRepo)) {
    throw new Error('Repository must be in "owner/repo" format (e.g. oldjoninn/for-you).');
  }
  const cleanPath = String(filePath || DEFAULT_PATH).trim().replace(/^\/+/, '');
  const cleanBranch = String(branch || DEFAULT_BRANCH).trim();
  const apiUrl = `https://api.github.com/repos/${cleanRepo}/contents/${cleanPath}`;
  const headers = {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  };

  let sha = null;
  const getRes = await fetch(`${apiUrl}?ref=${encodeURIComponent(cleanBranch)}`, { headers });
  if (getRes.ok) {
    const meta = await getRes.json();
    sha = meta && meta.sha ? meta.sha : null;
  } else if (getRes.status === 401) {
    throw new Error('GitHub token was rejected (401). Check that it has not expired.');
  } else if (getRes.status === 403) {
    throw new Error('GitHub token lacks permission (403). Ensure Contents: Read & Write is granted for this repo.');
  } else if (getRes.status !== 404) {
    const body = await getRes.text().catch(() => '');
    throw new Error(`Could not read ${cleanPath} from GitHub (${getRes.status}): ${body.slice(0, 140)}`);
  }

  const putBody = {
    message: message || 'Update encrypted garden letters via admin editor',
    content: utf8ToBase64(content),
    branch: cleanBranch,
  };
  if (sha) {
    putBody.sha = sha;
  }

  const putRes = await fetch(apiUrl, {
    method: 'PUT',
    headers: {
      ...headers,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(putBody),
  });

  if (!putRes.ok) {
    let detail = '';
    try {
      const errJson = await putRes.json();
      detail = errJson && errJson.message ? errJson.message : '';
    } catch {
      detail = await putRes.text().catch(() => '');
    }
    if (putRes.status === 409) {
      throw new Error('Conflict (409): config.js changed on GitHub since it loaded. Reload the page and try again.');
    }
    if (putRes.status === 401 || putRes.status === 403) {
      throw new Error(`GitHub denied write access (${putRes.status}): ${detail || 'check token Contents: Read & Write permission.'}`);
    }
    throw new Error(`GitHub publish failed (${putRes.status}): ${detail || 'unknown error'}`);
  }

  const result = await putRes.json();
  return {
    commitUrl: result && result.commit && result.commit.html_url ? result.commit.html_url : null,
    commitSha: result && result.commit && result.commit.sha ? result.commit.sha.slice(0, 7) : '',
  };
}

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'className') {
      node.className = v;
    } else if (k === 'textContent') {
      node.textContent = v;
    } else if (k.startsWith('on') && typeof v === 'function') {
      node.addEventListener(k.slice(2).toLowerCase(), v);
    } else if (v === true) {
      node.setAttribute(k, '');
    } else {
      node.setAttribute(k, String(v));
    }
  }
  const list = Array.isArray(children) ? children : [children];
  for (const child of list) {
    if (child == null || child === false) continue;
    node.appendChild(typeof child === 'string' ? document.createTextNode(child) : child);
  }
  return node;
}

export function createAdminEditor({
  getConfig,
  getVaultKey,
  getDecryptedReplyEndpoint,
  getActiveBouquetId,
  onVaultKeyUnlocked,
  onApplyPreview,
  onPublished,
  onOpenChange,
}) {
  let backdrop = null;
  let isOpen = false;
  let lastFocus = null;

  // Working state
  let workingBaseConfig = null;
  let draftBouquets = [];
  let selectedKey = null; // bouquet id or '__settings__'
  let draftRecipient = '';
  let draftSender = '';
  let draftReplyLabel = '';
  let draftReplyEndpoint = '';

  // Vault state inside editor
  let editorVaultKey = null;
  let editorEncryptionHeader = null;
  let needsVaultUnlock = false;
  let needsEncryptionSetup = false;
  let newPassphrase = '';
  let confirmPassphrase = '';
  let unlockPassphrase = '';
  let vaultError = '';
  let vaultBusy = false;

  // GitHub state
  const storedTok = readStoredGitHubToken();
  const storedRepo = readStoredRepoSettings();
  let ghToken = storedTok.token;
  let ghRemember = storedTok.remember;
  let ghRepo = storedRepo.repo;
  let ghBranch = storedRepo.branch;
  let ghPath = storedRepo.path;
  let ghShowToken = false;
  let showRepoAdvanced = false;

  // UI status
  let statusKind = 'idle'; // 'idle' | 'busy' | 'ok' | 'error'
  let statusMessage = '';
  let statusLinkUrl = '';
  let statusLinkLabel = '';
  let hasUnsavedChanges = false;
  let publishing = false;

  function setStatus(kind, message, { url = '', label = '' } = {}) {
    statusKind = kind;
    statusMessage = message;
    statusLinkUrl = url;
    statusLinkLabel = label;
    renderStatus();
  }

  function markDirty() {
    hasUnsavedChanges = true;
    const active = getSelectedBouquet();
    if (active) {
      active._dirty = true;
      active._explicit = true;
    }
    if (statusKind === 'ok' || statusKind === 'idle') {
      setStatus('idle', 'Unsaved edits — preview or encrypt & publish when ready.');
    }
  }

  function getSelectedBouquet() {
    if (!selectedKey || selectedKey === '__settings__') {
      return null;
    }
    return draftBouquets.find((b) => b.id === selectedKey) || null;
  }

  async function hydrateFromLiveConfig() {
    const rawCfg = deepClone(getConfig() || {});
    workingBaseConfig = rawCfg;
    draftRecipient = String(rawCfg.recipient || 'My Love');
    draftSender = String(rawCfg.sender || 'Yours Always');
    draftReplyLabel = String((rawCfg.reply && rawCfg.reply.label) || 'Send a heart back');
    draftReplyEndpoint = String(
      getDecryptedReplyEndpoint() ||
      (rawCfg.reply && typeof rawCfg.reply.endpoint === 'string' ? rawCfg.reply.endpoint : '') ||
      ''
    );

    const encrypted = hasConfigEncryption(rawCfg);
    editorEncryptionHeader = encrypted ? deepClone(rawCfg.encryption) : null;
    editorVaultKey = getVaultKey() || null;
    needsEncryptionSetup = !encrypted;
    needsVaultUnlock = encrypted && !editorVaultKey;
    vaultError = '';
    unlockPassphrase = '';
    newPassphrase = '';
    confirmPassphrase = '';

    // Build full list including hidden bouquets and generated monthsaries
    const rawExplicitById = new Map();
    const rawBouquets = Array.isArray(rawCfg.bouquets) ? rawCfg.bouquets : [];
    rawBouquets.forEach((b, idx) => {
      if (b && typeof b === 'object') {
        const id = b.id || `bouquet-${idx}`;
        rawExplicitById.set(id, { ...b, id });
      }
    });

    // Use buildGarden on a copy with hidden stripped so hidden bouquets still appear in admin!
    const unhiddenCfg = deepClone(rawCfg);
    if (Array.isArray(unhiddenCfg.bouquets)) {
      unhiddenCfg.bouquets = unhiddenCfg.bouquets.map((b) => ({ ...b, hidden: false }));
    }
    const ordered = buildGarden(unhiddenCfg);
    draftBouquets = ordered.map((entry) => {
      const explicit = rawExplicitById.get(entry.id);
      const merged = explicit ? { ...entry, ...explicit, generated: false } : entry;
      const draft = normalizeBouquetDraft(merged, draftSender);
      draft._explicit = Boolean(explicit);
      draft._generated = !explicit;
      return draft;
    });

    if (encrypted && editorVaultKey) {
      await decryptAllDraftsWithKey(editorVaultKey);
    }

    const activeId = getActiveBouquetId();
    if (activeId && draftBouquets.some((b) => b.id === activeId)) {
      selectedKey = activeId;
    } else if (draftBouquets.length) {
      selectedKey = draftBouquets[0].id;
    } else {
      selectedKey = '__settings__';
    }
    hasUnsavedChanges = false;
    statusKind = 'idle';
    statusMessage = encrypted
      ? (needsVaultUnlock ? 'Enter your garden vault passphrase to decrypt letters.' : 'All letters decrypted in memory. Edits are encrypted before publishing.')
      : 'Encryption will be initialized on your first publish so no plaintext letters ever touch GitHub.';
    statusLinkUrl = '';
    statusLinkLabel = '';
  }

  async function decryptAllDraftsWithKey(key) {
    if (!key || !workingBaseConfig) return;
    if (
      workingBaseConfig.reply &&
      typeof workingBaseConfig.reply.sealed === 'string' &&
      isSealedToken(workingBaseConfig.reply.sealed)
    ) {
      try {
        const ep = await unsealJson(workingBaseConfig.reply.sealed, key, REPLY_AAD);
        if (typeof ep === 'string') {
          draftReplyEndpoint = ep;
        }
      } catch {
        // leave empty if corrupt
      }
    }

    for (let i = 0; i < draftBouquets.length; i += 1) {
      const b = draftBouquets[i];
      if (b._sealedRaw && isSealedToken(b._sealedRaw)) {
        try {
          const payload = await unsealJson(b._sealedRaw, key, b.id);
          if (payload && typeof payload === 'object' && !Array.isArray(payload)) {
            const hydrated = normalizeBouquetDraft({ ...b, ...payload }, draftSender);
            hydrated._explicit = b._explicit;
            hydrated._generated = b._generated;
            hydrated._dirty = b._dirty;
            hydrated._sealedRaw = b._sealedRaw;
            draftBouquets[i] = hydrated;
          }
        } catch (err) {
          console.warn(`Admin decrypt failed for "${b.id}":`, err);
        }
      }
    }
  }

  async function handleVaultUnlockSubmit(e) {
    e.preventDefault();
    if (vaultBusy || !editorEncryptionHeader) return;
    const phrase = unlockPassphrase;
    if (!phrase) {
      vaultError = 'Enter your garden vault passphrase.';
      render();
      return;
    }
    vaultBusy = true;
    vaultError = '';
    render();
    try {
      const key = await deriveVaultKey(
        phrase,
        editorEncryptionHeader.salt,
        editorEncryptionHeader.iterations
      );
      const ok = await verifyVaultKey(editorEncryptionHeader, key);
      if (!ok) {
        vaultError = 'That vault passphrase did not match.';
        return;
      }
      editorVaultKey = key;
      needsVaultUnlock = false;
      unlockPassphrase = '';
      await decryptAllDraftsWithKey(key);
      if (typeof onVaultKeyUnlocked === 'function') {
        await onVaultKeyUnlocked(key);
      }
      setStatus('idle', 'Vault unlocked. All letters decrypted in memory for editing.');
    } catch (err) {
      vaultError = err && err.message ? err.message : 'Could not unlock vault.';
    } finally {
      vaultBusy = false;
      render();
    }
  }

  function handleAddBouquet() {
    const ids = new Set(draftBouquets.map((b) => b.id));
    const id = slugifyId('new-bouquet', ids);
    const today = new Date();
    const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    const fresh = normalizeBouquetDraft({
      id,
      occasion: 'New Occasion',
      heading: `For ${draftRecipient || 'My Love'}`,
      opensOn: iso,
      flower: 'rose',
      letter: {
        date: today.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }),
        greeting: 'Dearest,',
        pages: [['Write your letter here...']],
        closing: 'With all my heart,',
        signature: draftSender || 'Yours Always',
        postscript: '',
        photo: { src: '', caption: '' },
      },
      bloomWhispers: ['', '', '', '', ''],
      budWhisper: '',
      allWhispersFound: '',
      music: { enabled: false, label: 'Our Song', title: '', artist: '', url: '' },
    }, draftSender);
    fresh._explicit = true;
    fresh._generated = false;
    fresh._dirty = true;
    draftBouquets.push(fresh);
    selectedKey = id;
    hasUnsavedChanges = true;
    setStatus('idle', `Added "${fresh.occasion}". Edit its details and click Encrypt & Publish.`);
    render();
  }

  function handleDeleteBouquet(bouquet) {
    if (!bouquet) return;
    if (draftBouquets.length <= 1) {
      setStatus('error', 'The garden must have at least one bouquet.');
      return;
    }
    const label = bouquet.occasion || bouquet.id;
    if (!window.confirm(`Remove "${label}" from the garden?`)) {
      return;
    }
    draftBouquets = draftBouquets.filter((b) => b.id !== bouquet.id);
    selectedKey = draftBouquets[0] ? draftBouquets[0].id : '__settings__';
    hasUnsavedChanges = true;
    setStatus('idle', `Removed "${label}". Click Encrypt & Publish to save.`);
    render();
  }

  function handlePreviewInGarden() {
    if (needsVaultUnlock) {
      setStatus('error', 'Unlock your garden vault passphrase first before previewing.');
      return;
    }
    const previewCfg = buildPreviewConfig({
      baseConfig: workingBaseConfig,
      draftBouquets,
      replyLabel: draftReplyLabel,
      replyEndpoint: draftReplyEndpoint,
      recipient: draftRecipient,
      sender: draftSender,
    });
    const targetId = selectedKey && selectedKey !== '__settings__' ? selectedKey : null;
    if (typeof onApplyPreview === 'function') {
      onApplyPreview(previewCfg, targetId);
    }
    close();
  }

  async function resolveKeyAndHeaderForPublish() {
    if (!needsEncryptionSetup) {
      if (!editorVaultKey || !editorEncryptionHeader) {
        throw new Error('Unlock your garden vault passphrase first so letters can be encrypted.');
      }
      return { key: editorVaultKey, header: editorEncryptionHeader };
    }

    const p1 = newPassphrase;
    const p2 = confirmPassphrase;
    if (!p1 || p1.length < 4) {
      throw new Error('Set a garden vault passphrase (at least 4 characters) in Encryption & GitHub settings before publishing.');
    }
    if (p1 !== p2) {
      throw new Error('Vault passphrase and confirmation do not match.');
    }
    const created = await createVaultHeader(p1);
    return { key: created.key, header: created.header };
  }

  async function handlePublishToGitHub() {
    if (publishing) return;
    if (needsVaultUnlock) {
      setStatus('error', 'Unlock your garden vault passphrase first.');
      return;
    }
    const token = String(ghToken || '').trim();
    if (!token) {
      selectedKey = '__settings__';
      setStatus('error', 'Paste your fine-grained GitHub token in Settings & Publish first.');
      render();
      return;
    }

    publishing = true;
    setStatus('busy', 'Encrypting all letters with AES-256-GCM...');
    renderFooterActions();

    try {
      const { key, header } = await resolveKeyAndHeaderForPublish();
      const encryptedCfg = await buildEncryptedConfig({
        baseConfig: workingBaseConfig,
        draftBouquets,
        replyLabel: draftReplyLabel,
        replyEndpoint: draftReplyEndpoint,
        recipient: draftRecipient,
        sender: draftSender,
        vaultKey: key,
        encryptionHeader: header,
      });
      const fileContent = formatConfigJs(encryptedCfg);

      setStatus('busy', `Committing encrypted ${ghPath} to ${ghRepo} (${ghBranch})...`);
      const { commitUrl, commitSha } = await commitConfigToGitHub({
        repo: ghRepo,
        branch: ghBranch,
        filePath: ghPath,
        token,
        content: fileContent,
        message: 'Update encrypted garden letters via admin editor',
      });

      saveStoredGitHubToken(token, ghRemember);
      saveStoredRepoSettings({ repo: ghRepo, branch: ghBranch, path: ghPath });

      editorVaultKey = key;
      editorEncryptionHeader = header;
      needsEncryptionSetup = false;
      newPassphrase = '';
      confirmPassphrase = '';
      workingBaseConfig = deepClone(encryptedCfg);
      hasUnsavedChanges = false;
      draftBouquets.forEach((b) => {
        b._dirty = false;
      });

      if (typeof onPublished === 'function') {
        await onPublished(encryptedCfg, {
          vaultKey: key,
          selectId: selectedKey && selectedKey !== '__settings__' ? selectedKey : null,
          replyEndpoint: draftReplyEndpoint.trim(),
        });
      }

      setStatus(
        'ok',
        `Published encrypted config.js${commitSha ? ` (${commitSha})` : ''}. GitHub Pages will update in ~30–60s.`,
        { url: commitUrl || '', label: commitUrl ? 'View commit' : '' }
      );
      render();
    } catch (err) {
      setStatus('error', err && err.message ? err.message : 'Failed to publish.');
    } finally {
      publishing = false;
      renderFooterActions();
    }
  }

  async function handleDownloadEncryptedConfig() {
    if (publishing) return;
    if (needsVaultUnlock) {
      setStatus('error', 'Unlock your garden vault passphrase first.');
      return;
    }
    try {
      const { key, header } = await resolveKeyAndHeaderForPublish();
      const encryptedCfg = await buildEncryptedConfig({
        baseConfig: workingBaseConfig,
        draftBouquets,
        replyLabel: draftReplyLabel,
        replyEndpoint: draftReplyEndpoint,
        recipient: draftRecipient,
        sender: draftSender,
        vaultKey: key,
        encryptionHeader: header,
      });
      const content = formatConfigJs(encryptedCfg);
      const blob = new Blob([content], { type: 'application/javascript;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'config.js';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setStatus('ok', 'Downloaded encrypted config.js.');
    } catch (err) {
      setStatus('error', err && err.message ? err.message : 'Could not build encrypted config.js.');
    }
  }

  // -------------------------------------------------------------------------
  // Rendering
  // -------------------------------------------------------------------------
  let sidebarListEl = null;
  let editorMainEl = null;
  let statusEl = null;
  let publishBtnEl = null;
  let encBadgeEl = null;

  function renderStatus() {
    if (!statusEl) return;
    statusEl.className = `admin-status is-${statusKind}`;
    statusEl.textContent = '';
    if (statusMessage) {
      statusEl.appendChild(document.createTextNode(statusMessage));
    }
    if (statusLinkUrl && statusLinkLabel) {
      statusEl.appendChild(document.createTextNode(' '));
      const a = el('a', {
        href: statusLinkUrl,
        target: '_blank',
        rel: 'noopener noreferrer',
        className: 'admin-status-link',
        textContent: statusLinkLabel,
      });
      statusEl.appendChild(a);
    }
  }

  function renderFooterActions() {
    if (publishBtnEl) {
      publishBtnEl.disabled = publishing || needsVaultUnlock;
      publishBtnEl.textContent = publishing ? 'Publishing…' : 'Encrypt & Publish';
    }
  }

  function renderSidebar() {
    if (!sidebarListEl) return;
    sidebarListEl.innerHTML = '';

    const settingsBtn = el(
      'button',
      {
        type: 'button',
        className: `admin-nav-item admin-nav-settings${selectedKey === '__settings__' ? ' is-active' : ''}`,
        onClick: () => {
          selectedKey = '__settings__';
          render();
        },
      },
      [
        el('span', { className: 'admin-nav-title', textContent: '⚙ Settings & GitHub' }),
        el('span', {
          className: 'admin-nav-sub',
          textContent: needsEncryptionSetup
            ? 'Set vault passphrase'
            : (ghToken ? 'Token ready' : 'Add GitHub token'),
        }),
      ]
    );
    sidebarListEl.appendChild(settingsBtn);

    const nowMs = Date.now();
    draftBouquets.forEach((b) => {
      const open = isOpenAt(b, nowMs);
      const badge = b.hidden
        ? 'Hidden'
        : (!open ? 'Locked' : (b._generated && !b._explicit ? 'Generated' : 'Open'));
      const btn = el(
        'button',
        {
          type: 'button',
          className: `admin-nav-item${selectedKey === b.id ? ' is-active' : ''}`,
          onClick: () => {
            selectedKey = b.id;
            render();
          },
        },
        [
          el('span', { className: 'admin-nav-title', textContent: b.occasion || b.id }),
          el('span', { className: 'admin-nav-meta' }, [
            el('span', { className: 'admin-nav-date', textContent: b.opensOn || 'Always open' }),
            el('span', { className: `admin-pill is-${badge.toLowerCase()}`, textContent: badge }),
          ]),
        ]
      );
      sidebarListEl.appendChild(btn);
    });
  }

  function renderVaultUnlockGate() {
    const form = el('form', { className: 'admin-vault-gate', onSubmit: handleVaultUnlockSubmit }, [
      el('h3', { className: 'admin-section-title', textContent: 'Unlock encrypted letters' }),
      el('p', {
        className: 'admin-hint',
        textContent: 'Enter your garden vault passphrase to decrypt all bouquets in memory before editing.',
      }),
      el('div', { className: 'admin-inline-row' }, [
        el('input', {
          type: 'password',
          className: 'admin-input',
          placeholder: 'Garden vault passphrase',
          value: unlockPassphrase,
          autocomplete: 'off',
          onInput: (e) => {
            unlockPassphrase = e.target.value;
          },
        }),
        el('button', {
          type: 'submit',
          className: 'primary-btn admin-btn',
          disabled: vaultBusy,
          textContent: vaultBusy ? 'Unlocking…' : 'Unlock Vault',
        }),
      ]),
      vaultError ? el('p', { className: 'admin-inline-error', textContent: vaultError }) : null,
    ]);
    return form;
  }

  function renderSettingsPane() {
    const frag = document.createDocumentFragment();

    // 1. Encryption section
    const encSection = el('section', { className: 'admin-card' }, [
      el('h3', { className: 'admin-section-title', textContent: 'Encryption (AES-256-GCM)' }),
      needsEncryptionSetup
        ? el('div', {}, [
            el('p', {
              className: 'admin-hint',
              textContent:
                'Letters are not encrypted yet. Set the garden passphrase she will use to read letters — every letter, whisper, song link, and reply endpoint will be encrypted before committing to GitHub.',
            }),
            el('div', { className: 'admin-grid-2' }, [
              el('label', { className: 'admin-field' }, [
                el('span', { className: 'admin-label', textContent: 'New garden passphrase' }),
                el('input', {
                  type: 'password',
                  className: 'admin-input',
                  placeholder: 'Passphrase she will enter',
                  autocomplete: 'new-password',
                  value: newPassphrase,
                  onInput: (e) => {
                    newPassphrase = e.target.value;
                  },
                }),
              ]),
              el('label', { className: 'admin-field' }, [
                el('span', { className: 'admin-label', textContent: 'Confirm passphrase' }),
                el('input', {
                  type: 'password',
                  className: 'admin-input',
                  placeholder: 'Repeat passphrase',
                  autocomplete: 'new-password',
                  value: confirmPassphrase,
                  onInput: (e) => {
                    confirmPassphrase = e.target.value;
                  },
                }),
              ]),
            ]),
          ])
        : el('p', {
            className: 'admin-hint',
            textContent:
              'Encryption is active. All letters, whispers, music links, and reply endpoints are sealed with AES-256-GCM in your browser before committing to GitHub.',
          }),
    ]);
    frag.appendChild(encSection);

    // 2. GitHub publishing section
    const ghSection = el('section', { className: 'admin-card' }, [
      el('h3', { className: 'admin-section-title', textContent: 'GitHub Publishing' }),
      el('p', {
        className: 'admin-hint',
        textContent:
          'Paste a fine-grained GitHub Personal Access Token with Contents: Read & Write on your repo. Commits go straight to config.js and trigger GitHub Pages.',
      }),
      el('label', { className: 'admin-field' }, [
        el('span', { className: 'admin-label', textContent: 'GitHub Personal Access Token' }),
        el('div', { className: 'admin-inline-row' }, [
          el('input', {
            type: ghShowToken ? 'text' : 'password',
            className: 'admin-input admin-mono',
            placeholder: 'github_pat_...',
            autocomplete: 'off',
            spellcheck: 'false',
            value: ghToken,
            onInput: (e) => {
              ghToken = e.target.value;
              saveStoredGitHubToken(ghToken, ghRemember);
              renderSidebar();
            },
          }),
          el('button', {
            type: 'button',
            className: 'admin-ghost-btn',
            textContent: ghShowToken ? 'Hide' : 'Show',
            onClick: () => {
              ghShowToken = !ghShowToken;
              render();
            },
          }),
          el('button', {
            type: 'button',
            className: 'admin-ghost-btn',
            textContent: 'Forget',
            disabled: !ghToken,
            onClick: () => {
              ghToken = '';
              ghRemember = false;
              clearStoredGitHubToken();
              setStatus('idle', 'GitHub token cleared from this browser.');
              render();
            },
          }),
        ]),
      ]),
      el('label', { className: 'admin-check' }, [
        el('input', {
          type: 'checkbox',
          checked: ghRemember,
          onChange: (e) => {
            ghRemember = e.target.checked;
            saveStoredGitHubToken(ghToken, ghRemember);
          },
        }),
        el('span', {
          textContent: 'Remember token on this device (unchecked = this tab only)',
        }),
      ]),
      el('div', { className: 'admin-advanced-toggle' }, [
        el('button', {
          type: 'button',
          className: 'admin-link-btn',
          textContent: showRepoAdvanced ? '▾ Hide repository target' : `▸ Repository target (${ghRepo} · ${ghBranch})`,
          onClick: () => {
            showRepoAdvanced = !showRepoAdvanced;
            render();
          },
        }),
      ]),
      showRepoAdvanced
        ? el('div', { className: 'admin-grid-3' }, [
            el('label', { className: 'admin-field' }, [
              el('span', { className: 'admin-label', textContent: 'Repository' }),
              el('input', {
                type: 'text',
                className: 'admin-input admin-mono',
                value: ghRepo,
                onInput: (e) => {
                  ghRepo = e.target.value;
                  saveStoredRepoSettings({ repo: ghRepo, branch: ghBranch, path: ghPath });
                },
              }),
            ]),
            el('label', { className: 'admin-field' }, [
              el('span', { className: 'admin-label', textContent: 'Branch' }),
              el('input', {
                type: 'text',
                className: 'admin-input admin-mono',
                value: ghBranch,
                onInput: (e) => {
                  ghBranch = e.target.value;
                  saveStoredRepoSettings({ repo: ghRepo, branch: ghBranch, path: ghPath });
                },
              }),
            ]),
            el('label', { className: 'admin-field' }, [
              el('span', { className: 'admin-label', textContent: 'File path' }),
              el('input', {
                type: 'text',
                className: 'admin-input admin-mono',
                value: ghPath,
                onInput: (e) => {
                  ghPath = e.target.value;
                  saveStoredRepoSettings({ repo: ghRepo, branch: ghBranch, path: ghPath });
                },
              }),
            ]),
          ])
        : null,
      el('div', { className: 'admin-inline-row admin-backup-row' }, [
        el('button', {
          type: 'button',
          className: 'admin-ghost-btn',
          textContent: 'Download encrypted config.js',
          onClick: handleDownloadEncryptedConfig,
        }),
      ]),
    ]);
    frag.appendChild(ghSection);

    // 3. Garden & Reply defaults
    const gardenSection = el('section', { className: 'admin-card' }, [
      el('h3', { className: 'admin-section-title', textContent: 'Garden Defaults & Heart Reply' }),
      el('div', { className: 'admin-grid-2' }, [
        el('label', { className: 'admin-field' }, [
          el('span', { className: 'admin-label', textContent: 'Recipient name' }),
          el('input', {
            type: 'text',
            className: 'admin-input',
            value: draftRecipient,
            onInput: (e) => {
              draftRecipient = e.target.value;
              hasUnsavedChanges = true;
            },
          }),
        ]),
        el('label', { className: 'admin-field' }, [
          el('span', { className: 'admin-label', textContent: 'Default signature' }),
          el('input', {
            type: 'text',
            className: 'admin-input',
            value: draftSender,
            onInput: (e) => {
              draftSender = e.target.value;
              hasUnsavedChanges = true;
            },
          }),
        ]),
      ]),
      el('div', { className: 'admin-grid-2' }, [
        el('label', { className: 'admin-field' }, [
          el('span', { className: 'admin-label', textContent: 'Reply button label' }),
          el('input', {
            type: 'text',
            className: 'admin-input',
            value: draftReplyLabel,
            onInput: (e) => {
              draftReplyLabel = e.target.value;
              hasUnsavedChanges = true;
            },
          }),
        ]),
        el('label', { className: 'admin-field' }, [
          el('span', { className: 'admin-label', textContent: 'Reply endpoint (encrypted, optional)' }),
          el('input', {
            type: 'url',
            className: 'admin-input admin-mono',
            placeholder: 'https://ntfy.sh/... or https://formspree.io/f/...',
            value: draftReplyEndpoint,
            onInput: (e) => {
              draftReplyEndpoint = e.target.value;
              hasUnsavedChanges = true;
            },
          }),
        ]),
      ]),
    ]);
    frag.appendChild(gardenSection);

    return frag;
  }

  function renderBouquetPane(b) {
    const frag = document.createDocumentFragment();

    // 1. Metadata card
    const flowerSelect = el(
      'select',
      {
        className: 'admin-input',
        onChange: (e) => {
          b.flower = e.target.value;
          markDirty();
          render();
        },
      },
      FLOWERS.map((fl) =>
        el('option', {
          value: fl,
          selected: b.flower === fl,
          textContent: FLOWER_LABELS[fl] || fl,
        })
      )
    );

    const paletteNames = Object.keys(PALETTES);
    const paletteSelect = el(
      'select',
      {
        className: 'admin-input',
        onChange: (e) => {
          b.palette = e.target.value;
          markDirty();
        },
      },
      [
        el('option', { value: '', selected: !b.palette, textContent: 'Default for flower' }),
        ...paletteNames.map((p) =>
          el('option', {
            value: p,
            selected: b.palette === p,
            textContent: p.charAt(0).toUpperCase() + p.slice(1),
          })
        ),
      ]
    );

    const metaCard = el('section', { className: 'admin-card' }, [
      el('div', { className: 'admin-card-head' }, [
        el('h3', { className: 'admin-section-title', textContent: 'Bouquet Details' }),
        el('span', { className: 'admin-id-tag admin-mono', textContent: `id: ${b.id}` }),
      ]),
      el('div', { className: 'admin-grid-2' }, [
        el('label', { className: 'admin-field' }, [
          el('span', { className: 'admin-label', textContent: 'Occasion' }),
          el('input', {
            type: 'text',
            className: 'admin-input',
            value: b.occasion,
            onInput: (e) => {
              b.occasion = e.target.value;
              markDirty();
              renderSidebar();
            },
          }),
        ]),
        el('label', { className: 'admin-field' }, [
          el('span', { className: 'admin-label', textContent: 'Heading above bouquet' }),
          el('input', {
            type: 'text',
            className: 'admin-input',
            value: b.heading,
            onInput: (e) => {
              b.heading = e.target.value;
              markDirty();
            },
          }),
        ]),
      ]),
      el('div', { className: 'admin-grid-3' }, [
        el('label', { className: 'admin-field' }, [
          el('span', { className: 'admin-label', textContent: 'Opens on (blank = always open)' }),
          el('input', {
            type: 'date',
            className: 'admin-input',
            value: b.opensOn,
            onInput: (e) => {
              b.opensOn = e.target.value;
              markDirty();
              renderSidebar();
            },
          }),
        ]),
        el('label', { className: 'admin-field' }, [
          el('span', { className: 'admin-label', textContent: 'Flower' }),
          flowerSelect,
        ]),
        el('label', { className: 'admin-field' }, [
          el('span', { className: 'admin-label', textContent: 'Wrap palette' }),
          paletteSelect,
        ]),
      ]),
      el('div', { className: 'admin-meta-footer' }, [
        el('label', { className: 'admin-check' }, [
          el('input', {
            type: 'checkbox',
            checked: b.hidden,
            onChange: (e) => {
              b.hidden = e.target.checked;
              markDirty();
              renderSidebar();
            },
          }),
          el('span', { textContent: 'Hide this bouquet from the garden' }),
        ]),
        el('button', {
          type: 'button',
          className: 'admin-danger-btn',
          textContent: 'Remove bouquet',
          onClick: () => handleDeleteBouquet(b),
        }),
      ]),
    ]);
    frag.appendChild(metaCard);

    // 2. Letter card
    const pagesWrap = el('div', { className: 'admin-pages' });
    b.letter.pages.forEach((paragraphs, pageIdx) => {
      const pageCard = el('div', { className: 'admin-page-box' }, [
        el('div', { className: 'admin-page-head' }, [
          el('span', { className: 'admin-label', textContent: `Page ${pageIdx + 1}` }),
          b.letter.pages.length > 1
            ? el('button', {
                type: 'button',
                className: 'admin-link-btn',
                textContent: 'Remove page',
                onClick: () => {
                  b.letter.pages.splice(pageIdx, 1);
                  markDirty();
                  render();
                },
              })
            : null,
        ]),
        el('textarea', {
          className: 'admin-textarea',
          rows: 6,
          placeholder: 'Write your letter here. Leave a blank line between paragraphs.',
          textContent: pageToTextarea(paragraphs),
          onInput: (e) => {
            b.letter.pages[pageIdx] = textareaToParagraphs(e.target.value);
            markDirty();
          },
        }),
      ]);
      // Ensure textarea value is set reliably
      const ta = pageCard.querySelector('textarea');
      if (ta) ta.value = pageToTextarea(paragraphs);
      pagesWrap.appendChild(pageCard);
    });

    const letterCard = el('section', { className: 'admin-card' }, [
      el('div', { className: 'admin-card-head' }, [
        el('h3', { className: 'admin-section-title', textContent: 'Letter (encrypted)' }),
        el('button', {
          type: 'button',
          className: 'admin-ghost-btn',
          textContent: '+ Add page',
          onClick: () => {
            b.letter.pages.push(['']);
            markDirty();
            render();
          },
        }),
      ]),
      el('div', { className: 'admin-grid-2' }, [
        el('label', { className: 'admin-field' }, [
          el('span', { className: 'admin-label', textContent: 'Letter date' }),
          el('input', {
            type: 'text',
            className: 'admin-input',
            placeholder: 'e.g. September 6, 2026',
            value: b.letter.date,
            onInput: (e) => {
              b.letter.date = e.target.value;
              markDirty();
            },
          }),
        ]),
        el('label', { className: 'admin-field' }, [
          el('span', { className: 'admin-label', textContent: 'Greeting' }),
          el('input', {
            type: 'text',
            className: 'admin-input',
            placeholder: 'Dearest,',
            value: b.letter.greeting,
            onInput: (e) => {
              b.letter.greeting = e.target.value;
              markDirty();
            },
          }),
        ]),
      ]),
      pagesWrap,
      el('div', { className: 'admin-grid-2' }, [
        el('label', { className: 'admin-field' }, [
          el('span', { className: 'admin-label', textContent: 'Closing' }),
          el('input', {
            type: 'text',
            className: 'admin-input',
            placeholder: 'With all my heart,',
            value: b.letter.closing,
            onInput: (e) => {
              b.letter.closing = e.target.value;
              markDirty();
            },
          }),
        ]),
        el('label', { className: 'admin-field' }, [
          el('span', { className: 'admin-label', textContent: 'Signature' }),
          el('input', {
            type: 'text',
            className: 'admin-input',
            placeholder: 'Yours Always',
            value: b.letter.signature,
            onInput: (e) => {
              b.letter.signature = e.target.value;
              markDirty();
            },
          }),
        ]),
      ]),
      el('label', { className: 'admin-field' }, [
        el('span', { className: 'admin-label', textContent: 'Postscript (P.S., optional)' }),
        el('input', {
          type: 'text',
          className: 'admin-input',
          placeholder: 'P.S. ...',
          value: b.letter.postscript,
          onInput: (e) => {
            b.letter.postscript = e.target.value;
            markDirty();
          },
        }),
      ]),
      el('div', { className: 'admin-grid-2' }, [
        el('label', { className: 'admin-field' }, [
          el('span', { className: 'admin-label', textContent: 'Photo path (optional, in public/)' }),
          el('input', {
            type: 'text',
            className: 'admin-input admin-mono',
            placeholder: './photo.jpg',
            value: b.letter.photo.src,
            onInput: (e) => {
              b.letter.photo.src = e.target.value;
              markDirty();
            },
          }),
        ]),
        el('label', { className: 'admin-field' }, [
          el('span', { className: 'admin-label', textContent: 'Photo caption (optional)' }),
          el('input', {
            type: 'text',
            className: 'admin-input',
            value: b.letter.photo.caption,
            onInput: (e) => {
              b.letter.photo.caption = e.target.value;
              markDirty();
            },
          }),
        ]),
      ]),
    ]);
    frag.appendChild(letterCard);

    // 3. Whispers card (only for bouquets with a flower)
    if (b.flower !== 'none') {
      const whisperInputs = b.bloomWhispers.map((text, idx) =>
        el('label', { className: 'admin-field' }, [
          el('span', { className: 'admin-label', textContent: `Bloom whisper ${idx + 1}` }),
          el('input', {
            type: 'text',
            className: 'admin-input',
            value: text,
            onInput: (e) => {
              b.bloomWhispers[idx] = e.target.value;
              markDirty();
            },
          }),
        ])
      );

      const whispersCard = el('section', { className: 'admin-card' }, [
        el('h3', { className: 'admin-section-title', textContent: 'Hidden Whispers (encrypted)' }),
        ...whisperInputs,
        el('div', { className: 'admin-grid-2' }, [
          el('label', { className: 'admin-field' }, [
            el('span', { className: 'admin-label', textContent: 'Bud whisper' }),
            el('input', {
              type: 'text',
              className: 'admin-input',
              value: b.budWhisper,
              onInput: (e) => {
                b.budWhisper = e.target.value;
                markDirty();
              },
            }),
          ]),
          el('label', { className: 'admin-field' }, [
            el('span', { className: 'admin-label', textContent: 'All whispers found message' }),
            el('input', {
              type: 'text',
              className: 'admin-input',
              value: b.allWhispersFound,
              onInput: (e) => {
                b.allWhispersFound = e.target.value;
                markDirty();
              },
            }),
          ]),
        ]),
      ]);
      frag.appendChild(whispersCard);
    }

    // 4. Music card
    const musicCard = el('section', { className: 'admin-card' }, [
      el('h3', { className: 'admin-section-title', textContent: 'Song / Music Player (encrypted)' }),
      el('label', { className: 'admin-check' }, [
        el('input', {
          type: 'checkbox',
          checked: b.music.enabled,
          onChange: (e) => {
            b.music.enabled = e.target.checked;
            markDirty();
          },
        }),
        el('span', { textContent: 'Enable music player for this bouquet' }),
      ]),
      el('div', { className: 'admin-grid-3' }, [
        el('label', { className: 'admin-field' }, [
          el('span', { className: 'admin-label', textContent: 'Button label' }),
          el('input', {
            type: 'text',
            className: 'admin-input',
            value: b.music.label,
            onInput: (e) => {
              b.music.label = e.target.value;
              markDirty();
            },
          }),
        ]),
        el('label', { className: 'admin-field' }, [
          el('span', { className: 'admin-label', textContent: 'Track title' }),
          el('input', {
            type: 'text',
            className: 'admin-input',
            value: b.music.title,
            onInput: (e) => {
              b.music.title = e.target.value;
              markDirty();
            },
          }),
        ]),
        el('label', { className: 'admin-field' }, [
          el('span', { className: 'admin-label', textContent: 'Artist' }),
          el('input', {
            type: 'text',
            className: 'admin-input',
            value: b.music.artist,
            onInput: (e) => {
              b.music.artist = e.target.value;
              markDirty();
            },
          }),
        ]),
      ]),
      el('label', { className: 'admin-field' }, [
        el('span', { className: 'admin-label', textContent: 'Spotify or YouTube URL' }),
        el('input', {
          type: 'url',
          className: 'admin-input admin-mono',
          placeholder: 'https://open.spotify.com/track/...',
          value: b.music.url,
          onInput: (e) => {
            b.music.url = e.target.value;
            markDirty();
          },
        }),
      ]),
    ]);
    frag.appendChild(musicCard);

    return frag;
  }

  function render() {
    if (!backdrop) return;
    if (encBadgeEl) {
      encBadgeEl.textContent = needsEncryptionSetup
        ? 'Encryption: Setup on publish'
        : (needsVaultUnlock ? 'Vault locked' : 'AES-256-GCM active');
      encBadgeEl.className = `admin-enc-badge${needsVaultUnlock ? ' is-warn' : ''}`;
    }
    renderSidebar();
    if (editorMainEl) {
      editorMainEl.innerHTML = '';
      if (needsVaultUnlock) {
        editorMainEl.appendChild(renderVaultUnlockGate());
      } else if (selectedKey === '__settings__') {
        editorMainEl.appendChild(renderSettingsPane());
      } else {
        const active = getSelectedBouquet();
        if (active) {
          editorMainEl.appendChild(renderBouquetPane(active));
        } else {
          editorMainEl.appendChild(renderSettingsPane());
        }
      }
    }
    renderStatus();
    renderFooterActions();
  }

  function ensureDom() {
    if (backdrop) return;

    sidebarListEl = el('div', { className: 'admin-nav-list' });
    editorMainEl = el('div', { className: 'admin-main' });
    statusEl = el('p', { className: 'admin-status', role: 'status', 'aria-live': 'polite' });
    encBadgeEl = el('span', { className: 'admin-enc-badge' });
    publishBtnEl = el('button', {
      type: 'button',
      className: 'primary-btn admin-btn',
      textContent: 'Encrypt & Publish',
      onClick: handlePublishToGitHub,
    });

    const modal = el(
      'section',
      {
        id: 'admin-modal',
        className: 'admin-modal',
        role: 'dialog',
        'aria-modal': 'true',
        'aria-labelledby': 'admin-modal-title',
      },
      [
        el('header', { className: 'admin-header' }, [
          el('div', { className: 'admin-header-left' }, [
            el('h2', { id: 'admin-modal-title', className: 'admin-title', textContent: 'Garden Admin' }),
            encBadgeEl,
          ]),
          el('div', { className: 'admin-header-actions' }, [
            el('button', {
              type: 'button',
              className: 'admin-ghost-btn',
              textContent: 'Preview in garden',
              onClick: handlePreviewInGarden,
            }),
            el('button', {
              type: 'button',
              className: 'admin-ghost-btn',
              textContent: 'Close',
              onClick: () => close(),
            }),
          ]),
        ]),
        el('div', { className: 'admin-body' }, [
          el('aside', { className: 'admin-sidebar' }, [
            el('div', { className: 'admin-sidebar-head' }, [
              el('span', { className: 'admin-sidebar-label', textContent: 'Bouquets' }),
              el('button', {
                type: 'button',
                className: 'admin-ghost-btn admin-add-btn',
                textContent: '+ New',
                onClick: handleAddBouquet,
              }),
            ]),
            sidebarListEl,
          ]),
          editorMainEl,
        ]),
        el('footer', { className: 'admin-footer' }, [
          statusEl,
          el('div', { className: 'admin-footer-actions' }, [
            el('button', {
              type: 'button',
              className: 'admin-ghost-btn',
              textContent: 'Preview in garden',
              onClick: handlePreviewInGarden,
            }),
            publishBtnEl,
          ]),
        ]),
      ]
    );

    backdrop = el(
      'div',
      {
        id: 'admin-backdrop',
        className: 'admin-backdrop',
        hidden: true,
        onClick: (e) => {
          if (e.target === backdrop) {
            close();
          }
        },
      },
      [modal]
    );

    document.body.appendChild(backdrop);
  }

  async function open() {
    ensureDom();
    if (isOpen) return;
    lastFocus = document.activeElement;
    await hydrateFromLiveConfig();
    isOpen = true;
    backdrop.hidden = false;
    render();
    if (typeof onOpenChange === 'function') {
      onOpenChange(true);
    }
    const firstFocusable = backdrop.querySelector('input, button');
    if (firstFocusable && typeof firstFocusable.focus === 'function') {
      try {
        firstFocusable.focus({ preventScroll: true });
      } catch {
        firstFocusable.focus();
      }
    }
  }

  function close({ restoreFocus = true } = {}) {
    if (!isOpen || !backdrop) return;
    isOpen = false;
    backdrop.hidden = true;
    if (typeof onOpenChange === 'function') {
      onOpenChange(false);
    }
    if (restoreFocus && lastFocus && typeof lastFocus.focus === 'function' && document.contains(lastFocus)) {
      try {
        lastFocus.focus({ preventScroll: true });
      } catch {
        lastFocus.focus();
      }
    }
  }

  return {
    open,
    close,
    isOpen: () => isOpen,
    hasUnsavedChanges: () => hasUnsavedChanges,
  };
}
