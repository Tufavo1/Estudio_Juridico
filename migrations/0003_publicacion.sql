-- Copia de cada estado que pudo publicarse, para listar cambios y volver a lo último publicado,
-- y revisiones ya aprobadas, para revisar todo por partes antes de publicar.

CREATE TABLE IF NOT EXISTS copias (
  contenido_id INTEGER NOT NULL REFERENCES contenido (id) ON DELETE CASCADE,
  cambio INTEGER NOT NULL,
  estado TEXT NOT NULL,
  orden INTEGER NOT NULL,
  datos TEXT NOT NULL,
  cuerpo TEXT NOT NULL,
  PRIMARY KEY (contenido_id, cambio)
);

CREATE TABLE IF NOT EXISTS revisiones (
  contenido_id INTEGER PRIMARY KEY REFERENCES contenido (id) ON DELETE CASCADE,
  revision INTEGER NOT NULL
);

CREATE TRIGGER IF NOT EXISTS contenido_copia AFTER UPDATE OF cambio ON contenido
BEGIN
  INSERT OR REPLACE INTO copias (contenido_id, cambio, estado, orden, datos, cuerpo)
  VALUES (NEW.id, NEW.cambio, NEW.estado, NEW.orden, NEW.datos, NEW.cuerpo);
END;

INSERT OR IGNORE INTO copias (contenido_id, cambio, estado, orden, datos, cuerpo)
SELECT id, cambio, estado, orden, datos, cuerpo FROM contenido WHERE estado = 'publicado';
