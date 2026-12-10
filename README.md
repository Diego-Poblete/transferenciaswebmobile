# Transferencias Express

Consulta la [guía de pruebas, monitoreo y publicaciones](OPERACION.md) y el [historial de cambios](CHANGELOG.md).

MVP móvil para cotizar, registrar y seguir transferencias entre Chile, Estados Unidos, Venezuela, Colombia, Perú y Brasil. Google Apps Script conecta la web con Google Sheets y Gmail. El operador coordina los pagos y ejecuta las transferencias manualmente.

| Archivo | Uso |
| --- | --- |
| `index.html`, `styles.css`, `app.js` | Sitio estático sin compilación |
| `Code.gs` | API, registro y correos de Google Apps Script |

El estándar visual está documentado en [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md).

## 1. Vincula Apps Script al spreadsheet

1. Abre **Base de Datos Transferencias** con la cuenta de Google que operará el sistema. Usa `dapm18@gmail.com` si quieres que los correos también salgan desde esa cuenta.
2. En el spreadsheet, abre **Extensiones → Apps Script**. Pega el contenido de [Code.gs](Code.gs) en el archivo de código y guarda el proyecto.
3. En el selector de funciones, elige **instalarTriggers** y pulsa **Ejecutar**. Concede los permisos solicitados para Sheets, Gmail, Drive y la consulta de tasas. La función usa el ID del spreadsheet vinculado, conserva el esquema A–X de **Solicitudes**, prepara las columnas Y y Z, crea **Cuentas_Pago**, **Operadores** y **Comprobantes** si hacen falta y activa el disparador instalable de edición. Si **Solicitudes** ya tiene datos, sus encabezados A–X deben coincidir con `HEADERS` en el código.
4. En **Activadores**, verifica que **onEditInstallable** aparezca con origen **Hoja de cálculo** y evento **Al editar**. Ejecuta la instalación desde la cuenta operadora. Los correos del activador salen desde la cuenta que lo creó. [Guía de activadores instalables](https://developers.google.com/apps-script/guides/triggers/installable)

## 2. Despliega la API

1. En Apps Script, pulsa **Implementar → Nueva implementación** y elige **Aplicación web**.
2. Configura **Ejecutar como** en **Yo** y **Quién tiene acceso** en **Cualquier persona**. El acceso anónimo permite que el navegador consulte y registre solicitudes sin iniciar sesión en Google.
3. Pulsa **Implementar** y copia la URL HTTPS que termina en **/exec**. Los siguientes cambios en `Code.gs` se publican desde **Implementar → Gestionar implementaciones → Editar → Nueva versión**, conservando la URL de esa implementación. [Guía oficial de aplicaciones web](https://developers.google.com/apps-script/guides/web)
4. Abre la URL **/exec** en una ventana privada. Debe aparecer un JSON con `ok: false` y `code: "INVALID_REQUEST"` porque la consulta requiere un ID. Si abre una pantalla de inicio de sesión, revisa el acceso anónimo y las políticas de tu cuenta de Google Workspace.

## 3. Publica una vista de prueba en GitHub Pages

Usa GitHub Pages para revisar la interfaz con datos ficticios. Para producción, usa un alojamiento apto para la operación, como Firebase Hosting. En GitHub Pages la pantalla permite continuar como invitado y el formulario de credenciales funciona en la vista simulada. [Límites de GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) · [Firebase Hosting](https://firebase.google.com/docs/hosting/quickstart)

### Publica desde VS Code

1. Guarda tus cambios en los archivos de la web.
2. En VS Code, abre **Terminal → Ejecutar tarea** y elige **Publicar web en GitHub Pages**. La tarea prepara los archivos del proyecto, crea el commit con un mensaje automático y lo envía a `main`. GitHub Pages procesa la publicación después del envío.
3. Para comprobar qué archivos entrarían y validar la conexión con GitHub, ejecuta **Revisar publicación web**. Esa tarea hace un envío de prueba sin crear commits ni publicar.

La tarea incluye los archivos de la web, `assets/` y el código y documentación de producción indicados en el script. `ai-sandbox/` queda en local. Los cambios de `Code.gs` se guardan como código fuente en GitHub y la implementación web de Google se actualiza desde Apps Script. [Tareas de VS Code](https://code.visualstudio.com/docs/debugtest/tasks) · [Publicación desde una rama](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

### Publicación desde GitHub

1. [app.js](app.js) ya contiene la URL **/exec** de este proyecto en `CONFIG.GOOGLE_SCRIPT_URL`. Si creas otra implementación, actualiza ese valor.
2. Abre el repositorio y sube `index.html`, `styles.css`, `auth.js` y `app.js` a la raíz de `main`. Desde GitHub puedes usar **Add file → Upload files**. Puedes guardar también `Code.gs` y `README.md` como código fuente y documentación. [Repositorio Transferencias Express](https://github.com/Diego-Poblete/transferenciaswebmobile)
3. En **Settings → Pages**, selecciona **Deploy from a branch**, elige **main** y **/ (root)**, y guarda. [Configuración de GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
4. Cuando GitHub confirme la publicación, abre el sitio desde Safari o Chrome. [Transferencias Express](https://diego-poblete.github.io/transferenciaswebmobile/)

El navegador envía el JSON como `text/plain;charset=utf-8`, lo que evita una petición previa `OPTIONS` al registrar. La API responde con JSON y el navegador sigue la redirección de Content Service. [Documentación de Content Service](https://developers.google.com/apps-script/guides/content)

## 4. Prueba el flujo de punta a punta

1. Completa los tres pasos con datos ficticios y correos de prueba que controles. Para verificar la copia final, añade un segundo correo controlado en el campo del destinatario. Usa un número de WhatsApp de prueba propio si vas a abrir y enviar los mensajes.
2. En la calculadora, cambia un país, pulsa **⇅** y comprueba que se recalculen la tasa y el monto a recibir. Si eliges la misma moneda, la tasa debe ser `1`.
3. Registra la solicitud. Comprueba que la web muestre solo el primer nodo completado y permita copiar el enlace privado. En **Solicitudes** debe aparecer una sola fila con `1 - Solicitud OK`. Busca el enlace privado en el correo del remitente.
4. Abre el enlace privado en una ventana privada y comprueba que veas los montos. Después escribe solo el código desde **Seguir envío**. Aparecerá **Recupera tu enlace privado**. Prueba el correo del remitente y un correo incorrecto. Ambas solicitudes muestran el mismo mensaje y solo el remitente recibe el enlace.
5. Desde el enlace original, sube un comprobante ficticio y verifica que aparezca **Comprobante en revisión**. Abre el archivo en **Comprobantes** y cambia el estado de prueba a **2 - Pago OK**. Pulsa **Actualizar estado** en la web. Deben quedar verdes los dos primeros nodos.
6. Cambia el estado a **3 - Transferencia OK**. Actualiza la web y verifica el banner y los tres nodos verdes. Revisa el correo del remitente. Para verificar una copia al destinatario, activa `COPIA_DESTINATARIO` en **Configuracion** antes de completar la prueba.
7. Abre el enlace de la columna E en el dispositivo con el WhatsApp del operador. El enlace rellena el mensaje final y el operador pulsa **Enviar** en WhatsApp.

## Administra los avisos de operación

1. Si la API ya estaba publicada, pega el [Code.gs](Code.gs) actualizado, guarda y ejecuta **instalarTriggers**. Luego publica una **Versión nueva** de la implementación existente para conservar su URL **/exec**.
2. Abre **Configuracion**. La fila `CORREO_OPERACIONES` apunta a Ángel. Su columna **Valor** define el destinatario tanto del aviso inmediato por solicitud como del resumen diario. **Activa = SI** habilita ambos y **NO** los desactiva. Por ahora, **Operadores** contiene solo a Ángel Gago con el WhatsApp `+584147735640`, marcado como principal.
3. Al registrar una solicitud, Angel recibe un correo con el código, los montos, la fila de la planilla y un botón para confirmar datos por WhatsApp. Si quedan solicitudes pendientes, también recibe un resumen entre las 09:00 y las 10:00 de Santiago. Los enlaces D y E permiten iniciar y cerrar el contacto por WhatsApp. Para probar la entrega sin crear solicitudes, ejecuta **probarCorreoOperativo** desde Apps Script y comprueba la bandeja de entrada y Spam de Angel. Para probar el resumen, ejecuta **enviarResumenOperativo** un día en que todavía no se haya enviado. [Activadores programados](https://developers.google.com/apps-script/guides/triggers/installable#time-driven_triggers)
4. El remitente recibe el enlace inicial y la confirmación final. La copia al destinatario se controla con `COPIA_DESTINATARIO` y empieza desactivada. Si faltó el aviso a operaciones o la confirmación final, selecciona la fila en **Solicitudes** y ejecuta **reintentarCorreosDeFilaActiva**. La nota de la columna A evita repetir un correo ya marcado como enviado. Para recuperar el correo inicial del remitente, usa **Seguir envío → Enviar enlace por correo**. Mientras un aviso de n8n está pendiente, la nota conserva temporalmente la clave del enlace privado; la elimina cuando n8n acepta el evento.

El correo de operaciones se configura por separado de los permisos de Sheets. Si Angel va a cambiar estados, otórgale el permiso correspondiente desde **Compartir**. La nota de la columna A registra las confirmaciones enviadas para que los reintentos respeten los envíos previos.

Para activar los **dos WhatsApp automáticos** de una solicitud nueva, configura `N8N_WEBHOOK_URL` y `N8N_WEBHOOK_SECRET` como propiedades privadas de Apps Script y sigue la [guía de activación y prueba](OPERACION.md#activa-las-notificaciones-automáticas-de-whatsapp-con-n8n). Los enlaces manuales de las columnas D y E siguen disponibles.

Durante las pruebas, consulta [dónde modificar los mensajes de correo y WhatsApp](OPERACION.md#mensajes-claramente-identificados-como-pruebas). Los dos textos automáticos de n8n se editan en su flujo activo; publicar `Code.gs` por sí solo no cambia esos mensajes.

## Revisa y confirma un pago

1. Para activar la carga de archivos en una instalación existente, actualiza **Code.gs**, ejecuta **instalarTriggers** y concede acceso a Drive. Copia el enlace que aparece en el registro de ejecución como **Carpeta de comprobantes en Drive**. Luego publica una **Versión nueva** de la implementación web existente. El instalador normaliza los estados en la columna C y coloca **Comprobante Pago** en Z. Cuando hay comprobantes previos en **Comprobantes**, completa los enlaces pendientes en **Solicitudes**.
2. En Drive, mantén el acceso general de **Comprobantes Transferencias Express** en **Restringido**. Comparte la carpeta como **Lector** con cada operador que revise archivos. Los enlaces de **Solicitudes**, de **Comprobantes** y de los avisos llevan a los archivos de esa carpeta. El instalador actualiza el nombre de la carpeta vinculada y conserva su ID. [Compartir archivos de Drive](https://support.google.com/drive/answer/2494822)
3. Tras pagar, el remitente puede subir un JPG, PNG o PDF de hasta **3 MB** desde el enlace original de una solicitud nueva. La web admite un archivo por solicitud. Para corregirlo o enviar un comprobante de una solicitud anterior, usa **Enviar comprobante por WhatsApp** y adjunta el archivo en el chat.
4. El archivo subido deja el pago **en revisión**, aparece en la columna Z y se contabiliza en el resumen de pendientes. Angel comprueba el abono desde **Comprobantes** o WhatsApp y selecciona **2 - Pago OK** en **Solicitudes**. Después de hacer el envío a destino, selecciona **3 - Transferencia OK**.

## Seguimiento privado y recuperación

El remitente puede copiar el enlace al registrar la solicitud y recibe una copia por correo. La clave privada va en el fragmento del enlace (`#comprobante=…`). Usa el enlace para ver montos y etapa, subir el comprobante cuando corresponda y descargar el voucher. Comparte la clave solo con quien deba acceder a la solicitud.

Si el remitente pierde el enlace, abre **Seguir envío**, escribe el código `TRF` y pulsa **Buscar**. Ingresa el correo usado al registrar y pulsa **Enviar enlace por correo**. El sistema solo envía a ese correo si coincide con la solicitud. El enlace recuperado dura 24 horas. Un nuevo envío de recuperación reemplaza el enlace temporal previo y los enlaces originales conservan su acceso.

Para actualizar esta función en una instalación existente:

1. Abre **Base de Datos Transferencias → Extensiones → Apps Script**. Pega el nuevo [Code.gs](Code.gs), guarda y ejecuta **instalarTriggers** desde la cuenta que administra el despliegue. En **Activadores**, comprueba que esté `procesarRecuperacionesSeguimiento`. Procesa las peticiones cada cinco minutos. [Activadores de Apps Script](https://developers.google.com/apps-script/guides/triggers/installable)
2. Publica primero una **Versión nueva** de la implementación existente de Apps Script. Abre la URL `/exec?health=1` y comprueba que aparezcan `ok: true` y la versión **2026.11.30.1**. Consulta esa misma URL con solo `?id=TRF-...` y verifica que devuelva `TRACKING_ACCESS_REQUIRED`.
3. Publica después `index.html`, `styles.css`, `auth.js` y `app.js`. Confirma **Versión web 2026.11.30.3** en el pie y prueba una recuperación con una solicitud ficticia y un correo propio. Puedes abrir **Ejecuciones** en Apps Script y revisar el activador mientras esperas el correo.

La recuperación admite hasta tres correos por solicitud en 24 horas, con diez minutos entre envíos, y hasta treinta para todo el proyecto por día de Santiago. Si Gmail falla, revisa `TRACKING_RECOVERY_MAIL_ERROR` en **Incidentes_WEB**. Si el correo ingresado al registrar necesita corregirse, el remitente puede contactar al equipo de operaciones.

## Configura las cuentas de pago

1. Abre **Base de Datos Transferencias → Extensiones → Apps Script**. Reemplaza el contenido de `Code.gs` y guarda. Elige **instalarTriggers** en el selector de funciones y pulsa **Ejecutar**. Autoriza Drive si se solicita.
2. Comprueba que aparezca **Cuentas_Pago** con tres ejemplos. Sustituye los datos de muestra por cuentas verificadas y usa **Activa = SI** en las reglas que quieras ofrecer. Los números de ejemplo y su documento de muestra se excluyen de la asignación. Usa **NO** para desactivar cualquier regla.
3. Define la prioridad y la moneda admitida. Los números pequeños tienen preferencia y los empates se resuelven de arriba abajo. **MONEDA_ORIGEN** compara el importe de origen. **USD_EQUIV** compara su equivalente a dos decimales calculado en el servidor, sin spread. Ambos extremos se incluyen. Un mínimo vacío equivale a cero y un máximo vacío queda abierto.
4. En **Solicitudes**, el instalador sitúa **Cuenta Pago Asignada** en Y y **Comprobante Pago** en Z. En la estructura habitual, **Operador a cargo** pasa a AA con sus datos y validaciones. Las cuentas se guardan al registrar la solicitud. Cambiar reglas afecta a las solicitudes nuevas. Las anteriores pueden coordinar su pago por WhatsApp.
5. Para conservar la URL activa, edita **Implementar → Administrar implementaciones → Editar → Versión nueva → Implementar**. Si necesitas otra URL, usa **Implementar → Nueva implementación → Aplicación web** y configura **Ejecutar como Yo** y **Acceso Cualquier persona**. Copia el enlace `/exec` a `CONFIG.GOOGLE_SCRIPT_URL` en `app.js`. [Implementaciones de Apps Script](https://developers.google.com/apps-script/concepts/deployments)
6. Sube `index.html`, `styles.css`, `auth.js` y `app.js` a la raíz de `main` para GitHub Pages. Guarda el código de Apps Script y las guías junto con el frontend en el repositorio.

Prueba con datos ficticios de remitente y una regla configurada por el operador, sin realizar un pago. Abre el enlace privado para comprobar la tarjeta y copiar sus datos. Después de confirmar el pago, la tarjeta bancaria y la de comprobante se ocultan al actualizar el seguimiento.

## Tasas y operación

- El origen predeterminado es Chile y el destino es Venezuela. Los seis países están disponibles en ambos selectores. La caché del navegador guarda las tasas por moneda de origen hasta el cambio de fecha en **America/Santiago**.
- **Tasa actualizada hoy** identifica la cotización del proveedor consultada ese día. **Tasa de respaldo · estimada** identifica los valores de `FALLBACK_RATES_USD` durante una interrupción. Apps Script verifica la tasa y recalcula el monto antes de insertar la fila. Si cambió la cotización, el cliente debe revisarla antes de registrar. [Fuente de tasas](https://www.exchangerate-api.com/docs/free)
- El margen inicial es **0%**. Para modificarlo, actualiza `CONFIG.SPREAD_PERCENT` en `app.js` y `Code.gs` y vuelve a publicar ambos. Si cambias las tasas de respaldo, actualiza ambas copias de `FALLBACK_RATES_USD`.
- Si falla un correo, la fila queda registrada. Puedes seleccionar una celda de esa fila en **Solicitudes** y ejecutar **reintentarCorreosDeFilaActiva** desde el editor de Apps Script para reintentar el aviso al operador o la confirmación final. El correo inicial del remitente se recupera desde **Seguir envío**. Revisa `MAIL_OPERATOR_ERROR`, `MAIL_CLIENT_INITIAL_ERROR` y `OPERATOR_SETTINGS_ERROR` en **Incidentes_WEB**, además de **Ejecuciones** en Apps Script. [Cuotas de Apps Script](https://developers.google.com/apps-script/guides/services/quotas)
- Usa datos ficticios en la prueba pública. El código `TRF` se usa como referencia y para pedir un enlace nuevo. Los datos de una solicitud requieren su clave privada.

### Guía de tasas para operadores

#### Qué significa usar Binance P2P

Binance P2P es un mercado donde compradores y vendedores publican precios para intercambiar USDT por distintas monedas. Transferencias Express consulta dos precios públicos por moneda, uno de compra y otro de venta, y usa el promedio como referencia. USDT es la unidad común para comparar cuánto vale el dinero en dos países. El cliente envía la moneda de origen y el destinatario recibe la moneda de destino. [Consultas públicas de Binance P2P](https://www.binance.com/es-LA/skills/detail/binance/p2p)

#### Cómo se calcula el monto a recibir

Entre **08:00 y 09:00 de Santiago**, Apps Script consulta compra y venta para cada una de las seis monedas. Valida las doce respuestas y actualiza las referencias de los pares activos marcados como Binance en **Configuracion**. La nota de **Valor** indica a qué hora se hizo la consulta. El activador diario ya está instalado en el proyecto operativo. [Activadores de Apps Script](https://developers.google.com/apps-script/guides/triggers/installable)

Los siguientes números son ilustrativos.

| Moneda | Comprar 1 USDT | Vender 1 USDT | Promedio por 1 USDT |
| --- | ---: | ---: | ---: |
| CLP | 1.000 | 1.020 | (1.000 + 1.020) ÷ 2 = **1.010 CLP** |
| VES | 1.040 | 1.080 | (1.040 + 1.080) ÷ 2 = **1.060 VES** |
| USD | 0,99 | 1,01 | (0,99 + 1,01) ÷ 2 = **1,00 USD** |

1. Para ir de Chile a Venezuela, divide el promedio del destino por el promedio del origen. En este ejemplo, **1.060 ÷ 1.010 = 1,04950495 VES por CLP**.
2. Multiplica el envío por la tasa. **100.000 CLP × 1,04950495 = 104.950,50 VES**, redondeado a dos decimales. Con el margen actual de 0%, se aplica la referencia calculada.
3. Si inviertes el sentido, también se invierte la división. **1.010 ÷ 1.060 = 0,95283019 CLP por VES**. Por eso **1.060 VES ≈ 1.010 CLP** con la misma captura de precios.
4. Si el origen es USD, el ejemplo da **1.060 ÷ 1,00 = 1.060 VES por USD**. Un envío de **100 USD** cotiza **106.000,00 VES**.

Se usan ambos lados del mercado para obtener una referencia común y coherente en los dos sentidos. El precio de un anuncio puntual puede variar por banco, monto o momento de la consulta. La calculadora enlaza las páginas de Binance de ambas monedas para revisar esas referencias de mercado. El monto y el medio de pago de la solicitud también sirven para elegir la cuenta del cliente según **Cuentas_Pago**. Las reglas con `USD_EQUIV` usan su propio cálculo de equivalencia en dólares.

#### Cuándo se usa cada fuente

| Situación | Cálculo y etiqueta de la web |
| --- | --- |
| Misma moneda de origen y destino | Se aplica 1 a 1. Aparece **Transferencia local**. |
| Fila **TASA** activa con la nota **Binance P2P · USDT** | Se usa el número guardado en **Valor**. Aparece **Referencia Binance P2P**. |
| Fila **TASA** activa con un valor manual del negocio | Se usa el número previsto en esa fila. Aparece **Tasa de Transferencias Express**. |
| El par carece de una fila **TASA** activa | La web consulta **ExchangeRate-API** para el par. Aparece **Tasa actualizada hoy** y el enlace al proveedor. |
| El par carece de una fila **TASA** activa y falla ExchangeRate-API | Se usan las cifras de respaldo del proyecto. Aparece **Tasa de respaldo · estimada**. |

Si ExchangeRate-API devolviera **0,90 VES por CLP**, los mismos **100.000 CLP** cotizarían **90.000,00 VES**. El proveedor ofrece referencias de cambio entre monedas y Binance ofrece referencias a partir de su mercado P2P. La fila activa del par decide qué fuente utiliza la aplicación. [ExchangeRate-API](https://www.exchangerate-api.com/docs/free)

Si Binance falla durante el refresco diario, las filas activas conservan su última tasa válida. Para saber si la actualización de hoy entró, abre **Configuracion**, busca el par exacto y lee la fecha en la nota de **Valor**. Si hay que refrescarla al momento, un administrador puede ejecutar **actualizarTasasBinance** en el editor de Apps Script. Pon **Activa** en **NO** para volver a usar ExchangeRate-API en un par. Para mantener una tasa manual propia, quita la nota de Binance antes de editar **Valor** y deja una sola fila activa por par.

Al registrar una solicitud, Apps Script vuelve a comprobar la tasa y calcula el monto. Si la cotización cambió mientras el cliente llenaba el formulario, la web muestra el nuevo importe para que lo revise. Las solicitudes ya registradas se consultan con la tasa y el monto guardados en **Solicitudes**.

Para reinstalar el refresco diario, abre **Extensiones → Apps Script** desde la planilla. Agrega [TasasBinance.gs](TasasBinance.gs) si el proyecto todavía carece del archivo, guarda y ejecuta **instalarActualizacionBinance** una vez. Comprueba el activador **actualizarTasasBinance** en **Activadores**.

### Recarga y borrador de una solicitud

Al recargar la misma pestaña, el formulario recupera el paso y los datos ingresados desde el almacenamiento de esa sesión. Si ya se intentó registrar, el botón **Verificar registro** conserva el mismo código y la misma clave. La tasa se valida antes de continuar. El borrador de la sesión se borra al confirmar el registro o empezar una solicitud nueva. [Almacenamiento de sesión del navegador](https://developer.mozilla.org/en-US/docs/Web/API/Window/sessionStorage)

### Guardar datos para otra solicitud

1. En **Confirma los datos de tu solicitud**, pulsa **Guardar datos para otra solicitud**. Revisa los campos que se guardarán y crea una frase de al menos 12 caracteres. Puedes continuar con la solicitud aunque omitas este paso.
2. En otra visita al mismo navegador, pulsa **Usar datos guardados** en el primer paso e ingresa la clave. Revisa los datos cargados y completa los documentos, el monto y la cuenta de destino. Si el medio de pago guardado ya no está habilitado, elige uno disponible.
3. Pulsa **Eliminar datos guardados** en el primer paso para borrar el perfil. El borrador activo y las solicitudes ya registradas se gestionan por separado.

El perfil guarda el nombre, la nacionalidad, el correo y el WhatsApp del remitente, el nombre, banco del listado y tipo de cuenta del destinatario, y los países y medio de pago. Excluye documentos, números de cuenta, llaves de pago, correo del destinatario, datos del titular del pago, montos, tasas, referencias y comprobantes.

La web cifra un perfil por navegador con AES-GCM y una clave derivada de la frase ingresada. El perfil vence a los 30 días y se retira del almacenamiento cuando la aplicación vuelve a consultarlo. La frase y el perfil guardado se procesan en el navegador. Al cargarlo, los campos pasan al borrador de esa pestaña. Cada solicitud se envía a Google Sheets cuando la persona la confirma.

Para una prueba con datos ficticios, abre `?preview=revision`. Guarda desde la revisión, vuelve al primer paso con el selector de pantallas y carga o elimina los datos. La vista de prueba usa memoria temporal y se reinicia al recargar.

## Comisión y voucher de transferencia

1. Guarda el nuevo `Code.gs` y ejecuta **instalarTriggers** desde Apps Script en la planilla. Se prepara una fila `COMISION` en **Configuracion** y otra en **Configuracion_Pruebas**. En **Solicitudes** aparecen las columnas de comisión, total y envío final.
2. Publica una versión nueva de la implementación de Apps Script y actualiza los archivos de la web. Deja desmarcada la comisión operativa hasta comprobar la cotización con la nueva versión.
3. En la fila `COMISION`, ingresa el porcentaje en **Valor**, por ejemplo `2` para cobrar 2 %. Marca **Activa** para sumar la comisión al monto solicitado. Al desmarcarla, las solicitudes nuevas quedan sin comisión. La comisión se aplica a todas las transferencias y las reglas de cuenta de pago evalúan el total que se depositará.
4. El cliente ve el total a pagar y el monto cotizado a recibir. Cuando se cobra un cargo por servicio, aparece una nota debajo del total. Por ejemplo, al solicitar **100.000 CLP** con 2 % de comisión se convierten **100.000 CLP** y se depositan **102.000 CLP**. Cada solicitud guarda el cálculo aceptado.
5. Después de efectuar el envío, el operador selecciona **3 - Transferencia OK** para cerrar. Puede escribir **Monto final transferido** en la moneda de destino y **Referencia de envío** antes o después de cerrar. El monto final es necesario para generar el voucher, pero no para cambiar de estado.
6. Desde el enlace original, el cliente puede descargar un solo PDF. La primera página muestra lo solicitado y la segunda, lo transferido. Para solicitudes anteriores que tengan enlace original, el botón queda disponible cuando hay un monto final registrado y se cumplieron las etapas de pago y envío.

## Revisa una pantalla directamente

Abre la [vista de prueba](https://diego-poblete.github.io/transferenciaswebmobile/?preview=remitente), elige **Pantalla** y pulsa **Ver**. Puedes copiar la dirección del navegador para volver a la misma pantalla luego de publicar cambios. Los pasos del formulario muestran datos ficticios. Las consultas, las cotizaciones, los comprobantes y WhatsApp se simulan en el navegador, y Google Analytics permanece desactivado en esta vista.

| Pantalla | Acceso directo |
| --- | --- |
| Inicio, cuenta y modo invitado | `?preview=acceso` |
| Remitente, cotización y destinatario | [Remitente](https://diego-poblete.github.io/transferenciaswebmobile/?preview=remitente) · [Cotización](https://diego-poblete.github.io/transferenciaswebmobile/?preview=cotizacion) · [Destinatario](https://diego-poblete.github.io/transferenciaswebmobile/?preview=destinatario) |
| Revisión antes de registrar | [Revisión de la solicitud](https://diego-poblete.github.io/transferenciaswebmobile/?preview=revision) |
| Cuenta bancaria y carga de comprobante | [Datos para pagar](https://diego-poblete.github.io/transferenciaswebmobile/?preview=cuenta-pago) |
| Sin cuenta asignada o recuperación de acceso | [Sin cuenta](https://diego-poblete.github.io/transferenciaswebmobile/?preview=sin-cuenta) · [Recuperar enlace privado](https://diego-poblete.github.io/transferenciaswebmobile/?preview=enlace-publico) |
| Comprobante, pago y cierre | [En revisión](https://diego-poblete.github.io/transferenciaswebmobile/?preview=comprobante-recibido) · [Pago confirmado](https://diego-poblete.github.io/transferenciaswebmobile/?preview=pago-confirmado) · [Transferencia completada](https://diego-poblete.github.io/transferenciaswebmobile/?preview=transferencia-enviada) |
| Error de consulta | [Solicitud no encontrada](https://diego-poblete.github.io/transferenciaswebmobile/?preview=error-seguimiento) |

Para revisar un cambio local de frontend, sirve la carpeta del proyecto con un servidor estático y añade la misma consulta a la URL, por ejemplo `http://localhost:8000/?preview=cuenta-pago`. Esta prueba verifica el contenido y comportamiento de la interfaz con escenarios conocidos. La entrega de correos y la configuración real de cuentas se verifican con el flujo de Apps Script.

## Activa el acceso con cuenta

La portada ofrece **Iniciar sesión**, **Crear cuenta** y **Continuar como invitado**. En [README_AUTH.md](README_AUTH.md) están los cinco pasos para configurar Supabase Auth, las tablas privadas y el retorno al sitio. Un enlace privado de seguimiento abre la solicitud directamente. La vista `?preview=acceso` permite probar los modales con datos ficticios.

## Activa Google Analytics 4

1. En Google Analytics, crea o selecciona un **flujo de datos web** y copia su ID de medición `G-…`. En ese flujo, apaga **Medición mejorada** antes de publicar el ID. La web ya envía vistas y acciones de forma manual. Así evitas duplicados y la captura automática de URLs de seguimiento y de enlaces de WhatsApp. [Medición mejorada](https://support.google.com/analytics/answer/9216061) · [Vistas de página manuales](https://developers.google.com/analytics/devguides/collection/ga4/views)
2. En `app.js`, pega tu ID en `CONFIG.GA_MEASUREMENT_ID` y publica en GitHub Pages. El campo vacío mantiene desactivada la etiqueta. Este cambio solo requiere publicar el frontend.
3. Abre el sitio público con `?analytics_debug=1` y revisa **DebugView** en GA4. Para probar los eventos sin registrar una solicitud, cambia de pantalla en el formulario o consulta un código de prueba. Para comprobar `generate_lead`, registra una solicitud real de prueba con datos ficticios que controles. [DebugView](https://support.google.com/analytics/answer/7201382)

| Eventos | Cuándo se registran |
| --- | --- |
| `page_view` | Al entrar a cada uno de los tres pasos o al seguimiento. La URL medida identifica la pantalla. |
| `form_start`, `form_submit` | Primera interacción con un campo y primer intento de registro válido de ese formulario. |
| `generate_lead` | Apps Script confirma el registro de la solicitud. Es el evento que puedes marcar como clave. |
| `search`, `select_content` | Se consulta un código de seguimiento o se pulsa uno de los enlaces de WhatsApp. |
| `quote_pair_changed` | Cambia el par de monedas de la cotización. |
| `tracking_status_view`, `tracking_refresh` | Se muestra un estado nuevo o se actualiza manualmente el seguimiento. |
| `payment_details_copy`, `tracking_link_copy`, `receipt_upload` | Se copian datos de pago o el enlace de seguimiento, o hay un resultado de carga de comprobante. |

La instrumentación envía nombres de pantalla, códigos de moneda y resultados predefinidos. Excluye códigos de solicitud, claves, importes, datos personales, datos bancarios y contenido de comprobantes. Para desglosar informes por valores como `tracking_status`, `copy_target` o `result`, configúralos como dimensiones personalizadas de evento. [Eventos recomendados](https://developers.google.com/analytics/devguides/collection/ga4/reference/events) · [Dimensiones personalizadas](https://support.google.com/analytics/answer/14239696)

## Configura medios de pago, tasas y WhatsApp

1. Reemplaza **Code.gs** en Apps Script, guarda y ejecuta **instalarTriggers**. Se crea **Configuracion** y se añaden **Nacionalidad**, **Titular del medio de pago** y **Correo del medio de pago** en AB–AD de **Solicitudes**. Publica una versión nueva de la implementación existente para conservar su URL **/exec**.
2. En **Configuracion**, una fila `MEDIO_PAGO` usa **Origen** como código de país (por ejemplo `US`) o `TODOS`. Escribe el nombre del medio en **Valor**, deja **Destino** vacío y activa la fila con `SI`. En **Cuentas_Pago → P**, escribe el mismo nombre del medio si una cuenta aplica a ese medio específico. Una regla con P vacío funciona para transferencias bancarias y para la versión anterior del formulario.
3. Una fila `TASA` usa códigos de moneda en **Origen** y **Destino**. Escribe un número positivo en **Valor** equivalente a cuánto recibe el destinatario por una unidad de origen, y activa con `SI`. La tasa manual tiene prioridad y aplica solo al sentido elegido. Apps Script comprueba la tasa al registrar. La cotización automática sigue disponible para los pares sin una tasa manual activa. El equivalente en USD que usa la asignación de cuenta mantiene su cálculo independiente.
4. En **Operadores**, confirma el **WhatsApp** con prefijo internacional y el **Nombre**. En **Solicitudes → AA**, selecciona ese nombre como **Operador a cargo**. El enlace privado usa su WhatsApp al actualizar estado. Con una solicitud sin operador asignado, marca a un operador como `SI` en **Operadores → Principal** para usar su WhatsApp. El resumen usa `CORREO_OPERACIONES` y la pantalla de recuperación utiliza el número general.
5. Para cambiar el estado, usa el desplegable de la columna **C**. Marca **2 - Pago OK** al verificar el abono y luego **3 - Transferencia OK** al completar el envío. Si Sheets bloquea la edición de C a un editor, revisa **Datos → Proteger hojas e intervalos**. [Permisos de intervalos en Sheets](https://support.google.com/docs/answer/1218656)

### Bancos de destino y medios de pago por país

En **Destinatario**, el selector muestra bancos y entidades del país de destino. Para Chile, Estados Unidos, Colombia, Perú y Brasil, **Otro banco o entidad** permite escribir un nombre fuera del listado. En Venezuela, **Pago Móvil** requiere un teléfono y **Transferencia bancaria** requiere una cuenta de 20 dígitos que comienza con el código del banco elegido. [Catálogo de entidades del BCV](https://www.bcv.org.ve/system/files/documentos/ibp_activas_en_el_scce_2025.pdf)

Los medios de la tabla son ejemplos para el país de **origen**. Al ejecutar `instalarTriggers`, los ejemplos que falten se agregan con **Activa = NO** en **Configuracion** y **Configuracion_Pruebas**. Para ofrecer uno en la web, activa su fila en **Configuracion** y verifica su regla en **Cuentas_Pago**. La vista previa **Cotización** permite probar los ejemplos con los seis orígenes.

| Origen | Ejemplos para configurar | Referencia |
| --- | --- | --- |
| Chile `CL` | Transferencia desde CuentaRUT | [Bancos fiscalizados por la CMF](https://www.cmfchile.cl/portal/principal/623/w4-propertyvalue-29280.html) · [Transferencias con CuentaRUT](https://nwm.bancoestado.cl/content/bancoestado-public/cl/es/home/home/centro-de-ayuda/productos/cuentas/cuentarut/-cuales-son-los-montos-maximos-de-transferencias-con-mi-cuentaru.html) |
| Estados Unidos `US` | Zelle, Transferencia BofA, ACH, Wire doméstico | [Directorio FDIC](https://banks.data.fdic.gov/bankfind-suite/bankfind) · [Zelle](https://www.zellepay.com/faq/who-can-i-send-money-zelle) · [ACH](https://www.federalreserve.gov/paymentsystems/fedach_about.htm) · [Fedwire](https://www.federalreserve.gov/paymentsystems/fedfunds_about.htm) |
| Venezuela `VE` | Pago Móvil | [Banco Central de Venezuela](https://www.bcv.org.ve/) |
| Colombia `CO` | Bre-B, Nequi, DaviPlata | [Entidades supervisadas](https://www.superfinanciera.gov.co/publicaciones/10115956/entidades-sujetas-a-prestar-el-servicio-de-ordenes-de-pago-o-transferencias-de-fondos-inmediatas/) · [Bre-B](https://www.banrep.gov.co/es/bre-b/preguntas-frecuentes) |
| Perú `PE` | Transferencia interbancaria (CCI), Yape, Plin | [Directorio de la SBS](https://www.sbs.gob.pe/app/pp/empresasweb/Paginas/EmpCaptarDep.aspx) · [Pagos minoristas del BCRP](https://www.bcrp.gob.pe/docs/Sistema-Pagos/articulos/estrategia-de-interoperabilidad-2024.pdf) |
| Brasil `BR` | Pix, Transferencia TED | [Instituciones del BCB](https://dadosabertos.bcb.gov.br/dataset/relacao-de-instituicoes-em-funcionamento-no-pais) · [Pix](https://www.bcb.gov.br/estabilidadefinanceira/pix-sobre) · [TED](https://www.bcb.gov.br/meubc/faqs/p/o-que-e-transferencia-eletronica-disponivel-ted) |

Al terminar, **Recordar en este dispositivo** permite recuperar una solicitud registrada durante 24 horas. Actívalo en un navegador personal. El enlace guardado contiene el acceso original de seguimiento. En la portada puedes abrirlo o quitarlo.
