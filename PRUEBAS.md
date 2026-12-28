# Verificación de v0.1.0

## Automatizado

Ejecutar `npm test` en la carpeta del proyecto con Node.js 22 o posterior. No hay que instalar dependencias. Los tests levantan un servidor con puerto disponible y almacenamiento temporal, ejecutan solicitudes HTTP autenticadas y conexiones SSE independientes. No modifican datos existentes.

Resultados del entorno de desarrollo (Node.js 24): 3 pruebas aprobadas.

- Backend / retro: autenticación, restricción por rol, acceso privado, ocultación de tarjetas, votación limitada, compromisos, exportación CSV y cierre/reapertura.
- Backend / poker: privacidad del voto previo a revelación (incluido facilitador), eventos SSE, revelación, consenso, temporizador y recuperación de datos tras reinicio.
- Frontend: renderizado estático de login, dashboard y formularios, retrospectiva, resultados de Poker y escapado HTML de contenido introducido. No equivale a una prueba visual ni interacción real de navegador.

## Aceptación manual en PC Windows

- [ ] `Iniciar-local.bat` abre el servidor y muestra una clave local.
- [ ] Login del facilitador, creación de sala con Squad Communicator/Teller (o ficticio).
- [ ] Invitación copiada a navegador privado/otro navegador. Participante entra con su nombre sin la clave administrativa.
- [ ] Retro: ambos agregan tarjetas. Con escritura privada, cada participante solo ve sus propias tarjetas, y el facilitador ve todas. Cambiar a Discusión y comprobar que aparecen todas.
- [ ] Retro: abrir Votación, aplicar votos desde ambos navegadores, confirmar actualización sin recargar. Registrar un compromiso y marcarlo completado.
- [ ] Poker: crear una sala, agregar historia ficticia, votar desde ambas ventanas. Verificar que el otro usuario ve el indicador de voto pero nunca el valor antes de Revelar.
- [ ] Poker: revelar, verificar promedio/mediana, nueva ronda y registrar estimación final.
- [ ] Temporizador visible en ambos, exportar CSV con datos esperados.
- [ ] Cerrar/reabrir sala; reiniciar servidor y volver al panel; revisar persistencia.
- [ ] Verificar visualización en celular y modo oscuro.
- [ ] Solo si está autorizado: probar desde un segundo PC por LAN, o un dominio HTTPS con proxy de streaming; confirmar sincronización y reconexión. No utilizar datos reales del banco para estas pruebas.

Incidencia del entorno de desarrollo: la máquina de trabajo no tenía instalado el ejecutable requerido del navegador local y el navegador remoto no alcanzaba el servidor de loopback. La verificación visual y los scripts .bat deberán probarse en el equipo Windows de destino.
