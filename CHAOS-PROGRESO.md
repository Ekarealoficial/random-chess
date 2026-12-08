# Actualización Chaos

## Recuperación de la página

Reproduje una pantalla vacía en Chromium en la página pública con un perfil antiguo incompleto, un historial con formato de objeto y la API desconectada. El error de JavaScript al intentar recorrer el historial dejaba la raíz de React vacía. Con almacenamiento limpio, el mismo sitio sí cargaba. El commit 1f9c016 ya había reparado el paréntesis de visual.js.

La reparación valida el almacenamiento antes del primer render, conserva el perfil, ofrece recuperación de errores y actualiza el documento al navegar con conexión. Comprobé el mismo caso en la compilación de producción y el menú mostró los cuatro marcadores de Elo.

Pages publica main desde la raíz. Por eso el paso opcional de despliegue por Actions figura como omitido. El proceso de publicación por rama sí genera un despliegue. Los archivos publicados se regeneran con npm run publish:branch.

## En desarrollo

Motor de Chaos, habilidades, minijuegos, interfaz, bots y servidor para participantes dinámicos. La verificación de estas funciones se registrará conforme termine.
