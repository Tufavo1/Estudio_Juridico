-- Usuarios del panel, actividad, métricas sin datos personales y registro de publicaciones.

CREATE TABLE IF NOT EXISTS usuarios (
  correo TEXT PRIMARY KEY,
  nombre TEXT NOT NULL DEFAULT '',
  rol TEXT NOT NULL CHECK (rol IN ('administrador', 'editor', 'lector')),
  estado TEXT NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('activo', 'pendiente', 'suspendido')),
  creado TEXT NOT NULL DEFAULT (datetime('now')),
  ultimo_ingreso TEXT
);

CREATE TABLE IF NOT EXISTS actividad (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  correo TEXT NOT NULL,
  accion TEXT NOT NULL,
  objeto TEXT NOT NULL DEFAULT '',
  fecha TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS actividad_fecha ON actividad (fecha);

CREATE TABLE IF NOT EXISTS metricas (
  dia TEXT NOT NULL,
  tipo TEXT NOT NULL,
  clave TEXT NOT NULL,
  cantidad INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (dia, tipo, clave)
) WITHOUT ROWID;

CREATE TABLE IF NOT EXISTS publicaciones (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  version INTEGER NOT NULL,
  estado TEXT NOT NULL DEFAULT 'pedida' CHECK (estado IN ('pedida', 'publicada', 'fallida')),
  pedida TEXT NOT NULL DEFAULT (datetime('now')),
  terminada TEXT,
  pedida_por TEXT,
  detalle TEXT NOT NULL DEFAULT ''
);
