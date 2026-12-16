-- Permite que un usuario tenga un segundo rol (opcional) además del principal.
-- Los usuarios existentes quedan con role2 = NULL, es decir, siguen con un solo rol.
-- Ejecutar una vez sobre la base configurada (phpMyAdmin) ANTES de desplegar el backend.
ALTER TABLE users ADD COLUMN role2 VARCHAR(30) NULL DEFAULT NULL AFTER role;
