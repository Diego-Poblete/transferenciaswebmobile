# Cambios de Transferencias Express

Los identificadores de versión de la web y la API se registran en cada publicación. Usa la versión y el código de incidente para localizar el cambio relacionado en GitHub.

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
