# Liquid Glass UI para Transferencias Express

**Dark Obsidian & Luminous Amber** es el estándar visual del repositorio. Aplica estos tokens a cada vista, formulario, diálogo o alerta nueva. El tema se cambia desde `styles.css` y sus clases semánticas.

## Tokens

| Uso | Tokens |
| --- | --- |
| Lienzo | `--bg-obsidian` #05070A, `--bg-shell` #090B10, `--bg-shell-end` #0F131D |
| Superficies | `--glass-bg`, `--glass-bg-elevated`, `--glass-blur`, `--glass-border`, `--glass-specular`, `--glass-shadow` |
| Reflejos | `--halo-warm`, `--halo-cold`, `--glass-pointer`, `--grain-opacity` |
| Acción principal | `--amber-start` #FF8A00, `--amber-mid` #F97316, `--amber-end` #EA580C, `--amber-glow`, `--amber-ink` |
| Importes | `--amber-gold` #FFB703, cifras tabulares |
| Confirmación y WhatsApp | `--emerald-start`, `--emerald-end`, `--emerald-text`, `--emerald-ink`, `--emerald-border` |
| Texto | `--text-primary` #F8FAFC, `--text-secondary` #94A3B8, `--text-control`, `--text-placeholder` |
| Campos y errores | `--glass-input-bg`, `--input-outline`, `--focus-ring`, `--error-text`, `--error-border`, `--error-bg` |
| Forma y escala | `--radius-card` 22 px, `--radius-control` 14 px, `--radius-pill`, `--control-size` 48 px, `--shell-width` 480 px |

Añade los valores de color nuevos a `:root` y referencia los tokens desde los componentes. El fondo, los halos y la textura SVG fija se aplican una vez en el lienzo. Reserva el ámbar para acciones principales, importes y avance. Usa esmeralda para éxito y WhatsApp.

## Componentes y marcado

| Clase | Uso |
| --- | --- |
| `.glass-surface` | Tarjetas y contenedores con reflejo especular |
| `.glass-surface-elevated` | Superficies con mayor opacidad, como barras y paneles superpuestos |
| `.glass-input` | Campos con borde perceptible y foco ámbar |
| `.select-wrap` | Contenedor para un selector nativo con flecha centrada y espacio lateral para el texto |
| `.btn-amber-glow` | Acción principal, combinada con `.button` |
| `.btn-glass-secondary` | Navegación y acciones secundarias, combinada con `.button` |
| `.btn-whatsapp-glow` | Enlace a WhatsApp, combinado con `.button` |
| `.badge-amber` y `.badge-emerald` | Indicadores de atención y confirmación |
| `.glass-modal` | Diálogo nativo, con título accesible y manejo de foco |
| `.glass-toast` | Mensajes breves con `role="status"` o `role="alert"` según corresponda |
| `.glass-divider` | Separador, normalmente en un `<hr>` |

```html
<section class="card glass-surface" aria-labelledby="detalle-title">
  <h2 id="detalle-title">Detalle de la transferencia</h2>
  <span class="badge-emerald">Pago confirmado</span>
  <hr class="glass-divider">
  <label class="field" for="detalle-correo">Correo electrónico</label>
  <input id="detalle-correo" class="glass-input" type="email">
  <button class="button btn-amber-glow" type="button">Guardar</button>
</section>

<dialog class="glass-modal" aria-labelledby="dialog-title">
  <h2 id="dialog-title">Confirmar cambio</h2>
  <form method="dialog">
    <button class="button btn-glass-secondary" value="cancel">Cerrar</button>
  </form>
</dialog>

<p class="glass-toast" role="status">Cambios guardados.</p>
```

Conserva los IDs, los roles, los estados ARIA y las clases funcionales cuando modifiques una pantalla existente. Delega el foco a los elementos nativos.

En seguimiento, la tarjeta de datos bancarios combina `.card.glass-surface`, el alias en `.badge-amber`, el monto en una `.glass-surface-elevated` y una lista semántica `<dl>`. Usa `.button.btn-glass-secondary` para copiar y `.glass-toast` con `role="status"` para confirmar la acción durante dos segundos.

La tarjeta de recuperación del seguimiento usa `.card.glass-surface`, el campo de correo `.glass-input` y un botón `.btn-amber-glow`. El resultado se anuncia con `role="status"`. Cuando un acceso pierde vigencia, el foco va al encabezado de recuperación.

La barra inferior `.action-bar.tracking-bar` usa cristal reforzado con `--glass-tracking-blur`, borde especular y relleno de área segura. Coloca `.timeline-horizontal` encima de la fila de WhatsApp y Nueva solicitud. Cada `.timeline-step` tiene un área táctil de 48 px, un nombre accesible con su estado y `aria-current="step"` cuando corresponde. Los conectores son decorativos.

`#node-detail-popover` reutiliza `.glass-modal` y aparece sobre la barra con fondo difuminado. El diálogo toma la descripción de `.node-description` y muestra la insignia del estado. Admite toque, Enter y Espacio para abrir, y Entendido, Escape o un toque fuera para cerrar y devolver el foco a la etapa.

Las opiniones de la portada usan `.review-card` sobre `.card.glass-surface`. Con dos o más tarjetas, `#reviews-rail` se mueve automáticamente. Al tocar o deslizar, pausa durante cinco segundos sin actividad y retoma la velocidad de forma gradual. Si se navega con el teclado, se mantiene quieto mientras el carrusel tenga foco visible. Las tarjetas completas se leen en `#reviews-list`. Las copias visuales se excluyen del árbol accesible. Con movimiento reducido se omiten las copias y el desplazamiento automático. `#feedback-dialog` conserva los cinco controles de selección nativos, foco visible y permiso de publicación opcional, desmarcado al abrir.

El rol combina texto con un avión de papel para **Remitente** y una bandeja de entrada para **Destinatario**. El icono decorativo usa el mismo ámbar en ambos casos. Las entradas temporales llevan la etiqueta **Prueba interna** y se muestran sin estrellas. En el Motion Lab, las dos variantes flotantes usan `.glass-surface-elevated`, mantienen el foco en el formulario y aparecen sin desplazamiento con movimiento reducido.

En el formulario, `#wizard-review-toast` aplica la variante lateral sobre la barra de acciones unos cuatro segundos después de comenzar. Reutiliza las tarjetas públicas de reseñas, conserva el foco y permite pulsar los controles de debajo. Es una copia visual y queda fuera del árbol accesible. Se oculta si se abre un diálogo, aparece el teclado móvil o se abandona el formulario. Su animación se desactiva con movimiento reducido.

La guirnalda de fin de año aparece sobre el progreso del formulario. Usa los tonos ámbar y esmeralda, con un balanceo corto que se pausa al editar. Con movimiento reducido permanece estática. `initHolidayGarland()` la muestra del 18 de diciembre de 2026 al 1 de enero de 2027 en la zona horaria de Santiago. Para retirar el código temporal, elimina el bloque `#holiday-garland`, los estilos de la guirnalda y la función con su llamada.

La vista de prueba usa `.card.glass-surface`, un selector `.glass-input` con etiqueta y los botones del sistema. Añade los escenarios nuevos como opciones del selector y reutiliza las vistas reales con datos ficticios.

La portada de acceso presenta las opciones de cuenta y envío como invitado en una `.card.glass-surface`. El registro, el inicio de sesión y la recuperación usan diálogos nativos `.glass-modal`, campos `.glass-input` y mensajes `role="status"`. La vista de prueba abre los mismos diálogos sin conectar con el proveedor de identidad.

Durante la comprobación inicial, la portada pública muestra sus botones y un mensaje con `role="status"`. Los controles quedan fuera del foco hasta que termine la comprobación. Para un enlace directo o un borrador se muestra el encabezado y el estado de conexión mientras se prepara la vista correspondiente. El diálogo `#pilot-gate` reutiliza `.glass-modal` y enfoca el encabezado al pedir una clave vigente o al informar un error de conexión.

El menú de cuenta coloca **Mis datos**, **Destinatarios** y **Mis envíos** en una barra accesible con controles táctiles y navegación por flechas. Usa tarjetas `.card.glass-surface` para cada destinatario y envío. El selector de agenda conserva los desplegables de banco y el diseño del formulario de destino.

Con sesión iniciada, el indicador del formulario muestra **Transferencia** y **Destinatario**. La acción **Revisar mis datos personales** abre la edición del remitente con foco en su encabezado. Debajo de los datos de pago, **Tus últimos envíos** empieza cerrado. El botón nativo `#recent-transfers-toggle` conserva el foco, alterna `aria-expanded` y despliega `#recent-transfers-panel` con hasta cinco tarjetas de **Mis envíos**. Al cerrar, se vacía la lista.

En el registro, `#wizard-progress` es un estado informativo en ámbar con texto y un indicador giratorio. Con movimiento reducido queda el texto estático. Reserva `#wizard-message` y el rojo para errores. La invitación opcional del destinatario mantiene el mismo selector de prefijo que el remitente y un permiso independiente de la agenda. Las reseñas se publican sin identidad, con autorización explícita y moderación.

El resultado de una prueba aparece encima de la cuenta ficticia. Usa `.glass-surface` y una lista semántica para el medio, la condición, el tramo y la prioridad. Muestra el estado por texto e insignia. En pantallas pequeñas, permite que los identificadores largos se ajusten dentro de la tarjeta.

La revisión de la solicitud usa un diálogo nativo `.glass-modal`, listas semánticas para los datos y acciones **Editar** con nombre accesible para cada sección. Al editar, devuelve el foco al encabezado del paso correspondiente.

La recuperación de contraseña usa `#reset-password-modal` y los controles Liquid Glass existentes. Un enlace válido da acceso al formulario. Un enlace vencido o inválido muestra instrucciones y ofrece solicitar otro. Los avisos se anuncian con `role="status"`.

El perfil para solicitudes futuras usa una acción secundaria independiente en la revisión, un diálogo nativo `.glass-modal` para la clave y una tarjeta `.card.glass-surface` en el primer paso para cargarlo o eliminarlo. Comunica el resultado con un mensaje `role="status"` y conserva la acción de registro como botón principal.

## Contraste y acceso

- Verifica 4,5:1 para texto normal y 3:1 para texto grande, indicadores de foco y límites necesarios de controles. Mide sobre el punto más exigente del degradado o la superficie compuesta. [WCAG 2.2](https://www.w3.org/TR/WCAG22/)
- Usa `--amber-ink` sobre el gradiente ámbar y `--emerald-ink` sobre el botón verde. Usa `--text-primary` o `--text-secondary` sobre cristal oscuro.
- Mantén objetivos táctiles de 48 px y una fuente de al menos 16 px en campos para Safari móvil. Los importes llevan 28 px.
- Conserva foco visible y comunica estados también con texto, check o número. Admite desplazamiento vertical a 320 px y respeta las zonas seguras.
- La capa de grano y el reflejo son decorativos. Mantén las superficies legibles con el fondo opaco o el filtro desactivado.

## Movimiento

| Interacción | Física |
| --- | --- |
| Bienvenida | `#welcome-motion` dibuja rutas hacia Venezuela. España forma parte de la ilustración. Los países habilitados para operar se definen por separado en `COUNTRIES`. Salida de 160 ms al habilitar la interfaz, con cierre automático en 1,6 s como máximo. |
| Fondo del formulario | `.wizard-flow` alterna su desplazamiento en tramos de 18 s, con pulsos de 14 s. Pausa al editar o al ocultar la pestaña. El avance de cada paso usa `scaleX`. |
| Registro confirmado | `.is-registered` muestra el sello de solicitud registrada. El trazo y el reflejo de la cuenta duran en conjunto unos 1,1 s. Las acciones permanecen disponibles. |
| Pago confirmado | `#payment-confirmed` se muestra solo en la etapa 2. `.is-confirming` activa el sello, dos anillos y diez destellos durante 1,5 s. Los tres puntos continúan mientras se prepara el envío. Subir un comprobante nunca confirma por sí solo el pago. |
| Pulsación | `--press-scale` 0,97 durante `--press-duration` 180 ms |
| Cambio de paso | 300 ms, opacidad y recorrido de 10 px con escala 0,985 → 1 |
| Intercambio de monedas | 180° durante `--swap-duration` 380 ms |
| Destello de acción | 650 ms en foco o puntero, con `--ease-spring` |
| Etapa en curso | `.is-waiting` activa dos anillos naranjos con 0,9 s de desfase. `.timeline-connector.is-flowing` desplaza un haz naranjo cada 1,7 s |
| Etapa completada | `.is-check-animating` aplica 420 ms de rebote y 380 ms de trazo SVG. La actualización manual repite los checks con 140 ms entre etapas |
| Transferencia enviada | Los conectores conservan el degradado naranjo de las etapas completadas. `.is-celebrating` activa el barrido del banner y 18 partículas naranjas de 750 ms |

Usa `--ease-spring`, definido como `cubic-bezier(0.22, 1, 0.36, 1)`. El reflejo actualiza `--glow-x` y `--glow-y` mediante delegación y un máximo de un cuadro de animación pendiente. Limita los bucles al fondo del formulario y a los indicadores de actividad. `prefers-reduced-motion` omite la bienvenida y el fondo animado, conserva los checks y conectores estáticos y desactiva las partículas, el trazo y los pulsos. `prefers-reduced-transparency` desactiva el desenfoque y aplica fondos opacos.

El check de etapa mide 18 × 18 px y usa `--check-white`. `app.js` carga y reutiliza el SVG derivado del trazo de `check (1).json`. Si falla la carga, usa la versión SVG integrada. Conserva el trazo abierto para medir su longitud y animarlo.

Antes de publicar una vista, revisa el flujo a 320 y 390 px, la vista de escritorio, el teclado y la preferencia de movimiento reducido.
