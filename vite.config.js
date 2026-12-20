import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { validateConfig } from './src/garden.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CONFIG_FILE = 'config.js';
const ROOT_CONFIG_PATH = path.resolve(__dirname, CONFIG_FILE);

function escapeHtmlAttr(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeHtmlText(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

// Runs config.js the way the page will. A typo there must stop the build: the
// page would otherwise fall back to one blank bouquet without saying why.
function readRootConfig() {
  if (!fs.existsSync(ROOT_CONFIG_PATH)) {
    throw new Error(`${CONFIG_FILE} is missing`);
  }
  const code = fs.readFileSync(ROOT_CONFIG_PATH, 'utf8');
  const sandbox = { window: {} };
  try {
    vm.runInNewContext(code, sandbox, { timeout: 500, filename: CONFIG_FILE });
  } catch (err) {
    const where = String(err && err.stack || '').match(/config\.js:(\d+)/);
    throw new Error(
      `${CONFIG_FILE} could not be read${where ? ` (around line ${where[1]})` : ''}: ${err.message}\n` +
      'Check for a missing comma, quote or bracket near that line.'
    );
  }
  if (!sandbox.window.BOUQUET_CONFIG) {
    throw new Error(`${CONFIG_FILE} must set window.BOUQUET_CONFIG`);
  }
  return sandbox.window.BOUQUET_CONFIG;
}

// errors stop the build; warnings print and let it through
function checkRootConfig(logger) {
  const cfg = readRootConfig();
  const { errors, warnings } = validateConfig(cfg);
  warnings.forEach((w) => logger.warn(`[config.js] ${w}`));
  if (errors.length) {
    throw new Error(`config.js has problems:\n  - ${errors.join('\n  - ')}`);
  }
  return cfg;
}

/**
 * Keeps root `config.js` unbundled so it can be edited directly on GitHub
 * without touching build or source files:
 * - Serves root `config.js` verbatim in `vite dev` (with reload on edit).
 * - Syncs `<title>` and OG/Twitter meta tags from `config.js` via `transformIndexHtml`.
 * - Serves built `dist/config.js` cleanly in `vite preview`.
 * - Copies root `config.js` byte-for-byte into `dist/config.js` on `vite build`.
 */
function serveAndCopyRootConfig() {
  let base = '/for-you/';
  let outDir = 'dist';
  let logger = console;

  const matchesConfigUrl = (url = '') => {
    const pathname = url.split('?')[0];
    const normalizedBase = base.endsWith('/') ? base : `${base}/`;
    return pathname === `/${CONFIG_FILE}` || pathname === `${normalizedBase}${CONFIG_FILE}`;
  };

  const serveFile = (filePath, req, res, next) => {
    if (!fs.existsSync(filePath)) return next();
    const content = fs.readFileSync(filePath);
    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    res.setHeader('Content-Length', content.byteLength);
    res.setHeader('Cache-Control', 'no-cache');
    res.end(req.method === 'HEAD' ? undefined : content);
  };

  return {
    name: 'serve-and-copy-root-config',

    configResolved(resolvedConfig) {
      base = resolvedConfig.base || '/';
      outDir = resolvedConfig.build?.outDir || 'dist';
      logger = resolvedConfig.logger || console;
    },

    buildStart() {
      if (this.meta.watchMode) return;
      checkRootConfig(logger);
    },

    transformIndexHtml(html) {
      const cfg = checkRootConfig({ warn: () => {} });
      const recipient = typeof cfg.recipient === 'string' ? cfg.recipient.trim() : '';
      const rawPageTitle =
        typeof cfg.pageTitle === 'string' && cfg.pageTitle.trim()
          ? cfg.pageTitle.trim()
          : recipient
            ? `For ${recipient}: a little garden`
            : 'For You: a little garden';
      const rawSocialTitle = rawPageTitle;
      const rawSubtitle =
        typeof cfg.headerSubtitle === 'string' && cfg.headerSubtitle.trim()
          ? cfg.headerSubtitle.trim()
          : 'A bouquet for each occasion, with a letter tucked inside';
      const rawSocialDesc = `${rawSubtitle}. Tap to bloom.`;
      const rawPageDesc = `A little garden of ASCII bouquets. ${rawSubtitle}.`;

      const pageTitle = escapeHtmlText(rawPageTitle);
      const socialTitle = escapeHtmlAttr(rawSocialTitle);
      const socialDesc = escapeHtmlAttr(rawSocialDesc);
      const pageDesc = escapeHtmlAttr(rawPageDesc);

      return html
        .replace(/<title>[^<]*<\/title>/, `<title>${pageTitle}</title>`)
        .replace(/(<meta\s+name="description"\s+content=")[^"]*(")/, `$1${pageDesc}$2`)
        .replace(/(<meta\s+property="og:title"\s+content=")[^"]*(")/, `$1${socialTitle}$2`)
        .replace(/(<meta\s+property="og:description"\s+content=")[^"]*(")/, `$1${socialDesc}$2`)
        .replace(/(<meta\s+name="twitter:title"\s+content=")[^"]*(")/, `$1${socialTitle}$2`)
        .replace(/(<meta\s+name="twitter:description"\s+content=")[^"]*(")/, `$1${socialDesc}$2`);
    },

    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (matchesConfigUrl(req.url)) {
          return serveFile(ROOT_CONFIG_PATH, req, res, next);
        }
        next();
      });

      server.watcher.on('change', (changedPath) => {
        if (path.resolve(changedPath) === ROOT_CONFIG_PATH) {
          server.ws.send({ type: 'full-reload' });
        }
      });
    },

    configurePreviewServer(server) {
      const distConfigPath = path.resolve(__dirname, outDir, CONFIG_FILE);
      server.middlewares.use((req, res, next) => {
        if (matchesConfigUrl(req.url)) {
          const target = fs.existsSync(distConfigPath) ? distConfigPath : ROOT_CONFIG_PATH;
          return serveFile(target, req, res, next);
        }
        next();
      });
    },

    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: CONFIG_FILE,
        source: fs.readFileSync(ROOT_CONFIG_PATH),
      });
    },
  };
}

export default defineConfig({
  base: '/for-you/',
  plugins: [serveAndCopyRootConfig()],
  build: {
    outDir: 'dist',
  },
});
