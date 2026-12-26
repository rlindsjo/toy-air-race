// The core must run without a browser or graphics, and data must not depend on code.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync, readFileSync} from 'node:fs';
import {join, relative, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';

const src = fileURLToPath(new URL('../../src', import.meta.url));
const files = folder => readdirSync(join(src, folder), {recursive: true}).filter(f => f.endsWith('.js')).map(f => join(folder, f));
const imports = file => [...readFileSync(join(src, file), 'utf8').matchAll(/^import .*?from '([^']+)'/gm)].map(m => m[1].startsWith('.') ? relative(src, join(src, dirname(file), m[1])) : m[1]);

test('the core imports only the core and data', () => {
  for (const f of files('core')) for (const i of imports(f)) assert.match(i, /^(core|data)\//, `${f} imports ${i}`);
});
test('data imports only data', () => {
  for (const f of files('data')) for (const i of imports(f)) assert.match(i, /^data\//, `${f} imports ${i}`);
});
test('the core does not touch the page, storage or chance', () => {
  for (const f of files('core')) assert.doesNotMatch(readFileSync(join(src, f), 'utf8'), /\b(document|localStorage|navigator|AudioContext)\b|\bwindow\.|Math\.random/, f);
});
