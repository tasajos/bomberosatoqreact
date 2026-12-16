#!/usr/bin/env node
// =============================================================
//  Despliegue de bomberosatoq.org (Spaceship / cPanel)
//
//  node deploy/deploy.mjs frontend            build + respaldo + subida + verificación
//  node deploy/deploy.mjs frontend --skip-build
//  node deploy/deploy.mjs build               sólo genera deploy/out/frontend.zip
//
//  Por defecto sólo se sube index.html + assets/ (lo que cambia en cada build).
//    --full                    sube también todas las imágenes de public/
//    --include=a,b/c.png       agrega archivos/carpetas concretas de public/
//  node deploy/deploy.mjs backend <archivos>  sube archivos de backend/ y reinicia Node
//  node deploy/deploy.mjs restart             reinicia la app Node (Passenger)
//  node deploy/deploy.mjs rollback <dir>      restaura un respaldo del frontend
//
//  Credenciales en deploy/.env.deploy (no se sube a git):
//    CPANEL_HOST=server9.shared.spaceship.host
//    CPANEL_USER=etjtftgvwr
//    CPANEL_TOKEN=<token de API de cPanel>
// =============================================================
import { execSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { zipDirectory } from './zip.mjs';
import * as core from './cpanel.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..');
const FRONT = join(ROOT, 'yunka-atoq-react');
const OUT = join(HERE, 'out');

const [cmd = 'help', ...rest] = process.argv.slice(2);
const flags = new Set(rest.filter(a => a.startsWith('--')).map(a => a.split('=')[0]));
const args = rest.filter(a => !a.startsWith('--'));

function loadEnv() {
  const file = join(HERE, '.env.deploy');
  if (existsSync(file)) {
    for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
    }
  }
  const { CPANEL_HOST, CPANEL_USER, CPANEL_TOKEN, CPANEL_PORT = '2083' } = process.env;
  if (!CPANEL_HOST || !CPANEL_USER || !CPANEL_TOKEN) {
    console.error('✖ Faltan CPANEL_HOST / CPANEL_USER / CPANEL_TOKEN (crea deploy/.env.deploy, ver deploy/README.md)');
    process.exit(1);
  }
  return core.createCpanel({
    base: `https://${CPANEL_HOST}:${CPANEL_PORT}`,
    headers: { Authorization: `cpanel ${CPANEL_USER}:${CPANEL_TOKEN}` },
  });
}

function build() {
  console.log('→ Compilando frontend (npm run build)…');
  if (!existsSync(join(FRONT, 'node_modules'))) execSync('npm ci', { cwd: FRONT, stdio: 'inherit' });
  execSync('npm run build', { cwd: FRONT, stdio: 'inherit' });
  mkdirSync(OUT, { recursive: true });
  const extra = (rest.find(a => a.startsWith('--include=')) || '').slice(10).split(',').filter(Boolean);
  const filter = flags.has('--full') ? () => true
    : (rel) => rel === 'index.html' || rel.startsWith('assets/') || extra.some(x => rel === x || rel.startsWith(x.replace(/\/$/, '') + '/'));
  const zip = zipDirectory(join(FRONT, 'dist'), filter);
  const file = join(OUT, 'frontend.zip');
  writeFileSync(file, zip);
  console.log(`✔ ${file} (${(zip.length / 1048576).toFixed(1)} MB)`);
  return zip;
}

const t0 = Date.now();
try {
  switch (cmd) {
    case 'build':
      build();
      break;
    case 'frontend': {
      const cp = loadEnv();
      const zip = flags.has('--skip-build') ? readFileSync(join(OUT, 'frontend.zip')) : build();
      const res = await core.deployFrontend(cp, new Blob([zip]));
      console.log(`\nListo. Para revertir: node deploy/deploy.mjs rollback ${res.backup}`);
      break;
    }
    case 'backend': {
      if (!args.length) throw new Error('Indica los archivos, p.ej.: node deploy/deploy.mjs backend routes/auth.js server.js');
      const cp = loadEnv();
      const files = args.map(p => {
        const rel = p.replace(/\\/g, '/').replace(/^backend\//, '');
        if (/(^|\/)\.env/.test(rel)) throw new Error('No se sube .env por seguridad');
        return { path: rel, blob: new Blob([readFileSync(join(ROOT, 'backend', rel))]) };
      });
      await core.deployBackend(cp, files);
      break;
    }
    case 'restart':
      await core.restartBackend(loadEnv());
      break;
    case 'rollback':
      if (!args[0]) throw new Error('Indica la carpeta de respaldo (la imprime cada despliegue)');
      await core.rollbackFrontend(loadEnv(), args[0]);
      break;
    default:
      console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 21).join('\n'));
  }
  if (cmd !== 'help') console.log(`(${((Date.now() - t0) / 1000).toFixed(1)} s)`);
} catch (e) {
  console.error('✖', e.message);
  process.exit(1);
}
