// =============================================================
//  Despliegue desde el navegador (sin token de API)
//  1. node deploy/deploy.mjs build   → commit + push de deploy/out/frontend.zip
//  2. Abre cPanel (Spaceship → Hosting Manager → Access → Go to cPanel)
//  3. Pega esto en la consola (F12) de la pestaña de cPanel, con REF = commit o rama
// =============================================================
const REF = 'devsitev2';
const raw = (p) => `https://raw.githubusercontent.com/tasajos/bomberosatoqreact/${REF}/${p}?t=${Date.now()}`;
const src = await (await fetch(raw('deploy/cpanel.mjs'))).text();
const core = await import(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
const cp = core.createCpanel({ base: location.pathname.match(/\/cpsess\d+/)[0] });
const zip = await (await fetch(raw('deploy/out/frontend.zip'))).blob();
await core.deployFrontend(cp, zip);
