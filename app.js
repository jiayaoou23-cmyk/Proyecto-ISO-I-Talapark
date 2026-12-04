// TalaPark · Demo CU-15 Registrar incidencia (extiende CU-14 Consultar ticket con la matrícula)
// Clases, atributos y métodos con los mismos nombres que el diagrama de clases del Sprint 4.
// Los números [n] del registro de actividad son los mensajes del DS-03 (CU-14) y del DS-04 (CU-15).

// ------------------------------------------------------------ Enumeraciones
const MotivoIncidencia = Object.freeze({ TICKET_CADUCADO: "TICKET_CADUCADO", NO_EXISTE_TICKET: "NO_EXISTE_TICKET" });
const EstadoIncidencia = Object.freeze({ PENDIENTE: "PENDIENTE", PAGADA: "PAGADA", VENCIDA: "VENCIDA" });
const EstadoTicket = Object.freeze({ VIGENTE: "VIGENTE", CADUCADO: "CADUCADO", FINALIZADO: "FINALIZADO" });

const PLAZO_PAGO_DIAS = 20;     // RN-07: 20 días naturales para pagar en la app
const REDUCCION_APP = 0.5;      // RN-07: reducción del 50 % si se paga en la app dentro del plazo

// ----------------------------------------------------------------- Usuarios
class Usuario {
  constructor(nombre, email) { this.nombre = nombre; this.email = email; }
}

class Conductor extends Usuario {
  constructor(nombre, email, dni, telefono, esResidente = false) {
    super(nombre, email);
    this.dni = dni; this.telefono = telefono; this.esResidente = esResidente;
  }
}

class Inspector extends Usuario {
  constructor(nombre, email, identificador) { super(nombre, email); this.identificador = identificador; }

  // DS-03 · 1
  introducirMatricula(m) {
    log(`[1] Inspector → introducirMatricula(<b>${m.numero}</b>)`);
    return inspeccion.consultarTicket(m, this);
  }
  // DS-04 · 1: el inspector elige «Registrar incidencia» con la matrícula y el motivo
  registrarIncidencia(m, motivo) {
    log(`[1] Inspector → registrarIncidencia(${m.numero}, ${motivo})`);
    this.borrador = { m, motivo, fechaHora: new Date() };   // incidencia precargada (paso 2 del CU)
    return this.borrador;
  }
  // DS-04 · 2: el inspector revisa los datos y confirma
  confirmarIncidencia() {
    log(`[2] Inspector → confirmarIncidencia()`);
    return inspeccion.solicitarRegistro(this.borrador.m, this.borrador.motivo, this);
  }
}

// ----------------------------------------------------------------- Entidades
class Ticket {
  constructor(idTicket, horaInicio, horaFin, importePagado) {
    this.idTicket = idTicket; this.horaInicio = horaInicio; this.horaFin = horaFin;
    this.importePagado = importePagado;
    this.estado = this.estaVigente() ? EstadoTicket.VIGENTE : EstadoTicket.CADUCADO;
  }
  estaVigente() { return new Date() < this.horaFin; }
}

class Matricula {
  constructor(numero, marca, tipo, distintivo) {
    this.numero = numero; this.marca = marca; this.tipo = tipo; this.distintivo = distintivo;
    this.tickets = [];       // asociación Ticket → Matricula
    this.conductores = [];   // conductores que la tienen guardada en su perfil
  }
  validarFormato() { return /^[0-9]{4}[A-Z]{3}$/.test(this.numero); }   // formato actual: 4 cifras y 3 letras
  ticketDelDia() {
    const hoy = new Date().toDateString();
    const delDia = this.tickets.filter(t => t.horaInicio.toDateString() === hoy);
    return delDia.length ? delDia[delDia.length - 1] : null;
  }
  tieneTicketVigente() { const t = this.ticketDelDia(); return !!t && t.estaVigente(); }
  buscarConductores() { return this.conductores; }
}

class Tarifa {
  constructor(fechaEntradaVigor, importeSancion) {
    this.fechaEntradaVigor = fechaEntradaVigor; this.importeSancion = importeSancion;
  }
  obtenerImporteSancion() { return this.importeSancion; }   // RF-14: sanción vigente fijada por el Ayuntamiento
}

class Incidencia {
  // RF-13: la incidencia se asocia a la matrícula (no al ticket) y al inspector
  static crearPendiente(m, motivo, i, importe) {
    const inc = new Incidencia();
    inc.idIncidencia = "INC-" + String(incidencias.length + 1).padStart(4, "0");
    inc.fechaHora = new Date();
    inc.motivo = motivo;
    inc.importe = importe;
    inc.fechaLimite = new Date(inc.fechaHora.getTime() + PLAZO_PAGO_DIAS * 24 * 3600 * 1000); // RN-07
    inc.estado = EstadoIncidencia.PENDIENTE;
    inc.matricula = m;
    inc.inspector = i;
    incidencias.push(inc);
    return inc;
  }
}

class RegistroAuditoria {
  // RNF-11: cada consulta de matrícula queda registrada con usuario, fecha y hora y resultado
  static registrar(u, accion, resultado) {
    const r = new RegistroAuditoria();
    r.fechaHora = new Date(); r.accion = accion; r.resultado = resultado; r.usuario = u;
    auditoria.push(r);
    return r;
  }
}

// ------------------------------------------------------------------ Servicio
class Notificador {
  // RF-20: correo y push con matrícula, importe, fecha límite y enlace de pago
  avisarIncidencia(inc, conductores) {
    const reducido = inc.importe * (1 - REDUCCION_APP);
    conductores.forEach(c => log(
      `Notificador → correo a ${c.email} y push a <b>${c.nombre}</b>: ${inc.matricula.numero}, ` +
      `${eur(inc.importe)} (${eur(reducido)} si paga en la app antes del ${fecha(inc.fechaLimite)}), ` +
      `enlace talapark.es/pagar/${inc.idIncidencia}`));
  }
}

// ---------------------------------------------- Inspeccion (coordina CU-14 y CU-15)
class Inspeccion {
  // DS-03 · 2
  consultarTicket(m, inspector) {
    log(`[2] inspección → consultarTicket(${m.numero})`);
    const t = m.ticketDelDia();
    log(`[3] m.ticketDelDia() = <b>${t ? t.idTicket : "ninguno"}</b>`);
    let resultado;
    if (!t) resultado = "NO_EXISTE_TICKET";
    else {
      const vigente = t.estaVigente();
      log(`[4] t.estaVigente() = <b>${vigente}</b>`);
      resultado = vigente ? "EN_REGLA" : "TICKET_CADUCADO";
    }
    RegistroAuditoria.registrar(inspector, "consulta de matrícula", resultado);
    log(`[5] RegistroAuditoria.registrar(${inspector.identificador}, "consulta de matrícula", ${resultado})`);
    return resultado;
  }

  // DS-04 · 3
  solicitarRegistro(m, motivo, inspector) {
    log(`[3] inspección → solicitarRegistro(${m.numero}, ${motivo})`);
    const vigente = m.tieneTicketVigente();
    log(`[4] m.tieneTicketVigente() = <b>${vigente}</b>`);
    if (vigente) { log(`Ya tiene ticket válido → no procede la incidencia (A2)`); return null; }

    const importe = tarifa.obtenerImporteSancion();
    log(`[5] tarifa.obtenerImporteSancion() = <b>${eur(importe)}</b>`);
    const inc = Incidencia.crearPendiente(m, motivo, inspector, importe);
    log(`[6] «create» Incidencia.crearPendiente(...) → <b>${inc.idIncidencia}</b> ${inc.estado}, fecha límite ${fecha(inc.fechaLimite)}`);
    const conductores = m.buscarConductores();
    log(`[7] m.buscarConductores() = <b>${conductores.length}</b>`);
    if (conductores.length) {
      log(`[8] notificaciones.avisarIncidencia(${inc.idIncidencia}, conductores)`);
      notificaciones.avisarIncidencia(inc, conductores);
    } else {
      log(`Sin perfil → no se avisa; se tramita por la vía ordinaria del Ayuntamiento (A1 · RN-08)`);
    }
    return inc;
  }
}

// ------------------------------------------------------- Datos de ejemplo
const enMin = n => new Date(Date.now() + n * 60000);
const ana = new Conductor("Ana López", "ana@correo.es", "12345678A", "600111222");
const luis = new Conductor("Luis Pérez", "luis@correo.es", "23456789B", "600333444");
const marta = new Conductor("Marta Gil", "marta@correo.es", "34567890C", "600555666");
const jorge = new Conductor("Jorge Gil", "jorge@correo.es", "45678901D", "600777888");

function nuevaMatricula(numero, marca, tipo, distintivo, conductores, ticket) {
  const m = new Matricula(numero, marca, tipo, distintivo);
  m.conductores = conductores;
  if (ticket) m.tickets.push(ticket);
  return m;
}
const bd = {
  "1234ABC": nuevaMatricula("1234ABC", "Seat", "Turismo", "C", [ana], new Ticket("T-1001", enMin(-15), enMin(45), 0.85)),   // en regla
  "5678DEF": nuevaMatricula("5678DEF", "Renault", "Turismo", "B", [luis], new Ticket("T-1002", enMin(-90), enMin(-30), 1.20)), // caducado
  "9012GHI": nuevaMatricula("9012GHI", "Ford", "Furgoneta", "C", [], null),                                                   // sin ticket y sin perfil
  "3456JKL": nuevaMatricula("3456JKL", "Toyota", "Turismo", "ECO", [marta, jorge], null),                                     // sin ticket, 2 conductores
};

const tarifa = new Tarifa(new Date(2026, 0, 1), 60.0);   // importe de sanción de ejemplo
const notificaciones = new Notificador();
const inspeccion = new Inspeccion();
const inspector = new Inspector("Carmen Ruiz", "c.ruiz@ayto-talavera.es", "INS-007");
const incidencias = [];
const auditoria = [];

// ------------------------------------------------------------------ Interfaz
const $ = id => document.getElementById(id);
const eur = n => n.toLocaleString("es-ES", { style: "currency", currency: "EUR" });
const fecha = d => d.toLocaleDateString("es-ES");
const fechaHora = d => d.toLocaleString("es-ES", { dateStyle: "short", timeStyle: "short" });
const motivoTexto = { TICKET_CADUCADO: "Ticket caducado", NO_EXISTE_TICKET: "No existe ticket" };

let consulta = null;   // { m, resultado } de la última consulta (CU-14)

function log(html) {
  const li = document.createElement("li");
  li.innerHTML = `${new Date().toLocaleTimeString("es-ES")} · ${html}`;
  $("log").prepend(li);
}

function paso(id) {
  ["form-incidencia", "step-confirmar", "step-final"].forEach(s => $(s).classList.toggle("hidden", s !== id));
}

function falloDeRed(contenedor) {
  if (!$("sim-red").checked) return false;
  log(`<b>Fallo de red</b> (E1)`);
  contenedor.innerHTML = `<div class="result err"><h3>Fallo de red</h3><p>No hay conexión con el servidor. Vuelve a intentarlo cuando se recupere.</p></div>`;
  contenedor.classList.remove("hidden");
  return true;
}

// Rellena el apartado «Registrar incidencia» con la matrícula y el motivo de la última consulta
function prepararFormulario() {
  const sinTicket = consulta && consulta.resultado !== "EN_REGLA";
  $("inc-matricula").value = consulta ? consulta.m.numero : "";
  ocultarError();
  document.querySelectorAll('input[name="motivo"]').forEach(r => {
    r.checked = !!sinTicket && r.value === consulta.resultado;   // motivo precargado con el de la consulta
  });
  paso("form-incidencia");
}

function mostrarError(texto) { $("error-motivo").textContent = texto; $("error-motivo").classList.remove("hidden"); }
function ocultarError() { $("error-motivo").classList.add("hidden"); }

const normalizar = v => v.replace(/[\s-]/g, "").toUpperCase();

// CU-14 · Consultar ticket con la matrícula. Devuelve { m, resultado } o null si hay fallo de red (E1)
function consultar(numero) {
  const res = $("resultado");
  $("input-matricula").value = numero;
  if (falloDeRed(res)) return null;

  const m = bd[numero] || (bd[numero] = nuevaMatricula(numero, "—", "—", "SIN_DISTINTIVO", [], null));
  const resultado = inspector.introducirMatricula(m);
  res.classList.remove("hidden");
  if (resultado === "EN_REGLA") {
    const t = m.ticketDelDia();
    res.innerHTML = `<div class="result ok"><h3>En regla</h3><p>${numero} tiene el ticket ${t.idTicket} vigente hasta las ${t.horaFin.toLocaleTimeString("es-ES", { timeStyle: "short" })}.</p></div>`;
  } else {
    res.innerHTML = `<div class="result warn"><h3>Sin ticket válido: ${motivoTexto[resultado].toLowerCase()}</h3><p>${numero} no tiene ticket válido. Puedes registrar una incidencia en el apartado «Registrar incidencia».</p></div>`;
  }
  return { m, resultado };
}

function formatoValido(numero) { return new Matricula(numero).validarFormato(); }

$("form-consulta").addEventListener("submit", e => {
  e.preventDefault();
  const numero = normalizar($("input-matricula").value);
  if (!formatoValido(numero)) {
    $("resultado").innerHTML = `<div class="result err"><h3>Matrícula no válida</h3><p>Escribe 4 números y 3 letras, por ejemplo 5678DEF.</p></div>`;
    $("resultado").classList.remove("hidden");
    return;
  }
  consulta = consultar(numero);
  prepararFormulario();
  if (consulta && consulta.resultado !== "EN_REGLA") $("card-incidencia").scrollIntoView({ behavior: "smooth", block: "start" });
});

// CU-15 · pasos 1-2: matrícula + motivo y «Registrar incidencia» → incidencia precargada
$("form-incidencia").addEventListener("submit", e => {
  e.preventDefault();
  ocultarError();
  const numero = normalizar($("inc-matricula").value);
  $("inc-matricula").value = numero;
  if (!formatoValido(numero)) return mostrarError("Escribe una matrícula válida: 4 números y 3 letras, por ejemplo 5678DEF.");

  const elegido = document.querySelector('input[name="motivo"]:checked');
  if (!elegido) return mostrarError("Elige el motivo de la incidencia.");

  // CU-15 extiende a CU-14: si esta matrícula no se ha consultado todavía, se consulta ahora
  if (!consulta || consulta.m.numero !== numero) {
    consulta = consultar(numero);
    if (!consulta) return mostrarError("Fallo de red: no se ha podido comprobar la matrícula. Vuelve a intentarlo.");
  }
  if (consulta.resultado === "EN_REGLA")
    return mostrarError(`${numero} tiene un ticket vigente: está en regla y no se puede registrar una incidencia (RF-13).`);

  // RF-13: el motivo tiene que ser el que ha dado la consulta
  if (elegido.value !== consulta.resultado) {
    return mostrarError(consulta.resultado === "TICKET_CADUCADO"
      ? `${numero} tiene un ticket hoy, pero caducado: el motivo es «Ticket caducado».`
      : `${numero} no tiene ningún ticket hoy: el motivo es «No existe ticket».`);
  }

  const b = inspector.registrarIncidencia(consulta.m, elegido.value);
  $("pre-matricula").textContent = b.m.numero;
  $("pre-motivo").textContent = motivoTexto[b.motivo];
  $("pre-fecha").textContent = fechaHora(b.fechaHora);
  $("pre-inspector").textContent = `${inspector.nombre} (${inspector.identificador})`;
  $("error-confirmar").innerHTML = "";
  paso("step-confirmar");
});

// CU-15 · pasos 3-7: confirmar → solicitarRegistro
$("btn-confirmar").addEventListener("click", () => {
  if (falloDeRed($("error-confirmar"))) return;   // E1: no se registra; se puede reintentar
  if ($("sim-paga").checked) {                     // A2: el conductor paga entre la consulta y la confirmación
    consulta.m.tickets.push(new Ticket("T-" + (2000 + incidencias.length), new Date(), enMin(60), 1.20));
    log(`(simulación) El conductor paga un ticket nuevo para ${consulta.m.numero}`);
  }
  const inc = inspector.confirmarIncidencia();
  const final = $("final");
  paso("step-final");

  if (!inc) {
    final.innerHTML = `<div class="result ok"><h3>No procede la incidencia</h3><p>El conductor ya ha regularizado su situación: ${consulta.m.numero} tiene un ticket válido. No se ha registrado nada.</p></div>`;
    return;
  }
  const conductores = inc.matricula.buscarConductores();
  const aviso = conductores.length
    ? `Se ha enviado un correo y una notificación push a ${conductores.map(c => c.nombre).join(" y ")} con el importe, la fecha límite y el enlace de pago (RF-20).`
    : `La matrícula no está guardada en ningún perfil: no se avisa a nadie y se tramita por la vía ordinaria del Ayuntamiento (RN-08).`;
  final.innerHTML = `
    <div class="result ok">
      <h3>Incidencia registrada · ${inc.idIncidencia}</h3>
      <dl class="datos compact">
        <dt>Matrícula</dt><dd>${inc.matricula.numero}</dd>
        <dt>Motivo</dt><dd>${motivoTexto[inc.motivo]}</dd>
        <dt>Fecha y hora</dt><dd>${fechaHora(inc.fechaHora)}</dd>
        <dt>Inspector</dt><dd>${inc.inspector.identificador}</dd>
        <dt>Sanción vigente</dt><dd>${eur(inc.importe)} · ${eur(inc.importe * (1 - REDUCCION_APP))} si se paga en la app</dd>
        <dt>Fecha límite</dt><dd>${fecha(inc.fechaLimite)} (${PLAZO_PAGO_DIAS} días, RN-07)</dd>
        <dt>Estado</dt><dd>Pendiente</dd>
      </dl>
      <p>${aviso}</p>
    </div>`;
  pintarLista();
});

$("btn-cancelar").addEventListener("click", () => { log("Inspector cancela el registro"); paso("form-incidencia"); });
$("btn-nueva").addEventListener("click", () => {
  consulta = null;
  $("input-matricula").value = "";
  $("resultado").classList.add("hidden");
  prepararFormulario();
  $("input-matricula").focus();
  window.scrollTo({ top: 0, behavior: "smooth" });
});
document.querySelectorAll(".chip").forEach(b => b.addEventListener("click", () => {
  $("input-matricula").value = b.dataset.m;
  $("form-consulta").requestSubmit();
}));

function pintarLista() {
  $("lista").innerHTML = incidencias.slice().reverse().map(i =>
    `<li><span class="badge">${i.estado}</span><b>${i.matricula.numero}</b> · ${motivoTexto[i.motivo]}<br>
     <span class="muted">${i.idIncidencia} · ${eur(i.importe)} · límite ${fecha(i.fechaLimite)}</span></li>`).join("");
}

$("inspector-nombre").textContent = inspector.nombre;
$("inspector-id").textContent = inspector.identificador;
$("inc-inspector").value = `${inspector.nombre} (${inspector.identificador})`;
prepararFormulario();
log(`Sesión iniciada · inspector ${inspector.identificador}`);
