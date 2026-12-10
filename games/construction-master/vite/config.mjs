// One config, two targets:  vite build --mode web | --mode youtube
import { defineConfig } from 'vite';

const YT_SDK = /\s*<script[^>]*youtube\.com\/game_api\/v1[^>]*><\/script>/;

const target = (mode) => ({
    name: 'dual-target',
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
