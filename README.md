# TalaPark · Demo CU-15 Registrar incidencia

Demo web sencilla (HTML, CSS y JavaScript, sin dependencias) del caso de uso **CU-15 Registrar incidencia**, que extiende a **CU-14 Consultar ticket con la matrícula**. Proyecto de Ingeniería del Software I · Grupo E3-L1.

## Cómo usarla
Hay dos formas de registrar una incidencia:

- **Desde la consulta (CU-14):** escribe la matrícula arriba y pulsa **Consultar**. Si sale «Sin ticket válido», el apartado **Registrar incidencia** se rellena con la matrícula y el motivo. Pulsa **Registrar incidencia** y después **Confirmar incidencia**.
- **Directamente en el apartado (CU-15):** escribe la matrícula, elige el motivo (*Ticket caducado* o *No existe ticket*) y pulsa **Registrar incidencia**. Como el CU-15 extiende al CU-14, la demo consulta primero el ticket del día de esa matrícula. Después pide que confirmes.

La demo no deja registrar la incidencia (RF-13) si la matrícula tiene un formato no válido (debe tener 4 números y 3 letras), si tiene un ticket vigente o si el motivo no corresponde a lo que ha dado la consulta.

| Matrícula | Qué ocurre |
|---|---|
| 1234ABC | Ticket vigente: «En regla» (no se puede registrar incidencia) |
| 5678DEF | Ticket caducado: se registra y se avisa a 1 conductor |
| 9012GHI | No existe ticket y no está en ningún perfil: no se avisa (A1 · RN-08) |
| 3456JKL | No existe ticket: se registra y se avisa a 2 conductores |

En el panel **Simular escenarios** se pueden probar:
- **E1:** sin conexión con el servidor («Fallo de red»).
- **A2:** el conductor paga antes de que el inspector confirme (no se registra la incidencia).

El **Registro de actividad** muestra, con su número de mensaje, los métodos de los diagramas de secuencia DS-03 (CU-14) y DS-04 (CU-15) que se ejecutan (`introducirMatricula`, `consultarTicket`, `registrarIncidencia`, `confirmarIncidencia`, `solicitarRegistro`, `tieneTicketVigente`, `obtenerImporteSancion`, `crearPendiente`, `buscarConductores`, `avisarIncidencia`…).

## Reglas de negocio que aplica
- **RF-13:** la incidencia se asocia a la matrícula (no al ticket), con motivo, fecha y hora, inspector, importe de la sanción vigente y fecha límite.
- **RN-07:** fecha límite a 20 días naturales; el aviso indica la reducción del 50 % si se paga en la app dentro de ese plazo.
- **RN-08:** si la matrícula no está en ningún perfil, no se avisa a nadie y se tramita por la vía ordinaria del Ayuntamiento.
- **RF-20:** el aviso al conductor (correo y push) incluye matrícula, importe, fecha límite y enlace de pago.
- **RNF-11:** cada consulta de matrícula se guarda en `RegistroAuditoria`.

La sanción de 60 € es un valor de ejemplo (en el sistema la fija el Ayuntamiento, RF-14).

## Publicarla con GitHub Pages
1. Sube `index.html`, `style.css`, `app.js` y este `README.md` a la raíz del repositorio.
2. En GitHub: **Settings → Pages → Branch: main / (root) → Save**.
3. Al cabo de un minuto, la demo estará en `https://<usuario>.github.io/<repositorio>/`.

## Estructura del código (`app.js`)
Las clases usan los nombres del diagrama de clases del Sprint 4:
- **Enumeraciones:** `MotivoIncidencia`, `EstadoIncidencia`, `EstadoTicket`.
- **Usuarios:** `Usuario`, `Conductor` e `Inspector` (`introducirMatricula`, `registrarIncidencia`, `confirmarIncidencia`).
- **Entidades:** `Matricula` (`ticketDelDia`, `tieneTicketVigente`, `buscarConductores`), `Ticket` (`estaVigente`), `Tarifa` (`obtenerImporteSancion`), `Incidencia` (`crearPendiente`) y `RegistroAuditoria` (`registrar`), con los atributos del diagrama de clases.
- **Servicio:** `Notificador` (`avisarIncidencia`).
- **Coordinación:** `Inspeccion` (`consultarTicket`, `solicitarRegistro`).
- **Interfaz:** la parte final del archivo, que gestiona los botones y las pantallas.

Los datos son simulados y se guardan solo en memoria: al recargar la página se reinician.
