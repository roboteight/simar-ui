// Builds the parts behind the docs page's custom build: dist/parts/core.min.js plus one
// dist/parts/<part>.min.js per component in src/components/, and dist/parts/manifest.json listing
// each file's size (and the whole script's, for comparison, so build that first). dist/parts/core-small.min.js is the core
// without its page-wide extras, for sites that put a few parts together by hand; the form doesn't offer it. The custom build
// is the core followed by the chosen parts, joined in one file.
//
// A part imports its helpers from ../core.js. Built on its own here, that import is pointed at the
// core already on the page (window.SimarUI.internal), so the core's code and state are never copied.

import { build } from 'esbuild';
import { readdirSync, readFileSync, writeFileSync, mkdirSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';

const out = 'dist/parts';
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

const coreExports = readFileSync('src/core.js', 'utf8').match(/^export \{([^}]*)\};/m)[1].split(',').map((name) => name.trim());

const useCoreOnPage = {
  name: 'core-on-page',
  setup(b) {
    // Only the names the importing part asks for, so each part carries no more than it uses.
    b.onResolve({ filter: /(^|\/)core\.js$/ }, ({ importer }) => ({ path: importer, namespace: 'core-on-page' }));
    b.onLoad({ filter: /.*/, namespace: 'core-on-page' }, ({ path }) => {
      const names = [...readFileSync(path, 'utf8').matchAll(/^import \{([^}]*)\} from '\.\.\/core\.js';/gm)]
        .flatMap((match) => match[1].split(',').map((name) => name.trim()));
      const unknown = names.filter((name) => !coreExports.includes(name));
      if (unknown.length) throw new Error(`${path} imports ${unknown.join(', ')}, which the core does not export`);
      return {
        contents: `const core = window.SimarUI && window.SimarUI.internal;
if (!core) throw new Error('[simar-ui] load the core before this part');
export const { ${names.join(', ')} } = core;`,
      };
    });
  },
};

const common = { bundle: true, format: 'iife', minify: true, legalComments: 'none', logLevel: 'warning' };
const files = { core: join(out, 'core.min.js') };
await build({ ...common, entryPoints: ['src/core.js'], loader: { '.svg': 'text' }, outfile: files.core });

const small = join(out, 'core-small.min.js');
await build({ ...common, entryPoints: ['src/core-small.js'], outfile: small });

const ids = readdirSync('src/components').filter((name) => name.endsWith('.js')).map((name) => name.slice(0, -3)).sort();
for (const id of ids) {
  files[id] = join(out, `${id}.min.js`);
  await build({ ...common, entryPoints: [`src/components/${id}.js`], plugins: [useCoreOnPage], outfile: files[id] });
}

const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
const manifest = { version, whole: statSync('dist/simar-ui.min.js').size, coreSmall: statSync(small).size, parts: Object.fromEntries(Object.entries(files).map(([id, file]) => [id, statSync(file).size])) };
writeFileSync(join(out, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`dist/parts: core, small core and ${ids.length} parts`);
