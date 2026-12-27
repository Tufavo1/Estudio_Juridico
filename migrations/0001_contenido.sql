-- Contenido del sitio, sus versiones, sus imágenes y el número de versión que se publica.

CREATE TABLE IF NOT EXISTS sitio (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  version INTEGER NOT NULL DEFAULT 0,
  publicada INTEGER NOT NULL DEFAULT 0
);

INSERT OR IGNORE INTO sitio (id) VALUES (1);

CREATE TABLE IF NOT EXISTS contenido (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  coleccion TEXT NOT NULL
    CHECK (coleccion IN ('areas', 'equipo', 'articulos', 'testimonios', 'portada', 'ajustes')),
  slug TEXT NOT NULL,
  estado TEXT NOT NULL CHECK (estado IN ('borrador', 'publicado', 'oculto', 'papelera')),
  estado_anterior TEXT,
  orden INTEGER NOT NULL DEFAULT 0,
  datos TEXT NOT NULL CHECK (json_valid(datos)),
  cuerpo TEXT NOT NULL DEFAULT '',
  revision INTEGER NOT NULL DEFAULT 1,
  cambio INTEGER NOT NULL DEFAULT 0,
  creado TEXT NOT NULL DEFAULT (datetime('now')),
  actualizado TEXT NOT NULL DEFAULT (datetime('now')),
  actualizado_por TEXT,
  UNIQUE (coleccion, slug)
);

CREATE INDEX IF NOT EXISTS contenido_publico ON contenido (estado, coleccion, orden, slug);

CREATE TABLE IF NOT EXISTS versiones (
  contenido_id INTEGER NOT NULL REFERENCES contenido (id) ON DELETE CASCADE,
  revision INTEGER NOT NULL,
  estado TEXT NOT NULL,
  datos TEXT NOT NULL CHECK (json_valid(datos)),
  cuerpo TEXT NOT NULL,
  creado TEXT NOT NULL DEFAULT (datetime('now')),
  creado_por TEXT,
  PRIMARY KEY (contenido_id, revision)
);

CREATE TABLE IF NOT EXISTS imagenes (
  ruta TEXT PRIMARY KEY,
  alt TEXT NOT NULL DEFAULT '',
  creado TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS imagen_archivos (
  ruta TEXT NOT NULL REFERENCES imagenes (ruta) ON DELETE CASCADE,
  ancho INTEGER NOT NULL,
  alto INTEGER NOT NULL,
  bytes INTEGER NOT NULL,
  huella TEXT NOT NULL,
  datos TEXT NOT NULL CHECK (length(datos) <= 1900000),
  PRIMARY KEY (ruta, ancho)
);

CREATE TABLE IF NOT EXISTS siembra (
  clave TEXT PRIMARY KEY,
  fecha TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TRIGGER IF NOT EXISTS contenido_alta AFTER INSERT ON contenido
WHEN NEW.estado = 'publicado'
BEGIN
  UPDATE sitio SET version = version + 1;
  UPDATE contenido SET cambio = (SELECT version FROM sitio) WHERE id = NEW.id;
END;

CREATE TRIGGER IF NOT EXISTS contenido_edicion
AFTER UPDATE OF slug, estado, orden, datos, cuerpo ON contenido
WHEN OLD.estado = 'publicado' OR NEW.estado = 'publicado'
BEGIN
  UPDATE sitio SET version = version + 1;
  UPDATE contenido SET cambio = (SELECT version FROM sitio) WHERE id = NEW.id;
END;

CREATE TRIGGER IF NOT EXISTS contenido_baja AFTER DELETE ON contenido
WHEN OLD.estado = 'publicado'
BEGIN
  UPDATE sitio SET version = version + 1;
END;
