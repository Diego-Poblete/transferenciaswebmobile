# Cambios de Transferencias Express

Los identificadores de versión de la web y la API se registran en cada publicación. Usa la versión y el código de incidente para localizar el cambio relacionado en GitHub.

## 2026.11.30.5 · Web y 2026.11.30.3 · API

- La clave de `Acceso_Piloto` y sus sesiones vencen a las 04:00 de Santiago de Chile. El activador actualiza la clave visible en la planilla después del corte diario.

## 2026.11.30.4 · Web y 2026.11.30.2 · API

- Acceso piloto opcional con clave por hora en `Acceso_Piloto`, validación de solicitudes en Apps Script y controles de registro y datos de cuenta en Supabase.

## 2026.11.30.3 · Web

- Diagnóstico de solo lectura con `?audit=1` para Supabase, acceso anónimo, Apps Script y eventos del frontend.
- La configuración de Supabase admite la URL raíz y la variante que termina en `/rest/v1`.

## 2026.11.30.2 · Web

- Supabase Authentication integra registro, inicio, recuperación y Google. PostgreSQL con RLS aísla perfil, agenda e historial por cuenta.
- El historial abre el seguimiento privado de Apps Script y se sincroniza después de confirmar la solicitud en Sheets.

## 2026.11.30.1 · Web y API

- Portada con inicio de sesión, registro y modo invitado. Incluye verificación y recuperación de cuenta mediante Firebase Authentication cuando el proyecto y el alojamiento están configurados.
- El remitente conserva los correos de acceso y cierre. Angel recibe un resumen diario de pendientes. La copia al destinatario se configura en Sheets.

## 2026.11.29.7 · Web y 2026.11.29.4 · API

- Los datos del seguimiento se abren con el enlace privado de la solicitud. El código `TRF` permite pedir acceso por correo.
- El remitente recibe un enlace al registrar y puede pedir uno temporal si pierde el anterior. La recuperación usa el correo de la solicitud, vence a las 24 horas y limita los reenvíos.

## 2026.11.29.6 · Web

- La revisión permite guardar un perfil opcional, cifrado y protegido con una clave. Desde el primer paso se puede cargar o eliminar el perfil de este navegador.
- Cada nueva solicitud exige volver a ingresar los documentos, el monto y el número o identificador de la cuenta de destino.

## 2026.11.29.5 · Web

- Se alinearon las flechas de los desplegables y el giro del ícono **Actualizar estado**.
- Los conectores, los pulsos y las partículas del seguimiento usan tonos naranjos.

## 2026.11.29.4 · Web y 2026.11.29.3 · API

- El formulario ofrece un selector de bancos por país de destino y permite escribir otras entidades fuera de Venezuela.
- La planilla incorpora ejemplos de medios de pago por origen con activación a cargo del operador. La vista previa los muestra para hacer pruebas.

## 2026.11.29.3 · Web y 2026.11.29.2 · API

- Comisión configurable en Sheets. La casilla **Activa** decide si se suma al total a depositar. El cliente ve el desglose y revisa los cambios antes de registrar.
- El operador registra el monto final transferido. El enlace original permite descargar un PDF con la solicitud y la transferencia confirmada en dos páginas.

## 2026.11.29.2 · Web

- El formulario recupera el borrador y el paso actual al recargar la misma pestaña.
- Si queda un registro por confirmar, **Verificar registro** conserva su código y clave. La revisión comprueba la tasa vigente antes de continuar.

## 2026.11.29.1

- La web sugiere el prefijo telefónico según el país aproximado de la conexión. Usa +1 como respaldo y respeta la selección manual.
- La calculadora muestra la fuente de la cotización y los enlaces a Binance P2P cuando la referencia del par viene de Binance.

## 2026.11.28.7 · Web

- Ante un error explícito de Apps Script, el navegador verifica el registro reenviando primero el mismo intento. Apps Script puede completar las notificaciones pendientes de la fila existente.

## 2026.11.28.6 · Web

- Si el registro pierde su respuesta, la web busca la misma solicitud con la clave del enlace original. Si hace falta reenviar, conserva el mismo ID y la misma clave de registro.

## 2026.11.28.5 · Web

- El seguimiento muestra las tres etapas en una barra horizontal con acciones de WhatsApp y Nueva solicitud.
- Cada etapa abre su detalle mediante toque o teclado. Los checks, los pulsos y la celebración respetan la preferencia de movimiento reducido.

## 2026.11.28.4

- Cada vista DEMO muestra el resultado guardado, la regla seleccionada, el tramo, el monto evaluado y la prioridad. Las cuentas de prueba se distinguen por su identificador ficticio.
- Los enlaces de casos sin cuenta o rechazados muestran el motivo del resultado. La columna Detalle incluye las condiciones aplicadas.

## 2026.11.28.3

- Entorno DEMO con cuentas ficticias, medios y tasas propios para comprobar límites y prioridades desde Sheets.
- La columna S de `Pruebas_Solicitudes` elige entre DEMO y las condiciones operativas. Se conservan los casos anteriores.
- La selección operativa excluye las cuentas ficticias identificadas con `DEMO-` o `FICTICIO-`.

## 2026.11.28.2

- Pruebas por lote desde `Pruebas_Solicitudes` con datos ficticios, código PRB y enlace al seguimiento simulado.
- Registro limitado de fallos y latencias en `Incidentes_WEB`. Las entradas llevan pantalla, código y versiones.
- Consulta pública `?health=1` con versión de API y estado de preparación de las pestañas operativas.
- Identificador de versión visible en la web y pruebas de regresión para validación, selección de cuenta y diagnóstico.

## 2026.11.28.1

- Revisión editable antes de registrar la solicitud, bancos venezolanos y validación de Pago Móvil.
- Medios, tasas manuales y operador de WhatsApp configurables desde Google Sheets.
