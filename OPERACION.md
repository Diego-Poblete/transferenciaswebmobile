# Pruebas y monitoreo de Transferencias Express

La planilla operativa contiene **Pruebas_Solicitudes** e **Incidentes_WEB**. Los enlaces de prueba abren el resultado guardado con datos ficticios. La simulación usa la lógica de cotización y selección de cuenta del registro real con la configuración del entorno seleccionado.

## Verifica la versión publicada

La web muestra **Versión web 2026.11.28.6** en el pie. Para revisar las etapas del seguimiento, abre una vista previa de la hoja de pruebas o la [vista previa de transferencia enviada](https://diego-poblete.github.io/transferenciaswebmobile/?preview=transferencia-enviada).

### Cuando haya cambios de API

1. En **Base de Datos Transferencias**, abre **Extensiones → Apps Script**. Reemplaza el contenido con el [Code.gs](Code.gs) de esta versión y guarda.
2. Ejecuta **instalarTriggers** desde la cuenta administradora. Regresa a la planilla y recarga. Comprueba que aparece el menú **Pruebas Express**.
3. En Apps Script, ve a **Implementar → Administrar implementaciones → Editar → Nueva versión → Implementar**. Conserva el mismo `/exec`.
4. Abre el `/exec?health=1`. La respuesta esperada incluye `ok: true`, `version: "2026.11.28.4"` y las comprobaciones `solicitudes`, `configuracion`, `pruebas`, `demo` e `incidentes` en `true`.
5. Ejecuta las filas de prueba después de activar la API. [Implementaciones de Apps Script](https://developers.google.com/apps-script/concepts/deployments)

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

## Lee y atiende los incidentes

| Código | Qué indica | Primera revisión |
| --- | --- | --- |
| `JS_ERROR` | Fallo de JavaScript detectado en el navegador | Reproduce la pantalla con la versión anotada en móvil y desktop |
| `CONFIG_ERROR` o `RATE_FALLBACK` | Fallo de configuración o uso de una tasa de respaldo | Revisa `?health=1`, `?config=1` y el proveedor |
| `REGISTER_ERROR`, `TRACKING_ERROR`, `RECEIPT_ERROR` | Una operación web no obtuvo una respuesta válida | Consulta **Ejecuciones** de Apps Script para el mismo momento. Conserva el reintento de la misma solicitud si el registro quedó pendiente |
| `REGISTER_SLOW`, `TRACKING_SLOW`, `RECEIPT_SLOW` | Operación completada sobre 4 s, 3 s y 6 s, respectivamente | Compara tiempos por versión y revisa llamadas a Sheets, Drive o Gmail |
| `SERVER_ERROR`, `PAYMENT_RULES_ERROR` | Excepción de la API o de la selección de cuenta | Revisa la versión desplegada y ejecuta un caso equivalente en la hoja de pruebas |
| `MAIL_ERROR`, `MAIL_STATE_ERROR`, `OPERATOR_SETTINGS_ERROR`, `NO_OPERATOR` | Fallo de notificación o configuración de operadores | Revisa la cuenta emisora, los permisos, las cuotas y la pestaña Operadores |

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
| Esta etapa | Reducir el acceso a datos del seguimiento. Para solicitudes nuevas, usar un enlace con una clave no adivinable para datos sensibles. Revisar permisos del archivo y de Drive por rol | Antes de ampliar operación, verificar que un código público no revele datos personales y que operadores y colaboradores tengan acceso únicamente a lo necesario |
| Próxima iteración | Revisar móvil real y las métricas web en percentil 75. Priorizar la pantalla con más fallos y los pasos con más abandono | LCP ≤ 2,5 s, INP ≤ 200 ms, CLS ≤ 0,1. Comparar antes y después de cada publicación y segmentar por móvil. [Core Web Vitals](https://web.dev/articles/vitals) |
| Próxima iteración | Medir latencia de cotización, registro, tracking y comprobante con métricas de éxitos y errores. Los incidentes muestreados sirven para diagnosticar y las métricas completas para calcular tasas | Revisar semanalmente errores por cada 100 intentos y percentil 95 de latencia. Mantener el avance por paso en GA4 cuando esté activado |
| Próxima iteración | Rama de pruebas, casos sintéticos en CI y revisión de cambios antes de fusionar. Añadir una prueba de salud posterior a cada despliegue | Revisar regresiones detectadas antes de publicar, fallos por publicación y tiempo para revertir. [Comprobaciones de estado de GitHub](https://docs.github.com/en/pull-requests/reference/status-checks) |
| Al crecer | Migrar las solicitudes a una base de datos transaccional, usar una cola para notificaciones y definir restauración de respaldos. Mantener Sheets como panel operativo si sigue siendo útil | Revisar cuotas, concurrencia, errores de Drive/Gmail y tiempos de escritura. Considerar la migración cuando los límites o las esperas afecten la operación de forma recurrente. [Cuotas de Apps Script](https://developers.google.com/apps-script/guides/services/quotas) |
