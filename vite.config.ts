import fs from 'fs';
import path from 'path';
import { defineConfig } from 'vite';

const MIME_TYPES: Record<string, string> = {
  '.json': 'application/manifest+json; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.md': 'text/markdown; charset=utf-8',
};

function serveAndCopyStaticAssets() {
  const staticPaths = ['manifest.json', 'sw.js', 'assets'];
  return {
    name: 'ball-sort-static-assets',
    configureServer(server: {
      middlewares: {
        use: (fn: (req: { url?: string }, res: { setHeader: (k: string, v: string) => void; end: (buf: Buffer) => void }, next: () => void) => void) => void;
      };
    }) {
      server.middlewares.use((req, res, next) => {
        const rawUrl = (req.url || '').split('?')[0];
        if (
          rawUrl === '/manifest.json' ||
          rawUrl === '/sw.js' ||
          rawUrl.startsWith('/assets/') ||
          (rawUrl.startsWith('/css/') && rawUrl.endsWith('.css'))
        ) {
          const target = path.resolve(__dirname, '.' + rawUrl);
          if (fs.existsSync(target) && fs.statSync(target).isFile()) {
            const ext = path.extname(target).toLowerCase();
            res.setHeader(
              'Content-Type',
              MIME_TYPES[ext] || 'application/octet-stream'
            );
            if (rawUrl === '/sw.js') {
              res.setHeader('Service-Worker-Allowed', '/');
              res.setHeader('Cache-Control', 'no-cache');
            } else if (ext === '.css') {
              res.setHeader('Cache-Control', 'no-cache');
            }
            res.end(fs.readFileSync(target));
            return;
          }
        }
        next();
      });
    },
    closeBundle(error?: Error): void {
      if (error) return;
      const distDir = path.resolve(__dirname, 'dist');
      if (!fs.existsSync(distDir)) return;
      for (const rel of staticPaths) {
        const src = path.resolve(__dirname, rel);
        const dest = path.resolve(distDir, rel);
        if (fs.existsSync(src)) {
          fs.cpSync(src, dest, { recursive: true, force: true });
        }
      }
    },
  };
}

export default defineConfig({
  plugins: [serveAndCopyStaticAssets()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
  server: {
    // HMR is disabled in AI Studio via DISABLE_HMR env var.
    hmr: process.env.DISABLE_HMR !== 'true',
    watch: process.env.DISABLE_HMR === 'true' ? null : {},
  },
});
