// Copies the web app into www/, the folder Capacitor packages into the iOS and Android apps.
// The repo root stays the GitHub Pages site; www/ is generated and not committed.
import { cpSync, mkdirSync, rmSync } from 'node:fs';
const out = 'www';
const files = ['index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'fonts'];
rmSync(out, { recursive: true, force: true });
mkdirSync(out);
for (const f of files) cpSync(f, `${out}/${f}`, { recursive: true });
console.log('Built www/ from', files.join(', '));
