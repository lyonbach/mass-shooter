import { access, copyFile, mkdir, readFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const source = process.argv[2];
if (!source) throw new Error('Usage: npm run sync:badges -- /path/to/badge-generator');
const directory = resolve(source);
const target = fileURLToPath(new URL('../assets/badges/', import.meta.url));
const mapping = JSON.parse(await readFile(join(directory, 'badge_mapping.json'), 'utf8'));
const icons = [...new Set(Object.values(mapping).map(badge => badge.media.icon))];
if (icons.some(icon => !/^[a-zA-Z0-9_-]+\.png$/.test(icon))) throw new Error('Invalid badge artwork filename');
const files = ['badge.js', 'badge_mapping.json', 'badge_standard_backplate.png', ...icons.map(icon => `badges/${icon}`)];
for (const file of files) await access(join(directory, file));
await mkdir(join(target, 'badges'), { recursive: true });
for (const file of files) await copyFile(join(directory, file), join(target, file));
console.log(`Copied badge compositor, mapping and ${icons.length} artwork files.`);
