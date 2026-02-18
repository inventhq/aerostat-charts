import { defineConfig, type Plugin } from 'vite';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import { minify } from 'terser';
import { readFileSync, writeFileSync } from 'fs';

const __dirname = dirname(fileURLToPath(import.meta.url));

/** Build-time GLSL minifier — strips comments & whitespace from shader template literals */
function glslMinify(): Plugin {
  return {
    name: 'glsl-minify',
    apply: 'build',
    transform(code: string, id: string) {
      if (!id.includes('shaders')) return;
      return code.replace(/`([^`]+)`/gs, (match, glsl: string) => {
        if (!/\bgl_|\buniform\b|\battribute\b|\bvarying\b/.test(glsl)) return match;
        const m = glsl
          .replace(/\/\/[^\n]*/g, '')
          .replace(/\/\*[\s\S]*?\*\//g, '')
          .replace(/\s+/g, ' ')
          .replace(/\s*([=+\-*\/,;{}()><!&|])\s*/g, '$1')
          .replace(/;\s*}/g, ';}')
          .trim();
        return '`' + m + '`';
      });
    },
  };
}

export default defineConfig({
  root: 'demo',
  resolve: {
    alias: {
      'aerostat-charts': resolve(__dirname, 'src/index.ts'),
    },
  },
  plugins: [
    glslMinify(),
    {
      name: 'terser-post',
      apply: 'build',
      closeBundle: async () => {
        for (const name of ['index', 'core']) {
          const f = resolve(__dirname, `dist/${name}.js`);
          try {
            const code = readFileSync(f, 'utf8');
            const result = await minify(code, {
              compress: { passes: 3, unsafe: true, drop_console: true },
              mangle: true,
              format: { comments: false },
              module: true,
            });
            if (result.code) writeFileSync(f, result.code);
          } catch {}
        }
      },
    },
  ],
  build: {
    minify: 'esbuild',
    lib: {
      entry: {
        index: resolve(__dirname, 'src/index.ts'),
        core: resolve(__dirname, 'src/core.ts'),
      },
      name: 'AerostatCharts',
      formats: ['es'],
    },
    outDir: resolve(__dirname, 'dist'),
    rollupOptions: {
      external: ['@vishinvents/aerostat'],
    },
  },
});
