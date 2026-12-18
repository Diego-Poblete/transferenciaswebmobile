# Pruebas y monitoreo de Transferencias Express

La planilla operativa contiene **Pruebas_Solicitudes** e **Incidentes_WEB**. Los enlaces de prueba abren el resultado guardado con datos ficticios. La simulación usa la lógica de cotización y selección de cuenta del registro real con la configuración del entorno seleccionado.

## Verifica la versión publicada

La web de esta versión muestra **Versión web 2026.12.17.1** en el pie. Para revisar las etapas del seguimiento, abre una vista previa de la hoja de pruebas o la [vista previa de transferencia enviada](https://transferenciaswebmobile.pages.dev/?preview=transferencia-enviada).

### Reseñas de clientes

1. Abre la [portada de demostración](https://transferenciaswebmobile.pages.dev/?preview=acceso) para ver el carrusel con ejemplos identificados. Toca o desliza una tarjeta para pausarlo. Transcurridos cinco segundos sin interacción con el carrusel, se reanuda de forma gradual. Usa **Leer reseñas** para ver los comentarios completos. Puedes simular el envío de una opinión como [remitente](https://transferenciaswebmobile.pages.dev/?preview=transferencia-enviada) o [destinatario](https://transferenciaswebmobile.pages.dev/?preview=resena-destinatario). Estas vistas no escriben en Google Sheets.
2. En un envío real, al llegar a **3 - Transferencia enviada**, abre el seguimiento privado o pulsa **Actualizar estado**. La página visible también comprueba el cierre una vez por minuto hasta 15 veces, sin interrumpir la carga de un archivo. El remitente puede dejar de 1 a 5 estrellas y un comentario de hasta 240 caracteres. Si cierra la ventana, puede usar **Dejar una reseña**.
3. En **Tu experiencia**, pulsa **Crear invitación al destinatario** y luego **Compartir invitación** o **Copiar invitación**. Envía ese enlace exclusivamente a la persona que recibió el dinero. No compartas el enlace de seguimiento. Quien tenga la invitación puede opinar una sola vez, sin ver el envío. El enlace dura siete días y crear otro invalida el enlace manual anterior. El enlace manual y el de WhatsApp permiten una sola opinión en total por destinatario. No se comprueba su identidad.
4. En [Reseñas](https://docs.google.com/spreadsheets/d/1Fe6HYz6u0AYAB7srXBEOiegpqOo1qMZyMzUuiaqJ0P8/edit#gid=2124464403), revisa **E · Comentario**. Si **F · Autoriza publicación** dice **NO**, el comentario se conserva como privado. No edites el consentimiento. Si dice **SI**, comienza en **PENDIENTE**. Comprueba que no contenga nombres, teléfonos, datos bancarios ni información personal. Aplica el mismo criterio a opiniones positivas y negativas.
5. Cambia únicamente **G · Estado** a **PUBLICADA** y vuelve a cargar la portada sin sesión para comprobarla. Elige **OCULTA** para retirarla. La portada consulta hasta 30 entradas publicadas. Cada reseña de cliente muestra el rol, las estrellas y el comentario. Con una sola tarjeta, queda fija. Con dos o más se activa el desplazamiento.

Para otra planilla, **instalarTriggers** prepara la pestaña si falta. La primera opinión también puede crearla. Conserva el encabezado original de B para que las versiones anteriores puedan leer la hoja. En las reseñas nuevas A guarda el día y B una referencia aleatoria `R-…`, independiente del TRF. Las filas anteriores permanecen intactas. La solicitud guarda si cada persona ya opinó para evitar duplicados. La publicación es anónima. El equipo autorizado puede ver los teléfonos necesarios para el envío, y un comentario podría identificar a su autor por lo que escribe. Mantén la planilla restringida.

### Agregar pruebas internas desde la hoja

Abre la pestaña **Reseñas** y escribe en la primera fila vacía debajo de los encabezados. Puedes hacerlo sin crear una transferencia. [Abrir la pestaña Reseñas](https://docs.google.com/spreadsheets/d/1Fe6HYz6u0AYAB7srXBEOiegpqOo1qMZyMzUuiaqJ0P8/edit#gid=2124464403)

| Columna | Qué escribir |
| --- | --- |
| A · Fecha y hora | La fecha de hoy. |
| B · ID Solicitud | Déjala vacía para una entrada manual. |
| C · Participante | `Remitente` o `Destinatario`, según la perspectiva del ejemplo. |
| D · Estrellas | Escribe el número `5` para completar el formato de la hoja. Los ejemplos se muestran sin estrellas. Para una reseña real, escribe la nota que dio la persona, de 1 a 5. |
| E · Comentario | Empieza con `Prueba interna · ` y añade tu propio texto. Hasta 240 caracteres en total. La web muestra el prefijo como etiqueta. Las filas con el prefijo anterior también se muestran como «Prueba interna». |
| F · Autoriza publicación | `SI`. Para una reseña real de otra persona, úsalo solo con su autorización. |
| G · Estado | `PUBLICADA` para mostrarla u `OCULTA` para retirarla. |

En E puedes escribir, por ejemplo, `Prueba interna · Puedes revisar el estado de tu envío desde el celular.` Una opinión auténtica que un cliente te haya enviado por otro canal se puede cargar con las mismas columnas, usando sus palabras y su nota y omitiendo el prefijo de ejemplo.

Después de guardar la fila, recarga la portada. Las reseñas de clientes aparecen primero. Si hay menos de cinco, la web completa los espacios con pruebas internas. Al llegar a cinco reseñas de clientes, los ejemplos dejan de mostrarse automáticamente. Solo las reseñas de clientes cuentan para el promedio y el total mostrado. Cada cambio de filas se refleja al recargar.

### Ver reseñas durante el formulario

Con la web **2026.12.17.1** publicada, una tarjeta al azar de **Reseñas** aparece desde la derecha unos cuatro segundos después de comenzar el formulario, tanto para invitados como para usuarios con sesión iniciada. Se muestra una vez al iniciar y dura siete segundos. Si hay un diálogo, un teclado móvil abierto o las reseñas siguen cargando, el aviso espera hasta que el formulario esté disponible.

Para comprobarla rápido, abre la vista previa del primer paso y espera unos dos segundos. Esta vista usa datos ficticios. [Abrir vista previa del formulario](https://transferenciaswebmobile.pages.dev/?preview=remitente)

El archivo local `docs/animations-preview.html` conserva las opciones **Reseña desde la derecha** y **Reseña desde arriba**. En **Quién está usando la app** puedes alternar entre invitado y sesión iniciada.

### Activar las invitaciones por WhatsApp al terminar

1. En n8n crea **otro flujo**. En el menú de tres puntos elige **Import from File** y abre [scripts/n8n-resenas.json](scripts/n8n-resenas.json). Conserva activo el flujo anterior de solicitudes.
2. En el nodo **1. Recibir invitación** selecciona una credencial **Header Auth**. Usa `x-webhook-secret` como nombre de cabecera y el valor actual de `N8N_WEBHOOK_SECRET` como valor. En el nodo **3. Enviar por WhatsApp** elige otra credencial **Header Auth** con nombre de cabecera `apikey` y la clave de Evolution API. En el servidor AWS actual, usa `http://evolution:8080/message/sendText/transferencias-op`. Es la misma dirección interna que usa el flujo de solicitudes. Guarda y publica. Para cambiar el texto edita **2. Preparar invitación**. No guardes secretos en el JSON.
3. En la planilla, entra en **Extensiones → Apps Script**. Sustituye el contenido de `Code.gs` por [Code.gs](Code.gs) completo. Guarda. En **Activadores** comprueba que están `onEditInstallable` y `procesarNotificacionesWhatsapp` cada minuto. Ejecuta `instalarTriggers` solo si faltan. En **Implementar → Gestionar implementaciones** selecciona la aplicación web existente, el lápiz, **Nueva versión** y **Implementar**. Conserva el mismo enlace /exec.
4. Publica la web desde la tarea habitual de VS Code. Comprueba la versión **2026.12.12.3** en el pie. Para activar los envíos, en **Configuración del proyecto → Propiedades del script** agrega `N8N_REVIEWS_WEBHOOK_URL` con la URL de producción del nuevo nodo 1. Con el servidor actual es `https://n8n.18-191-15-189.sslip.io/webhook/transferencias-resenas`. Debe ser el mismo servidor del webhook inicial. Conserva `N8N_WEBHOOK_URL` y `N8N_WEBHOOK_SECRET`. Ejecuta `diagnosticarWhatsApp` y comprueba `resenasConfiguradas` y `activadorInstalado` en `true`. El diagnóstico comprueba configuración local, sin enviar nada. Requiere modo oficial activo con `TRANSFERENCIAS_OFFICIAL_FROM_UTC`. Recarga la web para ver el campo opcional en **Destinatario**.
5. En una operación nueva con dos números autorizados, escribe el WhatsApp del destinatario, marca el permiso y revisa ambos números. Sin ese dato solo se invita al remitente. Tras verificar que se realizó el envío, marca **3 - Transferencia OK** en C. Espera al siguiente ciclo del activador. No cierres una operación pendiente para probar. Las vistas previas y las cuentas de muestra no envían mensajes. No se recuperan solicitudes anteriores a la activación.

Cada persona recibe una invitación de siete días para su rol, sin código de solicitud ni acceso a montos, cuentas o comprobantes. Si ya opinó, se omite el aviso. Comprueba que el segundo uso del enlace no vuelve a guardar una opinión y que una opinión privada no aparece en la portada.

Para diagnosticar, consulta la **nota de la columna A** de la operación, sin compartirla. En `reviewOutreach`, `sender` corresponde al remitente y `recipient` al destinatario. `pending` espera turno, `sending` indica un intento iniciado, `accepted` indica aceptación de Evolution, `skipped` significa omitido y `check` requiere comprobar el chat antes de cualquier acción manual. La aceptación no garantiza recepción. Ante una respuesta incierta se evita reenviar automáticamente. El WhatsApp opcional se borra de la nota al tomar el intento y no se guarda en la agenda. Si el envío no se cierra, permanece en la solicitud. Elimina solo `N8N_REVIEWS_WEBHOOK_URL` para desactivar las nuevas invitaciones y pausar las pendientes. Al reactivar, las pendientes de menos de siete días pueden enviarse.

### Cambia las cuentas de pago y la comisión

Edita las reglas de **Cuentas_Pago** y la fila **COMISION** de **Configuracion** directamente en Google Sheets. Los cambios se aplican a las solicitudes nuevas sin volver a publicar ni ejecutar activadores. Las solicitudes registradas conservan la cuenta y la comisión de su orden original. El porcentaje aplicado se guarda en **Solicitudes → AE · Comisión %**. Conserva los encabezados y revisa el total de una nueva cotización tras cambiar el porcentaje.

### Cuando haya cambios de API

1. En **Base de Datos Transferencias**, abre **Extensiones → Apps Script**. Reemplaza el contenido con el [Code.gs](Code.gs) de esta versión y guarda.
2. Ejecuta **instalarTriggers** desde la cuenta administradora. Regresa a la planilla y recarga. Comprueba que aparece el menú **Pruebas Express**.
3. En Apps Script, ve a **Implementar → Administrar implementaciones → Editar → Nueva versión → Implementar**. Conserva el mismo `/exec`.
4. Abre el `/exec?health=1`. La respuesta esperada incluye `ok: true`, `version: "2026.12.12.1"` y las comprobaciones `solicitudes`, `configuracion`, `pruebas`, `demo` e `incidentes` en `true`. El valor `pilotActive` indica si está activado el piloto.
5. Ejecuta las filas de prueba después de activar la API. [Implementaciones de Apps Script](https://developers.google.com/apps-script/concepts/deployments)

## Activa las notificaciones automáticas de WhatsApp con n8n

1. En **Base de Datos Transferencias → Extensiones → Apps Script → Configuración del proyecto → Propiedades del script**, agrega `N8N_WEBHOOK_URL` con `https://n8n.18-191-15-189.sslip.io/webhook/transferencias-solicitud` (sin `/` al final). Agrega `N8N_WEBHOOK_SECRET` con el mismo secreto que valida el flujo de n8n. Guarda las dos propiedades. No escribas el secreto en `Code.gs`, `app.js`, GitHub ni Cloudflare Pages: este envío ocurre exclusivamente en Apps Script. La URL pública del editor de n8n puede responder correctamente y, aun así, el webhook de producción no estar publicado; comprueba el flujo en **Executions**.
2. Pega el [Code.gs](Code.gs) actualizado en Apps Script y guarda. Ejecuta **instalarTriggers** una vez. En el panel **Activadores** confirma que existe `procesarNotificacionesWhatsapp` con activador de tiempo cada minuto. Autoriza el acceso externo si Google lo solicita. Publica una **Nueva versión** de la implementación web existente y comprueba `/exec?health=1` con `version: "2026.12.10.3"`.
   Antes de crear otra solicitud, selecciona **diagnosticarWhatsApp** en el menú de funciones del editor y pulsa **Ejecutar**. En **Registro de ejecución** deben figurar `urlConfigurada`, `urlValida`, `urlCoincideConLaActual`, `secretoConfigurado`, `activadorInstalado` y `listoParaEnviar` en `true`. No se muestra el secreto. Si `urlPareceCopiadaComoEnlace` está en `true`, pega solo la URL en texto plano, sin corchetes ni paréntesis. Si `urlCoincideConLaActual` es `false`, revisa que la ruta completa termine en `/webhook/transferencias-solicitud`. Si `secretoConfigurado` es `false` pese a verse en pantalla, confirma que abriste Apps Script desde **esta misma planilla** y que guardaste las propiedades.
3. Desde la web de Cloudflare crea **una solicitud de prueba con un WhatsApp que controles**. Confirma que la nueva fila aparezca en **Solicitudes** y que el cliente pase a seguimiento. El activador enviará a n8n el evento `SOLICITUD_CREADA`, el WhatsApp del cliente con prefijo internacional sin `+`, el número fijo del operador `584147735640`, los montos y la cuenta asignada. Si no hay cuenta, `cuentaPago` será un texto vacío. El enlace de seguimiento usa `?id=TRF-...#comprobante=...`, que es la ruta privada que acepta esta web; `/seguimiento/TRF-...` no está implementada.
4. Revisa **Apps Script → Ejecuciones → procesarNotificacionesWhatsapp**. `N8N_WEBHOOK_ACCEPTED` significa que el webhook devolvió HTTP 2xx; comprueba en **n8n → Executions** que sus nodos enviaron los dos mensajes y en ambos teléfonos que llegaron. Una respuesta 2xx por sí sola no confirma la entrega de WhatsApp. El Webhook de n8n debe responder pronto, antes de las pausas y envíos de WhatsApp. Para rechazar un secreto incorrecto usa preferentemente **Header Auth** en el nodo Webhook; si validas el secreto o el evento con un nodo `IF`, conecta la rama rechazada a **Respond to Webhook** con un código distinto de 2xx. Si devuelve 200 en esa rama, Apps Script no puede distinguir el rechazo. [Webhook y autenticación de n8n](https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.webhook/) · [Respond to Webhook](https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.respondtowebhook/)
5. Si falla la llamada, consulta **Incidentes_WEB** y **Ejecuciones**. La solicitud permanece guardada y el cliente no espera al webhook. Apps Script corta cada petición a los 8 segundos y reintenta en un activador posterior con pausas crecientes, hasta una hora entre reintentos. Cuando n8n acepta el evento, la nota de la celda A deja de guardar el token temporal del enlace privado. Evita reenviar manualmente el mismo ID desde n8n sin comprobar si ya se envió: un timeout puede ocurrir después de que n8n haya recibido el evento.

**Inicio sin reenvíos antiguos.** El primer envío automático comienza con solicitudes creadas desde el **3 de diciembre de 2026 a las 17:55:41 (Chile)**. El corte está en `N8N_NOTIFICATION.CUTOVER_AT_UTC` de `Code.gs` (`2026-12-03T20:55:41.000Z`). El activador marca como `skipped` cualquier aviso pendiente de una solicitud anterior y no lo envía a n8n. La solicitud `TRF-20261203-7028`, que estaba pendiente, ya quedó cancelada en la nota de `Solicitudes!A29`. Esta regla no afecta los correos ni los enlaces manuales de WhatsApp de la hoja. Para probar el flujo, crea una solicitud **nueva** tras publicar la versión de Apps Script; no vuelvas a poner avisos antiguos en `pending` ni ejecutes manualmente su payload en n8n.

El flujo de n8n debe evitar duplicados por `id`: si una respuesta se pierde después de iniciar el flujo, el reintento legítimo puede volver a entregar `SOLICITUD_CREADA`. Mantén restringido el acceso a las ejecuciones de n8n, que contienen datos del cliente y el enlace privado de seguimiento. [Propiedades del script](https://developers.google.com/apps-script/reference/properties/properties-service) · [Tiempo máximo de UrlFetchApp](https://developers.google.com/apps-script/reference/url-fetch/url-fetch-app) · [Activadores programados](https://developers.google.com/apps-script/guides/triggers/installable)

## Mensajes oficiales en producción

La propiedad del script `TRANSFERENCIAS_OFFICIAL_FROM_UTC` guarda el inicio del modo oficial en formato UTC `AAAA-MM-DDTHH:mm:ssZ`. La API debe indicar `officialNotices: true` en `/exec?health=1`. Desde el corte, los correos y enlaces manuales nuevos usan las plantillas oficiales. El activador omite los WhatsApp pendientes de solicitudes anteriores al corte. Los mensajes y enlaces ya generados conservan su texto.

**WhatsApp automático.** En el nodo **3. Armar Mensajes WhatsApp** del flujo publicado, actualiza solo `mensaje_cliente` y `mensaje_operador` con los bloques de esta guía cuando llegue el corte. Conserva los nodos de autenticación, los destinos y las credenciales del flujo alojado. El mensaje al cliente toma el total, el importe de destino y los datos de `operacion.cuentaPago`. Esa cuenta es la misma copia guardada al registrar la orden y mostrada en el seguimiento. Si no se asignó una cuenta, el mensaje pide confirmar las instrucciones con el operador antes de transferir.

**Voucher de cierre.** Con AH cargada al cerrar, el aviso puede llevar un botón al seguimiento privado para descargar el PDF. Si el monto se carga después, el aviso de disponibilidad se envía al remitente. El enlace dura 24 horas. Cuando se usa copia al destinatario, el correo compartido lleva la ruta de recuperación y el remitente recibe el enlace privado aparte.

### Actualiza los textos en el flujo de n8n

1. Abre el flujo publicado para `transferencias-solicitud` y edita **3. Armar Mensajes WhatsApp**.
2. En **Expression**, cambia `mensaje_cliente` y `mensaje_operador` por los bloques de abajo. Si el editor ya muestra el envoltorio `{{ ... }}`, pega solo la expresión interior. Los destinos, el webhook y sus credenciales se conservan.
3. Pulsa **Publish** cuando estén verificados los datos de cobro y se haya coordinado el corte oficial. Confirma la ejecución en **Executions** después de una solicitud nueva de prueba que controles.

**`mensaje_cliente`**

```js
{{ (() => {
  const { id, cliente, operacion } = $json.body;
  const nombre = String(cliente.nombre || '').trim().split(/\s+/)[0] || 'cliente';
  const cuenta = String(operacion.cuentaPago || '').trim();
  return [
    'Hola ' + nombre + '. Recibimos tu solicitud en Transferencias Express.',
    'Código: ' + id,
    'Total a pagar: ' + operacion.totalDepositar,
    'El destinatario recibe: ' + operacion.montoRecibe,
    ...(operacion.totalDepositar !== operacion.montoEnvio ? ['Incluye el cargo por servicio de transferencia.'] : []),
    '',
    cuenta ? 'Datos para realizar tu pago:\n' + cuenta : 'Confirma los datos de pago con nuestro operador antes de transferir.',
    '',
    'Consulta tu solicitud y sube el comprobante en tu enlace privado:',
    operacion.trackingUrl
  ].join('\n');
})() }}
```

**`mensaje_operador`**

```js
{{ (() => {
  const { id, cliente, operacion } = $json.body;
  return [
    'Transferencias Express · Nueva solicitud ' + id,
    'Cliente: ' + cliente.nombre + ' (+' + String(cliente.whatsapp || '').replace(/\D/g, '') + ')',
    'Total a pagar: ' + operacion.totalDepositar,
    'El destinatario recibe: ' + operacion.montoRecibe,
    '',
    operacion.cuentaPago || 'Sin cuenta automática. Coordinar con el cliente antes del pago.'
  ].join('\n');
})() }}
```

### Comprueba que n8n usa la solicitud real

1. Copia el código `TRF-...` que aparece en la pantalla de seguimiento o en **Solicitudes → A**. El backend envía al webhook `body.id` con ese código, `body.cliente.nombre` y `body.cliente.whatsapp` desde la misma fila; los montos y la cuenta asignada van en `body.operacion`. No envía códigos `TEST-...`.
2. En n8n abre el **flujo publicado → Executions** y elige la ejecución automática iniciada después de registrar esa solicitud. Abre **1. Recibir Solicitud (Webhook) → Output → JSON**. Confirma que `body.id` coincide con `TRF-...` y que `body.cliente.whatsapp` es el teléfono que escribió el cliente, con prefijo de país y sin `+`.
3. En esa misma ejecución abre **3. Armar Mensajes WhatsApp**. `cliente_whatsapp` debe coincidir con `body.cliente.whatsapp`; `mensaje_cliente` y `mensaje_operador` deben incluir el mismo `TRF-...`. Las expresiones correctas están en los campos de ese nodo en el archivo local `transferencias-bot/n8n-whatsapp-workflow.json`. El número `operador_whatsapp` es un **destinatario distinto** para el aviso interno; no es el número desde el cual se envía WhatsApp. El remitente real es la cuenta vinculada a la instancia `transferencias-op` de Evolution API.
4. Si el primer nodo muestra `TEST-1001`, `executionMode: production` y un `user-agent` de **PowerShell**, alguien hizo un `POST` de prueba a la **URL de producción** con ese JSON. El Webhook muestra el cuerpo que recibió; no lo genera ni lo fija. `production` identifica la URL utilizada, no el origen del cliente. Para verificar una solicitud de la web usa **Executions** y busca su código `TRF-...`. Si no aparece ninguna ejecución con ese código, corrige `N8N_WEBHOOK_URL` y `N8N_WEBHOOK_SECRET` en **Apps Script → Configuración del proyecto → Propiedades del script**. El incidente `N8N_CONFIG_ERROR` significa que Apps Script todavía no ha enviado el webhook.
5. Para evitar que pruebas como `TEST-1001` envíen WhatsApp, abre el nodo **2. Validar Secreto y Evento** del flujo de n8n. Añade una tercera condición unida por **AND**: valor izquierdo en modo expresión `{{ String($json.body.id || '') }}`, operación **String → matches regex**, valor derecho `^TRF-[0-9]{8}-[0-9]{4}$`. Conserva las condiciones del secreto y `SOLICITUD_CREADA`; solo la rama **true** debe conectarse a los nodos de envío. Guarda y publica el flujo. Esta condición rechaza códigos `TEST-...` en nuevos intentos; no altera mensajes ya enviados.

Si usas el JSON corregido exportado de n8n, esa validación ya viene incluida, además de la validación de los dos teléfonos. El archivo tiene **9 nodos**: el Webhook, la validación, una respuesta `202` para solicitudes válidas, una respuesta `403` para solicitudes inválidas, el armado de mensajes, las dos pausas y los dos envíos. `operador_whatsapp` se toma de `body.operador.whatsapp` y `cliente_whatsapp` de `body.cliente.whatsapp`; ninguno está escrito como número fijo dentro de n8n. La respuesta `202` confirma que n8n aceptó el trabajo **antes** de enviar los WhatsApp, así que comprueba la entrega en **Executions** y en los teléfonos.

Para importar el JSON corregido en n8n: primero exporta una copia del flujo activo desde su menú; luego importa el archivo corregido y verifica que se ven los 9 nodos, ambas ramas del nodo 2 y las URL de Evolution de los nodos 5 y 7. Guarda y publica el flujo actualizado. Si la importación crea **otro** flujo, deja publicado solo uno con la ruta `transferencias-solicitud`: desactiva el anterior antes de publicar el nuevo. En **Apps Script → Propiedades del script**, conserva la URL HTTPS del webhook de producción y el mismo secreto que valida el nodo 2. No hace falta modificar `app.js` ni publicar la web para cambiar este flujo.

[Ejecuciones manuales y de producción de n8n](https://docs.n8n.io/build/understand-workflows/understand-executions/types-of-executions) · [Datos de prueba fijados en n8n](https://docs.n8n.io/build/work-with-data/pin-and-mock-data)

### Envía avisos internos a teléfonos personales

**Avisos_WhatsApp** controla los destinos del aviso interno. Cada fila tiene un teléfono. En **D · WhatsApp destino**, escribe el número personal con indicativo internacional. Debe ser distinto del número desde el que envía la instancia de Evolution API. Completa las condiciones de la fila y cambia **A · Activa** de `NO` a `SI`.

- **B · Prioridad** admite enteros desde 1. El número más bajo gana. Usa la misma prioridad para enviar a varios teléfonos cuando coincidan y una prioridad mayor para una regla general.
- **E a G** permiten filtrar por moneda de origen, moneda de destino o medio de pago. Usa `TODAS` para cualquier moneda y deja vacío el medio si aplica a todos.
- **H a J** comparan el **total a pagar**, con el cargo incluido. `MONEDA_ORIGEN` usa la moneda enviada y `USD_EQUIV` usa el equivalente en dólares guardado al cotizar. Los dos límites se incluyen. Mínimo vacío equivale a cero y máximo vacío deja el tramo abierto.
- **K a M** definen el turno en horario de Caracas. Para oficina, usa prioridad `1`, días `LUN,MAR,MIE,JUE,VIE` y horas `09:00` a `18:00`. Para el resto de la semana, usa prioridad `99` con los días y las horas vacíos. El primer límite se incluye y el fin se excluye. Un turno `VIE` de `22:00` a `06:00` termina el sábado a las 06:00. Si cambias los horarios, se evalúan con la hora de creación de cada solicitud.
- Los turnos y la coincidencia entre el cliente y un destinatario interno requieren Apps Script `2026.12.11.3` y la rama publicada de n8n. Las reglas se leen antes del primer intento y conservan sus destinatarios si Apps Script reintenta. La prueba de cuentas de muestra queda fuera de los avisos internos. En el formulario normal, un mismo teléfono puede recibir la confirmación como cliente y el aviso interno si su fila está activa. El número corporativo emisor queda excluido de los avisos internos.

**Configura n8n una vez**

1. Exporta la versión publicada del flujo **Transferencias Express - Nueva Solicitud WhatsApp**. Mantén la ruta del webhook y la rama que envía al cliente.
2. Añade un nodo **Code** llamado **Preparar avisos internos** en modo **Run Once for All Items** y pega [n8n-avisos-operador.js](scripts/n8n-avisos-operador.js). Conéctalo a la salida de **Confirmar recepción del webhook**, en paralelo a la notificación al cliente. Esa salida conserva el evento original.
3. Conecta **Preparar avisos internos → Pausa entre envíos → Avisar al Operador Principal**. Retira el enlace del envío al cliente a esa pausa. El nodo de aviso conserva URL, instancia y autenticación. En **JSON Body → Expression**, usa `{{ JSON.stringify($json) }}`. Configura ambos nodos HTTP con **On Error → Continue (using error output)** para poder revisar sus errores por separado en la ejecución. Puedes configurar **Batch Items = 1** y **Batch Interval = 2000 ms** en el nodo de aviso si activas varios teléfonos.
4. Conserva el activador existente de Apps Script, **procesarNotificacionesWhatsapp**. Comprueba que `/exec?health=1` muestre `2026.12.11.3` o una versión posterior. Si aún muestra una versión anterior, publica una nueva versión de la implementación existente. Publica el flujo actualizado de n8n.
5. Activa primero una regla para un número que controles. En la próxima solicitud controlada verifica el código en **n8n → Executions** y la notificación en el teléfono personal. La aceptación HTTP del webhook y el sonido del dispositivo se comprueban por separado.

Cuando la integración esté activa, cambia los teléfonos y condiciones directamente en Sheets. Cada aviso contiene únicamente la marca y el código. Solo se envía una vez por teléfono dentro de cada ejecución de n8n. Si un problema de red hace que Apps Script reentregue el evento, la regla de deduplicación por solicitud en n8n sigue siendo necesaria.

## Dominio propio y preparación de campañas

1. Registra el dominio elegido a nombre de la empresa. En **Cloudflare → Workers & Pages → transferenciaswebmobile → Custom domains**, agrega `www.transferenciasexpress.com` o el nombre definitivo. Agrega primero el dominio al proyecto y sigue las instrucciones DNS de Cloudflare. Conecta también el dominio raíz y redirígelo a la dirección oficial. Espera a que el dominio y el certificado aparezcan activos. [Dominios de Pages](https://developers.cloudflare.com/pages/configuration/custom-domains/) · [Certificados HTTPS](https://developers.cloudflare.com/ssl/edge-certificates/universal-ssl/)
2. En **Supabase → Auth → URL Configuration**, cambia **Site URL** y autoriza las rutas de entrada y recuperación del dominio nuevo. Cambia `CONFIG.PUBLIC_URL` en `Code.gs` para los enlaces de WhatsApp y correo. Comprueba el registro, la recuperación, el seguimiento privado, los comprobantes y el voucher. Configura la redirección del dominio anterior con ruta y parámetros conservados y prueba los enlaces privados que ya se enviaron, incluido el fragmento `#comprobante`. Los borradores y sesiones guardados en el navegador pertenecen al dominio donde se crearon. [Redirecciones de Supabase](https://supabase.com/docs/guides/auth/redirect-urls) · [Redirección de Pages](https://developers.cloudflare.com/pages/how-to/redirect-to-custom-domain/)
3. Publica una página de destino con cotización accesible, identidad comercial, domicilio físico, soporte, privacidad y términos del servicio. Muestra los cargos aplicables de forma visible antes de pedir datos, junto con la tasa, el total y lo que recibirá el destinatario. Mantén el seguimiento privado y revisa que los eventos publicitarios omitan teléfonos, documentos, datos bancarios, comprobantes y enlaces privados. [Avisos exigidos por Google Ads](https://support.google.com/adspolicy/answer/15187149?hl=es-419) · [Requisitos del destino de Google Ads](https://support.google.com/adspolicy/answer/6368661?hl=es)
4. Confirma con el equipo responsable los países habilitados y los registros o autorizaciones de remesas que correspondan. Completa las verificaciones que pidan Google Ads y Meta para el país segmentado y selecciona la categoría especial en Meta cuando corresponda. Usa la URL oficial en los anuncios y verifica desde móvil que la página abre con HTTPS y presenta las mismas condiciones que el anuncio. [Verificación financiera por ubicación de Google](https://support.google.com/adspolicy/answer/12390454?hl=es) · [Revisión de anuncios de Meta](https://business-auth.facebook.com/business/ads/review-policy-guidelines) · [Sujetos obligados en Chile](https://www.uaf.cl/es-cl/sujetos-obligados/sector-privado/quienes-deben-reportar)

## Ejecuta solicitudes ficticias

1. En **Pruebas_Solicitudes**, copia una fila de ejemplo. Completa **Caso**, **Origen**, **Destino**, **Monto** y **Medio de pago**. Usa códigos de país como `CL`, `US` o `VE` y el nombre del medio tal como está en la configuración del entorno elegido.
2. Si quieres revisar la validación de Venezuela, completa **Recepción VE**, **Banco VE** y **Cuenta o teléfono de prueba**. Con esos campos vacíos, el simulador elige una cuenta ficticia válida. Para provocar un error, escribe un número incompleto como `123`.
3. En **Esperado** puedes escribir el ID de una regla o `SIN_CUENTA`, `MEDIO_NO_OFRECIDO` o `INVALID_REQUEST`. Déjalo vacío para observar el resultado.
4. Marca **Ejecutar** en las filas que quieres repetir y elige **Pruebas Express → Ejecutar filas marcadas**. Puedes correr hasta 25 por vez. El simulador completa de **K** a **R** con el código PRB, la comparación, el resultado, los montos, el detalle, el enlace y la fecha.
5. Abre **Vista previa** para revisar el resultado de esa ejecución. En DEMO se ven el medio, la regla, el importe evaluado, el tramo y la prioridad. La tarjeta muestra un identificador distinto para cada regla ficticia. Si el caso queda sin cuenta o es rechazado, el resumen indica el resultado. En OPERATIVO, consulta el ID y el tramo en **Resultado** y **Detalle** de Sheets. El enlace público muestra datos ficticios y omite información bancaria operativa.

Para comparar dos tramos, abre los enlaces de **99.99 USD** y **100 USD** del bloque DEMO. El primero indica `DEMO-USD-BAJO` y el segundo `DEMO-USD-ALTO` con su límite visible. El enlace conserva los datos de esa ejecución. Si cambias un límite o una prioridad, vuelve a ejecutar la fila para generar un enlace actualizado.

En **S · Entorno**, elige **DEMO** para usar `Configuracion_Pruebas` y `Cuentas_Pago_Pruebas`. Las reglas y tasas ficticias permiten repetir los ejercicios con resultados estables. Para agregar un escenario nuevo, edita esas dos pestañas y agrega una fila de prueba con el ID esperado. Usa el prefijo `DEMO-` para las cuentas de muestra. **OPERATIVO**, o S vacía, evalúa `Configuracion` y `Cuentas_Pago` vigentes.

La ejecución escribe los resultados en la hoja de pruebas. No registra una operación, envía correos, sube documentos ni cambia estados. Los editores de la planilla operativa ya tienen acceso a las otras pestañas del archivo. Para colaboradores externos, prepara un entorno de pruebas independiente con reglas ficticias.

### Casos para cada cambio

| Condición | Prueba | Resultado que debes comparar |
| --- | --- | --- |
| Límite | Un monto debajo, uno en el límite y uno arriba | ID de cuenta según el tramo |
| Medio | Mismo monto con cada método habilitado para ese país | ID de cada regla o `MEDIO_NO_OFRECIDO` |
| Prioridades | Dos reglas vigentes que acepten el mismo caso | Gana el número de prioridad más bajo |
| Venezuela | Cuenta de 20 dígitos y una con prefijo incorrecto o teléfono inválido | La válida se cotiza. La inválida da `INVALID_REQUEST` |
| Sin cuenta | Importe o medio sin una regla coincidente | `SIN_CUENTA` y vista de seguimiento sin datos bancarios |

## Columnas AA–AI de Solicitudes

Estas columnas complementan los datos de la solicitud. **No son pasos adicionales del cliente** ni se deben borrar, porque el backend las usa para el seguimiento, la comisión y el voucher.
La lista desplegable de nombres de operadores debe aparecer **solo en AA**. AB–AI son campos de texto o importes; si muestran `Ángel Gago` como opción, vuelve a ejecutar `instalarTriggers()` con la versión actual de `Code.gs` para quitar esa validación errónea sin borrar los valores.

| Columna | Encabezado | Quién la completa y para qué sirve |
| --- | --- | --- |
| AA | Operador a cargo | El equipo elige un nombre del desplegable vinculado a `Operadores`. El contacto de WhatsApp en el seguimiento utiliza ese operador; si AA está vacía, usa el marcado como `Principal`. Actualmente el único operador es Ángel Gago. |
| AB | Nacionalidad | La web guarda aquí la nacionalidad que indicó el remitente. |
| AC | Titular del medio de pago | La web guarda el nombre de quien hará el pago desde la cuenta de origen. |
| AD | Correo del medio de pago | La web guarda el correo asociado a ese medio de pago. |
| AE | Comisión % | Apps Script guarda el porcentaje aplicado cuando se creó la solicitud. La regla vigente se define en `Configuracion`, fila `COMISION`; cambiar AE después no recalcula la orden. |
| AF | Monto comisión | Apps Script guarda la comisión calculada en la moneda de origen. |
| AG | Total a depositar | Apps Script guarda el monto enviado más la comisión, en moneda de origen. Es el importe indicado para pagar. |
| AH | Monto final transferido | El operador puede anotar el importe realmente enviado al destinatario, como número en la moneda de destino. No bloquea el cambio de estado; se necesita para generar el voucher. |
| AI | Referencia de envío | El operador puede anotar el número o código de la transferencia de salida. Aparece en el voucher si se completó AH. |

## Cambia el estado de una solicitud

1. En la pestaña **Solicitudes**, busca el código `TRF-...` en la **columna A** y quédate en esa fila.
2. En la **columna C**, selecciona manualmente `1 - Solicitud OK`, `2 - Pago OK` o `3 - Transferencia OK`. El sistema conserva la etapa elegida; no exige pasar antes por otra etapa ni rellenar AH. Marca `3 - Transferencia OK` solamente cuando el envío a destino se haya realizado: ese cambio avisa al cliente por correo.
3. Si conoces el importe realmente transferido, escríbelo en **AH: Monto final transferido** como número en la moneda de destino, sin sigla ni símbolo. Puedes hacerlo antes o después de marcar el estado 3. Por ejemplo, `250000` para 250.000 VES.
4. Actualiza el enlace privado de seguimiento y verifica que muestre la etapa seleccionada. El voucher de dos páginas aparece cuando la solicitud está en estado 3 y AH contiene un importe válido. Si AH se completa después, se actualiza el enlace manual de la columna E y se avisa una vez al remitente de que puede descargar el voucher.
5. Si la edición de C no se conserva, revisa la validación o protección de la celda y **Apps Script → Ejecuciones → onEditInstallable**. El activador actualizado ya no revierte el estado por faltar AH o por no haber seleccionado antes el estado 2.

## Prueba las cuentas USD con Ángel

En **Pruebas_Solicitudes → filas 8 a 10**, la columna **Q · Vista previa** muestra tres ejecuciones DEMO que pasaron. Puedes abrirlas directamente desde estas direcciones:

- [99,99 USD · DEMO-USD-BAJO](https://transferenciaswebmobile.pages.dev/?preview=cuenta-pago&prueba=PRB-C0E19FE48324&origen=USD&destino=VES&entorno=DEMO&res=ASIGNADA&medio=banco&estado=OK&envia=99.99&recibe=999.9&usd=99.99&esperado=DEMO-USD-BAJO&regla=DEMO-USD-BAJO&base=USD_EQUIV&min=0&prioridad=10&max=99.99)
- [100 USD · DEMO-USD-ALTO](https://transferenciaswebmobile.pages.dev/?preview=cuenta-pago&prueba=PRB-558EA8587947&origen=USD&destino=VES&entorno=DEMO&res=ASIGNADA&medio=banco&estado=OK&envia=100&recibe=1000&usd=100&esperado=DEMO-USD-ALTO&regla=DEMO-USD-ALTO&base=USD_EQUIV&min=100&prioridad=10)
- [100,01 USD · DEMO-USD-ALTO](https://transferenciaswebmobile.pages.dev/?preview=cuenta-pago&prueba=PRB-BD2543EAE16C&origen=USD&destino=VES&entorno=DEMO&res=ASIGNADA&medio=banco&estado=OK&envia=100.01&recibe=1000.1&usd=100.01&esperado=DEMO-USD-ALTO&regla=DEMO-USD-ALTO&base=USD_EQUIV&min=100&prioridad=10)

Las vistas muestran cuentas ficticias e importes ilustrativos. Las reglas DEMO se encuentran en **Cuentas_Pago_Pruebas**. Si las pestañas están ocultas, puedes abrir **Ver → Hojas ocultas**. Para repetir, marca la columna B de las filas elegidas y usa **Pruebas Express → Ejecutar filas marcadas**. El resultado se guarda en la planilla de QA y la columna Q vuelve a abrir la pantalla.

### Prueba por el formulario con las cuentas de muestra de la hoja

Abre [Prueba de cuentas de pago](https://transferenciaswebmobile.pages.dev/?prueba_pago=1) después de publicar la web `2026.12.10.4` y Apps Script `2026.12.10.3`. Ingresa un teléfono que controles, selecciona USD y Transferencia bancaria y confirma el formulario. La solicitud lleva una marca de PRUEBA en la planilla, el seguimiento y el bloque de cuenta de WhatsApp. Usa la pantalla para verificar la asignación y evita realizar pagos. En este ensayo se desactivan los comprobantes y el cierre operativo.

El tramo se calcula según el **total a pagar**, con el cargo vigente si corresponde. Prueba un total inferior a 100 USD y otro de 100 USD o más. `CTA-01` cubre 0 a 99,99 USD y `CTA-02` empieza en 100 USD. Por ejemplo, con un cargo del 13 %, enviar 80 USD da un total de 90,40 USD y enviar 100 USD da un total de 113,00 USD. En el registro de `diagnosticarCuentasPagoUSD`, busca `reglaMuestra: "CTA-01"` para 99,99 USD y `reglaMuestra: "CTA-02"` para 100 USD, en el medio **Transferencia bancaria**. El formulario de ensayo usa las dos filas de ejemplo.

### Carga y verifica las cuentas operativas

1. En **Cuentas_Pago**, reemplaza los datos de muestra de las filas **2 y 3** por los datos de cobro verificados. Para cobros en USD, usa `USD` en D, `USD_EQUIV` en E, 0–99.99 en F/G para el tramo bajo y 100 con G vacía para el tramo alto. Revisa Banco, titular, número o llave y documento. Activa las filas verificadas con `SI` en B. Para Zelle, la regla debe indicar `Zelle` en P, y el medio debe estar habilitado en **Configuracion**.
2. Abre **Extensiones → Apps Script**, elige `diagnosticarCuentasPagoUSD` junto al botón **Ejecutar** y pulsa **Ejecutar**. En **Registro de ejecución** busca `cuentaAsignada: true` para 99,99, 100, 100,01 y 200 USD, según el medio. Son importes totales a pagar.
3. Para una orden anterior en USD sin cuenta, Ángel debe confirmar primero que el cliente aún no ha pagado ni recibido instrucciones. Selecciona una celda de esa fila y ejecuta `asignarCuentaPagoUsdAFilaActiva`. Actualiza el seguimiento. El procedimiento conserva los importes registrados y los avisos ya enviados.

### Actualiza Apps Script

1. En la planilla, abre **Extensiones → Apps Script → Editor → Code.gs**. Reemplaza su contenido con el [Code.gs del proyecto](Code.gs) y guarda. Deja los demás archivos, las propiedades y los activadores existentes en sus lugares.
2. Escoge `diagnosticarCuentasPagoUSD` en el desplegable de funciones para probar el editor. Si no aparece, comprueba que guardaste el nuevo archivo y que la primera constante indica `2026.12.10.3`.
3. Pulsa **Implementar → Administrar implementaciones → aplicación web existente → Editar → Nueva versión → Implementar**. Así la URL pública sigue siendo la misma.
4. Abre la URL `/exec?health=1`. Debe indicar `version: "2026.12.10.3"` y `ok: true`.

## Lee y atiende los incidentes

| Código | Qué indica | Primera revisión |
| --- | --- | --- |
| `JS_ERROR` | Fallo de JavaScript detectado en el navegador | Reproduce la pantalla con la versión anotada en móvil y desktop |
| `CONFIG_ERROR` o `RATE_FALLBACK` | Fallo de configuración o uso de una tasa de respaldo | Revisa `?health=1`, `?config=1` y el proveedor |
| `REGISTER_ERROR`, `TRACKING_ERROR`, `RECEIPT_ERROR` | Una operación web no obtuvo una respuesta válida | Consulta **Ejecuciones** de Apps Script para el mismo momento. Conserva el reintento de la misma solicitud si el registro quedó pendiente |
| `REGISTER_SLOW`, `TRACKING_SLOW`, `RECEIPT_SLOW` | Operación completada sobre 4 s, 3 s y 6 s, respectivamente | Compara tiempos por versión y revisa llamadas a Sheets, Drive o Gmail |
| `SERVER_ERROR`, `PAYMENT_RULES_ERROR` | Excepción de la API o de la selección de cuenta | Revisa la versión desplegada y ejecuta un caso equivalente en la hoja de pruebas |
| `MAIL_OPERATOR_ERROR`, `MAIL_CLIENT_INITIAL_ERROR`, `MAIL_ERROR`, `OPERATOR_SETTINGS_ERROR` | Fallo del aviso inmediato a operaciones, del enlace inicial del cliente, de otra notificación o de la configuración | Revisa **Configuracion → CORREO_OPERACIONES**, la cuenta emisora, los permisos, las cuotas y **Ejecuciones** de Apps Script |
| `N8N_CONFIG_ERROR`, `N8N_WEBHOOK_HTTP_ERROR`, `N8N_WEBHOOK_TIMEOUT`, `N8N_WEBHOOK_ERROR`, `N8N_NOTIFICATION_ERROR` | Falta configuración privada, n8n rechazó la llamada, vencieron los 8 segundos o falló el procesamiento del aviso | Revisa las Propiedades del script, el estado de n8n y su ejecución por ID. No pegues el secreto en la hoja de incidentes |

1. Filtra por **Estado = NUEVO** y compara **Código**, **Pantalla** y **Versión web/API**.
2. Asigna un responsable en **I**, cambia el estado a **EN CURSO** y añade en **Notas** los pasos para reproducir, el cambio de GitHub y la prueba esperada. Usa datos ficticios en la descripción.
3. Repite el caso tras el arreglo y revisa la versión en la web y en `?health=1`. Marca **RESUELTO** después de verificar.

La hoja guarda una muestra de fallos y operaciones lentas. La API acepta únicamente códigos y pantallas conocidos. Las entradas repetidas se agrupan por minuto y el límite es de hasta 20 entradas web y 30 de API por hora, sujeto a la disponibilidad de la caché. La hoja admite 2.000 entradas. Cuando llegue al límite, conserva el historial en una copia de acceso restringido antes de liberar espacio. **Ejecuciones** y Cloud Logging complementan la hoja. Los errores que ocurren sin conexión o antes de cargar JavaScript requieren monitoreo externo. [Registro de Apps Script](https://developers.google.com/apps-script/guides/logging)

La telemetría registra fecha, código, pantalla, versión y latencia si está disponible. Las URLs de seguimiento, claves, documentos, nombres, teléfonos, datos bancarios, adjuntos y textos de formularios quedan fuera del registro de diagnóstico.

## Controla las publicaciones

1. Escribe el cambio en [CHANGELOG.md](CHANGELOG.md) y actualiza la versión correspondiente en `app.js`, `index.html` y `Code.gs`. El parámetro de versión en las URLs de los recursos hace que el navegador solicite el archivo nuevo.
2. Antes de publicar, ejecuta `node tests/operaciones.mjs`. Comprueba el formulario en 320 y 390 px, teclado, movimiento reducido y la vista de prueba. En Sheets, guarda una versión con nombre antes de cambiar reglas o tasas.
3. Registra el commit de GitHub, la versión del despliegue de Apps Script y el código PRB o incidente que verificaste. El commit identifica el frontend. El historial de implementaciones identifica el backend.
4. Si una publicación falla, vuelve a la versión anterior desde **Administrar implementaciones** en Apps Script. Para el frontend, revierte el commit correspondiente y espera la publicación de Pages. Los cambios en reglas de Sheets se revisan aparte en su historial. [Versiones de Apps Script](https://developers.google.com/apps-script/concepts/deployments)

## Plan de mejora y cómo medirlo

| Prioridad | Mejora | Qué medir y cuándo revisarlo |
| --- | --- | --- |
| Esta etapa | Comprobaciones externas de disponibilidad del frontend y `?health=1`. Validar el JSON y la versión, incluso si HTTP es 200 | Avisar tras dos fallos consecutivos. Revisar duración de cada interrupción y tiempo hasta la recuperación |
| Esta etapa | Validar el seguimiento privado, la recuperación por correo y los permisos de Sheets y Drive por rol | En cada publicación, probar el código sin clave, un enlace original, un enlace recuperado y una solicitud con correo incorrecto |
| Próxima iteración | Revisar móvil real y las métricas web en percentil 75. Priorizar la pantalla con más fallos y los pasos con más abandono | LCP ≤ 2,5 s, INP ≤ 200 ms, CLS ≤ 0,1. Comparar antes y después de cada publicación y segmentar por móvil. [Core Web Vitals](https://web.dev/articles/vitals) |
| Próxima iteración | Medir latencia de cotización, registro, tracking y comprobante con métricas de éxitos y errores. Los incidentes muestreados sirven para diagnosticar y las métricas completas para calcular tasas | Revisar semanalmente errores por cada 100 intentos y percentil 95 de latencia. Mantener el avance por paso en GA4 cuando esté activado |
| Próxima iteración | Rama de pruebas, casos sintéticos en CI y revisión de cambios antes de fusionar. Añadir una prueba de salud posterior a cada despliegue | Revisar regresiones detectadas antes de publicar, fallos por publicación y tiempo para revertir. [Comprobaciones de estado de GitHub](https://docs.github.com/en/pull-requests/reference/status-checks) |
| Al crecer | Migrar las solicitudes a una base de datos transaccional, usar una cola para notificaciones y definir restauración de respaldos. Mantener Sheets como panel operativo si sigue siendo útil | Revisar cuotas, concurrencia, errores de Drive/Gmail y tiempos de escritura. Considerar la migración cuando los límites o las esperas afecten la operación de forma recurrente. [Cuotas de Apps Script](https://developers.google.com/apps-script/guides/services/quotas) |
