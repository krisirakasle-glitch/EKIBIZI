# Asistencia remota · Ekibizi (modo cooperativo para 2)

Juego para dos personas, cada una en su dispositivo:
- **Lunsar**: ve la avería y puede actuar, pero no tiene las fichas.
- **Santurtzi**: tiene las fichas y los datos del sistema, pero no ve nada.

Hablan por voz en directo dentro del juego.

## Averías (9, y cada partida cambia)

Cubierta:
- Ficha 08 · Punto caliente en un módulo
- Fichas 09 y 13 · Revisión de la línea de vida y la escalera
- Fichas 10 y 11 · Protector de sobretensiones de la caja 3
- Ficha 10 · Fusible fundido en un string
- Fichas 10 y 12 · Fallo de aislamiento del inversor 5
- Ficha 11 · Medida de la tierra del pararrayos
- Ficha 12 · Bandeja de cables dañada

Sala técnica:
- Ficha 02 · Salta un diferencial del cuadro general
- Ficha 05 · Refrigeración de la sala de baterías

## Publicarlo en GitHub Pages

1. En GitHub, crea un repositorio nuevo (por ejemplo `asistencia-remota`) marcado como **Public**.
2. Pulsa **Add file → Upload files** y arrastra **el contenido** de esta carpeta: `index.html`, `app.js`, `scen.js`, `scen2.js` y la carpeta `img`. Después pulsa **Commit changes**.
3. Ve a **Settings → Pages**. En *Branch*, elige `main` y la carpeta `/ (root)`, y pulsa **Save**.
4. En 1 o 2 minutos aparecerá la dirección, del tipo `https://TU-USUARIO.github.io/asistencia-remota/`.
5. Añade esa dirección al Site.

Si ya lo habías subido antes, sube también los archivos nuevos (`scen2.js` y las imágenes nuevas de `img`) y sustituye `index.html`, `app.js` y `scen.js`.

## Cómo se juega

1. Quien hace de **Lunsar** elige la avería (o «Avería sorpresa») y pulsa **Crear sala**. Le sale un código de 4 letras.
2. Quien hace de **Santurtzi** escribe ese código y pulsa **Entrar**.
3. Los dos aceptan el permiso del micrófono. Mejor con auriculares, para que no haya eco.
4. Lunsar pulsa **Empezar la reparación**.

## Probarlo en un solo ordenador

Abre la dirección del juego con `?local=1` al final en **dos pestañas** del mismo Chrome. En una, elige Lunsar; en la otra, Santurtzi. Así funciona sin internet, pero sin voz.

## Si no conecta

- El juego usa el servidor gratuito de PeerJS para que los dos dispositivos se encuentren. La voz va directamente de un dispositivo al otro.
- Algunas redes escolares bloquean este tipo de conexión. Si pasa, usad **Empezar sin conexión** y **Seguir sin conexión**, y hablad en persona o por Meet.
