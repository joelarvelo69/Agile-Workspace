# Agile Workspace 0.1.0

Aplicación multiusuario autoalojada para retrospectivas y refinamiento mediante Planning Poker. Primera versión de desarrollo para Joel Arvelo. La interfaz está en español y no requiere licencias, servicios externos, dependencias npm ni base de datos adicional. Los nombres de squad son sugerencias editables; no incluye información real de los equipos.

### Retrospectivas

- Salas por equipo y Sprint, cuatro plantillas (tradicional, Start/Stop/Continue, Mad/Sad/Glad, 4Ls), renombrar columnas.
- Escritura privada opcional, comentarios anónimos o identificados, edición, eliminación y movimiento de tarjetas, votación con límite individual.
- Fases de escritura, discusión, votación y acciones; temporizador sincronizado.
- Compromisos con responsable, fecha objetivo y estado; exportación CSV.

La escritura privada oculta tarjetas ajenas a los participantes, no al facilitador. El anonimato es frente a la interfaz y exportación, no frente al responsable de la computadora y almacenamiento: se conservan IDs internos para gestionar permisos.

### Planning Poker

- Escala Fibonacci editable al crear la sesión, incluyendo cartas especiales.
- Captura manual de historias (clave, título, descripción), votos simultáneos y ocultos (también para el facilitador, salvo su propio voto) hasta revelar.
- Promedio y mediana de votos numéricos, distribución, unanimidad, nuevas rondas, estimación de consenso y exportación CSV.
- Solo el facilitador cambia de historia y registra la estimación. Cambiar de historia reinicia los votos de la ronda activa. Las estimaciones acordadas permanecen registradas con los votos de su ronda revelada.

### Panel y administración

- Lista de salas activas/cerradas, filtros, indicadores básicos, participantes conectados, modo claro/oscuro.
- Enlace de acceso privado por sala, renovación de código (invalida el enlace anterior para nuevos accesos, no revoca credenciales ya emitidas), cierre, reapertura y eliminación explícita.
- Las sesiones del facilitador duran hasta 24 horas y se invalidan al reiniciar el servidor. La clave administrativa permanece hasta que la cambies con el servidor detenido.
- CSV UTF-8 con protección básica contra fórmulas introducidas por usuarios; abrir con Excel (si no separa columnas automáticamente, elegir importación CSV con delimitador coma). CSV incluye info de sala, tarjetas/compromisos o historias/estimaciones.


Node.js estándar + JavaScript/CSS nativo + API HTTP + Server-Sent Events (SSE) y JSON persistente mediante reemplazo de archivo. Se eligió esta arquitectura inicial para evitar descargas de paquetes y facilitar la instalación. La aplicación envía eventos inmediatos servidor→clientes y las acciones usan solicitudes HTTP autenticadas; no usa WebSocket ni Socket.IO en esta versión. Es posible migrar a React/NestJS/PostgreSQL posteriormente sin cambiar los conceptos del dominio.

Variables: `PORT` (3030), `HOST` (127.0.0.1), `DATA_DIR` (carpeta `data`). No hay instalación npm. Cualquier modificación debe verificarse con `npm test`.

La clave administrativa se genera al arrancar y nunca forma parte del ZIP. Mantén la carpeta de datos en una ubicación privada, fuera de OneDrive u otras sincronizaciones no autorizadas. No compartas `admin-key.txt`. Para rotar la clave global, detén el servidor, elimina solo ese archivo y vuelve a iniciarlo; las salas se mantienen. La persistencia está pensada para una instancia y equipos pequeños. Haz copias de seguridad de `data/` con el servidor detenido. Protege los backups con controles de acceso y cifrado del dispositivo según corresponda. Los datos están almacenados en JSON sin cifrado de aplicación.

Límites de MVP: hasta 80 identidades de participante por sala, 300 tarjetas por retro, 150 compromisos y 200 historias por sesión de Poker. No se ha validado carga en esos máximos. No hay SSO, gestión de usuarios corporativos, integración Jira, PDF/XLSX nativo, persistencia histórica de todas las rondas, agrupación avanzada de tarjetas, ni seguridad/operación empresariales. La fase actual incluye solo el exportador CSV y el historial de sesiones. No se realizaron pruebas de instalación en Windows ni pruebas visuales completas en navegador por limitaciones del entorno de desarrollo; incluye pruebas de API y renderizado estático y la lista de validación manual.
