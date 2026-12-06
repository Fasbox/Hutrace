# Sistema de diseño

La dirección combina densidad de Linear con calma editorial de Notion, sin gradientes decorativos, tarjetas excesivas ni movimiento no funcional.

Los tokens OKLCH viven en `src/styles/globals.css`: background, foreground, primary, secondary, muted, border, ring, destructive y sidebar. `system` sigue `prefers-color-scheme`; el acento inicial es azul.

Reglas: escala de 4 px, controles táctiles de al menos 40 px (objetivo 44), foco visible, contraste AA, Lucide a 16–20 px y cuerpo mínimo 14 px. Tablas/tableros desplazan dentro de su contenedor. Componentes accesibles viven en `src/components/ui` con variantes CVA.
