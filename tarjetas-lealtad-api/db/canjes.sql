-- Premios cobrados. Ejecuta esto una vez (requiere que ya existan clientes y usuarios).
USE sasazu_lealtad;

-- Cada fila es un premio entregado. "monto" es lo que se descontó del acumulado del cliente
-- en ese momento (sellos x monto por sello), así que cambiar la regla después no altera el pasado.
CREATE TABLE IF NOT EXISTS canjes (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  cliente_id INT UNSIGNED NOT NULL,
  usuario_id INT UNSIGNED NULL,               -- quién lo cobró
  monto DECIMAL(10,2) NOT NULL CHECK (monto > 0),
  fecha DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_canjes_cliente
    FOREIGN KEY (cliente_id) REFERENCES clientes(id) ON DELETE CASCADE,
  CONSTRAINT fk_canjes_usuario
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE SET NULL,
  INDEX idx_canjes_cliente (cliente_id)
);
