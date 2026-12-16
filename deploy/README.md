# Despliegue a producción (bomberosatoq.org)

Todo despliegue se hace con `deploy/deploy.mjs` (Node 18+, sin dependencias extra).
Funciona en Windows, macOS y Linux.

## Configuración (una sola vez)

1. En Spaceship → Hosting Manager → **Manage** → **Access** → *Go to cPanel*.
2. En cPanel → **Security → Manage API Tokens** → *Create* (p. ej. `deploy-atoq`).
3. Crea `deploy/.env.deploy` (está en `.gitignore`, **no se sube**):

```
CPANEL_HOST=server9.shared.spaceship.host
CPANEL_USER=etjtftgvwr
CPANEL_TOKEN=<el token creado>
```

## Comandos

| Comando | Qué hace |
|---|---|
| `node deploy/deploy.mjs frontend` | Compila el frontend, respalda producción, sube y extrae el build y verifica el sitio |
| `node deploy/deploy.mjs frontend --full` | Igual, pero sube también todas las imágenes de `public/` |
| `node deploy/deploy.mjs frontend --include=reconocimientos,logo.png` | Agrega carpetas/archivos concretos de `public/` |
| `node deploy/deploy.mjs backend routes/auth.js server.js` | Respalda las versiones actuales en `deploy_backups/backatoq-<fecha>/`, sube archivos de `backend/` (nunca `.env`) y reinicia la app Node |
| `node deploy/deploy.mjs restart` | Reinicia la app Node (Passenger, `tmp/restart.txt`) |
| `node deploy/deploy.mjs rollback <carpeta>` | Restaura el frontend desde un respaldo |

Cada despliegue de frontend guarda `index.html`, `.htaccess` y `assets/` actuales en
`/home/etjtftgvwr/deploy_backups/bomberosatoq.org-<fecha>/` e imprime el comando de rollback.

Las migraciones SQL (`backend/scripts/NN_*.sql`) se siguen aplicando a mano en phpMyAdmin.

## Sin token (desde el navegador)

1. `node deploy/deploy.mjs build` y haz commit + push de `deploy/out/frontend.zip`.
2. Abre cPanel, pulsa F12 → Consola y pega `deploy/browser-deploy.js`
   (cambia `REF` por el commit o la rama).

Ambos modos usan el mismo núcleo: `deploy/cpanel.mjs`.
