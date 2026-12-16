// =============================================================
//  Núcleo de despliegue vía cPanel (UAPI + API2)
//  Funciona igual en Node (con token de API de cPanel) y en el
//  navegador (dentro de una pestaña de cPanel con sesión abierta).
// =============================================================

export const DEFAULTS = {
  home: '/home/etjtftgvwr',
  docroot: '/home/etjtftgvwr/bomberosatoq.org',
  backendRoot: '/home/etjtftgvwr/backatoq',
  backupsDir: '/home/etjtftgvwr/deploy_backups',
  tmpDir: '/home/etjtftgvwr/deploy_tmp',
  siteUrl: 'https://bomberosatoq.org',
};

/**
 * @param {{ base: string, headers?: Record<string,string>, fetchImpl?: typeof fetch }} opts
 *   base: 'https://host:2083' (Node) o '/cpsessNNNN' (navegador)
 */
export function createCpanel({ base, headers = {}, fetchImpl = fetch }) {
  const qs = (params) => new URLSearchParams(params).toString();

  async function uapi(module, func, params = {}) {
    const res = await fetchImpl(`${base}/execute/${module}/${func}?${qs(params)}`, { headers });
    const json = await res.json();
    if (!json.status) throw new Error(`UAPI ${module}::${func}: ${(json.errors || []).join('; ')}`);
    return json.data;
  }

  async function api2(module, func, params = {}) {
    const p = { cpanel_jsonapi_apiversion: '2', cpanel_jsonapi_module: module, cpanel_jsonapi_func: func, ...params };
    const res = await fetchImpl(`${base}/json-api/cpanel?${qs(p)}`, { headers });
    const json = await res.json();
    const r = json.cpanelresult || {};
    if (r.error || (r.event && r.event.result === 0)) throw new Error(`API2 ${module}::${func}: ${r.error || 'error'}`);
    const data = r.data || [];
    const failed = data.filter(d => d && d.result === 0);
    if (failed.length) throw new Error(`API2 ${module}::${func}: ${failed.map(d => d.reason || d.output).join('; ')}`);
    return data;
  }

  async function upload(dir, filename, blob) {
    const fd = new FormData();
    fd.append('dir', dir);
    fd.append('overwrite', '1');
    fd.append('file-1', blob, filename);
    const res = await fetchImpl(`${base}/execute/Fileman/upload_files`, { method: 'POST', body: fd, headers });
    const json = await res.json();
    if (!json.status || (json.data && json.data.failed)) {
      throw new Error(`upload ${filename}: ${JSON.stringify(json.errors || json.data)}`);
    }
    return json.data;
  }

  const list = (dir) => uapi('Fileman', 'list_files', { dir, include_mime: '0', show_hidden: '1' });
  const exists = async (dir, name) => (await list(dir)).some(f => f.file === name);
  const mkdir = async (parent, name) => { if (!(await exists(parent, name))) await api2('Fileman', 'mkdir', { path: parent, name }); };
  const fileop = (op, sourcefiles, destfiles) => api2('Fileman', 'fileop', { op, sourcefiles, destfiles: destfiles ?? '', doubledecode: '0' });
  const save = (dir, file, content) => uapi('Fileman', 'save_file_content', { dir, file, content, fallback: '1' });
  const read = async (dir, file) => (await uapi('Fileman', 'get_file_content', { dir, file })).content;

  return { uapi, api2, upload, list, exists, mkdir, fileop, save, read };
}

const stamp = () => new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
const split = (p) => { const i = p.lastIndexOf('/'); return [p.slice(0, i), p.slice(i + 1)]; };

/** Copia index.html + assets/ (+ .htaccess) de producción a deploy_backups/<sitio>-<fecha>/ */
export async function backupFrontend(cp, cfg = DEFAULTS, log = console.log) {
  const [home, site] = [cfg.home, split(cfg.docroot)[1]];
  await cp.mkdir(home, split(cfg.backupsDir)[1]);
  const name = `${site}-${stamp()}`;
  await cp.mkdir(cfg.backupsDir, name);
  const dest = `${cfg.backupsDir}/${name}`;
  const present = (await cp.list(cfg.docroot)).map(f => f.file);
  for (const f of ['index.html', '.htaccess', 'assets']) {
    if (present.includes(f)) await cp.fileop('copy', `${cfg.docroot}/${f}`, dest);
  }
  log(`✔ Respaldo creado en ${dest}`);
  return dest;
}

/** Sube un zip del build (contenido de dist/ en la raíz del zip), lo extrae en el docroot y verifica. */
export async function deployFrontend(cp, zipBlob, cfg = DEFAULTS, log = console.log, fetchImpl = fetch) {
  log('→ Respaldando producción…');
  const backup = await backupFrontend(cp, cfg, log);

  log('→ Subiendo build…');
  await cp.mkdir(cfg.home, split(cfg.tmpDir)[1]);
  const zipName = `frontend-${stamp()}.zip`;
  await cp.upload(cfg.tmpDir, zipName, zipBlob);

  log('→ Extrayendo en el docroot…');
  await cp.fileop('extract', `${cfg.tmpDir}/${zipName}`, cfg.docroot);
  await cp.fileop('unlink', `${cfg.tmpDir}/${zipName}`).catch(() => {});

  const html = await cp.read(cfg.docroot, 'index.html');
  const asset = (html.match(/assets\/index-[\w-]+\.js/) || [])[0];
  log(`✔ index.html en producción apunta a ${asset}`);

  try {
    const live = await (await fetchImpl(`${cfg.siteUrl}/?nocache=${Date.now()}`, { cache: 'no-store' })).text();
    log(live.includes(asset) ? `✔ ${cfg.siteUrl} sirve el build nuevo` : `⚠ ${cfg.siteUrl} aún no muestra ${asset} (caché?)`);
  } catch {
    log(`(no se pudo consultar ${cfg.siteUrl} desde aquí; revisa manualmente)`);
  }
  return { backup, asset };
}

/** Restaura index.html (+ .htaccess) desde un respaldo. Los assets viejos siguen en el servidor. */
export async function rollbackFrontend(cp, backupDir, cfg = DEFAULTS, log = console.log) {
  const files = (await cp.list(backupDir)).map(f => f.file);
  for (const f of ['index.html', '.htaccess', 'assets']) {
    if (files.includes(f)) await cp.fileop('copy', `${backupDir}/${f}`, cfg.docroot);
  }
  log(`✔ Restaurado desde ${backupDir}`);
}

/** Sube archivos del backend (rutas relativas a backend/) y reinicia la app Node (Passenger). */
export async function deployBackend(cp, files, cfg = DEFAULTS, log = console.log) {
  // Respaldo: copia las versiones actuales de los archivos a deploy_backups/backatoq-<fecha>/
  const backup = `backatoq-${stamp()}`;
  await cp.mkdir(cfg.home, split(cfg.backupsDir)[1]);
  await cp.mkdir(cfg.backupsDir, backup);
  for (const { path } of files) {
    const rel = path.replace(/^\/+/, '');
    const [dir, name] = split(`${cfg.backendRoot}/${rel}`);
    if (!(await cp.exists(dir, name))) continue;
    let dest = `${cfg.backupsDir}/${backup}`;
    for (const p of rel.split('/').slice(0, -1)) { await cp.mkdir(dest, p); dest = `${dest}/${p}`; }
    await cp.fileop('copy', `${dir}/${name}`, dest);
  }
  log(`✔ Respaldo del backend en ${cfg.backupsDir}/${backup}`);
  for (const { path, blob } of files) {
    const rel = path.replace(/^\/+/, '');
    const parts = rel.split('/');
    let dir = cfg.backendRoot;
    for (const p of parts.slice(0, -1)) { await cp.mkdir(dir, p); dir = `${dir}/${p}`; }
    await cp.upload(dir, parts.at(-1), blob);
    log(`✔ backend/${rel}`);
  }
  await restartBackend(cp, cfg, log);
  return { backup: `${cfg.backupsDir}/${backup}` };
}

export async function restartBackend(cp, cfg = DEFAULTS, log = console.log) {
  await cp.mkdir(cfg.backendRoot, 'tmp');
  await cp.save(`${cfg.backendRoot}/tmp`, 'restart.txt', `restart ${new Date().toISOString()}\n`);
  log('✔ Backend reiniciado (tmp/restart.txt)');
}
