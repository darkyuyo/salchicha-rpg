import { build } from 'esbuild';
import { globSync, rmSync } from 'node:fs';

const common = { bundle: true, platform: 'node', format: 'cjs', target: 'node20', external: ['vscode', 'mocha'], logLevel: 'info' };

if (process.argv.includes('--ui')) {
  await build({ ...common, entryPoints: ['test/ui/run.ts', 'test/ui/vscode.ts'], outdir: 'out', outExtension: { '.js': '.mjs' }, format: 'esm', target: 'node22', external: ['playwright-core'], logLevel: 'warning' });
} else {
  await build({ ...common, entryPoints: ['src/extension/extension.ts'], outfile: 'dist/extension.js', minify: true });
}

if (process.argv.includes('--tests')) {
  rmSync('out/test', { recursive: true, force: true });
  await build({ ...common, entryPoints: globSync('test/integration/*.test.ts'), outdir: 'out/test', sourcemap: 'inline' });
}
