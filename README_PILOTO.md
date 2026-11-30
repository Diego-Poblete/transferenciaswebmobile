# Transferencias Express · Acceso de prueba por hora

Cada persona usa dos claves distintas. La primera es la **clave de prueba** que comparte el equipo y cambia al comenzar cada hora. La segunda es la **contraseña personal** que cada persona elige al crear su cuenta. Un invitado también usa la clave de prueba y puede continuar sin crear cuenta.

## 1. Elige dónde abrir la web

Para hacer el recorrido completo en un teléfono, usa un alojamiento HTTPS apto para el piloto, por ejemplo Cloudflare Pages. En **Workers & Pages → Create application → Pages**, conecta el repositorio `Diego-Poblete/transferenciaswebmobile`, elige `main`, deja **Framework preset** en **None** y usa `dist` como directorio de salida. En **Build command** pega lo siguiente. Al publicar recibirás una URL bajo `pages.dev`. [Sitios estáticos en Cloudflare Pages](https://developers.cloudflare.com/pages/framework-guides/deploy-anything/)

```sh
mkdir -p dist && cp index.html qa.html styles.css app.js auth.js 'check (1).svg' dist/
```

En Supabase, abre **Authentication → URL Configuration** y añade la URL HTTPS exacta a **Redirect URLs**, incluida la barra `/` final. Configura esa misma dirección como **Site URL** si el proyecto se usará para el piloto. Para las pruebas que envían correos operativos, la URL en `CONFIG.PUBLIC_URL` de Apps Script también debe apuntar al alojamiento HTTPS elegido. Cambia ese valor al editar `Code.gs` en el proyecto de Apps Script, antes de implementarlo. [URLs de retorno de Supabase](https://supabase.com/docs/guides/auth/redirect-urls)

Si solo quieres probar en tu computador, abre la carpeta del proyecto en VS Code y ejecuta `python3 -m http.server 8000 --bind 127.0.0.1`. Luego entra a `http://127.0.0.1:8000/` y añade esa dirección a **Redirect URLs** si probarás correos de Supabase. GitHub Pages se usa para la simulación y el diagnóstico. [Límites de GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits)

## 2. Prepara la validación una sola vez

1. En tu terminal ejecuta `openssl rand -hex 32`. Copia los 64 caracteres. Ese resultado es el secreto de los dos servidores. Compártelo exclusivamente entre Apps Script y Supabase. Los probadores recibirán la clave corta que genera la hoja.
2. En **Base de Datos Transferencias → Extensiones → Apps Script**, reemplaza `Code.gs` con [el archivo nuevo](Code.gs). Guarda. En **Configuración del proyecto → Propiedades del script**, agrega `TRANSFERENCIAS_PILOT_SECRET` con el resultado del comando anterior. Si la planilla es nueva, ejecuta primero `instalarTriggers`.
3. Ve a **Implementar → Administrar implementaciones → Editar**, elige **Nueva versión** y pulsa **Implementar**. Conserva la URL `/exec`. Abre esa URL con `?health=1` al final. Debe mostrar `ok: true`, `version: "2026.11.30.2"` y `pilotActive: false`.
4. En el **SQL Editor** de Supabase, ejecuta [supabase_pilot.sql](supabase_pilot.sql) después del esquema de cuentas. Esto prepara la validación desactivada. Ve a **Authentication → Hooks**, añade **Before User Created**, elige **Postgres**, esquema `public` y función `transfer_pilot_before_user_created`. Guarda. Si ya hay un hook en ese punto, revisa su lógica antes de reemplazarlo. [Configurar Auth Hooks](https://supabase.com/docs/guides/auth/auth-hooks)
5. Publica la web con tu tarea habitual de VS Code. En la dirección HTTPS elegida, comprueba que el pie muestra **Versión web 2026.11.30.4** y que `?audit=1` responde. Si aparece el cuadro «No pudimos comprobar el acceso», primero revisa que el mismo `/exec` tenga la versión nueva.

## 3. Activa el piloto y obtén la clave

1. En Supabase **SQL Editor**, abre una consulta nueva. Pega lo siguiente y reemplaza el texto `PEGA_EL_SECRETO_DEL_PASO_2` con el mismo secreto de Apps Script. Ejecuta la consulta una sola vez. Ese texto se pega en el editor privado de Supabase.

   ```sql
   update transfer_pilot.settings
   set signing_secret = 'PEGA_EL_SECRETO_DEL_PASO_2', enabled = true
   where singleton;
   ```

2. En Apps Script, arriba junto a **Ejecutar**, selecciona `activarAccesoPiloto` y pulsa **Ejecutar**. Autoriza el control de planilla y activadores si Google lo solicita. La hoja **Acceso_Piloto** se prepara automáticamente. El diagnóstico `/exec?health=1` debe indicar `pilotActive: true`.
3. Regresa a **Base de Datos Transferencias → Acceso_Piloto**. Copia **B2 · Clave vigente**. Compártela por privado junto con la URL HTTPS. **D2** muestra la hora de vencimiento en Chile. Mantén restringido quién tiene acceso a la planilla operativa.
4. Si cambió la hora y B2 aún muestra la clave anterior, recarga la planilla y usa **Pruebas Express → Actualizar clave del piloto**. El activador actualiza la celda normalmente en los primeros cinco minutos. El servidor vence la clave anterior al cambio de hora. [Activadores por tiempo de Apps Script](https://developers.google.com/apps-script/guides/triggers/installable#time-driven_triggers)

## 4. Crea una cuenta de prueba

1. Abre la URL HTTPS en una ventana privada. Pega primero una clave incorrecta. Debes seguir en **Acceso de prueba**.
2. Pega la clave de B2. Debe aparecer **¿Cómo quieres continuar?**. Toca **Crear cuenta**, escribe `Camila Pruebas`, usa un correo tuyo que puedas abrir y elige una contraseña personal nueva con un mínimo de seis caracteres. Repite la contraseña y toca **Crear mi cuenta**.
3. Si Supabase tiene alta inmediata, se abre el formulario. Si exige confirmación, abre el correo, sigue su enlace y usa la clave vigente si el teléfono te la pide. Si no recibes el mensaje, comprueba que el proveedor de correo de Supabase esté listo para ese destinatario. [Configuración de correo en Supabase](https://supabase.com/docs/guides/auth/auth-smtp)
4. En Supabase, busca el correo en **Authentication → Users**. Copia el ID de ese usuario y búscalo en **Table Editor → profiles**. Debe haber una sola fila con ese ID. Después cierra sesión y vuelve a entrar con tu contraseña personal.
5. Abre una segunda ventana privada y prueba **Continuar como invitado**. Comprueba que pide la clave vigente antes de cotizar. Desde una pestaña ya abierta, espera la hora indicada en D2 y comprueba que reaparece **Acceso de prueba**. Al ingresar la clave nueva puedes continuar con tus datos en esa pestaña.

Mientras esté activo el piloto, el alta se prueba por correo y contraseña. **Continuar con Google** se habilita al terminar el piloto. Las vistas `?preview=acceso`, `?audit=1` y `qa.html` siguen disponibles para ejemplos ficticios y lecturas de diagnóstico. Consultar un envío real sigue requiriendo también su enlace privado.

## 5. Termina el piloto

En Apps Script ejecuta `desactivarAccesoPiloto`. La planilla borra la clave visible y la API muestra `pilotActive: false`. Luego ejecuta en Supabase **SQL Editor** lo siguiente para quitar el requisito de prueba. El hook puede permanecer instalado, con el piloto desactivado permite el registro normal.

```sql
update transfer_pilot.settings set enabled = false, signing_secret = null where singleton;
```

Si vuelves a activar el piloto, configura el mismo secreto en Supabase y Apps Script antes de ejecutar `activarAccesoPiloto`. Los dos servicios deben quedar activos o desactivados en conjunto. Para separar por completo las solicitudes ficticias, conecta el alojamiento de QA a una copia de la planilla y a un proyecto de Supabase de pruebas.
