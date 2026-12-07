# Random Chess

Club de ajedrez en español. Juega desde el navegador con una sesión anónima, crea una sala por invitación o practica sin conexión en el tablero local. [Abrir Random Chess](https://ekarealoficial.github.io/random-chess/)

## Ejecutar en desarrollo

Requiere Node.js 22.12 o posterior y npm. Desde la raíz:

```sh
npm ci
cp .env.example .env
npm run dev:server
```

En otra terminal, ejecuta `npm run dev` y abre http://localhost:5173. El servidor escucha en el puerto 3001. En desarrollo PGlite guarda una base PostgreSQL embebida en `data/`. Para usar PostgreSQL externo define `DATABASE_URL`. En producción esta variable es obligatoria. El arranque aplica la migración idempotente de `server/migrations/`.

```sh
npm test
npx playwright install chromium
npm run test:e2e
npm run build
```

Las pruebas de navegador arrancan los dos procesos si es necesario. También admiten `CHROME_PATH` para un navegador instalado y `TEST_SITE` para una instalación de pruebas. Utiliza una base de pruebas, ya que las pruebas clasificatorias crean perfiles y puntúan partidas. Con Docker Compose, `docker compose up --build` inicia el cliente en http://localhost:3000, la API en http://localhost:3001 y PostgreSQL con un volumen persistente.

## Jugar

- **En línea.** Elige ritmo y modalidad, busca rival y espera a otro jugador real. El rango inicial de ±100 Elo se amplía 50 puntos cada diez segundos. Cada categoría empieza en 800. K vale 40 para las primeras 30 partidas puntuadas de esa categoría y luego 20. Para puntuar, ambos jugadores deben haber movido.
- **Amigos.** Crea una sala, comparte el código o el enlace con `#sala/CODIGO`. Las partidas son casuales. Después del resultado ambos pueden acordar una revancha.
- **Solitario.** Ambos colores se controlan desde el mismo tablero. Admite deshacer, rehacer, importar FEN y PGN, revisar posiciones y descargar PGN. Usa FEN para configurar una posición. La PWA conserva los recursos para volver a abrir el tablero sin conexión.
- **Bots.** Ocho dificultades usan Stockfish 17.1 Lite de un hilo en un Web Worker. La dificultad combina nivel UCI, tiempo de cálculo y, en los primeros niveles, una probabilidad de jugada aleatoria. Las cifras son estimaciones, sin calibración contra jugadores humanos. El motor se descarga al utilizarlo por primera vez.
- **Controles.** Toca origen y destino o arrastra la pieza. El selector de promoción permite elegir dama, torre, alfil o caballo. El botón de tablas permite ofrecer, aceptar o reclamar según la posición. Cinco repeticiones y 75 movimientos producen tablas automáticas. Se admite rendición y finalización por tiempo.
- **Perfil.** La sesión se guarda en este navegador. Borrar sus datos puede hacer perder el acceso. Las fotos se limitan a 500 KB, se decodifican en el servidor y se vuelven a codificar a 96 × 96 sin metadatos. Cada tipo de pieza tiene su propio identificador de skin. El tablero se elige localmente.
- **Instalar.** Usa la opción de instalación del navegador. En Safari para iPhone, usa Compartir y Añadir a pantalla de inicio.

## Arquitectura

El cliente React y Vite usa TypeScript para la API, el perfil y el adaptador de Stockfish. Usa enlaces con fragmentos y rutas relativas para funcionar en el subdirectorio de Pages. El servidor Node, Express y Socket.IO necesita una única instancia activa. Un proceso serializa las acciones, las empareja por configuración y actualiza el estado en PostgreSQL con consultas parametrizadas. Las colas y salas de espera viven en memoria. Los perfiles y las partidas iniciadas sobreviven al reinicio del servidor. Al reiniciar se reconstruyen las partidas desde PostgreSQL y se reanudan sus relojes.

El servidor recibe intenciones de movimiento con identificador de partida y número de media jugada. Comprueba identidad, turno, legalidad y tiempo restante con chess.js. Persiste cada movimiento antes de difundirlo. El reloj transmite una marca temporal y el saldo de ambos jugadores. El navegador interpola los valores entre mensajes. Tras desconectarse, un jugador dispone de 90 segundos para volver si el rival permanece conectado y el reloj todavía tiene tiempo. El cliente se reconecta con el mismo secreto anónimo y recupera la posición autorizada. La señalización de presencia y el emparejamiento usan el ID del perfil, independiente del nombre visible.

La base conserva únicamente el hash del secreto de sesión. El cierre de una partida usa una actualización condicionada al estado activo y una transacción conjunta con los dos cambios de Elo. La partida incluye una copia de las skins y avatares de ambos jugadores. El historial muestra las partidas en línea del perfil y las locales de este dispositivo. Las sugerencias y el análisis están deshabilitados en una partida clasificatoria activa. Un jugador con acceso a otro dispositivo aún podría consultar un motor externo.

## Publicación

**GitHub Pages.** Este repositorio admite «Deploy from a branch», `main`, carpeta raíz. `npm run publish:branch` compila y actualiza los archivos estáticos publicados. Guarda esos cambios junto con el código fuente. La entrada de desarrollo es `app.html`. En instalaciones con GitHub Actions se puede publicar directamente el contenido de `dist/`. Para otro servidor establece `VITE_API_URL` antes de compilar. Las variables con el prefijo VITE son públicas.

**Render.** El Blueprint `render.yaml` crea un servicio web gratuito en Virginia, vinculado a la rama `main`, y toma la cadena de conexión de la base `random-chess-db` en ese espacio de trabajo. Para reproducirlo en otro espacio crea primero esa base en la misma región y ajusta `CLIENT_ORIGIN` al origen HTTPS de Pages. Aplica el Blueprint, comprueba `/health` y usa la URL HTTPS real del servicio para compilar el cliente. Nunca incluyas `DATABASE_URL` en el cliente. Render gratuito puede tardar alrededor de un minuto en despertar. La base gratuita de este proyecto tiene vencimiento el **6 de enero de 2027**. Para conservar las partidas más allá del vencimiento hay que exportar los datos o cambiar de plan antes de esa fecha.

## Arte y licencias

Las ilustraciones del inicio y las texturas de madera, mármol, espacio y retro se generaron con Image Generator. Los SVG de piezas, variantes y marca se dibujan en el proyecto. Sprite Fusion requiere la variable secreta `SPRITE_FUSION_API_KEY` en el entorno de creación de arte. La aplicación publicada no necesita esa clave.

Stockfish.js 17.1.0 se distribuye sin modificaciones bajo GPLv3. La compilación copia el cargador, el WASM y su licencia a `engine/`. [Código fuente de Stockfish.js 17.1.0](https://github.com/nmrugg/stockfish.js/tree/v17.1.0) · [Fuentes de Stockfish](https://github.com/official-stockfish/Stockfish) · [Licencia del motor](./engine/COPYING.txt). Iconos Lucide bajo ISC y tipografías DM Sans y Barlow Condensed bajo SIL OFL. Las licencias están incluidas en sus respectivos paquetes npm y en la carpeta publicada `licenses/`.
