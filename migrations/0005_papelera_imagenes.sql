-- Imágenes apartadas. Se pueden recuperar hasta que quien administra las borra para siempre.

CREATE TABLE IF NOT EXISTS imagenes_papelera (
  ruta TEXT PRIMARY KEY REFERENCES imagenes (ruta) ON DELETE CASCADE,
  fecha TEXT NOT NULL DEFAULT (datetime('now')),
  enviada_por TEXT
);
