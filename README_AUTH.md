# Cuentas de Transferencias Express con Supabase

## 1. Crea un proyecto gratuito

En [Supabase](https://supabase.com/dashboard), crea un proyecto en una organización **Free**. El plan incluye Auth y PostgreSQL dentro de sus cuotas. Puede pausar un proyecto inactivo y no incluye respaldos automáticos. Conserva por separado tu política de respaldo y retención para documentos y cuentas guardados. [Cuotas de Supabase](https://supabase.com/pricing)

## 2. Crea las tablas y activa los permisos

En **SQL Editor → New query**, pega [supabase_schema.sql](supabase_schema.sql) y pulsa **Run**. En **Table Editor**, comprueba que existan `profiles`, `saved_recipients` y `user_transfers`, todas con RLS activo. El perfil se crea cuando se registra una cuenta. La agenda y el historial quedan vinculados al identificador interno de esa cuenta. El historial contiene la clave privada del seguimiento para abrirlo desde otro dispositivo. Trátala como una credencial y evita exportarla junto al resumen de envíos. [Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security)

## 3. Habilita el correo y, si lo necesitas, Google

En **Authentication → Sign In / Providers**, activa **Email** y elige si vas a exigir confirmación. Para clientes reales, activa la confirmación y configura un proveedor SMTP en **Authentication → Emails → SMTP Settings**. El correo de prueba integrado solo envía a miembros del equipo del proyecto. El SMTP personalizado está disponible en Supabase Free. Su proveedor, remitente y cuotas se gestionan aparte. [SMTP de Supabase](https://supabase.com/docs/guides/auth/auth-smtp)

Con el correo predeterminado de Supabase, solicita un enlace nuevo después de publicar la versión web `2026.12.10.2` y ábrelo en el mismo navegador. Puedes abrirlo en otra pestaña del mismo perfil. El navegador elimina el verificador compartido al consumirlo o al detectar que pasó su vigencia local de 30 minutos. La sesión sigue en la pestaña.

Para recuperación y confirmación desde otro navegador, habilita el envío SMTP propio y configura las plantillas **Reset password** y **Confirm signup** con los enlaces siguientes. Sustituye únicamente el contenido visible si quieres ajustar el mensaje. La web abre la recuperación y el cliente pulsa **Verificar enlace** antes de elegir otra contraseña. [Plantillas de Supabase](https://supabase.com/docs/guides/auth/auth-email-templates)

```html
<!-- Reset password -->
<p><a href="{{ .SiteURL }}?token_hash={{ .TokenHash }}&amp;type=recovery">Cambiar contraseña</a></p>

<!-- Confirm signup -->
<p><a href="{{ .RedirectTo }}?token_hash={{ .TokenHash }}&amp;type=email">Confirmar correo</a></p>
```

Para **Continuar con Google**, activa **Google** en el mismo panel. Crea un cliente OAuth web en Google, copia allí la URL **Callback URL** que muestra Supabase y guarda en Supabase el **Client ID** y **Client Secret**. [Configuración de Google OAuth](https://supabase.com/docs/guides/auth/social-sign-in/auth-google)

## 4. Copia las claves públicas y registra las URLs

En **Project Settings → API Keys** o **Connect**, copia la URL del proyecto y su clave **Publishable** o **anon** en `CONFIG` de [auth.js](auth.js). La integración normaliza la URL si incluye `/rest/v1`. Mantén las claves `service_role`, `sb_secret_…` y del proveedor SMTP en sus paneles correspondientes.

En **Authentication → URL Configuration**, configura **Site URL** y agrega a **Redirect URLs** las direcciones exactas en las que sirves la web, incluida la ruta si tiene un subdirectorio. Para pruebas locales puedes agregar `http://127.0.0.1:8000/`. Cuando cambies de dominio, agrega la nueva URL y actualiza **Site URL**. El retorno se calcula desde la página abierta. Los datos siguen en la misma cuenta y el cliente inicia sesión de nuevo en el nuevo dominio. Para que los correos operativos futuros apunten a la nueva web, actualiza también la URL pública del despliegue de Apps Script como parte de esa migración. [URLs de retorno](https://supabase.com/docs/guides/auth/redirect-urls)

## 5. Prueba y publica

- Antes de conectar las claves, usa `?preview=acceso` para recorrer la portada y los modales sin crear cuentas. Si sirves la carpeta localmente, abre `http://127.0.0.1:8000/?preview=acceso`.
- En el alojamiento de producción, prueba alta, confirmación, inicio, recuperación y cierre. Usa dos cuentas de prueba y verifica que cada una vea su perfil, agenda e historial. Registra una solicitud ficticia, ábrela desde **Mis envíos** y verifica también el enlace privado en una ventana de invitado.
- Publica los archivos con tu tarea de VS Code. GitHub Pages sirve la vista de prueba. Usa un alojamiento apto para transacciones comerciales para recibir credenciales reales, como Firebase Hosting en modo estático o tu alojamiento de producción. Apps Script conserva el registro, los comprobantes, los estados y los avisos. [Límites de GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) · [Alojamiento estático](https://firebase.google.com/docs/hosting/quickstart)

## Diagnóstico en vivo

Abre `?audit=1` en el sitio. El panel comprueba Supabase Auth, el contrato de las tablas, los permisos anónimos, Apps Script a través de CORS y los eventos del frontend. Puedes repetir la prueba con **Volver a comprobar** o abrirla desde la consola con `window.runIntegrationAudit()`.

El diagnóstico usa lecturas de cero filas o recuentos y un POST de consulta de seguimiento sin clave. Una denegación `42501` confirma que la tabla existe y que el rol anónimo carece del permiso de lectura que el esquema reserva a las sesiones. En un navegador con sesión, el diagnóstico también valida los nombres de columnas. La prueba anónima se ejecuta por separado y prescinde del token de la sesión. Un recuento de cero describe qué puede ver ese rol en esa prueba. Para verificar el aislamiento entre usuarios, usa dos cuentas de prueba. [Permisos de la Data API](https://supabase.com/docs/guides/api/securing-your-api)

Para restringir el registro y las solicitudes al equipo durante QA, activa el [acceso piloto con clave diaria](README_PILOTO.md).

## Seis pruebas con datos ficticios

La [guía de pruebas móvil](https://diego-poblete.github.io/transferenciaswebmobile/qa.html) incluye 46 casos con datos para copiar, pasos y resultados esperados. Cubre el recorrido básico, cuentas de correo y Google, recuperación, invitados, dos cuentas separadas y cambio de dominio.

Abre primero [el diagnóstico publicado](https://diego-poblete.github.io/transferenciaswebmobile/?audit=1). Para las pruebas con cuenta, usa un alojamiento apto para transacciones o `http://127.0.0.1:8000/` desde la carpeta del proyecto. Si pruebas en local, inicia `python3 -m http.server 8000 --bind 127.0.0.1`. En GitHub Pages la prueba de los formularios usa `?preview=acceso`. Usa un correo que controles para recibir enlaces o confirmaciones. Los ejemplos suponen una cuenta Gmail con alias. Sustituye `tuusuario` por tu usuario. Evita realizar pagos y coordina las filas QA con el operador.

| Campo | Invitado | Cliente con cuenta |
| --- | --- | --- |
| Nombre remitente | Remitente QA Invitado | Camila Pruebas |
| Correo del remitente y del medio de pago | `tuusuario+te-qa-invitado@gmail.com` | `tuusuario+te-qa-cuenta@gmail.com` |
| Documento | `DOC-QA-INV-001` | `DOC-QA-CTA-001` |
| Nacionalidad | Chilena | Chilena |
| WhatsApp de prueba | `+56`, `900000001` | `+56`, `900000002` |
| Origen, destino y monto | Chile → Venezuela, 10.000 CLP | Chile → Venezuela, 20.000 CLP |
| Medio y titular | Transferencia bancaria, Remitente QA Invitado | Transferencia bancaria, Camila Pruebas |
| Referencia | `QA-INVITADO` | `QA-SUPABASE` |
| Destinatario y documento | Destino QA Invitado, `V-12345678` | Destino QA Camila, `V-12345678` |
| Banco, método y cuenta | `0115 · Banco Exterior`, Transferencia bancaria, `01150000000000000001` | `0115 · Banco Exterior`, Transferencia bancaria, `01150000000000000000` |
| Correo del destinatario | Vacío | Vacío |

1. **Registro.** Crea la cuenta **Camila Pruebas** con el correo de la tabla y una contraseña nueva de prueba, por ejemplo `T3-Prueba-2026-SoloQA!` en un entorno aislado. Con alta inmediata podrás continuar. En Supabase, revisa el UUID de la cuenta en **Authentication → Users** y busca ese UUID en **Table Editor → profiles → id**. Debe haber una fila con el nombre registrado.
2. **Invitado.** Abre una ventana privada, elige **Continuar como invitado** y registra los datos de la primera columna. Confirma la fila `QA-INVITADO` en **Solicitudes** y que el mismo código abre el seguimiento privado. En la consola, verifica que el registro se complete sin errores de Supabase.
3. **Solicitud con cuenta.** Inicia sesión y registra los datos de la segunda columna con la casilla de agenda activa. Confirma el mismo `TRF` en **Solicitudes** y **user_transfers**, y revisa **profiles** y **saved_recipients**. Los datos de depósito aparecen si una regla operativa de **Cuentas_Pago** coincide con el corredor, medio y monto cotizado. Si repites con el mismo banco y cuenta, debes ver dos códigos distintos y un solo destinatario.
4. **Recarga.** Ve al formulario de una solicitud nueva, recarga en la misma pestaña y confirma que sigues en tu cuenta. Revisa el autocompletado del remitente. En el Paso 3 carga el destinatario guardado. Comprueba Venezuela, banco `0115`, Transferencia bancaria y los 20 dígitos con ceros iniciales.
5. **Tu cuenta.** Cambia el nombre a **Camila QA Actualizada**, guárdalo y vuelve a abrir **Mis datos**. En **Destinatarios**, elimina el destinatario de prueba y confirma que desaparezca del selector. En **Mis envíos**, abre el `TRF` de la prueba 3 y comprueba que su estado coincide con **Solicitudes**.
6. **Salida.** Pulsa **Cerrar sesión**. Confirma que vuelves a **¿Cómo quieres continuar?**, que el botón aparece como **Entrar** y que al elegir invitado el formulario empieza limpio. Los enlaces privados de seguimiento siguen funcionando como credenciales independientes de la cuenta.
