# Agile Workspace 0.1.0

Aplicación multiusuario autoalojada para retrospectivas y refinamiento mediante Planning Poker. Primera versión de desarrollo para Joel Arvelo. La interfaz está en español y no requiere licencias, servicios externos, dependencias npm ni base de datos adicional. Los nombres de squad son sugerencias editables; no incluye información real de los equipos.

## 1. Ejecutar en Windows

1. Instala **Node.js 22 o posterior** desde https://nodejs.org/ si aún no lo tienes. Si trabajas con otra versión para Zalud, puedes ejecutar el proyecto con una instalación de Node compatible, sin modificar Zalud.
2. Descomprime el ZIP en una carpeta privada (por ejemplo `C:\Proyectos\Agile-Workspace`). No ejecutes archivos dentro del ZIP sin extraerlo.
3. Abre `Iniciar-local.bat` con doble clic. Alternativamente, abre PowerShell en la carpeta y ejecuta `node server.mjs`.
4. En la ventana de la consola aparecerán la dirección y la **clave del facilitador**, generada al iniciar por primera vez.
5. Abre `http://127.0.0.1:3030` en Edge o Chrome. Ingresa la clave para entrar al panel.
6. Selecciona **Nueva sesión** y crea la primera retrospectiva o Planning Poker. Para salir, pulsa Ctrl+C en la ventana del servidor. No necesitas mantener el navegador abierto, pero sí el servidor.

No ejecutes dos instancias que compartan la misma carpeta `data/`. Si el puerto 3030 está ocupado, ejecuta `$env:PORT="3031"; node server.mjs` en PowerShell y abre el nuevo puerto. La aplicación no se conecta a internet por sí sola.

## 2. Primera prueba multiusuario en el mismo PC

- Como facilitador, crea una sesión e ingresa 1 o 2 historias o tarjetas ficticias.
- Pulsa **Invitar**, copia el enlace y ábrelo en una ventana de incógnito o en otro navegador (por ejemplo, Edge y Chrome). Usa nombres ficticios.
- Prueba ocultación de tarjetas, votación, revelación y registro de resultados. El enlace local solo funciona en tu PC; la ventana privada evita reutilizar la sesión administrativa.
- Las sesiones se guardan y se recuperan al volver a arrancar el servidor. Los participantes conservan su sesión al recargar en la misma pestaña; si cierran la pestaña o borran su sesión, tendrán que entrar nuevamente. Un nuevo acceso con el mismo nombre es otra identidad.

## 3. Funciones implementadas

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

## 4. Conexión desde otra computadora

### Red local (solo pruebas autorizadas)

1. Detén el servidor local y ejecuta `Iniciar-LAN.bat`.
2. Identifica la dirección IPv4 de tu PC con `ipconfig` (no uses una IP inventada). En el navegador de otro PC conectado a la misma red privada, abre `http://IP-DE-TU-PC:3030`.
3. En Configuración del facilitador, escribe la dirección base `http://IP-DE-TU-PC:3030`, sin ruta. Al pulsar Invitar, el enlace incluirá esa dirección.
4. Si Windows bloquea el acceso, consulta al administrador responsable y permite el puerto únicamente en la red privada y solo bajo autorización. **No desactives el firewall ni abras el puerto al internet.**

LAN usa HTTP sin cifrado y no debe usarse con datos sensibles ni en redes no confiables. No modifica el firewall automáticamente.

### Acceso remoto desde cualquier lugar (fase de despliegue)

El servidor por defecto escucha solo en `127.0.0.1`. Para accesos remotos, mantén este modo y publica un dominio HTTPS mediante un proxy/túnel autorizado que soporte conexiones HTTP de streaming (`text/event-stream`, sin buffering), con control de acceso si corresponde. Una alternativa a evaluar es un **Cloudflare Tunnel con dominio configurado**, porque el transporte de esta app utiliza SSE. No hay un túnel preconfigurado en el paquete ni se ha publicado ninguna URL. Un túnel temporal no debe asumirse compatible con SSE ni adecuado para producción.

Configura en el panel la URL base HTTPS de tu instalación (o abre el panel a través de esa URL). No compartas la clave del administrador: comparte solo las invitaciones de las salas.

Antes de introducir información del banco, valida con TI/Seguridad el alojamiento personal, uso de un servicio de túnel, clasificación de información, registros, medidas de retención y uso de dispositivos personales. La app es un MVP sin auditoría de seguridad ni certificación empresarial. Hasta obtener autorización, usa exclusivamente datos ficticios. Internet, electricidad, un dominio y eventualmente un servicio de acceso remoto pueden tener costos aunque el software no requiere suscripción.

## 5. Arquitectura y datos

```text
Agile-Workspace/
  server.mjs                  API HTTP, eventos SSE, autenticación, persistencia
  public/
    index.html                Aplicación web
    app.js                    Interfaz JavaScript y cliente en tiempo real
    style.css                 Diseño responsive y tema claro/oscuro
    favicon.svg
  tests/                      Pruebas automatizadas
  Iniciar-local.bat
  Iniciar-LAN.bat
  package.json
  README.md
  PRUEBAS.md
  data/                       Se crea al primer inicio (excluida del ZIP)
    admin-key.txt              Clave administrativa generada localmente
    workspace.json            Salas y resultados (datos en texto plano)
```

Node.js estándar + JavaScript/CSS nativo + API HTTP + Server-Sent Events (SSE) y JSON persistente mediante reemplazo de archivo. Se eligió esta arquitectura inicial para evitar descargas de paquetes y facilitar la instalación. La aplicación envía eventos inmediatos servidor→clientes y las acciones usan solicitudes HTTP autenticadas; no usa WebSocket ni Socket.IO en esta versión. Es posible migrar a React/NestJS/PostgreSQL posteriormente sin cambiar los conceptos del dominio.

Variables: `PORT` (3030), `HOST` (127.0.0.1), `DATA_DIR` (carpeta `data`). No hay instalación npm. Cualquier modificación debe verificarse con `npm test`.

La clave administrativa se genera al arrancar y nunca forma parte del ZIP. Mantén la carpeta de datos en una ubicación privada, fuera de OneDrive u otras sincronizaciones no autorizadas. No compartas `admin-key.txt`. Para rotar la clave global, detén el servidor, elimina solo ese archivo y vuelve a iniciarlo; las salas se mantienen. La persistencia está pensada para una instancia y equipos pequeños. Haz copias de seguridad de `data/` con el servidor detenido. Protege los backups con controles de acceso y cifrado del dispositivo según corresponda. Los datos están almacenados en JSON sin cifrado de aplicación.

Límites de MVP: hasta 80 identidades de participante por sala, 300 tarjetas por retro, 150 compromisos y 200 historias por sesión de Poker. No se ha validado carga en esos máximos. No hay SSO, gestión de usuarios corporativos, integración Jira, PDF/XLSX nativo, persistencia histórica de todas las rondas, agrupación avanzada de tarjetas, ni seguridad/operación empresariales. La fase actual incluye solo el exportador CSV y el historial de sesiones. No se realizaron pruebas de instalación en Windows ni pruebas visuales completas en navegador por limitaciones del entorno de desarrollo; incluye pruebas de API y renderizado estático y la lista de validación manual.
