import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CONFIG_FILE = 'config.js';
const ROOT_CONFIG_PATH = path.resolve(__dirname, CONFIG_FILE);

/**
 * Keeps root `config.js` unbundled so it can be edited directly on GitHub
 * without touching build or source files:
 * - Serves root `config.js` verbatim in `vite dev` (with reload on edit).
 * - Serves built `dist/config.js` cleanly in `vite preview`.
 * - Copies root `config.js` byte-for-byte into `dist/config.js` on `vite build`.
 */
function serveAndCopyRootConfig() {
  let base = '/for-you/';
  let outDir = 'dist';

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
    chunkSizeWarningLimit: 700,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'three',
              test: /[\\/]node_modules[\\/]three[\\/]/,
            },
          ],
        },
      },
    },
  },
});
