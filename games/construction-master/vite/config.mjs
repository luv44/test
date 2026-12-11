// One config, two targets:  vite build --mode web | --mode youtube
import { defineConfig } from 'vite';

const YT_SDK = /\s*<script[^>]*youtube\.com\/game_api\/v1[^>]*><\/script>/;

const target = (mode) => ({
    name: 'dual-target',
    generateBundle() {
        if (mode !== 'web') return;   // Netlify static hosting: long-lived caching for hashed assets, revalidate the page
        this.emitFile({ type: 'asset', fileName: '_headers', source: '/assets/*\n  Cache-Control: public, max-age=31536000, immutable\n/index.html\n  Cache-Control: no-cache\n/*\n  X-Content-Type-Options: nosniff\n' });
        this.emitFile({ type: 'asset', fileName: 'netlify.toml', source: '[build]\n  publish = "."\n[[redirects]]\n  from = "/*"\n  to = "/index.html"\n  status = 200\n' });
    },
    transformIndexHtml(html) { return mode === 'web' ? html.replace(YT_SDK, '') : html; },
    transform(code, id) {
        if (mode === 'web' && id.endsWith('YouTubePlayables.js')) {
            return code.replace("console.error('YouTube Playables SDK is not available.');", '/* browser target: no SDK */');
        }
    }
});

export default defineConfig(({ mode }) => {
    if (mode !== 'web' && mode !== 'youtube') throw new Error(`--mode must be "web" or "youtube" (got "${mode}")`);
    return {
        base: './',
        logLevel: 'warning',
        define: { __TARGET__: JSON.stringify(mode) },
        build: {
            outDir: `dist/${mode}`,
            emptyOutDir: true,
            target: 'es2020',
            chunkSizeWarningLimit: 4000,
            rollupOptions: {
                output: {
                    manualChunks(id) {
                        if (id.includes('node_modules/three/')) return id.endsWith('three.core.js') || id.includes('/three/src/') ? 'three-core' : 'three';
                    }
                }
            },
            minify: 'terser',
            terserOptions: { compress: { passes: 2 }, mangle: true, format: { comments: false } }
        },
        server: { port: mode === 'web' ? 8080 : 8081 },
        plugins: [target(mode)]
    };
});
