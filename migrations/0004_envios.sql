-- Momento de cada envío aceptado, sin ningún dato de quien escribe, para el tope de correos.

CREATE TABLE IF NOT EXISTS envios (momento INTEGER NOT NULL);

CREATE INDEX IF NOT EXISTS envios_momento ON envios (momento);
