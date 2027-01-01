// The repo's standing rules, checked from the files (no browser, so it is quick enough to run on every commit).
//   1. Agnostic: the library works in any page or stack. It has no runtime dependencies, imports only its
//      own files, makes no network requests, keeps nothing in storage, sets one global per file, ships as
//      plain scripts and a stylesheet that loads nothing else.
//   2. The same options for every component: a demo section with a contents link and a README entry, and,
//      for one with a script, its part (checked in full, in the browser, by tests/parts.mjs).
//   node tests/rules.mjs          (npm run check runs it after a build)

import { readFileSync, readdirSync, existsSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const read = (file) => readFileSync(path.join(root, file), 'utf8');
let failed = 0;
const check = (ok, good, bad = good) => {
  if (ok) console.log(`  ✓ ${good}`);
  else { failed++; console.log(`  ✗ ${bad}`); }
};
const list = (dir, ext) => readdirSync(path.join(root, dir), { recursive: true }).filter((f) => f.endsWith(ext)).map((f) => path.join(dir, f));
// Code without its comments, so a URL or a word in an explanation doesn't count.
const code = (text) => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');

console.log('Agnostic');
const pkg = JSON.parse(read('package.json'));
const runtime = ['dependencies', 'peerDependencies', 'optionalDependencies', 'bundleDependencies'].filter((key) => Object.keys(pkg[key] ?? {}).length);
check(!runtime.length, 'no runtime dependencies (devDependencies only)', `package.json has ${runtime.join(', ')}: the library must not need another package`);

const scripts = list('src', '.js');
const outside = [];
for (const file of scripts) {
  for (const [, spec] of read(file).matchAll(/^\s*import\s+(?:[^'"]*?from\s+)?['"]([^'"]+)['"]/gm)) {
    const target = path.resolve(path.dirname(path.join(root, file)), spec);
    if (!spec.startsWith('.') || !target.startsWith(path.join(root, 'src')) || !existsSync(target)) outside.push(`${file} imports ${spec}`);
  }
}
check(!outside.length, `the ${scripts.length} source files import only each other`, `imports from outside src/: ${outside.join('; ')}`);

// The maps add-on draws OpenStreetMap tiles through Leaflet, which the page loads itself; that is its job,
// and data-tiles replaces the default. Nothing else may reach the network.
const NETWORK = /\bfetch\s*\(|XMLHttpRequest|WebSocket|EventSource|sendBeacon|\bimport\s*\(|importScripts/;
const URL_IN_CODE = /https?:\/\//;
const calls = scripts.filter((file) => NETWORK.test(code(read(file))) || (file !== 'src/maps.js' && URL_IN_CODE.test(code(read(file)))));
check(!calls.length, 'no network requests or URLs in the code (the maps add-on\'s default tiles excepted)', `network use in: ${calls.join(', ')}`);

const STORAGE = /localStorage|sessionStorage|document\.cookie|indexedDB|caches\./;
const storing = scripts.filter((file) => STORAGE.test(code(read(file))));
check(!storing.length, 'nothing kept in storage or cookies', `storage use in: ${storing.join(', ')}`);

const GLOBALS = { 'src/core.js': ['SimarUI'], 'src/core-small.js': ['SimarUI'], 'src/charts.js': ['SimarUICharts'], 'src/maps.js': ['SimarUIMaps'] };
const extraGlobals = [];
for (const file of scripts) {
  const set = [...code(read(file)).matchAll(/(?:window|globalThis|self)\.([A-Za-z_$][\w$]*)\s*=(?!=)/g)].map((m) => m[1]);
  const allowed = GLOBALS[file] ?? [];
  for (const name of set) if (!allowed.includes(name)) extraGlobals.push(`${file} sets ${name}`);
  if (/(?:window|globalThis)\[[^\]]+\]\s*=(?!=)/.test(code(read(file)))) extraGlobals.push(`${file} sets a computed global`);
}
check(!extraGlobals.length, 'one global per file (SimarUI, and SimarUICharts and SimarUIMaps for the add-ons)', `extra globals: ${extraGlobals.join('; ')}`);

const bundles = readdirSync(path.join(root, 'dist'), { recursive: true }).filter((f) => f.endsWith('.js')).map((f) => path.join('dist', f));
const modules = bundles.filter((file) => /^\s*(import|export)\s[\s\S]*?['"{]/m.test(read(file)) || !/^(\/\*[\s\S]*?\*\/\s*)?\(\(\)\s*=>/.test(read(file).trimStart()));
check(!modules.length, `the ${bundles.length} built scripts are plain scripts that run in any page (no module syntax)`, `not plain scripts: ${modules.join(', ')}`);

const styles = list('scss', '.scss').filter((file) => !file.startsWith(path.join('scss', 'docs')) && file !== path.join('scss', 'docs.scss'));
const loading = styles.filter((file) => /url\(\s*['"]?(https?:)?\/\/|@import\s+url|@font-face/.test(code(read(file))));
check(!loading.length, 'the stylesheet loads nothing else (no web fonts, no remote files; fonts are the visitor\'s own)', `loads other files: ${loading.join(', ')}`);

const frameworks = scripts.filter((file) => /\b(React|ReactDOM|Vue|angular|jQuery|\$\(|Svelte|preact)\b/.test(code(read(file))));
check(!frameworks.length, 'no framework code: plain DOM only', `framework code in: ${frameworks.join(', ')}`);

console.log('\nThe same options for every component');
const html = read('index.html');
const readme = read('README.md').toLowerCase();
const sections = [...html.matchAll(/<section[^>]*aria-labelledby="([^"]+)"/g)].map((m) => m[1]);
const toc = html.slice(html.indexOf('class="toc__groups"'), html.indexOf('</nav>', html.indexOf('class="toc__groups"')));
const links = [...toc.matchAll(/<a href="#([^"]+)">([^<]+)<\/a>/g)].map(([, id, text]) => ({ id, text }));
const unlisted = sections.filter((id) => !links.some((link) => link.id === id));
check(!unlisted.length, `every one of the ${sections.length} demo sections has a contents link`, `no contents link: ${unlisted.join(', ')}`);
const dangling = links.filter(({ id }) => !html.includes(`id="${id}"`));
check(!dangling.length, 'every contents link leads to its section', `links to nothing: ${dangling.map((link) => link.id).join(', ')}`);
// Each component in the Content, Forms and Components groups is named in the README.
const groups = [...toc.matchAll(/toc__group">([^<]+)<\/span>\s*<ul>([\s\S]*?)<\/ul>/g)].filter(([, name]) => ['Content', 'Forms', 'Components'].includes(name));
const components = groups.flatMap(([, , body]) => [...body.matchAll(/<a href="#[^"]+">([^<]+)<\/a>/g)].map((m) => m[1]));
const undocumented = components.filter((name) => !readme.includes(name.toLowerCase()));
check(components.length && !undocumented.length, `every one of the ${components.length} components is in the README`, `not in the README: ${undocumented.join(', ')}`);

const parts = readdirSync(path.join(root, 'src/components')).filter((f) => f.endsWith('.js')).map((f) => f.slice(0, -3));
const map = read('docs/custom-build.js').match(/const SECTIONS = \{([\s\S]*?)\};/)[1];
const unmapped = parts.filter((id) => !new RegExp(`(^|[\\s,{])'?${id}'?:\\s*\\[`).test(map));
const offered = parts.filter((id) => !html.includes(`name="part" value="${id}"`));
check(!unmapped.length && !offered.length, `every one of the ${parts.length} scripted components has its Custom build checkbox and a demo section for its "Add to custom build" box`,
  `missing Custom build options: ${[...offered.map((id) => `${id} (no checkbox)`), ...unmapped.map((id) => `${id} (not in SECTIONS in docs/custom-build.js)`)].join(', ')}`);

console.log(failed ? `\n${failed} rule(s) broken. Fix the cause; don't loosen the rule.` : '\nAll repo rules hold');
process.exit(failed ? 1 : 0);
