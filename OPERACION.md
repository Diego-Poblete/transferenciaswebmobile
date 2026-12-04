# Pruebas y monitoreo de Transferencias Express

La planilla operativa contiene **Pruebas_Solicitudes** e **Incidentes_WEB**. Los enlaces de prueba abren el resultado guardado con datos ficticios. La simulación usa la lógica de cotización y selección de cuenta del registro real con la configuración del entorno seleccionado.

## Verifica la versión publicada

La web de esta versión muestra **Versión web 2026.12.03.1** en el pie. Para revisar las etapas del seguimiento, abre una vista previa de la hoja de pruebas o la [vista previa de transferencia enviada](https://diego-poblete.github.io/transferenciaswebmobile/?preview=transferencia-enviada).

### Cuando haya cambios de API

1. En **Base de Datos Transferencias**, abre **Extensiones → Apps Script**. Reemplaza el contenido con el [Code.gs](Code.gs) de esta versión y guarda.
2. Ejecuta **instalarTriggers** desde la cuenta administradora. Regresa a la planilla y recarga. Comprueba que aparece el menú **Pruebas Express**.
3. En Apps Script, ve a **Implementar → Administrar implementaciones → Editar → Nueva versión → Implementar**. Conserva el mismo `/exec`.
4. Abre el `/exec?health=1`. La respuesta esperada incluye `ok: true`, `version: "2026.12.03.3"` y las comprobaciones `solicitudes`, `configuracion`, `pruebas`, `demo` e `incidentes` en `true`. El valor `pilotActive` indica si está activado el piloto.
5. Ejecuta las filas de prueba después de activar la API. [Implementaciones de Apps Script](https://developers.google.com/apps-script/concepts/deployments)

## Activa las notificaciones automáticas de WhatsApp con n8n

1. En **Base de Datos Transferencias → Extensiones → Apps Script → Configuración del proyecto → Propiedades del script**, agrega `N8N_WEBHOOK_URL` con `https://n8n.18-191-15-189.sslip.io/webhook/transferencias-solicitud` (sin `/` al final). Agrega `N8N_WEBHOOK_SECRET` con el mismo secreto que valida el flujo de n8n. Guarda las dos propiedades. No escribas el secreto en `Code.gs`, `app.js`, GitHub ni Cloudflare Pages: este envío ocurre exclusivamente en Apps Script. La URL pública del editor de n8n puede responder correctamente y, aun así, el webhook de producción no estar publicado; comprueba el flujo en **Executions**.
2. Pega el [Code.gs](Code.gs) actualizado en Apps Script y guarda. Ejecuta **instalarTriggers** una vez. En el panel **Activadores** confirma que existe `procesarNotificacionesWhatsapp` con activador de tiempo cada minuto. Autoriza el acceso externo si Google lo solicita. Publica una **Nueva versión** de la implementación web existente y comprueba `/exec?health=1` con `version: "2026.12.03.3"`.
   Antes de crear otra solicitud, selecciona **diagnosticarWhatsApp** en el menú de funciones del editor y pulsa **Ejecutar**. En **Registro de ejecución** deben figurar `urlConfigurada`, `urlValida`, `urlCoincideConLaActual`, `secretoConfigurado`, `activadorInstalado` y `listoParaEnviar` en `true`. No se muestra el secreto. Si `urlPareceCopiadaComoEnlace` está en `true`, pega solo la URL en texto plano, sin corchetes ni paréntesis. Si `urlCoincideConLaActual` es `false`, revisa que la ruta completa termine en `/webhook/transferencias-solicitud`. Si `secretoConfigurado` es `false` pese a verse en pantalla, confirma que abriste Apps Script desde **esta misma planilla** y que guardaste las propiedades.
3. Desde la web de Cloudflare crea **una solicitud de prueba con un WhatsApp que controles**. Confirma que la nueva fila aparezca en **Solicitudes** y que el cliente pase a seguimiento. El activador enviará a n8n el evento `SOLICITUD_CREADA`, el WhatsApp del cliente con prefijo internacional sin `+`, el número fijo del operador `584147735640`, los montos y la cuenta asignada. Si no hay cuenta, `cuentaPago` será un texto vacío. El enlace de seguimiento usa `?id=TRF-...#comprobante=...`, que es la ruta privada que acepta esta web; `/seguimiento/TRF-...` no está implementada.
4. Revisa **Apps Script → Ejecuciones → procesarNotificacionesWhatsapp**. `N8N_WEBHOOK_ACCEPTED` significa que el webhook devolvió HTTP 2xx; comprueba en **n8n → Executions** que sus nodos enviaron los dos mensajes y en ambos teléfonos que llegaron. Una respuesta 2xx por sí sola no confirma la entrega de WhatsApp. El Webhook de n8n debe responder pronto, antes de las pausas y envíos de WhatsApp. Para rechazar un secreto incorrecto usa preferentemente **Header Auth** en el nodo Webhook; si validas el secreto o el evento con un nodo `IF`, conecta la rama rechazada a **Respond to Webhook** con un código distinto de 2xx. Si devuelve 200 en esa rama, Apps Script no puede distinguir el rechazo. [Webhook y autenticación de n8n](https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.webhook/) · [Respond to Webhook](https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.respondtowebhook/)
5. Si falla la llamada, consulta **Incidentes_WEB** y **Ejecuciones**. La solicitud permanece guardada y el cliente no espera al webhook. Apps Script corta cada petición a los 8 segundos y reintenta en un activador posterior con pausas crecientes, hasta una hora entre reintentos. Cuando n8n acepta el evento, la nota de la celda A deja de guardar el token temporal del enlace privado. Evita reenviar manualmente el mismo ID desde n8n sin comprobar si ya se envió: un timeout puede ocurrir después de que n8n haya recibido el evento.

**Inicio sin reenvíos antiguos.** El primer envío automático comienza con solicitudes creadas desde el **3 de diciembre de 2026 a las 17:55:41 (Chile)**. El corte está en `N8N_NOTIFICATION.CUTOVER_AT_UTC` de `Code.gs` (`2026-12-03T20:55:41.000Z`). El activador marca como `skipped` cualquier aviso pendiente de una solicitud anterior y no lo envía a n8n. La solicitud `TRF-20261203-7028`, que estaba pendiente, ya quedó cancelada en la nota de `Solicitudes!A29`. Esta regla no afecta los correos ni los enlaces manuales de WhatsApp de la hoja. Para probar el flujo, crea una solicitud **nueva** tras publicar la versión de Apps Script; no vuelvas a poner avisos antiguos en `pending` ni ejecutes manualmente su payload en n8n.

El flujo de n8n debe evitar duplicados por `id`: si una respuesta se pierde después de iniciar el flujo, el reintento legítimo puede volver a entregar `SOLICITUD_CREADA`. Mantén restringido el acceso a las ejecuciones de n8n, que contienen datos del cliente y el enlace privado de seguimiento. [Propiedades del script](https://developers.google.com/apps-script/reference/properties/properties-service) · [Tiempo máximo de UrlFetchApp](https://developers.google.com/apps-script/reference/url-fetch/url-fetch-app) · [Activadores programados](https://developers.google.com/apps-script/guides/triggers/installable)

## Mensajes claramente identificados como pruebas

**Correo y WhatsApp manual desde la planilla.** `CONFIG.NOTIFICATIONS_TEST_MODE: true` en `Code.gs` mantiene el aviso de prueba activo aunque se apague o cambie la clave del acceso piloto. Todos los correos enviados por `Code.gs` llevan `[PRUEBA · NO REAL]` en el asunto y una advertencia visible al principio del cuerpo. Los enlaces de WhatsApp de las columnas D y E comienzan con un aviso equivalente. Cuando termine el piloto, cambia esta opción a `false`; los mensajes nuevos dejarán de llevar el aviso. Los enlaces D/E ya creados conservan el texto con el que fueron generados; una versión nueva de Apps Script tampoco reescribe mensajes antiguos. Para editar el texto propio de cada correo, abre `Code.gs`: `sendOperatorRegistration_` arma el aviso de solicitud al operador, `emailTrackingAccess_` el enlace inicial o recuperado del cliente, `emailClientCompleted_` la confirmación final y `enviarResumenOperativo` el resumen diario. `sendEmail_` dibuja la plantilla HTML común y añade la advertencia de prueba. `whatsAppLinks_` arma los dos mensajes manuales de la hoja. Después de editar, guarda y publica **Nueva versión** de la Web App; las funciones disparadas por activadores usan el código guardado.

**WhatsApp automático de n8n.** Los mensajes al cliente y al operador se arman en el nodo **3. Armar Mensajes WhatsApp**, campos `mensaje_cliente` y `mensaje_operador`. El archivo local `transferencias-bot/n8n-whatsapp-workflow.json` contiene el texto de referencia con las nuevas advertencias, pero ese archivo no actualiza por sí solo el flujo en línea. Entra al editor del flujo **ya activo** en n8n, abre ese nodo y, en cada expresión, añade al comienzo (después de `{{`) el texto correspondiente de abajo, seguido de `+` antes del mensaje existente. Conserva el resto de la expresión, los destinos de Evolution API y la validación del webhook. Guarda y publica/activa el flujo actualizado. **No reimportes el JSON completo sobre el flujo activo:** puede tener URL y credenciales distintas de las del servidor actual.

Para saludar al cliente solo por su primer nombre, en ese mismo nodo cambia **solo** `mensaje_cliente`: sustituye `$json.body.cliente.nombre` dentro de `Hola *...*` por `(String($json.body.cliente.nombre || '').trim().split(/\s+/)[0] || 'cliente')`. Ejemplo: `María José Pérez` se convierte en `Hola *María*`. Deja `mensaje_operador` con el nombre completo. El archivo descargado `Transferencias Express - Nueva Solicitud WhatsApp.json` ya contiene este ajuste; editar el archivo local no cambia el flujo publicado en n8n.

```js
// Al comienzo de mensaje_cliente:
'🧪 *PRUEBA · MENSAJE DE ENSAYO*\nNo es una transferencia real. No deposites ni pagues dinero.\n\n' +

// Al comienzo de mensaje_operador:
'🧪 *PRUEBA INTERNA · NO OPERAR*\nNo confirmar pagos ni enviar dinero por esta solicitud de ensayo.\n\n' +
```

Para comprobar el cambio, crea **una solicitud nueva** con correos y teléfonos de prueba que controles. Revisa el asunto y cuerpo de los correos, los textos al abrir D/E y los dos mensajes automáticos recibidos. Las solicitudes anteriores no se reenvían. Cuando termine el piloto, quita estos prefijos de las dos expresiones de n8n y vuelve a guardar/publicar el flujo; cambia `CONFIG.NOTIFICATIONS_TEST_MODE` a `false`, guarda `Code.gs` y publica una versión nueva de la Web App.

### Comprueba que n8n usa la solicitud real

1. Copia el código `TRF-...` que aparece en la pantalla de seguimiento o en **Solicitudes → A**. El backend envía al webhook `body.id` con ese código, `body.cliente.nombre` y `body.cliente.whatsapp` desde la misma fila; los montos y la cuenta asignada van en `body.operacion`. No envía códigos `TEST-...`.
2. En n8n abre el **flujo publicado → Executions** y elige la ejecución automática iniciada después de registrar esa solicitud. Abre **1. Recibir Solicitud (Webhook) → Output → JSON**. Confirma que `body.id` coincide con `TRF-...` y que `body.cliente.whatsapp` es el teléfono que escribió el cliente, con prefijo de país y sin `+`.
3. En esa misma ejecución abre **3. Armar Mensajes WhatsApp**. `cliente_whatsapp` debe coincidir con `body.cliente.whatsapp`; `mensaje_cliente` y `mensaje_operador` deben incluir el mismo `TRF-...`. Las expresiones correctas están en los campos de ese nodo en el archivo local `transferencias-bot/n8n-whatsapp-workflow.json`. El número `operador_whatsapp` es un **destinatario distinto** para el aviso interno; no es el número desde el cual se envía WhatsApp. El remitente real es la cuenta vinculada a la instancia `transferencias-op` de Evolution API.
4. Si el primer nodo muestra `TEST-1001`, `executionMode: production` y un `user-agent` de **PowerShell**, alguien hizo un `POST` de prueba a la **URL de producción** con ese JSON. El Webhook muestra el cuerpo que recibió; no lo genera ni lo fija. `production` identifica la URL utilizada, no el origen del cliente. Para verificar una solicitud de la web usa **Executions** y busca su código `TRF-...`. Si no aparece ninguna ejecución con ese código, corrige `N8N_WEBHOOK_URL` y `N8N_WEBHOOK_SECRET` en **Apps Script → Configuración del proyecto → Propiedades del script**. El incidente `N8N_CONFIG_ERROR` significa que Apps Script todavía no ha enviado el webhook.
5. Para evitar que pruebas como `TEST-1001` envíen WhatsApp, abre el nodo **2. Validar Secreto y Evento** del flujo de n8n. Añade una tercera condición unida por **AND**: valor izquierdo en modo expresión `{{ String($json.body.id || '') }}`, operación **String → matches regex**, valor derecho `^TRF-[0-9]{8}-[0-9]{4}$`. Conserva las condiciones del secreto y `SOLICITUD_CREADA`; solo la rama **true** debe conectarse a los nodos de envío. Guarda y publica el flujo. Esta condición rechaza códigos `TEST-...` en nuevos intentos; no altera mensajes ya enviados.

Si usas el JSON corregido exportado de n8n, esa validación ya viene incluida, además de la validación de los dos teléfonos. El archivo tiene **9 nodos**: el Webhook, la validación, una respuesta `202` para solicitudes válidas, una respuesta `403` para solicitudes inválidas, el armado de mensajes, las dos pausas y los dos envíos. `operador_whatsapp` se toma de `body.operador.whatsapp` y `cliente_whatsapp` de `body.cliente.whatsapp`; ninguno está escrito como número fijo dentro de n8n. La respuesta `202` confirma que n8n aceptó el trabajo **antes** de enviar los WhatsApp, así que comprueba la entrega en **Executions** y en los teléfonos.

Para importar el JSON corregido en n8n: primero exporta una copia del flujo activo desde su menú; luego importa el archivo corregido y verifica que se ven los 9 nodos, ambas ramas del nodo 2 y las URL de Evolution de los nodos 5 y 7. Guarda y publica el flujo actualizado. Si la importación crea **otro** flujo, deja publicado solo uno con la ruta `transferencias-solicitud`: desactiva el anterior antes de publicar el nuevo. En **Apps Script → Propiedades del script**, conserva la URL HTTPS del webhook de producción y el mismo secreto que valida el nodo 2. No hace falta modificar `app.js` ni publicar la web para cambiar este flujo.

[Ejecuciones manuales y de producción de n8n](https://docs.n8n.io/build/understand-workflows/understand-executions/types-of-executions) · [Datos de prueba fijados en n8n](https://docs.n8n.io/build/work-with-data/pin-and-mock-data)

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
4. Actualiza el enlace privado de seguimiento y verifica que muestre la etapa seleccionada. El voucher de dos páginas aparece cuando la solicitud está en estado 3 y AH contiene un importe válido. Si AH se completa después, la web mostrará el voucher al actualizar; el enlace manual de cierre de la columna E también se actualiza.
5. Si la edición de C no se conserva, revisa la validación o protección de la celda y **Apps Script → Ejecuciones → onEditInstallable**. El activador actualizado ya no revierte el estado por faltar AH o por no haber seleccionado antes el estado 2.

## Pega varios datos como invitado

En el **paso 1**, abre **Pegar varios datos personales**. Copia un bloque con una línea por campo, como `Nombre: Ana Pérez`, `Documento: 12345678`, `Nacionalidad: Chilena`, `Correo: ana@ejemplo.com` y `WhatsApp: +56912345678`. Pulsa **Completar datos personales** y revisa los campos que aparezcan debajo.

En el **paso 2**, selecciona el país de destino y confirma monto y cotización. En el **paso 3**, abre **Pegar varios datos del destinatario** y pega líneas como `Nombre: María Pérez`, `Documento: V-12345678`, `Banco: 0115 Banco Exterior`, `Tipo de cuenta: Transferencia bancaria` y `Cuenta: 01150000000000000001`. Pulsa **Completar datos del destinatario**. La web reconoce las etiquetas y completa los campos en el navegador; también funciona en modo invitado. El bloque no se envía al servidor por pegarlo. La solicitud se registra solo al pulsar **Confirmar y registrar** después de la revisión normal. Un bloque sin etiquetas debe completarse manualmente o analizarse con el módulo IA de pruebas.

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
