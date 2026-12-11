// One config, two targets:  vite build --mode web  |  --mode youtube
import { defineConfig } from 'vite';
import fs from 'node:fs';

// Optional demo pages (demo-*.html) are built too, only when a game has them.
const pages = Object.fromEntries(['index.html', ...fs.readdirSync('.').filter((f) => /^demo-.*\.html$/.test(f))].map((f) => [f.replace('.html', ''), f]));

const YT_SDK = /\s*<script[^>]*youtube\.com\/game_api\/v1[^>]*><\/script>/;

const target = (mode) => ({
    name: 'dual-target',
    transformIndexHtml(html) {
        // Browser build must not load or depend on the YouTube SDK.
        return mode === 'web' ? html.replace(YT_SDK, '') : html;
    },
    transform(code, id) {
        // In the browser build the missing SDK is expected, so keep the console clean.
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
            rollupOptions: { input: pages, output: { manualChunks: { phaser: ['phaser'] } } },
            minify: 'terser',
            terserOptions: { compress: { passes: 2 }, mangle: true, format: { comments: false } }
        },
        server: { port: mode === 'web' ? 8080 : 8081 },
        plugins: [target(mode)]
    };
});
