-- Conceptos «Otro» de ingresos y egresos: finanzas escribe un concepto nuevo y queda en la lista.
-- Requiere 18. El backend lo aplica una sola vez al iniciar el módulo de gestión.
-- Para replicarlo manualmente en producción, ejecutarlo una vez sobre la base configurada.
-- «normalizado» es el nombre sin tildes, en minúsculas y con espacios simples: impide repetidos por tipo.
-- Los movimientos guardan el concepto como 'c' + id (p. ej. c3). Última sentencia: testigo del script.
CREATE TABLE IF NOT EXISTS fin_conceptos (
 id INT AUTO_INCREMENT PRIMARY KEY, tipo ENUM('ingreso','egreso') NOT NULL,
 nombre VARCHAR(60) NOT NULL, normalizado VARCHAR(60) NOT NULL, creado_por INT NOT NULL,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE KEY uq_fin_concepto (tipo, normalizado),
 FOREIGN KEY (creado_por) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
