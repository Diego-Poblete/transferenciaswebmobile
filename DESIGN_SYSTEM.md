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

La vista de prueba usa `.card.glass-surface`, un selector `.glass-input` con etiqueta y los botones del sistema. Añade los escenarios nuevos como opciones del selector y reutiliza las vistas reales con datos ficticios.

El resultado de una prueba aparece encima de la cuenta ficticia. Usa `.glass-surface` y una lista semántica para el medio, la condición, el tramo y la prioridad. Muestra el estado por texto e insignia. En pantallas pequeñas, permite que los identificadores largos se ajusten dentro de la tarjeta.

La revisión de la solicitud usa un diálogo nativo `.glass-modal`, listas semánticas para los datos y acciones **Editar** con nombre accesible para cada sección. Al editar, devuelve el foco al encabezado del paso correspondiente.

## Contraste y acceso

- Verifica 4,5:1 para texto normal y 3:1 para texto grande, indicadores de foco y límites necesarios de controles. Mide sobre el punto más exigente del degradado o la superficie compuesta. [WCAG 2.2](https://www.w3.org/TR/WCAG22/)
- Usa `--amber-ink` sobre el gradiente ámbar y `--emerald-ink` sobre el botón verde. Usa `--text-primary` o `--text-secondary` sobre cristal oscuro.
- Mantén objetivos táctiles de 48 px y una fuente de al menos 16 px en campos para Safari móvil. Los importes llevan 28 px.
- Conserva foco visible y comunica estados también con texto, check o número. Admite desplazamiento vertical a 320 px y respeta las zonas seguras.
- La capa de grano y el reflejo son decorativos. Mantén las superficies legibles con el fondo opaco o el filtro desactivado.

## Movimiento

| Interacción | Física |
| --- | --- |
| Pulsación | `--press-scale` 0,97 durante `--press-duration` 180 ms |
| Cambio de paso | 300 ms, opacidad y recorrido de 10 px con escala 0,985 → 1 |
| Intercambio de monedas | 180° durante `--swap-duration` 380 ms |
| Destello de acción | 650 ms en foco o puntero, con `--ease-spring` |
| Nodo en curso | Dos pulsos de 2,4 s en el anillo ámbar |

Usa `--ease-spring`, definido como `cubic-bezier(0.22, 1, 0.36, 1)`. El reflejo actualiza `--glow-x` y `--glow-y` mediante delegación y un máximo de un cuadro de animación pendiente. Anima transformaciones u opacidad sin añadir bucles continuos. Las preferencias `prefers-reduced-motion` y `prefers-reduced-transparency` suprimen los efectos correspondientes.

Antes de publicar una vista, revisa el flujo a 320 y 390 px, la vista de escritorio, el teclado y la preferencia de movimiento reducido.
