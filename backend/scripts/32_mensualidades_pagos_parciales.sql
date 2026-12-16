-- Pagos parciales de mensualidades: un mes puede pagarse en varias partes (adelantos a cuenta).
-- Requiere 20. El backend lo aplica una sola vez al iniciar el módulo de gestión.
-- Para replicarlo manualmente en producción, ejecutarlo una vez sobre la base configurada.
-- Se reemplaza el índice único (voluntario, mes) por uno normal: antes se agrega el nuevo
-- para que la clave foránea de voluntario_id siga teniendo índice.
ALTER TABLE fin_mensualidad_pagos ADD INDEX idx_mensualidad_periodo (voluntario_id, periodo);
ALTER TABLE fin_mensualidad_pagos DROP INDEX uq_mensualidad;
-- Última sentencia: testigo del script. completo=1 marca el pago que dejó el mes saldado
-- (los pagos anteriores siempre fueron de meses completos).
ALTER TABLE fin_mensualidad_pagos ADD COLUMN completo TINYINT(1) NOT NULL DEFAULT 1 AFTER monto
