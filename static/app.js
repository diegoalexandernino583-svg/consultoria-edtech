
function renderizarCuadroHonorTop5AlumnosAdmin(aprendices) {
  const container = document.getElementById('contenedor-cards-top5-alumnos-admin');
  if (!container) return;

  if (!aprendices || aprendices.length === 0) {
    container.innerHTML = `<div class="p-6 text-center text-slate-400 col-span-full font-medium text-xs">No se encontraron aprendices para el Cuadro de Honor estudiantil.</div>`;
    return;
  }

  const top10 = [...aprendices]
    .sort((a, b) => ((b.promedio_avance || 0) - (a.promedio_avance || 0)) || ((b.total_minutos || 0) - (a.total_minutos || 0)) || ((b.racha_semanal || 0) - (a.racha_semanal || 0)))
    .slice(0, 10);

  const medallas = ['🥇 #1', '🥈 #2', '🥉 #3'];

  container.innerHTML = top10.map((a, idx) => {
    const puesto = idx + 1;
    const medalla = puesto <= 3 ? medallas[idx] : `#${puesto}`;
    const avance = Math.round(a.promedio_avance || 0);
    const tiempo = a.total_minutos || 0;
    const racha = a.racha_semanal || 1;
    const mentor = a.mentor_nombre || 'Sin tutor';

    return `
      <div ondblclick="abrirExpedienteUsuario(${a.id})" title="Doble clic para ver gráficas y métricas individuales" class="card-cuadro-honor-admin rounded-2xl p-4 bg-white dark:bg-[#121216] border border-slate-200 dark:border-[#22222A] text-[#0F172A] dark:text-white flex flex-col justify-between transition-all hover:border-sky-400 dark:hover:border-[#0EA5E9] shadow-2xs cursor-pointer">
        <div>
          <div class="flex items-center justify-between mb-3">
            <span class="px-2.5 py-0.5 rounded-full text-[11px] font-black bg-sky-50 dark:bg-[#18181F] text-sky-700 dark:text-sky-400 border border-sky-200 dark:border-[#27272A]">
              ${medalla}
            </span>
            <span class="text-[10px] font-bold text-slate-500 dark:text-slate-400">🔥 ${racha} sem</span>
          </div>

          <div class="flex items-center gap-3 mb-3">
            ${a.foto_perfil
              ? `<img src="${a.foto_perfil}" class="w-10 h-10 rounded-xl object-cover border border-slate-200 dark:border-[#27272A] shrink-0">`
              : `<div class="w-10 h-10 rounded-xl bg-sky-50 dark:bg-[#18181F] text-sky-700 dark:text-sky-300 font-black text-xs flex items-center justify-center shrink-0 border border-sky-200 dark:border-[#27272A]">${obtenerIniciales(a.nombre)}</div>`}
            <div class="min-w-0">
              <h5 class="font-extrabold text-[#0F172A] dark:text-white text-xs truncate" title="${escapeHtml(a.nombre)}">${escapeHtml(a.nombre)}</h5>
              <p class="text-[10px] text-slate-500 dark:text-slate-400 font-mono truncate" title="${escapeHtml(a.correo)}">${escapeHtml(a.correo)}</p>
            </div>
          </div>
        </div>

        <div class="space-y-2 pt-2.5 border-t border-slate-100 dark:border-[#1E2028] text-xs">
          <div>
            <div class="flex justify-between text-[11px] font-bold mb-1">
              <span class="text-slate-500 dark:text-slate-400">Avance Total</span>
              <span class="text-sky-700 dark:text-sky-400 font-extrabold">${avance}%</span>
            </div>
            <div class="w-full bg-slate-100 dark:bg-[#18181F] rounded-full h-1.5 overflow-hidden">
              <div class="bg-gradient-to-r from-sky-500 to-indigo-500 h-1.5 rounded-full" style="width: ${avance}%"></div>
            </div>
          </div>

          <div class="flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400 pt-1 font-semibold">
            <span>⏱️ ${tiempo} min</span>
            <span class="truncate max-w-[100px]" title="Tutor: ${escapeHtml(mentor)}">${escapeHtml(mentor)}</span>
          </div>
        </div>
      </div>
    `;
  }).join('');
  refrescarIconos();
}

const HABILITAR_MODO_PRUEBAS_SUPERADMIN = true; // Cambiar a false en esta única línea para ocultar el panel de Control Manual de Avance / Modo Pruebas

// =====================================================================
// CLIENTE JAVASCRIPT - CENTRO DE COMANDO EDTECH v3.0 (AZURE SQL REAL-TIME)
// GOBERNANZA MULTI-ROL, JERARQUÍAS, CONTROL MANUAL DE AVANCE & DRILL-DOWN
// =====================================================================

const API_BASE = '';

// Motor de reintentos resiliente para despertares en frío (Render / Azure SQL Serverless)
async function fetchConReintentoServidor(url, options = {}, config = {}) {
  const intentos = Math.max(1, Number(config.intentos || 3));
  const backoffMs = Array.isArray(config.backoffMs) ? config.backoffMs : [2000, 4000, 6000];
  const timeoutMs = Math.max(10000, Number(config.timeoutMs || 30000));
  const onRetry = typeof config.onRetry === 'function' ? config.onRetry : null;
  const estadosTransitorios = new Set([502, 503, 504, 520, 522, 524]);

  let ultimoError = null;
  for (let i = 1; i <= intentos; i++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, { ...options, signal: controller.signal });
      clearTimeout(timer);
      if (estadosTransitorios.has(res.status) && i < intentos) {
        if (onRetry) onRetry(i, intentos, res.status);
        const espera = backoffMs[Math.min(i - 1, backoffMs.length - 1)] || 2500;
        await new Promise((r) => setTimeout(r, espera));
        continue;
      }
      return res;
    } catch (err) {
      clearTimeout(timer);
      ultimoError = err;
      if (i < intentos) {
        if (onRetry) onRetry(i, intentos, err && err.name === 'AbortError' ? 'timeout' : 'network');
        const espera = backoffMs[Math.min(i - 1, backoffMs.length - 1)] || 2500;
        await new Promise((r) => setTimeout(r, espera));
        continue;
      }
    }
  }
  const msgAmigable = (ultimoError && ultimoError.name === 'AbortError')
    ? 'El servidor está despertando tras inactividad. Intenta nuevamente en unos segundos.'
    : 'No fue posible conectar con el servidor en este momento. Verifica tu conexión e intenta nuevamente.';
  throw new Error(msgAmigable);
}
window.fetchConReintentoServidor = fetchConReintentoServidor;

// Blindaje global contra "Failed to execute 'json' on 'Response': Unexpected end of JSON input"
(function blindarResponseJsonGlobal() {
  if (typeof Response !== 'undefined' && Response.prototype && !Response.prototype.__jsonBlindado) {
    const _origJson = Response.prototype.json;
    Response.prototype.json = async function() {
      try {
        const texto = await this.text();
        if (!texto || !texto.trim()) {
          return { status: this.ok ? 'success' : 'error', data: [], detail: 'Respuesta vacía del servidor' };
        }
        return JSON.parse(texto);
      } catch (err) {
        console.warn('Respuesta no-JSON interceptada de forma segura:', err);
        return { status: 'error', data: [], detail: 'Formato de respuesta inválido o servidor reiniciando' };
      }
    };
    Response.prototype.__jsonBlindado = true;
  }
})();

function sanitizarNombreInstitucionUI(val, fallback = 'Plataforma Global') {
  if (!val) return fallback;
  if (typeof val === 'object') {
    return val.nombre || val.organizacion_nombre || val.label || fallback;
  }
  const s = String(val).trim();
  if (!s || s === '[object Object]' || s.toLowerCase() === 'null' || s.toLowerCase() === 'undefined' || s.toLowerCase() === 'none') {
    return fallback;
  }
  return s;
}

let currentUser = null;
let current2FAEmail = null;
let currentContingencyCode = '123456';
let allAuditLogs = [];
let allOrganizations = [];
let allHierarchyData = { administradores: [], mentores: [], aprendices: [] };
let nodoAEliminar = { id: null, nombre: '' };
let usuarioAEliminar = { id: null, nombre: '', correo: '' };
let networkUrl = '';
// Instancias de Chart.js
let chartDonaInstance = null;
let chartBarrasInstance = null;
let chartOrgColeccionesInstance = null;
let chartOrgModulosInstance = null;
let todasAsignacionesColecciones = [];
let analiticaOrgActual = null;
let analiticaEstudiantesActuales = [];
let catalogoColeccionesActuales = [];

// Inicialización
document.addEventListener('DOMContentLoaded', () => {
  refrescarIconos();
  
  // Cargar modo visual con prioridad: ?theme=light|dark > edtech_theme > theme > edtech_tema_visual
  const temaInicial = obtenerTemaInicialSincronizado();
  aplicarTemaYLogos(temaInicial);

  comprobarSesionExistente();
  verificarEstadoServidor();
  if (!currentUser) {
    cargarOrganizacionesRegistro();
  }

  // Escuchar cambio de rol en el modal de edición de usuario
  const selectRol = document.getElementById('edit-user-rol');
  if (selectRol) {
    selectRol.addEventListener('change', (e) => {
      const contMentor = document.getElementById('container-edit-mentor');
      if (contMentor) {
        contMentor.style.display = (e.target.value === 'Aprendiz') ? 'block' : 'none';
      }
    });
  }
});

let _rafIconosPendiente = false;
function refrescarIconos() {
  if (_rafIconosPendiente) return;
  _rafIconosPendiente = true;
  requestAnimationFrame(() => {
    _rafIconosPendiente = false;
    if (window.lucide) {
      lucide.createIcons();
    }
  });
}

// =====================================================================
// 1. GESTIÓN DE SESIÓN & TIEMPO REAL ULTRA-RÁPIDO (<1MS)
// =====================================================================
let intervaloPulsoTiempoReal = null;
let versionDatosServidor = 0;

function comprobarSesionExistente() {
  const guardada = localStorage.getItem('edtech_usuario') || sessionStorage.getItem('edtech_usuario');
  if (guardada) {
    try {
      currentUser = JSON.parse(guardada);
      if (currentUser && (['diegoalexander.nino.583@hotmail.com', 'diego.alexander.nino.583@hotmail.com'].includes(String(currentUser.correo || '').toLowerCase().trim()) || String(currentUser.rol || '').toLowerCase().includes('bodega'))) {
        estadoBodegaDesbloqueada = true;
        sessionStorage.setItem('bodega_desbloqueada', 'true');
      }
      mostrarDashboardPrincipal();
      // Validar inmediatamente con la BD si el rol fue cambiado por un administrador
      validarSesionConServidor();
    } catch (e) {
      console.error("Error al restaurar sesión:", e);
      localStorage.removeItem('edtech_usuario');
      sessionStorage.removeItem('edtech_usuario');
      mostrarPantallaLogin();
    }
  } else {
    mostrarPantallaLogin();
  }
}

let _ultimaActividadTabMs = Date.now();
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      const inactivoMs = Date.now() - _ultimaActividadTabMs;
      _ultimaActividadTabMs = Date.now();
      if (currentUser && currentUser.id && inactivoMs >= 120000 && typeof validarSesionConServidor === 'function') {
        validarSesionConServidor();
      }
    } else {
      _ultimaActividadTabMs = Date.now();
    }
  });
}

async function validarSesionConServidor() {
  if (!currentUser || !currentUser.id) return;
  try {
    const res = await fetchConReintentoServidor(
      `${API_BASE}/api/auth/validar-sesion?usuario_id=${currentUser.id}`,
      { cache: 'no-store' },
      { intentos: 2, backoffMs: [2000], timeoutMs: 25000 }
    );
    if (!res.ok) return;
    const data = await res.json();
    if (data.status === 'success' && data.usuario) {
      const rolAnterior = currentUser.rol;
      const nuevoRol = data.usuario.rol;

      currentUser = { ...currentUser, ...data.usuario };
      currentUser.debe_cambiar_password = Number(data.usuario.debe_cambiar_password || 0);
      if (data.token || data.access_token || data.usuario.token) {
        currentUser.token = data.token || data.access_token || data.usuario.token;
        localStorage.setItem('auth_token', currentUser.token);
      }
      localStorage.setItem('edtech_usuario', JSON.stringify(currentUser));
      sessionStorage.setItem('edtech_usuario', JSON.stringify(currentUser));
      if (typeof conectarTiempoReal === 'function') {
        conectarTiempoReal(currentUser.organizacion_id || currentUser.tenant_id, currentUser.token);
      }
      versionDatosServidor = data.version_servidor || 0;

      if (rolAnterior !== nuevoRol) {
        mostrarToast(`⚡ Tu perfil ha sido actualizado a ${nuevoRol}.`, 'info');
        configurarVistasSegunRol(true);
        actualizarPerfilSidebar();
      } else {
        actualizarBrandingOrganizacionUI();
      }
      verificarCambioPasswordObligatorio();
      if (typeof hidratarEstadoCompletoDesdeBD === 'function') {
        hidratarEstadoCompletoDesdeBD();
      }
    }
  } catch (e) {
    console.debug('Aviso validación sesión:', e);
  }
}

function verificarCambioPasswordObligatorio() {
  const modal = document.getElementById('modal-cambio-password-obligatorio');
  if (!modal) return false;
  const debeCambiar = Boolean(currentUser && Number(currentUser.debe_cambiar_password) === 1);
  if (debeCambiar) {
    const sub = document.getElementById('subtitulo-pwd-obligatorio');
    if (sub && currentUser && currentUser.correo) {
      sub.innerHTML = `La cuenta <strong>${escapeHtml(currentUser.correo)}</strong> fue creada con la clave temporal <strong>123456</strong>. Por seguridad, crea tu contraseña personal para continuar.`;
    }
    const errEl = document.getElementById('msg-pwd-obli-error');
    if (errEl) { errEl.classList.add('hidden'); errEl.textContent = ''; }
    modal.classList.remove('hidden');
    return true;
  }
  modal.classList.add('hidden');
  return false;
}
window.verificarCambioPasswordObligatorio = verificarCambioPasswordObligatorio;

async function ejecutarCambioPasswordObligatorio(event) {
  event.preventDefault();
  if (!currentUser || !currentUser.id) return;
  const actual = (document.getElementById('pwd-obli-actual')?.value || '').trim();
  const nueva = (document.getElementById('pwd-obli-nueva')?.value || '').trim();
  const confirm = (document.getElementById('pwd-obli-confirm')?.value || '').trim();
  const errEl = document.getElementById('msg-pwd-obli-error');
  const btn = document.getElementById('btn-submit-pwd-obli');

  const mostrarErr = (msg) => {
    if (errEl) {
      errEl.textContent = msg;
      errEl.classList.remove('hidden');
    } else {
      mostrarToast(msg, 'error');
    }
  };

  if (nueva.length < 6) return mostrarErr('La nueva contraseña debe tener al menos 6 caracteres.');
  if (nueva === '123456') return mostrarErr('Debes elegir una contraseña personal distinta a 123456.');
  if (nueva !== confirm) return mostrarErr('Las contraseñas nuevas no coinciden.');

  if (errEl) errEl.classList.add('hidden');
  if (btn) { btn.disabled = true; btn.textContent = 'Guardando en Azure SQL...'; }

  try {
    const res = await fetchConReintentoServidor(
      `${API_BASE}/api/auth/cambiar-password-sesion`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          usuario_id: currentUser.id,
          password_actual: actual,
          password_nueva: nueva
        })
      },
      {
        intentos: 3,
        backoffMs: [2000, 4000],
        timeoutMs: 30000,
        onRetry: () => {
          if (btn) btn.textContent = 'Conectando con el servidor, reintentando...';
        }
      }
    );
    const data = await res.json();
    if (!res.ok) {
      return mostrarErr(data.detail || 'No se pudo actualizar la contraseña.');
    }
    currentUser.debe_cambiar_password = 0;
    try {
      localStorage.setItem('edtech_usuario', JSON.stringify(currentUser));
      sessionStorage.setItem('edtech_usuario', JSON.stringify(currentUser));
    } catch (_) {}
    const modal = document.getElementById('modal-cambio-password-obligatorio');
    if (modal) modal.classList.add('hidden');
    const inpA = document.getElementById('pwd-obli-actual');
    const inpN = document.getElementById('pwd-obli-nueva');
    const inpC = document.getElementById('pwd-obli-confirm');
    if (inpA) inpA.value = '123456';
    if (inpN) inpN.value = '';
    if (inpC) inpC.value = '';
    mostrarToast('✓ Contraseña personal guardada en Azure SQL. ¡Bienvenido(a)!', 'exito');
    if (typeof hidratarEstadoCompletoDesdeBD === 'function') {
      hidratarEstadoCompletoDesdeBD();
    }
  } catch (e) {
    mostrarErr(e && e.message ? e.message : 'Error de conexión con el servidor al actualizar la contraseña.');
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = 'Guardar Contraseña y Continuar'; }
  }
}
window.ejecutarCambioPasswordObligatorio = ejecutarCambioPasswordObligatorio;

let _hidratandoDesdeBD = false;
async function hidratarEstadoCompletoDesdeBD() {
  if (!currentUser || !currentUser.id || _hidratandoDesdeBD) return;
  _hidratandoDesdeBD = true;
  try {
    // 1. Reconstruir catálogo de organizaciones desde Azure SQL
    const resOrg = await fetch(`${API_BASE}/api/organizaciones/listar`, { cache: 'no-store' });
    if (resOrg.ok) {
      const jsonOrg = await resOrg.json();
      allOrganizations = jsonOrg.data || [];
      actualizarBrandingOrganizacionUI();
    }
    // 2. Actualizar buzón oficial de comunicados
    if (typeof actualizarBadgeBuzonComunicados === 'function') {
      actualizarBadgeBuzonComunicados();
    }
    // 3. Reconstruir el dashboard activo del rol con GET real
    const rolL = String(currentUser.rol || '').toLowerCase();
    if (rolL.includes('super')) {
      if (typeof cargarNodosInstitucionales === 'function') await cargarNodosInstitucionales();
    } else if (rolL.includes('bodega') || rolL.includes('legal')) {
      if (typeof cargarBovedaLegal === 'function') await cargarBovedaLegal();
    } else if (rolL.includes('admin')) {
      if (typeof cargarVistaAdminConvenio === 'function') await cargarVistaAdminConvenio();
    } else if (rolL.includes('mentor')) {
      if (typeof cargarCapacitacionesMentor === 'function') await cargarCapacitacionesMentor();
      if (typeof cargarClasesMentor === 'function') await cargarClasesMentor();
    } else {
      if (typeof cargarCursosAprendiz === 'function') await cargarCursosAprendiz();
    }
  } catch (err) {
    console.debug('Aviso hidratación desde Azure SQL:', err);
  } finally {
    _hidratandoDesdeBD = false;
  }
}
window.hidratarEstadoCompletoDesdeBD = hidratarEstadoCompletoDesdeBD;

function iniciarPulsoTiempoReal() {
  if (intervaloPulsoTiempoReal) clearInterval(intervaloPulsoTiempoReal);
  // Latido en tiempo real cada 2 segundos para sincronización fluida con cero sobrecarga
  intervaloPulsoTiempoReal = setInterval(verificarPulsoTiempoReal, 2000);
}

let isRefrescandoTiempoReal = false;
let _pulsoEnVuelo = false;

async function refrescarDatosEnTiempoReal() {
  if (isRefrescandoTiempoReal) return;
  isRefrescandoTiempoReal = true;
  try {
    // 1. Refrescar listado de organizaciones y branding institucional
    const resOrg = await fetch(`${API_BASE}/api/organizaciones/listar`);
    if (resOrg.ok) {
      const jsonOrg = await resOrg.json();
      allOrganizations = jsonOrg.data || [];
      const labelConteo = document.getElementById('label-nodos-conteo');
      if (labelConteo) {
        labelConteo.innerText = `${allOrganizations.length} institución(es) · haz clic para ver el detalle`;
      }
      actualizarBrandingOrganizacionUI();
    }

    // 2. Refrescar la vista actualmente activa en segundo plano
    const todasVistas = ['nodos', 'admin-convenio', 'directorio', 'aprendiz', 'mentor-clase', 'metricas', 'catalogo', 'celador', 'configuraciones'];
    const vistaActiva = todasVistas.find(v => {
      const el = document.getElementById(`vista-${v}`);
      return el && !el.classList.contains('hidden');
    });

    if (vistaActiva === 'directorio') {
      if (typeof cargarJerarquia3Columnas === 'function') await cargarJerarquia3Columnas();
    } else if (vistaActiva === 'nodos') {
      if (typeof cargarNodosInstitucionales === 'function') await cargarNodosInstitucionales();
    } else if (vistaActiva === 'admin-convenio') {
      if (typeof cargarVistaAdminConvenio === 'function') await cargarVistaAdminConvenio();
      if (typeof cargarMentoresRendimientoAdmin === 'function') await cargarMentoresRendimientoAdmin();
    } else if (vistaActiva === 'mentor-clase') {
      if (typeof cargarClasesMentor === 'function') await cargarClasesMentor();
    } else if (vistaActiva === 'aprendiz') {
      if (typeof cargarCursosAprendiz === 'function') await cargarCursosAprendiz();
    } else if (vistaActiva === 'catalogo') {
      if (typeof cargarCatalogoContenidos === 'function') await cargarCatalogoContenidos();
    } else if (vistaActiva === 'metricas') {
      if (typeof cargarMetricasYGraficas === 'function') await cargarMetricasYGraficas();
    } else if (vistaActiva === 'celador') {
      if (typeof cargarLogsCelador === 'function') await cargarLogsCelador();
    }
  } catch (err) {
    console.debug('Aviso refresco tiempo real:', err);
  } finally {
    isRefrescandoTiempoReal = false;
  }
}

async function verificarPulsoTiempoReal() {
  if (!currentUser || !currentUser.id || document.hidden || _pulsoEnVuelo) return;
  _pulsoEnVuelo = true;
  try {
    const res = await fetch(`${API_BASE}/api/tiempo-real/pulso?usuario_id=${currentUser.id}&rol_actual=${encodeURIComponent(currentUser.rol)}&version_cliente=${versionDatosServidor}`);
    if (!res.ok) return;
    const data = await res.json();
    if (!data.valido) return;

    // 1. Detección de cambio de rol en tiempo real (milisegundos)
    if (data.rol_cambiado && data.rol_actual_bd) {
      const nuevoRol = data.rol_actual_bd;
      currentUser.rol = nuevoRol;
      localStorage.setItem('edtech_usuario', JSON.stringify(currentUser));
      sessionStorage.setItem('edtech_usuario', JSON.stringify(currentUser));

      mostrarToast(`🚀 ¡Rol actualizado en tiempo real! Ahora tienes acceso como ${nuevoRol}.`, 'exito');
      configurarVistasSegunRol(true);
      actualizarPerfilSidebar();
      actualizarBrandingOrganizacionUI();

      if (nuevoRol === 'Mentor') {
        if (typeof cargarClasesMentor === 'function') cargarClasesMentor();
      } else if (nuevoRol === 'Aprendiz' || nuevoRol === 'Estudiante') {
        if (typeof cargarCursosAprendiz === 'function') cargarCursosAprendiz();
      } else if (nuevoRol === 'Administrador') {
        if (typeof cargarVistaAdminConvenio === 'function') cargarVistaAdminConvenio();
      } else if (nuevoRol === 'Super Administrador') {
        if (typeof cargarNodosInstitucionales === 'function') cargarNodosInstitucionales();
      }
    }

    // 2. Propagación en tiempo real del logo institucional para todos los roles
    if (data.org_logo !== undefined) {
      if (!currentUser.organizacion) currentUser.organizacion = {};
      if (currentUser.organizacion.logo_url !== data.org_logo || (data.org_nombre && currentUser.organizacion.nombre !== data.org_nombre)) {
        currentUser.organizacion.logo_url = data.org_logo;
        currentUser.org_logo_url = data.org_logo;
        if (data.org_nombre) {
          currentUser.organizacion.nombre = data.org_nombre;
          currentUser.organizacion_nombre = data.org_nombre;
        }
        localStorage.setItem('edtech_usuario', JSON.stringify(currentUser));
        actualizarBrandingOrganizacionUI();
      }
    }

    // 3. Notificación de cambios globales de la base de datos (usuarios, roles, instituciones, etc.)
    if (data.hay_cambios) {
      versionDatosServidor = data.version_servidor || (versionDatosServidor + 1);
      refrescarDatosEnTiempoReal();
    } else if (data.version_servidor) {
      versionDatosServidor = data.version_servidor;
    }
  } catch (e) {
    // Latido silencioso
  } finally {
    _pulsoEnVuelo = false;
  }
}

function mostrarPantallaLogin() {
  if (intervaloPulsoTiempoReal) clearInterval(intervaloPulsoTiempoReal);
  const pantallaAuth = document.getElementById('pantalla-auth-fullscreen');
  const appLayout = document.getElementById('app-layout');

  if (pantallaAuth) pantallaAuth.classList.remove('hidden');
  if (appLayout) appLayout.classList.add('hidden');
  cancelar2FA();
  if (typeof cambiarPestanaAuth === 'function') {
    cambiarPestanaAuth('login');
  }
  cargarOrganizacionesRegistro();
  refrescarIconos();
}

function mostrarDashboardPrincipal() {
  const pantallaAuth = document.getElementById('pantalla-auth-fullscreen');
  const appLayout = document.getElementById('app-layout');

  if (pantallaAuth) pantallaAuth.classList.add('hidden');
  if (appLayout) appLayout.classList.remove('hidden');

  if (currentUser) {
    if (typeof currentUser.colores_personalizados === 'string') {
      try { currentUser.colores_personalizados = JSON.parse(currentUser.colores_personalizados); } catch (e) {}
    }
    if (typeof currentUser.disenos_personalizados_json === 'string') {
      try { currentUser.disenos_personalizados = JSON.parse(currentUser.disenos_personalizados_json); } catch (e) {}
    }
    if (typeof aplicarEstilosTemaWeb === 'function') {
      aplicarEstilosTemaWeb(currentUser.tema_decorativo || 'estandar', currentUser.fondo_personalizado);
    }
  }

  actualizarPerfilSidebar();
  actualizarBrandingOrganizacionUI();
  configurarVistasSegunRol(true);
  actualizarVisibilidadTemasSegunRol();
  iniciarPulsoTiempoReal();
  actualizarEstiloModoDominio('modo-dominio-excel');
  actualizarEstiloModoDominio('modo-dominio-convenio');
  verificarCambioPasswordObligatorio();
  refrescarIconos();
}

function cargarOrganizaciones() {
  cargarNodosInstitucionales();
}

function cerrarSesion() {
  if (currentUser && (currentUser.id || currentUser.correo)) {
    try {
      fetch(`${API_BASE}/api/auth/cerrar-sesion`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        keepalive: true,
        body: JSON.stringify({ usuario_id: currentUser.id || null, correo: currentUser.correo || '' })
      }).catch(() => {});
    } catch (e) {}
  }
  if (typeof desconectarTiempoReal === 'function') {
    desconectarTiempoReal();
  }
  currentUser = null;
  allOrganizations = [];
  if (typeof analiticaOrgActual !== 'undefined') analiticaOrgActual = null;
  window.mentorAlumnosActuales = [];
  window.__ultimasInstitucionesComparativa = null;
  const modalObli = document.getElementById('modal-cambio-password-obligatorio');
  if (modalObli) modalObli.classList.add('hidden');
  estadoBodegaDesbloqueada = false;
  sessionStorage.removeItem('bodega_desbloqueada');
  localStorage.removeItem('edtech_usuario');
  sessionStorage.removeItem('edtech_usuario');
  localStorage.removeItem('auth_token');
  // Preservar el tema activo ('dark' o 'light') al cerrar sesión para que el Login conserve la elección del usuario
  const temaActivoSalida = (
    document.documentElement.getAttribute('data-theme') === 'dark' ||
    document.documentElement.classList.contains('dark') ||
    localStorage.getItem('consultoria_theme') === 'dark' ||
    localStorage.getItem('edtech_theme') === 'dark'
  ) ? 'dark' : 'light';
  try {
    localStorage.setItem('consultoria_theme', temaActivoSalida);
    localStorage.setItem('edtech_theme', temaActivoSalida);
    localStorage.setItem('theme', temaActivoSalida);
    localStorage.setItem('edtech_tema_visual', temaActivoSalida === 'dark' ? 'oscuro' : 'claro');
  } catch (_) {}
  mostrarToast('Has cerrado la sesión de forma segura.', 'info');
  mostrarPantallaLogin();
  aplicarTemaYLogos(temaActivoSalida);
  sincronizarEnlacesWebConTema(temaActivoSalida);
}

function obtenerFotoPerfilPorTema(usuarioObj) {
  if (!usuarioObj) return '';
  const esOscuro = (
    document.documentElement.getAttribute('data-theme') === 'dark' ||
    document.documentElement.classList.contains('dark') ||
    document.body.classList.contains('tema-oscuro')
  );
  const lightUrl = String(usuarioObj.avatar_light_url || '').trim();
  const darkUrl = String(usuarioObj.avatar_dark_url || '').trim();
  const fallbackUrl = String(usuarioObj.foto_perfil || usuarioObj.avatar_url || usuarioObj.foto_url || '').trim();
  if (esOscuro) {
    return darkUrl || lightUrl || fallbackUrl;
  }
  return lightUrl || darkUrl || fallbackUrl;
}
window.obtenerFotoPerfilPorTema = obtenerFotoPerfilPorTema;

function actualizarAvataresUsuarioPorTema() {
  if (!currentUser) return;
  const partes = (currentUser.nombre || 'Usuario').trim().split(/\s+/);
  const iniciales = partes.length >= 2 ? (partes[0][0] + partes[1][0]).toUpperCase() : (currentUser.nombre || 'US').substring(0, 2).toUpperCase();
  const fotoTema = obtenerFotoPerfilPorTema(currentUser);
  const avatarSidebar = document.getElementById('sidebar-avatar');
  if (avatarSidebar) renderizarAvatarUnificado(avatarSidebar, iniciales, fotoTema);
  const avatarCfg = document.getElementById('cfg-perfil-avatar-preview');
  if (avatarCfg) renderizarAvatarUnificado(avatarCfg, iniciales, fotoTema, 'cfg-perfil-avatar-iniciales');
}
window.actualizarAvataresUsuarioPorTema = actualizarAvataresUsuarioPorTema;

function obtenerIniciales(nombre) {
  if (!nombre) return 'ED';
  const partes = String(nombre).trim().split(' ').filter(Boolean);
  if (partes.length >= 2) return (partes[0][0] + partes[1][0]).toUpperCase();
  return String(nombre).trim().substring(0, 2).toUpperCase();
}

function renderizarAvatarUnificado(el, iniciales, fotoUrl, spanId = null) {
  if (!el) return;
  el.classList.add('avatar-usuario-unificado');
  const urlLimpia = String(fotoUrl || '').trim();
  if (urlLimpia) {
    el.classList.add('avatar-con-foto');
    el.innerHTML = `<img src="${urlLimpia}" alt="Foto de perfil" class="avatar-usuario-foto w-full h-full object-cover rounded-full">`;
  } else {
    el.classList.remove('avatar-con-foto');
    const txt = String(iniciales || 'US').toUpperCase();
    if (spanId) {
      el.innerHTML = `<span id="${spanId}">${txt}</span>`;
    } else {
      el.textContent = txt;
    }
  }
}
window.renderizarAvatarUnificado = renderizarAvatarUnificado;

function esAdminInstitucionalLegal() {
  if (!currentUser) return false;
  const rolRaw = String(currentUser.rol || '').toLowerCase().trim();
  const emailRaw = String(currentUser.correo || '').toLowerCase().trim();
  return rolRaw.includes('bodega') ||
    rolRaw.includes('auditor') ||
    rolRaw.includes('institucional legal') ||
    ['diegoalexander.nino.583@hotmail.com', 'diego.alexander.nino.583@hotmail.com'].includes(emailRaw);
}
window.esAdminInstitucionalLegal = esAdminInstitucionalLegal;

function actualizarPerfilSidebar() {
  if (!currentUser) return;

  const avatar = document.getElementById('sidebar-avatar');
  const title = document.getElementById('sidebar-user-title');
  const role = document.getElementById('sidebar-user-role');

  const partes = (currentUser.nombre || 'Usuario').trim().split(/\s+/);
  const iniciales = partes.length >= 2 ? (partes[0][0] + partes[1][0]).toUpperCase() : (currentUser.nombre || 'US').substring(0, 2).toUpperCase();
  const fotoPerfil = obtenerFotoPerfilPorTema(currentUser);

  renderizarAvatarUnificado(avatar, iniciales, fotoPerfil);

  const esLegal = esAdminInstitucionalLegal();
  const claveRol = currentUser.rol === 'Super Administrador' ? 'rol_superadmin' : currentUser.rol === 'Mentor' ? 'rol_mentor' : (currentUser.rol === 'Aprendiz' || currentUser.rol === 'Estudiante') ? 'rol_aprendiz' : 'rol_admin';
  const rolTexto = esLegal ? 'Administrador Institucional Legal' : t(claveRol, currentUser.rol);
  if (role) role.innerText = rolTexto;

  // Aplicar colores de la organización si los tiene personalizados
  if (currentUser.organizacion) {
    aplicarColoresInstitucion(currentUser.organizacion);
  }
  actualizarBrandingOrganizacionUI();
  aplicarTemaYLogos(localStorage.getItem('edtech_tema_visual') || 'claro');
  if (typeof aplicarEstilosTemaWeb === 'function') {
    aplicarEstilosTemaWeb(currentUser.tema_decorativo || 'estandar', currentUser.fondo_personalizado);
  }
}

// Actualiza el logo y nombre institucional tanto en sidebar como en top-header
function actualizarVisibilidadBotonesModoPruebas() {
  const esSuperAdmin = currentUser && currentUser.rol === 'Super Administrador';
  const mostrar = Boolean(esSuperAdmin && HABILITAR_MODO_PRUEBAS_SUPERADMIN);
  ['btn-nodos-modo-pruebas', 'btn-metricas-modo-pruebas'].forEach(id => {
    const btn = document.getElementById(id);
    if (!btn) return;
    if (mostrar) {
      btn.classList.remove('hidden');
      btn.classList.add('flex');
    } else {
      btn.classList.add('hidden');
      btn.classList.remove('flex');
    }
  });
  if (typeof actualizarVisibilidadBuzonComunicados === 'function') {
    actualizarVisibilidadBuzonComunicados();
  }
}

function actualizarBrandingOrganizacionUI() {
  if (!currentUser) return;
  actualizarVisibilidadBotonesModoPruebas();

  // Navbar y Sidebar limpios sin recuadros redundantes de institución ni subida de archivos
  const headerBranding = document.getElementById('header-org-branding');
  const sidebarBranding = document.getElementById('sidebar-org-branding');
  if (headerBranding) {
    headerBranding.classList.add('hidden');
    headerBranding.classList.remove('flex');
    headerBranding.onclick = null;
  }
  if (sidebarBranding) {
    sidebarBranding.classList.add('hidden');
    sidebarBranding.classList.remove('flex');
    sidebarBranding.onclick = null;
  }

  let org = currentUser.organizacion || {};
  let orgNombre = sanitizarNombreInstitucionUI(org.nombre || currentUser.organizacion_nombre || '', '');
  let orgMerged = {
    ...org,
    logo_url: org.logo_url || currentUser.org_logo_url || '',
    logo_light_url: org.logo_light_url || currentUser.org_logo_light_url || org.logo_url || currentUser.org_logo_url || '',
    logo_dark_url: org.logo_dark_url || currentUser.org_logo_dark_url || ''
  };

  if (currentUser.organizacion_id && allOrganizations && allOrganizations.length > 0) {
    const orgEncontrada = allOrganizations.find(o => o.id == currentUser.organizacion_id);
    if (orgEncontrada) {
      if (!orgNombre) orgNombre = orgEncontrada.nombre;
      orgMerged = { ...orgEncontrada, ...orgMerged };
      if (!orgMerged.logo_light_url && orgEncontrada.logo_light_url) orgMerged.logo_light_url = orgEncontrada.logo_light_url;
      if (!orgMerged.logo_dark_url && orgEncontrada.logo_dark_url) orgMerged.logo_dark_url = orgEncontrada.logo_dark_url;
      if (!orgMerged.logo_url && orgEncontrada.logo_url) orgMerged.logo_url = orgEncontrada.logo_url;
      if (!currentUser.organizacion) currentUser.organizacion = {};
      if (!currentUser.organizacion.nombre) currentUser.organizacion.nombre = orgNombre;
    }
  }
  let orgLogo = obtenerLogoInstitucionPorTema(orgMerged);

  // Identidad institucional sobria en barra superior EXCLUSIVA para Mentor y Aprendiz (texto limpio + logo, sin borde de botón)
  const rolLowerB = String(currentUser.rol || '').trim().toLowerCase();
  const mostrarHeaderOrgRol = rolLowerB.includes('mentor') || rolLowerB.includes('aprendiz') || rolLowerB.includes('estudiante');
  const hdrIdentidad = document.getElementById('header-org-identidad-usuario');
  const hdrLogo = document.getElementById('header-org-identidad-logo');
  const hdrIco = document.getElementById('header-org-identidad-ico');
  const hdrNom = document.getElementById('header-org-identidad-nombre');

  if (hdrIdentidad) {
    if (mostrarHeaderOrgRol && orgNombre) {
      hdrIdentidad.classList.remove('hidden');
      hdrIdentidad.classList.add('flex');
      if (hdrNom) hdrNom.innerText = orgNombre;
      if (orgLogo && hdrLogo) {
        hdrLogo.src = orgLogo;
        hdrLogo.classList.remove('hidden');
        if (hdrIco) hdrIco.classList.add('hidden');
      } else {
        if (hdrLogo) hdrLogo.classList.add('hidden');
        if (hdrIco) hdrIco.classList.remove('hidden');
      }
    } else {
      hdrIdentidad.classList.add('hidden');
      hdrIdentidad.classList.remove('flex');
    }
  }

  // Sincronizar encabezado limpio de Métricas Institucionales con logo dinámico y nombre real
  const badgeMetLogo = document.getElementById('badge-analitica-org-logo');
  const badgeMetNom = document.getElementById('badge-analitica-org-nombre');
  if (badgeMetNom && orgNombre) badgeMetNom.innerText = orgNombre;
  if (badgeMetLogo) {
    if (orgLogo) {
      badgeMetLogo.innerHTML = `<img src="${escapeHtml(orgLogo)}" alt="${escapeHtml(orgNombre || 'Institución')}" class="w-full h-full object-contain p-1">`;
    } else if (orgNombre) {
      badgeMetLogo.innerHTML = `<span class="text-xs font-black text-sky-700 dark:text-sky-400">${escapeHtml(obtenerIniciales(orgNombre))}</span>`;
    }
  }

  // Previsualización en el panel de configuración de identidad si existe
  const previewIcon = document.getElementById('preview-box-icon');
  const previewTitle = document.getElementById('preview-box-title');
  if (previewTitle && orgNombre) previewTitle.innerText = orgNombre;
  if (previewIcon) {
    if (orgLogo) {
      previewIcon.innerHTML = `<img src="${orgLogo}" class="w-full h-full object-contain p-1 rounded-lg bg-white">`;
    } else {
      previewIcon.innerHTML = `<i data-lucide="building-2" class="w-5 h-5"></i>`;
    }
  }
}

// ---------------------------------------------------------------------
// INTERNACIONALIZACIÓN (SISTEMA MULTI-IDIOMA: ES, EN, PT)
// ---------------------------------------------------------------------
const I18N_DICCIONARIO = {
  es: {
    // Header
    hdr_menu_principal: 'Menú Principal',
    hdr_centro_comando: 'Centro de Comando EdTech',
    hdr_modo: 'Modo',
    hdr_mi_cuenta: 'Mi Cuenta & Ajustes',
    hdr_cerrar_sesion: 'Cerrar Sesión',

    // Sidebar Secciones
    side_sec_entornos: 'Entornos & Institución',
    side_sec_metricas: 'Métricas & Contenidos',
    side_sec_seguridad: 'Seguridad & Ajustes',
    side_sec_formacion: 'Formación & Clases',
    side_sec_mi_formacion: 'Mi Formación',
    side_sec_metricas_cursos: 'Métricas & Cursos',
    side_sec_mi_espacio: 'Mi Espacio & Registro',

    // Sidebar Enlaces
    side_creador_entornos: 'Creador de Entornos',
    side_estructura_equipos: 'Estructura & Equipos',
    side_metricas_graficas: 'Métricas & Gráficas',
    side_desempeno_docente: 'Desempeño Docente & Formación',
    side_catalogo_contenidos: 'Catálogo de Contenidos',
    side_registro_actividad: 'Registro de Actividad',
    side_configuracion_espacio: 'Configuración & Espacio',
    side_mis_clases: 'Mis Clases & Tutorías',
    side_mis_rutas: 'Mis Rutas de Aprendizaje',
    side_mis_metricas: 'Mis Métricas & Gráficas',
    side_catalogo_cursos: 'Catálogo de Cursos',
    side_ocultar_menu: 'Ocultar Menú',
    side_mostrar_menu: 'Mostrar Menú',

    // Roles
    rol_superadmin: 'Super Administrador',
    rol_admin: 'Administrador Institucional',
    rol_mentor: 'Mentor',
    rol_aprendiz: 'Aprendiz',

    // Configuración & Preferencias
    cfg_categoria: 'CENTRO DE AJUSTES & MI CUENTA',
    cfg_titulo: 'Configuración & Preferencias',
    cfg_subtitulo: 'Personalización institucional, datos personales, conectividad, copias de seguridad y papelera.',
    cfg_volver: 'Volver a Centro de Mando',

    // Configuración Tabs
    cfg_tab_perfil: '👤 Mi Perfil & Cuenta',
    cfg_tab_idioma_apariencia: '🌐 Idioma & Apariencia',
    cfg_tab_conectividad: '🌐 Conectividad & Sistema',
    cfg_tab_backups: '💾 Copias de Seguridad',
    cfg_tab_papelera: '♻️ Papelera de Integrantes',
    cfg_tab_powerbi: '📊 Microsoft Power BI',

    // Perfil
    cfg_subir_foto: 'Subir Foto de Perfil',
    cfg_quitar_foto: 'Quitar Foto',
    cfg_info_personal: 'Información Personal de la Cuenta',
    cfg_nombre_completo: 'Nombre Completo',
    cfg_correo: 'Correo Electrónico',
    cfg_cargo: 'Cargo / Rol en Plataforma',
    cfg_institucion: 'Institución / Convenio',
    cfg_act_pwd: 'Actualización Segura de Contraseña',
    cfg_act_pwd_desc: 'Define una contraseña de al menos 6 dígitos. Podrás verificarla con el icono de visualización.',
    cfg_pwd_nueva: 'Nueva Contraseña (mínimo 6 caracteres)',
    cfg_pwd_conf: 'Confirmar Contraseña',
    cfg_btn_act_pwd: 'Actualizar Contraseña',

    // Idioma & Apariencia
    cfg_idioma_titulo: 'Idioma de la Plataforma',
    cfg_idioma_desc: 'Selecciona el idioma oficial para la interfaz y los textos de todo el sistema.',
    cfg_modo_titulo: 'Modo Visual del Sistema',
    cfg_modo_desc: 'Alterna entre el Modo Oscuro y el Modo Claro de acuerdo a tus preferencias de visualización y confort visual.',
    cfg_modo_oscuro_tit: 'Modo Oscuro',
    cfg_modo_oscuro_sub: 'Confort Nocturno OLED',
    cfg_modo_oscuro_desc: 'Superficies en gris profundo OLED, alto contraste visual equilibrado y acentos cian/azul para reducir la fatiga ocular durante sesiones prolongadas.',
    cfg_btn_modo_oscuro: 'Activar Modo Oscuro',
    cfg_modo_claro_tit: 'Modo Claro',
    cfg_modo_claro_sub: 'Claridad Diurna Ejecutiva',
    cfg_modo_claro_desc: 'Superficies blancas inmaculadas, tipografía con óptimo contraste diurno y acabados en azul navy corporativo para máxima nitidez y presentación profesional.',
    cfg_btn_modo_claro: 'Activar Modo Claro',

    // Catálogo de Contenidos
    cat_categoria: 'BIBLIOTECA & COLECCIONES MICROSOFT',
    cat_titulo: 'Catálogo de Contenidos',
    cat_desc: 'Explora las rutas formativas y envía colecciones a cada colegio, empresa o institución con alertas anti-duplicados.',
    cat_btn_enviar: 'Enviar Colección a Organización',
    cat_btn_subir: '+ Subir Nuevo Material',
    cat_explorar_material: 'Explorar Material',
    cat_btn_enviar_org: 'Enviar a Org',
    cat_btn_enviar_org_title: 'Enviar / Asignar esta colección a una institución',
    cat_modulos: 'Módulos',
    cat_para_mentores: 'Para Mentores',
    cat_para_aprendices: 'Para Aprendices',
    cat_global: 'Global',
    cat_institucion: 'Institución',
    cat_acceso_global: 'Acceso Global (Todas)',

    // Vistas principales
    v_nodos_cat: 'ENTORNOS & COMUNIDADES',
    v_nodos_tit: 'Creador de Entornos',
    v_nodos_desc: 'Gestión integral de colegios, empresas aliados, comunidades y asignación de licencias.',
    v_nodos_sub: 'Instituciones y Entornos Activos',
    v_nodos_btn_nuevo: 'Nueva Institución',

    v_dir_cat: 'GESTIÓN ESTRUCTURAL Y ROLES',
    v_dir_tit: 'Estructura & Equipos',
    v_dir_desc: 'Organigrama institucional, distribución de roles de trabajo y carga de personal.',
    v_dir_btn_plantilla: 'Descargar Plantilla Excel (.xlsx)',

    v_met_cat: 'TELEMETRÍA, ANALÍTICA & RENDIMIENTOS',
    v_met_tit: 'Métricas y Desempeño',
    v_met_desc: 'Supervisión integral de progreso, avance por módulos y rendimientos académicos de la institución.',
    v_met_btn_excel: 'Descargar Métricas & Gráficas (.xlsx)',
    v_met_lbl_institucion: 'Institución:',

    v_cat_cat: 'MATERIAL & RUTAS',
    v_cat_tit: 'Catálogo de Capacitaciones & Contenidos',
    v_cat_desc: 'Rutas de aprendizaje oficiales de Microsoft Learn, SENA y programas de certificación.',

    v_cel_cat: 'AUDITORÍA Y TRAZABILIDAD',
    v_cel_tit: 'Registro de Actividad',
    v_cel_desc: 'Control diario de nuevos integrantes y bitácora de auditoría en tiempo real en una sola vista.',

    v_mentor_cat: 'AULA & TUTORÍA',
    v_mentor_tit: 'Mi Clase & Supervisión de Progreso',
    v_mentor_desc: 'Monitorea el avance académico real, tiempo dedicado y rendimiento en quizzes de tus aprendices (Solo Lectura).',

    btn_modo_pruebas: '🎛️ Control de Avance / Pruebas',
    v_nodos_btn_metricas_globales: '📊 Ver Consolidado & Métricas',
    v_dir_btn_cargar_bd: '📥 Cargar Base de Datos',
    kpi_lbl_aprendices: 'Aprendices Reales',
    kpi_sub_aprendices: 'Estudiantes registrados',
    kpi_lbl_mentores: 'Mentores Activos',
    kpi_sub_mentores: 'Tutores asignados',
    kpi_lbl_admins: 'Administradores',
    kpi_sub_admins: 'Líderes institucionales',
    kpi_lbl_avance: 'Avance Promedio',
    kpi_lbl_modulos: 'Módulos Hechos',
    kpi_sub_modulos: 'Completados acumulados',
    kpi_lbl_tasa: 'Tasa Finalización',
    kpi_sub_tasa: 'Certificación alcanzada',
    v_met_drilldown_hint: '💡 Gráficas Interactivas (Drill-Down): Haz clic sobre cualquier segmento del diagrama de pastel/dona o barra para desplegar el desglose explicativo de esa institución o ruta.',
    v_met_comp_tit: 'Consolidado de Instituciones Activas (Haz clic en cualquiera para ver su desglose)',
    v_met_comp_sub: 'Conteo real de Administradores, Mentores, Aprendices, Módulos Hechos y porcentaje de avance persistido en Azure SQL.',
    audit_btn_backup: '💾 Copia de Seguridad (.xlsx)',
    cfg_lbl_institucion: 'Alcance / Institución',
    ctrl_avance_titulo: '🎛️ Control Manual de Progreso y Modo de Pruebas',
    side_boveda_legal: '⚖️ Bóveda Legal & Compliance',
    toast_idioma_cambiado: '✓ Idioma actualizado a Español.'
  },
  en: {
    // Header
    hdr_menu_principal: 'Main Menu',
    hdr_centro_comando: 'EdTech Command Center',
    hdr_modo: 'Mode',
    hdr_mi_cuenta: 'My Account & Settings',
    hdr_cerrar_sesion: 'Log Out',

    // Sidebar Secciones
    side_sec_entornos: 'Environments & Institution',
    side_sec_metricas: 'Metrics & Contents',
    side_sec_seguridad: 'Security & Settings',
    side_sec_formacion: 'Training & Classes',
    side_sec_mi_formacion: 'My Learning',
    side_sec_metricas_cursos: 'Metrics & Courses',
    side_sec_mi_espacio: 'My Space & Records',

    // Sidebar Enlaces
    side_creador_entornos: 'Environment Creator',
    side_estructura_equipos: 'Structure & Teams',
    side_metricas_graficas: 'Metrics & Analytics',
    side_desempeno_docente: 'Teaching Performance & Training',
    side_catalogo_contenidos: 'Content Catalog',
    side_registro_actividad: 'Activity Log',
    side_configuracion_espacio: 'Settings & Workspace',
    side_mis_clases: 'My Classes & Tutoring',
    side_mis_rutas: 'My Learning Paths',
    side_mis_metricas: 'My Metrics & Charts',
    side_catalogo_cursos: 'Course Catalog',
    side_ocultar_menu: 'Hide Menu',
    side_mostrar_menu: 'Show Menu',

    // Roles
    rol_superadmin: 'Super Administrator',
    rol_admin: 'Institutional Administrator',
    rol_mentor: 'Mentor',
    rol_aprendiz: 'Apprentice',

    // Configuración & Preferencias
    cfg_categoria: 'SETTINGS & MY ACCOUNT',
    cfg_titulo: 'Settings & Preferences',
    cfg_subtitulo: 'Institutional customization, personal data, connectivity, backups and recycle bin.',
    cfg_volver: 'Back to Command Center',

    // Configuración Tabs
    cfg_tab_perfil: '👤 My Profile & Account',
    cfg_tab_idioma_apariencia: '🌐 Language & Appearance',
    cfg_tab_conectividad: '🌐 Connectivity & System',
    cfg_tab_backups: '💾 System Backups',
    cfg_tab_papelera: '♻️ Member Recycle Bin',
    cfg_tab_powerbi: '📊 Microsoft Power BI',

    // Perfil
    cfg_subir_foto: 'Upload Profile Photo',
    cfg_quitar_foto: 'Remove Photo',
    cfg_info_personal: 'Personal Account Information',
    cfg_nombre_completo: 'Full Name',
    cfg_correo: 'Email Address',
    cfg_cargo: 'Platform Role',
    cfg_institucion: 'Institution / Agreement',
    cfg_act_pwd: 'Secure Password Update',
    cfg_act_pwd_desc: 'Set a password with at least 6 digits. You can verify it with the eye icon.',
    cfg_pwd_nueva: 'New Password (minimum 6 characters)',
    cfg_pwd_conf: 'Confirm Password',
    cfg_btn_act_pwd: 'Update Password',

    // Idioma & Apariencia
    cfg_idioma_titulo: 'Platform Language',
    cfg_idioma_desc: 'Select the official language for the interface and texts across the entire system.',
    cfg_modo_titulo: 'System Visual Mode',
    cfg_modo_desc: 'Switch between Dark Mode and Light Mode according to your visual preferences.',
    cfg_modo_oscuro_tit: 'Dark Mode',
    cfg_modo_oscuro_sub: 'Night OLED Comfort',
    cfg_modo_oscuro_desc: 'OLED deep gray surfaces, balanced high contrast and cyan/blue accents to reduce eye fatigue during long sessions.',
    cfg_btn_modo_oscuro: 'Activate Dark Mode',
    cfg_modo_claro_tit: 'Light Mode',
    cfg_modo_claro_sub: 'Executive Day Clarity',
    cfg_modo_claro_desc: 'Immaculate white surfaces, optimal daylight contrast typography and corporate navy blue accents for maximum clarity.',
    cfg_btn_modo_claro: 'Activate Light Mode',

    // Content Catalog
    cat_categoria: 'MICROSOFT LIBRARY & COLLECTIONS',
    cat_titulo: 'Content Catalog',
    cat_desc: 'Explore learning pathways and send collections to each school, partner company or institution with anti-duplicate alerts.',
    cat_btn_enviar: 'Send Collection to Organization',
    cat_btn_subir: '+ Upload New Material',
    cat_explorar_material: 'Explore Material',
    cat_btn_enviar_org: 'Send to Org',
    cat_btn_enviar_org_title: 'Send / Assign this collection to an institution',
    cat_modulos: 'Modules',
    cat_para_mentores: 'For Mentors',
    cat_para_aprendices: 'For Apprentices',
    cat_global: 'Global',
    cat_institucion: 'Institution',
    cat_acceso_global: 'Global Access (All)',

    // Main views
    v_nodos_cat: 'ENVIRONMENTS & COMMUNITIES',
    v_nodos_tit: 'Environment Creator',
    v_nodos_desc: 'Comprehensive management of schools, partner companies, communities and license allocation.',
    v_nodos_sub: 'Active Institutions & Environments',
    v_nodos_btn_nuevo: 'New Institution',

    v_dir_cat: 'STRUCTURAL MANAGEMENT & ROLES',
    v_dir_tit: 'Organizational Structure & Teams',
    v_dir_desc: 'Institutional chart, job role distribution and staff load.',
    v_dir_btn_plantilla: 'Download Excel Template (.xlsx)',

    v_met_cat: 'TELEMETRY, ANALYTICS & PERFORMANCE',
    v_met_tit: 'Metrics & Performance',
    v_met_desc: 'Comprehensive monitoring of progress, module advancements and academic performance of the institution.',
    v_met_btn_excel: 'Download Metrics & Charts (.xlsx)',
    v_met_lbl_institucion: 'Institution:',

    v_cat_cat: 'TRAINING & PATHS',
    v_cat_tit: 'Training & Content Catalog',
    v_cat_desc: 'Official Microsoft Learn, SENA and certification learning pathways.',

    v_cel_cat: 'AUDIT & TRACEABILITY',
    v_cel_tit: 'Activity Log',
    v_cel_desc: 'Daily monitoring of new members and real-time audit log in a single unified view.',

    v_mentor_cat: 'CLASSROOM & TUTORING',
    v_mentor_tit: 'My Classroom & Progress Supervision',
    v_mentor_desc: 'Monitor real academic progress, study time and quiz performance of your apprentices (Read Only).',

    btn_modo_pruebas: '🎛️ Progress Control / Test Mode',
    v_nodos_btn_metricas_globales: '📊 View Consolidated & Metrics',
    v_dir_btn_cargar_bd: '📥 Upload Database',
    kpi_lbl_aprendices: 'Real Apprentices',
    kpi_sub_aprendices: 'Registered students',
    kpi_lbl_mentores: 'Active Mentors',
    kpi_sub_mentores: 'Assigned tutors',
    kpi_lbl_admins: 'Administrative Staff',
    kpi_sub_admins: 'Institutional leaders',
    kpi_lbl_avance: 'Average Progress',
    kpi_lbl_modulos: 'Completed Modules',
    kpi_sub_modulos: 'Cumulative total',
    kpi_lbl_tasa: 'Completion Rate',
    kpi_sub_tasa: 'Achieved certification',
    v_met_drilldown_hint: '💡 Interactive Charts (Drill-Down): Click on any pie/doughnut segment or bar to open the detailed breakdown for that institution or path.',
    v_met_comp_tit: 'Consolidated Active Institutions (Click any row to view its breakdown)',
    v_met_comp_sub: 'Real count of Apprentices, Mentors, Administrative Staff and progress percentage persisted in Azure SQL.',
    audit_btn_backup: '💾 Backup Copy (.xlsx)',
    cfg_lbl_institucion: 'Scope / Institution',
    ctrl_avance_titulo: '🎛️ Manual Progress Control & Test Mode',
    side_boveda_legal: '⚖️ Legal Vault & Compliance',
    toast_idioma_cambiado: '✓ Language updated to English.'
  },
  pt: {
    // Header
    hdr_menu_principal: 'Menu Principal',
    hdr_centro_comando: 'Centro de Comando EdTech',
    hdr_modo: 'Modo',
    hdr_mi_cuenta: 'Minha Conta & Ajustes',
    hdr_cerrar_sesion: 'Encerrar Sessão',

    // Sidebar Secciones
    side_sec_entornos: 'Ambientes & Instituição',
    side_sec_metricas: 'Métricas & Conteúdos',
    side_sec_seguridad: 'Segurança & Ajustes',
    side_sec_formacion: 'Formação & Aulas',
    side_sec_mi_formacion: 'Minha Formação',
    side_sec_metricas_cursos: 'Métricas & Cursos',
    side_sec_mi_espacio: 'Meu Espaço & Registro',

    // Sidebar Enlaces
    side_creador_entornos: 'Criador de Ambientes',
    side_estructura_equipos: 'Estrutura & Equipes',
    side_metricas_graficas: 'Métricas & Gráficos',
    side_desempeno_docente: 'Desempenho Docente & Formação',
    side_catalogo_contenidos: 'Catálogo de Conteúdos',
    side_registro_actividad: 'Registro de Atividade',
    side_configuracion_espacio: 'Configurações & Espaço',
    side_mis_clases: 'Minhas Aulas & Tutorias',
    side_mis_rutas: 'Minhas Trilhas de Aprendizagem',
    side_mis_metricas: 'Minhas Métricas & Gráficos',
    side_catalogo_cursos: 'Catálogo de Cursos',
    side_ocultar_menu: 'Ocultar Menu',
    side_mostrar_menu: 'Mostrar Menu',

    // Roles
    rol_superadmin: 'Super Administrador',
    rol_admin: 'Administrador Institucional',
    rol_mentor: 'Mentor',
    rol_aprendiz: 'Aprendiz',

    // Configuración & Preferencias
    cfg_categoria: 'CENTRO DE AJUSTES & MINHA CONTA',
    cfg_titulo: 'Configurações & Preferências',
    cfg_subtitulo: 'Personalização institucional, dados pessoais, conectividade, cópias de segurança e lixeira.',
    cfg_volver: 'Voltar ao Painel',

    // Configuración Tabs
    cfg_tab_perfil: '👤 Meu Perfil & Conta',
    cfg_tab_idioma_apariencia: '🌐 Idioma & Aparência',
    cfg_tab_conectividad: '🌐 Conectividade & Sistema',
    cfg_tab_backups: '💾 Cópias de Segurança',
    cfg_tab_papelera: '♻️ Lixeira de Membros',
    cfg_tab_powerbi: '📊 Microsoft Power BI',

    // Perfil
    cfg_subir_foto: 'Carregar Foto de Perfil',
    cfg_quitar_foto: 'Remover Foto',
    cfg_info_personal: 'Informações Pessoais da Conta',
    cfg_nombre_completo: 'Nome Completo',
    cfg_correo: 'E-mail',
    cfg_cargo: 'Cargo / Função na Plataforma',
    cfg_institucion: 'Instituição / Convênio',
    cfg_act_pwd: 'Atualização Segura de Senha',
    cfg_act_pwd_desc: 'Defina uma senha com pelo menos 6 dígitos. Você pode verificá-la com o ícone do olho.',
    cfg_pwd_nueva: 'Nova Senha (mínimo 6 caracteres)',
    cfg_pwd_conf: 'Confirmar Senha',
    cfg_btn_act_pwd: 'Atualizar Senha',

    // Idioma & Apariencia
    cfg_idioma_titulo: 'Idioma da Plataforma',
    cfg_idioma_desc: 'Selecione o idioma oficial para a interface e textos em todo o sistema.',
    cfg_modo_titulo: 'Modo Visual do Sistema',
    cfg_modo_desc: 'Alterne entre o Modo Escuro e o Modo Claro de acordo com suas preferências visuais.',
    cfg_modo_oscuro_tit: 'Modo Escuro',
    cfg_modo_oscuro_sub: 'Conforto Noturno OLED',
    cfg_modo_oscuro_desc: 'Superfícies em cinza profundo OLED, alto contraste visual equilibrado e toques ciano/azul para reduzir a fadiga ocular.',
    cfg_btn_modo_oscuro: 'Ativar Modo Escuro',
    cfg_modo_claro_tit: 'Modo Claro',
    cfg_modo_claro_sub: 'Clareza Diurna Executiva',
    cfg_modo_claro_desc: 'Superfícies brancas impecáveis, tipografia com ótimo contraste diurno e acabamentos em azul navy corporativo.',
    cfg_btn_modo_claro: 'Ativar Modo Claro',

    // Catálogo de Conteúdos
    cat_categoria: 'BIBLIOTECA & COLEÇÕES MICROSOFT',
    cat_titulo: 'Catálogo de Conteúdos',
    cat_desc: 'Explore as trilhas formativas e envie coleções para cada escola, empresa parceira ou instituição com alertas anti-duplicação.',
    cat_btn_enviar: 'Enviar Coleção para Organização',
    cat_btn_subir: '+ Enviar Novo Material',
    cat_explorar_material: 'Explorar Material',
    cat_btn_enviar_org: 'Enviar para Org',
    cat_btn_enviar_org_title: 'Enviar / Atribuir esta coleção a uma instituição',
    cat_modulos: 'Módulos',
    cat_para_mentores: 'Para Mentores',
    cat_para_aprendices: 'Para Aprendizes',
    cat_global: 'Global',
    cat_institucion: 'Instituição',
    cat_acceso_global: 'Acesso Global (Todas)',

    // Vistas principales
    v_nodos_cat: 'AMBIENTES & COMUNIDADES',
    v_nodos_tit: 'Criador de Ambientes',
    v_nodos_desc: 'Gestão integrada de escolas, empresas parceiras, comunidades e atribuição de licenças.',
    v_nodos_sub: 'Instituições e Ambientes Ativos',
    v_nodos_btn_nuevo: 'Nova Instituição',

    v_dir_cat: 'GESTÃO ESTRUTURAL & FUNÇÕES',
    v_dir_tit: 'Estrutura Organizacional & Equipes',
    v_dir_desc: 'Organograma institucional, distribuição de funções de trabalho e carga de pessoal.',
    v_dir_btn_plantilla: 'Baixar Modelo Excel (.xlsx)',

    v_met_cat: 'TELEMETRIA, ANÁLISE & DESEMPENHO',
    v_met_tit: 'Métricas e Desempenho',
    v_met_desc: 'Supervisão integral de progresso, avanço por módulos e rendimentos acadêmicos da instituição.',
    v_met_btn_excel: 'Baixar Métricas & Gráficos (.xlsx)',
    v_met_lbl_institucion: 'Instituição:',

    v_cat_cat: 'CAPACITAÇÃO & TRILHAS',
    v_cat_tit: 'Catálogo de Capacitações & Conteúdos',
    v_cat_desc: 'Trilhas oficiais de aprendizagem Microsoft Learn, SENA e programas de certificação.',

    v_cel_cat: 'AUDITORIA & RASTREABILIDADE',
    v_cel_tit: 'Registro de Atividade',
    v_cel_desc: 'Controle diário de novos membros e registro de auditoria em tempo real em uma única visualização.',

    v_mentor_cat: 'SALA DE AULA & TUTORIA',
    v_mentor_tit: 'Minha Turma & Supervisão de Progresso',
    v_mentor_desc: 'Monitore o progresso acadêmico real, tempo dedicado e desempenho em questionários dos seus aprendizes (Somente Leitura).',

    btn_modo_pruebas: '🎛️ Controle de Progresso / Testes',
    v_nodos_btn_metricas_globales: '📊 Ver Consolidado & Métricas',
    v_dir_btn_cargar_bd: '📥 Carregar Banco de Dados',
    kpi_lbl_aprendices: 'Aprendizes Reais',
    kpi_sub_aprendices: 'Estudantes registrados',
    kpi_lbl_mentores: 'Mentores Ativos',
    kpi_sub_mentores: 'Tutores atribuídos',
    kpi_lbl_admins: 'Corpo Administrativo',
    kpi_sub_admins: 'Líderes institucionais',
    kpi_lbl_avance: 'Avanço Médio',
    kpi_lbl_modulos: 'Módulos Concluídos',
    kpi_sub_modulos: 'Total acumulado',
    kpi_lbl_tasa: 'Taxa de Conclusão',
    kpi_sub_tasa: 'Certificação alcançada',
    v_met_drilldown_hint: '💡 Gráficos Interativos (Drill-Down): Clique em qualquer segmento de pizza/rosca ou barra para exibir o detalhamento explicativo daquela instituição ou trilha.',
    v_met_comp_tit: 'Consolidado de Instituições Ativas (Clique em qualquer uma para ver o detalhamento)',
    v_met_comp_sub: 'Contagem real de Aprendizes, Mentores, Corpo Administrativo e porcentagem de avanço persistida no Azure SQL.',
    audit_btn_backup: '💾 Cópia de Segurança (.xlsx)',
    cfg_lbl_institucion: 'Escopo / Instituição',
    ctrl_avance_titulo: '🎛️ Controle Manual de Progresso e Modo de Testes',
    side_boveda_legal: '⚖️ Cofre Legal & Compliance',
    toast_idioma_cambiado: '✓ Idioma atualizado para Português.'
  }
};

let idiomaAppActual = localStorage.getItem('app_idioma') || 'es';

function t(clave, fallback = '') {
  const dict = I18N_DICCIONARIO[idiomaAppActual] || I18N_DICCIONARIO['es'];
  if (dict && dict[clave] !== undefined) return dict[clave];
  return fallback || clave;
}

function alternarDropdownIdiomaHeader(event) {
  if (event) event.stopPropagation();
  const menu = document.getElementById('dropdown-header-idioma-menu');
  if (menu) menu.classList.toggle('hidden');
}

function cerrarDropdownIdiomaHeader() {
  const menu = document.getElementById('dropdown-header-idioma-menu');
  if (menu) menu.classList.add('hidden');
}

document.addEventListener('click', (e) => {
  const wrapper = document.getElementById('dropdown-header-idioma-wrapper');
  if (wrapper && !wrapper.contains(e.target)) {
    cerrarDropdownIdiomaHeader();
  }
});

function traducirTextoConDiccionarioAuto(textoOriginal, lang) {
  if (!textoOriginal || lang === 'es') return textoOriginal;
  const trimmed = textoOriginal.trim();
  if (!trimmed) return textoOriginal;
  const autoDict = window.I18N_AUTO && window.I18N_AUTO[lang] && window.I18N_AUTO[lang].exactos;
  if (autoDict && autoDict[trimmed]) {
    return textoOriginal.replace(trimmed, autoDict[trimmed]);
  }
  return textoOriginal;
}

function traducirDOMCompleto(raiz = document.body) {
  const lang = idiomaAppActual || 'es';
  if (!raiz) return;

  // 1. Atributos data-i18n explícitos
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const clave = el.getAttribute('data-i18n');
    const texto = t(clave);
    if (texto) {
      if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') {
        el.placeholder = texto;
      } else {
        el.textContent = texto;
      }
    }
  });

  // 2. Placeholders y titles en elementos interactivos
  raiz.querySelectorAll('input[placeholder], textarea[placeholder], [title]').forEach(el => {
    if (el.hasAttribute('placeholder')) {
      if (el.__origPlaceholderEs === undefined) el.__origPlaceholderEs = el.getAttribute('placeholder');
      el.setAttribute('placeholder', lang === 'es' ? el.__origPlaceholderEs : traducirTextoConDiccionarioAuto(el.__origPlaceholderEs, lang));
    }
    if (el.hasAttribute('title')) {
      if (el.__origTitleEs === undefined) el.__origTitleEs = el.getAttribute('title');
      el.setAttribute('title', lang === 'es' ? el.__origTitleEs : traducirTextoConDiccionarioAuto(el.__origTitleEs, lang));
    }
  });

  // 3. Nodos de texto en toda la página usando window.I18N_AUTO
  const walker = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT, null, false);
  let node;
  while ((node = walker.nextNode())) {
    const parent = node.parentElement;
    if (!parent) continue;
    const tag = parent.tagName;
    if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'CODE' || parent.hasAttribute('data-i18n')) continue;
    const val = node.nodeValue;
    if (!val || !val.trim()) continue;
    if (node.__origTextEs === undefined) {
      node.__origTextEs = val;
    }
    if (lang === 'es') {
      if (node.nodeValue !== node.__origTextEs) node.nodeValue = node.__origTextEs;
    } else {
      const traducido = traducirTextoConDiccionarioAuto(node.__origTextEs, lang);
      if (traducido !== node.nodeValue) node.nodeValue = traducido;
    }
  }
}

function cambiarIdiomaApp(lang, mostrarToastNotif = false) {
  if (!I18N_DICCIONARIO[lang]) lang = 'es';
  idiomaAppActual = lang;
  localStorage.setItem('app_idioma', lang);
  document.documentElement.lang = lang;

  traducirDOMCompleto(document.body);

  // 2. Actualizar botones selectores de idioma en Configuración
  const botones = document.querySelectorAll('.btn-selector-idioma');
  botones.forEach(btn => {
    const l = btn.getAttribute('data-lang');
    const check = btn.querySelector('.badge-idioma-check');
    if (l === lang) {
      btn.classList.add('activo');
      if (check) check.classList.remove('hidden');
    } else {
      btn.classList.remove('activo');
      if (check) check.classList.add('hidden');
    }
  });

  // 3. Actualizar botón en el header superior (solo texto limpio, sin banderas)
  const lblMap = { es: 'ES', en: 'EN', pt: 'PT' };
  const headerLbl = document.getElementById('header-idioma-lbl');
  if (headerLbl) headerLbl.textContent = lblMap[lang] || lang.toUpperCase();

  // 4. Reconfigurar sidebar para que todas las secciones y enlaces queden en el nuevo idioma (sin cambiar de vista)
  if (typeof configurarVistasSegunRol === 'function') {
    configurarVistasSegunRol(false);
  }

  // 5. Actualizar pastilla de rol en el header
  if (typeof actualizarPerfilSidebar === 'function') {
    actualizarPerfilSidebar();
  }

  // 6. Refrescar tarjetas de catálogo si están disponibles
  if (typeof cargarMateriales === 'function' && typeof catalogoColeccionesActuales !== 'undefined' && catalogoColeccionesActuales && catalogoColeccionesActuales.length > 0) {
    cargarMateriales();
  }

  // 7. Refrescar iconos de Lucide
  if (typeof refrescarIconos === 'function') {
    refrescarIconos();
  }

  // 8. Notificación Toast (solo si fue solicitada explícitamente al pulsar el botón)
  if (mostrarToastNotif) {
    mostrarToast(t('toast_idioma_cambiado', '✓ Idioma actualizado.'), 'exito');
  }
}

function inicializarIdiomaApp() {
  const lang = localStorage.getItem('app_idioma') || 'es';
  cambiarIdiomaApp(lang, false);
}

// ---------------------------------------------------------------------
// SELECCIÓN Y GESTIÓN DE MODOS VISUALES Y LOGOS OFICIALES (CLARO / OSCURO)
// ---------------------------------------------------------------------
const LOGO_CONSULTORIA_DARK = '/static/logo-consultoria.png';
const LOGO_CONSULTORIA_LIGHT = '/static/logo-consultoria-light.png';

const SVG_ICONO_SOL_MINIMAL = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" class="w-4 h-4 transition-transform duration-200"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>`;
const SVG_ICONO_LUNA_MINIMAL = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" class="w-4 h-4 transition-transform duration-200"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>`;

function obtenerTemaInicialSincronizado() {
  try {
    const params = new URLSearchParams(window.location.search);
    const urlTheme = (params.get('theme') || '').toLowerCase().trim();
    if (urlTheme === 'dark' || urlTheme === 'light') {
      localStorage.setItem('consultoria_theme', urlTheme);
      localStorage.setItem('edtech_theme', urlTheme);
      localStorage.setItem('theme', urlTheme);
      localStorage.setItem('edtech_tema_visual', urlTheme === 'dark' ? 'oscuro' : 'claro');
      return urlTheme;
    }
    const storedTheme = (
      localStorage.getItem('consultoria_theme') ||
      localStorage.getItem('edtech_theme') ||
      localStorage.getItem('theme') ||
      ''
    ).toLowerCase().trim();
    if (storedTheme === 'dark' || storedTheme === 'light') {
      return storedTheme;
    }
    return (localStorage.getItem('edtech_tema_visual') === 'oscuro') ? 'dark' : 'light';
  } catch (e) {
    return 'light';
  }
}

function sincronizarEnlacesWebConTema(temaWeb) {
  const themeVal = (temaWeb === 'dark' || temaWeb === 'oscuro') ? 'dark' : 'light';
  try {
    const enlaces = document.querySelectorAll('a[data-web-link="true"], a.link-volver-web, a[href*="volver"], a[id*="volver-web"], a[href*="consultoria-edtech-web.onrender.com"]');
    enlaces.forEach((a) => {
      const rawHref = a.getAttribute('href');
      if (!rawHref || rawHref.startsWith('#') || rawHref.startsWith('javascript:')) return;
      try {
        const u = new URL(rawHref, window.location.origin);
        u.searchParams.set('theme', themeVal);
        a.setAttribute('href', u.toString());
      } catch (_) {}
    });
  } catch (_) {}
}

function irASitioWebComercial(urlDestino) {
  const temaActual = (document.documentElement.getAttribute('data-theme') === 'dark' || document.documentElement.classList.contains('dark')) ? 'dark' : 'light';
  const base = urlDestino || 'https://consultoria-edtech-web.onrender.com';
  try {
    const u = new URL(base);
    u.searchParams.set('theme', temaActual);
    window.location.href = u.toString();
  } catch (_) {
    window.location.href = `https://consultoria-edtech-web.onrender.com/?theme=${temaActual}`;
  }
}
window.irASitioWebComercial = irASitioWebComercial;
window.sincronizarEnlacesWebConTema = sincronizarEnlacesWebConTema;

function aplicarTemaYLogos(tema) {
  const esOscuro = (tema === 'oscuro' || tema === 'dark');
  const modo = esOscuro ? 'oscuro' : 'claro';
  const temaWeb = esOscuro ? 'dark' : 'light';

  document.documentElement.setAttribute('data-theme', temaWeb);
  document.body.classList.remove('tema-predeterminado', 'tema-oscuro', 'tema-claro', 'tema-institucional', 'tema-artistico', 'dark-mode');
  document.body.classList.add(`tema-${modo}`);

  if (esOscuro) {
    document.documentElement.classList.add('dark', 'dark-mode');
    document.body.classList.add('dark', 'dark-mode');
  } else {
    document.documentElement.classList.remove('dark', 'dark-mode');
    document.body.classList.remove('dark', 'dark-mode');
  }

  // Sincronizar colores globales de Chart.js para máxima nitidez en Modo Claro (#0F172A) y Modo Oscuro (#FFFFFF)
  if (typeof Chart !== 'undefined' && Chart.defaults) {
    Chart.defaults.color = esOscuro ? '#FFFFFF' : '#0F172A';
    Chart.defaults.borderColor = esOscuro ? 'rgba(255, 255, 255, 0.08)' : 'rgba(15, 23, 42, 0.08)';
  }

  try {
    localStorage.setItem('consultoria_theme', temaWeb);
    localStorage.setItem('edtech_theme', temaWeb);
    localStorage.setItem('theme', temaWeb);
    localStorage.setItem('edtech_tema_visual', modo);
  } catch (_) {}
  sincronizarEnlacesWebConTema(temaWeb);

  // Actualizar dinámicamente todos los logos oficiales de Consultoría en Login, 2FA, Recuperar y Sidebar de todos los roles
  const rutaLogo = esOscuro ? LOGO_CONSULTORIA_DARK : LOGO_CONSULTORIA_LIGHT;
  document.querySelectorAll('.logo-consultoria-dinamico, #logo-auth-consultoria, #logo-sidebar-consultoria').forEach((imgEl) => {
    if (imgEl && imgEl.tagName === 'IMG') {
      imgEl.setAttribute('src', rutaLogo);
      imgEl.style.objectFit = 'contain';
    }
  });

  // Limpiar estilos manuales inline para respetar la paleta oficial al 100%
  document.documentElement.style.removeProperty('--navy-sidebar');
  document.documentElement.style.removeProperty('--navy-hover');
  document.documentElement.style.removeProperty('--cyan-accent');

  const badgeOscuro = document.getElementById('badge-tema-oscuro');
  const badgeClaro = document.getElementById('badge-tema-claro');
  if (badgeOscuro) {
    if (esOscuro) badgeOscuro.classList.remove('hidden');
    else badgeOscuro.classList.add('hidden');
  }
  if (badgeClaro) {
    if (!esOscuro) badgeClaro.classList.remove('hidden');
    else badgeClaro.classList.add('hidden');
  }

  // Actualizar ambos interruptores circulares (Auth y Navbar) con el mismo ícono limpio de Luna / Sol
  const iconoHtml = esOscuro ? SVG_ICONO_SOL_MINIMAL : SVG_ICONO_LUNA_MINIMAL;
  ['lbl-header-modo-icono', 'lbl-auth-modo-icono'].forEach((idIcono) => {
    const el = document.getElementById(idIcono);
    if (el) el.innerHTML = iconoHtml;
  });

  const btnPerfilClaro = document.getElementById('btn-perfil-modo-claro');
  const btnPerfilOscuro = document.getElementById('btn-perfil-modo-oscuro');
  if (btnPerfilClaro && btnPerfilOscuro) {
    if (esOscuro) {
      btnPerfilOscuro.className = 'px-4 py-3 rounded-xl border-2 border-[#00C8FF] bg-[#0A192F] text-[#00C8FF] font-bold text-xs flex items-center justify-center gap-2 transition-all shadow-md cursor-pointer ring-2 ring-[#0052FF]/30';
      btnPerfilClaro.className = 'px-4 py-3 rounded-xl border border-[#1E1E26] bg-[#101014] text-[#9CA3AF] font-bold text-xs flex items-center justify-center gap-2 transition-all shadow-xs cursor-pointer opacity-80 hover:opacity-100';
    } else {
      btnPerfilClaro.className = 'px-4 py-3 rounded-xl border-2 border-[#0052FF] bg-[#EEF4FF] text-[#07101E] font-bold text-xs flex items-center justify-center gap-2 transition-all shadow-md cursor-pointer ring-2 ring-[#0052FF]/20';
      btnPerfilOscuro.className = 'px-4 py-3 rounded-xl border border-[#E2E8F0] bg-white text-[#475569] font-bold text-xs flex items-center justify-center gap-2 transition-all shadow-xs cursor-pointer opacity-85 hover:opacity-100';
    }
  }

  if (typeof actualizarBrandingOrganizacionUI === 'function' && currentUser) {
    actualizarBrandingOrganizacionUI();
  }
  if (typeof actualizarLogoHeroAdminConvenio === 'function') {
    actualizarLogoHeroAdminConvenio();
  }
  if (typeof actualizarPreviewsDobleLogoConfig === 'function') {
    actualizarPreviewsDobleLogoConfig();
  }
  if (typeof actualizarPreviewLogoEstructura === 'function') {
    const selEst = document.getElementById('select-filtro-org-jerarquia');
    if (selEst) actualizarPreviewLogoEstructura(selEst.value || null);
  }
  if (typeof renderizarTablaComparativaInstituciones === 'function' && window.__ultimasInstitucionesComparativa) {
    renderizarTablaComparativaInstituciones({ instituciones_comparativa: window.__ultimasInstitucionesComparativa });
  }
  if (typeof renderizarGraficasOrganizacion === 'function' && typeof analiticaOrgActual !== 'undefined' && analiticaOrgActual && document.getElementById('vista-metricas') && !document.getElementById('vista-metricas').classList.contains('hidden')) {
    renderizarGraficasOrganizacion(analiticaOrgActual);
  }
  if (typeof cargarNodosInstitucionales === 'function' && document.getElementById('vista-nodos') && !document.getElementById('vista-nodos').classList.contains('hidden')) {
    cargarNodosInstitucionales();
  }

  if (typeof actualizarAvataresUsuarioPorTema === 'function' && currentUser) {
    actualizarAvataresUsuarioPorTema();
  }
  if (typeof cargarMetricasYGraficasMentor === 'function' && document.getElementById('vista-mentor-clase') && !document.getElementById('vista-mentor-clase').classList.contains('hidden')) {
    cargarMetricasYGraficasMentor();
  }
  if (typeof _chartExpedienteUsuarioInstance !== 'undefined' && _chartExpedienteUsuarioInstance && _chartExpedienteUsuarioInstance.options) {
    try {
      const tickColorExp = esOscuro ? '#FFFFFF' : '#0F172A';
      const gridColorExp = esOscuro ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)';
      if (_chartExpedienteUsuarioInstance.options.scales?.y?.ticks) _chartExpedienteUsuarioInstance.options.scales.y.ticks.color = tickColorExp;
      if (_chartExpedienteUsuarioInstance.options.scales?.y?.grid) _chartExpedienteUsuarioInstance.options.scales.y.grid.color = gridColorExp;
      if (_chartExpedienteUsuarioInstance.options.scales?.x?.ticks) _chartExpedienteUsuarioInstance.options.scales.x.ticks.color = tickColorExp;
      _chartExpedienteUsuarioInstance.update();
    } catch (_) {}
  }
  if (typeof renderizarCuadroHonorTop5AprendicesMentor === 'function' && window.mentorAlumnosActuales && document.getElementById('tabla-top5-aprendices-mentor-body')) {
    renderizarCuadroHonorTop5AprendicesMentor(window.mentorAlumnosActuales);
  }
  if (typeof cargarMetricasPrivadasAprendiz === 'function' && document.getElementById('contenedor-metricas-aprendiz-privadas') && !document.getElementById('contenedor-metricas-aprendiz-privadas').classList.contains('hidden')) {
    cargarMetricasPrivadasAprendiz();
  }
  if (typeof cargarQuizzesParaMentoresAdmin === 'function' && currentUser && currentUser.rol === 'Administrador' && document.getElementById('chart-admin-quizzes-mentores') && document.getElementById('vista-admin-convenio') && !document.getElementById('vista-admin-convenio').classList.contains('hidden')) {
    cargarQuizzesParaMentoresAdmin(currentUser.organizacion_id);
  }

  if (typeof refrescarIconos === 'function') refrescarIconos();
}
window.aplicarTemaYLogos = aplicarTemaYLogos;

function seleccionarTemaVisual(modo) {
  aplicarTemaYLogos(modo);
}

function alternarTemaVisualRapido() {
  const actual = localStorage.getItem('edtech_tema_visual') || 'claro';
  const nuevo = (actual === 'oscuro') ? 'claro' : 'oscuro';
  aplicarTemaYLogos(nuevo);
  mostrarToast(nuevo === 'oscuro' ? '🌙 Modo Oscuro (Negro Mate) activado' : '☀️ Modo Claro (Blanco Puro) activado', 'info');
}

function actualizarVisibilidadTemasSegunRol() {
  const modo = localStorage.getItem('edtech_tema_visual') || 'claro';
  aplicarTemaYLogos(modo);
}

// ---------------------------------------------------------------------
// GESTIÓN DE SUBIDA Y RESTABLECIMIENTO DEL LOGO INSTITUCIONAL
// ---------------------------------------------------------------------
let orgIdParaSubirLogo = null;

function cambiarLogoOrgDirecto(orgId, orgNombre) {
  orgIdParaSubirLogo = orgId;
  const input = document.getElementById('input-logo-org-admin');
  if (input) input.click();
}

async function procesarSubidaLogoOrg(event, modo = 'light') {
  const file = event.target.files && event.target.files[0];
  if (!file) return;

  if (file.size > 2 * 1024 * 1024) {
    event.target.value = '';
    return mostrarToast('La imagen de logo institucional no debe superar los 2MB.', 'advertencia');
  }

  const orgId = orgIdParaSubirLogo ||
                (currentUser && currentUser.organizacion_id) || 
                (currentUser && currentUser.organizacion && currentUser.organizacion.id) || 
                (allOrganizations && allOrganizations.length > 0 ? allOrganizations[0].id : 1);
  orgIdParaSubirLogo = null;

  const reader = new FileReader();
  reader.onload = async (e) => {
    const base64Data = e.target.result;
    const bodyPayload = (modo === 'dark')
      ? { logo_dark_url: base64Data }
      : { logo_url: base64Data, logo_light_url: base64Data };
    try {
      const res = await fetch(`${API_BASE}/api/organizaciones/${orgId}/logo`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bodyPayload)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Error al guardar el logo institucional');

      if (!currentUser.organizacion) currentUser.organizacion = {};
      if (modo === 'dark') {
        currentUser.organizacion.logo_dark_url = base64Data;
        currentUser.org_logo_dark_url = base64Data;
      } else {
        currentUser.organizacion.logo_url = base64Data;
        currentUser.organizacion.logo_light_url = base64Data;
        currentUser.org_logo_url = base64Data;
        currentUser.org_logo_light_url = base64Data;
      }
      localStorage.setItem('edtech_usuario', JSON.stringify(currentUser));

      // Actualizar en allOrganizations en memoria
      const orgIdx = allOrganizations.findIndex(o => parseInt(o.id) === parseInt(orgId));
      if (orgIdx !== -1) {
        if (modo === 'dark') {
          allOrganizations[orgIdx].logo_dark_url = base64Data;
        } else {
          allOrganizations[orgIdx].logo_url = base64Data;
          allOrganizations[orgIdx].logo_light_url = base64Data;
        }
      }

      actualizarBrandingOrganizacionUI();
      if (typeof actualizarLogoHeroAdminConvenio === 'function') actualizarLogoHeroAdminConvenio();
      if (typeof actualizarPreviewsDobleLogoConfig === 'function') actualizarPreviewsDobleLogoConfig();
      if (typeof cargarNodosInstitucionales === 'function') cargarNodosInstitucionales();
      if (typeof actualizarPreviewLogoEstructura === 'function') actualizarPreviewLogoEstructura(orgId);
      if (typeof renderizarTablaComparativaInstituciones === 'function' && window.__ultimasInstitucionesComparativa) {
        renderizarTablaComparativaInstituciones({ instituciones_comparativa: window.__ultimasInstitucionesComparativa });
      }
      mostrarToast(`✅ ¡Logo Modo ${modo === 'dark' ? 'Oscuro' : 'Claro'} guardado y publicado en tiempo real!`, 'exito');
    } catch (err) {
      mostrarToast(err.message, 'error');
    } finally {
      event.target.value = '';
    }
  };
  reader.readAsDataURL(file);
}

async function eliminarLogoOrgActual() {
  const orgId = (currentUser && currentUser.organizacion_id) || 
                (currentUser && currentUser.organizacion && currentUser.organizacion.id) || 
                (allOrganizations && allOrganizations.length > 0 ? allOrganizations[0].id : 1);

  try {
    const res = await fetch(`${API_BASE}/api/organizaciones/${orgId}/logo`, {
      method: 'DELETE'
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || 'Error al restablecer el logo');

    if (currentUser.organizacion) currentUser.organizacion.logo_url = null;
    currentUser.org_logo_url = null;
    localStorage.setItem('edtech_usuario', JSON.stringify(currentUser));

    const orgIdx = allOrganizations.findIndex(o => parseInt(o.id) === parseInt(orgId));
    if (orgIdx !== -1) {
      allOrganizations[orgIdx].logo_url = null;
    }

    actualizarBrandingOrganizacionUI();
    if (typeof cargarNodosInstitucionales === 'function') cargarNodosInstitucionales();
    mostrarToast('Logo institucional restablecido exitosamente.', 'info');
  } catch (err) {
    mostrarToast(err.message, 'error');
  }
}

// ---------------------------------------------------------------------
// GESTIÓN DE LOGOS INSTITUCIONALES DENTRO DE MODALES (CREAR / EDITAR)
// ---------------------------------------------------------------------
let crearOrgLogoBase64 = null;
let crearOrgLogoDarkBase64 = null;
let editOrgLogoBase64 = null;
let editOrgLogoDarkBase64 = null;
let editOrgLogoEliminado = false;
let editOrgLogoDarkEliminado = false;

function obtenerLogoInstitucionPorTema(org) {
  if (!org) return '';
  const esOscuro = document.documentElement.getAttribute('data-theme') === 'dark' || document.documentElement.classList.contains('dark');
  const lightUrl = (org.logo_light_url || org.logo_url || '').trim();
  const darkUrl = (org.logo_dark_url || '').trim();
  return esOscuro ? (darkUrl || lightUrl) : (lightUrl || darkUrl);
}
window.obtenerLogoInstitucionPorTema = obtenerLogoInstitucionPorTema;

function previsualizarLogoCrearOrg(event, modo = 'light') {
  const file = event.target.files && event.target.files[0];
  if (!file) return;

  if (file.size > 2 * 1024 * 1024) {
    mostrarToast('La imagen de logo no debe superar los 2MB.', 'advertencia');
    event.target.value = '';
    return;
  }

  const reader = new FileReader();
  reader.onload = (e) => {
    const resData = e.target.result;
    if (modo === 'dark') {
      crearOrgLogoDarkBase64 = resData;
      const img = document.getElementById('img-preview-crear-org-logo-dark');
      const icon = document.getElementById('icono-preview-crear-org-logo-dark');
      const lbl = document.getElementById('label-crear-org-logo-dark-text');
      const btn = document.getElementById('btn-remover-crear-org-logo-dark');
      if (img) { img.src = resData; img.classList.remove('hidden'); }
      if (icon) icon.classList.add('hidden');
      if (lbl) lbl.innerText = file.name;
      if (btn) btn.classList.remove('hidden');
    } else {
      crearOrgLogoBase64 = resData;
      const img = document.getElementById('img-preview-crear-org-logo');
      const icon = document.getElementById('icono-preview-crear-org-logo');
      const lbl = document.getElementById('label-crear-org-logo-text');
      const btn = document.getElementById('btn-remover-crear-org-logo');
      if (img) { img.src = resData; img.classList.remove('hidden'); }
      if (icon) icon.classList.add('hidden');
      if (lbl) lbl.innerText = file.name;
      if (btn) btn.classList.remove('hidden');
    }
  };
  reader.readAsDataURL(file);
}

function removerLogoCrearOrg(modo = 'all') {
  if (modo === 'light' || modo === 'all') {
    crearOrgLogoBase64 = null;
    const input = document.getElementById('crear-org-logo-file');
    if (input) input.value = '';
    const img = document.getElementById('img-preview-crear-org-logo');
    const icon = document.getElementById('icono-preview-crear-org-logo');
    const lbl = document.getElementById('label-crear-org-logo-text');
    const btn = document.getElementById('btn-remover-crear-org-logo');
    if (img) { img.src = ''; img.classList.add('hidden'); }
    if (icon) icon.classList.remove('hidden');
    if (lbl) lbl.innerText = 'Subir Logo Claro';
    if (btn) btn.classList.add('hidden');
  }
  if (modo === 'dark' || modo === 'all') {
    crearOrgLogoDarkBase64 = null;
    const inputD = document.getElementById('crear-org-logo-dark-file');
    if (inputD) inputD.value = '';
    const imgD = document.getElementById('img-preview-crear-org-logo-dark');
    const iconD = document.getElementById('icono-preview-crear-org-logo-dark');
    const lblD = document.getElementById('label-crear-org-logo-dark-text');
    const btnD = document.getElementById('btn-remover-crear-org-logo-dark');
    if (imgD) { imgD.src = ''; imgD.classList.add('hidden'); }
    if (iconD) iconD.classList.remove('hidden');
    if (lblD) lblD.innerText = 'Subir Logo Oscuro';
    if (btnD) btnD.classList.add('hidden');
  }
}

function previsualizarLogoEditarOrg(event, modo = 'light') {
  const file = event.target.files && event.target.files[0];
  if (!file) return;

  if (file.size > 2 * 1024 * 1024) {
    mostrarToast('La imagen de logo no debe superar los 2MB.', 'advertencia');
    event.target.value = '';
    return;
  }

  const reader = new FileReader();
  reader.onload = (e) => {
    const resData = e.target.result;
    if (modo === 'dark') {
      editOrgLogoDarkBase64 = resData;
      editOrgLogoDarkEliminado = false;
      const img = document.getElementById('img-preview-edit-org-logo-dark');
      const txtSin = document.getElementById('txt-sin-logo-edit-org-dark');
      const lbl = document.getElementById('label-edit-org-logo-dark-status');
      const btn = document.getElementById('btn-remover-edit-org-logo-dark');
      if (img) { img.src = resData; img.classList.remove('hidden'); }
      if (txtSin) txtSin.classList.add('hidden');
      if (lbl) lbl.innerText = 'Logo oscuro seleccionado';
      if (btn) btn.classList.remove('hidden');
    } else {
      editOrgLogoBase64 = resData;
      editOrgLogoEliminado = false;
      const img = document.getElementById('img-preview-edit-org-logo');
      const txtSin = document.getElementById('txt-sin-logo-edit-org');
      const lbl = document.getElementById('label-edit-org-logo-status');
      const btn = document.getElementById('btn-remover-edit-org-logo');
      if (img) { img.src = resData; img.classList.remove('hidden'); }
      if (txtSin) txtSin.classList.add('hidden');
      if (lbl) lbl.innerText = 'Logo claro seleccionado';
      if (btn) btn.classList.remove('hidden');
    }
  };
  reader.readAsDataURL(file);
}

function removerLogoEditarOrg(modo = 'light') {
  if (modo === 'dark') {
    editOrgLogoDarkBase64 = null;
    editOrgLogoDarkEliminado = true;
    const input = document.getElementById('edit-org-logo-dark-file');
    if (input) input.value = '';
    const img = document.getElementById('img-preview-edit-org-logo-dark');
    const txtSin = document.getElementById('txt-sin-logo-edit-org-dark');
    const lbl = document.getElementById('label-edit-org-logo-dark-status');
    const btn = document.getElementById('btn-remover-edit-org-logo-dark');
    if (img) { img.src = ''; img.classList.add('hidden'); }
    if (txtSin) txtSin.classList.remove('hidden');
    if (lbl) lbl.innerText = 'Logo oscuro eliminado';
    if (btn) btn.classList.add('hidden');
  } else {
    editOrgLogoBase64 = null;
    editOrgLogoEliminado = true;
    const input = document.getElementById('edit-org-logo-file');
    if (input) input.value = '';
    const img = document.getElementById('img-preview-edit-org-logo');
    const txtSin = document.getElementById('txt-sin-logo-edit-org');
    const lbl = document.getElementById('label-edit-org-logo-status');
    const btn = document.getElementById('btn-remover-edit-org-logo');
    if (img) { img.src = ''; img.classList.add('hidden'); }
    if (txtSin) txtSin.classList.remove('hidden');
    if (lbl) lbl.innerText = 'Logo claro eliminado';
    if (btn) btn.classList.add('hidden');
  }
}

function obtenerClaseBadgeRol(rol) {
  if (!rol) return 'badge-corp-aprendiz';
  if (rol.includes('Super')) return 'badge-corp-superadmin';
  if (rol === 'Administrador') return 'badge-corp-admin';
  if (rol === 'Mentor') return 'badge-corp-mentor';
  return 'badge-corp-aprendiz';
}

function actualizarEstiloModoDominio(nameGroup) {
  const radios = document.querySelectorAll(`input[name="${nameGroup}"]`);
  radios.forEach(r => {
    const label = r.closest('.radio-opc-modo');
    if (label) {
      if (r.checked) {
        label.classList.add('seleccionado');
      } else {
        label.classList.remove('seleccionado');
      }
    }
  });
}

// =====================================================================
// 2. SEPARACIÓN ESTRICTA DE VISTAS Y MENÚ POR ROL
// =====================================================================
function configurarVistasSegunRol(forzarNavegacionInicial = false) {
  const rolRaw = currentUser ? String(currentUser.rol || '').trim() : '';
  const rol = rolRaw.toLowerCase().trim();
  const navContainer = document.getElementById('sidebar-nav-container');
  if (!navContainer) return;

  let linksHtml = '';

  if (rol.includes('super')) {
    linksHtml = `
      <div class="px-3 pt-1 pb-1">
        <span class="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">${t('side_sec_entornos', 'Entornos & Institución')}</span>
      </div>
      <a id="nav-item-nodos" onclick="navegarVista('nodos')" class="sidebar-link">
        <i data-lucide="building-2" class="w-4 h-4 shrink-0 text-cyan-400"></i>
        <span>${t('side_creador_entornos', 'Creador de Entornos')}</span>
      </a>
      <a id="nav-item-directorio" onclick="navegarVista('directorio')" class="sidebar-link">
        <i data-lucide="users-2" class="w-4 h-4 shrink-0 text-emerald-400"></i>
        <span>${t('side_estructura_equipos', 'Estructura & Equipos')}</span>
      </a>

      <div class="px-3 pt-3 pb-1">
        <span class="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">${t('side_sec_metricas', 'Métricas & Contenidos')}</span>
      </div>
      <a id="nav-item-metricas" onclick="navegarVista('metricas')" class="sidebar-link">
        <i data-lucide="bar-chart-2" class="w-4 h-4 shrink-0 text-amber-400"></i>
        <span>${t('side_metricas_graficas', 'Métricas & Gráficas')}</span>
      </a>
      <a id="nav-item-catalogo" onclick="navegarVista('catalogo')" class="sidebar-link">
        <i data-lucide="layers" class="w-4 h-4 shrink-0 text-cyan-300"></i>
        <span>${t('side_catalogo_contenidos', 'Catálogo de Contenidos')}</span>
      </a>

      <div class="px-3 pt-3 pb-1">
        <span class="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">${t('side_sec_seguridad', 'Seguridad & Ajustes')}</span>
      </div>
      <a id="nav-item-celador" onclick="navegarVista('celador')" class="sidebar-link">
        <i data-lucide="clipboard-list" class="w-4 h-4 shrink-0 text-cyan-400"></i>
        <span>${t('side_registro_actividad', 'Registro de Actividad')}</span>
      </a>
      <a id="nav-item-configuraciones" onclick="navegarVista('configuraciones')" class="sidebar-link">
        <i data-lucide="settings" class="w-4 h-4 shrink-0 text-slate-300"></i>
        <span>${t('side_configuracion_espacio', 'Configuración & Espacio')}</span>
      </a>
    `;
  } else if (esAdminInstitucionalLegal()) {
    linksHtml = `
      <a id="nav-item-boveda-legal" onclick="navegarVista('boveda-legal')" class="sidebar-link active btn-sidebar-bodega-legal">
        <i data-lucide="folder-lock" class="w-4 h-4 shrink-0"></i>
        <span>Administrador Institucional Legal</span>
      </a>
      <div class="px-3 pt-3 pb-1">
        <span class="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">Ajustes & Cuenta</span>
      </div>
      <a id="nav-item-configuraciones" onclick="navegarVista('configuraciones')" class="sidebar-link">
        <i data-lucide="settings" class="w-4 h-4 shrink-0 text-slate-300"></i>
        <span>${t('side_configuracion_espacio', 'Configuración & Espacio')}</span>
      </a>
    `;
  } else if (rol.includes('mentor')) {
    // ENTORNO 2: MENTOR (3 secciones limpias en Sidebar; Quizzes en Mi Grupo y Buzón en Navbar)
    linksHtml = `
      <div class="px-3 pt-1 pb-1">
        <span class="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">Entorno Mentor</span>
      </div>
      <a id="nav-item-catalogo" onclick="navegarVista('catalogo')" class="sidebar-link">
        <i data-lucide="layers" class="w-4 h-4 shrink-0 text-cyan-400"></i>
        <span>Mis Colecciones & Publicación</span>
      </a>
      <a id="nav-item-mentor-clase" onclick="navegarVista('mentor-clase')" class="sidebar-link">
        <i data-lucide="users" class="w-4 h-4 shrink-0 text-sky-400"></i>
        <span>Mi Grupo & Comparativa Institucional</span>
      </a>
      <a id="nav-item-configuraciones" onclick="navegarVista('configuraciones')" class="sidebar-link">
        <i data-lucide="settings" class="w-4 h-4 shrink-0 text-slate-300"></i>
        <span>Configuración & Perfil</span>
      </a>
    `;
  } else if (rol.includes('aprendiz') || rol.includes('estudiante')) {
    // ENTORNO 1: APRENDIZ (3 secciones minimalistas dedicadas)
    linksHtml = `
      <div class="px-3 pt-1 pb-1">
        <span class="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">Mi Aprendizaje</span>
      </div>
      <a id="nav-item-aprendiz" onclick="navegarVista('aprendiz')" class="sidebar-link">
        <i data-lucide="book-open" class="w-4 h-4 shrink-0 text-sky-400"></i>
        <span>Mis Colecciones & Quizzes</span>
      </a>
      <a id="nav-item-metricas" onclick="navegarVista('metricas')" class="sidebar-link">
        <i data-lucide="bar-chart-2" class="w-4 h-4 shrink-0 text-cyan-400"></i>
        <span>Mi Progreso & Ranking de Grupo</span>
      </a>
      <a id="nav-item-configuraciones" onclick="navegarVista('configuraciones')" class="sidebar-link">
        <i data-lucide="settings" class="w-4 h-4 shrink-0 text-slate-300"></i>
        <span>Configuración & Perfil</span>
      </a>
    `;
  } else {
    // ENTORNO 3: ADMINISTRADOR INSTITUCIONAL (4 secciones limpias en Sidebar; Buzón vive en Navbar)
    linksHtml = `
      <div class="px-3 pt-1 pb-1">
        <span class="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">Gestión Institucional</span>
      </div>
      <a id="nav-item-admin-convenio" onclick="navegarVista('admin-convenio')" class="sidebar-link">
        <i data-lucide="building" class="w-4 h-4 shrink-0 text-cyan-400"></i>
        <span>Resumen & Colecciones Recibidas</span>
      </a>
      <a id="nav-item-directorio" onclick="navegarVista('directorio')" class="sidebar-link">
        <i data-lucide="users-2" class="w-4 h-4 shrink-0 text-emerald-400"></i>
        <span>Equipo, Grupos & Gestión de Roles</span>
      </a>
      <a id="nav-item-metricas" onclick="navegarVista('metricas')" class="sidebar-link">
        <i data-lucide="bar-chart-2" class="w-4 h-4 shrink-0 text-sky-400"></i>
        <span>Métricas Institucionales</span>
      </a>
      <a id="nav-item-configuraciones" onclick="navegarVista('configuraciones')" class="sidebar-link">
        <i data-lucide="settings" class="w-4 h-4 shrink-0 text-slate-300"></i>
        <span>Configuración Institucional</span>
      </a>
    `;
  }

  navContainer.innerHTML = linksHtml;

  // Visibilidad de botones del catálogo según rol (Aprendices y Mentores no muestran "Enviar Colección a Organización")
  const contAccionesCat = document.getElementById('contenedor-acciones-catalogo');
  if (contAccionesCat) {
    if (rol.includes('aprendiz') || rol.includes('estudiante') || rol.includes('mentor')) {
      contAccionesCat.classList.add('hidden');
    } else {
      contAccionesCat.classList.remove('hidden');
    }
  }

  const todasVistas = ['nodos', 'admin-convenio', 'directorio', 'aprendiz', 'mentor-clase', 'metricas', 'catalogo', 'celador', 'boveda-legal', 'configuraciones'];
  const vistaActivaActual = todasVistas.find(v => {
    const el = document.getElementById(`vista-${v}`);
    return el && !el.classList.contains('hidden');
  });

  if (forzarNavegacionInicial || !vistaActivaActual) {
    // Selección de vista de aterrizaje inicial según rol normalizado
    if (rol.includes('super')) {
      navegarVista('nodos');
    } else if (rol.includes('bodega') || rol.includes('auditor') || (currentUser && ['diegoalexander.nino.583@hotmail.com', 'diego.alexander.nino.583@hotmail.com'].includes(String(currentUser.correo || '').toLowerCase().trim()))) {
      navegarVista('boveda-legal');
    } else if (rol.includes('mentor')) {
      navegarVista('catalogo');
    } else if (rol.includes('aprendiz') || rol.includes('estudiante')) {
      navegarVista('aprendiz');
    } else {
      // Administrador Institucional y cualquier rol nuevo
      navegarVista('admin-convenio');
    }
  } else {
    // Mantener la vista activa y marcar el enlace en el menú lateral
    const link = document.getElementById(`nav-item-${vistaActivaActual}`);
    if (link) link.classList.add('active');
  }

  refrescarIconos();
}

function volverDesdeConfiguraciones() {
  const rol = currentUser ? String(currentUser.rol || '').toLowerCase().trim() : '';
  if (ultimaVistaAntesDeConfiguracion && ultimaVistaAntesDeConfiguracion !== 'configuraciones') {
    navegarVista(ultimaVistaAntesDeConfiguracion);
    return;
  }
  // Retorno por defecto según el rol del usuario (Evita enviar erróneamente a Creador de Entornos)
  if (rol.includes('super')) {
    navegarVista('directorio');
  } else if (rol.includes('mentor')) {
    navegarVista('mentor-clase');
  } else if (rol.includes('aprendiz') || rol.includes('estudiante')) {
    navegarVista('aprendiz');
  } else {
    navegarVista('admin-convenio');
  }
}

let ultimaVistaAntesDeConfiguracion = 'directorio';

function navegarVista(vistaId) {
  // Separación radical de roles: Administrador Institucional Legal es exclusivo de su titular
  if (vistaId === 'boveda-legal') {
    if (!esAdminInstitucionalLegal()) {
      mostrarToast('Acceso denegado: Esta sección es exclusiva del Administrador Institucional Legal.', 'error');
      volverDesdeConfiguraciones();
      return;
    }
  }

  // Restricciones estrictas para el rol Mentor (Solo ve su entorno asignado y herramientas pedagógicas)
  const rolRaw = currentUser ? String(currentUser.rol || '').trim().toLowerCase() : '';
  const esMentor = rolRaw.includes('mentor');
  const esAprendiz = rolRaw.includes('aprendiz') || rolRaw.includes('estudiante');
  const esAdminOAuditor = rolRaw.includes('admin') || rolRaw.includes('super');

  // Restricción definitiva: Registro de Actividad exclusivo para el Administrador
  if (vistaId === 'celador' && !esAdminOAuditor) {
    mostrarToast('Acceso restringido: El Registro de Actividad y Auditoría es exclusivo para el Administrador de la institución.', 'warning');
    if (esMentor) {
      navegarVista('mentor-clase');
    } else {
      navegarVista('aprendiz');
    }
    return;
  }

  if (esMentor && (vistaId === 'nodos' || vistaId === 'admin-convenio' || vistaId === 'metricas')) {
    mostrarToast('Esta sección es de gestión exclusiva para el Administrador.', 'warning');
    navegarVista('mentor-clase');
    return;
  }

  // Guardar vista previa antes de entrar a configuraciones para retorno inteligente
  if (vistaId === 'configuraciones') {
    const todas = ['nodos', 'admin-convenio', 'directorio', 'aprendiz', 'mentor-clase', 'metricas', 'catalogo', 'celador', 'boveda-legal'];
    const activa = todas.find(v => {
      const el = document.getElementById(`vista-${v}`);
      return el && !el.classList.contains('hidden');
    });
    if (activa) ultimaVistaAntesDeConfiguracion = activa;
  } else {
    ultimaVistaAntesDeConfiguracion = vistaId;
  }
  if (vistaId === 'nuevos-integrantes') {
    vistaId = 'celador';
    cambiarTabCelador('integrantes');
  }

  let subTabApertura = null;
  if (vistaId === 'temas') {
    vistaId = 'configuraciones';
    subTabApertura = 'personalizacion';
  } else if (vistaId === 'admin-aprendices' || vistaId === 'admin-desempeno') {
    vistaId = 'admin-convenio';
    subTabApertura = 'aprendices';
  } else if (vistaId === 'admin-mentores') {
    vistaId = 'admin-convenio';
    subTabApertura = 'mentores';
  }

  const todasVistas = ['nodos', 'admin-convenio', 'directorio', 'aprendiz', 'mentor-clase', 'metricas', 'catalogo', 'celador', 'boveda-legal', 'configuraciones'];
  const todosLinks = ['nodos', 'admin-convenio', 'admin-desempeno', 'admin-aprendices', 'admin-mentores', 'directorio', 'aprendiz', 'mentor-clase', 'metricas', 'catalogo', 'celador', 'boveda-legal', 'configuraciones'];

  // Marcar link activo en el menú lateral
  todosLinks.forEach(lId => {
    const link = document.getElementById(`nav-item-${lId}`);
    if (link) {
      const debeActivarse = (lId === vistaId && !subTabApertura) || 
                            (subTabApertura === 'aprendices' && (lId === 'admin-aprendices' || lId === 'admin-desempeno')) || 
                            (subTabApertura === 'mentores' && (lId === 'admin-mentores' || lId === 'admin-desempeno'));
      if (debeActivarse) {
        link.classList.add('active');
      } else {
        link.classList.remove('active');
      }
    }
  });

  // Mostrar únicamente la sección activa
  todasVistas.forEach(v => {
    const seccion = document.getElementById(`vista-${v}`);
    if (seccion) {
      if (v === vistaId) seccion.classList.remove('hidden');
      else seccion.classList.add('hidden');
    }
  });

  // Cargar datos correspondientes de la vista
  if (vistaId === 'nodos') {
    cargarNodosInstitucionales();
  } else if (vistaId === 'admin-convenio') {
    cargarVistaAdminConvenio();
    if (subTabApertura) {
      cambiarSubTabAdminConvenio(subTabApertura);
    }
  } else if (vistaId === 'directorio') {
    cargarJerarquia3Columnas();
  } else if (vistaId === 'aprendiz') {
    cargarCursosAprendiz();
  } else if (vistaId === 'mentor-clase') {
    cargarProgresoAlumnosMentor();
  } else if (vistaId === 'metricas') {
    const isAprendiz = currentUser && (currentUser.rol === 'Aprendiz' || currentUser.rol === 'Estudiante');
    if (isAprendiz) {
      cargarMetricasPrivadasAprendiz();
    } else {
      actualizarMetricas();
      cargarAnaliticaPorOrganizacion();
    }
  } else if (vistaId === 'catalogo') {
    cargarMateriales();
  } else if (vistaId === 'celador') {
    const isAprendiz = currentUser && (currentUser.rol === 'Aprendiz' || currentUser.rol === 'Estudiante');
    const isMentor = currentUser && currentUser.rol === 'Mentor';
    if (isAprendiz || isMentor) {
      cambiarTabCelador('eventos');
    } else {
      refrescarTodosSelectoresOrganizaciones();
      cambiarTabCelador('integrantes');
    }
  } else if (vistaId === 'boveda-legal') {
    const sesionDesbloqueada = estadoBodegaDesbloqueada ||
      sessionStorage.getItem('bodega_desbloqueada') === 'true' ||
      (currentUser && ['diegoalexander.nino.583@hotmail.com', 'diego.alexander.nino.583@hotmail.com'].includes(String(currentUser.correo || '').toLowerCase().trim()));

    if (sesionDesbloqueada) {
      estadoBodegaDesbloqueada = true;
      sessionStorage.setItem('bodega_desbloqueada', 'true');
      const blurGate = document.getElementById('bodega-legal-blur-gate');
      if (blurGate) {
        blurGate.classList.add('hidden');
        blurGate.style.display = 'none';
      }
      cargarVistaBovedaLegal();
    } else {
      bloquearBodegaLegal();
    }
  } else if (vistaId === 'configuraciones') {
    inicializarVistaConfiguraciones(subTabApertura);
  }

  // Si se eligió una subpestaña específica (Estudiantes o Mentores), scroll suave al área
  if (subTabApertura === 'aprendices') {
    setTimeout(() => {
      document.getElementById('sec-admin-tab-aprendices')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 250);
  } else if (subTabApertura === 'mentores') {
    setTimeout(() => {
      document.getElementById('sec-admin-tab-mentores')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 250);
  }

  if (window.innerWidth < 1024) {
    cerrarMenuDesplegable();
  }

  if (typeof traducirDOMCompleto === 'function' && idiomaAppActual && idiomaAppActual !== 'es') {
    setTimeout(() => traducirDOMCompleto(document.body), 120);
  }

  refrescarIconos();
}

function toggleMenuDesplegable() {
  const sidebar = document.getElementById('main-sidebar');
  const backdrop = document.getElementById('sidebar-backdrop');
  if (!sidebar) return;

  if (window.innerWidth < 1024) {
    sidebar.classList.toggle('sidebar-drawer-abierto');
    if (backdrop) {
      if (sidebar.classList.contains('sidebar-drawer-abierto')) {
        backdrop.classList.remove('hidden');
      } else {
        backdrop.classList.add('hidden');
      }
    }
  } else {
    sidebar.classList.toggle('sidebar-colapsado');
  }
  refrescarIconos();
}

function cerrarMenuDesplegable() {
  const sidebar = document.getElementById('main-sidebar');
  const backdrop = document.getElementById('sidebar-backdrop');
  if (sidebar) {
    sidebar.classList.remove('sidebar-drawer-abierto');
    sidebar.classList.add('sidebar-colapsado');
  }
  if (backdrop) backdrop.classList.add('hidden');
}

function toggleSidebar() {
  toggleMenuDesplegable();
}

function toggleSidebarMobile() {
  toggleMenuDesplegable();
}

// =====================================================================
// 3. AUTENTICACIÓN 2FA Y REGISTRO INSTITUCIONAL
// =====================================================================
function llenarCredencialesDemo(correo, password) {
  cambiarPestanaAuth('login');
  document.getElementById('login-email').value = correo;
  document.getElementById('login-password').value = password;
  const alertaNoReg = document.getElementById('alerta-no-registrado');
  if (alertaNoReg) alertaNoReg.classList.add('hidden');
  mostrarToast(`Credenciales cargadas para ${correo}.`, 'info');
}

function togglePasswordVisibility(inputId, btnEl) {
  const input = document.getElementById(inputId);
  if (!input) return;
  const isPassword = input.type === 'password';
  input.type = isPassword ? 'text' : 'password';
  if (btnEl) {
    btnEl.innerHTML = `<i data-lucide="${isPassword ? 'eye-off' : 'eye'}" class="w-4 h-4 text-cyan-600"></i>`;
    refrescarIconos();
  }
}

function cambiarPestanaAuth(tab) {
  const panelLogin = document.getElementById('panel-auth-login');
  const panelRecuperar = document.getElementById('panel-auth-recuperar');
  const alertaNoReg = document.getElementById('alerta-no-registrado');

  if (alertaNoReg) alertaNoReg.classList.add('hidden');

  if (tab === 'recuperar') {
    if (panelRecuperar) panelRecuperar.classList.remove('hidden');
    if (panelLogin) panelLogin.classList.add('hidden');
    volverARecuperarPaso1();
    const emailLogin = document.getElementById('login-email')?.value.trim();
    if (emailLogin) {
      const recInput = document.getElementById('recuperar-email');
      if (recInput) recInput.value = emailLogin;
    }
  } else {
    if (panelLogin) panelLogin.classList.remove('hidden');
    if (panelRecuperar) panelRecuperar.classList.add('hidden');
    cancelar2FA();
  }
  refrescarIconos();
}

function validarCoincidenciaPasswordRegistro() {
  const p1 = document.getElementById('reg-password')?.value || '';
  const p2 = document.getElementById('reg-password-confirm')?.value || '';
  const msg = document.getElementById('msg-password-match');
  if (!msg) return;

  if (!p2) {
    msg.classList.add('hidden');
    return;
  }

  msg.classList.remove('hidden');
  if (p1 === p2) {
    msg.innerText = '✓ Las contraseñas coinciden';
    msg.className = 'text-[11px] font-semibold mt-1 text-emerald-600';
  } else {
    msg.innerText = '✕ Las contraseñas no coinciden';
    msg.className = 'text-[11px] font-semibold mt-1 text-rose-600';
  }
}

function validarCoincidenciaPasswordRecuperar() {
  const p1 = document.getElementById('recuperar-nueva-pwd')?.value || '';
  const p2 = document.getElementById('recuperar-confirm-pwd')?.value || '';
  const msg = document.getElementById('msg-recuperar-pwd-match');
  if (!msg) return;

  if (!p2) {
    msg.classList.add('hidden');
    return;
  }

  msg.classList.remove('hidden');
  if (p1 === p2) {
    msg.innerText = '✓ Las contraseñas coinciden';
    msg.className = 'text-[11px] font-semibold mt-1 text-emerald-600';
  } else {
    msg.innerText = '✕ Las contraseñas no coinciden';
    msg.className = 'text-[11px] font-semibold mt-1 text-rose-600';
  }
}

let correoEnRecuperacion = '';
let pending2FAEmail = null;
let recoveryEmail = '';
let currentCodigoAuxiliarRecuperar = '';
let currentCodigoRapido2FA = '';
let current2FAChallengeToken = '';
let currentRecuperarChallengeToken = '';
const _timersCooldownReenvio = {};

function normalizarCodigoOTP(valor) {
  return String(valor || '').replace(/\s+/g, '').trim();
}

function mostrarCodigoRapidoEnUI(tipo, codigo) {
  const cod = normalizarCodigoOTP(codigo);
  if (tipo === '2fa') {
    currentCodigoRapido2FA = cod;
  } else {
    currentCodigoAuxiliarRecuperar = cod;
  }
  const caja = document.getElementById(tipo === '2fa' ? 'caja-codigo-rapido-2fa' : 'caja-codigo-rapido-recuperar');
  const lbl = document.getElementById(tipo === '2fa' ? 'lbl-codigo-rapido-2fa' : 'lbl-codigo-rapido-recuperar');
  if (caja && lbl) {
    if (cod) {
      lbl.textContent = cod;
      caja.classList.remove('hidden');
    } else {
      lbl.textContent = '------';
      caja.classList.add('hidden');
    }
  }
}

function copiarCodigoRapido(tipo) {
  const cod = tipo === '2fa' ? currentCodigoRapido2FA : currentCodigoAuxiliarRecuperar;
  if (!cod) return;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(cod).catch(() => {});
  }
  aplicarCodigoRapido(tipo);
  if (typeof mostrarToast === 'function') {
    mostrarToast(`Código ${cod} copiado y listo para verificar.`, 'exito');
  }
}

function aplicarCodigoRapido(tipo) {
  const cod = tipo === '2fa' ? currentCodigoRapido2FA : currentCodigoAuxiliarRecuperar;
  if (!cod) return;
  const input = document.getElementById(tipo === '2fa' ? 'login-codigo-otp' : 'recuperar-codigo-otp');
  if (input) {
    input.value = cod;
    if (typeof input.focus === 'function') input.focus();
  }
}
window.copiarCodigoRapido = copiarCodigoRapido;
window.aplicarCodigoRapido = aplicarCodigoRapido;

function detenerTimersAuth() {
  Object.keys(_timersCooldownReenvio).forEach((k) => {
    clearInterval(_timersCooldownReenvio[k]);
    delete _timersCooldownReenvio[k];
  });
  ['btn-reenviar-2fa', 'btn-reenviar-recuperacion'].forEach((id) => {
    const b = document.getElementById(id);
    if (b) {
      b.disabled = false;
      b.textContent = 'Reenviar código';
    }
  });
  ['lbl-2fa-countdown-texto', 'lbl-recuperar-countdown-texto'].forEach((id) => {
    const l = document.getElementById(id);
    if (l) l.textContent = 'Podrás solicitar otro código en 60s.';
  });
}

function iniciarCooldownReenvio(btnId, segundos = 60, lblCountdownId = null) {
  const btn = document.getElementById(btnId);
  const lbl = lblCountdownId ? document.getElementById(lblCountdownId) : null;
  if (!btn && !lbl) return;
  if (_timersCooldownReenvio[btnId]) {
    clearInterval(_timersCooldownReenvio[btnId]);
  }
  let restante = Math.max(1, parseInt(segundos, 10) || 60);
  if (btn) {
    btn.disabled = true;
    btn.textContent = `Reenviar código (${restante}s)`;
  }
  if (lbl) {
    lbl.textContent = `Podrás solicitar otro código en ${restante}s.`;
  }
  _timersCooldownReenvio[btnId] = setInterval(() => {
    restante -= 1;
    if (restante <= 0) {
      clearInterval(_timersCooldownReenvio[btnId]);
      delete _timersCooldownReenvio[btnId];
      if (btn) {
        btn.disabled = false;
        btn.textContent = 'Reenviar código';
      }
      if (lbl) {
        lbl.textContent = 'Ya puedes solicitar otro código.';
      }
    } else {
      if (btn) btn.textContent = `Reenviar código (${restante}s)`;
      if (lbl) lbl.textContent = `Podrás solicitar otro código en ${restante}s.`;
    }
  }, 1000);
}

async function solicitarCodigoRecuperacion(event) {
  event.preventDefault();
  const emailInput = document.getElementById('recuperar-email');
  const email = emailInput ? emailInput.value.trim().toLowerCase() : '';
  if (!email) return mostrarToast('Ingresa tu correo electrónico registrado.', 'advertencia');

  const btn = document.getElementById('btn-recuperar-solicitar');
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = `<i data-lucide="loader-2" class="w-4 h-4 animate-spin"></i><span>Enviando código de seguridad...</span>`;
    refrescarIconos();
  }

  try {
    const res = await fetch(`${API_BASE}/api/auth/solicitar-recuperacion`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ correo: email })
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.detail || 'Error al solicitar código');

    correoEnRecuperacion = json.correo || email;
    recoveryEmail = correoEnRecuperacion;
    currentRecuperarChallengeToken = json.challenge_token || '';
    const codRapidoRec = json.codigo_acceso_rapido || json.codigo_auxiliar || '';
    mostrarCodigoRapidoEnUI('recuperar', codRapidoRec);
    mostrarToast(`Código de recuperación listo para ${correoEnRecuperacion}. Válido por ${json.expira_minutos || 10} minutos.`, 'exito');

    document.getElementById('form-recuperar-paso1').classList.add('hidden');
    document.getElementById('form-recuperar-paso2').classList.remove('hidden');
    document.getElementById('lbl-recuperar-email-destino').innerText = correoEnRecuperacion;
    const otpInput = document.getElementById('recuperar-codigo-otp');
    if (otpInput) {
      otpInput.value = '';
      otpInput.focus();
    }
  } catch (err) {
    mostrarToast(err.message, 'error');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = `<i data-lucide="send" class="w-4 h-4"></i><span>Enviar Código de Recuperación</span>`;
      refrescarIconos();
    }
  }
}

function volverARecuperarPaso1(event) {
  if (event && typeof event.preventDefault === 'function') event.preventDefault();
  detenerTimersAuth();
  correoEnRecuperacion = '';
  recoveryEmail = '';
  currentCodigoAuxiliarRecuperar = '';
  currentRecuperarChallengeToken = '';
  const otpRec = document.getElementById('recuperar-codigo-otp');
  const pwd1 = document.getElementById('recuperar-nueva-pwd');
  const pwd2 = document.getElementById('recuperar-confirm-pwd');
  const alertaRec = document.getElementById('alerta-error-envio-recuperar');
  const fRec2 = document.getElementById('form-recuperar-paso2');
  const fRec1 = document.getElementById('form-recuperar-paso1');
  if (otpRec) otpRec.value = '';
  if (pwd1) pwd1.value = '';
  if (pwd2) pwd2.value = '';
  if (alertaRec) {
    alertaRec.textContent = '';
    alertaRec.classList.add('hidden');
  }
  if (fRec2) fRec2.classList.add('hidden');
  if (fRec1) fRec1.classList.remove('hidden');
}

function volverAlLoginLimpio(event) {
  if (event && typeof event.preventDefault === 'function') event.preventDefault();
  detenerTimersAuth();
  current2FAEmail = null;
  pending2FAEmail = null;
  correoEnRecuperacion = '';
  recoveryEmail = '';
  currentCodigoAuxiliarRecuperar = '';
  currentCodigoRapido2FA = '';
  current2FAChallengeToken = '';
  currentRecuperarChallengeToken = '';
  mostrarCodigoRapidoEnUI('2fa', '');
  mostrarCodigoRapidoEnUI('recuperar', '');

  const otp2fa = document.getElementById('login-codigo-otp');
  const otpRec = document.getElementById('recuperar-codigo-otp');
  const pwdRec1 = document.getElementById('recuperar-nueva-pwd');
  const pwdRec2 = document.getElementById('recuperar-confirm-pwd');
  const alerta2fa = document.getElementById('alerta-error-envio-2fa');
  const alertaRec = document.getElementById('alerta-error-envio-recuperar');
  const alertaNoReg = document.getElementById('alerta-no-registrado');
  const panelLogin = document.getElementById('panel-auth-login');
  const panelRec = document.getElementById('panel-auth-recuperar');
  const fLogin1 = document.getElementById('form-login-step1');
  const fLogin2 = document.getElementById('form-login-step2');
  const fRec1 = document.getElementById('form-recuperar-paso1');
  const fRec2 = document.getElementById('form-recuperar-paso2');
  const loginEmail = document.getElementById('login-email');
  const loginPwd = document.getElementById('login-password');

  if (otp2fa) otp2fa.value = '';
  if (otpRec) otpRec.value = '';
  if (pwdRec1) pwdRec1.value = '';
  if (pwdRec2) pwdRec2.value = '';
  if (loginPwd) loginPwd.value = '';
  if (alerta2fa) { alerta2fa.textContent = ''; alerta2fa.classList.add('hidden'); }
  if (alertaRec) { alertaRec.textContent = ''; alertaRec.classList.add('hidden'); }
  if (alertaNoReg) alertaNoReg.classList.add('hidden');

  if (fLogin2) fLogin2.classList.add('hidden');
  if (fRec2) fRec2.classList.add('hidden');
  if (fRec1) fRec1.classList.remove('hidden');
  if (panelRec) panelRec.classList.add('hidden');
  if (panelLogin) panelLogin.classList.remove('hidden');
  if (fLogin1) fLogin1.classList.remove('hidden');

  if (loginEmail && typeof loginEmail.focus === 'function') {
    loginEmail.focus();
  }
  if (typeof actualizarBrandingOrganizacionUI === 'function' && currentUser) {
    actualizarBrandingOrganizacionUI();
  }
  if (typeof actualizarLogoHeroAdminConvenio === 'function') {
    actualizarLogoHeroAdminConvenio();
  }
  if (typeof actualizarPreviewsDobleLogoConfig === 'function') {
    actualizarPreviewsDobleLogoConfig();
  }
  if (typeof actualizarPreviewLogoEstructura === 'function') {
    const selEst = document.getElementById('select-filtro-org-jerarquia');
    if (selEst) actualizarPreviewLogoEstructura(selEst.value || null);
  }
  if (typeof renderizarTablaComparativaInstituciones === 'function' && window.__ultimasInstitucionesComparativa) {
    renderizarTablaComparativaInstituciones({ instituciones_comparativa: window.__ultimasInstitucionesComparativa });
  }
  if (typeof renderizarGraficasOrganizacion === 'function' && typeof analiticaOrgActual !== 'undefined' && analiticaOrgActual && document.getElementById('vista-metricas') && !document.getElementById('vista-metricas').classList.contains('hidden')) {
    renderizarGraficasOrganizacion(analiticaOrgActual);
  }
  if (typeof cargarNodosInstitucionales === 'function' && document.getElementById('vista-nodos') && !document.getElementById('vista-nodos').classList.contains('hidden')) {
    cargarNodosInstitucionales();
  }

  if (typeof refrescarIconos === 'function') refrescarIconos();
}
window.volverARecuperarPaso1 = volverARecuperarPaso1;
window.volverAlLoginLimpio = volverAlLoginLimpio;

async function reenviarCodigoRecuperacion() {
  if (!correoEnRecuperacion) return mostrarToast('No hay correo en proceso de recuperación.', 'advertencia');
  try {
    mostrarToast('Reenviando nuevo código a tu correo...', 'info');
    const res = await fetch(`${API_BASE}/api/auth/solicitar-recuperacion`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ correo: correoEnRecuperacion })
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.detail || 'Error al reenviar código');
    if (json.challenge_token) currentRecuperarChallengeToken = json.challenge_token;
    const codRapidoRec = json.codigo_acceso_rapido || json.codigo_auxiliar || '';
    if (codRapidoRec) mostrarCodigoRapidoEnUI('recuperar', codRapidoRec);
    const alertaErrRec = document.getElementById('alerta-error-envio-recuperar');
    if (alertaErrRec) {
      alertaErrRec.textContent = '';
      alertaErrRec.classList.add('hidden');
    }
    mostrarToast(`Código de recuperación listo para ${correoEnRecuperacion}. Válido por ${json.expira_minutos || 10} minutos.`, 'exito');
    iniciarCooldownReenvio('btn-reenviar-recuperacion', json.cooldown_segundos || 60, 'lbl-recuperar-countdown-texto');
  } catch (err) {
    mostrarToast(err.message, 'error');
  }
}

async function ejecutarCambioPassword(event) {
  event.preventDefault();
  const codigo = normalizarCodigoOTP(document.getElementById('recuperar-codigo-otp').value);
  const pwd1 = document.getElementById('recuperar-nueva-pwd').value;
  const pwd2 = document.getElementById('recuperar-confirm-pwd').value;

  if (!codigo || (codigo.length !== 6 && codigo.length !== 4)) {
    return mostrarToast('Introduce el código de 6 dígitos que llegó a tu correo.', 'advertencia');
  }

  if (pwd1.length < 6) {
    return mostrarToast('La contraseña debe tener al menos 6 caracteres.', 'advertencia');
  }

  if (pwd1 !== pwd2) {
    return mostrarToast('Las contraseñas no coinciden. Por favor rectifícalas.', 'error');
  }

  const btn = document.getElementById('btn-recuperar-confirmar');
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = `<i data-lucide="loader-2" class="w-4 h-4 animate-spin"></i><span>Guardando contraseña...</span>`;
    refrescarIconos();
  }

  try {
    const res = await fetch(`${API_BASE}/api/auth/cambiar-contrasena`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        correo: correoEnRecuperacion,
        codigo: codigo,
        nueva_password: pwd1,
        challenge_token: currentRecuperarChallengeToken || ''
      })
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.detail || 'Error al cambiar contraseña');

    mostrarToast('🎉 ¡Contraseña restablecida con éxito! Ingresa ahora con tu nueva clave.', 'exito');

    document.getElementById('recuperar-codigo-otp').value = '';
    document.getElementById('recuperar-nueva-pwd').value = '';
    document.getElementById('recuperar-confirm-pwd').value = '';
    volverARecuperarPaso1();

    cambiarPestanaAuth('login');
    document.getElementById('login-email').value = correoEnRecuperacion;
    document.getElementById('login-password').value = '';
    document.getElementById('login-password').focus();
  } catch (err) {
    mostrarToast(err.message, 'error');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = `<i data-lucide="check-circle-2" class="w-4 h-4"></i><span>Actualizar Contraseña y Entrar</span>`;
      refrescarIconos();
    }
  }
}

function irARegistroConCorreo() {
  const email = document.getElementById('login-email').value.trim();
  cambiarPestanaAuth('registro');
  if (email) {
    document.getElementById('reg-email').value = email;
  }
  const inputNombre = document.getElementById('reg-nombre');
  if (inputNombre) inputNombre.focus();
}

let organizacionesCargadasParaRegistro = false;
async function cargarOrganizacionesRegistro() {
  const select = document.getElementById('reg-organizacion');
  if (!select) return;
  try {
    const res = await fetch(`${API_BASE}/api/organizaciones/listar`);
    const data = await res.json();
    if (data.status === 'success' && data.data && data.data.length > 0) {
      select.innerHTML = data.data.map(org => `
        <option value="${org.id}">${org.nombre} (${org.tipo_organizacion})</option>
      `).join('');
      organizacionesCargadasParaRegistro = true;
    } else {
      select.innerHTML = `<option value="">Selecciona una institución activa...</option>`;
    }
  } catch (err) {
    console.warn("No se pudieron cargar organizaciones para registro:", err);
    select.innerHTML = `<option value="">Selecciona una institución activa...</option>`;
  }
}

async function procesarLoginPaso1(event) {
  event.preventDefault();
  const correo = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value.trim();
  const alertaNoReg = document.getElementById('alerta-no-registrado');
  if (alertaNoReg) alertaNoReg.classList.add('hidden');

  await iniciarLoginConCredenciales(correo, password);
}

async function solicitarCodigo2FA(correo, password) {
  return await iniciarLoginConCredenciales(correo, password);
}
window.solicitarCodigo2FA = solicitarCodigo2FA;

function _finalizarSesionAutenticada(data) {
  if (!data || !data.usuario) return;
  currentUser = data.usuario;
  if (currentUser) {
    currentUser.rol_normalizado = String(currentUser.rol || 'aprendiz').toLowerCase().trim();
    currentUser.debe_cambiar_password = Number(
      currentUser.debe_cambiar_password !== undefined
        ? currentUser.debe_cambiar_password
        : (data.debe_cambiar_password || 0)
    );
    const tok = data.token || data.access_token || currentUser.token || currentUser.access_token || '';
    if (tok) {
      currentUser.token = tok;
      try { localStorage.setItem('auth_token', tok); } catch (_) {}
    }
    if (['diegoalexander.nino.583@hotmail.com', 'diego.alexander.nino.583@hotmail.com'].includes(String(currentUser.correo || '').toLowerCase().trim()) || String(currentUser.rol || '').toLowerCase().includes('bodega')) {
      estadoBodegaDesbloqueada = true;
      sessionStorage.setItem('bodega_desbloqueada', 'true');
    }
  }
  localStorage.setItem('edtech_usuario', JSON.stringify(currentUser));
  sessionStorage.setItem('edtech_usuario', JSON.stringify(currentUser));
  if (typeof aplicarEstilosTemaWeb === 'function') {
    aplicarEstilosTemaWeb(currentUser.tema_decorativo || 'estandar', currentUser.fondo_personalizado);
  }
  const esSuper = currentUser.rol === 'Super Administrador';
  const orgNombre = esSuper ? 'Gobernanza Global Multi-Tenant' : sanitizarNombreInstitucionUI(currentUser.organizacion?.nombre || currentUser.organizacion_nombre || currentUser.institucion, 'Plataforma EdTech');
  mostrarToast(`¡Bienvenido(a), ${currentUser.nombre}! (${currentUser.rol} · ${orgNombre})`, 'exito');
  cancelar2FA();
  mostrarDashboardPrincipal();
}

function cancelar2FA(event) {
  volverAlLoginLimpio(event);
}
window.cancelar2FA = cancelar2FA;

async function iniciarLoginConCredenciales(correo, password) {
  const btnSubmit = document.getElementById('btn-login-submit');
  if (btnSubmit) {
    btnSubmit.disabled = true;
    btnSubmit.innerHTML = `<i data-lucide="loader-2" class="w-4 h-4 animate-spin"></i><span>Verificando credenciales...</span>`;
    refrescarIconos();
  }

  const honeypotInput = document.getElementById('login-honeypot');
  const honeypotVal = honeypotInput ? honeypotInput.value : '';

  try {
    const res = await fetchConReintentoServidor(
      `${API_BASE}/api/auth/iniciar-sesion`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ correo, password, honeypot: honeypotVal })
      },
      {
        intentos: 3,
        backoffMs: [2000, 4000],
        timeoutMs: 30000,
        onRetry: (n, tot) => {
          if (btnSubmit) {
            btnSubmit.innerHTML = `<i data-lucide="loader-2" class="w-4 h-4 animate-spin"></i><span>Conectando con el servidor, reintentando (${n}/${tot - 1})...</span>`;
            refrescarIconos();
          }
          mostrarToast('Conectando con el servidor, reintentando...', 'info');
        }
      }
    );
    const data = await res.json();

    if (!res.ok) {
      if (res.status === 404) {
        const alertaNoReg = document.getElementById('alerta-no-registrado');
        if (alertaNoReg) alertaNoReg.classList.remove('hidden');
        mostrarToast(data.detail || 'El correo electrónico no se encuentra registrado ni provisionado en la plataforma.', 'advertencia');
        return;
      }
      throw new Error(data.detail || 'Credenciales incorrectas');
    }

    if (data.requiere_2fa) {
      current2FAEmail = data.correo || correo.toLowerCase();
      pending2FAEmail = current2FAEmail;
      current2FAChallengeToken = data.challenge_token || '';
      const f1 = document.getElementById('form-login-step1');
      const f2 = document.getElementById('form-login-step2');
      const lbl = document.getElementById('lbl-2fa-email-destino');
      const otp = document.getElementById('login-codigo-otp');
      if (f1) f1.classList.add('hidden');
      if (f2) f2.classList.remove('hidden');
      if (lbl) lbl.innerText = current2FAEmail;
      mostrarCodigoRapidoEnUI('2fa', data.codigo_acceso_rapido || '');
      if (otp) {
        otp.value = '';
        otp.focus();
      }
      mostrarToast(`Código de seguridad 2FA listo para ${current2FAEmail}. Válido por ${data.expira_minutos || 10} minutos.`, 'exito');
      refrescarIconos();
      return;
    }

    if (data.usuario) {
      _finalizarSesionAutenticada(data);
    }
  } catch (err) {
    mostrarToast(err.message, 'error');
  } finally {
    if (btnSubmit) {
      btnSubmit.disabled = false;
      btnSubmit.innerHTML = `<span>Iniciar Sesión</span><i data-lucide="arrow-right" class="w-4 h-4"></i>`;
      refrescarIconos();
    }
  }
}

async function procesarLoginPaso2(event) {
  event.preventDefault();
  const otpInput = document.getElementById('login-codigo-otp');
  const codigo = normalizarCodigoOTP(otpInput ? otpInput.value : '');
  if (otpInput) otpInput.value = codigo;
  if (!current2FAEmail) return cancelar2FA();
  if (codigo.length !== 6) {
    return mostrarToast('Ingresa el código numérico de 6 dígitos enviado a tu correo.', 'advertencia');
  }

  const btn = document.getElementById('btn-login-2fa-confirmar');
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = `<i data-lucide="loader-2" class="w-4 h-4 animate-spin"></i><span>Validando código 2FA...</span>`;
    refrescarIconos();
  }

  try {
    const res = await fetchConReintentoServidor(
      `${API_BASE}/api/auth/verificar-2fa`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          correo: current2FAEmail,
          codigo,
          challenge_token: current2FAChallengeToken || ''
        })
      },
      {
        intentos: 3,
        backoffMs: [2000, 4000],
        timeoutMs: 30000,
        onRetry: (n, tot) => {
          if (btn) {
            btn.innerHTML = `<i data-lucide="loader-2" class="w-4 h-4 animate-spin"></i><span>Conectando con el servidor, reintentando (${n}/${tot - 1})...</span>`;
            refrescarIconos();
          }
          mostrarToast('Conectando con el servidor, reintentando...', 'info');
        }
      }
    );
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || 'Código 2FA inválido o expirado.');
    _finalizarSesionAutenticada(data);
  } catch (err) {
    mostrarToast(err.message, 'error');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = `<i data-lucide="check-circle-2" class="w-4 h-4"></i><span>Verificar Código e Ingresar</span>`;
      refrescarIconos();
    }
  }
}

async function reenviarCodigo2FA() {
  if (!current2FAEmail) return mostrarToast('No hay una verificación 2FA activa.', 'advertencia');
  try {
    mostrarToast('Generando nuevo código 2FA...', 'info');
    const res = await fetchConReintentoServidor(
      `${API_BASE}/api/auth/reenviar-2fa`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ correo: current2FAEmail })
      },
      {
        intentos: 3,
        backoffMs: [2000, 4000],
        timeoutMs: 30000,
        onRetry: () => mostrarToast('Conectando con el servidor, reintentando...', 'info')
      }
    );
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || 'No se pudo reenviar el código.');
    if (data.challenge_token) {
      current2FAChallengeToken = data.challenge_token;
    }
    if (data.codigo_acceso_rapido) {
      mostrarCodigoRapidoEnUI('2fa', data.codigo_acceso_rapido);
    }
    const alertaErr2fa = document.getElementById('alerta-error-envio-2fa');
    if (alertaErr2fa) {
      alertaErr2fa.textContent = '';
      alertaErr2fa.classList.add('hidden');
    }
    mostrarToast(`Nuevo código de seguridad 2FA listo para ${current2FAEmail}. Válido por ${data.expira_minutos || 10} minutos.`, 'exito');
    iniciarCooldownReenvio('btn-reenviar-2fa', data.cooldown_segundos || 60, 'lbl-2fa-countdown-texto');
  } catch (err) {
    mostrarToast(err.message, 'error');
  }
}

async function procesarRegistroUsuario(event) {
  event.preventDefault();
  const nombre = document.getElementById('reg-nombre').value.trim();
  const correo = document.getElementById('reg-email').value.trim();
  const password = document.getElementById('reg-password').value;
  const passwordConfirm = document.getElementById('reg-password-confirm')?.value || '';
  const orgSelect = document.getElementById('reg-organizacion');
  const organizacion_id = parseInt(orgSelect.value) || 1;
  const rol = document.getElementById('reg-rol').value;
  const btnSubmit = document.getElementById('btn-registro-submit');

  if (!nombre || !correo || !password) {
    return mostrarToast('Por favor completa todos los campos requeridos.', 'advertencia');
  }

  if (password.length < 6) {
    return mostrarToast('La contraseña debe tener mínimo 6 caracteres.', 'advertencia');
  }

  if (password !== passwordConfirm) {
    mostrarToast('Las contraseñas no coinciden. Por favor rectifícalas.', 'error');
    const inputConfirm = document.getElementById('reg-password-confirm');
    if (inputConfirm) inputConfirm.focus();
    return;
  }

  btnSubmit.disabled = true;
  btnSubmit.innerHTML = `<i data-lucide="loader-2" class="w-4 h-4 animate-spin"></i><span>Creando cuenta e ingresando...</span>`;
  refrescarIconos();

  try {
    const res = await fetch(`${API_BASE}/api/usuarios/registrar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nombre,
        correo,
        password,
        rol,
        organizacion_id
      })
    });
    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.detail || 'Error al crear la cuenta');
    }

    mostrarToast(`✓ ¡Cuenta creada con éxito! Ingresando a la plataforma...`, 'exito');

    // Cambiar a la pestaña login e ingresar directamente
    cambiarPestanaAuth('login');
    document.getElementById('login-email').value = correo;
    document.getElementById('login-password').value = password;
    await iniciarLoginConCredenciales(correo, password);

  } catch (err) {
    mostrarToast(err.message, 'error');
  } finally {
    btnSubmit.disabled = false;
    btnSubmit.innerHTML = `<span>Crear Cuenta e Ingresar</span><i data-lucide="arrow-right" class="w-4 h-4"></i>`;
    refrescarIconos();
  }
}

window.procesarLoginPaso2 = procesarLoginPaso2;
window.reenviarCodigo2FA = reenviarCodigo2FA;

// =====================================================================
// 4. GOBERNANZA DE NODOS INSTITUCIONALES (APROVISIONAR, EDITAR, ELIMINAR)
// =====================================================================
const PALETA_AVATARES = ['#0c2340', '#1b4332', '#581c87', '#7f1d1d', '#0f766e', '#1e3a8a'];

async function cargarNodosInstitucionales() {
  try {
    const res = await fetch(`${API_BASE}/api/organizaciones/listar`);
    const json = await res.json();
    allOrganizations = json.data || [];

    const labelConteo = document.getElementById('label-nodos-conteo');
    if (labelConteo) {
      labelConteo.innerText = `${allOrganizations.length} institución(es) · haz clic para ver el detalle`;
    }

    const grid = document.getElementById('grid-nodos-institucionales');
    if (!grid) return;

    const esSuperAdmin = currentUser && currentUser.rol === 'Super Administrador';

    // Cuadrito de Nueva Institución (con un '+', exactamente del mismo tamaño y estilo de tarjeta que las instituciones)
    const cardNuevaOrg = esSuperAdmin ? `
      <div onclick="abrirModalCrearOrg()" class="nodo-card nodo-card-crear border-2 border-dashed cursor-pointer flex flex-col justify-between transition-all group min-h-[118px]">
        <div class="flex items-center justify-between">
          <div class="flex items-center space-x-3.5">
            <div class="nodo-avatar nodo-avatar-crear transition-all shadow-xs flex items-center justify-center font-bold">
              <i data-lucide="plus" class="w-5 h-5 stroke-[2.5]"></i>
            </div>
            <div>
              <div class="flex items-center space-x-2">
                <h4 class="text-sm font-bold nodo-title-crear transition-colors leading-snug">Nueva Institución</h4>
                <span class="nodo-badge-crear text-[10px] font-bold px-1.5 py-0.5 rounded">
                  + Crear
                </span>
              </div>
              <p class="text-xs nodo-desc-crear font-medium mt-0.5">
                Aprovisionar colegio, empresa o comunidad
              </p>
            </div>
          </div>
          <div class="flex items-center space-x-2">
            <span class="w-8 h-8 rounded-full nodo-circle-plus flex items-center justify-center shadow-xs transition-all">
              <i data-lucide="arrow-up-right" class="w-4 h-4 text-cyan-600 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform"></i>
            </span>
          </div>
        </div>

        <div class="mt-4 pt-2.5 border-t nodo-footer-crear flex items-center justify-between text-[11px] font-semibold">
          <span class="flex items-center gap-1.5 nodo-footer-text">
            <i data-lucide="sparkles" class="w-3.5 h-3.5 text-cyan-500"></i>
            Configura identidad, dominios y licencias
          </span>
          <span class="nodo-footer-cta group-hover:translate-x-0.5 transition-transform">Crear entorno →</span>
        </div>
      </div>
    ` : '';

    const cardsOrgs = allOrganizations.map((org, index) => {
      const colorAvatar = PALETA_AVATARES[index % PALETA_AVATARES.length];
      const inicial = org.nombre ? org.nombre.trim().charAt(0).toUpperCase() : 'I';
      const cupos = org.licencias_asignadas || 500;
      const estudiantesReales = org.total_estudiantes_reales || 0;
      const totalMentores = org.total_mentores || 0;
      const totalAdmins = org.total_admins || 0;
      const avancePct = Math.min(100, Math.max(0, Math.round((org.porcentaje_avance !== undefined ? org.porcentaje_avance : 0) * 10) / 10));
      const esManual = Boolean(org.es_avance_manual);
      const nombreEscapado = (org.nombre || '').replace(/'/g, "\\'");
      const tipoEscapado = (org.tipo_organizacion || 'Institución').replace(/'/g, "\\'");
      const dominioEscapado = (org.dominio_permitido || '').replace(/'/g, "\\'");

      // Botones limpios de acción para Super Administrador (sin icono de imagen suelto)
      const botonesAccion = esSuperAdmin ? `
        <div class="flex items-center space-x-1" onclick="event.stopPropagation();">
          ${HABILITAR_MODO_PRUEBAS_SUPERADMIN ? `
          <button onclick="abrirModalControlAvancePruebas(${org.id})" class="btn-icon-edit text-amber-600 hover:text-amber-700" title="Controlar % de Avance en Azure SQL">
            <i data-lucide="sliders" class="w-3.5 h-3.5"></i>
          </button>` : ''}
          <button onclick="abrirModalEditarOrg(${org.id}, '${nombreEscapado}', '${tipoEscapado}', '${dominioEscapado}', ${cupos})" class="btn-icon-edit" title="Editar Institución, Logo y Cupos">
            <i data-lucide="edit-3" class="w-3.5 h-3.5"></i>
          </button>
          <button onclick="abrirModalConfirmarEliminar(${org.id}, '${nombreEscapado}')" class="btn-icon-delete" title="Eliminar Institución de Azure SQL">
            <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
          </button>
        </div>
      ` : '';

      const esLibre = !org.dominio_permitido || org.dominio_permitido === 'LIBRE';
      const claseChip = esLibre ? 'chip-dominio-libre' : 'chip-dominio-especifico';
      const textoChip = esLibre ? '🌐 Libre' : `@${org.dominio_permitido}`;

      return `
        <div onclick="verDetalleNodo(${org.id}, '${nombreEscapado}')" class="nodo-card cursor-pointer flex flex-col justify-between">
          <div>
            <div class="flex items-start justify-between gap-2">
              <div class="flex items-center space-x-3.5">
                <div class="nodo-avatar overflow-hidden shrink-0" style="background-color: ${colorAvatar};">
                  ${obtenerLogoInstitucionPorTema(org) ? `<img src="${escapeHtml(obtenerLogoInstitucionPorTema(org))}" class="w-full h-full object-cover">` : inicial}
                </div>
                <div>
                  <div class="flex items-center flex-wrap gap-1.5">
                    <h4 class="text-sm font-bold nodo-org-title leading-snug">${escapeHtml(org.nombre)}</h4>
                    <span class="text-[10px] font-mono px-1.5 py-0.5 rounded ${claseChip}">
                      ${textoChip}
                    </span>
                  </div>
                  <p class="text-[11px] text-slate-500 font-medium mt-0.5">
                    <span class="font-bold text-sky-800">${totalAdmins} Admin(s)</span> ·
                    <span class="font-bold text-purple-700">${totalMentores} Mentor(es)</span> ·
                    <span class="txt-estudiantes-reales font-bold">${estudiantesReales} Aprendiz(ces)</span>
                    <span class="text-slate-400">(${cupos} cupos)</span>
                  </p>
                </div>
              </div>
              <div class="flex items-center space-x-1.5 shrink-0">
                ${botonesAccion}
              </div>
            </div>

            <!-- Barra de Progreso Real / Controlada por SuperAdmin -->
            <div class="mt-3.5 space-y-1">
              <div class="flex items-center justify-between text-[11px] font-bold">
                <span class="text-slate-500 flex items-center gap-1">
                  <span>Avance Institucional:</span>
                  ${esManual ? '<span class="px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 text-[9px] font-extrabold">🎛️ Manual</span>' : '<span class="px-1.5 py-0.2 rounded bg-cyan-50 text-cyan-700 text-[9px] font-bold">📊 Azure SQL</span>'}
                </span>
                <span class="text-cyan-700 font-extrabold">${avancePct}%</span>
              </div>
              <div class="progress-track-cyan">
                <div class="progress-bar-cyan" style="width: ${avancePct}%;"></div>
              </div>
            </div>
          </div>

          <!-- Acciones Directas: Reporte de Estado y Métricas + Gestión de Integrantes -->
          <div class="mt-3.5 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2" onclick="event.stopPropagation();">
            <button type="button" onclick="abrirReporteEstadoInstitucion(${org.id}, '${nombreEscapado}')" class="px-2.5 py-1.5 rounded-lg bg-cyan-50 hover:bg-cyan-100 text-cyan-900 border border-cyan-200 text-[11px] font-bold flex items-center gap-1.5 transition-all cursor-pointer">
              <i data-lucide="bar-chart-2" class="w-3.5 h-3.5 text-cyan-700"></i>
              <span>📊 Reporte de Estado y Métricas</span>
            </button>
            <button type="button" onclick="verDetalleNodo(${org.id}, '${nombreEscapado}')" class="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold flex items-center gap-1 transition-all cursor-pointer">
              <i data-lucide="users" class="w-3.5 h-3.5"></i>
              <span>Integrantes →</span>
            </button>
          </div>
        </div>
      `;
    }).join('');

    grid.innerHTML = cardNuevaOrg + cardsOrgs;

    refrescarIconos();
    cargarOrganizacionesEnSelects();
  } catch (e) {
    console.error('Error cargando nodos:', e);
  }
}

function verDetalleNodo(id, nombre) {
  mostrarToast(`Gestionando estructura e integrantes de: ${nombre}`, 'info');
  const sel = document.getElementById('select-filtro-org-jerarquia');
  if (sel) sel.value = id;
  const selExcel = document.getElementById('excel-org-select');
  if (selExcel) selExcel.value = id;
  navegarVista('directorio');
  cargarJerarquia3Columnas(id);
}

async function abrirReporteEstadoInstitucion(orgId, nombre) {
  mostrarToast(`📊 Abriendo Reporte de Estado y Métricas de: ${nombre}`, 'info');
  navegarVista('metricas');
  const sel = document.getElementById('select-analitica-org');
  if (sel) sel.value = String(orgId);
  await cargarAnaliticaPorOrganizacion(orgId);
}

function toggleDominioOrg(tipo) {
  if (tipo === 'crear') {
    const radioConDominio = document.querySelector('input[name="org-tipo-dominio"][value="especifico"]')?.checked;
    const contInput = document.getElementById('container-org-dominio-input');
    const contAyuda = document.getElementById('container-org-dominio-ayuda');
    const inputDom = document.getElementById('org-dominio');

    if (radioConDominio) {
      if (contInput) contInput.classList.remove('hidden');
      if (contAyuda) contAyuda.classList.add('hidden');
      if (inputDom) inputDom.focus();
    } else {
      if (contInput) contInput.classList.add('hidden');
      if (contAyuda) contAyuda.classList.remove('hidden');
      if (inputDom) inputDom.value = '';
    }
  } else if (tipo === 'editar') {
    const radioConDominio = document.querySelector('input[name="edit-org-tipo-dominio"][value="especifico"]')?.checked;
    const contInput = document.getElementById('container-edit-org-dominio-input');
    const contAyuda = document.getElementById('container-edit-org-dominio-ayuda');
    const inputDom = document.getElementById('edit-org-dominio');

    if (radioConDominio) {
      if (contInput) contInput.classList.remove('hidden');
      if (contAyuda) contAyuda.classList.add('hidden');
      if (inputDom) inputDom.focus();
    } else {
      if (contInput) contInput.classList.add('hidden');
      if (contAyuda) contAyuda.classList.remove('hidden');
      if (inputDom) inputDom.value = '';
    }
  }
}

// Modal Crear Org
function abrirModalCrearOrg() {
  document.getElementById('org-nombre').value = '';
  document.getElementById('org-tipo').value = 'Educativa';
  document.getElementById('org-licencias').value = '500';
  const radioLibre = document.querySelector('input[name="org-tipo-dominio"][value="libre"]');
  if (radioLibre) radioLibre.checked = true;
  toggleDominioOrg('crear');
  removerLogoCrearOrg();
  const checkLegal = document.getElementById('check-legal-convenio-org');
  if (checkLegal) checkLegal.checked = false;
  if (typeof actualizarEstadoBotonCrearOrgLegal === 'function') actualizarEstadoBotonCrearOrgLegal();
  document.getElementById('modal-crear-org').classList.remove('hidden');
  refrescarIconos();
}

async function guardarNuevaOrg(event) {
  event.preventDefault();
  const checkLegal = document.getElementById('check-legal-convenio-org');
  if (checkLegal && !checkLegal.checked) {
    return mostrarToast('⚖️ Debes confirmar la existencia de Convenio / Alianza de Cooperación y autorización de uso de logos (Ley 1581 de 2012).', 'advertencia');
  }
  const nombre = document.getElementById('org-nombre').value.trim();
  const tipo_organizacion = document.getElementById('org-tipo').value;
  const licencias_asignadas = parseInt(document.getElementById('org-licencias').value) || 500;

  const radioConDominio = document.querySelector('input[name="org-tipo-dominio"][value="especifico"]')?.checked;
  let dominio_permitido = "LIBRE";
  if (radioConDominio) {
    const domRaw = document.getElementById('org-dominio').value.trim().replace('@', '');
    if (!domRaw) {
      return mostrarToast('Ingresa el dominio autorizado (ej: colegio.edu.co) o selecciona "Sin Dominio".', 'advertencia');
    }
    dominio_permitido = domRaw;
  }

  const payload = {
    nombre,
    tipo_organizacion,
    dominio_permitido,
    licencias_asignadas,
    max_administradores: 2,
    max_mentores: 15,
    confirmacion_convenio_logos: true,
    correo_responsable: currentUser?.correo || 'alexander.nino.583@gmail.com'
  };
  if (crearOrgLogoBase64) {
    payload.logo_url = crearOrgLogoBase64;
    payload.logo_light_url = crearOrgLogoBase64;
  }
  if (crearOrgLogoDarkBase64) {
    payload.logo_dark_url = crearOrgLogoDarkBase64;
    if (!payload.logo_url) payload.logo_url = crearOrgLogoDarkBase64;
  }

  try {
    const res = await fetch(`${API_BASE}/api/superadmin/organizaciones/crear`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || 'Error al crear institución');

    const descDom = dominio_permitido !== 'LIBRE' ? `@${dominio_permitido}` : 'Sin restricción de dominio';
    mostrarToast(`✓ Institución '${nombre}' aprovisionada en Azure SQL y registrada en la ⚖️ Bóveda Legal (${descDom}).`, 'exito');
    cerrarModal('modal-crear-org');
    removerLogoCrearOrg();
    await cargarNodosInstitucionales();
    await refrescarTodosSelectoresOrganizaciones(data.id);
    if (typeof cargarAnaliticaPorOrganizacion === 'function') cargarAnaliticaPorOrganizacion(0);
  } catch (err) {
    mostrarToast(err.message, 'error');
  }
}

// Modal Editar Org (Permite modificar cupos ej. 500 a 1000/2000, dominio y logo)
function abrirModalEditarOrg(id, nombre, tipo, dominio, licencias) {
  document.getElementById('edit-org-id').value = id;
  document.getElementById('edit-org-nombre').value = nombre;
  document.getElementById('edit-org-tipo').value = tipo;
  document.getElementById('edit-org-licencias').value = licencias;

  const tieneDominio = dominio && dominio !== 'LIBRE' && dominio !== 'null';
  const radioLibre = document.querySelector('input[name="edit-org-tipo-dominio"][value="libre"]');
  const radioEsp = document.querySelector('input[name="edit-org-tipo-dominio"][value="especifico"]');

  if (tieneDominio) {
    if (radioEsp) radioEsp.checked = true;
    document.getElementById('edit-org-dominio').value = dominio;
  } else {
    if (radioLibre) radioLibre.checked = true;
    document.getElementById('edit-org-dominio').value = '';
  }
  toggleDominioOrg('editar');

  // Inicializar estado de ambos logos (Modo Claro y Modo Oscuro) en edición
  editOrgLogoBase64 = null;
  editOrgLogoDarkBase64 = null;
  editOrgLogoEliminado = false;
  editOrgLogoDarkEliminado = false;
  const inputLogo = document.getElementById('edit-org-logo-file');
  if (inputLogo) inputLogo.value = '';
  const inputLogoDark = document.getElementById('edit-org-logo-dark-file');
  if (inputLogoDark) inputLogoDark.value = '';

  const org = (allOrganizations || []).find(o => parseInt(o.id) === parseInt(id));
  const logoClaro = org ? (org.logo_light_url || org.logo_url || null) : null;
  const logoOscuro = org ? (org.logo_dark_url || null) : null;

  const img = document.getElementById('img-preview-edit-org-logo');
  const txtSin = document.getElementById('txt-sin-logo-edit-org');
  const lbl = document.getElementById('label-edit-org-logo-status');
  const btnRemover = document.getElementById('btn-remover-edit-org-logo');

  if (logoClaro) {
    if (img) { img.src = logoClaro; img.classList.remove('hidden'); }
    if (txtSin) txtSin.classList.add('hidden');
    if (lbl) lbl.innerText = 'Logo Modo Claro activo';
    if (btnRemover) btnRemover.classList.remove('hidden');
  } else {
    if (img) { img.src = ''; img.classList.add('hidden'); }
    if (txtSin) txtSin.classList.remove('hidden');
    if (lbl) lbl.innerText = 'Sin logo claro';
    if (btnRemover) btnRemover.classList.add('hidden');
  }

  const imgD = document.getElementById('img-preview-edit-org-logo-dark');
  const txtSinD = document.getElementById('txt-sin-logo-edit-org-dark');
  const lblD = document.getElementById('label-edit-org-logo-dark-status');
  const btnRemoverD = document.getElementById('btn-remover-edit-org-logo-dark');

  if (logoOscuro) {
    if (imgD) { imgD.src = logoOscuro; imgD.classList.remove('hidden'); }
    if (txtSinD) txtSinD.classList.add('hidden');
    if (lblD) lblD.innerText = 'Logo Modo Oscuro activo';
    if (btnRemoverD) btnRemoverD.classList.remove('hidden');
  } else {
    if (imgD) { imgD.src = ''; imgD.classList.add('hidden'); }
    if (txtSinD) txtSinD.classList.remove('hidden');
    if (lblD) lblD.innerText = 'Sin logo oscuro';
    if (btnRemoverD) btnRemoverD.classList.add('hidden');
  }

  document.getElementById('modal-editar-org').classList.remove('hidden');
  refrescarIconos();
}

async function guardarEdicionOrg(event) {
  event.preventDefault();
  const id = document.getElementById('edit-org-id').value;
  const nombre = document.getElementById('edit-org-nombre').value.trim();
  const tipo_organizacion = document.getElementById('edit-org-tipo').value;
  const licencias_asignadas = parseInt(document.getElementById('edit-org-licencias').value);

  const radioConDominio = document.querySelector('input[name="edit-org-tipo-dominio"][value="especifico"]')?.checked;
  let dominio_permitido = "LIBRE";
  if (radioConDominio) {
    const domRaw = document.getElementById('edit-org-dominio').value.trim().replace('@', '');
    if (!domRaw) {
      return mostrarToast('Ingresa el dominio autorizado o selecciona "Sin Dominio".', 'advertencia');
    }
    dominio_permitido = domRaw;
  }

  const payload = {
    nombre,
    tipo_organizacion,
    dominio_permitido,
    licencias_asignadas,
    max_administradores: 2,
    max_mentores: 20
  };

  if (editOrgLogoBase64) {
    payload.logo_url = editOrgLogoBase64;
    payload.logo_light_url = editOrgLogoBase64;
  } else if (editOrgLogoEliminado) {
    payload.logo_url = "__REMOVE__";
    payload.logo_light_url = "__REMOVE__";
  }

  if (editOrgLogoDarkBase64) {
    payload.logo_dark_url = editOrgLogoDarkBase64;
  } else if (editOrgLogoDarkEliminado) {
    payload.logo_dark_url = "__REMOVE__";
  }

  try {
    const res = await fetch(`${API_BASE}/api/superadmin/organizaciones/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || 'Error al actualizar institución');

    // Actualizar datos en memoria local
    const orgIndex = allOrganizations.findIndex(o => parseInt(o.id) === parseInt(id));
    if (orgIndex !== -1) {
      if (editOrgLogoBase64) allOrganizations[orgIndex].logo_url = editOrgLogoBase64;
      else if (editOrgLogoEliminado) allOrganizations[orgIndex].logo_url = null;
    }

    if (currentUser && currentUser.organizacion_id && parseInt(currentUser.organizacion_id) === parseInt(id)) {
      if (editOrgLogoBase64) {
        currentUser.org_logo_url = editOrgLogoBase64;
        if (currentUser.organizacion) currentUser.organizacion.logo_url = editOrgLogoBase64;
      } else if (editOrgLogoEliminado) {
        currentUser.org_logo_url = null;
        if (currentUser.organizacion) currentUser.organizacion.logo_url = null;
      }
      localStorage.setItem('edtech_usuario', JSON.stringify(currentUser));
      actualizarBrandingOrganizacionUI();
    }

    mostrarToast(`✓ Institución '${nombre}' actualizada en Azure SQL. Cupos: ${licencias_asignadas}.`, 'exito');
    cerrarModal('modal-editar-org');
    await cargarNodosInstitucionales();
    await refrescarTodosSelectoresOrganizaciones(id);
    cargarJerarquia3Columnas();
    if (typeof cargarAnaliticaPorOrganizacion === 'function') cargarAnaliticaPorOrganizacion();
  } catch (err) {
    mostrarToast(err.message, 'error');
  }
}

// Modal Confirmar Eliminar Org
function abrirModalConfirmarEliminar(id, nombre) {
  nodoAEliminar = { id, nombre };
  const label = document.getElementById('label-eliminar-mensaje');
  if (label) {
    label.innerHTML = `⚠️ Estás a punto de eliminar la institución <strong>${nombre}</strong> en Azure SQL.<br><br>Esta acción eliminará la institución y sus usuarios asociados permanentemente.`;
  }
  document.getElementById('modal-confirmar-eliminar').classList.remove('hidden');
  refrescarIconos();
}

async function ejecutarEliminarNodo() {
  if (!nodoAEliminar.id) return;

  const btnEliminar = document.getElementById('btn-ejecutar-eliminar');
  btnEliminar.disabled = true;
  btnEliminar.innerText = 'Eliminando en Azure SQL...';

  try {
    const res = await fetch(`${API_BASE}/api/superadmin/organizaciones/${nodoAEliminar.id}`, {
      method: 'DELETE'
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || 'Error al eliminar');

    mostrarToast(data.mensaje || '✓ Institución eliminada permanentemente de Azure SQL.', 'exito');
    cerrarModal('modal-confirmar-eliminar');
    await cargarNodosInstitucionales();
    await refrescarTodosSelectoresOrganizaciones();
    cargarJerarquia3Columnas();
    if (typeof cargarAnaliticaPorOrganizacion === 'function') cargarAnaliticaPorOrganizacion(0);
  } catch (err) {
    mostrarToast(err.message, 'error');
  } finally {
    btnEliminar.disabled = false;
    btnEliminar.innerText = 'Sí, Eliminar';
  }
}

function togglePanelCargaExcel() {
  const card = document.getElementById('card-carga-masiva-excel');
  const lbl = document.getElementById('lbl-toggle-carga-excel');
  if (!card) return;
  const estabaOculto = card.classList.contains('hidden');
  if (estabaOculto) {
    card.classList.remove('hidden');
    if (lbl) lbl.innerText = '✕ Ocultar Cargador de Base de Datos';
    refrescarTodosSelectoresOrganizaciones(document.getElementById('select-filtro-org-jerarquia')?.value || null);
  } else {
    card.classList.add('hidden');
    if (lbl) lbl.innerText = '📥 Cargar Base de Datos';
  }
  refrescarIconos();
}

function cargarOrganizacionesEnSelects() {
  const selects = ['excel-org-select', 'mat-asignar-org', 'select-filtro-org-jerarquia', 'edit-user-org', 'ctrl-avance-inst-org', 'ctrl-avance-grupo-org', 'ctrl-avance-usr-org'];
  selects.forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    const prevVal = el.value;

    let html = '';
    if (id === 'mat-asignar-org') html = '<option value="" selected>Ninguna (Solo guardar en catálogo)</option>';
    else if (id === 'select-filtro-org-jerarquia') html = '<option value="">Todas las instituciones</option>';
    else if (allOrganizations.length === 0) html = '<option value="">Crea primero una institución en Creador de Entornos</option>';
    
    allOrganizations.forEach(org => {
      const domTxt = (!org.dominio_permitido || org.dominio_permitido === 'LIBRE') ? 'Libre' : `@${org.dominio_permitido}`;
      html += `<option value="${org.id}">🏛️ ${org.nombre} (${domTxt})</option>`;
    });
    el.innerHTML = html;
    if (prevVal && Array.from(el.options).some(o => o.value === String(prevVal))) {
      el.value = prevVal;
    }
  });
}

// =====================================================================
// 5. EXCEL: DESCARGAR PLANTILLA Y CARGA MASIVA MULTI-ROL
// =====================================================================
function descargarPlantillaExcel() {
  window.location.href = `${API_BASE}/api/superadmin/usuarios/descargar-plantilla-excel`;
  mostrarToast('Descargando plantilla oficial en formato Excel (.xlsx)...', 'info');
}

async function procesarCargaExcel(event) {
  event.preventDefault();
  const checkLegal = document.getElementById('check-legal-habeas-excel');
  if (checkLegal && !checkLegal.checked) {
    return mostrarToast('⚖️ Debes marcar la casilla obligatoria de Habeas Data (Ley 1581 de 2012 y Art. 7 Menores de Edad) para procesar la base de datos.', 'advertencia');
  }
  const orgId = document.getElementById('excel-org-select').value;
  const fileInput = document.getElementById('excel-file-input');
  const btnSubmit = document.getElementById('btn-submit-excel');

  if (!orgId) return mostrarToast('Selecciona una institución destino.', 'advertencia');
  if (!fileInput.files || fileInput.files.length === 0) {
    return mostrarToast('Selecciona un archivo Excel (.xlsx) o CSV.', 'advertencia');
  }

  const modoRadio = document.querySelector('input[name="modo-dominio-excel"]:checked');
  const modo_dominio = modoRadio ? modoRadio.value : 'flexible';
  const actualizarExistentes = document.getElementById('check-actualizar-existentes-excel')?.checked ? 'true' : 'false';
  const modoSinMentor = document.getElementById('select-modo-sin-mentor-excel')?.value || 'equitativo';

  const formData = new FormData();
  formData.append('organizacion_id', orgId);
  formData.append('modo_dominio', modo_dominio);
  formData.append('actualizar_existentes', actualizarExistentes);
  formData.append('modo_asignacion_sin_mentor', modoSinMentor);
  formData.append('confirmacion_habeas_data', 'true');
  formData.append('correo_responsable', currentUser?.correo || 'alexander.nino.583@gmail.com');
  formData.append('archivo', fileInput.files[0]);

  btnSubmit.disabled = true;
  btnSubmit.innerHTML = `<i data-lucide="loader-2" class="w-4 h-4 animate-spin"></i><span>Importando (${modo_dominio})...</span>`;
  refrescarIconos();

  try {
    const res = await fetch(`${API_BASE}/api/superadmin/usuarios/cargar-excel`, {
      method: 'POST',
      body: formData
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || 'Error procesando el archivo Excel');

    const des = data.desglose || {};
    const creados = data.creados ?? data.registrados ?? 0;
    const dupOmit = data.duplicados_omitidos ?? 0;
    const errFilas = data.total_errores_fila ?? (Array.isArray(data.errores_fila) ? data.errores_fila.length : 0);
    mostrarToast(
      `✓ Carga completada: ${creados} creados, ${data.actualizados || 0} actualizados, ${dupOmit} duplicados omitidos, ${errFilas} error(es) de fila (${des.administradores || 0} Admins, ${des.mentores || 0} Mentores, ${des.aprendices || 0} Aprendices).`,
      'exito'
    );
    if (data.duplicados_institucion && data.duplicados_institucion.length > 0 && actualizarExistentes === 'false') {
      mostrarToast(`Aviso: ${data.duplicados_institucion.length} correo(s) ya existen en esta institución (omitidos). Marca "Actualizar existentes" para reasignarlos.`, 'advertencia');
    }
    
    if (data.alertas && data.alertas.length > 0) {
      data.alertas.slice(0, 3).forEach(a => mostrarToast(a, 'advertencia'));
    }

    fileInput.value = '';
    if (checkLegal) checkLegal.checked = false;
    const selFiltro = document.getElementById('select-filtro-org-jerarquia');
    if (selFiltro) selFiltro.value = String(orgId);
    await cargarJerarquia3Columnas(orgId);
    await cargarNodosInstitucionales();
    await refrescarTodosSelectoresOrganizaciones(orgId);
    if (typeof cargarAnaliticaPorOrganizacion === 'function') cargarAnaliticaPorOrganizacion(orgId);
  } catch (err) {
    mostrarToast(err.message, 'error');
  } finally {
    btnSubmit.innerHTML = `<i data-lucide="upload" class="w-4 h-4"></i><span>Procesar y Cargar Base de Datos</span>`;
    if (typeof actualizarEstadoBotonExcelLegal === 'function') actualizarEstadoBotonExcelLegal();
    refrescarIconos();
  }
}

// =====================================================================
// 6. TABLERO DE JERARQUÍA EN 3 COLUMNAS & DIRECTORIO
// =====================================================================
let _abortControllerJerarquia = null;

async function cargarJerarquia3Columnas(orgId = null) {
  if (_abortControllerJerarquia) {
    try { _abortControllerJerarquia.abort(); } catch (e) {}
  }
  _abortControllerJerarquia = new AbortController();
  const signal = _abortControllerJerarquia.signal;

  // Para Administrador Institucional: fijar su institución real y ocultar el desplegable "Todas las instituciones"
  const esAdminInst = currentUser && currentUser.rol === 'Administrador';
  const selOrgJer = document.getElementById('select-filtro-org-jerarquia');
  const badgeOrgFijo = document.getElementById('badge-nombre-org-fijo-estructura');
  const lblPaso1 = document.getElementById('lbl-paso1-estructura');

  if (esAdminInst) {
    orgId = orgId || currentUser.organizacion_id || adminConvenioData?.organizacion?.id || null;
    if (selOrgJer) {
      selOrgJer.classList.add('hidden');
      if (orgId) selOrgJer.value = String(orgId);
    }
    const orgEncontrada = (allOrganizations || []).find(o => Number(o.id) === Number(orgId)) || adminConvenioData?.organizacion || null;
    const nombreOrgReal = orgEncontrada?.nombre || currentUser.organizacion_nombre || 'Mi Institución';
    if (lblPaso1) lblPaso1.innerText = 'Institución Activa';
    if (badgeOrgFijo) {
      badgeOrgFijo.innerHTML = `<i data-lucide="building-2" class="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0"></i><span>${escapeHtml(nombreOrgReal)}</span>`;
      badgeOrgFijo.classList.remove('hidden');
    }
    actualizarPreviewLogoEstructura(orgId);
  } else {
    if (selOrgJer) selOrgJer.classList.remove('hidden');
    if (badgeOrgFijo) badgeOrgFijo.classList.add('hidden');
    if (lblPaso1) lblPaso1.innerText = 'Paso 1 · Seleccionar Institución';
  }

  // Limpiar estado previo en memoria inmediatamente para evitar contaminación cruzada entre instituciones
  allHierarchyData = { administradores: [], mentores: [], aprendices: [], totales: { administradores: 0, mentores: 0, aprendices: 0, total_general: 0 } };
  renderizarTableroJerarquico(allHierarchyData);
  renderizarDirectorioTabular(allHierarchyData);

  try {
    const btnToggleExcel = document.getElementById('btn-toggle-carga-excel');
    const cardExcel = document.getElementById('card-carga-masiva-excel');
    const btnPlantilla = document.getElementById('btn-descargar-plantilla-excel');
    const esSuperAdmin = currentUser && (currentUser.rol === 'Super Administrador' || currentUser.rol === 'Administrador');
    if (btnToggleExcel) {
      if (esSuperAdmin) btnToggleExcel.classList.remove('hidden');
      else btnToggleExcel.classList.add('hidden');
    }
    if (!esSuperAdmin && cardExcel) {
      cardExcel.classList.add('hidden');
    }
    if (btnPlantilla) {
      if (esSuperAdmin) btnPlantilla.classList.remove('hidden');
      else btnPlantilla.classList.add('hidden');
    }

    let url = `${API_BASE}/api/usuarios/jerarquia`;
    if (orgId) url += `?organizacion_id=${encodeURIComponent(orgId)}`;

    const res = await fetch(url, { signal });
    const json = await res.json();
    if (signal.aborted) return;
    allHierarchyData = json;

    renderizarTableroJerarquico(json);
    renderizarDirectorioTabular(json);
  } catch (e) {
    if (e && e.name === 'AbortError') return;
    console.error('Error cargando jerarquías:', e);
  }
}

function actualizarPreviewLogoEstructura(orgId) {
  const box = document.getElementById('estructura-org-logo-preview');
  if (!box) return;
  const org = orgId ? (allOrganizations || []).find(o => Number(o.id) === Number(orgId)) : null;
  const logoTema = org ? obtenerLogoInstitucionPorTema(org) : '';
  if (org && logoTema) {
    box.innerHTML = `<img src="${escapeHtml(logoTema)}" alt="${escapeHtml(org.nombre || 'Logo')}" class="w-full h-full object-cover">`;
  } else if (org) {
    const ini = escapeHtml((org.nombre || 'I').charAt(0).toUpperCase());
    box.innerHTML = `<span class="text-xs font-black text-cyan-600 dark:text-sky-400">${ini}</span>`;
  } else {
    box.innerHTML = `<i data-lucide="building-2" class="w-4 h-4 text-cyan-600 dark:text-sky-400"></i>`;
    refrescarIconos();
  }
}

function cambiarFiltroOrgJerarquia() {
  const orgId = document.getElementById('select-filtro-org-jerarquia')?.value || '';
  actualizarPreviewLogoEstructura(orgId || null);
  cargarJerarquia3Columnas(orgId || null);
  const contCol = document.getElementById('contenedor-colecciones-enviadas-estructura');
  if (contCol && !contCol.classList.contains('hidden')) {
    cargarColeccionesEnviadasEstructura();
  }
}

let _coleccionesEnviadasOrgCache = [];

async function cargarColeccionesEnviadasEstructura() {
  const lista = document.getElementById('lista-colecciones-enviadas-estructura');
  const lblOrg = document.getElementById('lbl-org-colecciones-enviadas');
  const badgeTot = document.getElementById('badge-total-colecciones-enviadas-org');
  if (!lista) return;

  const selOrg = document.getElementById('select-filtro-org-jerarquia');
  const orgIdRaw = selOrg ? selOrg.value : (currentUser?.organizacion_id || '');
  const orgId = parseInt(orgIdRaw || '0', 10);

  if (!orgId) {
    if (lblOrg) lblOrg.innerText = 'Selecciona una institución en el Paso 1';
    if (badgeTot) badgeTot.innerText = '0 colecciones';
    lista.innerHTML = `<div class="p-6 text-center text-xs text-slate-400">Selecciona una institución específica en el Paso 1 para visualizar y editar sus colecciones enviadas.</div>`;
    return;
  }

  lista.innerHTML = `<div class="p-6 text-center text-xs text-slate-400">Cargando colecciones enviadas desde Azure SQL...</div>`;
  try {
    const res = await fetch(`${API_BASE}/api/organizaciones/${encodeURIComponent(orgId)}/colecciones-enviadas`);
    const json = await res.json();
    if (!res.ok) throw new Error(json.detail || 'Error al consultar colecciones enviadas');

    const orgNombre = json.organizacion?.nombre || `Institución #${orgId}`;
    const cols = Array.isArray(json.data) ? json.data : [];
    _coleccionesEnviadasOrgCache = cols;
    if (lblOrg) lblOrg.innerText = orgNombre;
    if (badgeTot) badgeTot.innerText = `${cols.length} ${cols.length === 1 ? 'colección' : 'colecciones'}`;

    if (cols.length === 0) {
      lista.innerHTML = `<div class="p-6 text-center text-xs text-slate-400 border border-dashed border-slate-200 dark:border-[#1E2028] rounded-xl">Aún no se han enviado colecciones a <strong>${escapeHtml(orgNombre)}</strong>.</div>`;
      return;
    }

    const puedeEditarInst = currentUser && currentUser.rol === 'Super Administrador';
    lista.innerHTML = cols.map(c => `
      <div class="p-4 rounded-xl bg-white dark:bg-[#0D0E12] border border-[#E2E8F0] dark:border-[#1E2028] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div class="min-w-0 space-y-1">
          <div class="flex items-center gap-2 flex-wrap">
            <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-[#121318] border border-slate-200 dark:border-[#27272A] text-slate-700 dark:text-slate-200">${c.total_modulos || 3} Módulos</span>
            <span class="text-[10px] font-mono text-slate-400">Enviada: ${escapeHtml(c.fecha_envio || 'Registrada')}</span>
          </div>
          <h4 class="text-sm font-extrabold text-[#0F172A] dark:text-white truncate">${escapeHtml(c.titulo || 'Colección')}</h4>
          <a href="${escapeHtml(c.enlace_url || '#')}" target="_blank" rel="noopener noreferrer" class="text-[11px] text-sky-600 dark:text-sky-400 hover:underline inline-flex items-center gap-1 truncate max-w-full">
            <span class="truncate">${escapeHtml(c.enlace_url || '')}</span>
            <i data-lucide="external-link" class="w-3 h-3 shrink-0"></i>
          </a>
          ${c.mensaje_superadmin ? `<p class="text-[11px] text-slate-500 dark:text-slate-400 italic">💬 ${escapeHtml(c.mensaje_superadmin)}</p>` : ''}
        </div>
        <div class="flex items-center gap-2 shrink-0">
          ${puedeEditarInst ? `
            <button type="button" onclick="abrirModalEditarColeccionInstitucion(${orgId}, ${c.material_id})" class="btn-admin-blanco px-3.5 py-2 rounded-xl bg-white hover:bg-[#EFF6FF] text-[#0F172A] hover:text-[#0284C7] border border-[#CBD5E1] hover:border-[#0284C7] dark:bg-[#0D0E12] dark:hover:bg-[#061A33] dark:text-white dark:border-[#1E2028] dark:hover:border-[#0EA5E9] text-xs font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer">
              <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
              <span>Editar para esta institución</span>
            </button>
          ` : ''}
        </div>
      </div>
    `).join('');
    refrescarIconos();
  } catch (err) {
    lista.innerHTML = `<div class="p-5 text-center text-xs text-rose-500">${escapeHtml(err.message)}</div>`;
  }
}
window.cargarColeccionesEnviadasEstructura = cargarColeccionesEnviadasEstructura;

function abrirModalEditarColeccionInstitucion(orgId, materialId) {
  const col = (_coleccionesEnviadasOrgCache || []).find(c => Number(c.material_id) === Number(materialId));
  if (!col) return;
  const orgNombre = document.getElementById('lbl-org-colecciones-enviadas')?.innerText || `Institución #${orgId}`;
  document.getElementById('edit-col-inst-org-id').value = String(orgId);
  document.getElementById('edit-col-inst-mat-id').value = String(materialId);
  document.getElementById('edit-col-inst-titulo').value = col.titulo || '';
  document.getElementById('edit-col-inst-url').value = col.enlace_url || '';
  document.getElementById('edit-col-inst-modulos').value = String(col.total_modulos || 3);
  document.getElementById('edit-col-inst-mensaje').value = col.mensaje_superadmin || '';
  const sub = document.getElementById('subtitulo-modal-edit-col-inst');
  if (sub) sub.innerText = `Institución: ${orgNombre}`;
  document.getElementById('modal-editar-coleccion-institucion')?.classList.remove('hidden');
  refrescarIconos();
}
window.abrirModalEditarColeccionInstitucion = abrirModalEditarColeccionInstitucion;

async function guardarEdicionColeccionInstitucion(event) {
  event.preventDefault();
  const orgId = parseInt(document.getElementById('edit-col-inst-org-id')?.value || '0', 10);
  const materialId = parseInt(document.getElementById('edit-col-inst-mat-id')?.value || '0', 10);
  const titulo = (document.getElementById('edit-col-inst-titulo')?.value || '').trim();
  const enlace_url = (document.getElementById('edit-col-inst-url')?.value || '').trim();
  const total_modulos = Math.max(1, parseInt(document.getElementById('edit-col-inst-modulos')?.value || '3', 10) || 3);
  const mensaje_superadmin = (document.getElementById('edit-col-inst-mensaje')?.value || '').trim();

  if (!orgId || !materialId || !titulo || !enlace_url) {
    return mostrarToast('Completa el título, enlace y cantidad de módulos.', 'advertencia');
  }

  try {
    const res = await fetch(`${API_BASE}/api/organizaciones/${encodeURIComponent(orgId)}/colecciones-enviadas/${encodeURIComponent(materialId)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ titulo, enlace_url, total_modulos, mensaje_superadmin })
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.detail || 'Error al guardar cambios para la institución');

    mostrarToast(json.mensaje || '✓ Colección actualizada solo para esta institución.', 'exito');
    cerrarModal('modal-editar-coleccion-institucion');
    cargarColeccionesEnviadasEstructura();
  } catch (err) {
    mostrarToast(err.message, 'error');
  }
}
window.guardarEdicionColeccionInstitucion = guardarEdicionColeccionInstitucion;

function abrirSeccionEstructura(seccion, forzarAbrir = false) {
  if (seccion === 'grupos') {
    abrirModalOrganizarGrupos();
    return;
  }
  const contenedor3Col = document.getElementById('contenedor-jerarquia-3col');
  const contenedorTabular = document.getElementById('contenedor-directorio-tabular');
  const contenedorCol = document.getElementById('contenedor-colecciones-enviadas-estructura');
  const btn3Col = document.getElementById('btn-estructura-sec-3col');
  const btnTab = document.getElementById('btn-estructura-sec-table');
  const btnCol = document.getElementById('btn-estructura-sec-colecciones');
  const ico3Col = document.getElementById('icono-estructura-3col');
  const icoTab = document.getElementById('icono-estructura-table');
  const icoCol = document.getElementById('icono-estructura-colecciones');

  if (!contenedor3Col || !contenedorTabular) return;

  if (seccion === '3col') {
    const abrir = forzarAbrir ? true : contenedor3Col.classList.contains('hidden');
    contenedor3Col.classList.toggle('hidden', !abrir);
    contenedorTabular.classList.add('hidden');
    if (contenedorCol) contenedorCol.classList.add('hidden');
    if (btn3Col) btn3Col.classList.toggle('border-cyan-500', abrir);
    if (btnTab) btnTab.classList.remove('border-cyan-500');
    if (btnCol) btnCol.classList.remove('border-cyan-500');
    if (ico3Col) ico3Col.style.transform = abrir ? 'rotate(180deg)' : 'rotate(0deg)';
    if (icoTab) icoTab.style.transform = 'rotate(0deg)';
    if (icoCol) icoCol.style.transform = 'rotate(0deg)';
  } else if (seccion === 'table') {
    const abrir = forzarAbrir ? true : contenedorTabular.classList.contains('hidden');
    contenedorTabular.classList.toggle('hidden', !abrir);
    contenedor3Col.classList.add('hidden');
    if (contenedorCol) contenedorCol.classList.add('hidden');
    if (btnTab) btnTab.classList.toggle('border-cyan-500', abrir);
    if (btn3Col) btn3Col.classList.remove('border-cyan-500');
    if (btnCol) btnCol.classList.remove('border-cyan-500');
    if (icoTab) icoTab.style.transform = abrir ? 'rotate(180deg)' : 'rotate(0deg)';
    if (ico3Col) ico3Col.style.transform = 'rotate(0deg)';
    if (icoCol) icoCol.style.transform = 'rotate(0deg)';
  } else if (seccion === 'colecciones' && contenedorCol) {
    const abrir = forzarAbrir ? true : contenedorCol.classList.contains('hidden');
    contenedorCol.classList.toggle('hidden', !abrir);
    contenedor3Col.classList.add('hidden');
    contenedorTabular.classList.add('hidden');
    if (btnCol) btnCol.classList.toggle('border-cyan-500', abrir);
    if (btn3Col) btn3Col.classList.remove('border-cyan-500');
    if (btnTab) btnTab.classList.remove('border-cyan-500');
    if (icoCol) icoCol.style.transform = abrir ? 'rotate(180deg)' : 'rotate(0deg)';
    if (ico3Col) ico3Col.style.transform = 'rotate(0deg)';
    if (icoTab) icoTab.style.transform = 'rotate(0deg)';
    if (abrir) cargarColeccionesEnviadasEstructura();
  }
}

function cambiarModoVistaDirectorio(modo) {
  abrirSeccionEstructura(modo, true);
}

function clasificarRolUsuario(rol) {
  const r = String(rol || '').trim().toUpperCase();
  if (
    r === 'SUPER_ADMIN' ||
    r === 'SUPER ADMINISTRADOR' ||
    r === 'SUPERADMINISTRADOR' ||
    r === 'BODEGA_LEGAL' ||
    r === 'BODEGA LEGAL' ||
    r.includes('SUPER') ||
    r.includes('BODEGA')
  ) {
    return 'OCULTO_GLOBAL';
  }
  if (
    r === 'ADMIN' ||
    r === 'ADMINISTRADOR' ||
    r === 'ADMINISTRATIVO' ||
    r.includes('ADMIN') ||
    r.includes('DIRECTIV') ||
    r.includes('RECTOR')
  ) {
    return 'ADMIN';
  }
  if (
    r === 'MENTOR' ||
    r === 'TUTOR' ||
    r === 'DOCENTE' ||
    r === 'PROFESOR' ||
    r === 'INSTRUCTOR' ||
    r === 'LIDER' ||
    r.includes('MENTOR') ||
    r.includes('TUTOR') ||
    r.includes('DOCENT') ||
    r.includes('PROFES')
  ) {
    return 'MENTOR';
  }
  return 'APRENDIZ';
}

async function cambiarCargoUsuarioTiempoReal(usuarioId, nuevoRol) {
  if (!usuarioId || !nuevoRol) return;

  const esAdmin = Boolean(currentUser && (currentUser.rol === 'Super Administrador' || currentUser.rol === 'Administrador'));
  if (!esAdmin) {
    mostrarToast('Restricción de seguridad: No tienes permisos para alterar rangos o cargos en el sistema.', 'error');
    return;
  }

  // Restricción estricta de autogestión: No se permite modificar el propio cargo
  if (currentUser && currentUser.id == usuarioId && currentUser.rol !== 'Super Administrador') {
    mostrarToast('Restricción de autogestión: Prohibido modificar o elevar tu propio rango de cuenta.', 'advertencia');
    cargarJerarquia3Columnas();
    return;
  }

  // Prohibición estricta de asignación de Super Administrador arbitraria
  if (nuevoRol === 'Super Administrador' && currentUser.rol !== 'Super Administrador') {
    mostrarToast('Acceso no autorizado: Solo un Super Administrador puede delegar dicho nivel.', 'error');
    cargarJerarquia3Columnas();
    return;
  }

  // 1. Mover tarjeta en tiempo real instantáneamente en el frontend (Optimistic UI)
  let rolPrevio = null;
  if (allHierarchyData) {
    const listado = [
      ...(allHierarchyData.administradores || []),
      ...(allHierarchyData.mentores || []),
      ...(allHierarchyData.aprendices || [])
    ];
    const u = listado.find(item => item && item.id == usuarioId);
    if (u) {
      rolPrevio = u.rol;
      u.rol = nuevoRol;
      renderizarTableroJerarquico(allHierarchyData);
    }
  }

  try {
    const res = await fetch(`${API_BASE}/api/usuarios/${usuarioId}/cambiar-rol`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        rol: nuevoRol,
        solicitante_rol: currentUser?.rol || '',
        solicitante_org_id: currentUser?.organizacion_id || null
      })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || 'Error al actualizar el cargo');

    mostrarToast(`✓ ${data.mensaje}`, 'exito');

    if (currentUser && currentUser.id == usuarioId) {
      currentUser.rol = nuevoRol;
      localStorage.setItem('edtech_usuario', JSON.stringify(currentUser));
      configurarVistasSegunRol(true);
      actualizarPerfilSidebar();
    }

    // Sincronizar en segundo plano
    await cargarJerarquia3Columnas();
    cargarNodosInstitucionales();
    if (typeof cargarVistaAdminConvenio === 'function') cargarVistaAdminConvenio();
    if (typeof cargarMentoresRendimientoAdmin === 'function') cargarMentoresRendimientoAdmin();
  } catch (err) {
    mostrarToast(err.message, 'error');
    if (rolPrevio && allHierarchyData) {
      const listado = [
        ...(allHierarchyData.administradores || []),
        ...(allHierarchyData.mentores || []),
        ...(allHierarchyData.aprendices || [])
      ];
      const u = listado.find(item => item && item.id == usuarioId);
      if (u) {
        u.rol = rolPrevio;
        renderizarTableroJerarquico(allHierarchyData);
      }
    }
    cargarJerarquia3Columnas();
  }
}

async function reasignarMentorDirecto(aprendizId, nuevoMentorId) {
  try {
    const mentorIdNum = nuevoMentorId ? parseInt(nuevoMentorId) : null;
    const res = await fetch(`${API_BASE}/api/usuarios/${aprendizId}/reasignar-mentor`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mentor_id: mentorIdNum })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || 'Error al reasignar mentor');

    mostrarToast(`✓ ${data.mensaje || 'Tutor reasignado con éxito en Azure SQL.'}`, 'exito');

    if (allHierarchyData && allHierarchyData.aprendices) {
      const ap = allHierarchyData.aprendices.find(u => u.id == aprendizId);
      if (ap) {
        ap.mentor_id = mentorIdNum;
        ap.mentor_nombre = data.mentor_nombre;
      }
    }
    if (ultimoDataJerarquia && ultimoDataJerarquia.aprendices) {
      const ap = ultimoDataJerarquia.aprendices.find(u => u.id == aprendizId);
      if (ap) {
        ap.mentor_id = mentorIdNum;
        ap.mentor_nombre = data.mentor_nombre;
      }
    }
  } catch (err) {
    mostrarToast(err.message, 'error');
    cargarJerarquia3Columnas();
  }
}

let limiteVisualAdmins = 50;
let limiteVisualMentores = 50;
let limiteVisualAprendices = 50;
let ultimoDataJerarquia = null;

function cargarMasAprendicesJerarquia() {
  limiteVisualAprendices += 50;
  if (ultimoDataJerarquia) renderizarTableroJerarquico(ultimoDataJerarquia);
}

function cargarMasMentoresJerarquia() {
  limiteVisualMentores += 50;
  if (ultimoDataJerarquia) renderizarTableroJerarquico(ultimoDataJerarquia);
}

function cargarMasAdminsJerarquia() {
  limiteVisualAdmins += 50;
  if (ultimoDataJerarquia) renderizarTableroJerarquico(ultimoDataJerarquia);
}

function renderizarTableroJerarquico(data) {
  if (!data) return;

  // Normalización y partición estricta de roles:
  // Prohibido mezclar administradores o mentores en aprendices, y prohibido mostrar cuentas globales (Superadministrador / Bodega Legal) en vistas institucionales.
  const correosMaestrosOcultos = new Set([
    'alexander.nino.583@gmail.com',
    'alexander.niño.583@hgmail.com',
    'alexander.nino.583@hgmail.com',
    'diego.alexander.nino.583@hotmail.com',
    'diegoalexander.nino.583@hotmail.com'
  ]);
  const todosLosUsuarios = [
    ...(data.administradores || []),
    ...(data.mentores || []),
    ...(data.aprendices || [])
  ];
  const mapaUnicos = new Map();
  const correosVistos = new Set();
  todosLosUsuarios.forEach(u => {
    if (!u || !u.id) return;
    const correoNorm = String(u.correo || '').trim().toLowerCase();
    if (correosMaestrosOcultos.has(correoNorm)) return;
    if (clasificarRolUsuario(u.rol) === 'OCULTO_GLOBAL') return;
    if (!mapaUnicos.has(u.id) && (!correoNorm || !correosVistos.has(correoNorm))) {
      mapaUnicos.set(u.id, u);
      if (correoNorm) correosVistos.add(correoNorm);
    }
  });
  const unicos = Array.from(mapaUnicos.values());

  // Filtrado y aislamiento por rol: Los mentores solo ven su institución y aprendices a cargo
  const esMentor = Boolean(currentUser && currentUser.rol === 'Mentor');
  const esAprendiz = Boolean(currentUser && (currentUser.rol === 'Aprendiz' || currentUser.rol === 'Estudiante'));

  let admins = unicos.filter(u => clasificarRolUsuario(u.rol) === 'ADMIN');
  let mentores = unicos.filter(u => clasificarRolUsuario(u.rol) === 'MENTOR');
  let aprendices = unicos.filter(u => clasificarRolUsuario(u.rol) === 'APRENDIZ');

  if (esMentor) {
    // Un mentor solo visualiza su institución asignada, su equipo de mentores y sus aprendices directos
    const myOrgId = currentUser.organizacion_id;
    if (myOrgId) {
      admins = admins.filter(a => a.organizacion_id == myOrgId && a.rol !== 'Super Administrador');
      mentores = mentores.filter(m => m.organizacion_id == myOrgId);
      aprendices = aprendices.filter(a => a.mentor_id == currentUser.id || a.organizacion_id == myOrgId);
    } else {
      admins = admins.filter(a => a.rol !== 'Super Administrador');
      aprendices = aprendices.filter(a => a.mentor_id == currentUser.id);
    }
  } else if (esAprendiz) {
    // Aprendices no ven elementos de Super Administrador global
    admins = admins.filter(a => a.rol !== 'Super Administrador');
  }

  data.administradores = admins;
  data.mentores = mentores;
  data.aprendices = aprendices;
  ultimoDataJerarquia = data;

  const badgeAdmins = document.getElementById('badge-total-admins');
  const badgeMentores = document.getElementById('badge-total-mentores');
  const badgeAprendices = document.getElementById('badge-total-aprendices');
  if (badgeAdmins) badgeAdmins.innerText = admins.length;
  if (badgeMentores) badgeMentores.innerText = mentores.length;
  if (badgeAprendices) badgeAprendices.innerText = aprendices.length;

  // Depuración y ocultamiento de columnas según rol y contadores (cero espacios vacíos)
  const colAdmins = document.getElementById('lista-jerarquia-admins')?.closest('.jerarquia-col');
  const colMentores = document.getElementById('lista-jerarquia-mentores')?.closest('.jerarquia-col');
  const colAprendices = document.getElementById('lista-jerarquia-aprendices')?.closest('.jerarquia-col');

  // Si es mentor o no hay administradores, ocultar columna de administradores
  if (colAdmins) {
    if (esMentor || admins.length === 0) {
      colAdmins.classList.add('hidden');
    } else {
      colAdmins.classList.remove('hidden');
    }
  }

  // Si mentores está en ceros para este contexto, ocultar columna
  if (colMentores) {
    if (mentores.length === 0) {
      colMentores.classList.add('hidden');
    } else {
      colMentores.classList.remove('hidden');
    }
  }

  // Si aprendices está en ceros, ocultar columna
  if (colAprendices) {
    if (aprendices.length === 0) {
      colAprendices.classList.add('hidden');
    } else {
      colAprendices.classList.remove('hidden');
    }
  }

  // Ajuste inteligente de la grilla de columnas
  const contenedorJerarquia = document.getElementById('contenedor-jerarquia-3col');
  if (contenedorJerarquia) {
    let colsVisibles = 0;
    if (colAdmins && !colAdmins.classList.contains('hidden')) colsVisibles++;
    if (colMentores && !colMentores.classList.contains('hidden')) colsVisibles++;
    if (colAprendices && !colAprendices.classList.contains('hidden')) colsVisibles++;

    contenedorJerarquia.classList.remove('lg:grid-cols-3', 'lg:grid-cols-2', 'lg:grid-cols-1');
    if (colsVisibles === 1) {
      contenedorJerarquia.classList.add('lg:grid-cols-1');
    } else if (colsVisibles === 2) {
      contenedorJerarquia.classList.add('lg:grid-cols-2');
    } else {
      contenedorJerarquia.classList.add('lg:grid-cols-3');
    }
  }

  // Ocultar botones de administración institucional si es Mentor
  const btnCargarBd = document.getElementById('btn-acceso-rapido-cargar-bd');
  const btnToggleExcel = document.getElementById('btn-toggle-carga-excel');
  const seccionExcel = document.getElementById('seccion-carga-excel-jerarquia');
  const btnCrearInt = document.querySelector("button[onclick='abrirModalCrearIntegranteManual()']");
  if (esMentor) {
    if (btnCargarBd) btnCargarBd.classList.add('hidden');
    if (btnToggleExcel) btnToggleExcel.classList.add('hidden');
    if (seccionExcel) seccionExcel.classList.add('hidden');
    if (btnCrearInt) btnCrearInt.classList.add('hidden');
  } else if (currentUser && (currentUser.rol === 'Super Administrador' || currentUser.rol === 'Administrador')) {
    if (btnCrearInt) btnCrearInt.classList.remove('hidden');
  }

  const puedeEditarCargos = currentUser && (currentUser.rol === 'Super Administrador' || currentUser.rol === 'Administrador');

  // Render Columna 1: Administradores (Paginado fluido)
  const contAdmins = document.getElementById('lista-jerarquia-admins');
  const adminsVisibles = admins.slice(0, limiteVisualAdmins);
  if (admins.length === 0) {
    contAdmins.innerHTML = `
      <div class="py-10 px-4 text-center rounded-2xl border border-dashed border-slate-200/80 bg-slate-50/50 flex flex-col items-center justify-center">
        <i data-lucide="shield-alert" class="w-7 h-7 text-slate-300 mb-2"></i>
        <p class="text-xs font-bold text-slate-600">Sin administradores</p>
        <p class="text-[10px] text-slate-400 mt-0.5">No hay administradores registrados en este filtro.</p>
      </div>`;
  } else {
    contAdmins.innerHTML = adminsVisibles.map(u => `
      <div ondblclick="abrirExpedienteUsuario(${u.id})" title="Doble clic para ver Expediente Detallado" class="card-jerarquia card-jerarquia-admin cursor-pointer">
        <div class="flex items-start justify-between">
          <div class="flex items-center space-x-2.5 min-w-0">
            <div class="w-9 h-9 rounded-xl bg-sky-50 text-sky-700 font-bold flex items-center justify-center text-xs overflow-hidden shrink-0 border border-sky-200 shadow-2xs">
              ${u.foto_perfil ? `<img src="${u.foto_perfil}" alt="${escapeHtml(u.nombre)}" class="w-full h-full object-cover">` : obtenerIniciales(u.nombre)}
            </div>
            <div class="min-w-0">
              <h4 class="text-xs font-bold nodo-org-title leading-snug truncate">${escapeHtml(u.nombre)}</h4>
              <p class="text-[11px] font-mono text-cyan-700 truncate">${u.correo}</p>
            </div>
          </div>
          ${(puedeEditarCargos && u.rol !== 'Super Administrador') ? `
            <div class="flex items-center space-x-1 shrink-0" ondblclick="event.stopPropagation()">
              <button onclick="abrirModalEditarUsuario(${u.id}, '${escapeHtml(u.nombre)}', '${u.correo}', '${u.rol}', ${u.organizacion_id || 'null'}, null)" class="btn-icon-edit" title="Editar Cargo">
                <i data-lucide="edit-2" class="w-3 h-3"></i>
              </button>
              <button onclick="abrirModalEliminarUsuario(${u.id}, '${escapeHtml(u.nombre)}', '${u.correo}')" class="btn-icon-delete" title="Eliminar / Corregir">
                <i data-lucide="trash-2" class="w-3 h-3"></i>
              </button>
            </div>
          ` : ''}
        </div>
        <div class="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] gap-2" ondblclick="event.stopPropagation()">
          ${(puedeEditarCargos && u.rol !== 'Super Administrador') ? `
            <select onchange="cambiarCargoUsuarioTiempoReal(${u.id}, this.value)" class="px-2 py-1 rounded-lg border border-cyan-300 bg-cyan-50/70 text-[#0a192f] text-[10px] font-bold cursor-pointer focus:outline-none focus:ring-2 focus:ring-cyan-500" title="Cambiar cargo en tiempo real">
              <option value="Administrador" ${u.rol === 'Administrador' ? 'selected' : ''}>🛡️ Administrador</option>
              <option value="Mentor" ${u.rol === 'Mentor' ? 'selected' : ''}>🎓 Mentor</option>
              <option value="Aprendiz" ${u.rol === 'Aprendiz' ? 'selected' : ''}>📘 Aprendiz</option>
            </select>
          ` : `<span class="badge-corp ${obtenerClaseBadgeRol(u.rol)} text-[10px]">${u.rol}</span>`}
          <span class="text-slate-500 font-medium text-[10px] truncate max-w-[130px] flex items-center gap-1">
            <i data-lucide="building-2" class="w-3 h-3 text-slate-400"></i>
            <span>${u.organizacion_nombre || 'Sin Institución Asignada'}</span>
          </span>
        </div>
      </div>
    `).join('') + (admins.length > limiteVisualAdmins ? `
      <div class="pt-3 pb-2 text-center">
        <button type="button" onclick="cargarMasAdminsJerarquia()" class="px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-all shadow-2xs cursor-pointer">
          + Ver más administradores (${limiteVisualAdmins} de ${admins.length})
        </button>
      </div>
    ` : '');
  }

  // Render Columna 2: Mentores (Paginado fluido)
  const contMentores = document.getElementById('lista-jerarquia-mentores');
  const mentoresVisibles = mentores.slice(0, limiteVisualMentores);
  if (mentores.length === 0) {
    contMentores.innerHTML = `
      <div class="py-10 px-4 text-center rounded-2xl border border-dashed border-slate-200/80 bg-slate-50/50 flex flex-col items-center justify-center">
        <i data-lucide="graduation-cap" class="w-7 h-7 text-slate-300 mb-2"></i>
        <p class="text-xs font-bold text-slate-600">Sin mentores registrados</p>
        <p class="text-[10px] text-slate-400 mt-0.5">Añade o importa mentores para tutoría académica.</p>
      </div>`;
  } else {
    contMentores.innerHTML = mentoresVisibles.map(m => `
      <div ondblclick="abrirExpedienteUsuario(${m.id})" title="Doble clic para ver Expediente Detallado" class="card-jerarquia card-jerarquia-mentor cursor-pointer">
        <div class="flex items-start justify-between">
          <div class="flex items-center space-x-2.5 min-w-0">
            <div class="w-9 h-9 rounded-xl bg-cyan-50 text-cyan-700 font-bold flex items-center justify-center text-xs overflow-hidden shrink-0 border border-cyan-200 shadow-2xs">
              ${m.foto_perfil ? `<img src="${m.foto_perfil}" alt="${escapeHtml(m.nombre)}" class="w-full h-full object-cover">` : obtenerIniciales(m.nombre)}
            </div>
            <div class="min-w-0">
              <h4 class="text-xs font-bold nodo-org-title leading-snug truncate">${escapeHtml(m.nombre)}</h4>
              <p class="text-[11px] font-mono text-cyan-700 truncate">${m.correo}</p>
            </div>
          </div>
          ${puedeEditarCargos ? `
            <div class="flex items-center space-x-1 shrink-0" ondblclick="event.stopPropagation()">
              <button onclick="abrirModalEditarUsuario(${m.id}, '${escapeHtml(m.nombre)}', '${m.correo}', '${m.rol}', ${m.organizacion_id || 'null'}, null)" class="btn-icon-edit" title="Editar Cargo">
                <i data-lucide="edit-2" class="w-3 h-3"></i>
              </button>
              <button onclick="abrirModalEliminarUsuario(${m.id}, '${escapeHtml(m.nombre)}', '${m.correo}')" class="btn-icon-delete" title="Eliminar">
                <i data-lucide="trash-2" class="w-3 h-3"></i>
              </button>
            </div>
          ` : ''}
        </div>
        <div class="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] gap-2" ondblclick="event.stopPropagation()">
          ${puedeEditarCargos ? `
            <select onchange="cambiarCargoUsuarioTiempoReal(${m.id}, this.value)" class="px-2 py-1 rounded-lg border border-cyan-300 bg-cyan-50/70 text-[#0a192f] text-[10px] font-bold cursor-pointer focus:outline-none focus:ring-2 focus:ring-cyan-500" title="Cambiar cargo en tiempo real">
              <option value="Administrador" ${m.rol === 'Administrador' ? 'selected' : ''}>🛡️ Administrador</option>
              <option value="Mentor" ${m.rol === 'Mentor' ? 'selected' : ''}>🎓 Mentor</option>
              <option value="Aprendiz" ${m.rol === 'Aprendiz' ? 'selected' : ''}>📘 Aprendiz</option>
            </select>
          ` : ''}
          <span class="px-2 py-0.5 rounded-full bg-cyan-50 text-cyan-800 font-bold text-[10px] border border-cyan-200 flex items-center gap-1">
            <i data-lucide="users" class="w-3 h-3 text-cyan-600"></i>
            <span>${m.total_aprendices || 0} aprendices</span>
          </span>
        </div>
        ${puedeEditarCargos ? `
          <button onclick="abrirModalOrganizarGrupos(${m.organizacion_id || (allOrganizations[0]?.id || 'null')}, ${m.id})" class="btn-ver-metricas mt-2.5" title="Ver y reorganizar aprendices asignados a este mentor">
            <i data-lucide="network" class="w-3.5 h-3.5"></i>
            <span>Gestionar Grupo de Aprendices</span>
          </button>
        ` : ''}
      </div>
    `).join('') + (mentores.length > limiteVisualMentores ? `
      <div class="pt-3 pb-2 text-center">
        <button type="button" onclick="cargarMasMentoresJerarquia()" class="px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-all shadow-2xs cursor-pointer">
          + Ver más mentores (${limiteVisualMentores} de ${mentores.length})
        </button>
      </div>
    ` : '');
  }

  // Render Columna 3: Aprendices (Paginado fluido hasta millones sin colapsar DOM)
  const contAprendices = document.getElementById('lista-jerarquia-aprendices');
  const aprendicesVisibles = aprendices.slice(0, limiteVisualAprendices);
  if (aprendices.length === 0) {
    contAprendices.innerHTML = `
      <div class="py-10 px-4 text-center rounded-2xl border border-dashed border-slate-200/80 bg-slate-50/50 flex flex-col items-center justify-center">
        <i data-lucide="users" class="w-7 h-7 text-slate-300 mb-2"></i>
        <p class="text-xs font-bold text-slate-600">Sin aprendices</p>
        <p class="text-[10px] text-slate-400 mt-0.5">No hay aprendices registrados en este filtro.</p>
      </div>`;
  } else {
    contAprendices.innerHTML = aprendicesVisibles.map(a => {
      const avance = Math.round(a.promedio_avance || 0);
      const mentoresOrg = mentores.filter(m => !a.organizacion_id || !m.organizacion_id || m.organizacion_id == a.organizacion_id);
      const listaMentoresOpciones = mentoresOrg.length > 0 ? mentoresOrg : mentores;

      return `
        <div ondblclick="abrirExpedienteUsuario(${a.id})" title="Doble clic para ver Expediente Detallado" class="card-jerarquia card-jerarquia-aprendiz cursor-pointer">
          <div class="flex items-start justify-between">
            <div class="flex items-center space-x-2.5 min-w-0">
              <div class="w-9 h-9 rounded-xl bg-blue-50 text-blue-800 font-bold flex items-center justify-center text-xs overflow-hidden shrink-0 border border-blue-200 shadow-2xs">
                ${a.foto_perfil ? `<img src="${a.foto_perfil}" alt="${escapeHtml(a.nombre)}" class="w-full h-full object-cover">` : obtenerIniciales(a.nombre)}
              </div>
              <div class="min-w-0">
                <h4 class="text-xs font-bold nodo-org-title leading-snug truncate">${escapeHtml(a.nombre)}</h4>
                <p class="text-[11px] font-mono text-cyan-700 truncate">${a.correo}</p>
              </div>
            </div>
            ${puedeEditarCargos ? `
              <div class="flex items-center space-x-1 shrink-0">
                <button onclick="abrirModalEditarUsuario(${a.id}, '${escapeHtml(a.nombre)}', '${a.correo}', '${a.rol}', ${a.organizacion_id || 'null'}, ${a.mentor_id || 'null'})" class="btn-icon-edit" title="Editar / Reasignar">
                  <i data-lucide="edit-2" class="w-3 h-3"></i>
                </button>
                <button onclick="abrirModalEliminarUsuario(${a.id}, '${escapeHtml(a.nombre)}', '${a.correo}')" class="btn-icon-delete" title="Eliminar">
                  <i data-lucide="trash-2" class="w-3 h-3"></i>
                </button>
              </div>
            ` : ''}
          </div>

          <div class="mt-2.5 pt-2 border-t border-slate-100">
            ${puedeEditarCargos ? `
              <div class="flex items-center justify-between mb-1.5">
                <span class="text-[10px] font-bold text-slate-500">Cargo:</span>
                <select onchange="cambiarCargoUsuarioTiempoReal(${a.id}, this.value)" class="px-2 py-0.5 rounded-lg border border-cyan-300 bg-cyan-50/70 text-[#0a192f] text-[10px] font-bold cursor-pointer focus:outline-none focus:ring-2 focus:ring-cyan-500" title="Cambiar cargo en tiempo real">
                  <option value="Administrador" ${a.rol === 'Administrador' ? 'selected' : ''}>🛡️ Administrador</option>
                  <option value="Mentor" ${a.rol === 'Mentor' ? 'selected' : ''}>🎓 Mentor</option>
                  <option value="Aprendiz" ${a.rol === 'Aprendiz' ? 'selected' : ''}>📘 Aprendiz</option>
                </select>
              </div>
              <div class="flex items-center justify-between mb-2">
                <span class="text-[10px] font-bold text-slate-500">Tutor Asignado:</span>
                <select onchange="reasignarMentorDirecto(${a.id}, this.value)" class="px-2 py-0.5 rounded-lg border border-cyan-300 bg-white text-[#0a192f] text-[10px] font-bold cursor-pointer focus:outline-none focus:ring-2 focus:ring-cyan-500 max-w-[155px] truncate" title="Reasignar tutor en tiempo real">
                  <option value="">-- Sin tutor asignado --</option>
                  ${listaMentoresOpciones.map(m => `
                    <option value="${m.id}" ${m.id == a.mentor_id ? 'selected' : ''}>🎓 ${escapeHtml(m.nombre)}</option>
                  `).join('')}
                </select>
              </div>
            ` : ''}
            <div class="flex items-center justify-between text-[10px] text-slate-500 mb-1">
              <span>${puedeEditarCargos ? 'Avance en Colecciones' : `Mentor: <strong class="text-cyan-700 font-semibold">${escapeHtml(a.mentor_nombre || 'Sin tutor asignado')}</strong>`}</span>
              <span class="font-bold text-[#0a192f]">${avance}%</span>
            </div>
            <div class="progress-track-cyan">
              <div class="progress-bar-cyan" style="width: ${avance}%;"></div>
            </div>
            <div class="flex items-center justify-between text-[10px] text-slate-400 mt-1.5">
              <span>${a.total_minutos || 0} min dedicados</span>
              <span class="font-semibold text-cyan-700">${a.total_cursos || 0} colecciones</span>
            </div>
            <button onclick="abrirDetalleProgresoAprendiz(${a.id})" class="btn-ver-metricas mt-2.5">
              <i data-lucide="trending-up" class="w-3.5 h-3.5"></i>
              <span>Ver Avance & Métricas</span>
            </button>
          </div>
        </div>
      `;
    }).join('') + (aprendices.length > limiteVisualAprendices ? `
      <div class="pt-3 pb-2 text-center">
        <button type="button" onclick="cargarMasAprendicesJerarquia()" class="px-4 py-2 rounded-xl bg-cyan-50 hover:bg-cyan-100 border border-cyan-300 text-cyan-900 text-xs font-extrabold transition-all shadow-2xs cursor-pointer flex items-center justify-center gap-1.5 mx-auto">
          <i data-lucide="chevrons-down" class="w-4 h-4 text-cyan-600"></i>
          <span>+ Cargar más aprendices (+50) [Mostrando ${limiteVisualAprendices} de ${aprendices.length}]</span>
        </button>
      </div>
    ` : '');
  }

  refrescarIconos();
}

let _paginaDirectorioTabular = 1;
const FILAS_DIRECTORIO_POR_PAGINA = 25;

function cambiarPaginaDirectorioTabular(nuevaPag) {
  _paginaDirectorioTabular = Math.max(1, parseInt(nuevaPag, 10) || 1);
  if (allHierarchyData) renderizarDirectorioTabular(allHierarchyData);
}

function renderizarDirectorioTabular(data) {
  const todos = [
    ...(data.administradores || []),
    ...(data.mentores || []),
    ...(data.aprendices || [])
  ];

  const tbody = document.getElementById('tabla-usuarios-body');
  if (!tbody) return;

  const puedeEditarCargos = currentUser && (currentUser.rol === 'Super Administrador' || currentUser.rol === 'Administrador');

  if (todos.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" class="p-4 text-center text-slate-400">No hay usuarios para mostrar.</td></tr>`;
    return;
  }

  const totalPags = Math.max(1, Math.ceil(todos.length / FILAS_DIRECTORIO_POR_PAGINA));
  if (_paginaDirectorioTabular > totalPags) _paginaDirectorioTabular = totalPags;
  const ini = (_paginaDirectorioTabular - 1) * FILAS_DIRECTORIO_POR_PAGINA;
  const paginaItems = todos.slice(ini, ini + FILAS_DIRECTORIO_POR_PAGINA);

  tbody.innerHTML = paginaItems.map(u => `
    <tr ondblclick="abrirExpedienteUsuario(${u.id})" title="Doble clic para ver Expediente Detallado" class="hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer">
      <td class="py-2.5 text-slate-400 font-mono" ondblclick="event.stopPropagation()">
        <div class="flex items-center gap-2">
          ${(puedeEditarCargos && u.rol !== 'Super Administrador') ? `<input type="checkbox" class="check-rol-lote rounded text-cyan-600 cursor-pointer" value="${u.id}" onchange="actualizarBarraRolLote()">` : ''}
          <span>#${u.id}</span>
        </div>
      </td>
      <td class="py-2.5">
        <div class="flex items-center gap-2.5">
          <div class="w-7 h-7 rounded-full bg-slate-100 text-[#0a192f] font-bold flex items-center justify-center text-[10px] overflow-hidden shrink-0 border border-slate-200 shadow-2xs">
            ${u.foto_perfil ? `<img src="${u.foto_perfil}" alt="${escapeHtml(u.nombre)}" class="w-full h-full object-cover">` : obtenerIniciales(u.nombre)}
          </div>
          <span class="font-bold text-[#0a192f] dark:text-white text-xs">${escapeHtml(u.nombre)}</span>
        </div>
      </td>
      <td class="py-2.5 font-mono text-cyan-700 dark:text-cyan-400 text-xs">${escapeHtml(u.correo)}</td>
      <td class="py-2.5">
        ${(puedeEditarCargos && u.rol !== 'Super Administrador') ? `
          <select onchange="cambiarCargoUsuarioTiempoReal(${u.id}, this.value)" class="px-2.5 py-1 rounded-lg border border-cyan-300 bg-cyan-50/70 text-[#0a192f] text-xs font-bold cursor-pointer focus:outline-none focus:ring-2 focus:ring-cyan-500">
            <option value="Administrador" ${u.rol === 'Administrador' ? 'selected' : ''}>🛡️ Administrador</option>
            <option value="Mentor" ${u.rol === 'Mentor' ? 'selected' : ''}>🎓 Mentor</option>
            <option value="Aprendiz" ${u.rol === 'Aprendiz' ? 'selected' : ''}>📘 Aprendiz</option>
          </select>
        ` : `<span class="badge-corp ${obtenerClaseBadgeRol(u.rol)}">${escapeHtml(u.rol)}</span>`}
      </td>
      <td class="py-2.5 text-slate-600 dark:text-slate-300 text-xs">${escapeHtml(u.organizacion_nombre || 'Sin Institución Asignada')}</td>
      <td class="py-2.5 text-slate-500 dark:text-slate-400 text-xs">${escapeHtml(u.mentor_nombre || (u.mentor_id ? `#${u.mentor_id}` : '-'))}</td>
      <td class="py-2.5 text-right">
        ${puedeEditarCargos ? `
          <div class="flex items-center justify-end space-x-1">
            ${u.rol !== 'Super Administrador' ? `
              <button onclick="abrirModalEditarUsuario(${u.id}, '${escapeHtml(u.nombre)}', '${u.correo}', '${u.rol}', ${u.organizacion_id || 'null'}, ${u.mentor_id || 'null'})" class="btn-icon-edit" title="Editar">
                <i data-lucide="edit-2" class="w-3 h-3"></i>
              </button>
              <button onclick="abrirModalEliminarUsuario(${u.id}, '${escapeHtml(u.nombre)}', '${u.correo}')" class="btn-icon-delete" title="Eliminar">
                <i data-lucide="trash-2" class="w-3 h-3"></i>
              </button>
            ` : `<span class="text-[10px] font-mono text-slate-400 italic px-2">Protegido</span>`}
          </div>
        ` : '-'}
      </td>
    </tr>
  `).join('') + (totalPags > 1 ? `
    <tr class="bg-slate-50 dark:bg-slate-900/80">
      <td colspan="7" class="py-2.5 px-3">
        <div class="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
          <span>Mostrando ${ini + 1}–${Math.min(ini + FILAS_DIRECTORIO_POR_PAGINA, todos.length)} de <strong>${todos.length}</strong> integrantes</span>
          <div class="flex items-center gap-1.5">
            <button type="button" onclick="cambiarPaginaDirectorioTabular(${_paginaDirectorioTabular - 1})" ${_paginaDirectorioTabular <= 1 ? 'disabled' : ''} class="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-bold disabled:opacity-40 cursor-pointer">‹ Anterior</button>
            <span class="px-2 font-bold">Página ${_paginaDirectorioTabular} / ${totalPags}</span>
            <button type="button" onclick="cambiarPaginaDirectorioTabular(${_paginaDirectorioTabular + 1})" ${_paginaDirectorioTabular >= totalPags ? 'disabled' : ''} class="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-bold disabled:opacity-40 cursor-pointer">Siguiente ›</button>
          </div>
        </div>
      </td>
    </tr>
  ` : '');

  refrescarIconos();
}

function filtrarJerarquia() {
  const inputEl = document.getElementById('input-buscar-jerarquia');
  const query = inputEl ? inputEl.value.toLowerCase().trim() : '';
  if (!query) {
    return renderizarTableroJerarquico(allHierarchyData);
  }

  const matchFilter = (u) => (
    u.nombre.toLowerCase().includes(query) ||
    u.correo.toLowerCase().includes(query) ||
    u.rol.toLowerCase().includes(query) ||
    (u.organizacion_nombre && u.organizacion_nombre.toLowerCase().includes(query)) ||
    (u.mentor_nombre && u.mentor_nombre.toLowerCase().includes(query))
  );

  const filteredData = {
    administradores: (allHierarchyData.administradores || []).filter(matchFilter),
    mentores: (allHierarchyData.mentores || []).filter(matchFilter),
    aprendices: (allHierarchyData.aprendices || []).filter(matchFilter),
  };

  renderizarTableroJerarquico(filteredData);
}

// =====================================================================
// 7. EDICIÓN Y ELIMINACIÓN DE USUARIOS (CORREGIR CARGOS DUPLICADOS)
// =====================================================================
function abrirModalEditarUsuario(id, nombre, correo, rol, orgId, mentorId) {
  if (rol === 'Super Administrador') {
    return mostrarToast('La cuenta de Super Administrador está protegida y no puede ser modificada desde la jerarquía.', 'advertencia');
  }

  document.getElementById('edit-user-id').value = id;
  document.getElementById('edit-user-nombre').value = nombre;
  document.getElementById('edit-user-correo').value = correo;
  document.getElementById('edit-user-rol').value = rol;

  // Llenar select de organizaciones
  const selOrg = document.getElementById('edit-user-org');
  if (selOrg) {
    if (allOrganizations && allOrganizations.length > 0) {
      selOrg.innerHTML = allOrganizations.map(o => `<option value="${o.id}" ${o.id == orgId ? 'selected' : ''}>${o.nombre}</option>`).join('');
    } else if (adminConvenioData && adminConvenioData.organizacion) {
      selOrg.innerHTML = `<option value="${adminConvenioData.organizacion.id}" selected>${adminConvenioData.organizacion.nombre}</option>`;
    }
  }

  // Llenar select de mentores de esa organización
  const selMentor = document.getElementById('edit-user-mentor');
  if (selMentor) {
    let mentoresDisponibles = (allHierarchyData.mentores || []).filter(m => !orgId || m.organizacion_id == orgId);
    if (mentoresDisponibles.length === 0 && adminConvenioData && adminConvenioData.mentores) {
      mentoresDisponibles = adminConvenioData.mentores;
    }
    selMentor.innerHTML = `<option value="">Sin mentor asignado</option>` + mentoresDisponibles.map(m => `
      <option value="${m.id}" ${m.id == mentorId ? 'selected' : ''}>${m.nombre} (${m.correo})</option>
    `).join('');
  }

  // Mostrar selector de mentor solo si es aprendiz
  const contMentor = document.getElementById('container-edit-mentor');
  if (contMentor) {
    contMentor.style.display = (rol === 'Aprendiz') ? 'block' : 'none';
  }

  document.getElementById('modal-editar-usuario').classList.remove('hidden');
}

async function guardarEdicionUsuario(event) {
  event.preventDefault();
  const id = document.getElementById('edit-user-id').value;
  const nombre = document.getElementById('edit-user-nombre').value.trim();
  const correo = document.getElementById('edit-user-correo').value.trim();
  const rol = document.getElementById('edit-user-rol').value;

  if (rol === 'Super Administrador' || !['Administrador', 'Mentor', 'Aprendiz'].includes(rol)) {
    return mostrarToast('No se puede asignar el rol de Super Administrador. Selecciona Administrador, Mentor o Aprendiz.', 'advertencia');
  }

  const orgVal = document.getElementById('edit-user-org').value;
  const organizacion_id = orgVal ? parseInt(orgVal) : null;
  const mentorVal = document.getElementById('edit-user-mentor').value;
  const mentor_id = (rol === 'Aprendiz' && mentorVal) ? parseInt(mentorVal) : null;

  try {
    const res = await fetch(`${API_BASE}/api/superadmin/usuarios/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nombre, correo, rol, organizacion_id, mentor_id })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || 'Error al actualizar usuario');

    mostrarToast(`✓ Usuario '${nombre}' actualizado exitosamente con rol '${rol}'.`, 'exito');
    cerrarModal('modal-editar-usuario');

    // Si el usuario editado es la sesión activa en esta ventana, actualizar rol de inmediato
    if (currentUser && currentUser.id == id) {
      currentUser.rol = rol;
      currentUser.nombre = nombre;
      currentUser.correo = correo;
      currentUser.organizacion_id = organizacion_id;
      localStorage.setItem('edtech_usuario', JSON.stringify(currentUser));
      configurarVistasSegunRol(true);
      actualizarPerfilSidebar();
    }

    cargarJerarquia3Columnas();
    cargarNodosInstitucionales();
    if (typeof cargarVistaAdminConvenio === 'function') cargarVistaAdminConvenio();
    if (typeof cargarMentoresRendimientoAdmin === 'function') cargarMentoresRendimientoAdmin();
  } catch (err) {
    mostrarToast(err.message, 'error');
  }
}

function abrirModalEliminarUsuario(id, nombre, correo) {
  usuarioAEliminar = { id, nombre, correo };
  const label = document.getElementById('label-eliminar-usuario-msg');
  if (label) {
    label.innerHTML = `⚠️ Estás a punto de eliminar al usuario <strong>${nombre}</strong> (${correo}).<br><br>Se respaldará automáticamente en la Papelera de Integrantes y se desvinculará de las clases.`;
  }
  document.getElementById('modal-confirmar-eliminar-usuario').classList.remove('hidden');
}

async function ejecutarEliminarUsuario() {
  if (!usuarioAEliminar.id) return;

  const btn = document.getElementById('btn-ejecutar-eliminar-usuario');
  btn.disabled = true;
  btn.innerText = 'Eliminando...';

  try {
    const res = await fetch(`${API_BASE}/api/superadmin/usuarios/${usuarioAEliminar.id}`, {
      method: 'DELETE'
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || 'Error al eliminar usuario');

    mostrarToast(`✓ Usuario '${usuarioAEliminar.nombre}' eliminado correctamente.`, 'exito');
    cerrarModal('modal-confirmar-eliminar-usuario');
    cargarJerarquia3Columnas();
    cargarNodosInstitucionales();
    if (typeof cargarVistaAdminConvenio === 'function') cargarVistaAdminConvenio();
    if (typeof cargarMentoresRendimientoAdmin === 'function') cargarMentoresRendimientoAdmin();
  } catch (err) {
    mostrarToast(err.message, 'error');
  } finally {
    btn.disabled = false;
    btn.innerText = 'Sí, Eliminar';
  }
}

// =====================================================================
// 8. VISTA APRENDIZ: RUTAS & PROGRESO REAL, BANNER Y QUIZZES
// =====================================================================
let aprendizQuizzesActuales = [];

async function cargarCursosAprendiz() {
  if (!currentUser) return;
  const gridCursos = document.getElementById('grid-cursos-aprendiz');
  const gridQuizzes = document.getElementById('grid-quizzes-aprendiz');
  const badgeTotalQuizzes = document.getElementById('badge-total-quizzes-aprendiz');

  try {
    const res = await fetch(`${API_BASE}/api/aprendiz/progreso/${currentUser.id}`);
    const json = await res.json();
    
    // Extraer estructura enriquecida
    const estudiante = json.estudiante || json.usuario || (json.data && json.data.estudiante) || currentUser;
    const cursos = Array.isArray(json.cursos) ? json.cursos : (Array.isArray(json.data) ? json.data : (json.data && json.data.cursos ? json.data.cursos : []));
    const quizzes = Array.isArray(json.quizzes) ? json.quizzes : (json.data && json.data.quizzes ? json.data.quizzes : []);
    aprendizQuizzesActuales = quizzes;

    // Actualizar Banner Superior
    const orgNombreEl = document.getElementById('aprendiz-org-nombre');
    const mentorNombreEl = document.getElementById('aprendiz-mentor-nombre');
    const mentorCorreoEl = document.getElementById('aprendiz-mentor-correo');
    const rachaEl = document.getElementById('aprendiz-racha-semanas');
    const tiempoEl = document.getElementById('aprendiz-tiempo-dedicado');
    const saludoEl = document.getElementById('aprendiz-saludo-nombre');
    const txtRachaEl = document.getElementById('texto-estado-racha');
    const iconoRachaEl = document.getElementById('badge-icono-racha');

    if (saludoEl) saludoEl.innerText = `¡Hola, ${estudiante.nombre || currentUser.nombre}!`;
    if (orgNombreEl) orgNombreEl.innerText = estudiante.organizacion_nombre || currentUser.organizacion_nombre || 'Institución Registrada';
    
    if (mentorNombreEl) {
      if (estudiante.mentor_nombre) {
        mentorNombreEl.innerText = estudiante.mentor_nombre;
        if (mentorCorreoEl) mentorCorreoEl.innerText = `(${estudiante.mentor_correo || ''})`;
      } else {
        mentorNombreEl.innerText = 'Mentor pendiente de asignación';
        if (mentorCorreoEl) mentorCorreoEl.innerText = '';
      }
    }

    const mentorAvatarEl = document.getElementById('aprendiz-mentor-avatar');
    if (mentorAvatarEl) {
      if (estudiante.mentor_foto_perfil) {
        mentorAvatarEl.innerHTML = `<img src="${estudiante.mentor_foto_perfil}" alt="Mentor" class="w-full h-full object-cover">`;
      } else if (estudiante.mentor_nombre) {
        mentorAvatarEl.innerHTML = `<span class="text-xs font-bold text-sky-700 dark:text-sky-400">${obtenerIniciales(estudiante.mentor_nombre)}</span>`;
      } else {
        mentorAvatarEl.innerHTML = `<i data-lucide="graduation-cap" class="w-4 h-4"></i>`;
      }
    }

    const rachaSemanas = (estudiante.racha_semanas !== undefined) ? estudiante.racha_semanas : (currentUser.racha_semanas !== undefined ? currentUser.racha_semanas : 1);
    const tiempoMinutos = estudiante.tiempo_dedicado_minutos || estudiante.minutos_dedicados_totales || currentUser.minutos_dedicados_totales || 0;
    if (rachaEl) rachaEl.innerText = rachaSemanas;
    if (tiempoEl) tiempoEl.innerText = tiempoMinutos;
    if (estudiante.organizacion_nombre && currentUser && !currentUser.organizacion_nombre) {
      currentUser.organizacion_nombre = estudiante.organizacion_nombre;
      actualizarBrandingOrganizacionUI();
    }

    // Renderizar Cursos Microsoft Learn (Sin test simulado, directo a la plataforma)
    if (gridCursos) {
      if (cursos.length === 0) {
        gridCursos.innerHTML = `<div class="p-8 text-center text-slate-400 col-span-full border border-dashed border-slate-200 rounded-xl bg-white">No tienes rutas de Microsoft asignadas actualmente.</div>`;
      } else {
        gridCursos.innerHTML = cursos.map(c => {
          const totMod = c.total_modulos || 3;
          let modComp = (c.modulos_completados !== undefined && c.modulos_completados !== null) ? c.modulos_completados : 0;
          let avance = (c.porcentaje_avance !== undefined && c.porcentaje_avance !== null) ? Math.round(c.porcentaje_avance) : 0;
          if (modComp > 0 && avance === 0) {
            avance = Math.round((modComp / totMod) * 100);
          } else if (avance > 0 && modComp === 0) {
            modComp = Math.max(1, Math.round((avance / 100) * totMod));
          }
          const completado = avance >= 100 || modComp >= totMod;
          const enProgreso = (avance > 0 || modComp > 0) && !completado;

          // Generar acordeones desplegables con subida estricta de certificado PDF (.pdf) por módulo
          const certsArr = Array.isArray(c.certificados_modulos) ? c.certificados_modulos : [];
          const certsMap = {};
          certsArr.forEach(cm => { certsMap[Number(cm.modulo_numero)] = cm; });

          let modulosAcordeonHtml = '';
          for (let m = 1; m <= totMod; m++) {
            const cert = certsMap[m] || null;
            const estadoMod = cert ? (cert.estado_validacion || 'Subido') : 'Pendiente';
            const esValidado = estadoMod === 'Validado';
            const esSubido = estadoMod === 'Subido';
            const badgeEstadoCls = esValidado
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-[#0B1712] dark:text-emerald-400 dark:border-[#1E3A2F]'
              : (esSubido
                ? 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-[#061A33] dark:text-sky-400 dark:border-[#0EA5E9]'
                : 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-[#121318] dark:text-slate-300 dark:border-[#27272A]');
            const badgeEstadoTxt = esValidado ? 'Validado ✓' : (esSubido ? 'Certificado PDF Subido' : 'Pendiente');
            const inputId = `input-cert-pdf-${c.id}-${m}`;

            modulosAcordeonHtml += `
              <div class="modulo-pdf-acordeon rounded-xl border border-slate-200 dark:border-[#1E2028] bg-white dark:bg-[#0D0E12] overflow-hidden">
                <button type="button" onclick="toggleAcordeonModuloCert(${c.id}, ${m})" class="w-full px-3 py-2 flex items-center justify-between gap-2 text-left hover:bg-slate-50 dark:hover:bg-[#061A33] transition-colors cursor-pointer">
                  <div class="flex items-center gap-2 min-w-0">
                    <i data-lucide="${esValidado ? 'badge-check' : (esSubido ? 'file-check-2' : 'file-text')}" class="w-3.5 h-3.5 ${esValidado ? 'text-emerald-600 dark:text-emerald-400' : (esSubido ? 'text-sky-600 dark:text-sky-400' : 'text-slate-400')} shrink-0"></i>
                    <span class="text-xs font-bold text-[#0F172A] dark:text-white truncate">Módulo ${m}</span>
                  </div>
                  <div class="flex items-center gap-2 shrink-0">
                    <span class="px-2 py-0.5 rounded-full text-[10px] font-bold border ${badgeEstadoCls}">${badgeEstadoTxt}</span>
                    <i id="ico-acordeon-mod-${c.id}-${m}" data-lucide="chevron-down" class="w-3.5 h-3.5 text-slate-400 transition-transform duration-200"></i>
                  </div>
                </button>
                <div id="acordeon-mod-${c.id}-${m}" class="hidden px-3 py-2.5 border-t border-slate-100 dark:border-[#1E2028] bg-slate-50/60 dark:bg-[#08080A] space-y-2">
                  <input type="file" id="${inputId}" accept=".pdf,application/pdf" onchange="subirCertificadoModuloPDF(event, ${c.id}, ${m})" class="hidden">
                  ${cert ? `
                    <div class="flex items-center justify-between gap-2 flex-wrap text-[11px]">
                      <div class="min-w-0">
                        <p class="font-bold text-[#0F172A] dark:text-white truncate">📄 ${escapeHtml(cert.archivo_pdf_nombre || 'certificado.pdf')}</p>
                        <p class="text-[10px] text-slate-500 dark:text-slate-400">Subido: ${escapeHtml(cert.fecha_subida || '')}${esValidado && cert.validado_por_nombre ? ` · Validado por ${escapeHtml(cert.validado_por_nombre)}` : ''}</p>
                      </div>
                      <div class="flex items-center gap-1.5 shrink-0">
                        <a href="${API_BASE}/api/modulos/certificado/${cert.id}/descargar" target="_blank" rel="noopener noreferrer" class="btn-admin-blanco px-2.5 py-1 rounded-lg bg-white hover:bg-[#EFF6FF] text-[#0F172A] hover:text-[#0284C7] border border-[#CBD5E1] dark:bg-[#0D0E12] dark:hover:bg-[#061A33] dark:text-white dark:border-[#1E2028] dark:hover:border-[#0EA5E9] text-[10px] font-bold inline-flex items-center gap-1">
                          <i data-lucide="eye" class="w-3 h-3"></i>
                          <span>Ver PDF</span>
                        </a>
                        <a href="${API_BASE}/api/modulos/certificado/${cert.id}/descargar?download=1" download class="btn-admin-blanco px-2 py-1 rounded-lg bg-white hover:bg-[#EFF6FF] text-[#0F172A] hover:text-[#0284C7] border border-[#CBD5E1] dark:bg-[#0D0E12] dark:hover:bg-[#061A33] dark:text-white dark:border-[#1E2028] dark:hover:border-[#0EA5E9] text-[10px] font-bold inline-flex items-center gap-1" title="Descargar PDF">
                          <i data-lucide="download" class="w-3 h-3"></i>
                        </a>
                      </div>
                    </div>
                  ` : `<p class="text-[11px] text-slate-500 dark:text-slate-400">Sube tu certificado de finalización en formato <strong>PDF (.pdf)</strong> para registrar el avance de este módulo.</p>`}
                  <div class="flex items-center justify-between gap-2 pt-0.5">
                    <button type="button" onclick="document.getElementById('${inputId}').click()" class="btn-admin-blanco px-3 py-1.5 rounded-lg bg-white hover:bg-[#EFF6FF] text-[#0F172A] hover:text-[#0284C7] border border-[#CBD5E1] hover:border-[#0284C7] dark:bg-[#0D0E12] dark:hover:bg-[#061A33] dark:text-white dark:border-[#1E2028] dark:hover:border-[#0EA5E9] text-[11px] font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer">
                      <i data-lucide="upload" class="w-3.5 h-3.5"></i>
                      <span>${cert ? 'Reemplazar Certificado (.pdf)' : 'Subir Certificado (.pdf)'}</span>
                    </button>
                    <span class="text-[10px] text-slate-400">Solo .pdf</span>
                  </div>
                </div>
              </div>
            `;
          }

          const pillEstadoCls = completado
            ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-[#0B1712] dark:text-emerald-400 dark:border-[#1E3A2F]'
            : (enProgreso
              ? 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-[#061A33] dark:text-sky-400 dark:border-[#0EA5E9]'
              : 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-[#121318] dark:text-slate-300 dark:border-[#27272A]');
          const pillEstadoTxt = completado ? 'Completado (100%)' : (enProgreso ? `En Progreso (${avance}%)` : 'Disponible');

          return `
            <div class="corp-card p-6 flex flex-col justify-between bg-white dark:bg-[#0D0E12] border border-[#E2E8F0] dark:border-[#1E2028] transition-all">
              <div>
                <div class="flex items-center justify-between gap-2 mb-2">
                  <span class="text-[10px] font-bold text-cyan-700 dark:text-sky-400 uppercase tracking-wider">${escapeHtml(c.tipo_material || 'Colección Microsoft Learn')}</span>
                  <span class="text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${pillEstadoCls}">${pillEstadoTxt}</span>
                </div>
                <h3 class="text-base font-bold text-[#0F172A] dark:text-white mb-3 leading-snug">${escapeHtml(c.titulo)}</h3>

                <!-- Barra de Progreso del Alumno -->
                <div class="progress-track-cyan mb-2">
                  <div class="progress-bar-cyan" style="width: ${avance}%;"></div>
                </div>
                <div class="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 font-medium mb-3">
                  <span>Progreso en Ruta: <strong class="text-[#0F172A] dark:text-white">${avance}%</strong> (${modComp}/${totMod} módulos)</span>
                  <span>${c.tiempo_dedicado_minutos || 0} min dedicados</span>
                </div>

                <!-- Módulos Desplegables con Subida de Certificado PDF -->
                <div class="p-3 bg-slate-50 dark:bg-[#08080A] rounded-xl border border-slate-200/80 dark:border-[#1E2028] mb-2 space-y-2">
                  <div class="flex items-center justify-between text-[11px]">
                    <span class="font-bold text-slate-700 dark:text-white">Módulos y Certificados PDF (${totMod}):</span>
                    <span class="text-[10px] text-slate-500 dark:text-slate-400 font-medium">Despliega un módulo para cargar tu PDF</span>
                  </div>
                  <div class="space-y-1.5 pt-0.5">
                    ${modulosAcordeonHtml}
                  </div>
                </div>
              </div>

              <div class="pt-3 border-t border-slate-100 dark:border-[#1E2028] mt-2 flex flex-col sm:flex-row items-center gap-2">
                <a href="${c.enlace_url || '#'}" target="_blank" rel="noopener noreferrer" onclick="notificarAperturaMicrosoft('${escapeHtml(c.titulo)}')" class="btn-admin-blanco w-full py-2.5 px-4 rounded-xl bg-white hover:bg-[#EFF6FF] text-[#0F172A] hover:text-[#0284C7] border border-[#CBD5E1] hover:border-[#0284C7] dark:bg-[#0D0E12] dark:hover:bg-[#061A33] dark:text-white dark:border-[#1E2028] dark:hover:border-[#0EA5E9] text-xs font-bold flex items-center justify-center gap-2 transition-all">
                  <span>Ir a los módulos de aprendizaje</span>
                  <i data-lucide="external-link" class="w-3.5 h-3.5"></i>
                </a>
              </div>
            </div>
          `;
        }).join('');
      }
    }

    // Renderizar Quizzes de Mentores
    if (badgeTotalQuizzes) badgeTotalQuizzes.innerText = `${quizzes.length} asignados`;
    if (gridQuizzes) {
      if (quizzes.length === 0) {
        gridQuizzes.innerHTML = `
          <div class="col-span-full p-8 text-center bg-white border border-dashed border-slate-200 rounded-2xl">
            <span class="text-3xl mb-2 block">📝</span>
            <h4 class="text-xs font-bold text-slate-800">Aún no tienes Quizzes o Evaluaciones asignados</h4>
            <p class="text-[11px] text-slate-400 mt-1">Tu tutor creará cuestionarios y retos para evaluar tus conocimientos de las rutas.</p>
          </div>
        `;
      } else {
        gridQuizzes.innerHTML = quizzes.map(q => {
          const completado = Boolean(q.completado || q.fecha_completado || (q.calificacion !== null && q.calificacion !== undefined));
          const calif = (q.calificacion !== null && q.calificacion !== undefined) ? Math.round(q.calificacion) : 0;
          const aprobado = q.aprobado || (calif >= 70);
          const retroObj = q.retroalimentacion_mentor || {};
          const tieneFeedbackMentor = Object.keys(retroObj).length > 0;
          const tieneFeedbackPedag = Boolean((q.retroalimentacion_general || '').trim()) || (Array.isArray(q.preguntas) && q.preguntas.some(p => Boolean((p.retroalimentacion || '').trim())));
          const maxInt = Math.max(1, Number(q.max_intentos || 1));
          const intUsados = Math.max(0, Number(q.intentos_usados !== undefined ? q.intentos_usados : (completado ? 1 : 0)));
          const intRestantes = Math.max(0, maxInt - intUsados);
          const bloqueadoIntentos = Boolean(q.bloqueado_intentos || intUsados >= maxInt);
          return `
            <div class="corp-card p-5 flex flex-col justify-between hover:shadow-md transition-shadow border ${completado ? 'border-cyan-200 dark:border-[#1C1C22]' : 'border-slate-200 dark:border-[#1C1C22]'}">
              <div class="space-y-2.5">
                <div class="flex items-center justify-between gap-2 flex-wrap">
                  <span class="px-2.5 py-0.5 rounded text-[10px] font-extrabold uppercase bg-[#F8FAFC] dark:bg-[#121318] border border-[#CBD5E1] dark:border-[#27272A] text-[#0F172A] dark:text-white">
                    ${q.tipo || 'Quiz'}
                  </span>
                  <div class="flex items-center gap-2">
                    <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-[#121318] border border-slate-200 dark:border-[#27272A] text-slate-700 dark:text-slate-200">
                      Intentos: ${intUsados}/${maxInt}
                    </span>
                    <span class="text-[10px] text-slate-400 font-semibold flex items-center gap-1">
                      <i data-lucide="clock" class="w-3 h-3"></i>
                      <span>${q.duracion_minutos || 15} min</span>
                    </span>
                  </div>
                </div>

                <h3 class="text-sm font-bold text-[#0a192f] dark:text-white leading-snug">${escapeHtml(q.titulo)}</h3>
                <p class="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">${escapeHtml(q.descripcion || 'Evaluación asignada por tu tutor docente.')}</p>

                <div class="p-2.5 rounded-xl bg-slate-50 dark:bg-[#121216] border border-slate-100 dark:border-[#22222A] flex items-center justify-between text-[11px]">
                  <span class="text-slate-500 dark:text-slate-400">Tutor: <strong class="text-slate-700 dark:text-white">${escapeHtml(q.mentor_nombre || 'Docente')}</strong></span>
                  <span class="text-slate-500 dark:text-slate-300 font-bold">${q.preguntas_count || (q.preguntas ? q.preguntas.length : 0)} preguntas</span>
                </div>

                ${completado ? `
                  <div class="p-2.5 rounded-xl bg-slate-50 dark:bg-[#121216] border border-slate-200 dark:border-[#22222A] flex items-center justify-between text-xs font-bold text-[#0a192f] dark:text-white">
                    <span>Tu Nota: ${calif}%</span>
                    <span class="${aprobado ? 'text-emerald-600 dark:text-sky-400' : 'text-slate-600 dark:text-slate-300'}">${aprobado ? '✓ Aprobado' : 'En Revisión'}</span>
                  </div>
                ` : ''}
                ${tieneFeedbackMentor ? `
                  <div class="px-2.5 py-1.5 rounded-lg bg-sky-50 dark:bg-[#061A33] border border-sky-200 dark:border-[#0EA5E9] text-[11px] font-bold text-sky-800 dark:text-sky-300">
                    💬 Tu mentor dejó retroalimentación escrita
                  </div>
                ` : ''}
              </div>

              <div class="pt-3 border-t border-slate-100 dark:border-[#1C1C22] mt-3 space-y-2">
                ${completado ? `
                  <button type="button" onclick="abrirModalVerFeedbackQuizAprendiz(${q.id})" class="btn-admin-blanco w-full py-2 rounded-xl bg-white hover:bg-[#EFF6FF] text-[#0F172A] hover:text-[#0284C7] border border-[#CBD5E1] dark:bg-[#0D0E12] dark:hover:bg-[#061A33] dark:text-white dark:border-[#1E2028] dark:hover:border-[#0EA5E9] text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer">
                    <i data-lucide="message-square-text" class="w-3.5 h-3.5"></i>
                    <span>${(tieneFeedbackMentor || tieneFeedbackPedag) ? 'Ver Resultados & Retroalimentación' : 'Ver Resultados'}</span>
                  </button>
                ` : ''}
                ${bloqueadoIntentos ? `
                  <div class="w-full py-2 px-3 rounded-xl bg-slate-100 dark:bg-[#121318] border border-slate-200 dark:border-[#27272A] text-slate-600 dark:text-slate-300 text-[11px] font-bold text-center flex items-center justify-center gap-1.5">
                    <i data-lucide="lock" class="w-3.5 h-3.5"></i>
                    <span>Límite de intentos alcanzado (${intUsados}/${maxInt}) · Nota definitiva</span>
                  </div>
                ` : `
                  <button onclick="abrirModalResolverQuiz(${q.id})" class="btn-admin-blanco w-full py-2 rounded-xl bg-white hover:bg-[#EFF6FF] text-[#0F172A] hover:text-[#0284C7] border border-[#CBD5E1] hover:border-[#0284C7] dark:bg-[#0D0E12] dark:hover:bg-[#061A33] dark:border-[#1E2028] dark:hover:border-[#0EA5E9] dark:text-white text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer">
                    <i data-lucide="${completado ? 'rotate-ccw' : 'play-circle'}" class="w-4 h-4"></i>
                    <span>${completado ? `Nuevo Intento (${intRestantes} restante${intRestantes === 1 ? '' : 's'})` : `Comenzar Quiz (Intento 1 de ${maxInt})`}</span>
                  </button>
                `}
              </div>
            </div>
          `;
        }).join('');
      }
    }

    // Renderizar Compañeros de Grupo & Ranking de Avance (PRIVACIDAD: CERO notas de quizzes de compañeros)
    renderizarRankingCompanerosAprendiz(json.companeros_ranking || []);

    refrescarIconos();
    if (typeof cargarNivelesVideojuegoResumen === 'function') {
      cargarNivelesVideojuegoResumen();
    }
  } catch (e) {
    console.error('Error cargando cursos del aprendiz:', e);
  }
}

function toggleColeccionAprendiz(coleccionId) {
  const idNum = Number(coleccionId);
  const cuerpo = document.getElementById(`cuerpo-coleccion-aprendiz-${idNum}`);
  const icono = document.getElementById(`ico-coleccion-aprendiz-${idNum}`);
  if (!cuerpo) return;
  if (!window._coleccionesAprendizAbiertas) window._coleccionesAprendizAbiertas = new Set();
  const ahoraOculto = cuerpo.classList.toggle('hidden');
  if (ahoraOculto) {
    window._coleccionesAprendizAbiertas.delete(idNum);
  } else {
    window._coleccionesAprendizAbiertas.add(idNum);
  }
  if (icono) {
    icono.style.transform = ahoraOculto ? 'rotate(0deg)' : 'rotate(180deg)';
  }
  refrescarIconos();
}
window.toggleColeccionAprendiz = toggleColeccionAprendiz;

function toggleAcordeonModuloCert(coleccionId, moduloNum) {
  const panel = document.getElementById(`acordeon-mod-${coleccionId}-${moduloNum}`);
  const icono = document.getElementById(`ico-acordeon-mod-${coleccionId}-${moduloNum}`);
  if (!panel) return;
  const ahoraOculto = panel.classList.toggle('hidden');
  if (icono) {
    icono.style.transform = ahoraOculto ? 'rotate(0deg)' : 'rotate(180deg)';
  }
}
window.toggleAcordeonModuloCert = toggleAcordeonModuloCert;

async function subirCertificadoModuloPDF(event, coleccionId, moduloNum, origen = 'aprendiz') {
  const archivo = event.target?.files?.[0];
  if (!archivo || !currentUser) return;

  const nombre = String(archivo.name || '');
  if (!nombre.toLowerCase().endsWith('.pdf') || (archivo.type && archivo.type !== 'application/pdf')) {
    mostrarToast('Solo se permiten certificados en formato PDF (.pdf).', 'advertencia');
    if (event.target) event.target.value = '';
    return;
  }
  if (archivo.size > 8 * 1024 * 1024) {
    mostrarToast('El certificado PDF no puede superar los 8 MB.', 'advertencia');
    if (event.target) event.target.value = '';
    return;
  }

  const reader = new FileReader();
  reader.onload = async function(e) {
    try {
      mostrarToast(`Subiendo certificado PDF del Módulo ${moduloNum}...`, 'info');
      const res = await fetch(`${API_BASE}/api/aprendiz/modulos/subir-certificado`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          usuario_id: currentUser.id,
          coleccion_id: coleccionId,
          modulo_numero: moduloNum,
          archivo_pdf_nombre: nombre,
          archivo_pdf_data: e.target.result
        })
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.detail || 'Error al subir certificado PDF');

      mostrarToast(json.mensaje || `✓ Certificado PDF del Módulo ${moduloNum} guardado (${json.porcentaje_avance}%).`, 'exito');
      if (origen === 'mentor' || currentUser.rol === 'Mentor') {
        if (typeof cargarCapacitacionesMentor === 'function') await cargarCapacitacionesMentor(currentUser.id);
      } else {
        await cargarCursosAprendiz();
        if (typeof cargarMetricasPrivadasAprendiz === 'function' && document.getElementById('contenedor-metricas-aprendiz-privadas') && !document.getElementById('contenedor-metricas-aprendiz-privadas').classList.contains('hidden')) {
          cargarMetricasPrivadasAprendiz();
        }
      }
    } catch (err) {
      mostrarToast(err.message, 'error');
    } finally {
      if (event.target) event.target.value = '';
    }
  };
  reader.readAsDataURL(archivo);
}
window.subirCertificadoModuloPDF = subirCertificadoModuloPDF;

async function validarCertificadoModuloUI(certId, usuarioId, origen = 'expediente') {
  if (!currentUser) return;
  try {
    const res = await fetch(`${API_BASE}/api/modulos/certificado/${certId}/validar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        validador_id: currentUser.id,
        validador_nombre: currentUser.nombre || currentUser.rol || 'Mentor',
        estado_validacion: 'Validado'
      })
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.detail || 'Error validando certificado');

    mostrarToast(json.mensaje || '✓ Certificado validado exitosamente.', 'exito');
    if (typeof abrirExpedienteUsuario === 'function') {
      abrirExpedienteUsuario(usuarioId);
    }
    if (typeof cargarProgresoAlumnosMentor === 'function' && currentUser.rol === 'Mentor') {
      cargarProgresoAlumnosMentor();
    }
    if (typeof cargarVistaAdminConvenio === 'function' && currentUser.rol === 'Administrador') {
      cargarVistaAdminConvenio();
    }
  } catch (err) {
    mostrarToast(err.message, 'error');
  }
}
window.validarCertificadoModuloUI = validarCertificadoModuloUI;

// =====================================================================
// JUGADOR INTERACTIVO DE QUIZZES (APRENDICES)
// =====================================================================
let currentQuizActive = null;
let currentQuizPreguntas = [];
let currentQuizIndex = 0;
let currentQuizRespuestas = {};
let quizTimerInterval = null;
let quizSecondsElapsed = 0;

let mentorQuizzesAsignadosActuales = [];

function abrirModalResolverQuiz(quizId) {
  const quiz = (aprendizQuizzesActuales || []).find(q => Number(q.id) === Number(quizId))
    || (mentorQuizzesAsignadosActuales || []).find(q => Number(q.id) === Number(quizId));
  if (!quiz) {
    mostrarToast('No se encontró información del quiz seleccionado.', 'error');
    return;
  }

  const maxInt = Math.max(1, Number(quiz.max_intentos || 1));
  const intUsados = Math.max(0, Number(quiz.intentos_usados !== undefined ? quiz.intentos_usados : (quiz.completado ? 1 : 0)));
  if (quiz.bloqueado_intentos || intUsados >= maxInt) {
    mostrarToast(`Has alcanzado el límite máximo de ${maxInt} intento(s). Tu calificación definitiva ya quedó registrada.`, 'advertencia');
    return;
  }

  currentQuizActive = quiz;
  let preguntas = [];
  try {
    preguntas = Array.isArray(quiz.preguntas) ? quiz.preguntas : JSON.parse(quiz.preguntas_json || '[]');
  } catch (e) {
    preguntas = [];
  }

  if (preguntas.length === 0) {
    mostrarToast('Este quiz aún no tiene preguntas configuradas.', 'advertencia');
    return;
  }

  currentQuizPreguntas = preguntas;
  currentQuizIndex = 0;
  currentQuizRespuestas = {};
  quizSecondsElapsed = 0;

  // Resetear vistas
  const elTipo = document.getElementById('player-quiz-tipo');
  const elTit = document.getElementById('player-quiz-titulo');
  const elIntento = document.getElementById('player-quiz-intento-badge');
  const elFbCont = document.getElementById('player-quiz-feedback-container');
  if (elTipo) elTipo.innerText = quiz.tipo || 'Quiz';
  if (elTit) elTit.innerText = quiz.titulo;
  if (elIntento) elIntento.innerText = `Intento ${intUsados + 1} de ${maxInt}`;
  if (elFbCont) {
    elFbCont.innerHTML = '';
    elFbCont.classList.add('hidden');
  }

  const elCuerpo = document.getElementById('player-quiz-cuerpo');
  const elFooter = document.getElementById('player-quiz-footer');
  const elRes = document.getElementById('player-quiz-resultados');
  if (elCuerpo) elCuerpo.classList.remove('hidden');
  if (elFooter) elFooter.classList.remove('hidden');
  if (elRes) elRes.classList.add('hidden');

  // Iniciar Cronómetro
  if (quizTimerInterval) clearInterval(quizTimerInterval);
  quizTimerInterval = setInterval(() => {
    quizSecondsElapsed++;
    const mins = String(Math.floor(quizSecondsElapsed / 60)).padStart(2, '0');
    const secs = String(quizSecondsElapsed % 60).padStart(2, '0');
    const timerEl = document.getElementById('player-quiz-timer-text');
    if (timerEl) timerEl.innerText = `${mins}:${secs}`;
  }, 1000);

  renderizarPreguntaPlayerQuiz();
  const modal = document.getElementById('modal-resolver-quiz');
  if (modal) modal.classList.remove('hidden');
  refrescarIconos();
}

function renderizarPreguntaPlayerQuiz() {
  if (currentQuizPreguntas.length === 0) return;
  const total = currentQuizPreguntas.length;
  const p = currentQuizPreguntas[currentQuizIndex];

  const indEl = document.getElementById('player-quiz-indicador-pregunta');
  if (indEl) indEl.innerText = `Pregunta ${currentQuizIndex + 1} de ${total}`;

  const pct = Math.round(((currentQuizIndex + 1) / total) * 100);
  const barEl = document.getElementById('player-quiz-progress-bar');
  if (barEl) barEl.style.width = `${pct}%`;

  const txtEl = document.getElementById('player-quiz-pregunta-texto');
  if (txtEl) txtEl.innerText = p.pregunta;

  const respuestaSeleccionada = currentQuizRespuestas[currentQuizIndex];
  const container = document.getElementById('player-quiz-opciones-container');

  const letras = ['A', 'B', 'C', 'D'];
  if (container) {
    container.innerHTML = (p.opciones || []).map((opt, idx) => {
      const isSelected = (respuestaSeleccionada === idx);
      return `
        <div onclick="seleccionarOpcionPlayerQuiz(${idx})" class="quiz-opcion-item ${isSelected ? 'quiz-opcion-seleccionada bg-cyan-50 border-cyan-500 text-cyan-950 shadow-sm ring-1 ring-cyan-400 dark:bg-[#061A33] dark:border-[#0EA5E9] dark:text-[#FFFFFF] dark:ring-[#0EA5E9]/40' : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 dark:bg-[#121216] dark:border-[#22222A] dark:text-[#E4E4E7] dark:hover:bg-[#18181F] dark:hover:border-[#38BDF8]/50'} p-3 rounded-xl border text-xs font-semibold cursor-pointer transition-all flex items-center justify-between">
          <div class="flex items-center gap-3">
            <span class="w-6 h-6 rounded-lg flex items-center justify-center font-bold text-xs ${isSelected ? 'bg-cyan-600 text-white dark:bg-[#0EA5E9] dark:text-[#050507]' : 'bg-slate-100 text-slate-600 dark:bg-[#1C1C24] dark:text-[#A1A1AA]'}">
              ${letras[idx] || (idx + 1)}
            </span>
            <span class="text-xs">${opt}</span>
          </div>
          <div class="w-4 h-4 rounded-full border flex items-center justify-center ${isSelected ? 'border-cyan-600 bg-cyan-600 text-white dark:border-[#0EA5E9] dark:bg-[#0EA5E9] dark:text-[#050507]' : 'border-slate-300 dark:border-[#3F3F46]'}">
            ${isSelected ? '<i data-lucide="check" class="w-2.5 h-2.5"></i>' : ''}
          </div>
        </div>
      `;
    }).join('');
  }

  const btnAnt = document.getElementById('btn-quiz-anterior');
  const btnSig = document.getElementById('btn-quiz-siguiente');
  const btnFin = document.getElementById('btn-quiz-finalizar');

  if (btnAnt) btnAnt.disabled = (currentQuizIndex === 0);

  if (currentQuizIndex === total - 1) {
    if (btnSig) btnSig.classList.add('hidden');
    if (btnFin) btnFin.classList.remove('hidden');
  } else {
    if (btnSig) btnSig.classList.remove('hidden');
    if (btnFin) btnFin.classList.add('hidden');
  }

  refrescarIconos();
}

function seleccionarOpcionPlayerQuiz(opcionIdx) {
  currentQuizRespuestas[currentQuizIndex] = opcionIdx;
  renderizarPreguntaPlayerQuiz();
}

function navegarPreguntaQuiz(delta) {
  if (delta > 0 && currentQuizRespuestas[currentQuizIndex] === undefined) {
    return mostrarToast('Por favor selecciona una respuesta para avanzar.', 'advertencia');
  }
  const nuevoIdx = currentQuizIndex + delta;
  if (nuevoIdx >= 0 && nuevoIdx < currentQuizPreguntas.length) {
    currentQuizIndex = nuevoIdx;
    renderizarPreguntaPlayerQuiz();
  }
}

async function enviarRespuestasQuiz() {
  if (currentQuizRespuestas[currentQuizIndex] === undefined) {
    return mostrarToast('Por favor selecciona tu respuesta final.', 'advertencia');
  }

  if (quizTimerInterval) {
    clearInterval(quizTimerInterval);
    quizTimerInterval = null;
  }

  // Enviar a backend
  const respuestasArray = [];
  for (let i = 0; i < currentQuizPreguntas.length; i++) {
    respuestasArray.push(currentQuizRespuestas[i] !== undefined ? currentQuizRespuestas[i] : -1);
  }

  try {
    const res = await fetch(`${API_BASE}/api/quizzes/${currentQuizActive.id}/responder`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        aprendiz_id: currentUser.id,
        respuestas: respuestasArray,
        tiempo_segundos: quizSecondsElapsed
      })
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.detail || 'Error al calificar quiz');

    const calif = Math.round(json.calificacion || 0);
    const aprobado = json.aprobado;

    // Mostrar pantalla de resultados
    document.getElementById('player-quiz-cuerpo')?.classList.add('hidden');
    document.getElementById('player-quiz-footer')?.classList.add('hidden');
    document.getElementById('player-quiz-resultados')?.classList.remove('hidden');

    const resCalif = document.getElementById('player-quiz-res-calif');
    const resTiempo = document.getElementById('player-quiz-res-tiempo');
    const resRacha = document.getElementById('player-quiz-res-racha');

    if (resCalif) resCalif.innerText = `${calif}%`;
    const minsDed = Math.max(1, Math.round(quizSecondsElapsed / 60));
    if (resTiempo) resTiempo.innerText = `${minsDed} min`;
    if (resRacha) resRacha.innerText = `🔥 ${json.racha_semanas || 5} sem`;

    const iconRes = document.getElementById('player-quiz-icono-resultado');
    const titleRes = document.getElementById('player-quiz-resultado-titulo');
    const subRes = document.getElementById('player-quiz-resultado-subtitulo');

    if (aprobado) {
      if (iconRes) {
        iconRes.className = 'w-20 h-20 rounded-full mx-auto flex items-center justify-center text-4xl shadow-xl bg-emerald-100 text-emerald-600';
        iconRes.innerText = '🏆';
      }
      if (titleRes) titleRes.innerText = '¡Felicitaciones, Has Aprobado!';
      if (subRes) subRes.innerText = `Obtuviste ${calif}%. Tu racha y tiempo de dedicación han sido incrementados.`;
    } else {
      if (iconRes) {
        iconRes.className = 'w-20 h-20 rounded-full mx-auto flex items-center justify-center text-4xl shadow-xl bg-amber-100 text-amber-600';
        iconRes.innerText = '📚';
      }
      if (titleRes) titleRes.innerText = 'Buen Intento';
      if (subRes) subRes.innerText = `Obtuviste ${calif}%. Puedes repasar los temas y presentar nuevamente el cuestionario.`;
    }

    const resIntEl = document.getElementById('player-quiz-resultado-intentos');
    if (resIntEl && json.max_intentos) {
      const usadosRes = Number(json.intentos_usados || 1);
      const maxRes = Number(json.max_intentos || 1);
      const restRes = Math.max(0, maxRes - usadosRes);
      resIntEl.innerText = restRes === 0
        ? `Intento ${usadosRes} de ${maxRes} · Calificación definitiva registrada.`
        : `Intento ${usadosRes} de ${maxRes} · Te queda${restRes === 1 ? '' : 'n'} ${restRes} intento${restRes === 1 ? '' : 's'}.`;
    }

    // Renderizado condicional de retroalimentación pedagógica: CERO ruido visual si el creador la dejó vacía
    const fbCont = document.getElementById('player-quiz-feedback-container');
    if (fbCont) {
      const retroGen = String(json.retroalimentacion_general || '').trim();
      const pregsConRetro = (Array.isArray(json.detalle_preguntas) ? json.detalle_preguntas : [])
        .filter(dp => String(dp.retroalimentacion || '').trim().length > 0);
      if (retroGen || pregsConRetro.length > 0) {
        let htmlFb = '';
        if (retroGen) {
          htmlFb += `
            <div class="p-3.5 rounded-xl bg-sky-50/70 dark:bg-[#061A33] border border-sky-200 dark:border-[#0EA5E9] text-xs text-[#0F172A] dark:text-white">
              <span class="block text-[10px] font-extrabold uppercase tracking-wider text-sky-700 dark:text-sky-400 mb-1">Retroalimentación Pedagógica General</span>
              <p class="leading-relaxed">${escapeHtml(retroGen)}</p>
            </div>
          `;
        }
        pregsConRetro.forEach(dp => {
          htmlFb += `
            <div class="p-3 rounded-xl bg-slate-50 dark:bg-[#121216] border border-slate-200 dark:border-[#22222A] text-xs space-y-1">
              <p class="font-bold text-[#0F172A] dark:text-white">${(dp.indice || 0) + 1}. ${escapeHtml(dp.pregunta || '')}</p>
              <p class="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">${escapeHtml(dp.retroalimentacion)}</p>
            </div>
          `;
        });
        fbCont.innerHTML = htmlFb;
        fbCont.classList.remove('hidden');
      } else {
        fbCont.innerHTML = '';
        fbCont.classList.add('hidden');
      }
    }

    if (currentUser) {
      currentUser.racha_semanas = json.racha_semanas;
      if (currentUser.rol === 'Mentor' && typeof cargarQuizzesAsignadosAlMentor === 'function') {
        cargarQuizzesAsignadosAlMentor();
      } else if ((currentUser.rol === 'Aprendiz' || currentUser.rol === 'Estudiante') && typeof cargarCursosAprendiz === 'function') {
        cargarCursosAprendiz();
      }
    }

    refrescarIconos();
  } catch (err) {
    console.error(err);
    mostrarToast(err.message, 'error');
  }
}

// =====================================================================
// CREADOR DE QUIZZES Y GESTIÓN DE MENTOR
// =====================================================================
let quizBuilderPreguntas = [];

function abrirModalCrearQuizMentor() {
  const inTit = document.getElementById('quiz-input-titulo');
  const inDesc = document.getElementById('quiz-input-descripcion');
  const inDur = document.getElementById('quiz-input-duracion');
  const inTipo = document.getElementById('quiz-input-tipo');
  const inDest = document.getElementById('quiz-input-destinatario-rol');
  const wrapCol = document.getElementById('wrap-quiz-coleccion-admin');
  const subModal = document.getElementById('subtitulo-modal-crear-quiz');
  const lblBtn = document.getElementById('lbl-submit-crear-quiz');

  if (inTit) inTit.value = '';
  if (inDesc) inDesc.value = '';
  if (inDur) inDur.value = '20';
  if (inTipo) inTipo.value = 'Quiz';
  if (inDest) inDest.value = 'Aprendiz';
  const inMaxIntM = document.getElementById('quiz-input-max-intentos');
  const inRetroGenM = document.getElementById('quiz-input-retro-general');
  if (inMaxIntM) inMaxIntM.value = '1';
  if (inRetroGenM) inRetroGenM.value = '';
  if (wrapCol) wrapCol.classList.add('hidden');
  if (subModal) subModal.innerText = 'Crea preguntas interactivas para evaluar el aprendizaje de tus estudiantes';
  if (lblBtn) lblBtn.innerText = 'Publicar Quiz para Aprendices';

  // Iniciar con 2 preguntas de ejemplo
  quizBuilderPreguntas = [
    {
      id: 1,
      pregunta: '¿Cuál es uno de los principios fundamentales de la computación en la nube?',
      opciones: ['Alta disponibilidad y escalabilidad bajo demanda', 'Almacenamiento exclusivo en discos locales', 'Conexión obligatoria por cable serial', 'Ausencia de copias de seguridad'],
      correcta: 0,
      retroalimentacion: ''
    },
    {
      id: 2,
      pregunta: '¿Qué componente asegura la privacidad de los datos en tránsito?',
      opciones: ['Protocolo HTTP sin cifrado', 'Protocolo HTTPS / TLS con certificados digitales', 'Impresión de logs en texto claro', 'Desactivación de contraseñas'],
      correcta: 1,
      retroalimentacion: ''
    }
  ];

  renderizarPreguntasQuizBuilder();
  const modal = document.getElementById('modal-crear-quiz-mentor');
  if (modal) modal.classList.remove('hidden');
  refrescarIconos();
}

async function abrirModalCrearQuizParaMentores() {
  const inTit = document.getElementById('quiz-input-titulo');
  const inDesc = document.getElementById('quiz-input-descripcion');
  const inDur = document.getElementById('quiz-input-duracion');
  const inTipo = document.getElementById('quiz-input-tipo');
  const inDest = document.getElementById('quiz-input-destinatario-rol');
  const wrapCol = document.getElementById('wrap-quiz-coleccion-admin');
  const selCol = document.getElementById('quiz-input-coleccion');
  const subModal = document.getElementById('subtitulo-modal-crear-quiz');
  const lblBtn = document.getElementById('lbl-submit-crear-quiz');

  if (inTit) inTit.value = '';
  if (inDesc) inDesc.value = '';
  if (inDur) inDur.value = '20';
  if (inTipo) inTipo.value = 'Evaluación';
  if (inDest) inDest.value = 'Mentor';
  const inMaxIntA = document.getElementById('quiz-input-max-intentos');
  const inRetroGenA = document.getElementById('quiz-input-retro-general');
  if (inMaxIntA) inMaxIntA.value = '1';
  if (inRetroGenA) inRetroGenA.value = '';
  if (wrapCol) wrapCol.classList.remove('hidden');
  if (subModal) subModal.innerText = 'Evalúa el dominio de tus mentores sobre las colecciones de Microsoft asignadas';
  if (lblBtn) lblBtn.innerText = 'Publicar Quiz para Mentores';

  if (selCol) {
    let cols = (adminConvenioData?.colecciones_recibidas && adminConvenioData.colecciones_recibidas.length > 0)
      ? adminConvenioData.colecciones_recibidas
      : [];
    if (cols.length === 0) {
      try {
        const orgId = _analiticaOrgActiva || currentUser?.organizacion_id || '';
        const q = orgId ? `?organizacion_id=${encodeURIComponent(orgId)}` : '';
        const r = await fetch(`${API_BASE}/api/material/catalogo${q}`);
        const j = await r.json();
        cols = Array.isArray(j.data) ? j.data : [];
      } catch (_) {}
    }
    selCol.innerHTML = '<option value="Colección Microsoft">Colección Microsoft (General)</option>' +
      cols.map(c => `<option value="${escapeHtml(c.titulo || 'Colección Microsoft')}">${escapeHtml(c.titulo || 'Colección Microsoft')}</option>`).join('');
  }

  quizBuilderPreguntas = [
    {
      id: 1,
      pregunta: '¿Qué servicio de Microsoft Azure permite gestionar identidad y acceso de forma centralizada?',
      opciones: ['Microsoft Entra ID (Azure AD)', 'Bloc de notas local', 'Paint 3D', 'Visor de eventos local'],
      correcta: 0,
      retroalimentacion: ''
    },
    {
      id: 2,
      pregunta: '¿Cuál es una buena práctica al acompañar a aprendices en rutas de Microsoft Learn?',
      opciones: ['Revisar el avance por módulos y dar retroalimentación oportuna', 'Omitir los ejercicios prácticos', 'No evaluar los conocimientos adquiridos', 'Compartir contraseñas entre usuarios'],
      correcta: 0,
      retroalimentacion: ''
    }
  ];

  renderizarPreguntasQuizBuilder();
  const modal = document.getElementById('modal-crear-quiz-mentor');
  if (modal) modal.classList.remove('hidden');
  refrescarIconos();
}

function agregarPreguntaQuizBuilder() {
  const nuevoId = Date.now();
  quizBuilderPreguntas.push({
    id: nuevoId,
    pregunta: '',
    opciones: ['', '', '', ''],
    correcta: 0,
    retroalimentacion: ''
  });
  renderizarPreguntasQuizBuilder();
}

function eliminarPreguntaQuizBuilder(id) {
  if (quizBuilderPreguntas.length <= 1) {
    return mostrarToast('El quiz debe tener al menos una pregunta.', 'advertencia');
  }
  quizBuilderPreguntas = quizBuilderPreguntas.filter(p => p.id !== id);
  renderizarPreguntasQuizBuilder();
}

function renderizarPreguntasQuizBuilder() {
  const container = document.getElementById('contenedor-preguntas-builder');
  const contador = document.getElementById('contador-preguntas-quiz');
  if (!container) return;

  if (contador) contador.innerText = quizBuilderPreguntas.length;

  container.innerHTML = quizBuilderPreguntas.map((p, idx) => `
    <div class="quiz-builder-card p-4 rounded-xl border border-slate-200 dark:border-[#1E2028] bg-slate-50/70 dark:bg-[#0D0E12] space-y-3">
      <div class="flex items-center justify-between">
        <span class="text-xs font-bold text-purple-900 dark:text-purple-300">Pregunta ${idx + 1}</span>
        <button type="button" onclick="eliminarPreguntaQuizBuilder(${p.id})" class="text-rose-500 hover:text-rose-700 text-xs font-semibold flex items-center gap-1 cursor-pointer">
          <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
          <span>Eliminar</span>
        </button>
      </div>

      <div>
        <label class="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">Enunciado de la Pregunta:</label>
        <input type="text" value="${escapeHtml(p.pregunta)}" oninput="actualizarEnunciadoBuilder(${idx}, this.value)" placeholder="Escribe el enunciado de la pregunta..." required class="corp-input w-full px-3 py-1.5 rounded-xl text-xs font-medium bg-white dark:bg-[#121216]">
      </div>

      <div class="space-y-1.5">
        <label class="block text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Opciones (Selecciona la opción correcta):</label>
        ${[0, 1, 2, 3].map(optIdx => `
          <div class="flex items-center gap-2">
            <input type="radio" name="correcta_p_${p.id}" value="${optIdx}" ${p.correcta === optIdx ? 'checked' : ''} onchange="actualizarCorrectaBuilder(${idx}, ${optIdx})" class="text-purple-600 focus:ring-purple-500" title="Marcar como respuesta correcta">
            <span class="text-xs font-mono font-bold text-slate-400 w-4">${['A', 'B', 'C', 'D'][optIdx]}</span>
            <input type="text" value="${escapeHtml(p.opciones[optIdx] || '')}" oninput="actualizarOpcionBuilder(${idx}, ${optIdx}, this.value)" placeholder="Opción ${['A', 'B', 'C', 'D'][optIdx]}" required class="corp-input flex-1 px-3 py-1.5 rounded-xl text-xs bg-white dark:bg-[#121216]">
          </div>
        `).join('')}
      </div>

      <div>
        <label class="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">Retroalimentación / Explicación pedagógica (Opcional):</label>
        <input type="text" value="${escapeHtml(p.retroalimentacion || '')}" oninput="actualizarRetroPreguntaBuilder(${idx}, this.value)" placeholder="Opcional: explica por qué es correcta esta respuesta (si se deja vacío, no se mostrará nada)..." class="corp-input w-full px-3 py-1.5 rounded-xl text-xs bg-white dark:bg-[#121216]">
      </div>
    </div>
  `).join('');

  refrescarIconos();
}

function actualizarEnunciadoBuilder(idx, val) {
  if (quizBuilderPreguntas[idx]) quizBuilderPreguntas[idx].pregunta = val;
}

function actualizarOpcionBuilder(pIdx, optIdx, val) {
  if (quizBuilderPreguntas[pIdx]) quizBuilderPreguntas[pIdx].opciones[optIdx] = val;
}

function actualizarCorrectaBuilder(pIdx, optIdx) {
  if (quizBuilderPreguntas[pIdx]) quizBuilderPreguntas[pIdx].correcta = optIdx;
}

function actualizarRetroPreguntaBuilder(idx, val) {
  if (quizBuilderPreguntas[idx]) quizBuilderPreguntas[idx].retroalimentacion = val;
}

async function guardarQuizMentor(event) {
  event.preventDefault();
  if (!currentUser) return;

  const titulo = document.getElementById('quiz-input-titulo').value.trim();
  const tipo = document.getElementById('quiz-input-tipo').value;
  const descripcion = document.getElementById('quiz-input-descripcion').value.trim();
  const duracion = parseInt(document.getElementById('quiz-input-duracion').value) || 20;
  const max_intentos = Math.max(1, parseInt(document.getElementById('quiz-input-max-intentos')?.value || '1', 10) || 1);
  const retroalimentacion_general = (document.getElementById('quiz-input-retro-general')?.value || '').trim();

  for (let i = 0; i < quizBuilderPreguntas.length; i++) {
    const p = quizBuilderPreguntas[i];
    if (!p.pregunta.trim()) {
      return mostrarToast(`Ingresa el enunciado para la Pregunta ${i + 1}.`, 'advertencia');
    }
    for (let j = 0; j < 4; j++) {
      if (!p.opciones[j] || !p.opciones[j].trim()) {
        return mostrarToast(`Completa las 4 opciones de la Pregunta ${i + 1}.`, 'advertencia');
      }
    }
  }

  const payloadPreguntas = quizBuilderPreguntas.map(p => {
    const item = {
      pregunta: p.pregunta.trim(),
      opciones: p.opciones.map(o => o.trim()),
      correcta: p.correcta
    };
    const retroLim = String(p.retroalimentacion || '').trim();
    if (retroLim) item.retroalimentacion = retroLim;
    return item;
  });

  const destinatario_rol = document.getElementById('quiz-input-destinatario-rol')?.value || (currentUser.rol === 'Administrador' ? 'Mentor' : 'Aprendiz');
  const coleccion_titulo = destinatario_rol === 'Mentor' ? (document.getElementById('quiz-input-coleccion')?.value || 'Colección Microsoft') : null;
  const orgIdTarget = (destinatario_rol === 'Mentor' && _analiticaOrgActiva > 0) ? _analiticaOrgActiva : currentUser.organizacion_id;

  try {
    const res = await fetch(`${API_BASE}/api/quizzes/crear`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mentor_id: currentUser.id,
        organizacion_id: orgIdTarget,
        titulo,
        tipo,
        descripcion,
        duracion_minutos: duracion,
        max_intentos,
        retroalimentacion_general,
        preguntas: payloadPreguntas,
        destinatario_rol,
        coleccion_titulo
      })
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.detail || 'Error al guardar quiz');

    mostrarToast(json.mensaje || `¡${tipo} '${titulo}' publicado exitosamente!`, 'exito');
    cerrarModal('modal-crear-quiz-mentor');
    if (destinatario_rol === 'Mentor') {
      if (typeof cargarQuizzesParaMentoresAdmin === 'function') cargarQuizzesParaMentoresAdmin(orgIdTarget);
    } else {
      cargarQuizzesMentor();
      if (typeof cargarProgresoAlumnosMentor === 'function') cargarProgresoAlumnosMentor();
    }
  } catch (err) {
    console.error(err);
    mostrarToast(err.message, 'error');
  }
}

async function cargarQuizzesMentor() {
  if (!currentUser) return;
  const grid = document.getElementById('grid-mentor-quizzes');
  if (!grid) return;

  try {
    const res = await fetch(`${API_BASE}/api/quizzes/listar?mentor_id=${currentUser.id}`);
    const json = await res.json();
    const quizzes = json.data || [];

    if (quizzes.length === 0) {
      grid.innerHTML = `
        <div class="col-span-full p-6 text-center text-slate-400 text-xs border border-dashed border-slate-200 rounded-xl bg-slate-50/50">
          <p class="font-bold text-slate-600">Aún no has creado Quizzes o Evaluaciones para tu clase.</p>
          <p class="text-[11px] text-slate-400 mt-1">Haz clic en '+ Crear Quiz / Evaluación' para publicar tu primer cuestionario evaluativo.</p>
        </div>
      `;
      return;
    }

    grid.innerHTML = quizzes.map(q => `
      <div class="p-4 rounded-xl border border-slate-200 bg-white shadow-2xs hover:shadow-md transition-all space-y-3">
        <div class="flex items-center justify-between">
          <span class="px-2 py-0.5 rounded text-[10px] font-black uppercase bg-purple-100 text-purple-800">
            ${q.tipo || 'Quiz'}
          </span>
          <span class="text-[11px] text-slate-400 font-mono">${q.duracion_minutos || 15} min</span>
        </div>
        <div>
          <h4 class="text-xs font-bold text-[#0a192f]">${q.titulo}</h4>
          <p class="text-[11px] text-slate-400 mt-0.5">${q.preguntas_count || 0} preguntas registradas</p>
        </div>
        <div class="p-2 bg-slate-50 rounded-lg flex items-center justify-between text-[11px]">
          <span class="text-slate-500">Alumnos evaluados:</span>
          <span class="font-bold text-purple-900">${q.total_respuestas || 0}</span>
        </div>
        <div class="pt-2 border-t border-slate-100 dark:border-[#1C1C22] flex items-center justify-between gap-2">
          <button type="button" onclick="abrirModalFeedbackQuizMentor(${q.id})" class="px-2.5 py-1.5 rounded-lg bg-[#EFF6FF] hover:bg-sky-100 text-[#0369A1] border border-[#CBD5E1] dark:bg-[#0D0E12] dark:hover:bg-[#061A33] dark:text-white dark:border-[#1E2028] dark:hover:border-[#0EA5E9] text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-all">
            <i data-lucide="message-square-plus" class="w-3.5 h-3.5"></i>
            <span>Revisar & Feedback</span>
          </button>
          <button onclick="eliminarQuizMentor(${q.id}, '${escapeHtml(q.titulo)}')" class="text-xs text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white font-semibold flex items-center gap-1 cursor-pointer">
            <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
            <span>Eliminar</span>
          </button>
        </div>
      </div>
    `).join('');

    if (typeof cargarComparativaMentoresInstitucion === 'function') {
      cargarComparativaMentoresInstitucion();
    }
    refrescarIconos();
  } catch (err) {
    console.error('Error cargando quizzes del mentor:', err);
  }
}

async function eliminarQuizMentor(quizId, titulo) {
  if (!confirm(`¿Deseas eliminar el quiz '${titulo}'?`)) return;
  try {
    const res = await fetch(`${API_BASE}/api/quizzes/${quizId}`, { method: 'DELETE' });
    const json = await res.json();
    if (!res.ok) throw new Error(json.detail || 'Error al eliminar');

    mostrarToast(`Quiz '${titulo}' eliminado.`, 'info');
    cargarQuizzesMentor();
  } catch (err) {
    console.error(err);
    mostrarToast(err.message, 'error');
  }
}

// =====================================================================
// ESTADO Y GESTIÓN DE EVALUACIONES (TESTS INTERACTIVOS)
// =====================================================================
let currentTestCursoId = null;
let currentTestPreguntas = [];
let currentTestIndex = 0;
let currentTestRespuestas = {};
let materialIdAEliminar = null;

async function abrirModalTest(cursoId, cursoTitulo) {
  try {
    mostrarToast('Cargando cuestionario de evaluación...', 'info');
    const res = await fetch(`${API_BASE}/api/material/${cursoId}/test`);
    const json = await res.json();
    if (!res.ok || !json.data) throw new Error('No se pudo cargar el test');

    const testData = json.data;
    currentTestCursoId = cursoId;
    currentTestPreguntas = testData.preguntas || [];
    currentTestIndex = 0;
    currentTestRespuestas = {};

    document.getElementById('test-modal-titulo').innerText = testData.titulo || cursoTitulo;
    document.getElementById('test-modal-desc').innerText = testData.descripcion || 'Responde las preguntas para certificar tu avance.';
    document.getElementById('test-duracion-badge').innerHTML = `<i data-lucide="clock" class="w-3 h-3"></i> ${testData.duracion_minutos || 15} min`;

    // Resetear vistas
    document.getElementById('test-vista-preguntas').classList.remove('hidden');
    document.getElementById('test-vista-resultados').classList.add('hidden');
    document.getElementById('test-footer-navegacion').classList.remove('hidden');
    document.getElementById('test-footer-resultado').classList.add('hidden');

    renderizarPreguntaActual();
    document.getElementById('modal-test-conocimiento').classList.remove('hidden');
    refrescarIconos();
  } catch (err) {
    mostrarToast(err.message, 'error');
  }
}

function renderizarPreguntaActual() {
  if (currentTestPreguntas.length === 0) return;
  const total = currentTestPreguntas.length;
  const p = currentTestPreguntas[currentTestIndex];

  document.getElementById('test-num-actual').innerText = currentTestIndex + 1;
  document.getElementById('test-total-preguntas').innerText = total;

  const pct = Math.round(((currentTestIndex + 1) / total) * 100);
  document.getElementById('test-progress-bar').style.width = `${pct}%`;
  document.getElementById('test-porcentaje-progreso-preguntas').innerText = `${pct}% contestado`;

  document.getElementById('test-enunciado').innerText = p.pregunta;

  const respuestaSeleccionada = currentTestRespuestas[currentTestIndex];
  const listContainer = document.getElementById('test-opciones-list');
  listContainer.innerHTML = p.opciones.map(opt => {
    const isChecked = respuestaSeleccionada === opt.id;
    return `
      <div onclick="seleccionarOpcionTest('${opt.id}')" class="p-3 rounded-xl border text-xs font-semibold cursor-pointer transition-all flex items-center justify-between ${isChecked ? 'bg-cyan-50 border-cyan-500 text-cyan-950 shadow-sm' : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'}">
        <div class="flex items-center space-x-2.5">
          <span class="w-5 h-5 rounded-full flex items-center justify-center font-bold text-[11px] ${isChecked ? 'bg-cyan-600 text-white' : 'bg-slate-100 text-slate-600'}">
            ${opt.id.toUpperCase()}
          </span>
          <span>${opt.texto}</span>
        </div>
        <div class="w-4 h-4 rounded-full border flex items-center justify-center ${isChecked ? 'border-cyan-600 bg-cyan-600 text-white' : 'border-slate-300'}">
          ${isChecked ? '<i data-lucide="check" class="w-2.5 h-2.5"></i>' : ''}
        </div>
      </div>
    `;
  }).join('');

  // Botones de navegación
  const btnAnt = document.getElementById('btn-test-anterior');
  const btnSig = document.getElementById('btn-test-siguiente');
  const btnFin = document.getElementById('btn-test-finalizar');

  btnAnt.disabled = (currentTestIndex === 0);

  if (currentTestIndex === total - 1) {
    btnSig.classList.add('hidden');
    btnFin.classList.remove('hidden');
  } else {
    btnSig.classList.remove('hidden');
    btnFin.classList.add('hidden');
  }

  refrescarIconos();
}

function seleccionarOpcionTest(optId) {
  currentTestRespuestas[currentTestIndex] = optId;
  renderizarPreguntaActual();
}

function avanzarPreguntaTest() {
  if (!currentTestRespuestas[currentTestIndex]) {
    return mostrarToast('Por favor selecciona una opción para continuar.', 'advertencia');
  }
  if (currentTestIndex < currentTestPreguntas.length - 1) {
    currentTestIndex++;
    renderizarPreguntaActual();
  }
}

function retrocederPreguntaTest() {
  if (currentTestIndex > 0) {
    currentTestIndex--;
    renderizarPreguntaActual();
  }
}

async function enviarTestFinalizado() {
  if (!currentTestRespuestas[currentTestIndex]) {
    return mostrarToast('Por favor selecciona una opción para la última pregunta.', 'advertencia');
  }

  const total = currentTestPreguntas.length;
  let correctas = 0;
  currentTestPreguntas.forEach((p, idx) => {
    if (currentTestRespuestas[idx] === p.correcta) {
      correctas++;
    }
  });

  const porcentaje = Math.round((correctas / total) * 100);

  const btnFin = document.getElementById('btn-test-finalizar');
  if (btnFin) {
    btnFin.disabled = true;
    btnFin.innerHTML = `<i data-lucide="loader-2" class="w-4 h-4 animate-spin"></i><span>Guardando...</span>`;
  }

  try {
    const res = await fetch(`${API_BASE}/api/aprendiz/completar-test`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        usuario_id: currentUser.id,
        curso_id: currentTestCursoId,
        respuestas_correctas: correctas,
        total_preguntas: total,
        tiempo_dedicado_minutos: 20
      })
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.detail || 'Error al guardar test');

    // Cambiar a vista de resultados
    document.getElementById('test-vista-preguntas').classList.add('hidden');
    document.getElementById('test-vista-resultados').classList.remove('hidden');
    document.getElementById('test-footer-navegacion').classList.add('hidden');
    document.getElementById('test-footer-resultado').classList.remove('hidden');

    document.getElementById('test-resultado-porcentaje').innerText = `${porcentaje}%`;
    document.getElementById('test-resultado-aciertos').innerText = `${correctas} de ${total} respuestas correctas`;

    if (porcentaje >= 60) {
      document.getElementById('test-resultado-titulo').innerText = '🎉 ¡Felicitaciones! Has Aprobado la Evaluación';
    } else {
      document.getElementById('test-resultado-titulo').innerText = '📝 Evaluación Completada';
    }

    // Renderizar retroalimentación
    const feedbackList = document.getElementById('test-retroalimentacion-list');
    feedbackList.innerHTML = currentTestPreguntas.map((p, idx) => {
      const respUser = currentTestRespuestas[idx];
      const esCorrecta = respUser === p.correcta;
      return `
        <div class="p-3 rounded-xl border ${esCorrecta ? 'bg-emerald-50/70 border-emerald-200' : 'bg-rose-50/70 border-rose-200'}">
          <div class="flex items-center gap-1.5 font-bold mb-1 ${esCorrecta ? 'text-emerald-900' : 'text-rose-900'}">
            <i data-lucide="${esCorrecta ? 'check-circle' : 'x-circle'}" class="w-3.5 h-3.5 flex-shrink-0"></i>
            <span>Pregunta ${idx + 1}: ${p.pregunta}</span>
          </div>
          <p class="text-[11px] ${esCorrecta ? 'text-emerald-800' : 'text-rose-800'} mt-1">
            <strong>Explicación:</strong> ${p.explicacion}
          </p>
        </div>
      `;
    }).join('');

    mostrarToast(`✓ Calificación registrada: ${porcentaje}%. Progreso actualizado.`, 'exito');
    refrescarIconos();
  } catch (err) {
    mostrarToast(err.message, 'error');
  } finally {
    if (btnFin) {
      btnFin.disabled = false;
      btnFin.innerHTML = `<i data-lucide="send" class="w-3.5 h-3.5"></i><span>Calificar Evaluación</span>`;
    }
  }
}

function cerrarTestYActualizar() {
  cerrarModal('modal-test-conocimiento');
  cargarCursosAprendiz();
  cargarMateriales();
}

// =====================================================================
// DETALLE DE PROGRESO Y TESTS DEL APRENDIZ (SUPERADMIN & MENTOR - SOLO LECTURA)
// =====================================================================
async function abrirDetalleProgresoAprendiz(usuarioId) {
  // Unificado con el Modal de Expediente Jerárquico (Métricas + 2 Pestañas + Certificados PDF Desplegables)
  return abrirExpedienteUsuario(usuarioId);
}

async function _abrirDetalleProgresoAprendizLegacy(usuarioId) {
  try {
    mostrarToast('Consultando evaluaciones y cursos del estudiante...', 'info');
    const res = await fetch(`${API_BASE}/api/superadmin/aprendiz/${usuarioId}/desglose-cursos`);
    const json = await res.json();
    if (!res.ok) throw new Error(json.detail || 'Error cargando datos del estudiante');

    const u = json.usuario;
    const cursos = json.cursos || [];
    const quizzes = json.quizzes || [];

    document.getElementById('detalle-apr-nombre').innerText = u.nombre;
    document.getElementById('detalle-apr-correo').innerText = u.correo;
    document.getElementById('detalle-apr-meta').innerText = `${u.organizacion_nombre || 'Institución Base'} · Mentor: ${u.mentor_nombre || 'Sin asignar'}`;
    
    const avatarEl = document.getElementById('detalle-apr-avatar');
    if (avatarEl) {
      if (u.foto_perfil) {
        avatarEl.innerHTML = `<img src="${u.foto_perfil}" alt="${escapeHtml(u.nombre)}" class="w-full h-full object-cover rounded-2xl">`;
      } else {
        avatarEl.innerText = obtenerIniciales(u.nombre);
      }
    }

    document.getElementById('detalle-apr-promedio').innerText = `${json.promedio_general}%`;
    document.getElementById('detalle-apr-cursos-completados').innerText = `${json.cursos_completados} de ${json.total_cursos}`;
    
    const elPromQz = document.getElementById('detalle-apr-promedio-quizzes');
    if (elPromQz) elPromQz.innerText = `${json.promedio_quizzes || 0}%`;
    
    const elQzComp = document.getElementById('detalle-apr-quizzes-aprobados');
    if (elQzComp) elQzComp.innerText = `${json.quizzes_aprobados || 0} de ${json.quizzes_totales || 0}`;

    document.getElementById('detalle-apr-tiempo').innerText = `${json.total_minutos} min`;

    // Renderizar Cursos
    const lista = document.getElementById('detalle-apr-lista-cursos');
    if (cursos.length === 0) {
      lista.innerHTML = `<div class="p-6 text-center text-slate-400 text-xs">No hay cursos registrados para este estudiante.</div>`;
    } else {
      const puedeValidarPdf = currentUser && ['Mentor', 'Administrador', 'Super Administrador'].includes(currentUser.rol);
      lista.innerHTML = cursos.map(c => {
        const avance = Math.round(c.porcentaje_avance || 0);
        const completado = avance >= 80;
        const certsCurso = Array.isArray(c.certificados_modulos) ? c.certificados_modulos : [];
        const certsHtml = certsCurso.length > 0 ? `
          <div class="mt-2.5 pt-2.5 border-t border-slate-200/80 dark:border-[#1E2028] space-y-1.5">
            <span class="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">Certificados PDF por Módulo (${certsCurso.length})</span>
            ${certsCurso.map(cert => {
              const esVal = cert.estado_validacion === 'Validado';
              return `
                <div class="p-2 rounded-lg bg-white dark:bg-[#0D0E12] border border-slate-200 dark:border-[#1E2028] flex items-center justify-between gap-2 flex-wrap text-[11px]">
                  <div class="min-w-0">
                    <span class="font-bold text-[#0F172A] dark:text-white">Módulo ${cert.modulo_numero}:</span>
                    <span class="text-slate-600 dark:text-slate-300 truncate"> ${escapeHtml(cert.archivo_pdf_nombre || 'certificado.pdf')}</span>
                    <span class="ml-1.5 px-1.5 py-0.5 rounded-full text-[9px] font-bold border ${esVal ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-[#0B1712] dark:text-emerald-400 dark:border-[#1E3A2F]' : 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-[#061A33] dark:text-sky-400 dark:border-[#0EA5E9]'}">${esVal ? 'Validado ✓' : 'Subido'}</span>
                  </div>
                  <div class="flex items-center gap-1.5 shrink-0">
                    <a href="${API_BASE}/api/modulos/certificado/${cert.id}/descargar" target="_blank" rel="noopener noreferrer" class="btn-admin-blanco px-2 py-1 rounded-lg bg-white hover:bg-[#EFF6FF] text-[#0F172A] hover:text-[#0284C7] border border-[#CBD5E1] dark:bg-[#0D0E12] dark:hover:bg-[#061A33] dark:text-white dark:border-[#1E2028] dark:hover:border-[#0EA5E9] text-[10px] font-bold inline-flex items-center gap-1">
                      <i data-lucide="file-down" class="w-3 h-3"></i>
                      <span>Ver PDF</span>
                    </a>
                    ${(!esVal && puedeValidarPdf) ? `
                      <button type="button" onclick="validarCertificadoModuloUI(${cert.id}, ${usuarioId}, 'detalle')" class="btn-admin-blanco px-2 py-1 rounded-lg bg-white hover:bg-[#EFF6FF] text-[#0F172A] hover:text-[#0284C7] border border-[#CBD5E1] dark:bg-[#0D0E12] dark:hover:bg-[#061A33] dark:text-white dark:border-[#1E2028] dark:hover:border-[#0EA5E9] text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer">
                        <i data-lucide="check-circle-2" class="w-3 h-3"></i>
                        <span>Validar ✓</span>
                      </button>
                    ` : ''}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        ` : '';
        return `
          <div class="p-3.5 rounded-xl border border-slate-200 dark:border-[#1E2028] bg-slate-50 dark:bg-[#121216] flex flex-col justify-between">
            <div class="flex items-start justify-between gap-2">
              <div>
                <span class="text-[10px] font-bold uppercase tracking-wider text-cyan-700 dark:text-sky-400">${c.tipo_material || 'Colección'}</span>
                <h5 class="text-xs font-bold text-[#0a192f] dark:text-white mt-0.5">${c.titulo}</h5>
              </div>
              <span class="text-[10px] font-bold px-2 py-0.5 rounded ${completado ? 'bg-emerald-100 text-emerald-800 dark:bg-[#0B1712] dark:text-emerald-400' : (avance > 0 ? 'bg-amber-100 text-amber-800 dark:bg-[#121318] dark:text-sky-400' : 'bg-slate-200 text-slate-600 dark:bg-[#121318] dark:text-slate-300')}">
                ${completado ? '🏆 Aprobado' : (avance > 0 ? 'En Progreso' : 'Sin Iniciar')}
              </span>
            </div>
            <div class="mt-2.5">
              <div class="flex items-center justify-between text-[11px] mb-1">
                <span class="text-slate-500 dark:text-slate-400 font-medium">Avance por Módulos (${c.modulos_completados || 0}/${c.total_modulos || 3}):</span>
                <span class="font-extrabold text-[#0a192f] dark:text-white">${avance}%</span>
              </div>
              <div class="progress-track-cyan">
                <div class="progress-bar-cyan" style="width: ${avance}%;"></div>
              </div>
              <p class="text-[10px] text-slate-400 mt-1 font-medium">${c.tiempo_dedicado_minutos || 0} minutos dedicados</p>
            </div>
            ${certsHtml}
          </div>
        `;
      }).join('');
    }

    // Renderizar Quizzes y Evaluaciones (Solo Lectura)
    const listaQz = document.getElementById('detalle-apr-lista-quizzes');
    if (listaQz) {
      if (quizzes.length === 0) {
        listaQz.innerHTML = `<div class="p-6 text-center text-slate-400 text-xs">No hay quizzes asignados a este estudiante en este momento.</div>`;
      } else {
        listaQz.innerHTML = quizzes.map(q => {
          const esComp = q.estado === 'Completado';
          const calif = q.calificacion !== null ? `${q.calificacion}%` : 'Sin presentar';
          const badgeColor = q.aprobado ? 'bg-emerald-100 text-emerald-800' : (esComp ? 'bg-rose-100 text-rose-800' : 'bg-slate-200 text-slate-600');
          const badgeTxt = q.aprobado ? '🏆 Aprobado' : (esComp ? '❌ No Aprobado' : '⏳ Pendiente');

          return `
            <div class="p-3.5 rounded-xl border border-slate-200 bg-slate-50 flex flex-col justify-between">
              <div class="flex items-start justify-between gap-2">
                <div>
                  <span class="text-[10px] font-bold uppercase tracking-wider text-purple-700">${escapeHtml(q.tipo || 'Quiz')} · Autor: ${escapeHtml(q.mentor_nombre || 'Mentor')}</span>
                  <h5 class="text-xs font-bold text-[#0a192f] mt-0.5">${escapeHtml(q.titulo)}</h5>
                  ${q.descripcion ? `<p class="text-[11px] text-slate-500 mt-0.5">${escapeHtml(q.descripcion)}</p>` : ''}
                </div>
                <span class="text-[10px] font-bold px-2 py-0.5 rounded ${badgeColor}">
                  ${badgeTxt}
                </span>
              </div>
              <div class="mt-2.5 grid grid-cols-3 gap-2 text-[11px] bg-white p-2.5 rounded-lg border border-slate-100">
                <div>
                  <span class="text-slate-400 block text-[10px]">Calificación:</span>
                  <strong class="text-sm font-extrabold ${q.aprobado ? 'text-emerald-600' : (esComp ? 'text-rose-600' : 'text-slate-500')}">${calif}</strong>
                </div>
                <div>
                  <span class="text-slate-400 block text-[10px]">Tiempo Empleado:</span>
                  <strong class="font-bold text-[#0a192f] text-xs">⏱️ ${q.tiempo_formateado || '0s'}</strong>
                </div>
                <div>
                  <span class="text-slate-400 block text-[10px]">Fecha Entrega:</span>
                  <span class="font-medium text-slate-600 text-[10px] block truncate">${q.fecha_completado || 'Pendiente'}</span>
                </div>
              </div>
            </div>
          `;
        }).join('');
      }
    }

    cambiarTabDetalleAprendiz('cursos');
    document.getElementById('modal-detalle-progreso-aprendiz').classList.remove('hidden');
    refrescarIconos();
  } catch (err) {
    mostrarToast(err.message, 'error');
  }
}

function cambiarTabDetalleAprendiz(tab) {
  const btnCursos = document.getElementById('btn-tab-detalle-cursos');
  const btnQuizzes = document.getElementById('btn-tab-detalle-quizzes');
  const contCursos = document.getElementById('detalle-apr-contenedor-cursos');
  const contQuizzes = document.getElementById('detalle-apr-contenedor-quizzes');
  if (!contCursos || !contQuizzes) return;

  if (tab === 'cursos') {
    btnCursos?.classList.add('btn-tab-activo-claro', 'dark:bg-[#061A33]', 'dark:border-[#0EA5E9]', 'dark:text-white');
    btnQuizzes?.classList.remove('btn-tab-activo-claro', 'dark:bg-[#061A33]', 'dark:border-[#0EA5E9]', 'dark:text-white');
    contCursos.classList.remove('hidden');
    contQuizzes.classList.add('hidden');
  } else {
    btnQuizzes?.classList.add('btn-tab-activo-claro', 'dark:bg-[#061A33]', 'dark:border-[#0EA5E9]', 'dark:text-white');
    btnCursos?.classList.remove('btn-tab-activo-claro', 'dark:bg-[#061A33]', 'dark:border-[#0EA5E9]', 'dark:text-white');
    contCursos.classList.add('hidden');
    contQuizzes.classList.remove('hidden');
  }
  refrescarIconos();
}

// =====================================================================
// ELIMINACIÓN DE COLECCIONES / MATERIALES DEL CATÁLOGO
// =====================================================================
function confirmarEliminarMaterial(id, titulo) {
  materialIdAEliminar = id;
  const lbl = document.getElementById('lbl-eliminar-material-titulo');
  if (lbl) lbl.innerText = `"${titulo}"`;
  const desc = document.getElementById('desc-eliminar-material-modal');
  const btn = document.getElementById('btn-ejecutar-eliminar-material');
  const col = (catalogoColeccionesActuales || []).find(c => Number(c.id) === Number(id));
  const yaEnviada = Boolean((col && Number(col.total_instituciones_enviadas || 0) > 0) || (todasAsignacionesColecciones || []).some(a => Number(a.material_id) === Number(id)));
  if (desc) {
    if (yaEnviada) {
      desc.innerHTML = `¿Deseas limpiar <strong id="lbl-eliminar-material-titulo" class="text-[#0a192f] dark:text-white">"${escapeHtml(titulo)}"</strong> de tu Catálogo Global?<br><span class="text-emerald-600 dark:text-emerald-400 font-semibold block mt-1">✓ La institución que ya la recibió conservará su acceso y se mantendrá el registro histórico de la fecha de envío para evitar duplicados.</span>`;
    } else {
      desc.innerHTML = `¿Estás seguro de eliminar <strong id="lbl-eliminar-material-titulo" class="text-[#0a192f] dark:text-white">"${escapeHtml(titulo)}"</strong> del catálogo? Esta colección aún no ha sido enviada a ninguna institución.`;
    }
  }
  if (btn) {
    btn.innerText = yaEnviada ? 'Sí, Limpiar de Catálogo Global' : 'Sí, Eliminar';
  }
  document.getElementById('modal-confirmar-eliminar-material').classList.remove('hidden');
}

async function ejecutarEliminarMaterial() {
  if (!materialIdAEliminar) return;
  const btn = document.getElementById('btn-ejecutar-eliminar-material');
  if (btn) {
    btn.disabled = true;
    btn.innerText = 'Eliminando...';
  }

  try {
    const res = await fetch(`${API_BASE}/api/superadmin/material/${materialIdAEliminar}`, {
      method: 'DELETE'
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.detail || 'Error al eliminar material');

    mostrarToast(json.mensaje || 'Colección eliminada exitosamente.', 'exito');
    cerrarModal('modal-confirmar-eliminar-material');
    cargarMateriales();
    if (typeof cargarCursosAprendiz === 'function') cargarCursosAprendiz();
  } catch (err) {
    mostrarToast(err.message, 'error');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerText = 'Sí, Eliminar';
    }
  }
}

// =====================================================================
// 8.5. VISTA ADMINISTRADOR INSTITUCIONAL: GESTIÓN DE CONVENIO (COLEGIO/EMPRESA)
// =====================================================================
let adminConvenioData = null;
let adminAprendicesFiltrados = [];

function actualizarLogoHeroAdminConvenio() {
  const box = document.getElementById('admin-org-logo-hero');
  if (!box) return;
  const org = adminConvenioData?.organizacion || currentUser?.organizacion || null;
  if (!org) return;
  const logoTema = obtenerLogoInstitucionPorTema(org);
  if (logoTema) {
    box.innerHTML = `<img src="${escapeHtml(logoTema)}" alt="${escapeHtml(org.nombre || 'Logo')}" class="w-full h-full object-contain p-1">`;
  } else {
    const ini = escapeHtml((org.nombre || 'I').charAt(0).toUpperCase());
    box.innerHTML = `<span class="text-xl font-black text-[#07101E] dark:text-[#38BDF8]">${ini}</span>`;
  }
}

function actualizarPreviewsDobleLogoConfig() {
  const boxLight = document.getElementById('preview-admin-logo-claro');
  const boxDark = document.getElementById('preview-admin-logo-oscuro');
  if (!boxLight && !boxDark) return;
  const orgMem = (currentUser?.organizacion_id && Array.isArray(allOrganizations))
    ? allOrganizations.find(o => Number(o.id) === Number(currentUser.organizacion_id))
    : null;
  const org = { ...(orgMem || {}), ...(adminConvenioData?.organizacion || {}), ...(currentUser?.organizacion || {}) };
  const lUrl = (org.logo_light_url || org.logo_url || currentUser?.org_logo_light_url || currentUser?.org_logo_url || '').trim();
  const dUrl = (org.logo_dark_url || currentUser?.org_logo_dark_url || '').trim();
  if (boxLight) {
    boxLight.innerHTML = lUrl
      ? `<img src="${escapeHtml(lUrl)}" alt="Logo Claro" class="w-full h-full object-contain">`
      : `<i data-lucide="sun" class="w-6 h-6 text-slate-400"></i>`;
  }
  if (boxDark) {
    boxDark.innerHTML = dUrl
      ? `<img src="${escapeHtml(dUrl)}" alt="Logo Oscuro" class="w-full h-full object-contain">`
      : `<i data-lucide="moon" class="w-6 h-6 text-slate-400"></i>`;
  }
}

async function distribuirColeccionAdminRapido(materialId, nivelDestino) {
  const orgId = currentUser?.organizacion_id || adminConvenioData?.organizacion?.id;
  if (!orgId) return mostrarToast('No se identificó la institución activa.', 'error');
  try {
    const res = await fetch(`${API_BASE}/api/superadmin/colecciones/enviar-a-organizacion`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        material_id: materialId,
        organizacion_id: orgId,
        destinatario_tipo: nivelDestino,
        destinatario_id: null,
        etiqueta_destino: nivelDestino === 'Mentores' ? 'Para Mentores' : (nivelDestino === 'Aprendices' ? 'Para Aprendices' : 'Para Todos'),
        remitente_id: currentUser?.id || null,
        remitente_rol: currentUser?.rol || 'Administrador'
      })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || 'No se pudo distribuir la colección');
    mostrarToast(data.mensaje || `✓ Colección asignada a ${nivelDestino}.`, 'exito');
    await cargarVistaAdminConvenio();
  } catch (err) {
    mostrarToast(err.message, 'advertencia');
  }
}
window.distribuirColeccionAdminRapido = distribuirColeccionAdminRapido;

function renderizarColeccionesRecibidasAdmin(colecciones) {
  const grid = document.getElementById('grid-admin-colecciones-recibidas');
  const badge = document.getElementById('badge-admin-total-colecciones-recibidas');
  if (!grid) return;
  const lista = Array.isArray(colecciones) ? colecciones : [];
  if (badge) badge.innerText = `${lista.length} ${lista.length === 1 ? 'colección' : 'colecciones'}`;
  if (lista.length === 0) {
    grid.innerHTML = `
      <div class="col-span-full p-8 rounded-2xl border border-dashed border-slate-200 dark:border-[#22222A] bg-slate-50/50 dark:bg-[#121216] text-center space-y-1.5">
        <p class="text-xs font-bold text-[#0a192f] dark:text-white">Aún no has recibido colecciones oficiales</p>
        <p class="text-[11px] text-slate-500 dark:text-slate-400">Cuando Consultoría Education Technology envíe contenidos a tu institución, aparecerán aquí para explorarlos y compartirlos con tus Mentores vía Buzón de Comunicados Oficiales.</p>
      </div>
    `;
    return;
  }
  grid.innerHTML = lista.map(c => `
    <div class="p-4 rounded-xl border border-slate-200 dark:border-[#1E2028] bg-white dark:bg-[#121216] flex flex-col justify-between gap-3 shadow-2xs">
      <div class="space-y-2">
        <div class="flex items-center justify-between gap-2">
          <span class="text-[10px] font-bold uppercase tracking-wider text-sky-700 dark:text-sky-400">${escapeHtml(c.tipo_material || 'Colección')}</span>
          <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#F8FAFC] dark:bg-[#0D0E12] border border-[#CBD5E1] dark:border-[#27272A] text-[#0F172A] dark:text-white">${c.total_modulos || 3} Módulos</span>
        </div>
        <h4 class="text-sm font-bold text-[#0F172A] dark:text-white leading-snug">${escapeHtml(c.titulo)}</h4>
        ${c.mensaje_superadmin ? `
          <div class="p-2.5 rounded-xl bg-sky-50/70 dark:bg-[#061A33] border border-sky-200 dark:border-[#0EA5E9] text-[11px] text-[#07101E] dark:text-white">
            <strong class="block text-[10px] uppercase tracking-wider text-sky-700 dark:text-sky-400 mb-0.5">Indicación de Consultoría</strong>
            <span>${escapeHtml(c.mensaje_superadmin)}</span>
          </div>
        ` : ''}
      </div>
      <div class="pt-3 border-t border-slate-100 dark:border-[#1C1C22]">
        ${c.enlace_url ? `
          <a href="${escapeHtml(c.enlace_url)}" target="_blank" rel="noopener noreferrer" class="btn-admin-blanco w-full px-3 py-2 rounded-xl bg-white hover:bg-[#EFF6FF] text-[#0F172A] hover:text-[#0284C7] border border-[#CBD5E1] hover:border-[#0284C7] dark:bg-[#0D0E12] dark:hover:bg-[#061A33] dark:text-white dark:border-[#1E2028] dark:hover:border-[#0EA5E9] text-xs font-bold flex items-center justify-center gap-1.5 transition-all">
            <span>Explorar Contenidos</span>
            <i data-lucide="external-link" class="w-3.5 h-3.5"></i>
          </a>
        ` : `<span class="text-[11px] text-slate-400">Sin enlace externo asociado</span>`}
      </div>
    </div>
  `).join('');
}

async function cargarVistaAdminConvenio() {
  if (!currentUser) return;
  const orgId = currentUser.organizacion_id || currentUser.organizacion?.id || (allOrganizations[0]?.id || null);
  if (!orgId) return;

  try {
    const res = await fetch(`${API_BASE}/api/admin/convenio/${orgId}`);
    const json = await res.json();
    if (!res.ok || !json.organizacion) throw new Error(json.detail || 'Error al cargar datos del convenio');

    adminConvenioData = json;
    const org = json.organizacion;
    const kpis = json.kpis;

    // Sincronizar doble logo institucional en currentUser
    if (!currentUser.organizacion) currentUser.organizacion = {};
    currentUser.organizacion.logo_url = org.logo_url || null;
    currentUser.organizacion.logo_light_url = org.logo_light_url || org.logo_url || null;
    currentUser.organizacion.logo_dark_url = org.logo_dark_url || null;
    currentUser.org_logo_url = org.logo_url || null;
    currentUser.org_logo_light_url = org.logo_light_url || org.logo_url || null;
    currentUser.org_logo_dark_url = org.logo_dark_url || null;

    // Encabezado + Identidad Dual (Logo dinámico de la Institución)
    const lblNombre = document.getElementById('admin-org-nombre');
    const lblTipo = document.getElementById('admin-org-tipo');
    if (lblNombre) lblNombre.innerText = org.nombre;
    if (lblTipo) lblTipo.innerText = `${org.tipo_organizacion || 'Institución'} · Entorno Oficial`;

    actualizarLogoHeroAdminConvenio();
    actualizarPreviewsDobleLogoConfig();
    actualizarBrandingOrganizacionUI();
    renderizarColeccionesRecibidasAdmin(json.colecciones_recibidas || []);

    // KPIs
    const kpiMentores = document.getElementById('kpi-admin-mentores');
    const kpiAprendices = document.getElementById('kpi-admin-aprendices');
    const kpiPromedio = document.getElementById('kpi-admin-promedio');
    const kpiTiempo = document.getElementById('kpi-admin-tiempo');

    if (kpiMentores) kpiMentores.innerText = kpis.total_mentores;
    if (kpiAprendices) kpiAprendices.innerText = kpis.total_estudiantes;
    if (kpiPromedio) kpiPromedio.innerText = `${kpis.promedio_general}%`;
    if (kpiTiempo) kpiTiempo.innerText = `${kpis.total_minutos} min`;

    // Renderizar Mentores Estudiantiles (1 clic despliega sus aprendices asignados; doble clic abre gráficas)
    const gridMentores = document.getElementById('grid-admin-mentores');
    const badgeMentores = document.getElementById('badge-admin-total-mentores');
    if (badgeMentores) badgeMentores.innerText = `${json.mentores.length}`;

    if (gridMentores) {
      if (json.mentores.length === 0) {
        gridMentores.innerHTML = `<div class="p-6 text-center text-slate-400 col-span-full font-medium text-xs">No hay mentores estudiantiles registrados aún.</div>`;
      } else {
        gridMentores.innerHTML = json.mentores.map(m => {
          const cantApr = (json.aprendices || []).filter(a => Number(a.mentor_id) === Number(m.id)).length || m.total_aprendices || 0;
          return `
          <div id="card-mentor-resumen-${m.id}" onclick="seleccionarMentorAdminResumen(${m.id})" ondblclick="abrirExpedienteUsuario(${m.id})" title="Clic para ver sus aprendices · Doble clic para gráficas individuales" class="card-mentor-resumen-item p-4 rounded-xl border border-slate-200 dark:border-[#1E2028] bg-white dark:bg-[#121216] hover:border-purple-400 dark:hover:border-[#0EA5E9] transition-all flex items-start gap-3 cursor-pointer">
            <div class="w-10 h-10 rounded-xl bg-purple-50 dark:bg-[#18181F] text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-[#27272A] flex items-center justify-center font-bold text-xs flex-shrink-0 overflow-hidden">
              ${m.foto_perfil ? `<img src="${m.foto_perfil}" class="w-full h-full object-cover rounded-xl">` : obtenerIniciales(m.nombre)}
            </div>
            <div class="flex-1 overflow-hidden">
              <div class="flex items-center justify-between gap-2">
                <h4 class="text-xs font-bold text-[#0F172A] dark:text-white truncate">${escapeHtml(m.nombre)}</h4>
                <i data-lucide="chevron-right" class="w-3.5 h-3.5 text-slate-400 shrink-0"></i>
              </div>
              <p class="text-[11px] text-slate-500 dark:text-slate-400 font-mono truncate">${escapeHtml(m.correo)}</p>
              <div class="mt-2 flex flex-wrap items-center justify-between gap-2">
                <div class="flex items-center gap-1.5 text-[10px] font-semibold text-purple-700 dark:text-purple-300 bg-purple-50 dark:bg-[#18181F] border border-purple-200 dark:border-[#27272A] px-2 py-0.5 rounded-lg w-fit">
                  <i data-lucide="users" class="w-3 h-3"></i>
                  <span>${cantApr} aprendices</span>
                </div>
                <select onclick="event.stopPropagation()" onchange="cambiarCargoUsuarioTiempoReal(${m.id}, this.value)" class="px-2 py-0.5 rounded-lg border border-slate-200 dark:border-[#22222A] bg-white dark:bg-[#0D0E12] text-[#0F172A] dark:text-white text-[10px] font-bold cursor-pointer focus:outline-none focus:ring-2 focus:ring-sky-500" title="Cambiar cargo en tiempo real">
                  <option value="Administrador">🛡️ Administrador</option>
                  <option value="Mentor" selected>🎓 Mentor</option>
                  <option value="Aprendiz">📘 Aprendiz</option>
                </select>
              </div>
            </div>
          </div>
          `;
        }).join('');
      }
    }
    cerrarPanelAprendicesMentor();

    // Renderizar Aprendices: Los mentores solo visualizan de forma exclusiva a sus propios estudiantes asignados
    let listaAprendicesConvenio = json.aprendices || [];
    const rolConvenio = currentUser ? String(currentUser.rol || '').trim().toLowerCase() : '';
    const esMentorConvenio = rolConvenio.includes('mentor');
    if (esMentorConvenio) {
      listaAprendicesConvenio = listaAprendicesConvenio.filter(a => a.mentor_id == currentUser.id || a.tutor_id == currentUser.id);
    }
    adminAprendicesFiltrados = listaAprendicesConvenio;
    renderizarTablaAprendicesAdmin();
    if (typeof renderizarCuadroHonorTop5AlumnosAdmin === 'function') {
      renderizarCuadroHonorTop5AlumnosAdmin(adminAprendicesFiltrados);
    }

    // Cargar automáticamente Top 10 Mejores Mentores y rendimiento docente para el acordeón unificado
    await cargarMentoresRendimientoAdmin();
    refrescarIconos();
  } catch (err) {
    mostrarToast(err.message, 'error');
  }
}

let _mentorAdminResumenSeleccionadoId = null;

function cerrarPanelAprendicesMentor() {
  _mentorAdminResumenSeleccionadoId = null;
  const panel = document.getElementById('panel-aprendices-mentor-seleccionado');
  if (panel) panel.classList.add('hidden');
  document.querySelectorAll('.card-mentor-resumen-item').forEach(el => {
    el.classList.remove('border-purple-500', 'ring-2', 'ring-purple-200', 'dark:border-[#0EA5E9]', 'dark:ring-[#0EA5E9]/30');
  });
}

function seleccionarMentorAdminResumen(mentorId) {
  if (!adminConvenioData) return;
  const panel = document.getElementById('panel-aprendices-mentor-seleccionado');
  const lista = document.getElementById('lista-aprendices-mentor-seleccionado');
  const titulo = document.getElementById('titulo-aprendices-mentor-sel');
  const subtitulo = document.getElementById('subtitulo-aprendices-mentor-sel');
  if (!panel || !lista) return;

  if (Number(_mentorAdminResumenSeleccionadoId) === Number(mentorId) && !panel.classList.contains('hidden')) {
    cerrarPanelAprendicesMentor();
    return;
  }

  _mentorAdminResumenSeleccionadoId = mentorId;
  document.querySelectorAll('.card-mentor-resumen-item').forEach(el => {
    el.classList.remove('border-purple-500', 'ring-2', 'ring-purple-200', 'dark:border-[#0EA5E9]', 'dark:ring-[#0EA5E9]/30');
  });
  const cardSel = document.getElementById(`card-mentor-resumen-${mentorId}`);
  if (cardSel) {
    cardSel.classList.add('border-purple-500', 'ring-2', 'ring-purple-200', 'dark:border-[#0EA5E9]', 'dark:ring-[#0EA5E9]/30');
  }

  const mentor = (adminConvenioData.mentores || []).find(m => Number(m.id) === Number(mentorId));
  const orgNombre = adminConvenioData.organizacion?.nombre || currentUser?.organizacion_nombre || 'Institución';
  const aprendicesDelMentor = (adminConvenioData.aprendices || []).filter(a => Number(a.mentor_id) === Number(mentorId));

  if (titulo) titulo.innerText = `Aprendices Estudiantiles de ${mentor?.nombre || 'Mentor'} (${aprendicesDelMentor.length})`;
  if (subtitulo) subtitulo.innerText = `${orgNombre} · Grupo asignado al mentor seleccionado (doble clic para ver gráficas individuales).`;

  if (aprendicesDelMentor.length === 0) {
    lista.innerHTML = `<div class="col-span-full p-5 rounded-xl bg-slate-50 dark:bg-[#121216] border border-slate-200 dark:border-[#22222A] text-center text-xs text-slate-400">Este mentor aún no tiene aprendices estudiantiles asignados.</div>`;
  } else {
    lista.innerHTML = aprendicesDelMentor.map(a => {
      const av = Math.round(a.promedio_avance || 0);
      return `
        <div ondblclick="abrirExpedienteUsuario(${a.id})" title="Doble clic para ver gráficas y métricas individuales" class="p-3.5 rounded-xl bg-white dark:bg-[#121216] border border-slate-200 dark:border-[#22222A] hover:border-sky-400 dark:hover:border-[#0EA5E9] flex items-center justify-between gap-3 transition-all cursor-pointer">
          <div class="flex items-center gap-2.5 min-w-0">
            ${a.foto_perfil
              ? `<img src="${a.foto_perfil}" class="w-8 h-8 rounded-full object-cover border border-slate-200 dark:border-[#27272A] shrink-0">`
              : `<div class="w-8 h-8 rounded-full bg-sky-50 dark:bg-[#18181F] text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-[#27272A] font-bold text-[10px] flex items-center justify-center shrink-0">${obtenerIniciales(a.nombre)}</div>`}
            <div class="min-w-0">
              <p class="text-xs font-bold text-[#0F172A] dark:text-white truncate">${escapeHtml(a.nombre)}</p>
              <p class="text-[10px] text-slate-500 dark:text-slate-400 font-mono truncate">${escapeHtml(a.correo)} · ${escapeHtml(orgNombre)}</p>
            </div>
          </div>
          <div class="flex items-center gap-2 shrink-0">
            <div class="text-right">
              <span class="block text-xs font-extrabold text-sky-700 dark:text-sky-400">${av}%</span>
              <span class="block text-[10px] text-slate-400">${a.total_minutos || 0} min</span>
            </div>
            <button type="button" onclick="event.stopPropagation(); abrirDetalleProgresoAprendiz(${a.id})" class="btn-admin-blanco px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer">Avances</button>
          </div>
        </div>
      `;
    }).join('');
  }

  panel.classList.remove('hidden');
  refrescarIconos();
}

function renderizarTablaAprendicesAdmin() {
  const tbody = document.getElementById('tabla-admin-aprendices-body');
  const badgeTotal = document.getElementById('badge-admin-total-aprendices');
  if (!tbody) return;

  if (badgeTotal) badgeTotal.innerText = `${adminAprendicesFiltrados.length}`;

  if (adminAprendicesFiltrados.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" class="p-6 text-center text-slate-400 font-medium">No se encontraron estudiantes para este convenio.</td></tr>`;
    return;
  }

  tbody.innerHTML = adminAprendicesFiltrados.map(a => {
    const avance = Math.round(a.promedio_avance || 0);
    return `
      <tr ondblclick="abrirExpedienteUsuario(${a.id})" title="Doble clic para ver gráficas y métricas individuales" class="hover:bg-slate-50 dark:hover:bg-[#121216] transition-colors cursor-pointer">
        <td class="py-3">
          <div class="flex items-center gap-2.5">
            ${a.foto_perfil ? `<img src="${a.foto_perfil}" class="w-7 h-7 rounded-full object-cover border border-slate-200 shrink-0 shadow-2xs">` : `<div class="w-7 h-7 rounded-full bg-slate-200 text-[#0a192f] font-bold text-[10px] flex items-center justify-center shrink-0">${obtenerIniciales(a.nombre)}</div>`}
            <span class="font-bold text-[#0a192f]">${a.nombre}</span>
          </div>
        </td>
        <td class="py-3 font-mono text-[11px] text-slate-500">${a.correo}</td>
        <td class="py-3">
          ${a.mentor_nombre ? `
            <span class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-purple-50 text-purple-800 text-[10px] font-bold">
              ${a.mentor_foto_perfil ? `<img src="${a.mentor_foto_perfil}" class="w-4 h-4 rounded-full object-cover">` : `<i data-lucide="user-check" class="w-3 h-3"></i>`}
              <span>${a.mentor_nombre}</span>
            </span>
          ` : `
            <span class="text-slate-400 text-[10px] italic">Sin tutor asignado</span>
          `}
        </td>
        <td class="py-3">
          <div class="flex items-center space-x-2">
            <div class="progress-track-cyan w-20">
              <div class="progress-bar-cyan" style="width: ${avance}%;"></div>
            </div>
            <span class="font-extrabold text-xs text-[#0a192f]">${avance}%</span>
          </div>
        </td>
        <td class="py-3 text-slate-600 font-medium">${a.total_minutos || 0} min</td>
        <td class="py-3 text-right">
          <div class="flex items-center justify-end gap-1.5 flex-wrap">
            <select onchange="cambiarCargoUsuarioTiempoReal(${a.id}, this.value)" class="px-2 py-1 rounded-lg border border-slate-200 dark:border-[#22222A] bg-white dark:bg-[#121216] text-[#0F172A] dark:text-white text-[10px] font-bold cursor-pointer focus:outline-none focus:ring-2 focus:ring-sky-500" title="Cambiar cargo en tiempo real">
              <option value="Administrador">🛡️ Administrador</option>
              <option value="Mentor">🎓 Mentor</option>
              <option value="Aprendiz" selected>📘 Aprendiz</option>
            </select>
            <button onclick="abrirDetalleProgresoAprendiz(${a.id})" class="btn-admin-blanco px-2.5 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 transition-all cursor-pointer" title="Ver avances académicos del estudiante">
              <i data-lucide="trending-up" class="w-3.5 h-3.5"></i>
              <span>Avances</span>
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
  refrescarIconos();
}

function filtrarAprendicesAdminConvenio() {
  const query = (document.getElementById('input-buscar-aprendiz-admin')?.value || '').toLowerCase().trim();
  if (!adminConvenioData || !adminConvenioData.aprendices) return;

  if (!query) {
    adminAprendicesFiltrados = adminConvenioData.aprendices;
  } else {
    adminAprendicesFiltrados = adminConvenioData.aprendices.filter(a =>
      a.nombre.toLowerCase().includes(query) ||
      a.correo.toLowerCase().includes(query) ||
      (a.mentor_nombre && a.mentor_nombre.toLowerCase().includes(query))
    );
  }
  renderizarTablaAprendicesAdmin();
}

// =====================================================================
// CUADROS DE HONOR & RANKINGS POR ROL (TOP 10 APRENDICES, TOP 5 MENTORES, TOP 5 MI AULA)
// =====================================================================
function renderizarCuadroHonorTop10AprendicesAdmin(aprendices) {
  const tbody = document.getElementById('tabla-top10-aprendices-admin-body');
  if (!tbody) return;

  if (!aprendices || aprendices.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" class="p-6 text-center text-slate-400 font-medium">No se encontraron estudiantes para el Cuadro de Honor.</td></tr>`;
    return;
  }

  const top10 = [...aprendices]
    .sort((a, b) => ((b.promedio_avance || 0) - (a.promedio_avance || 0)) || ((b.total_minutos || 0) - (a.total_minutos || 0)))
    .slice(0, 10);

  const medallas = ['🥇 #1', '🥈 #2', '🥉 #3'];
  const insignias = [
    'bg-amber-100 text-amber-900 border-amber-300 font-black',
    'bg-slate-200 text-slate-800 border-slate-300 font-black',
    'bg-orange-100 text-orange-900 border-orange-300 font-black'
  ];

  tbody.innerHTML = top10.map((a, idx) => {
    const puesto = idx + 1;
    const medalla = puesto <= 3 ? medallas[idx] : `#${puesto}`;
    const estiloInsignia = puesto <= 3 ? insignias[idx] : 'bg-slate-100 text-slate-700 border-slate-200 font-bold';
    const avance = Math.round(a.promedio_avance || 0);
    const tiempo = a.total_minutos || 0;
    const racha = a.racha_semanal || 1;

    return `
      <tr class="hover:bg-slate-50 transition-colors ${puesto <= 3 ? 'bg-amber-50/20' : ''}">
        <td class="py-3 text-center">
          <span class="inline-flex items-center justify-center px-2.5 py-1 rounded-xl text-xs border shadow-2xs ${estiloInsignia}">
            ${medalla}
          </span>
        </td>
        <td class="py-3">
          <div class="flex items-center gap-3">
            ${a.foto_perfil 
              ? `<img src="${a.foto_perfil}" class="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0 shadow-2xs">` 
              : `<div class="w-8 h-8 rounded-full bg-cyan-100 text-cyan-900 font-bold text-xs flex items-center justify-center shrink-0 border border-cyan-200">${obtenerIniciales(a.nombre)}</div>`}
            <div class="min-w-0">
              <strong class="font-bold text-[#0a192f] block truncate">${escapeHtml(a.nombre)}</strong>
              <span class="font-mono text-[11px] text-slate-500 block truncate">${escapeHtml(a.correo)}</span>
            </div>
          </div>
        </td>
        <td class="py-3">
          <div class="flex items-center gap-1.5 text-xs text-purple-800 font-semibold">
            <i data-lucide="graduation-cap" class="w-3.5 h-3.5 text-purple-600 shrink-0"></i>
            <span class="truncate">${escapeHtml(a.mentor_nombre || 'Sin tutor asignado')}</span>
          </div>
        </td>
        <td class="py-3">
          <div class="flex items-center gap-2">
            <div class="w-24 bg-slate-100 rounded-full h-2 overflow-hidden border border-slate-200">
              <div class="bg-gradient-to-r from-cyan-600 to-blue-600 h-2 rounded-full" style="width: ${avance}%"></div>
            </div>
            <span class="font-extrabold text-[#0a192f] text-xs">${avance}%</span>
          </div>
        </td>
        <td class="py-3 font-semibold text-xs text-slate-700">
          ⏱️ ${tiempo} min
        </td>
        <td class="py-3 text-center">
          <span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-900 border border-amber-200 font-black text-xs">
            🔥 ${racha}
          </span>
        </td>
      </tr>
    `;
  }).join('');
  refrescarIconos();
}

function renderizarCuadroHonorTop5MentoresAdmin(mentores) {
  const container = document.getElementById('contenedor-cards-top5-mentores-admin');
  if (!container) return;

  if (!mentores || mentores.length === 0) {
    container.innerHTML = `<div class="p-6 text-center text-slate-400 col-span-full font-medium text-xs">No se encontraron mentores para el Cuadro de Honor docente.</div>`;
    return;
  }

  const top10 = [...mentores]
    .sort((a, b) => ((b.promedio_formacion_pct || 0) - (a.promedio_formacion_pct || 0)) || ((b.cursos_completados || 0) - (a.cursos_completados || 0)) || ((b.aprendices_a_cargo || 0) - (a.aprendices_a_cargo || 0)))
    .slice(0, 10);

  const medallas = ['🥇 #1', '🥈 #2', '🥉 #3'];

  container.innerHTML = top10.map((m, idx) => {
    const puesto = idx + 1;
    const medalla = puesto <= 3 ? medallas[idx] : `#${puesto}`;
    const pct = Math.round(m.promedio_formacion_pct || 0);
    const alumnos = m.aprendices_a_cargo || 0;
    const cursos = m.cursos_completados || 0;
    const racha = m.racha || 3;

    return `
      <div ondblclick="abrirExpedienteUsuario(${m.id})" title="Doble clic para ver gráficas y métricas individuales" class="card-cuadro-honor-admin rounded-2xl p-4 bg-white dark:bg-[#121216] border border-slate-200 dark:border-[#22222A] text-[#0F172A] dark:text-white flex flex-col justify-between transition-all hover:border-purple-400 dark:hover:border-[#8B5CF6] shadow-2xs cursor-pointer">
        <div>
          <div class="flex items-center justify-between mb-3">
            <span class="px-2.5 py-0.5 rounded-full text-[11px] font-black bg-purple-50 dark:bg-[#18181F] text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-[#27272A]">
              ${medalla}
            </span>
            <span class="text-[10px] font-bold text-slate-500 dark:text-slate-400">🔥 ${racha} sem</span>
          </div>

          <div class="flex items-center gap-3 mb-3">
            ${m.foto_perfil
              ? `<img src="${m.foto_perfil}" class="w-10 h-10 rounded-xl object-cover border border-slate-200 dark:border-[#27272A] shrink-0">`
              : `<div class="w-10 h-10 rounded-xl bg-purple-50 dark:bg-[#18181F] text-purple-700 dark:text-purple-300 font-black text-xs flex items-center justify-center shrink-0 border border-purple-200 dark:border-[#27272A]">${obtenerIniciales(m.nombre)}</div>`}
            <div class="min-w-0">
              <h5 class="font-extrabold text-[#0F172A] dark:text-white text-xs truncate" title="${escapeHtml(m.nombre)}">${escapeHtml(m.nombre)}</h5>
              <p class="text-[10px] text-slate-500 dark:text-slate-400 font-mono truncate" title="${escapeHtml(m.correo)}">${escapeHtml(m.correo)}</p>
            </div>
          </div>
        </div>

        <div class="space-y-2 pt-2.5 border-t border-slate-100 dark:border-[#1E2028] text-xs">
          <div>
            <div class="flex justify-between text-[11px] font-bold mb-1">
              <span class="text-slate-500 dark:text-slate-400">Formación</span>
              <span class="text-purple-700 dark:text-purple-300 font-extrabold">${pct}%</span>
            </div>
            <div class="w-full bg-slate-100 dark:bg-[#18181F] rounded-full h-1.5 overflow-hidden">
              <div class="bg-gradient-to-r from-purple-500 to-sky-500 h-1.5 rounded-full" style="width: ${pct}%"></div>
            </div>
          </div>

          <div class="flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400 pt-1 font-semibold">
            <span>👥 ${alumnos} alumnos</span>
            <span>📚 ${cursos} cursos</span>
          </div>
        </div>
      </div>
    `;
  }).join('');
  refrescarIconos();
}

function renderizarCuadroHonorTop5AprendicesMentor(alumnos) {
  const tbody = document.getElementById('tabla-top5-aprendices-mentor-body');
  if (!tbody) return;

  if (!alumnos || alumnos.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" class="p-6 text-center text-slate-400 font-medium">No se encontraron estudiantes para el Cuadro de Honor de tu clase.</td></tr>`;
    return;
  }

  const top5 = [...alumnos]
    .sort((a, b) => ((b.promedio_avance || 0) - (a.promedio_avance || 0)) || ((b.quizzes_aprobados || 0) - (a.quizzes_aprobados || 0)) || ((b.minutos_dedicados || b.total_minutos || 0) - (a.minutos_dedicados || a.total_minutos || 0)))
    .slice(0, 5);

  const medallas = ['🥇 #1', '🥈 #2', '🥉 #3', '#4', '#5'];
  const insignias = [
    'cuadro-honor-rank-badge bg-amber-100 text-amber-900 border-amber-300 dark:bg-[#1A1625] dark:text-white dark:border-[#3B2866] font-black',
    'cuadro-honor-rank-badge bg-slate-200 text-slate-800 border-slate-300 dark:bg-[#121318] dark:text-white dark:border-[#27272A] font-black',
    'cuadro-honor-rank-badge bg-orange-100 text-orange-900 border-orange-300 dark:bg-[#121318] dark:text-white dark:border-[#27272A] font-black',
    'cuadro-honor-rank-badge bg-slate-100 text-slate-700 border-slate-200 dark:bg-[#121318] dark:text-[#E4E4E7] dark:border-[#27272A] font-bold',
    'cuadro-honor-rank-badge bg-slate-100 text-slate-700 border-slate-200 dark:bg-[#121318] dark:text-[#E4E4E7] dark:border-[#27272A] font-bold'
  ];

  tbody.innerHTML = top5.map((a, idx) => {
    const puesto = idx + 1;
    const medalla = medallas[idx];
    const estiloInsignia = insignias[idx];
    const avance = Math.round(a.promedio_avance || 0);
    const mins = a.minutos_dedicados || a.total_minutos || 0;
    const racha = (a.racha_semanas !== undefined) ? a.racha_semanas : (a.racha_semanal || 5);
    const quizzesAprob = a.quizzes_aprobados || 0;
    const quizzesTotal = a.quizzes_completados || 0;
    const fotoAlumno = obtenerFotoPerfilPorTema(a);

    return `
      <tr class="hover:bg-slate-50 dark:hover:bg-[#121216] transition-colors ${idx < 3 ? 'bg-amber-50/20 dark:bg-[#0F1016]' : ''}">
        <td class="py-3 text-center">
          <span class="inline-flex items-center justify-center px-2.5 py-1 rounded-xl text-xs border shadow-2xs ${estiloInsignia}">
            ${medalla}
          </span>
        </td>
        <td class="py-3">
          <div class="flex items-center gap-3">
            ${fotoAlumno 
              ? `<img src="${fotoAlumno}" class="w-8 h-8 rounded-full object-cover border border-slate-200 dark:border-[#27272A] shrink-0 shadow-2xs">` 
              : `<div class="w-8 h-8 rounded-full bg-cyan-100 text-cyan-900 dark:bg-[#18181F] dark:text-white font-bold text-xs flex items-center justify-center shrink-0 border border-cyan-200 dark:border-[#27272A]">${obtenerIniciales(a.nombre)}</div>`}
            <div class="min-w-0">
              <strong class="font-bold text-[#0a192f] dark:text-white block truncate">${escapeHtml(a.nombre)}</strong>
              <span class="font-mono text-[11px] text-cyan-700 dark:text-sky-400 block truncate">${escapeHtml(a.correo)}</span>
            </div>
          </div>
        </td>
        <td class="py-3">
          <div class="flex items-center gap-2">
            <div class="w-24 bg-slate-100 dark:bg-[#18181F] rounded-full h-2 overflow-hidden border border-slate-200 dark:border-[#27272A]">
              <div class="bg-gradient-to-r from-cyan-600 to-blue-600 h-2 rounded-full" style="width: ${avance}%"></div>
            </div>
            <span class="font-extrabold text-[#0a192f] dark:text-white text-xs">${avance}%</span>
          </div>
        </td>
        <td class="py-3">
          <span class="cuadro-honor-quizzes-badge inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-purple-50 text-purple-800 border border-purple-200 dark:bg-[#1A1625] dark:text-white dark:border-[#3B2866] font-bold text-xs">
            <i data-lucide="award" class="w-3.5 h-3.5 text-purple-600 dark:text-[#A78BFA]"></i>
            <span>${quizzesAprob} de ${quizzesTotal} (${quizzesTotal > 0 ? Math.round((quizzesAprob/quizzesTotal)*100) : 0}%)</span>
          </span>
        </td>
        <td class="py-3 font-semibold text-xs text-slate-700 dark:text-slate-300">
          ⏱️ ${mins} min
        </td>
        <td class="py-3 text-center">
          <span class="cuadro-honor-racha-badge inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-900 border border-amber-200 dark:bg-[#121318] dark:text-white dark:border-[#27272A] font-black text-xs">
            🔥 ${racha} sem
          </span>
        </td>
      </tr>
    `;
  }).join('');
  refrescarIconos();
}

function abrirModalCargarExcelConvenio() {
  const finp = document.getElementById('excel-file-convenio-input');
  if (finp) finp.value = '';
  const chk = document.getElementById('check-legal-habeas-convenio');
  if (chk) chk.checked = false;
  if (typeof actualizarEstadoBotonExcelConvenioLegal === 'function') actualizarEstadoBotonExcelConvenioLegal();
  document.getElementById('modal-cargar-excel-convenio').classList.remove('hidden');
  refrescarIconos();
}

async function procesarCargaExcelConvenio(event) {
  event.preventDefault();
  const chk = document.getElementById('check-legal-habeas-convenio');
  if (chk && !chk.checked) {
    return mostrarToast('⚖️ Debes marcar la declaración obligatoria de Habeas Data (Ley 1581 de 2012 y Art. 7 Menores) para cargar el archivo.', 'advertencia');
  }
  if (!currentUser || !currentUser.organizacion_id) {
    return mostrarToast('No se encontró la organización asociada a tu cuenta institucional.', 'error');
  }

  const fileInput = document.getElementById('excel-file-convenio-input');
  const btnSubmit = document.getElementById('btn-submit-excel-convenio');
  if (!fileInput.files || fileInput.files.length === 0) {
    return mostrarToast('Selecciona un archivo Excel (.xlsx) o CSV.', 'advertencia');
  }

  const modoRadio = document.querySelector('input[name="modo-dominio-convenio"]:checked');
  const modo_dominio = modoRadio ? modoRadio.value : 'flexible';

  const formData = new FormData();
  formData.append('organizacion_id', currentUser.organizacion_id);
  formData.append('modo_dominio', modo_dominio);
  formData.append('confirmacion_habeas_data', 'true');
  formData.append('correo_responsable', currentUser.correo || 'admin@institucion.edu.co');
  formData.append('archivo', fileInput.files[0]);

  btnSubmit.disabled = true;
  btnSubmit.innerHTML = `<i data-lucide="loader-2" class="w-4 h-4 animate-spin"></i><span>Importando (${modo_dominio})...</span>`;
  refrescarIconos();

  try {
    const res = await fetch(`${API_BASE}/api/superadmin/usuarios/cargar-excel`, {
      method: 'POST',
      body: formData
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || 'Error al procesar el archivo Excel');

    const des = data.desglose || {};
    mostrarToast(`✓ ${data.registrados} usuarios registrados y Acta Habeas Data sellada en la Bóveda Legal (${des.administradores || 0} Admins, ${des.mentores || 0} Mentores, ${des.aprendices || 0} Aprendices).`, 'exito');

    if (data.alertas && data.alertas.length > 0) {
      data.alertas.slice(0, 3).forEach(a => mostrarToast(a, 'advertencia'));
    }

    cerrarModal('modal-cargar-excel-convenio');
    cargarVistaAdminConvenio();
  } catch (err) {
    mostrarToast(err.message, 'error');
  } finally {
    btnSubmit.innerHTML = `<i data-lucide="upload" class="w-4 h-4"></i><span>Procesar y Cargar</span>`;
    if (typeof actualizarEstadoBotonExcelConvenioLegal === 'function') actualizarEstadoBotonExcelConvenioLegal();
    refrescarIconos();
  }
}

// =====================================================================
// 9. VISTA MENTOR: SUPERVISIÓN & CAPACITACIONES PARA MENTORES
// =====================================================================
let chartMentorRendimiento = null;
let chartMentorQuizzes = null;

async function cargarProgresoAlumnosMentor() {
  if (!currentUser) return;
  const tbody = document.getElementById('tabla-mentor-alumnos-body');
  const badgeTotal = document.getElementById('badge-mentor-total-alumnos');
  if (!tbody) return;

  try {
    let res = await fetch(`${API_BASE}/api/mentor/${currentUser.id}/alumnos-detalle`);
    let json = await res.json();
    let alumnos = json.data || [];

    if (alumnos.length === 0) {
      res = await fetch(`${API_BASE}/api/mentores/progreso-aprendices/${currentUser.id}`);
      json = await res.json();
      alumnos = json.data || [];
    }

    if (badgeTotal) badgeTotal.innerText = `${alumnos.length} alumnos`;
    window.mentorAlumnosActuales = alumnos;
    renderizarCuadroHonorTop5AprendicesMentor(alumnos);

    if (alumnos.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6" class="p-6 text-center text-slate-400">No tienes aprendices asignados en este momento.</td></tr>`;
    } else {
      tbody.innerHTML = alumnos.map(a => {
        const pct = Math.round(a.promedio_avance || 0);
        const racha = (a.racha_semanas !== undefined) ? a.racha_semanas : 5;
        const mins = a.minutos_dedicados || a.total_minutos || 0;
        const quizzesHechos = a.quizzes_completados || 0;
        const quizzesAprob = a.quizzes_aprobados || 0;

        return `
          <tr ondblclick="abrirExpedienteUsuario(${a.id})" title="Doble clic para ver gráficas y métricas individuales" class="hover:bg-slate-50 dark:hover:bg-[#121216] transition-colors cursor-pointer">
            <td class="py-3">
              <div class="flex items-center gap-3">
                ${a.foto_perfil 
                  ? `<img src="${a.foto_perfil}" class="w-9 h-9 rounded-full object-cover border border-slate-200 dark:border-[#27272A] shrink-0 shadow-2xs">` 
                  : `<div class="w-9 h-9 rounded-full bg-slate-100 dark:bg-[#18181F] text-[#0F172A] dark:text-white border border-slate-200 dark:border-[#27272A] font-bold text-xs flex items-center justify-center shrink-0">${obtenerIniciales(a.nombre)}</div>`}
                <div class="min-w-0">
                  <strong class="font-bold text-[#0F172A] dark:text-white block truncate">${escapeHtml(a.nombre)}</strong>
                  <span class="font-mono text-[11px] text-sky-700 dark:text-sky-400 block truncate">${escapeHtml(a.correo)}</span>
                </div>
              </div>
            </td>
            <td class="py-3 text-slate-700 dark:text-slate-300 font-semibold text-xs">
              ⏱️ ${mins} min
            </td>
            <td class="py-3">
              <span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-[#18181F] text-[#0F172A] dark:text-white border border-slate-200 dark:border-[#27272A] font-extrabold text-xs">
                🔥 ${racha} sem
              </span>
            </td>
            <td class="py-3">
              <div class="flex items-center space-x-2">
                <div class="progress-track-cyan w-20">
                  <div class="progress-bar-cyan" style="width: ${pct}%;"></div>
                </div>
                <span class="font-bold text-xs text-[#0F172A] dark:text-white">${pct}%</span>
              </div>
            </td>
            <td class="py-3">
              <span class="px-2.5 py-1 rounded-lg bg-purple-50 dark:bg-[#18181F] text-purple-800 dark:text-purple-300 font-bold text-xs border border-purple-200 dark:border-[#27272A]">
                ${quizzesHechos} hechos (${quizzesAprob} aprob.)
              </span>
            </td>
            <td class="py-3 text-right">
              <button onclick="event.stopPropagation(); abrirDetalleProgresoAprendiz(${a.id})" class="btn-admin-blanco px-3 py-1.5 rounded-xl bg-white hover:bg-[#EFF6FF] text-[#0F172A] hover:text-[#0284C7] border border-[#CBD5E1] hover:border-[#0284C7] dark:bg-[#0D0E12] dark:hover:bg-[#061A33] dark:text-white dark:border-[#1E2028] dark:hover:border-[#0EA5E9] text-xs font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer" title="Ver progreso académico del estudiante">
                <i data-lucide="trending-up" class="w-3.5 h-3.5"></i>
                <span>Ver Progreso</span>
              </button>
            </td>
          </tr>
        `;
      }).join('');
    }

    cargarMetricasYGraficasMentor();
    cargarQuizzesMentor();
    cargarQuizzesAsignadosAlMentor();
    cargarCapacitacionesMentor(currentUser.id);
    refrescarIconos();
  } catch (e) {
    console.error('Error cargando alumnos del mentor:', e);
  }
}

async function cargarMetricasYGraficasMentor() {
  if (!currentUser) return;
  try {
    const res = await fetch(`${API_BASE}/api/mentor/${currentUser.id}/metricas-clase`);
    if (!res.ok) return;
    const data = await res.json();

    const elTot = document.getElementById('kpi-mentor-total-alumnos');
    if (elTot) elTot.innerText = `${data.total_alumnos || 0}`;
    const elCur = document.getElementById('kpi-mentor-promedio-cursos');
    if (elCur) elCur.innerText = `${data.promedio_avance_cursos || 0}%`;
    const elQz = document.getElementById('kpi-mentor-promedio-quizzes');
    if (elQz) elQz.innerText = `${data.promedio_calif_quizzes || 0}%`;
    const elTime = document.getElementById('kpi-mentor-tiempo-total');
    if (elTime) elTime.innerText = `${data.tiempo_total_horas || 0} hrs`;

    // Gráfica de Barras: Rendimiento Cursos vs Quizzes
    const ctxBar = document.getElementById('chart-mentor-rendimiento-clase');
    if (ctxBar && typeof Chart !== 'undefined') {
      if (chartMentorRendimiento) chartMentorRendimiento.destroy();
      const esOscuroBarMentor = (
        document.documentElement.getAttribute('data-theme') === 'dark' ||
        document.documentElement.classList.contains('dark')
      );
      const tickColorMentor = esOscuroBarMentor ? '#FFFFFF' : '#0F172A';
      const gridColorMentor = esOscuroBarMentor ? 'rgba(255, 255, 255, 0.08)' : 'rgba(15, 23, 42, 0.08)';
      chartMentorRendimiento = new Chart(ctxBar, {
        type: 'bar',
        data: {
          labels: data.labels && data.labels.length ? data.labels : ['Sin estudiantes'],
          datasets: [
            {
              label: 'Avance Cursos (%)',
              data: data.series_avance_cursos && data.series_avance_cursos.length ? data.series_avance_cursos : [0],
              backgroundColor: '#0284C7',
              borderRadius: 6
            },
            {
              label: 'Calificación Quizzes (%)',
              data: data.series_calif_quizzes && data.series_calif_quizzes.length ? data.series_calif_quizzes : [0],
              backgroundColor: '#8B5CF6',
              borderRadius: 6
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            y: {
              beginAtZero: true,
              max: 100,
              ticks: { color: tickColorMentor, callback: v => `${v}%` },
              grid: { color: gridColorMentor }
            },
            x: {
              ticks: { color: tickColorMentor, font: { size: 11, weight: '600' } },
              grid: { display: false }
            }
          },
          plugins: {
            legend: { position: 'top', labels: { color: tickColorMentor } }
          }
        }
      });
    }

    // Gráfica de Dona: Distribución Quizzes (Paleta fría armónica en Modo Oscuro, Modo Claro intacto)
    const ctxPie = document.getElementById('chart-mentor-distribucion-quizzes');
    if (ctxPie && typeof Chart !== 'undefined') {
      if (chartMentorQuizzes) chartMentorQuizzes.destroy();
      const dist = data.distribucion_quizzes || { aprobados: 0, no_aprobados: 0, pendientes: 0 };
      const totalDist = dist.aprobados + dist.no_aprobados + dist.pendientes;
      const esTemaOscuroPie = (
        document.documentElement.getAttribute('data-theme') === 'dark' ||
        document.documentElement.classList.contains('dark')
      );
      const coloresPie = esTemaOscuroPie
        ? (totalDist > 0 ? ['#10B981', '#8B5CF6', '#222634'] : ['#222634'])
        : (totalDist > 0 ? ['#10B981', '#F59E0B', '#94A3B8'] : ['#E2E8F0']);
      const bordePie = esTemaOscuroPie ? '#0D0E12' : '#FFFFFF';
      chartMentorQuizzes = new Chart(ctxPie, {
        type: 'doughnut',
        data: {
          labels: ['Aprobados', 'No Aprobados', 'Pendientes'],
          datasets: [{
            data: totalDist > 0 ? [dist.aprobados, dist.no_aprobados, dist.pendientes] : [1, 0, 0],
            backgroundColor: coloresPie,
            borderWidth: 2,
            borderColor: bordePie,
            hoverOffset: 4
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: '62%',
          plugins: {
            legend: {
              position: 'bottom',
              labels: {
                color: esTemaOscuroPie ? '#FFFFFF' : '#0F172A',
                usePointStyle: true,
                padding: 14,
                font: { size: 11, weight: '600' }
              }
            }
          }
        }
      });
    }
  } catch (err) {
    console.error('Error cargando métricas y gráficas del mentor:', err);
  }
}

function descargarInformeExcelMentor() {
  if (!currentUser) return;
  mostrarToast('Generando informe de mi clase en Excel (.xlsx) con gráficas nativas...', 'info');
  window.location.href = `${API_BASE}/api/mentor/${currentUser.id}/reporte-excel-clase`;
}

// Subtabs y Gestión de Formación de Mentores para Administradores Institucionales
let adminMentoresFormacionData = null;

function toggleAcordeonAdmin(idCuerpo, idIcono) {
  const cuerpo = document.getElementById(idCuerpo);
  const icono = document.getElementById(idIcono);
  if (!cuerpo) return;
  const ahoraOculto = cuerpo.classList.toggle('hidden');
  if (icono) {
    icono.style.transform = ahoraOculto ? 'rotate(0deg)' : 'rotate(180deg)';
  }
  refrescarIconos();
}

function cambiarSubTabAdminConvenio(tab) {
  if (tab === 'mentores') {
    const cuerpo = document.getElementById('cuerpo-acordeon-formacion-pedagogica');
    const icono = document.getElementById('icono-acordeon-formacion-pedagogica');
    if (cuerpo && cuerpo.classList.contains('hidden')) {
      cuerpo.classList.remove('hidden');
      if (icono) icono.style.transform = 'rotate(180deg)';
    }
    cargarMentoresRendimientoAdmin();
  }
  refrescarIconos();
}

async function cargarMentoresRendimientoAdmin() {
  if (!adminConvenioData || !adminConvenioData.organizacion) return;
  const orgId = adminConvenioData.organizacion.id;
  const tbody = document.getElementById('tabla-admin-mentores-formacion-body');
  if (!tbody) return;

  try {
    const res = await fetch(`${API_BASE}/api/admin/convenio/${orgId}/mentores-rendimiento`);
    if (!res.ok) throw new Error('Error consultando formación docente');
    const json = await res.json();
    adminMentoresFormacionData = json.data || [];

    const elTot = document.getElementById('kpi-admin-docentes-total');
    if (elTot) elTot.innerText = `${json.total_mentores || 0}`;
    const elProm = document.getElementById('kpi-admin-docentes-promedio');
    if (elProm) elProm.innerText = `${json.promedio_formacion_equipo || 0}%`;
    const elHoras = document.getElementById('kpi-admin-docentes-horas');
    if (elHoras) elHoras.innerText = `${json.total_horas_docentes || 0} hrs`;
    const elDest = document.getElementById('kpi-admin-docentes-destacados');
    if (elDest) elDest.innerText = `${json.mentores_destacados || 0}`;

    // Actualizar Cuadro de Honor del Mejor Mentor Docente
    if (adminMentoresFormacionData.length > 0) {
      const topMen = [...adminMentoresFormacionData].sort((a, b) => ((b.promedio_formacion_pct || 0) - (a.promedio_formacion_pct || 0)) || ((b.aprendices_a_cargo || 0) - (a.aprendices_a_cargo || 0)))[0];
      const elTopMenNom = document.getElementById('top-mentor-admin-nombre');
      const elTopMenCor = document.getElementById('top-mentor-admin-correo');
      const elTopMenAlu = document.getElementById('top-mentor-admin-alumnos');
      const elTopMenAv = document.getElementById('top-mentor-admin-avance');
      const elTopMenCur = document.getElementById('top-mentor-admin-cursos');
      const elTopMenRa = document.getElementById('top-mentor-admin-racha');
      const elTopMenAvWrap = document.getElementById('top-mentor-admin-avatar-wrap');

      if (elTopMenNom) elTopMenNom.innerText = topMen.nombre || 'Mentor';
      if (elTopMenCor) elTopMenCor.innerText = topMen.correo || '--';
      if (elTopMenAlu) elTopMenAlu.innerText = `${topMen.aprendices_a_cargo || 0}`;
      if (elTopMenAv) elTopMenAv.innerText = `${Math.round(topMen.promedio_formacion_pct || 0)}%`;
      if (elTopMenCur) elTopMenCur.innerText = `${topMen.cursos_completados || 0}`;
      if (elTopMenRa) elTopMenRa.innerText = `🔥 ${topMen.racha || 3}`;
      if (elTopMenAvWrap) {
        if (topMen.foto_perfil) {
          elTopMenAvWrap.innerHTML = `<img src="${topMen.foto_perfil}" class="w-full h-full object-cover">`;
        } else {
          elTopMenAvWrap.innerHTML = `<span id="top-mentor-admin-iniciales">${obtenerIniciales(topMen.nombre)}</span>`;
        }
      }
    }

    // Control de visibilidad del Cuadro de Honor:
    // Top 5 Mentores EXCLUSIVO para Administradores y Super Administradores; oculto para rol Mentor.
    // Los Mentores solo visualizan de forma exclusiva los datos y el rendimiento de sus propios estudiantes asignados.
    const rolActualUsuario = currentUser ? String(currentUser.rol || '').trim().toLowerCase() : '';
    const esMentorActivo = rolActualUsuario.includes('mentor');
    const esAdminAutorizado = rolActualUsuario.includes('admin') || rolActualUsuario.includes('super');
    const contTopMentores = document.getElementById('contenedor-cuadro-honor-mentores-admin');
    const contTopAlumnos = document.getElementById('contenedor-cuadro-honor-alumnos-admin');

    if (contTopMentores) {
      if (esAdminAutorizado && !esMentorActivo) {
        contTopMentores.classList.remove('hidden');
      } else {
        contTopMentores.classList.add('hidden');
      }
    }
    if (contTopAlumnos) {
      contTopAlumnos.classList.remove('hidden');
    }

    if (esAdminAutorizado && !esMentorActivo) {
      renderizarCuadroHonorTop5MentoresAdmin(adminMentoresFormacionData);
    }
    if (typeof renderizarCuadroHonorTop5AlumnosAdmin === 'function') {
      let listaAlumnosParaHonor = (adminConvenioData && adminConvenioData.aprendices && adminConvenioData.aprendices.length > 0) ? adminConvenioData.aprendices : (adminAprendicesFiltrados || []);
      if (esMentorActivo) {
        listaAlumnosParaHonor = listaAlumnosParaHonor.filter(a => a.mentor_id == currentUser.id || a.tutor_id == currentUser.id);
      }
      renderizarCuadroHonorTop5AlumnosAdmin(listaAlumnosParaHonor);
    }

    if (adminMentoresFormacionData.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" class="p-6 text-center text-slate-400">No hay mentores registrados en esta institución.</td></tr>`;
    } else {
      tbody.innerHTML = adminMentoresFormacionData.map(m => {
        const pct = Math.round(m.promedio_formacion_pct || 0);
        return `
          <tr ondblclick="abrirExpedienteUsuario(${m.id})" title="Doble clic para ver gráficas y métricas individuales" class="hover:bg-slate-50 dark:hover:bg-[#121216] transition-colors cursor-pointer">
            <td class="py-3">
              <div class="flex items-center gap-3">
                ${m.foto_perfil 
                  ? `<img src="${m.foto_perfil}" class="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0 shadow-2xs">` 
                  : `<div class="w-8 h-8 rounded-full bg-purple-100 text-purple-800 font-bold text-xs flex items-center justify-center shrink-0">${obtenerIniciales(m.nombre)}</div>`}
                <div class="min-w-0">
                  <strong class="font-bold text-[#0a192f] block truncate">${escapeHtml(m.nombre)}</strong>
                  <span class="font-mono text-[11px] text-slate-500 block truncate">${escapeHtml(m.correo)}</span>
                </div>
              </div>
            </td>
            <td class="py-3 font-semibold text-slate-700">${m.aprendices_a_cargo || 0} estudiantes</td>
            <td class="py-3">
              <div class="flex items-center space-x-2">
                <div class="progress-track-cyan w-20">
                  <div class="progress-bar-cyan" style="width: ${pct}%;"></div>
                </div>
                <span class="font-bold text-xs text-[#0a192f]">${pct}%</span>
              </div>
            </td>
            <td class="py-3 font-medium text-slate-600">${m.cursos_completados || 0} de ${m.total_cursos_docentes || 0}</td>
            <td class="py-3 font-semibold text-[#0a192f]">⏱️ ${m.horas_formacion || 0} hrs (${m.minutos_formacion || 0} min)</td>
            <td class="py-3">
              <span class="px-2.5 py-1 rounded-full text-[11px] font-bold ${m.badge_color === 'emerald' ? 'bg-emerald-100 text-emerald-800' : (m.badge_color === 'amber' ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-700')}">
                ${m.rendimiento}
              </span>
            </td>
            <td class="py-3 text-right">
              <div class="flex items-center justify-end gap-1.5 flex-wrap">
                <button onclick="abrirModalDetalleMentorAdmin(${m.id})" class="btn-admin-blanco px-2.5 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1 transition-all cursor-pointer" title="Ver formación, cursos y alumnos del mentor">
                  <i data-lucide="eye" class="w-3.5 h-3.5"></i>
                  <span>Ver Cursos</span>
                </button>
              </div>
            </td>
          </tr>
        `;
      }).join('');
    }
    refrescarIconos();
  } catch (err) {
    console.error('Error cargando formación de mentores:', err);
  }
}

function abrirModalDetalleMentorAdmin(mentorId) {
  if (!adminMentoresFormacionData) return;
  const m = adminMentoresFormacionData.find(item => item.id === mentorId);
  if (!m) return;

  document.getElementById('detalle-men-nombre').innerText = m.nombre;
  document.getElementById('detalle-men-correo').innerText = m.correo;
  document.getElementById('detalle-men-meta').innerText = `${adminConvenioData?.organizacion?.nombre || 'Institución'} · Programa de Capacitación Docente`;
  document.getElementById('detalle-men-promedio').innerText = `${Math.round(m.promedio_formacion_pct || 0)}%`;
  document.getElementById('detalle-men-cursos-completados').innerText = `${m.cursos_completados || 0} de ${m.total_cursos_docentes || 0}`;
  document.getElementById('detalle-men-tiempo').innerText = `${m.horas_formacion || 0} hrs`;
  document.getElementById('detalle-men-alumnos-count').innerText = `${m.aprendices_a_cargo || 0}`;

  const avEl = document.getElementById('detalle-men-avatar');
  if (avEl) {
    if (m.foto_perfil) {
      avEl.innerHTML = `<img src="${m.foto_perfil}" alt="${escapeHtml(m.nombre)}" class="w-full h-full object-cover rounded-2xl">`;
    } else {
      avEl.innerText = obtenerIniciales(m.nombre);
    }
  }

  const badgeEl = document.getElementById('detalle-men-badge-rendimiento');
  if (badgeEl) badgeEl.innerText = m.rendimiento;

  const lista = document.getElementById('detalle-men-lista-capacitaciones');
  const cursos = m.cursos_detalle || [];
  if (lista) {
    if (cursos.length === 0) {
      lista.innerHTML = `<div class="p-6 text-center text-slate-400 text-xs">No hay cursos pedagógicos asignados.</div>`;
    } else {
      lista.innerHTML = cursos.map(c => {
        const avance = Math.round(c.porcentaje_avance || 0);
        const comp = avance >= 80;
        return `
          <div class="p-3.5 rounded-xl border border-slate-200 bg-slate-50 flex flex-col justify-between">
            <div class="flex items-start justify-between gap-2">
              <div>
                <span class="text-[10px] font-bold uppercase tracking-wider text-purple-700">Trayectoria Docente</span>
                <h5 class="text-xs font-bold text-[#0a192f] mt-0.5">${escapeHtml(c.titulo)}</h5>
              </div>
              <span class="text-[10px] font-bold px-2 py-0.5 rounded ${comp ? 'bg-emerald-100 text-emerald-800' : (avance > 0 ? 'bg-amber-100 text-amber-800' : 'bg-slate-200 text-slate-600')}">
                ${comp ? '🏆 Completado' : (avance > 0 ? 'En Progreso' : 'Sin Iniciar')}
              </span>
            </div>
            <div class="mt-2.5">
              <div class="flex items-center justify-between text-[11px] mb-1">
                <span class="text-slate-500 font-medium">Módulos: ${c.modulos_completados} de ${c.total_modulos}</span>
                <span class="font-extrabold text-[#0a192f]">${avance}%</span>
              </div>
              <div class="progress-track-cyan">
                <div class="progress-bar-cyan" style="width: ${avance}%;"></div>
              </div>
              <p class="text-[10px] text-slate-400 mt-1 font-medium">${c.tiempo_minutos || 0} minutos dedicados</p>
            </div>
          </div>
        `;
      }).join('');
    }
  }

  document.getElementById('modal-detalle-mentor-capacitaciones')?.classList.remove('hidden');
  refrescarIconos();
}

function descargarInformeExcelMentoresAdmin() {
  if (!adminConvenioData || !adminConvenioData.organizacion) return;
  const orgId = adminConvenioData.organizacion.id;
  mostrarToast('Generando reporte oficial de mentores y formación en Excel (.xlsx)...', 'info');
  window.location.href = `${API_BASE}/api/admin/convenio/${orgId}/reporte-excel-mentores`;
}

function toggleColeccionMentorCap(coleccionId) {
  const idNum = Number(coleccionId);
  const cuerpo = document.getElementById(`cuerpo-col-mentor-${idNum}`);
  const icono = document.getElementById(`ico-col-mentor-${idNum}`);
  if (!cuerpo) return;
  if (!window._coleccionesMentorAbiertas) window._coleccionesMentorAbiertas = new Set();
  const ahoraOculto = cuerpo.classList.toggle('hidden');
  if (ahoraOculto) window._coleccionesMentorAbiertas.delete(idNum);
  else window._coleccionesMentorAbiertas.add(idNum);
  if (icono) icono.style.transform = ahoraOculto ? 'rotate(0deg)' : 'rotate(180deg)';
  refrescarIconos();
}
window.toggleColeccionMentorCap = toggleColeccionMentorCap;

async function cargarCapacitacionesMentor(mentorId) {
  const grid = document.getElementById('grid-mentor-capacitaciones');
  if (!grid) return;

  try {
    const res = await fetch(`${API_BASE}/api/mentores/mis-capacitaciones/${mentorId}`);
    const json = await res.json();
    const materiales = json.data || [];

    if (materiales.length === 0) {
      grid.innerHTML = `<div class="p-6 text-center text-slate-400 col-span-full text-xs">No hay capacitaciones para mentores asignadas en este momento.</div>`;
      return;
    }

    grid.innerHTML = materiales.map(m => {
      const totMod = Math.max(1, Number(m.total_modulos || 3));
      const modComp = Number(m.modulos_completados || 0);
      const avance = Math.round(Number(m.porcentaje_avance || 0));
      const completado = avance >= 100 || modComp >= totMod;
      const enProgreso = (avance > 0 || modComp > 0) && !completado;
      const estaAbierta = Boolean(window._coleccionesMentorAbiertas && window._coleccionesMentorAbiertas.has(Number(m.id)));
      const certsMap = {};
      (Array.isArray(m.certificados_modulos) ? m.certificados_modulos : []).forEach(cm => {
        certsMap[Number(cm.modulo_numero)] = cm;
      });

      let modsHtml = '';
      for (let num = 1; num <= totMod; num++) {
        const cert = certsMap[num] || null;
        const est = cert ? (cert.estado_validacion || 'Subido') : 'Pendiente';
        const esVal = est === 'Validado';
        const esSub = est === 'Subido';
        const badgeCls = esVal
          ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-[#0B1712] dark:text-emerald-400 dark:border-[#1E3A2F]'
          : (esSub
            ? 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-[#061A33] dark:text-sky-400 dark:border-[#0EA5E9]'
            : 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-[#121318] dark:text-slate-300 dark:border-[#27272A]');
        const inputId = `input-cert-pdf-mentor-${m.id}-${num}`;
        modsHtml += `
          <div class="modulo-pdf-acordeon rounded-xl border border-slate-200 dark:border-[#1E2028] bg-white dark:bg-[#0D0E12] overflow-hidden">
            <button type="button" onclick="toggleAcordeonModuloCert('m${m.id}', ${num})" class="w-full px-3 py-2 flex items-center justify-between gap-2 text-left hover:bg-slate-50 dark:hover:bg-[#061A33] transition-colors cursor-pointer">
              <div class="flex items-center gap-2 min-w-0">
                <i data-lucide="${esVal ? 'badge-check' : (esSub ? 'file-check-2' : 'file-text')}" class="w-3.5 h-3.5 ${esVal ? 'text-emerald-600 dark:text-emerald-400' : (esSub ? 'text-sky-600 dark:text-sky-400' : 'text-slate-400')} shrink-0"></i>
                <span class="text-xs font-bold text-[#0F172A] dark:text-white truncate">Módulo ${num}</span>
              </div>
              <div class="flex items-center gap-2 shrink-0">
                <span class="px-2 py-0.5 rounded-full text-[10px] font-bold border ${badgeCls}">${esVal ? 'Validado ✓' : (esSub ? 'Certificado PDF Subido' : 'Pendiente')}</span>
                <i id="ico-acordeon-mod-m${m.id}-${num}" data-lucide="chevron-down" class="w-3.5 h-3.5 text-slate-400 transition-transform duration-200"></i>
              </div>
            </button>
            <div id="acordeon-mod-m${m.id}-${num}" class="hidden px-3 py-2.5 border-t border-slate-100 dark:border-[#1E2028] bg-slate-50/60 dark:bg-[#08080A] space-y-2">
              <input type="file" id="${inputId}" accept=".pdf,application/pdf" onchange="subirCertificadoModuloPDF(event, ${m.id}, ${num}, 'mentor')" class="hidden">
              ${cert ? `
                <div class="flex items-center justify-between gap-2 flex-wrap text-[11px]">
                  <div class="min-w-0">
                    <p class="font-bold text-[#0F172A] dark:text-white truncate">📄 ${escapeHtml(cert.archivo_pdf_nombre || 'certificado.pdf')}</p>
                    <p class="text-[10px] text-slate-500 dark:text-slate-400">Subido: ${escapeHtml(cert.fecha_subida || '')}${esVal && cert.validado_por_nombre ? ` · Validado por ${escapeHtml(cert.validado_por_nombre)}` : ''}</p>
                  </div>
                  <a href="${API_BASE}/api/modulos/certificado/${cert.id}/descargar" target="_blank" rel="noopener noreferrer" class="btn-admin-blanco px-2.5 py-1 rounded-lg bg-white hover:bg-[#EFF6FF] text-[#0F172A] hover:text-[#0284C7] border border-[#CBD5E1] dark:bg-[#0D0E12] dark:hover:bg-[#061A33] dark:text-white dark:border-[#1E2028] dark:hover:border-[#0EA5E9] text-[10px] font-bold inline-flex items-center gap-1">
                    <i data-lucide="download" class="w-3 h-3"></i>
                    <span>Ver PDF</span>
                  </a>
                </div>
              ` : `<p class="text-[11px] text-slate-500 dark:text-slate-400">Carga tu certificado de formación docente en formato <strong>PDF (.pdf)</strong> para que el Administrador Institucional lo valide.</p>`}
              <div class="flex items-center justify-between gap-2 pt-0.5">
                <button type="button" onclick="document.getElementById('${inputId}').click()" class="btn-admin-blanco px-3 py-1.5 rounded-lg bg-white hover:bg-[#EFF6FF] text-[#0F172A] hover:text-[#0284C7] border border-[#CBD5E1] hover:border-[#0284C7] dark:bg-[#0D0E12] dark:hover:bg-[#061A33] dark:text-white dark:border-[#1E2028] dark:hover:border-[#0EA5E9] text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer">
                  <i data-lucide="upload" class="w-3.5 h-3.5"></i>
                  <span>${cert ? 'Reemplazar Certificado (.pdf)' : 'Subir Certificado (.pdf)'}</span>
                </button>
                <span class="text-[10px] text-slate-400">Solo .pdf</span>
              </div>
            </div>
          </div>
        `;
      }

      const pillCls = completado
        ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-[#0B1712] dark:text-emerald-400 dark:border-[#1E3A2F]'
        : (enProgreso
          ? 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-[#061A33] dark:text-sky-400 dark:border-[#0EA5E9]'
          : 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-[#121318] dark:text-slate-300 dark:border-[#27272A]');

      return `
        <div class="corp-card p-5 flex flex-col justify-between bg-white dark:bg-[#0D0E12] border border-[#E2E8F0] dark:border-[#1E2028] transition-all space-y-3">
          <div class="space-y-2.5">
            <div class="flex items-center justify-between gap-2">
              <span class="text-[10px] font-bold text-purple-700 dark:text-purple-400 uppercase tracking-wider">${escapeHtml(m.tipo_material || 'Formación Docente')}</span>
              <span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${pillCls}">${completado ? 'Completado (100%)' : (enProgreso ? `En Progreso (${avance}%)` : 'Disponible')}</span>
            </div>
            <h4 class="text-sm font-bold text-[#0F172A] dark:text-white leading-snug">${escapeHtml(m.titulo)}</h4>
            <div class="progress-track-cyan mb-1">
              <div class="progress-bar-cyan" style="width: ${avance}%;"></div>
            </div>
            <div class="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 font-medium">
              <span>Progreso Docente: <strong class="text-[#0F172A] dark:text-white">${avance}%</strong> (${modComp}/${totMod} módulos)</span>
            </div>
            <div class="p-3 bg-slate-50 dark:bg-[#08080A] rounded-xl border border-slate-200/80 dark:border-[#1E2028] space-y-1.5">
              <span class="text-[11px] font-bold text-slate-700 dark:text-white block">Certificados PDF por Módulo (${totMod}):</span>
              ${modsHtml}
            </div>
          </div>
          <div class="pt-2 border-t border-slate-100 dark:border-[#1E2028]">
            <a href="${m.enlace_url || '#'}" target="_blank" rel="noopener noreferrer" class="btn-admin-blanco w-full py-2.5 px-4 rounded-xl bg-white hover:bg-[#EFF6FF] text-[#0F172A] hover:text-[#0284C7] border border-[#CBD5E1] hover:border-[#0284C7] dark:bg-[#0D0E12] dark:hover:bg-[#061A33] dark:text-white dark:border-[#1E2028] dark:hover:border-[#0EA5E9] text-xs font-bold flex items-center justify-center gap-2 transition-all">
              <span>Ir a los módulos de aprendizaje</span>
              <i data-lucide="external-link" class="w-3.5 h-3.5"></i>
            </a>
          </div>
        </div>
      `;
    }).join('');
    refrescarIconos();
  } catch (e) {
    console.error('Error cargando capacitaciones de mentor:', e);
  }
}

// =====================================================================
// 10. MÉTRICAS VISUALES & GRÁFICAS INTERACTIVAS (CHART.JS)
// =====================================================================
async function actualizarMetricas() {
  try {
    const res = await fetch(`${API_BASE}/api/metricas/graficas-progreso`);
    const json = await res.json();

    const dist = json.distribucion || {};
    const cursosStats = json.cursos_estadisticas || [];
    const topAprendices = json.top_aprendices || [];

    // Actualizar contadores
    const statOrgs = document.getElementById('stat-total-orgs');
    if (statOrgs) statOrgs.innerText = allOrganizations.length || 0;

    const statUsers = document.getElementById('stat-total-usuarios');
    if (statUsers) statUsers.innerText = json.total_aprendices || 0;

    const statMentores = document.getElementById('stat-total-mentores');
    if (statMentores) statMentores.innerText = (allHierarchyData.mentores || []).length || 0;

    const resAudit = await fetch(`${API_BASE}/api/auditoria/listar`);
    const dataAudit = await resAudit.json();
    const statAudit = document.getElementById('stat-total-auditoria');
    if (statAudit) statAudit.innerText = dataAudit.total || 0;

    // Renderizar Gráfica 1: Dona de Distribución de Avance
    renderizarGraficaDona(dist);

    // Renderizar Gráfica 2: Barras de Progreso por Curso
    renderizarGraficaBarras(cursosStats);

    // Renderizar Tabla Top Aprendices
    renderizarTopAprendices(topAprendices);
  } catch (e) {
    console.error('Error cargando métricas:', e);
  }
}

function renderizarGraficaDona(dist) {
  const canvas = document.getElementById('chartProgresoDona');
  if (!canvas || !window.Chart) return;

  if (chartDonaInstance) {
    chartDonaInstance.destroy();
  }

  const ctx = canvas.getContext('2d');
  const esOscuroDonaGen = (
    document.documentElement.getAttribute('data-theme') === 'dark' ||
    document.documentElement.classList.contains('dark') ||
    document.body.classList.contains('tema-oscuro')
  );
  chartDonaInstance = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: ['Completado (≥90%)', 'Avanzado (60-89%)', 'En Progreso (25-59%)', 'Inicial (<25%)'],
      datasets: [{
        data: [
          dist.completados || 0,
          dist.avanzados || 0,
          dist.en_progreso || 0,
          dist.iniciales || 0
        ],
        backgroundColor: ['#00b4d8', '#38bdf8', '#f59e0b', '#cbd5e1'],
        borderWidth: 2,
        borderColor: esOscuroDonaGen ? '#0D0E12' : '#ffffff'
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'bottom',
          labels: {
            boxWidth: 12,
            color: esOscuroDonaGen ? '#FFFFFF' : '#0F172A',
            font: { size: 11, family: 'Plus Jakarta Sans', weight: '600' }
          }
        }
      }
    }
  });
}

function renderizarGraficaBarras(cursosStats) {
  const canvas = document.getElementById('chartProgresoBarras');
  if (!canvas || !window.Chart) return;

  if (chartBarrasInstance) {
    chartBarrasInstance.destroy();
  }

  const titulos = cursosStats.map(c => c.titulo.length > 25 ? c.titulo.substring(0, 25) + '...' : c.titulo);
  const avances = cursosStats.map(c => Math.round(c.promedio_curso || 0));

  const ctx = canvas.getContext('2d');
  const esOscuroBarGen = (
    document.documentElement.getAttribute('data-theme') === 'dark' ||
    document.documentElement.classList.contains('dark') ||
    document.body.classList.contains('tema-oscuro')
  );
  const tickColorGen = esOscuroBarGen ? '#FFFFFF' : '#334155';
  const gridColorGen = esOscuroBarGen ? 'rgba(255, 255, 255, 0.08)' : 'rgba(15, 23, 42, 0.08)';
  chartBarrasInstance = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: titulos.length > 0 ? titulos : ['Sin cursos con avance'],
      datasets: [{
        label: '% Avance Promedio',
        data: avances.length > 0 ? avances : [0],
        backgroundColor: '#00b4d8',
        borderRadius: 8
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      indexAxis: 'y',
      scales: {
        x: {
          beginAtZero: true,
          max: 100,
          ticks: { color: tickColorGen, font: { size: 10 }, callback: v => v + '%' },
          grid: { color: gridColorGen }
        },
        y: {
          ticks: { color: tickColorGen, font: { size: 10, family: 'Plus Jakarta Sans', weight: '600' } },
          grid: { display: false }
        }
      },
      plugins: {
        legend: { display: false }
      }
    }
  });
}

function renderizarTopAprendices(top) {
  const tbody = document.getElementById('tabla-top-aprendices-body');
  if (!tbody) return;

  if (!top || top.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5" class="p-4 text-center text-slate-400">No hay registros de aprendices estudiantiles activos.</td></tr>`;
    return;
  }

  const medallas = ['🥇 #1', '🥈 #2', '🥉 #3'];
  tbody.innerHTML = top.slice(0, 10).map((a, idx) => {
    const avance = Math.round(a.promedio_avance || 0);
    const puesto = idx + 1;
    const badgePuesto = puesto <= 3 ? medallas[idx] : `#${puesto}`;
    return `
      <tr ondblclick="${a.id ? `abrirExpedienteUsuario(${a.id})` : ''}" title="Doble clic para ver gráficas y métricas individuales" class="hover:bg-slate-50 dark:hover:bg-[#121216] transition-colors cursor-pointer">
        <td class="py-2.5 px-3 text-center font-black text-xs text-sky-700 dark:text-sky-400">${badgePuesto}</td>
        <td class="py-2.5 px-3">
          <strong class="font-bold text-[#0F172A] dark:text-white block">${escapeHtml(a.nombre || 'Aprendiz')}</strong>
          ${a.correo ? `<span class="text-[10px] font-mono text-slate-400">${escapeHtml(a.correo)}</span>` : ''}
        </td>
        <td class="py-2.5 px-3 text-slate-600 dark:text-slate-300">${escapeHtml(a.mentor_nombre || a.organizacion_nombre || 'Sin asignar')}</td>
        <td class="py-2.5 px-3">
          <div class="flex items-center space-x-2">
            <div class="progress-track-cyan w-20">
              <div class="progress-bar-cyan" style="width: ${avance}%;"></div>
            </div>
            <span class="font-bold text-xs text-[#0F172A] dark:text-white">${avance}%</span>
          </div>
        </td>
        <td class="py-2.5 px-3 text-slate-600 dark:text-slate-300 font-medium">${a.total_minutos !== undefined ? `${a.total_minutos || 0} min` : `${a.total_modulos_completados || 0} / ${a.total_modulos_asignados || 0} mód.`}</td>
      </tr>
    `;
  }).join('');
}

// =====================================================================
// 11. CATÁLOGO DE CONTENIDOS & CREACIÓN
// =====================================================================
async function cargarMateriales() {
  try {
    const esSuperAdmin = currentUser && currentUser.rol === 'Super Administrador';
    const puedeEliminar = currentUser && (currentUser.rol === 'Super Administrador' || currentUser.rol === 'Administrador');
    const esAprendiz = currentUser && (currentUser.rol === 'Aprendiz' || currentUser.rol === 'Estudiante');
    const puedeEnviarOrg = currentUser && (currentUser.rol === 'Super Administrador' || currentUser.rol === 'Administrador' || currentUser.rol === 'Mentor');

    let urlCatalogo = `${API_BASE}/api/material/catalogo`;
    if (!esSuperAdmin && currentUser && currentUser.organizacion_id) {
      urlCatalogo += `?organizacion_id=${encodeURIComponent(currentUser.organizacion_id)}`;
    }
    const res = await fetch(urlCatalogo);
    const json = await res.json();
    const grid = document.getElementById('grid-materiales-corp');
    if (!grid) return;

    const mats = json.data || [];
    catalogoColeccionesActuales = mats;

    const contAccionesCatalogo = document.getElementById('contenedor-acciones-catalogo');
    const esMentorCat = currentUser && currentUser.rol === 'Mentor';
    if (contAccionesCatalogo) {
      if (esAprendiz || esMentorCat) {
        contAccionesCatalogo.classList.add('hidden');
      } else {
        contAccionesCatalogo.classList.remove('hidden');
      }
    }
    const btnEnviarCat = document.getElementById('btn-enviar-coleccion-catalogo');
    if (btnEnviarCat) {
      btnEnviarCat.classList.toggle('hidden', esAprendiz || esMentorCat);
    }

    const btnSubirMaterial = document.getElementById('btn-subir-material-catalogo');
    if (btnSubirMaterial) {
      if (esSuperAdmin) {
        btnSubirMaterial.classList.remove('hidden');
      } else {
        btnSubirMaterial.classList.add('hidden');
      }
    }

    if (mats.length === 0) {
      grid.innerHTML = esSuperAdmin
        ? `
          <div class="col-span-full p-10 rounded-2xl bg-white dark:bg-[#0B0B0E] border border-dashed border-slate-300 dark:border-[#1C1C22] text-center space-y-3">
            <div class="w-12 h-12 rounded-2xl bg-sky-50 dark:bg-[#121216] border border-sky-200 dark:border-[#22222A] text-sky-600 dark:text-sky-400 mx-auto flex items-center justify-center">
              <i data-lucide="folder-plus" class="w-6 h-6"></i>
            </div>
            <h4 class="text-sm font-bold text-[#0a192f] dark:text-white">Tu Catálogo de Contenidos está vacío</h4>
            <p class="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">Aún no has creado colecciones o materiales reales en Azure SQL. Pulsa <strong>+ Subir Nuevo Material</strong> para comenzar.</p>
            <button type="button" onclick="abrirModalCrearMaterial()" class="px-4 py-2 rounded-xl bg-[#0D0E12] hover:bg-[#061A33] border border-[#22242C] hover:border-[#0EA5E9] text-white text-xs font-bold transition-all inline-flex items-center gap-1.5 cursor-pointer">
              <i data-lucide="plus" class="w-3.5 h-3.5"></i>
              <span>+ Subir Nuevo Material</span>
            </button>
          </div>
        `
        : `<div class="p-8 text-center text-slate-400 col-span-full font-medium rounded-2xl bg-white dark:bg-[#0B0B0E] border border-slate-200 dark:border-[#1C1C22]">Aún no se han recibido colecciones asignadas para esta institución.</div>`;
      refrescarIconos();
      return;
    }

    grid.innerHTML = mats.map(m => {
      const yaFueEnviada = Number(m.total_instituciones_enviadas || 0) > 0;
      const botonEditar = esSuperAdmin ? `
        <button onclick="abrirModalEditarMaterial(${m.id})" title="Editar colección en el catálogo" class="p-1.5 rounded-lg text-slate-400 hover:text-cyan-600 hover:bg-cyan-50 dark:hover:bg-slate-800 transition-colors cursor-pointer">
          <i data-lucide="edit-3" class="w-3.5 h-3.5"></i>
        </button>
      ` : '';
      const botonEliminar = puedeEliminar ? `
        <button onclick="confirmarEliminarMaterial(${m.id}, '${escapeHtml(m.titulo)}')" title="${yaFueEnviada ? 'Limpiar del catálogo global (se conserva en la institución receptora)' : 'Eliminar colección del catálogo'}" class="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-slate-800 transition-colors cursor-pointer">
          <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
        </button>
      ` : '';

      const txtBtnEnviar = esSuperAdmin
        ? t('cat_btn_enviar_org', 'Enviar a Org')
        : (currentUser?.rol === 'Administrador' ? 'Distribuir (Mentores / Aprendices)' : 'Asignar a Aprendices');
      const botonEnviarOrg = (puedeEnviarOrg && !esAprendiz) ? `
        <button onclick="abrirModalEnviarColeccion(${m.id})" class="btn-catalogo-enviar" title="${t('cat_btn_enviar_org_title', 'Enviar / Asignar esta colección a una institución')}">
          <i data-lucide="send" class="w-3.5 h-3.5"></i>
          <span>${txtBtnEnviar}</span>
        </button>
      ` : '';

      const etiquetaRol = m.etiqueta_destino || (
        m.rol_destino === 'Mentor' ? 'Para Mentores' : (m.rol_destino === 'Aprendiz' ? 'Para Aprendices' : 'Para Todos')
      );
      const iconoRol = etiquetaRol.includes('Mentor') ? '👨‍🏫' : (etiquetaRol.includes('Aprendiz') ? '🎓' : '🌐');
      const rolDestinoTexto = `${iconoRol} ${etiquetaRol}`;

      const badgeEnviada = (esSuperAdmin && yaFueEnviada) ? `
        <span class="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800" title="Último envío: ${escapeHtml(m.ultima_fecha_envio || '')}">
          ✓ Enviada (${m.total_instituciones_enviadas})
        </span>
      ` : '';

      const mensajeSuperAdminHtml = m.mensaje_superadmin ? `
        <div class="mt-2 mb-2 p-2.5 rounded-xl bg-amber-50/80 dark:bg-slate-800/90 border border-amber-200 dark:border-cyan-800 text-[11px] text-slate-700 dark:text-slate-200">
          <strong class="font-bold text-amber-900 dark:text-cyan-300 block">💬 Instrucción de Consultoría:</strong>
          <span>${escapeHtml(m.mensaje_superadmin)}</span>
        </div>
      ` : '';

      return `
        <div class="corp-card p-5 flex flex-col justify-between hover:shadow-md transition-shadow relative">
          <div>
            <div class="flex items-center justify-between mb-1.5 flex-wrap gap-1">
              <span class="text-[10px] font-bold text-cyan-600 uppercase tracking-wider">${escapeHtml(m.tipo_material || 'Curso')}</span>
              <div class="flex items-center space-x-1 flex-wrap">
                <span class="px-2 py-0.5 rounded text-[10px] font-extrabold badge-catalogo-modulos">
                  ${m.total_modulos || 3} ${t('cat_modulos', 'Módulos')}
                </span>
                <span class="text-[10px] font-bold px-2 py-0.5 rounded badge-catalogo-rol">
                  ${escapeHtml(rolDestinoTexto)}
                </span>
                ${badgeEnviada}
                ${botonEditar}
                ${botonEliminar}
              </div>
            </div>
            <h4 class="text-sm font-bold text-[#0a192f] dark:text-white mt-1 mb-2 leading-snug">${escapeHtml(m.titulo)}</h4>
            ${m.organizacion_nombre ? `<p class="text-[11px] text-slate-400 mb-2 font-medium">${t('cat_institucion', 'Institución')}: <span class="text-slate-600 dark:text-slate-300 font-semibold">${escapeHtml(m.organizacion_nombre)}</span></p>` : `<p class="text-[11px] text-cyan-600 dark:text-cyan-400 mb-2 font-medium">${t('cat_acceso_global', 'En Catálogo Global (Lista para asignar)')}</p>`}
            ${mensajeSuperAdminHtml}
          </div>
          <div class="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 flex-wrap">
            <a href="${m.enlace_url}" target="_blank" class="btn-catalogo-explorar flex-1">
              <span>${t('cat_explorar_material', 'Explorar Material')}</span>
              <i data-lucide="external-link" class="w-3.5 h-3.5"></i>
            </a>
            ${botonEnviarOrg}
          </div>
        </div>
      `;
    }).join('');
    refrescarIconos();
  } catch (e) {
    console.error('Error cargando catálogo:', e);
  }
}

function abrirModalCrearMaterial() {
  if (currentUser && currentUser.rol !== 'Super Administrador') {
    mostrarToast('Acceso exclusivo: Solo el Super Administrador está facultado para subir y habilitar contenidos en el catálogo global de la plataforma.', 'advertencia');
    return;
  }
  const editIdInput = document.getElementById('mat-edit-id');
  if (editIdInput) editIdInput.value = '';
  const titModal = document.getElementById('modal-crear-material-titulo');
  if (titModal) titModal.innerText = 'Crear / Guardar Colección en Catálogo';
  const btnSubmit = document.getElementById('btn-submit-crear-material');
  if (btnSubmit) btnSubmit.innerText = 'Guardar Colección en Catálogo';
  const inTit = document.getElementById('mat-titulo');
  const inUrl = document.getElementById('mat-url');
  const inMod = document.getElementById('mat-modulos');
  const inOrg = document.getElementById('mat-asignar-org');
  if (inTit) inTit.value = '';
  if (inUrl) inUrl.value = '';
  if (inMod) inMod.value = '3';
  if (inOrg) inOrg.value = '';
  document.getElementById('modal-crear-material').classList.remove('hidden');
}

function abrirModalEditarMaterial(materialId) {
  if (currentUser && currentUser.rol !== 'Super Administrador') {
    mostrarToast('Solo el Super Administrador puede editar colecciones del catálogo global.', 'advertencia');
    return;
  }
  const col = (catalogoColeccionesActuales || []).find(c => Number(c.id) === Number(materialId));
  if (!col) {
    mostrarToast('No se encontró la colección seleccionada en el catálogo.', 'error');
    return;
  }
  const editIdInput = document.getElementById('mat-edit-id');
  if (editIdInput) editIdInput.value = String(col.id);
  const titModal = document.getElementById('modal-crear-material-titulo');
  if (titModal) titModal.innerText = 'Editar Colección del Catálogo';
  const btnSubmit = document.getElementById('btn-submit-crear-material');
  if (btnSubmit) btnSubmit.innerText = 'Guardar Cambios en Tiempo Real';

  const inTit = document.getElementById('mat-titulo');
  const inTipo = document.getElementById('mat-tipo');
  const inRol = document.getElementById('mat-rol-destino');
  const inUrl = document.getElementById('mat-url');
  const inMod = document.getElementById('mat-modulos');
  const inOrg = document.getElementById('mat-asignar-org');

  if (inTit) inTit.value = col.titulo || '';
  if (inTipo && col.tipo_material) inTipo.value = col.tipo_material;
  if (inRol && col.rol_destino) inRol.value = col.rol_destino;
  if (inUrl) inUrl.value = col.enlace_url || '';
  if (inMod) inMod.value = String(col.total_modulos || 3);
  if (inOrg) inOrg.value = col.organizacion_id ? String(col.organizacion_id) : '';

  document.getElementById('modal-crear-material').classList.remove('hidden');
}

async function guardarNuevoMaterial(event) {
  event.preventDefault();
  if (currentUser && currentUser.rol !== 'Super Administrador') {
    mostrarToast('Acceso exclusivo: Solo el Super Administrador está facultado para subir y habilitar contenidos en el catálogo global.', 'error');
    return;
  }
  const editId = document.getElementById('mat-edit-id')?.value?.trim() || '';
  const titulo = document.getElementById('mat-titulo').value.trim();
  const tipo_material = document.getElementById('mat-tipo').value;
  const enlace_url = document.getElementById('mat-url').value.trim();
  const rol_destino = document.getElementById('mat-rol-destino').value;
  const total_modulos = parseInt(document.getElementById('mat-modulos')?.value || 3);
  const orgVal = document.getElementById('mat-asignar-org')?.value || '';
  const organizacion_id = orgVal ? parseInt(orgVal) : null;

  try {
    const endpoint = editId
      ? `${API_BASE}/api/superadmin/material/${editId}`
      : `${API_BASE}/api/superadmin/material/crear`;
    const method = editId ? 'PUT' : 'POST';

    const res = await fetch(endpoint, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ titulo, tipo_material, enlace_url, rol_destino, total_modulos, organizacion_id })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || 'Error al guardar colección');

    mostrarToast(data.mensaje || (editId ? '✓ Colección actualizada en tiempo real.' : '✓ Colección guardada en el Catálogo Global.'), 'exito');
    cerrarModal('modal-crear-material');
    if (document.getElementById('mat-edit-id')) document.getElementById('mat-edit-id').value = '';
    document.getElementById('mat-titulo').value = '';
    document.getElementById('mat-url').value = '';
    await cargarMateriales();
  } catch (err) {
    mostrarToast(err.message, 'error');
  }
}

// ---------------------------------------------------------------------
// ENVIAR / ASIGNAR COLECCIÓN CON FLUJO JERÁRQUICO Y ALERTA ANTI-DUPLICADOS
// Flujo: Super Admin -> Institución (Admins) -> Mentores -> Aprendices
// ---------------------------------------------------------------------
let integrantesOrgCache = {};

async function abrirModalEnviarColeccion(materialId = null) {
  if (currentUser && (currentUser.rol === 'Aprendiz' || currentUser.rol === 'Estudiante')) {
    mostrarToast('Los aprendices no tienen permisos para enviar o asignar colecciones.', 'error');
    return;
  }
  try {
    const rolUsuario = currentUser?.rol || 'Super Administrador';
    const orgUsuarioId = currentUser?.organizacion_id;

    // Configurar visibilidad de opciones jerárquicas según el rol
    const contNivelJer = document.getElementById('contenedor-nivel-jerarquico-envio');
    const contMsgSuper = document.getElementById('contenedor-mensaje-superadmin-envio');
    const titModalEnv = document.getElementById('titulo-modal-enviar-coleccion');
    const subModalEnv = document.getElementById('subtitulo-modal-enviar-coleccion');
    const lblInst = document.getElementById('lbl-dest-institucion');
    const lblMent = document.getElementById('lbl-dest-mentores');
    const lblApren = document.getElementById('lbl-dest-aprendices');
    const lblTodos = document.getElementById('lbl-dest-todos');
    const badgeRolInfo = document.getElementById('badge-enviar-org-rol-info');

    let nivelPorDefecto = 'Institución';

    if (rolUsuario === 'Super Administrador') {
      if (contNivelJer) contNivelJer.classList.add('hidden');
      if (contMsgSuper) contMsgSuper.classList.remove('hidden');
      if (titModalEnv) titModalEnv.innerText = 'Enviar Colección a Institución';
      if (subModalEnv) subModalEnv.innerText = 'Entrega directa al cuerpo administrativo de la institución con indicación adjunta.';
      if (badgeRolInfo) badgeRolInfo.innerText = 'Rol: Super Administrador';
      nivelPorDefecto = 'Institución';
    } else if (rolUsuario === 'Administrador') {
      // El Administrador Institucional distribuye a sus Mentores, Aprendices o Todos
      if (contNivelJer) contNivelJer.classList.remove('hidden');
      if (contMsgSuper) contMsgSuper.classList.add('hidden');
      if (titModalEnv) titModalEnv.innerText = 'Distribuir Colección en la Institución';
      if (subModalEnv) subModalEnv.innerText = 'Decide internamente si asignar este material a Mentores, Aprendices o Todos.';
      if (lblInst) lblInst.classList.add('hidden');
      if (lblMent) lblMent.classList.remove('hidden');
      if (lblApren) lblApren.classList.remove('hidden');
      if (lblTodos) lblTodos.classList.remove('hidden');
      if (badgeRolInfo) badgeRolInfo.innerText = 'Rol: Administrador Institucional';
      nivelPorDefecto = 'Mentores';
    } else if (rolUsuario === 'Mentor') {
      // El Mentor distribuye directamente a sus Aprendices
      if (contNivelJer) contNivelJer.classList.remove('hidden');
      if (contMsgSuper) contMsgSuper.classList.add('hidden');
      if (lblInst) lblInst.classList.add('hidden');
      if (lblMent) lblMent.classList.add('hidden');
      if (lblApren) lblApren.classList.remove('hidden');
      if (lblTodos) lblTodos.classList.add('hidden');
      if (badgeRolInfo) badgeRolInfo.innerText = 'Rol: Mentor / Tutor';
      nivelPorDefecto = 'Aprendices';
    }

    // Configurar organizaciones
    const selectOrg = document.getElementById('select-enviar-org');
    if (selectOrg) {
      if (allOrganizations.length === 0) {
        const resOrg = await fetch(`${API_BASE}/api/organizaciones/listar`);
        const jsonOrg = await resOrg.json();
        allOrganizations = jsonOrg.data || [];
      }
      selectOrg.innerHTML = '<option value="">Elegir colegio, empresa o institución...</option>' +
        allOrganizations.map(o => `<option value="${o.id}">🏛️ ${o.nombre} (${o.tipo_organizacion || 'Institución'})</option>`).join('');

      if (rolUsuario === 'Super Administrador') {
        selectOrg.disabled = false;
        const orgActual = document.getElementById('select-analitica-org')?.value;
        if (orgActual) {
          selectOrg.value = orgActual;
        } else if (allOrganizations.length > 0) {
          selectOrg.value = allOrganizations[0].id;
        }
      } else {
        // Para administradores y mentores, la organización queda fijada a su institución
        if (orgUsuarioId) {
          selectOrg.value = orgUsuarioId;
          selectOrg.disabled = true;
        }
      }
    }

    // Configurar catálogo de colecciones
    const selectCol = document.getElementById('select-enviar-coleccion');
    if (selectCol) {
      if (catalogoColeccionesActuales.length === 0) {
        const resMat = await fetch(`${API_BASE}/api/material/catalogo`);
        const jsonMat = await resMat.json();
        catalogoColeccionesActuales = jsonMat.data || [];
      }
      selectCol.innerHTML = '<option value="">Elegir colección de Microsoft Learn...</option>' +
        catalogoColeccionesActuales.map(m => `<option value="${m.id}">📚 ${m.titulo} (${m.total_modulos || 3} Módulos)</option>`).join('');

      if (materialId) {
        selectCol.value = materialId;
        const colSel = catalogoColeccionesActuales.find(c => Number(c.id) === Number(materialId));
        const selectEtiqueta = document.getElementById('select-etiqueta-destino-envio');
        if (selectEtiqueta && colSel) {
          if (colSel.rol_destino === 'Mentor') selectEtiqueta.value = 'Para Mentores';
          else if (colSel.rol_destino === 'Aprendiz') selectEtiqueta.value = 'Para Aprendices';
          else selectEtiqueta.value = 'Para Todos';
        }
      }
    }

    const inputMsg = document.getElementById('input-mensaje-envio-coleccion');
    if (inputMsg) inputMsg.value = '';

    // Cargar todas las asignaciones existentes (incluyendo el historial permanente) para alerta anti-duplicados
    const resAsig = await fetch(`${API_BASE}/api/superadmin/colecciones/asignaciones-todas`);
    const jsonAsig = await resAsig.json();
    todasAsignacionesColecciones = jsonAsig.data || [];

    // Marcar nivel por defecto en radio buttons
    const radios = document.getElementsByName('radio-destinatario-nivel');
    radios.forEach(r => {
      r.checked = (r.value === nivelPorDefecto);
    });

    await cambioOrganizacionEnvioColeccion();
    cambiarNivelDestinoColeccion(nivelPorDefecto);

    const modal = document.getElementById('modal-enviar-coleccion-org');
    if (modal) modal.classList.remove('hidden');
    refrescarIconos();
  } catch (e) {
    console.error('Error preparando envío de colección:', e);
    mostrarToast('Error al preparar el envío de la colección.', 'error');
  }
}

async function cambioOrganizacionEnvioColeccion() {
  const selectOrg = document.getElementById('select-enviar-org');
  const orgId = selectOrg ? parseInt(selectOrg.value) : null;
  if (!orgId) return;

  if (!integrantesOrgCache[orgId]) {
    try {
      const res = await fetch(`${API_BASE}/api/organizaciones/${orgId}/integrantes-por-rol`);
      if (res.ok) {
        const data = await res.json();
        integrantesOrgCache[orgId] = data;
      }
    } catch (err) {
      console.warn('No se pudieron obtener integrantes por rol:', err);
    }
  }

  const nivelActual = document.querySelector('input[name="radio-destinatario-nivel"]:checked')?.value || 'Institución';
  actualizarOpcionesDestinatarioEspecifico(orgId, nivelActual);
  verificarDuplicadoColeccionEnvio();
}

function cambiarNivelDestinoColeccion(nivel) {
  // Actualizar estilos visuales de las tarjetas de selección
  const tarjetas = document.querySelectorAll('.opcion-destino-card');
  tarjetas.forEach(t => {
    const input = t.querySelector('input[type="radio"]');
    if (input && input.value === nivel) {
      t.classList.add('seleccionado', 'border-cyan-600', 'bg-cyan-50/60');
      t.classList.remove('border-slate-200', 'bg-white');
    } else {
      t.classList.remove('seleccionado', 'border-cyan-600', 'bg-cyan-50/60');
      t.classList.add('border-slate-200', 'bg-white');
    }
  });

  const selectOrg = document.getElementById('select-enviar-org');
  const orgId = selectOrg ? parseInt(selectOrg.value) : null;
  actualizarOpcionesDestinatarioEspecifico(orgId, nivel);
  verificarDuplicadoColeccionEnvio();
}

function actualizarOpcionesDestinatarioEspecifico(orgId, nivel) {
  const contEspecifico = document.getElementById('contenedor-destinatario-especifico');
  const selectEspecifico = document.getElementById('select-destinatario-especifico');
  const lblEspecifico = document.getElementById('lbl-select-destinatario-especifico');
  const badgeTotal = document.getElementById('badge-total-destinatarios-especificos');
  const txtExplicacion = document.getElementById('txt-explicacion-jerarquia');

  const cache = orgId ? integrantesOrgCache[orgId] : null;

  if (nivel === 'Institución') {
    if (contEspecifico) contEspecifico.classList.add('hidden');
    if (txtExplicacion) {
      txtExplicacion.innerHTML = `
        <span class="text-sm shrink-0">💡</span>
        <span><strong>Institución (Administradores):</strong> La colección se asigna al catálogo institucional. Sus administradores la recibirán con privilegios para distribuirla luego a sus mentores o aprendices.</span>
      `;
    }
    return;
  }

  if (nivel === 'Todos') {
    if (contEspecifico) contEspecifico.classList.add('hidden');
    if (txtExplicacion) {
      txtExplicacion.innerHTML = `
        <span class="text-sm shrink-0">🌐</span>
        <span><strong>Todos (Mentores y Aprendices):</strong> La colección se distribuirá simultáneamente a todos los mentores y aprendices activos de tu institución.</span>
      `;
    }
    return;
  }

  if (contEspecifico) contEspecifico.classList.remove('hidden');

  if (nivel === 'Mentores') {
    const mentores = cache?.mentores || [];
    if (lblEspecifico) lblEspecifico.innerText = 'Seleccionar mentor destino:';
    if (badgeTotal) badgeTotal.innerText = `${mentores.length} mentor(es) disponible(s)`;
    if (selectEspecifico) {
      selectEspecifico.innerHTML = `<option value="todos">🌟 Todos los Mentores de la Institución (${mentores.length})</option>` +
        mentores.map(m => `<option value="${m.id}">👨‍🏫 ${escapeHtml(m.nombre)} (${escapeHtml(m.correo)})</option>`).join('');
    }
    if (txtExplicacion) {
      txtExplicacion.innerHTML = `
        <span class="text-sm shrink-0">💡</span>
        <span><strong>Mentores (Docentes):</strong> La colección se asigna a los mentores para que preparen su plan de formación y la asignen posteriormente a sus estudiantes.</span>
      `;
    }
  } else if (nivel === 'Aprendices') {
    const aprendices = cache?.aprendices || [];
    if (lblEspecifico) lblEspecifico.innerText = 'Seleccionar estudiante destino:';
    if (badgeTotal) badgeTotal.innerText = `${aprendices.length} aprendiz(es) disponible(s)`;
    if (selectEspecifico) {
      selectEspecifico.innerHTML = `<option value="todos">🌟 Todos los Aprendices de la Institución (${aprendices.length})</option>` +
        aprendices.map(a => `<option value="${a.id}">🎓 ${escapeHtml(a.nombre)} (${escapeHtml(a.correo)})</option>`).join('');
    }
    if (txtExplicacion) {
      txtExplicacion.innerHTML = `
        <span class="text-sm shrink-0">💡</span>
        <span><strong>Aprendices (Estudiantes):</strong> Los estudiantes son matriculados directamente en la colección con seguimiento activo de módulos, tiempos y avances.</span>
      `;
    }
  }
}

function verificarDuplicadoColeccionEnvio() {
  const selectOrg = document.getElementById('select-enviar-org');
  const selectCol = document.getElementById('select-enviar-coleccion');
  const previewCard = document.getElementById('preview-coleccion-envio');
  const alertaBox = document.getElementById('alerta-duplicado-coleccion');
  const btnSubmit = document.getElementById('btn-confirmar-enviar-coleccion');

  const orgId = selectOrg ? parseInt(selectOrg.value) : null;
  const colId = selectCol ? parseInt(selectCol.value) : null;
  const nivel = document.querySelector('input[name="radio-destinatario-nivel"]:checked')?.value || 'Institución';
  const destEspVal = document.getElementById('select-destinatario-especifico')?.value;
  const destId = (destEspVal && destEspVal !== 'todos') ? parseInt(destEspVal) : null;

  if (colId && catalogoColeccionesActuales.length > 0) {
    const col = catalogoColeccionesActuales.find(c => c.id === colId);
    if (col && previewCard) {
      previewCard.classList.remove('hidden');
      const tipoEl = document.getElementById('preview-col-tipo');
      const modEl = document.getElementById('preview-col-modulos');
      const titEl = document.getElementById('preview-col-titulo');
      const urlEl = document.getElementById('preview-col-url');
      if (tipoEl) tipoEl.innerText = col.tipo_material || 'Colección Microsoft';
      if (modEl) modEl.innerText = `${col.total_modulos || 3} Módulos de Formación`;
      if (titEl) titEl.innerText = col.titulo;
      if (urlEl) urlEl.href = col.enlace_url;
    }
  } else if (previewCard) {
    previewCard.classList.add('hidden');
  }

  if (!alertaBox) return;

  if (!orgId || !colId) {
    alertaBox.className = 'hidden';
    if (btnSubmit) {
      btnSubmit.disabled = false;
      btnSubmit.classList.remove('opacity-50', 'cursor-not-allowed');
    }
    return;
  }

  const orgNombre = selectOrg.options[selectOrg.selectedIndex]?.text || 'esta institución';
  const colSeleccionada = (catalogoColeccionesActuales || []).find(c => Number(c.id) === Number(colId));
  const tituloNorm = String(colSeleccionada?.titulo || '').trim().toLowerCase();
  const enlaceNorm = String(colSeleccionada?.enlace_url || '').trim().toLowerCase();

  // Función auxiliar para coincidencia por ID, título o enlace_url (Catálogo + Buzón unificados en Azure SQL)
  const coincideColeccion = (a) => {
    if (Number(a.material_id) === Number(colId)) return true;
    const aTit = String(a.material_titulo || '').trim().toLowerCase();
    if (tituloNorm && aTit && aTit === tituloNorm) return true;
    const aUrl = String(a.enlace_url || '').trim().toLowerCase();
    return Boolean(enlaceNorm && aUrl && aUrl === enlaceNorm);
  };

  // Verificar si ya fue asignada según el nivel y destinatario y obtener el registro con la fecha exacta
  let registroPrevio = null;
  let motivoDuplicado = '';

  if (nivel === 'Institución') {
    registroPrevio = todasAsignacionesColecciones.find(a =>
      coincideColeccion(a) && Number(a.organizacion_id) === Number(orgId) &&
      (a.destinatario_tipo === 'Institución' || !a.destinatario_tipo)
    );
    motivoDuplicado = `La colección ya fue enviada previamente a la directiva/administradores de <strong>${orgNombre}</strong>.`;
  } else if (nivel === 'Mentores') {
    if (destId) {
      registroPrevio = todasAsignacionesColecciones.find(a =>
        coincideColeccion(a) && Number(a.organizacion_id) === Number(orgId) &&
        a.destinatario_tipo === 'Mentores' && Number(a.destinatario_id) === Number(destId)
      );
      motivoDuplicado = `Esta colección ya fue asignada específicamente a este mentor seleccionado.`;
    } else {
      registroPrevio = todasAsignacionesColecciones.find(a =>
        coincideColeccion(a) && Number(a.organizacion_id) === Number(orgId) &&
        a.destinatario_tipo === 'Mentores' && (!a.destinatario_id || Number(a.destinatario_id) === 0)
      );
      motivoDuplicado = `Esta colección ya fue enviada previamente a todos los mentores de <strong>${orgNombre}</strong>.`;
    }
  } else if (nivel === 'Aprendices') {
    if (destId) {
      registroPrevio = todasAsignacionesColecciones.find(a =>
        coincideColeccion(a) && Number(a.organizacion_id) === Number(orgId) &&
        a.destinatario_tipo === 'Aprendices' && Number(a.destinatario_id) === Number(destId)
      );
      motivoDuplicado = `Este estudiante ya se encuentra matriculado en esta colección.`;
    } else {
      registroPrevio = todasAsignacionesColecciones.find(a =>
        coincideColeccion(a) && Number(a.organizacion_id) === Number(orgId) &&
        a.destinatario_tipo === 'Aprendices' && (!a.destinatario_id || Number(a.destinatario_id) === 0)
      );
      motivoDuplicado = `Esta colección ya fue enviada y matriculada a todos los aprendices de <strong>${orgNombre}</strong>.`;
    }
  }

  // Además, si ya fue enviada a la institución en cualquier nivel por el Superadministrador, informar si se intenta reenviar a la misma institución
  if (!registroPrevio && nivel === 'Institución') {
    registroPrevio = todasAsignacionesColecciones.find(a =>
      coincideColeccion(a) && Number(a.organizacion_id) === Number(orgId)
    );
    if (registroPrevio) {
      motivoDuplicado = `Esta colección ya fue enviada previamente a <strong>${orgNombre}</strong>.`;
    }
  }

  const yaEnviada = Boolean(registroPrevio);
  const fechaExactaPrevio = registroPrevio?.fecha_asignacion || 'Fecha registrada en historial';
  const etiquetaPrevia = registroPrevio?.etiqueta_destino ? ` · Etiqueta: <strong>${escapeHtml(registroPrevio.etiqueta_destino)}</strong>` : '';

  if (yaEnviada) {
    alertaBox.className = 'alerta-caja-error alerta-duplicado-coleccion-bloqueo p-3.5 rounded-xl border text-xs flex items-start gap-2.5 shadow-sm';
    alertaBox.innerHTML = `
      <i data-lucide="alert-triangle" class="alerta-dup-icono w-4 h-4 text-rose-500 dark:text-amber-400 shrink-0 mt-0.5"></i>
      <div>
        <strong class="font-extrabold block">⚠️ ¡Envío bloqueado por duplicado! Esta colección ya fue enviada</strong>
        <p class="text-[11px] mt-0.5 opacity-90">${motivoDuplicado}</p>
        <p class="alerta-dup-fecha text-[11px] mt-1.5 font-mono font-bold text-rose-700 dark:text-amber-300 bg-rose-100/80 dark:bg-[#1C160B] dark:border dark:border-[#6B4E16] px-2.5 py-1 rounded-lg inline-block">
          📅 Fecha y hora exacta de envío previo: <strong>${escapeHtml(fechaExactaPrevio)}</strong>${etiquetaPrevia}
        </p>
      </div>
    `;
    if (btnSubmit) {
      btnSubmit.disabled = true;
      btnSubmit.classList.add('opacity-50', 'cursor-not-allowed');
    }
  } else {
    alertaBox.className = 'alerta-caja-exito p-3.5 rounded-xl border text-xs flex items-start gap-2 shadow-sm';
    let detalleExito = '';
    if (nivel === 'Institución') {
      detalleExito = `Se asignará al catálogo de <strong>${orgNombre}</strong> para que sus administradores la reciban.`;
    } else if (nivel === 'Mentores') {
      detalleExito = destId ? `Se asignará al mentor seleccionado para preparación docente.` : `Se asignará a todos los mentores de <strong>${orgNombre}</strong>.`;
    } else {
      detalleExito = destId ? `El estudiante quedará matriculado con seguimiento formativo activo.` : `Todos los aprendices de <strong>${orgNombre}</strong> serán matriculados con seguimiento formativo.`;
    }

    alertaBox.innerHTML = `
      <i data-lucide="check-circle-2" class="w-4 h-4 text-emerald-500 shrink-0 mt-0.5"></i>
      <div>
        <strong class="font-bold block">✓ Colección disponible para enviar (${nivel})</strong>
        <p class="text-[11px] mt-0.5 opacity-90">${detalleExito}</p>
      </div>
    `;
    if (btnSubmit) {
      btnSubmit.disabled = false;
      btnSubmit.classList.remove('opacity-50', 'cursor-not-allowed');
    }
  }
  refrescarIconos();
}

async function ejecutarEnviarColeccionOrganizacion(event) {
  event.preventDefault();
  const selectOrg = document.getElementById('select-enviar-org');
  const selectCol = document.getElementById('select-enviar-coleccion');
  const btnSubmit = document.getElementById('btn-confirmar-enviar-coleccion');

  const orgId = parseInt(selectOrg.value);
  const colId = parseInt(selectCol.value);
  const nivel = document.querySelector('input[name="radio-destinatario-nivel"]:checked')?.value || 'Institución';
  const destEspVal = document.getElementById('select-destinatario-especifico')?.value;
  const destId = (destEspVal && destEspVal !== 'todos') ? parseInt(destEspVal) : null;

  if (!orgId || !colId) {
    mostrarToast('Por favor selecciona la institución y la colección.', 'error');
    return;
  }

  try {
    if (btnSubmit) {
      btnSubmit.disabled = true;
      btnSubmit.innerHTML = 'Enviando colección...';
    }

    const etiquetaDestino = document.getElementById('select-etiqueta-destino-envio')?.value || 'Para Todos';
    const mensajeSuperadmin = document.getElementById('input-mensaje-envio-coleccion')?.value?.trim() || null;

    const payload = {
      material_id: colId,
      organizacion_id: orgId,
      destinatario_tipo: nivel,
      destinatario_id: destId,
      remitente_id: currentUser?.id || null,
      remitente_rol: currentUser?.rol || 'Administración',
      etiqueta_destino: etiquetaDestino,
      mensaje_superadmin: mensajeSuperadmin
    };

    const res = await fetch(`${API_BASE}/api/superadmin/colecciones/enviar-a-organizacion`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || 'Error al enviar colección');

    mostrarToast(data.mensaje || '✓ Colección enviada con éxito.', 'exito');
    cerrarModal('modal-enviar-coleccion-org');
    
    // Recargar catálogo y asignaciones
    cargarMateriales();
    const selectAnalitica = document.getElementById('select-analitica-org');
    if (selectAnalitica) {
      selectAnalitica.value = orgId;
      cargarAnaliticaPorOrganizacion(orgId);
    }
  } catch (err) {
    mostrarToast(err.message, 'error');
  } finally {
    if (btnSubmit) {
      btnSubmit.disabled = false;
      btnSubmit.innerHTML = '<i data-lucide="send" class="w-4 h-4"></i><span>Confirmar y Enviar Colección</span>';
      refrescarIconos();
    }
  }
}

// ---------------------------------------------------------------------
// REFRESCO CENTRALIZADO DE SELECTORES DE ORGANIZACIONES
// ---------------------------------------------------------------------
async function refrescarTodosSelectoresOrganizaciones(selectedId = null) {
  try {
    const resOrg = await fetch(`${API_BASE}/api/organizaciones/listar`);
    const jsonOrg = await resOrg.json();
    allOrganizations = jsonOrg.data || [];

    cargarOrganizacionesEnSelects();

    // 1. Selector de Analítica en Métricas (Con Vista Consolidada Global para SuperAdmin)
    const selectAnalitica = document.getElementById('select-analitica-org');
    if (selectAnalitica) {
      const prevVal = selectedId !== null ? String(selectedId) : (selectAnalitica.value || '0');
      if (allOrganizations.length === 0) {
        selectAnalitica.innerHTML = '<option value="0">🌐 Vista Consolidada Global (Sin instituciones aún)</option>';
      } else {
        let htmlAn = '<option value="0">🌐 Vista Consolidada Global (Todas las Instituciones)</option>';
        htmlAn += allOrganizations.map(o => 
          `<option value="${o.id}" ${String(o.id) === prevVal ? 'selected' : ''}>🏛️ ${o.nombre} (${o.tipo_organizacion || 'Institución'})</option>`
        ).join('');
        selectAnalitica.innerHTML = htmlAn;
        if (prevVal === '0' || Array.from(selectAnalitica.options).some(opt => opt.value === prevVal)) {
          selectAnalitica.value = prevVal;
        }
      }
    }

    // 2. Selector de Grupos de Trabajo
    const selectGrupos = document.getElementById('select-org-grupos');
    if (selectGrupos) {
      const curG = selectedId || parseInt(selectGrupos.value) || (allOrganizations[0]?.id || '');
      selectGrupos.innerHTML = allOrganizations.map(o => 
        `<option value="${o.id}" ${o.id == curG ? 'selected' : ''}>🏛️ ${o.nombre} (${o.tipo_organizacion || 'Institución'})</option>`
      ).join('');
      if (curG) selectGrupos.value = curG;
    }

    // 3. Selector de El Celador - Nuevos Integrantes
    const contFiltroIntegrantes = document.getElementById('contenedor-filtro-org-integrantes');
    const selectCelador = document.getElementById('select-filtro-org-integrantes');
    if (currentUser && currentUser.rol !== 'Super Administrador') {
      if (contFiltroIntegrantes) contFiltroIntegrantes.classList.add('hidden');
    } else {
      if (contFiltroIntegrantes) contFiltroIntegrantes.classList.remove('hidden');
      if (selectCelador) {
        const curC = selectCelador.value || 'TODOS';
        let htmlC = '<option value="TODOS">Todas las organizaciones</option>';
        allOrganizations.forEach(o => {
          htmlC += `<option value="${o.id}" ${o.id == curC ? 'selected' : ''}>🏛️ ${o.nombre}</option>`;
        });
        selectCelador.innerHTML = htmlC;
      }
      const selectConsOrg = document.getElementById('select-consolidado-org');
      if (selectConsOrg) {
        const curCO = selectConsOrg.value || '';
        let htmlCO = '<option value="">Todas las instituciones</option>';
        allOrganizations.forEach(o => {
          htmlCO += `<option value="${o.id}" ${String(o.id) === String(curCO) ? 'selected' : ''}>🏛️ ${escapeHtml(o.nombre)}</option>`;
        });
        selectConsOrg.innerHTML = htmlCO;
      }
      const inpMes = document.getElementById('input-consolidado-mes');
      if (inpMes && !inpMes.value) {
        inpMes.value = new Date().toISOString().slice(0, 7);
      }
      const selectAudRes = document.getElementById('select-org-auditoria-resumen');
      if (selectAudRes) {
        const curAR = selectAudRes.value || (allOrganizations[0]?.id ? String(allOrganizations[0].id) : '');
        let htmlAR = '<option value="">Seleccionar institución...</option>';
        allOrganizations.forEach(o => {
          htmlAR += `<option value="${o.id}" ${String(o.id) === String(curAR) ? 'selected' : ''}>🏛️ ${escapeHtml(o.nombre)}</option>`;
        });
        selectAudRes.innerHTML = htmlAR;
        if (curAR && typeof cargarResumenAuditoriaInstitucion === 'function') {
          cargarResumenAuditoriaInstitucion(curAR);
        }
      }
    }

    // 4. Selector de El Celador - Auditoría
    const contFiltroAudit = document.getElementById('contenedor-filtro-org-auditoria');
    const selectAuditOrg = document.getElementById('select-audit-org');
    if (currentUser && currentUser.rol !== 'Super Administrador') {
      if (contFiltroAudit) contFiltroAudit.classList.add('hidden');
    } else {
      if (contFiltroAudit) contFiltroAudit.classList.remove('hidden');
      if (selectAuditOrg) {
        const curA = selectAuditOrg.value || 'TODOS';
        let htmlA = '<option value="TODOS">Todas las organizaciones</option>';
        allOrganizations.forEach(o => {
          htmlA += `<option value="${o.nombre}" ${o.nombre === curA ? 'selected' : ''}>🏛️ ${o.nombre}</option>`;
        });
        selectAuditOrg.innerHTML = htmlA;
      }
    }

    // 5. Selectores de Carga Excel, Crear Manual y Enviar Colección (IDs reales del DOM)
    ['excel-org-select', 'manual-usr-org', 'select-enviar-org'].forEach(selId => {
      const el = document.getElementById(selId);
      if (!el) return;
      const curVal = selectedId || parseInt(el.value) || (allOrganizations[0]?.id || '');
      if (allOrganizations.length === 0) {
        el.innerHTML = '<option value="">Crea primero una institución en Creador de Entornos</option>';
      } else {
        el.innerHTML = allOrganizations.map(o => 
          `<option value="${o.id}" ${o.id == curVal ? 'selected' : ''}>🏛️ ${o.nombre} (${o.tipo_organizacion || 'Institución'})</option>`
        ).join('');
        if (curVal) el.value = curVal;
      }
    });
  } catch (err) {
    console.warn('Error refrescando selectores de organizaciones:', err);
  }
}

// ---------------------------------------------------------------------
// ANALÍTICA INSTITUCIONAL POR ORGANIZACIÓN (MÉTRICAS & MÓDULOS)
let chartAprendizPrivAvanceInstance = null;
let chartAprendizPrivQuizzesInstance = null;

async function cargarMetricasPrivadasAprendiz() {
  const contPriv = document.getElementById('contenedor-metricas-aprendiz-privadas');
  const barOrg = document.getElementById('barra-selector-metricas-org');
  const tabsInst = document.getElementById('tabs-metricas-institucionales');
  const tabRend = document.getElementById('tab-content-metricas-rendimiento');
  const tabApr = document.getElementById('tab-content-metricas-aprendices');
  const tabCat = document.getElementById('tab-content-metricas-catalogo');
  const titMet = document.getElementById('titulo-vista-metricas');
  const subMet = document.getElementById('subtitulo-vista-metricas');

  const vistaMet = document.getElementById('vista-metricas');
  const btnExcelMet = document.getElementById('btn-descargar-excel-metricas');
  if (vistaMet) vistaMet.classList.add('modo-aprendiz-centrado');
  if (btnExcelMet) btnExcelMet.classList.add('hidden');
  if (titMet) titMet.innerText = 'Mis Métricas & Gráficas';
  if (subMet) subMet.innerText = 'Expediente privado de avance, calificaciones en quizzes y dedicación en la plataforma.';
  if (barOrg) barOrg.classList.add('hidden');
  if (tabsInst) tabsInst.classList.add('hidden');
  if (tabRend) tabRend.classList.add('hidden');
  if (tabApr) tabApr.classList.add('hidden');
  if (tabCat) tabCat.classList.add('hidden');
  if (contPriv) contPriv.classList.remove('hidden');

  if (!currentUser) return;

  try {
    const res = await fetch(`${API_BASE}/api/superadmin/aprendiz/${currentUser.id}/desglose-cursos`);
    const json = await res.json();
    if (!res.ok) throw new Error(json.detail || 'Error al cargar métricas privadas');

    const u = json.aprendiz || {};
    const cursos = json.cursos || [];
    const quizzes = json.quizzes || [];
    const kpis = json.kpis || {};

    const elNom = document.getElementById('aprendiz-priv-nombre');
    const elRa = document.getElementById('aprendiz-priv-racha');
    const elTi = document.getElementById('aprendiz-priv-tiempo');
    const elAv = document.getElementById('aprendiz-priv-avatar');

    if (elNom) elNom.innerText = u.nombre || currentUser.nombre || 'Mi Perfil';
    if (elRa) elRa.innerText = `🔥 ${u.racha_semanal || currentUser.racha_semanal || 1}`;
    const totalMins = kpis.total_minutos || u.total_minutos || currentUser.total_minutos || 0;
    if (elTi) elTi.innerText = `${totalMins} min`;
    if (elAv) {
      if (u.foto_perfil || currentUser.foto_perfil) {
        elAv.innerHTML = `<img src="${u.foto_perfil || currentUser.foto_perfil}" class="w-full h-full object-cover">`;
      } else {
        elAv.innerHTML = `<span>${obtenerIniciales(u.nombre || currentUser.nombre)}</span>`;
      }
    }

    const kpiCur = document.getElementById('kpi-aprendiz-priv-cursos');
    const kpiAvPct = document.getElementById('kpi-aprendiz-priv-avance');
    const kpiQzH = document.getElementById('kpi-aprendiz-priv-quizzes-hechos');
    const kpiQzNota = document.getElementById('kpi-aprendiz-priv-quizzes-nota');

    if (kpiCur) kpiCur.innerText = kpis.total_cursos || cursos.length || 0;
    const modSub = document.getElementById('kpi-aprendiz-priv-modulos-sub');
    if (modSub) {
      const modCompTot = cursos.reduce((acc, c) => acc + Number(c.modulos_completados || 0), 0);
      const modAsigTot = cursos.reduce((acc, c) => acc + Number(c.total_modulos || 3), 0);
      modSub.innerText = `${modCompTot} / ${modAsigTot} módulos hechos`;
    }
    if (kpiAvPct) kpiAvPct.innerText = `${Math.round(kpis.promedio_general || 0)}%`;
    if (kpiQzH) kpiQzH.innerText = kpis.total_quizzes || quizzes.length || 0;
    if (kpiQzNota) kpiQzNota.innerText = `${Math.round(kpis.promedio_quizzes || 0)}%`;

    // Cargar Ranking Privado de Compañeros de Grupo dentro de Mi Progreso
    try {
      const rProg = await fetch(`${API_BASE}/api/aprendiz/progreso/${currentUser.id}`);
      if (rProg.ok) {
        const jProg = await rProg.json();
        const comps = jProg.companeros_grupo || (jProg.data && jProg.data.companeros_grupo) || [];
        renderizarRankingCompanerosAprendiz(comps);
      }
    } catch (_) {}

    const esOscuroAprPriv = (
      document.documentElement.getAttribute('data-theme') === 'dark' ||
      document.documentElement.classList.contains('dark')
    );
    const tickColorAprPriv = esOscuroAprPriv ? '#FFFFFF' : '#0F172A';
    const gridColorAprPriv = esOscuroAprPriv ? 'rgba(255, 255, 255, 0.08)' : 'rgba(15, 23, 42, 0.08)';

    // Gráfica 1: Avance por Curso (MI AVANCE POR COLECCIÓN MICROSOFT)
    const canvasAv = document.getElementById('chartAprendizPrivAvance');
    if (canvasAv && window.Chart) {
      if (chartAprendizPrivAvanceInstance) chartAprendizPrivAvanceInstance.destroy();
      const ctxAv = canvasAv.getContext('2d');
      const labels = cursos.length > 0 ? cursos.map(c => (c.titulo.length > 20 ? c.titulo.substring(0, 20) + '...' : c.titulo)) : ['Sin cursos'];
      const valores = cursos.length > 0 ? cursos.map(c => Math.round(c.porcentaje_completado || 0)) : [0];

      chartAprendizPrivAvanceInstance = new Chart(ctxAv, {
        type: 'bar',
        data: {
          labels: labels,
          datasets: [{
            label: 'Mi Avance (%)',
            data: valores,
            backgroundColor: 'rgba(0, 180, 216, 0.75)',
            borderColor: '#00b4d8',
            borderWidth: 2,
            borderRadius: 8
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            y: {
              min: 0,
              max: 100,
              ticks: { color: tickColorAprPriv, font: { size: 11, weight: '600' }, callback: v => v + '%' },
              grid: { color: gridColorAprPriv }
            },
            x: {
              ticks: { color: tickColorAprPriv, font: { size: 11, weight: '600' } },
              grid: { display: false }
            }
          },
          plugins: {
            legend: { display: false }
          }
        }
      });
    }

    // Gráfica 2: Historial de Quizzes
    const canvasQz = document.getElementById('chartAprendizPrivQuizzes');
    if (canvasQz && window.Chart) {
      if (chartAprendizPrivQuizzesInstance) chartAprendizPrivQuizzesInstance.destroy();
      const ctxQz = canvasQz.getContext('2d');
      const labelsQz = quizzes.length > 0 ? quizzes.map(q => (q.quiz_titulo.length > 18 ? q.quiz_titulo.substring(0, 18) + '...' : q.quiz_titulo)) : ['Sin evaluaciones'];
      const valoresQz = quizzes.length > 0 ? quizzes.map(q => Math.round(q.puntaje_obtenido || 0)) : [0];

      chartAprendizPrivQuizzesInstance = new Chart(ctxQz, {
        type: 'line',
        data: {
          labels: labelsQz,
          datasets: [{
            label: 'Calificación (%)',
            data: valoresQz,
            borderColor: '#9333ea',
            backgroundColor: 'rgba(147, 51, 234, 0.15)',
            fill: true,
            tension: 0.35,
            pointRadius: 6,
            pointBackgroundColor: '#9333ea'
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            y: {
              min: 0,
              max: 100,
              ticks: { color: tickColorAprPriv, font: { size: 11, weight: '600' }, callback: v => v + '%' },
              grid: { color: gridColorAprPriv }
            },
            x: {
              ticks: { color: tickColorAprPriv, font: { size: 11, weight: '600' } },
              grid: { display: false }
            }
          },
          plugins: {
            legend: { display: false }
          }
        }
      });
    }

    // Tabla de Quizzes Privada
    const tbodyQz = document.getElementById('tabla-aprendiz-priv-quizzes-body');
    const badgeTotQz = document.getElementById('badge-aprendiz-priv-total-quizzes');
    if (badgeTotQz) badgeTotQz.innerText = `${quizzes.length} evaluaciones`;

    if (tbodyQz) {
      if (quizzes.length === 0) {
        tbodyQz.innerHTML = `<tr><td colspan="5" class="p-6 text-center text-slate-400">Aún no has presentado evaluaciones o quizzes en tus clases.</td></tr>`;
      } else {
        tbodyQz.innerHTML = quizzes.map(q => {
          const aprobado = (q.puntaje_obtenido || 0) >= 60;
          return `
            <tr class="hover:bg-slate-50 transition-colors">
              <td class="py-3 font-bold text-[#0a192f]">${escapeHtml(q.quiz_titulo || 'Evaluación')}</td>
              <td class="py-3 text-slate-600">${escapeHtml(q.mentor_nombre || 'Docente')}</td>
              <td class="py-3 font-extrabold text-sm ${aprobado ? 'text-emerald-600' : 'text-rose-600'}">${Math.round(q.puntaje_obtenido || 0)}%</td>
              <td class="py-3">
                <span class="px-2 py-0.5 rounded-full text-[10px] font-bold ${aprobado ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}">
                  ${aprobado ? 'Aprobado' : 'Reprobado'}
                </span>
              </td>
              <td class="py-3 text-slate-400 font-mono text-[11px]">${q.fecha_realizacion || '--'}</td>
            </tr>
          `;
        }).join('');
      }
    }

    refrescarIconos();
  } catch (err) {
    console.error('Error cargando métricas privadas del estudiante:', err);
  }
}

// ---------------------------------------------------------------------
let _analiticaPaginaEstudiantes = 1;
let _analiticaOrgActiva = 0;

function renderLogoInstitucionHTML(inst, sizeClass = 'w-8 h-8') {
  const inicial = escapeHtml((inst?.nombre || 'I').charAt(0).toUpperCase());
  const orgMatch = (inst?.id && Array.isArray(allOrganizations)) ? allOrganizations.find(o => Number(o.id) === Number(inst.id)) : null;
  const merged = { ...(orgMatch || {}), ...(inst || {}) };
  const logoUrl = obtenerLogoInstitucionPorTema(merged);
  if (logoUrl) {
    return `
      <span class="${sizeClass} rounded-lg overflow-hidden shrink-0 inline-flex items-center justify-center border border-slate-200 dark:border-[#27272A] bg-white dark:bg-[#121318] relative">
        <img src="${escapeHtml(logoUrl)}" alt="${escapeHtml(inst?.nombre || 'Logo')}" class="w-full h-full object-cover" onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';">
        <span style="display:none;" class="w-full h-full bg-[#F1F5F9] dark:bg-[#121318] text-[#07101E] dark:text-[#38BDF8] font-black text-xs items-center justify-center">${inicial}</span>
      </span>
    `;
  }
  return `<span class="${sizeClass} rounded-lg bg-[#F1F5F9] dark:bg-[#121318] border border-[#CBD5E1] dark:border-[#27272A] text-[#07101E] dark:text-[#38BDF8] font-black text-xs inline-flex items-center justify-center shrink-0 shadow-xs">${inicial}</span>`;
}

async function cargarAnaliticaPorOrganizacion(orgId = null, paginaEst = 1) {
  _analiticaPaginaEstudiantes = Math.max(1, parseInt(paginaEst, 10) || 1);
  try {
    if (currentUser && (currentUser.rol === 'Aprendiz' || currentUser.rol === 'Estudiante')) {
      await cargarMetricasPrivadasAprendiz();
      return;
    }

    actualizarVisibilidadBotonesModoPruebas();

    const contPriv = document.getElementById('contenedor-metricas-aprendiz-privadas');
    const vistaMet = document.getElementById('vista-metricas');
    const btnExcelMet = document.getElementById('btn-descargar-excel-metricas');
    const barOrg = document.getElementById('barra-selector-metricas-org');
    const tabsInst = document.getElementById('tabs-metricas-institucionales');
    const tabRend = document.getElementById('tab-content-metricas-rendimiento');
    if (vistaMet) vistaMet.classList.remove('modo-aprendiz-centrado');
    if (btnExcelMet) btnExcelMet.classList.remove('hidden');
    if (contPriv) contPriv.classList.add('hidden');
    if (barOrg) barOrg.classList.remove('hidden');
    if (tabsInst) tabsInst.classList.remove('hidden');
    if (tabRend) tabRend.classList.remove('hidden');

    const selectOrg = document.getElementById('select-analitica-org');
    if (!selectOrg) return;

    // Consultar SIEMPRE organizaciones frescas desde Azure SQL
    const resOrg = await fetch(`${API_BASE}/api/organizaciones/listar`);
    const jsonOrg = await resOrg.json();
    allOrganizations = jsonOrg.data || [];

    const esSuperAdmin = !currentUser || currentUser.rol === 'Super Administrador';
    const contSelect = document.getElementById('contenedor-select-analitica-org');
    const contBadge = document.getElementById('contenedor-badge-analitica-org');
    const badgeNombre = document.getElementById('badge-analitica-org-nombre');

    let targetOrgId = orgId;
    if (!esSuperAdmin) {
      targetOrgId = currentUser.organizacion_id || (allOrganizations[0]?.id || 0);
      if (contSelect) contSelect.classList.add('hidden');
      if (contBadge) contBadge.classList.remove('hidden');
      const orgMetObj = allOrganizations.find(o => Number(o.id) === Number(targetOrgId)) || adminConvenioData?.organizacion || currentUser.organizacion || null;
      const nombreRealOrg = sanitizarNombreInstitucionUI(orgMetObj?.nombre || currentUser.organizacion_nombre, 'Institución');
      if (badgeNombre) badgeNombre.innerText = nombreRealOrg;
      const badgeMetLogo = document.getElementById('badge-analitica-org-logo');
      if (badgeMetLogo) {
        const logoUrlTema = orgMetObj ? obtenerLogoInstitucionPorTema(orgMetObj) : '';
        if (logoUrlTema) {
          badgeMetLogo.innerHTML = `<img src="${escapeHtml(logoUrlTema)}" alt="${escapeHtml(nombreRealOrg)}" class="w-full h-full object-contain p-1">`;
        } else {
          badgeMetLogo.innerHTML = `<span class="text-xs font-black text-sky-700 dark:text-sky-400">${escapeHtml(obtenerIniciales(nombreRealOrg))}</span>`;
        }
      }
    } else {
      if (contSelect) contSelect.classList.remove('hidden');
      if (contBadge) contBadge.classList.add('hidden');

      if (targetOrgId === null || targetOrgId === undefined || targetOrgId === '') {
        const curSelectVal = selectOrg.value;
        targetOrgId = (curSelectVal !== '' && curSelectVal !== null && !isNaN(parseInt(curSelectVal)))
          ? parseInt(curSelectVal)
          : 0; // Por defecto Vista Consolidada Global (0)
      } else {
        targetOrgId = parseInt(targetOrgId) || 0;
      }

      let opcionesHtml = `<option value="0" ${targetOrgId === 0 ? 'selected' : ''}>🌐 Vista Consolidada Global (${allOrganizations.length} Instituciones)</option>`;
      opcionesHtml += allOrganizations.map(o => {
        const pct = Math.round((o.porcentaje_avance || 0) * 10) / 10;
        return `<option value="${o.id}" ${parseInt(o.id) === targetOrgId ? 'selected' : ''}>🏛️ ${escapeHtml(o.nombre)} · ${pct}% Avance (${o.total_estudiantes_reales || 0} Aprendices)</option>`;
      }).join('');
      selectOrg.innerHTML = opcionesHtml;
      selectOrg.value = String(targetOrgId);
    }

    _analiticaOrgActiva = targetOrgId;
    const qSearchEst = encodeURIComponent(document.getElementById('input-buscar-aprendiz-analitica')?.value?.trim() || '');
    const endpoint = (targetOrgId === 0)
      ? `${API_BASE}/api/superadmin/analitica-global?page=${_analiticaPaginaEstudiantes}&limit=25&search=${qSearchEst}`
      : `${API_BASE}/api/superadmin/organizaciones/${targetOrgId}/analitica-colecciones?page=${_analiticaPaginaEstudiantes}&limit=25&search=${qSearchEst}`;

    const res = await fetch(endpoint);
    const json = await res.json();
    if (!res.ok) throw new Error(json.detail || 'Error al cargar analítica desde Azure SQL');

    analiticaOrgActual = json;
    let estudiantes = json.estudiantes || [];
    const mentoresLista = json.mentores || [];
    if (currentUser && currentUser.rol === 'Mentor') {
      estudiantes = estudiantes.filter(e => e.mentor_id === currentUser.id || e.mentor_nombre === currentUser.nombre);
    }
    analiticaEstudiantesActuales = estudiantes;

    const badgeModoVista = document.getElementById('badge-modo-vista-metricas');
    if (badgeModoVista) {
      if (targetOrgId === 0) {
        badgeModoVista.innerHTML = `🌐 Vista Consolidada Global (${allOrganizations.length} Instituciones)`;
      } else {
        badgeModoVista.innerHTML = `<span class="inline-flex items-center gap-2">${renderLogoInstitucionHTML(json.organizacion, 'w-5 h-5')}<span>Vista Individual: ${escapeHtml(sanitizarNombreInstitucionUI(json.organizacion?.nombre, 'Institución'))}</span></span>`;
      }
    }

    const kpiCol = document.getElementById('kpi-org-colecciones');
    const kpiApr = document.getElementById('kpi-org-aprendices');
    const kpiMent = document.getElementById('stat-total-mentores');
    const kpiAdm = document.getElementById('kpi-org-administradores');
    const kpiAvance = document.getElementById('kpi-org-avance-promedio');
    const kpiAvanceModo = document.getElementById('kpi-org-avance-modo');
    const kpiMod = document.getElementById('kpi-org-modulos');
    const kpiComp = document.getElementById('kpi-org-completados');
    const badgeTotal = document.getElementById('badge-org-total-col');

    if (kpiCol) kpiCol.innerText = json.kpis?.total_colecciones || 0;
    if (kpiApr) kpiApr.innerText = (currentUser && currentUser.rol === 'Mentor') ? estudiantes.length : (json.kpis?.total_aprendices || 0);
    if (kpiMent) kpiMent.innerText = json.kpis?.total_mentores ?? mentoresLista.length ?? 0;
    if (kpiAdm) kpiAdm.innerText = json.kpis?.total_administradores ?? (json.administradores || []).length ?? 0;
    if (kpiAvance) kpiAvance.innerText = `${json.kpis?.promedio_general_org ?? 0}%`;
    if (kpiAvanceModo) {
      kpiAvanceModo.innerText = json.organizacion?.es_avance_manual
        ? '🎛️ Definido Manualmente (Azure SQL)'
        : '📊 Sincronizado en Tiempo Real';
    }
    if (kpiMod) kpiMod.innerText = `${json.kpis?.modulos_completados_totales || 0} / ${json.kpis?.modulos_asignados_totales || 0}`;
    if (kpiComp) kpiComp.innerText = `${json.kpis?.tasa_finalizacion_org || 0}%`;
    if (badgeTotal) badgeTotal.innerText = `${(json.colecciones || []).length} colecciones asignadas`;

    renderizarTablaComparativaInstituciones(json);
    renderizarColeccionesOrganizacion(json.colecciones || []);
    if (targetOrgId > 0) {
      cargarColeccionesEstadoOrganizacion(targetOrgId);
    }
    renderizarGraficasOrganizacion(json);
    renderizarTablaEstudiantesAnalitica();
    let mentoresRendLista = mentoresLista;
    if (targetOrgId > 0) {
      try {
        const resMenR = await fetch(`${API_BASE}/api/admin/convenio/${targetOrgId}/mentores-rendimiento`);
        if (resMenR.ok) {
          const jMenR = await resMenR.json();
          if (Array.isArray(jMenR.data) && jMenR.data.length > 0) {
            mentoresRendLista = jMenR.data;
          }
        }
      } catch (_) {}
    }
    renderizarCuadroHonorTop10AprendicesMetricas(estudiantes, mentoresRendLista);
    if (typeof cargarQuizzesParaMentoresAdmin === 'function') {
      cargarQuizzesParaMentoresAdmin(targetOrgId);
    }

    refrescarIconos();
  } catch (e) {
    console.error('Error cargando analítica por organización:', e);
  }
}

function cambiarOrganizacionAnalitica(orgId) {
  if (orgId === '' || orgId === null || orgId === undefined) return;
  const panelDrill = document.getElementById('panel-drilldown-metricas');
  if (panelDrill) panelDrill.classList.add('hidden');
  cargarAnaliticaPorOrganizacion(parseInt(orgId) || 0);
}

function renderizarCuadroHonorTop10AprendicesMetricas(estudiantes, mentores) {
  const medallas = ['🥇 #1', '🥈 #2', '🥉 #3'];

  // 1. Acordeón Top Estudiantes con Mejor Rendimiento (Top 10 real, sin filas vacías)
  const topEstSorted = [...(estudiantes || [])]
    .sort((a, b) => ((b.promedio_avance || 0) - (a.promedio_avance || 0)) || ((b.total_minutos || 0) - (a.total_minutos || 0)))
    .slice(0, 10);
  renderizarTopAprendices(topEstSorted);

  // 2. Acordeón Top Mentores con Mejor Rendimiento (Top 10 real, sin filas vacías)
  const tbodyMentores = document.getElementById('tabla-top-mentores-metricas-body');
  if (tbodyMentores) {
    const listaMen = Array.isArray(mentores) ? mentores : [];
    if (listaMen.length === 0) {
      tbodyMentores.innerHTML = '<tr><td colspan="5" class="py-5 text-center text-slate-400 text-xs">No hay mentores estudiantiles registrados aún en esta institución.</td></tr>';
    } else {
      const enriquecidos = listaMen.map(m => {
        const asignados = (estudiantes || []).filter(e => Number(e.mentor_id) === Number(m.id));
        const cantApr = m.aprendices_a_cargo ?? asignados.length ?? m.total_aprendices ?? 0;
        const promEst = asignados.length > 0
          ? Math.round(asignados.reduce((acc, e) => acc + Number(e.promedio_avance || 0), 0) / asignados.length)
          : 0;
        const pct = Math.round(m.promedio_formacion_pct ?? promEst ?? 0);
        const tiempoTxt = m.horas_formacion !== undefined
          ? `${m.horas_formacion || 0} hrs (${m.minutos_formacion || 0} min)`
          : `${m.cursos_completados || 0} cursos`;
        return { ...m, _cantApr: cantApr, _pct: pct, _tiempoTxt: tiempoTxt };
      }).sort((a, b) => (b._pct - a._pct) || (b._cantApr - a._cantApr)).slice(0, 10);

      tbodyMentores.innerHTML = enriquecidos.map((m, idx) => {
        const puesto = idx + 1;
        const badgePuesto = puesto <= 3 ? medallas[idx] : `#${puesto}`;
        return `
          <tr ondblclick="${m.id ? `abrirExpedienteUsuario(${m.id})` : ''}" title="Doble clic para ver gráficas y métricas individuales" class="hover:bg-slate-50 dark:hover:bg-[#121216] transition-colors cursor-pointer">
            <td class="py-2.5 px-3 text-center font-black text-xs text-purple-700 dark:text-purple-400">${badgePuesto}</td>
            <td class="py-2.5 px-3">
              <strong class="font-bold text-[#0F172A] dark:text-white block">${escapeHtml(m.nombre || 'Mentor')}</strong>
              ${m.correo ? `<span class="text-[10px] font-mono text-slate-400">${escapeHtml(m.correo)}</span>` : ''}
            </td>
            <td class="py-2.5 px-3 font-semibold text-slate-700 dark:text-slate-200">${m._cantApr} aprendices</td>
            <td class="py-2.5 px-3">
              <div class="flex items-center space-x-2">
                <div class="w-20 bg-slate-100 dark:bg-[#18181F] rounded-full h-2 overflow-hidden">
                  <div class="bg-gradient-to-r from-purple-500 to-sky-500 h-2 rounded-full" style="width: ${Math.min(100, m._pct)}%;"></div>
                </div>
                <span class="font-bold text-xs text-[#0F172A] dark:text-white">${m._pct}%</span>
              </div>
            </td>
            <td class="py-2.5 px-3 text-slate-600 dark:text-slate-300 font-medium">${escapeHtml(m._tiempoTxt)}</td>
          </tr>
        `;
      }).join('');
    }
  }
}

let _chartAdminQuizzesMentoresInstance = null;

async function cargarQuizzesAsignadosAlMentor() {
  if (!currentUser || currentUser.rol !== 'Mentor') return;
  const grid = document.getElementById('grid-mentor-quizzes-asignados');
  const badge = document.getElementById('badge-mentor-quizzes-inst-total');
  if (!grid) return;

  try {
    const orgId = currentUser.organizacion_id || 0;
    const res = await fetch(`${API_BASE}/api/quizzes/listar?destinatario_rol=Mentor&organizacion_id=${encodeURIComponent(orgId)}&usuario_id=${encodeURIComponent(currentUser.id)}`);
    const json = await res.json();
    const lista = Array.isArray(json.data) ? json.data : [];
    mentorQuizzesAsignadosActuales = lista;
    if (badge) badge.innerText = `${lista.length} ${lista.length === 1 ? 'evaluación' : 'evaluaciones'}`;

    if (lista.length === 0) {
      grid.innerHTML = `<div class="col-span-full p-6 rounded-xl border border-dashed border-slate-200 dark:border-[#22222A] bg-slate-50/50 dark:bg-[#121216] text-center text-xs text-slate-400">Tu Administrador Institucional aún no ha publicado quizzes evaluativos para mentores.</div>`;
      return;
    }

    grid.innerHTML = lista.map(q => {
      const completado = Boolean(q.completado);
      const nota = Math.round(q.calificacion || 0);
      const aprobado = Boolean(q.aprobado);
      const maxInt = Math.max(1, Number(q.max_intentos || 1));
      const intUsados = Math.max(0, Number(q.intentos_usados !== undefined ? q.intentos_usados : (completado ? 1 : 0)));
      const intRest = Math.max(0, maxInt - intUsados);
      const bloqueado = Boolean(q.bloqueado_intentos || intUsados >= maxInt);
      return `
        <div class="p-4 rounded-xl border border-slate-200 dark:border-[#22222A] bg-white dark:bg-[#121216] flex flex-col justify-between gap-3 shadow-2xs">
          <div class="space-y-2">
            <div class="flex items-center justify-between gap-2 flex-wrap">
              <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-50 dark:bg-[#18181F] text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-[#27272A]">${escapeHtml(q.coleccion_titulo || 'Colección Microsoft')}</span>
              <div class="flex items-center gap-1.5">
                <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-[#18181F] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-[#27272A]">Intentos: ${intUsados}/${maxInt}</span>
                <span class="text-[10px] font-mono text-slate-400">${q.duracion_minutos || 20} min</span>
              </div>
            </div>
            <h4 class="text-xs font-extrabold text-[#0F172A] dark:text-white leading-snug">${escapeHtml(q.titulo)}</h4>
            <p class="text-[11px] text-slate-500 dark:text-slate-400">${escapeHtml(q.descripcion || `${q.total_preguntas || 0} preguntas evaluativas`)}</p>
          </div>
          <div class="pt-3 border-t border-slate-100 dark:border-[#1E2028] flex items-center justify-between gap-2 flex-wrap">
            ${completado
              ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold ${aprobado ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-[#18181F] dark:text-sky-400 dark:border-[#27272A]' : 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-[#18181F] dark:text-purple-300 dark:border-[#27272A]'} border">${aprobado ? '✓ Aprobado' : 'Nota'}: ${nota}%</span>`
              : `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-[#18181F] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-[#27272A]">Pendiente</span>`}
            <div class="flex items-center gap-1.5">
              ${completado ? `
                <button type="button" onclick="abrirModalVerFeedbackQuizAprendiz(${q.id})" class="btn-admin-blanco px-2.5 py-1.5 rounded-xl text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer">
                  <i data-lucide="eye" class="w-3 h-3"></i>
                  <span>Resultados</span>
                </button>
              ` : ''}
              ${bloqueado ? `
                <span class="px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-[#121318] border border-slate-200 dark:border-[#27272A] text-[10px] font-bold text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
                  <i data-lucide="lock" class="w-3 h-3"></i>
                  <span>Nota definitiva</span>
                </span>
              ` : `
                <button type="button" onclick="abrirModalResolverQuiz(${q.id})" class="btn-admin-blanco btn-acento-morado px-3 py-1.5 rounded-xl text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer">
                  <i data-lucide="play" class="w-3 h-3"></i>
                  <span>${completado ? `Reintentar (${intRest})` : `Responder (${intUsados + 1}/${maxInt})`}</span>
                </button>
              `}
            </div>
          </div>
        </div>
      `;
    }).join('');
    refrescarIconos();
  } catch (e) {
    console.error('Error cargando quizzes asignados al mentor:', e);
  }
}

async function cargarQuizzesParaMentoresAdmin(orgId) {
  const sec = document.getElementById('seccion-admin-quizzes-mentores');
  const grid = document.getElementById('grid-admin-quizzes-mentores');
  const tbody = document.getElementById('tabla-admin-quizzes-mentores-body');
  if (!sec || !grid || !tbody) return;

  const esAdminOSuper = currentUser && (currentUser.rol === 'Administrador' || currentUser.rol === 'Super Administrador');
  const targetOrg = parseInt(orgId || _analiticaOrgActiva || currentUser?.organizacion_id || 0, 10);
  if (!esAdminOSuper || !targetOrg) {
    sec.classList.add('hidden');
    return;
  }

  sec.classList.remove('hidden');
  try {
    const res = await fetch(`${API_BASE}/api/admin/convenio/${encodeURIComponent(targetOrg)}/quizzes-mentores`);
    const json = await res.json();
    const quizzes = json.quizzes || [];
    const resultados = json.resultados_mentores || [];

    if (quizzes.length === 0) {
      grid.innerHTML = `<div class="col-span-full p-6 rounded-xl border border-dashed border-slate-200 dark:border-[#22222A] bg-slate-50/50 dark:bg-[#121216] text-center text-xs text-slate-400">Aún no has creado quizzes para tus mentores. Pulsa <strong>+ Crear Quiz para Mentores</strong> para publicar el primero.</div>`;
    } else {
      grid.innerHTML = quizzes.map(q => `
        <div class="p-4 rounded-xl bg-white dark:bg-[#121216] border border-slate-200 dark:border-[#22222A] flex flex-col justify-between gap-2.5 shadow-2xs">
          <div class="space-y-1.5">
            <div class="flex items-center justify-between gap-2">
              <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-50 dark:bg-[#18181F] text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-[#27272A]">${escapeHtml(q.coleccion_titulo || 'Colección Microsoft')}</span>
              <span class="text-[10px] font-mono text-slate-400">${q.duracion_minutos || 20} min</span>
            </div>
            <h4 class="text-xs font-extrabold text-[#0F172A] dark:text-white leading-snug">${escapeHtml(q.titulo)}</h4>
            <p class="text-[11px] text-slate-500 dark:text-slate-400">${q.total_preguntas || 0} preguntas · Promedio: <strong class="text-purple-700 dark:text-purple-400">${q.promedio_calificacion || 0}%</strong></p>
          </div>
          <div class="pt-2.5 border-t border-slate-100 dark:border-[#1E2028] flex items-center justify-between text-[11px]">
            <span class="text-slate-500 dark:text-slate-400">Entregas: <strong class="text-[#0F172A] dark:text-white">${q.total_entregas || 0}</strong> (${q.total_aprobados || 0} aprob.)</span>
            <button type="button" onclick="eliminarQuizParaMentoresAdmin(${q.id}, '${escapeHtml(q.titulo)}', ${targetOrg})" class="btn-admin-blanco px-2 py-1 rounded-lg text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer">
              <i data-lucide="trash-2" class="w-3 h-3"></i>
              <span>Eliminar</span>
            </button>
          </div>
        </div>
      `).join('');
    }

    if (resultados.length === 0) {
      tbody.innerHTML = `<tr><td colspan="5" class="py-6 text-center text-slate-400">No hay mentores registrados en esta institución.</td></tr>`;
    } else {
      tbody.innerHTML = resultados.map(r => `
        <tr ondblclick="abrirExpedienteUsuario(${r.mentor_id})" title="Doble clic para ver expediente individual" class="hover:bg-slate-50 dark:hover:bg-[#121216] transition-colors cursor-pointer">
          <td class="py-2.5 pr-2">
            <strong class="font-bold text-[#0F172A] dark:text-white block truncate">${escapeHtml(r.nombre)}</strong>
            <span class="text-[10px] font-mono text-slate-400 block truncate">${escapeHtml(r.correo)}</span>
          </td>
          <td class="py-2.5 px-2 text-center font-semibold">${r.quizzes_respondidos} / ${r.quizzes_totales}</td>
          <td class="py-2.5 px-2 text-center font-bold text-purple-700 dark:text-purple-400">${r.quizzes_aprobados}</td>
          <td class="py-2.5 px-2 text-center font-extrabold text-[#0F172A] dark:text-white">${Math.round(r.promedio_calificacion || 0)}%</td>
          <td class="py-2.5 pl-2 text-right">
            <span class="px-2 py-0.5 rounded-full text-[10px] font-bold border ${r.estado === 'Aprobado' ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-[#18181F] dark:text-sky-400 dark:border-[#27272A]' : 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-[#18181F] dark:text-slate-300 dark:border-[#27272A]'}">${escapeHtml(r.estado)}</span>
          </td>
        </tr>
      `).join('');
    }

    // Gráfica Chart.js de Calificación Quizzes por Mentor (%) en morado vibrante #8B5CF6
    const canvas = document.getElementById('chart-admin-quizzes-mentores');
    if (canvas && window.Chart) {
      if (_chartAdminQuizzesMentoresInstance) {
        try { _chartAdminQuizzesMentoresInstance.destroy(); } catch (_) {}
      }
      const esOscuro = (
        document.documentElement.getAttribute('data-theme') === 'dark' ||
        document.documentElement.classList.contains('dark')
      );
      const labels = resultados.length > 0 ? resultados.map(r => (r.nombre || 'Mentor').split(' ')[0]) : ['Sin mentores'];
      const vals = resultados.length > 0 ? resultados.map(r => Math.round(r.promedio_calificacion || 0)) : [0];
      _chartAdminQuizzesMentoresInstance = new Chart(canvas.getContext('2d'), {
        type: 'bar',
        data: {
          labels,
          datasets: [{
            label: 'Calificación Quizzes (%)',
            data: vals,
            backgroundColor: '#8B5CF6',
            borderRadius: 8,
            maxBarThickness: 36
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            y: {
              beginAtZero: true,
              max: 100,
              ticks: { color: esOscuro ? '#FFFFFF' : '#0F172A', font: { size: 11, weight: '600' }, callback: v => v + '%' },
              grid: { color: esOscuro ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)' }
            },
            x: {
              ticks: { color: esOscuro ? '#FFFFFF' : '#0F172A', font: { size: 11, weight: 'bold' } },
              grid: { display: false }
            }
          }
        }
      });
    }
    refrescarIconos();
  } catch (err) {
    console.error('Error cargando quizzes de mentores:', err);
  }
}

async function eliminarQuizParaMentoresAdmin(quizId, titulo, orgId) {
  if (!confirm(`¿Deseas eliminar el quiz '${titulo}'?`)) return;
  try {
    const res = await fetch(`${API_BASE}/api/quizzes/${quizId}`, { method: 'DELETE' });
    const json = await res.json();
    if (!res.ok) throw new Error(json.detail || 'Error al eliminar quiz');
    mostrarToast(`Quiz '${titulo}' eliminado.`, 'info');
    cargarQuizzesParaMentoresAdmin(orgId);
  } catch (err) {
    mostrarToast(err.message, 'error');
  }
}

function renderizarTablaComparativaInstituciones(data) {
  const tbody = document.getElementById('tabla-comparativa-instituciones-body');
  const cardComp = document.getElementById('card-comparativa-instituciones-global');
  if (!tbody || !cardComp) return;

  const listaInst = (data.instituciones_comparativa && data.instituciones_comparativa.length > 0)
    ? data.instituciones_comparativa
    : allOrganizations.map(o => ({
        id: o.id,
        nombre: o.nombre,
        tipo_organizacion: o.tipo_organizacion,
        licencias_asignadas: o.licencias_asignadas || 500,
        total_administradores: o.total_admins || 0,
        total_mentores: o.total_mentores || 0,
        total_aprendices: o.total_estudiantes_reales || 0,
        total_colecciones: o.total_colecciones || 0,
        modulos_completados: 0,
        modulos_asignados: 0,
        porcentaje_avance: o.porcentaje_avance || 0,
        es_avance_manual: o.es_avance_manual || false,
        logo_url: o.logo_url || '',
        logo_light_url: o.logo_light_url || o.logo_url || '',
        logo_dark_url: o.logo_dark_url || ''
      }));

  if (listaInst.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" class="py-8 text-center text-slate-400 text-xs">No hay instituciones registradas. Crea tu primera institución en <strong>Creador de Entornos</strong>.</td></tr>`;
    return;
  }

  window.__ultimasInstitucionesComparativa = listaInst;

  tbody.innerHTML = listaInst.map((inst, idx) => {
    const pct = Math.min(100, Math.max(0, Math.round((inst.porcentaje_avance || 0) * 10) / 10));
    const nombreEsc = (inst.nombre || '').replace(/'/g, "\\'");
    return `
      <tr onclick="mostrarDrillDownInstitucionPorId(${inst.id})" class="hover:bg-cyan-50/50 transition-colors cursor-pointer">
        <td class="py-3 pr-3">
          <div class="flex items-center gap-2.5">
            ${renderLogoInstitucionHTML(inst, 'w-8 h-8')}
            <div>
              <strong class="text-xs font-bold text-[#0a192f] dark:text-white block">${escapeHtml(inst.nombre)}</strong>
              <span class="text-[10px] text-slate-400">${escapeHtml(inst.tipo_organizacion || 'Institución')} · ${inst.licencias_asignadas || 500} cupos</span>
            </div>
          </div>
        </td>
        <td class="py-3 px-3 text-center font-extrabold text-sky-800">${inst.total_administradores || 0}</td>
        <td class="py-3 px-3 text-center font-extrabold text-purple-700">${inst.total_mentores || 0}</td>
        <td class="py-3 px-3 text-center font-extrabold text-cyan-700">${inst.total_aprendices || 0}</td>
        <td class="py-3 px-3 text-center font-mono text-xs text-indigo-700 font-bold">${inst.modulos_completados || 0} / ${inst.modulos_asignados || 0}</td>
        <td class="py-3 px-3">
          <div class="flex items-center gap-2">
            <div class="w-24 bg-slate-100 rounded-full h-2.5 overflow-hidden border border-slate-200">
              <div class="h-2.5 rounded-full ${pct >= 80 ? 'bg-emerald-500' : (pct >= 40 ? 'bg-cyan-600' : 'bg-amber-500')}" style="width: ${pct}%"></div>
            </div>
            <span class="text-xs font-black text-[#0a192f]">${pct}%</span>
            ${inst.es_avance_manual ? '<span class="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[9px] font-extrabold">Manual</span>' : ''}
          </div>
        </td>
        <td class="py-3 pl-3 text-right whitespace-nowrap" onclick="event.stopPropagation();">
          <div class="inline-flex items-center gap-1.5">
            <button type="button" onclick="mostrarDrillDownInstitucionPorId(${inst.id})" class="btn-admin-blanco px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-all" title="Desplegar explicación detallada (Drill-Down)">
              Desglose
            </button>
            ${HABILITAR_MODO_PRUEBAS_SUPERADMIN && (!currentUser || currentUser.rol === 'Super Administrador') ? `
            <button type="button" onclick="abrirModalControlAvancePruebas(${inst.id})" class="btn-admin-blanco px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-all" title="Ajustar porcentaje manualmente">
              %
            </button>` : ''}
            <button type="button" onclick="cambiarOrganizacionAnalitica(${inst.id})" class="btn-admin-blanco px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-all" title="Abrir vista individual de esta institución">
              Ver Individual →
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

function mostrarDrillDownInstitucionPorId(orgId) {
  const lista = window.__ultimasInstitucionesComparativa || allOrganizations || [];
  const inst = lista.find(o => parseInt(o.id) === parseInt(orgId));
  if (!inst) return;
  mostrarDrillDownMetricas({
    tipo: 'institucion',
    institucion: inst,
    totalInstituciones: lista.length,
    sumaAvances: lista.reduce((a, b) => a + (b.porcentaje_avance || 0), 0),
    totalAprendicesGlobal: lista.reduce((a, b) => a + (b.total_aprendices ?? b.total_estudiantes_reales ?? 0), 0)
  });
}

function mostrarDrillDownMetricas(payload) {
  const panel = document.getElementById('panel-drilldown-metricas');
  const tit = document.getElementById('drilldown-titulo');
  const badgeModo = document.getElementById('drilldown-badge-modo');
  const contCards = document.getElementById('drilldown-contenido-dinamico');
  const contExp = document.getElementById('drilldown-explicacion-texto');
  const btnAjustar = document.getElementById('btn-drilldown-ajustar-avance');
  if (!panel || !contCards || !contExp) return;

  panel.classList.remove('hidden');

  if (payload.tipo === 'institucion') {
    const inst = payload.institucion;
    const pct = Math.round((inst.porcentaje_avance || 0) * 10) / 10;
    const aprendices = inst.total_aprendices ?? inst.total_estudiantes_reales ?? 0;
    const mentores = inst.total_mentores || 0;
    const admins = inst.total_administradores ?? inst.total_admins ?? 0;
    const modComp = inst.modulos_completados || 0;
    const modAsig = inst.modulos_asignados || 0;
    const colecciones = inst.total_colecciones || 0;
    const pesoSobreTotal = payload.sumaAvances > 0
      ? Math.round((pct / payload.sumaAvances) * 1000) / 10
      : (payload.totalInstituciones > 0 ? Math.round((100 / payload.totalInstituciones) * 10) / 10 : 100);

    if (tit) tit.innerText = `🏛️ ${inst.nombre} — ${pct}% de Avance`;
    if (badgeModo) {
      badgeModo.innerText = inst.es_avance_manual ? '🎛️ Porcentaje Controlado Manualmente por SuperAdmin' : '📊 Porcentaje Calculado por Avance Real en Azure SQL';
      badgeModo.className = inst.es_avance_manual
        ? 'text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300'
        : 'text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800';
    }
    if (btnAjustar) {
      btnAjustar.onclick = () => abrirModalControlAvancePruebas(inst.id);
    }

    contCards.innerHTML = `
      <div class="card-drilldown-subitem p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs">
        <span class="text-[10px] font-bold uppercase text-slate-400 dark:text-slate-400 block">Avance Asignado / Real</span>
        <strong class="text-xl font-black text-emerald-700 dark:text-emerald-400">${pct}%</strong>
        <span class="text-[11px] text-slate-500 dark:text-slate-400 block mt-0.5">Representa el ${pesoSobreTotal}% del peso gráfico comparativo</span>
      </div>
      <div class="card-drilldown-subitem p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs">
        <span class="text-[10px] font-bold uppercase text-slate-400 dark:text-slate-400 block">Estructura Humana</span>
        <strong class="text-sm font-black text-[#0a192f] dark:text-slate-100 block mt-0.5">${aprendices} Aprendices · ${mentores} Mentores</strong>
        <span class="text-[11px] text-sky-800 dark:text-sky-300 font-bold block mt-0.5">${admins} Administradores</span>
      </div>
      <div class="card-drilldown-subitem p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs">
        <span class="text-[10px] font-bold uppercase text-slate-400 dark:text-slate-400 block">Módulos y Colecciones</span>
        <strong class="text-xl font-black text-indigo-700 dark:text-indigo-400">${modComp} / ${modAsig}</strong>
        <span class="text-[11px] text-slate-500 dark:text-slate-400 block mt-0.5">${colecciones} colección(es) activa(s)</span>
      </div>
      <div class="card-drilldown-subitem p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs flex flex-col justify-between">
        <span class="text-[10px] font-bold uppercase text-slate-400 dark:text-slate-400 block">Acción Directa</span>
        <button type="button" onclick="cambiarOrganizacionAnalitica(${inst.id})" class="mt-1 w-full py-1.5 px-3 rounded-lg bg-[#0a192f] hover:bg-[#112240] text-cyan-300 font-bold text-xs cursor-pointer border border-cyan-500/30">
          Inspeccionar Institución →
        </button>
      </div>
    `;

    contExp.innerHTML = `
      <strong>📌 ¿Por qué ${escapeHtml(inst.nombre)} registra un ${pct}% frente al consolidado?</strong><br>
      • <strong>Origen del indicador:</strong> ${inst.es_avance_manual
        ? `El Superadministrador fijó manualmente un avance global del <strong>${pct}%</strong> en el módulo de <em>Control de Avance / Modo Pruebas</em> (persistido en Azure SQL).`
        : `Calculado dinámicamente a partir del progreso de sus <strong>${aprendices} aprendiz(ces)</strong> en <strong>${colecciones} colección(es)</strong> (${modComp} de ${modAsig} módulos completados).`}<br>
      • <strong>Equipo institucional activo:</strong> Cuenta con <strong>${admins} Administrador(es)</strong>, <strong>${mentores} Mentor(es)</strong> y <strong>${aprendices} Aprendiz(ces)</strong>.<br>
      • <strong>Proporción frente al total:</strong> En la gráfica consolidada, esta institución aporta un peso relativo del <strong>${pesoSobreTotal}%</strong> respecto a la suma de desempeños de las ${payload.totalInstituciones} instituciones activas.
    `;
  } else if (payload.tipo === 'coleccion') {
    const col = payload.coleccion;
    const pct = Math.round((col.promedio_avance || 0) * 10) / 10;
    const mat = col.total_aprendices_matriculados || 0;
    const enProg = col.estudiantes_en_progreso || 0;
    const comp = col.estudiantes_completados || 0;
    const sinIni = col.estudiantes_sin_iniciar || 0;
    if (tit) tit.innerText = `📚 ${col.titulo} — ${pct}% de Avance`;
    if (badgeModo) badgeModo.innerText = `${col.total_modulos || 3} Módulos Oficiales`;

    contCards.innerHTML = `
      <div class="card-drilldown-subitem p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs">
        <span class="text-[10px] font-bold uppercase text-slate-400 dark:text-slate-400 block">Avance en la Ruta</span>
        <strong class="text-xl font-black text-cyan-700 dark:text-cyan-400">${pct}%</strong>
        <span class="text-[11px] text-slate-500 dark:text-slate-400 block mt-0.5">${col.total_modulos || 3} módulos totales</span>
      </div>
      <div class="card-drilldown-subitem p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs">
        <span class="text-[10px] font-bold uppercase text-slate-400 dark:text-slate-400 block">Aprendices Matriculados</span>
        <strong class="text-xl font-black text-[#0a192f] dark:text-slate-100">${mat}</strong>
        <span class="text-[11px] text-slate-500 dark:text-slate-400 block mt-0.5">${sinIni} sin iniciar</span>
      </div>
      <div class="card-drilldown-subitem p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs">
        <span class="text-[10px] font-bold uppercase text-slate-400 dark:text-slate-400 block">En Progreso Activo</span>
        <strong class="text-xl font-black text-amber-600 dark:text-amber-400">${enProg}</strong>
        <span class="text-[11px] text-slate-500 dark:text-slate-400 block mt-0.5">Cursando módulos</span>
      </div>
      <div class="card-drilldown-subitem p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs">
        <span class="text-[10px] font-bold uppercase text-slate-400 dark:text-slate-400 block">Certificados (100%)</span>
        <strong class="text-xl font-black text-emerald-700 dark:text-emerald-400">${comp}</strong>
        <span class="text-[11px] text-slate-500 dark:text-slate-400 block mt-0.5">Tasa finalización: ${col.tasa_finalizacion || 0}%</span>
      </div>
    `;

    contExp.innerHTML = `
      <strong>📌 Desglose de la colección "${escapeHtml(col.titulo)}":</strong><br>
      • De los <strong>${mat} aprendices matriculados</strong> en esta ruta, <strong>${comp}</strong> ya completaron el 100% de los módulos (${col.total_modulos || 3} módulos), <strong>${enProg}</strong> se encuentran en progreso y <strong>${sinIni}</strong> aún no han iniciado.<br>
      • Puedes modificar este avance por grupo o por integrante usando el botón <strong>"Ajustar % Manualmente"</strong> arriba a la derecha.
    `;
  } else if (payload.tipo === 'segmento_modulos') {
    if (tit) tit.innerText = `📊 Segmento: ${payload.etiqueta} (${payload.cantidad} aprendices · ${payload.porcentajeTotal}%)`;
    contCards.innerHTML = `
      <div class="p-3.5 rounded-xl bg-white border border-slate-200 shadow-2xs">
        <span class="text-[10px] font-bold uppercase text-slate-400 block">Aprendices en este Nivel</span>
        <strong class="text-xl font-black text-purple-700">${payload.cantidad}</strong>
      </div>
      <div class="p-3.5 rounded-xl bg-white border border-slate-200 shadow-2xs">
        <span class="text-[10px] font-bold uppercase text-slate-400 block">Proporción del Total</span>
        <strong class="text-xl font-black text-cyan-700">${payload.porcentajeTotal}%</strong>
      </div>
      <div class="p-3.5 rounded-xl bg-white border border-slate-200 shadow-2xs">
        <span class="text-[10px] font-bold uppercase text-slate-400 block">Total Aprendices Evaluados</span>
        <strong class="text-xl font-black text-[#0a192f]">${payload.totalEstudiantes}</strong>
      </div>
      <div class="p-3.5 rounded-xl bg-white border border-slate-200 shadow-2xs">
        <span class="text-[10px] font-bold uppercase text-slate-400 block">Mentores / Admins</span>
        <strong class="text-sm font-black text-sky-800 block mt-1">${payload.totalMentores} Mentores · ${payload.totalAdmins} Admins</strong>
      </div>
    `;
    contExp.innerHTML = `
      <strong>📌 Explicación del segmento "${escapeHtml(payload.etiqueta)}":</strong><br>
      • Representa a <strong>${payload.cantidad} de los ${payload.totalEstudiantes} aprendices</strong> (${payload.porcentajeTotal}% del total de la institución), supervisados por <strong>${payload.totalMentores} mentor(es)</strong> y <strong>${payload.totalAdmins} administrador(es)</strong>.
    `;
  }

  panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  refrescarIconos();
}

function renderizarColeccionesOrganizacion(colecciones) {
  const grid = document.getElementById('grid-org-colecciones-analitica');
  if (!grid) return;

  if (colecciones.length === 0) {
    grid.innerHTML = `
      <div class="col-span-full p-8 text-center bg-slate-50 border border-slate-200 rounded-2xl">
        <div class="w-12 h-12 rounded-xl bg-cyan-50 text-cyan-700 flex items-center justify-center mx-auto mb-2">
          <i data-lucide="layers" class="w-6 h-6"></i>
        </div>
        <h4 class="text-sm font-bold text-slate-700">Esta organización no tiene colecciones asignadas</h4>
        <p class="text-xs text-slate-400 mt-1 max-w-sm mx-auto">Utiliza el botón "Enviar Colección a esta Institución" para comenzar el seguimiento de sus aprendices.</p>
        <button onclick="abrirModalEnviarColeccion()" class="mt-3 px-3.5 py-1.5 rounded-xl bg-cyan-700 hover:bg-cyan-800 text-white text-xs font-bold shadow-sm inline-flex items-center gap-1.5">
          <i data-lucide="send" class="w-3.5 h-3.5"></i>
          <span>Enviar Primera Colección</span>
        </button>
      </div>
    `;
    refrescarIconos();
    return;
  }

  const orgId = analiticaOrgActual?.organizacion?.id;

  grid.innerHTML = colecciones.map(c => {
    const totalMod = c.total_modulos || 3;
    const prom = Math.round(c.promedio_avance || 0);

    const dist = c.distribucion_modulos || {};
    const chipsModulos = [];
    for (let i = 0; i <= totalMod; i++) {
      const cant = dist[`${i}_modulos`] || 0;
      chipsModulos.push(`<span class="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">${cant} con ${i} mód.</span>`);
    }

    return `
      <div class="corp-card p-5 flex flex-col justify-between hover:shadow-md transition-shadow border border-slate-200">
        <div>
          <div class="flex items-center justify-between mb-2">
            <span class="text-[10px] font-bold text-cyan-600 uppercase tracking-wider">${c.tipo_material || 'Colección Microsoft'}</span>
            <span class="px-2 py-0.5 rounded-full text-[10px] font-black bg-purple-100 text-purple-800 border border-purple-200">
              ${totalMod} Módulos
            </span>
          </div>

          <h4 class="text-sm font-bold text-[#0a192f] dark:text-white leading-snug mb-1.5">${escapeHtml(c.titulo)}</h4>
          <div class="flex items-center flex-wrap gap-1.5 mb-2">
            <span class="px-2 py-0.5 rounded text-[10px] font-bold bg-cyan-50 text-cyan-800 border border-cyan-200 dark:bg-cyan-950/60 dark:text-cyan-300 dark:border-cyan-800">
              🏷️ ${escapeHtml(c.etiqueta_destino || (c.rol_destino === 'Mentor' ? 'Para Mentores' : (c.rol_destino === 'Aprendiz' ? 'Para Aprendices' : 'Para Todos')))}
            </span>
            ${c.fecha_asignacion ? `<span class="text-[10px] text-slate-400 font-mono">📅 Enviada: ${escapeHtml(c.fecha_asignacion)}</span>` : ''}
          </div>
          ${c.mensaje_superadmin ? `
            <div class="mb-2.5 p-2 rounded-lg bg-amber-50/80 dark:bg-slate-800 border border-amber-200 dark:border-cyan-800 text-[11px] text-slate-700 dark:text-slate-200">
              <strong class="font-bold text-amber-900 dark:text-cyan-300 block">💬 Mensaje de Consultoría:</strong>
              <span>${escapeHtml(c.mensaje_superadmin)}</span>
            </div>
          ` : ''}
          
          <a href="${c.enlace_url}" target="_blank" class="text-[11px] text-cyan-600 hover:text-cyan-800 font-semibold underline flex items-center gap-1 mb-3">
            <span>Ruta en Microsoft Learn</span>
            <i data-lucide="external-link" class="w-3 h-3"></i>
          </a>

          <!-- Barra de Progreso del Avance Promedio -->
          <div class="space-y-1 mb-3">
            <div class="flex items-center justify-between text-[11px] font-bold">
              <span class="text-slate-600">Avance Promedio:</span>
              <span class="${prom >= 80 ? 'text-emerald-700' : (prom >= 40 ? 'text-cyan-700' : 'text-amber-700')}">${prom}%</span>
            </div>
            <div class="w-full bg-slate-100 rounded-full h-2 overflow-hidden border border-slate-200">
              <div class="h-2 rounded-full ${prom >= 80 ? 'bg-emerald-500' : (prom >= 40 ? 'bg-cyan-600' : 'bg-amber-500')} transition-all" style="width: ${prom}%"></div>
            </div>
          </div>

          <!-- Métricas Resumen -->
          <div class="grid grid-cols-3 gap-2 py-2 border-y border-slate-100 text-center mb-3">
            <div>
              <span class="text-[10px] text-slate-400 font-bold block uppercase">Matriculados</span>
              <strong class="text-xs text-slate-800 font-black">${c.total_aprendices_matriculados || 0}</strong>
            </div>
            <div>
              <span class="text-[10px] text-slate-400 font-bold block uppercase">En Progreso</span>
              <strong class="text-xs text-cyan-700 font-black">${c.estudiantes_en_progreso || 0}</strong>
            </div>
            <div>
              <span class="text-[10px] text-slate-400 font-bold block uppercase">Certificados</span>
              <strong class="text-xs text-emerald-700 font-black">${c.estudiantes_completados || 0}</strong>
            </div>
          </div>

          <!-- Distribución de módulos -->
          <div class="flex items-center gap-1 flex-wrap mb-2">
            ${chipsModulos.join('')}
          </div>
        </div>

        <div class="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
          <span class="text-[10px] text-slate-400 font-mono">ID Colección #${c.id}</span>
          <button onclick="desvincularColeccionOrganizacion(${c.id}, ${orgId})" class="text-[11px] text-rose-600 hover:text-rose-800 font-bold hover:underline" title="Desvincular colección de esta organización">
            Desvincular
          </button>
        </div>
      </div>
    `;
  }).join('');
  refrescarIconos();
}

function renderizarGraficasOrganizacion(data) {
  const esGlobal = Boolean(data.es_vista_global);
  const instComparativa = data.instituciones_comparativa || [];
  const colecciones = data.colecciones || [];
  const estudiantes = data.estudiantes || [];
  const paletaColores = ['#0284c7', '#059669', '#7c3aed', '#ea580c', '#0d9488', '#2563eb', '#db2777', '#d97706'];

  const titBarras = document.getElementById('titulo-grafica-barras-org');
  const subBarras = document.getElementById('subtitulo-grafica-barras-org');
  const titDona = document.getElementById('titulo-grafica-dona-org');
  const subDona = document.getElementById('subtitulo-grafica-dona-org');

  if (esGlobal && instComparativa.length > 0) {
    if (titBarras) titBarras.innerText = 'Avance (%) por Institución Activa (Haz clic para Drill-Down)';
    if (subBarras) subBarras.innerText = 'Comparativa en tiempo real del porcentaje de progreso de cada institución registrada.';
    if (titDona) titDona.innerText = 'Distribución de Avance y Peso por Institución (Pastel / Dona Interactivo)';
    if (subDona) subDona.innerText = 'Haz clic sobre el segmento o porcentaje de cualquier institución para abrir su desglose.';
  } else {
    if (titBarras) titBarras.innerText = 'Avance Promedio (%) por Colección Asignada';
    if (subBarras) subBarras.innerText = 'Haz clic en cualquier barra para ver cuántos aprendices y módulos explican esa cifra.';
    if (titDona) titDona.innerText = 'Distribución de Aprendices según Módulos Completados';
    if (subDona) subDona.innerText = 'Haz clic en cualquier segmento del diagrama de dona para ver la explicación frente al total.';
  }

  const canvasBarras = document.getElementById('chartOrgColeccionesBarras');
  if (canvasBarras && window.Chart) {
    if (chartOrgColeccionesInstance) chartOrgColeccionesInstance.destroy();
    const esModoOscuroBarras = (
      document.documentElement.getAttribute('data-theme') === 'dark' ||
      document.documentElement.classList.contains('dark')
    );
    const colorEjesBarras = esModoOscuroBarras ? '#FFFFFF' : '#0F172A';
    const colorGridBarras = esModoOscuroBarras ? 'rgba(255, 255, 255, 0.08)' : 'rgba(15, 23, 42, 0.08)';

    if (esGlobal && instComparativa.length > 0) {
      const labels = instComparativa.map(i => i.nombre.length > 22 ? i.nombre.substring(0, 22) + '…' : i.nombre);
      const valores = instComparativa.map(i => Math.round((i.porcentaje_avance || 0) * 10) / 10);
      const bgColors = instComparativa.map((_, idx) => paletaColores[idx % paletaColores.length]);

      chartOrgColeccionesInstance = new Chart(canvasBarras.getContext('2d'), {
        type: 'bar',
        data: {
          labels,
          datasets: [{
            label: '% de Avance Institucional',
            data: valores,
            backgroundColor: bgColors,
            borderRadius: 8
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          onClick: (evt, elements) => {
            if (elements && elements.length > 0) {
              const idx = elements[0].index;
              const inst = instComparativa[idx];
              if (inst) mostrarDrillDownInstitucionPorId(inst.id);
            }
          },
          scales: {
            y: {
              beginAtZero: true,
              max: 100,
              ticks: { color: colorEjesBarras, callback: v => v + '%', font: { size: 11, weight: '600' } },
              grid: { color: colorGridBarras }
            },
            x: {
              ticks: { color: colorEjesBarras, font: { size: 11, family: 'Plus Jakarta Sans', weight: '600' } },
              grid: { display: false }
            }
          },
          plugins: {
            legend: { display: false },
            tooltip: {
              callbacks: {
                label: (ctx) => {
                  const inst = instComparativa[ctx.dataIndex];
                  return ` ${ctx.parsed.y}% Avance (${inst?.total_aprendices || 0} Aprendices, ${inst?.total_mentores || 0} Mentores, ${inst?.total_administradores || 0} Admins) — Clic para desglose`;
                }
              }
            }
          }
        }
      });
    } else {
      const labels = colecciones.map(c => c.titulo.length > 22 ? c.titulo.substring(0, 22) + '…' : c.titulo);
      const valores = colecciones.map(c => Math.round((c.promedio_avance || 0) * 10) / 10);

      chartOrgColeccionesInstance = new Chart(canvasBarras.getContext('2d'), {
        type: 'bar',
        data: {
          labels: labels.length > 0 ? labels : ['Sin colecciones asignadas'],
          datasets: [{
            label: '% Avance Promedio',
            data: valores.length > 0 ? valores : [0],
            backgroundColor: '#0284c7',
            borderRadius: 8
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          onClick: (evt, elements) => {
            if (elements && elements.length > 0 && colecciones[elements[0].index]) {
              mostrarDrillDownMetricas({ tipo: 'coleccion', coleccion: colecciones[elements[0].index] });
            }
          },
          scales: {
            y: {
              beginAtZero: true,
              max: 100,
              ticks: { color: colorEjesBarras, callback: v => v + '%', font: { size: 11, weight: '600' } },
              grid: { color: colorGridBarras }
            },
            x: {
              ticks: { color: colorEjesBarras, font: { size: 11, family: 'Plus Jakarta Sans', weight: '600' } },
              grid: { display: false }
            }
          },
          plugins: {
            legend: { display: false }
          }
        }
      });
    }
  }

  const canvasDona = document.getElementById('chartOrgModulosDona');
  if (canvasDona && window.Chart) {
    if (chartOrgModulosInstance) chartOrgModulosInstance.destroy();

    if (esGlobal && instComparativa.length > 0) {
      const esModoOscuroGlobal = document.body.classList.contains('tema-oscuro') || document.documentElement.classList.contains('dark');
      const labels = instComparativa.map(i => `${i.nombre} (${Math.round((i.porcentaje_avance || 0) * 10) / 10}%)`);
      const rawAvances = instComparativa.map(i => Math.round((i.porcentaje_avance || 0) * 10) / 10);
      const todoCero = rawAvances.every(v => v === 0);
      const valoresDona = todoCero
        ? instComparativa.map(i => Math.max(1, (i.total_aprendices || 0) + (i.total_mentores || 0) + (i.total_administradores || 0)))
        : rawAvances.map(v => Math.max(1, v));

      const paletaOscuraDona = todoCero
        ? ['#222634', '#0EA5E9', '#3B82F6', '#8B5CF6']
        : ['#0EA5E9', '#3B82F6', '#8B5CF6', '#222634'];
      const paletaClaraDona = todoCero
        ? ['#64748B', '#0284C7', '#1D4ED8', '#059669']
        : ['#0284C7', '#1D4ED8', '#059669', '#64748B'];
      const totalAprGlobal = instComparativa.reduce((acc, it) => acc + (it.total_aprendices || 0), 0);
      const promAvanceGlobal = Math.round((instComparativa.reduce((acc, it) => acc + (it.porcentaje_avance || 0), 0) / Math.max(1, instComparativa.length)) * 10) / 10;

      const pluginCentroGlobal = {
        id: 'centroDonaGlobal',
        afterDraw(chart) {
          const { ctx: c, chartArea } = chart;
          if (!chartArea) return;
          const cx = (chartArea.left + chartArea.right) / 2;
          const cy = (chartArea.top + chartArea.bottom) / 2;
          c.save();
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillStyle = esModoOscuroGlobal ? '#FFFFFF' : '#07101E';
          c.font = '800 22px "Plus Jakarta Sans", sans-serif';
          c.fillText(`${totalAprGlobal}`, cx, cy - 10);
          c.fillStyle = esModoOscuroGlobal ? '#38BDF8' : '#475569';
          c.font = '700 11px "Plus Jakarta Sans", sans-serif';
          c.fillText(`${promAvanceGlobal}% avance`, cx, cy + 12);
          c.restore();
        }
      };

      chartOrgModulosInstance = new Chart(canvasDona.getContext('2d'), {
        type: 'doughnut',
        data: {
          labels,
          datasets: [{
            data: valoresDona,
            backgroundColor: instComparativa.map((_, idx) =>
              esModoOscuroGlobal
                ? paletaOscuraDona[idx % paletaOscuraDona.length]
                : paletaClaraDona[idx % paletaClaraDona.length]
            ),
            borderWidth: 2,
            borderColor: esModoOscuroGlobal ? '#0D0E12' : '#FFFFFF',
            hoverOffset: 4
          }]
        },
        plugins: [pluginCentroGlobal],
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: '68%',
          onClick: (evt, elements) => {
            if (elements && elements.length > 0) {
              const inst = instComparativa[elements[0].index];
              if (inst) mostrarDrillDownInstitucionPorId(inst.id);
            }
          },
          plugins: {
            legend: {
              position: 'bottom',
              labels: {
                boxWidth: 12,
                color: esModoOscuroGlobal ? '#E4E4E7' : '#07101E',
                padding: 12,
                font: { size: 10, weight: '600', family: 'Plus Jakarta Sans' }
              }
            },
            tooltip: {
              callbacks: {
                label: (ctx) => {
                  const inst = instComparativa[ctx.dataIndex];
                  const pct = Math.round((inst?.porcentaje_avance || 0) * 10) / 10;
                  return ` ${inst?.nombre}: ${pct}% Avance | ${inst?.total_aprendices || 0} Aprendices, ${inst?.total_mentores || 0} Mentores, ${inst?.total_administradores || 0} Admins (Haz clic para ver desglose)`;
                }
              }
            }
          }
        }
      });
    } else {
      let c0 = 0, c1 = 0, c2 = 0, c3 = 0;
      estudiantes.forEach(e => {
        const m = e.total_modulos_completados || 0;
        if (m === 0) c0++;
        else if (m === 1) c1++;
        else if (m === 2) c2++;
        else c3++;
      });
      const etiquetasMod = ['0 Módulos (Sin iniciar)', '1 Módulo cursado', '2 Módulos cursados', '3+ Módulos (Certificados)'];
      const conteosMod = [c0, c1, c2, c3];
      const todosCeroMod = conteosMod.every(v => v === 0);
      const esModoOscuroDona = document.body.classList.contains('tema-oscuro') || document.documentElement.classList.contains('dark');
      const totalEstDona = estudiantes.length;
      const conAvanceDona = c1 + c2 + c3;
      const pctPartDona = totalEstDona > 0 ? Math.round((conAvanceDona / totalEstDona) * 100) : 0;

      const pluginCentroDona = {
        id: 'centroDonaModulos',
        afterDraw(chart) {
          const { ctx: c, chartArea } = chart;
          if (!chartArea) return;
          const cx = (chartArea.left + chartArea.right) / 2;
          const cy = (chartArea.top + chartArea.bottom) / 2;
          c.save();
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillStyle = esModoOscuroDona ? '#FFFFFF' : '#07101E';
          c.font = '800 22px "Plus Jakarta Sans", sans-serif';
          c.fillText(`${totalEstDona}`, cx, cy - 10);
          c.fillStyle = esModoOscuroDona ? '#38BDF8' : '#475569';
          c.font = '700 11px "Plus Jakarta Sans", sans-serif';
          c.fillText(`${pctPartDona}% activos`, cx, cy + 12);
          c.restore();
        }
      };

      chartOrgModulosInstance = new Chart(canvasDona.getContext('2d'), {
        type: 'doughnut',
        data: {
          labels: etiquetasMod,
          datasets: [{
            data: todosCeroMod ? [1, 0, 0, 0] : conteosMod,
            backgroundColor: esModoOscuroDona
              ? ['#222634', '#0EA5E9', '#3B82F6', '#8B5CF6']
              : ['#64748B', '#0284C7', '#1D4ED8', '#059669'],
            borderWidth: 2,
            borderColor: esModoOscuroDona ? '#0D0E12' : '#FFFFFF',
            hoverOffset: 4
          }]
        },
        plugins: [pluginCentroDona],
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: '68%',
          onClick: (evt, elements) => {
            if (elements && elements.length > 0) {
              const idx = elements[0].index;
              const cant = conteosMod[idx] || 0;
              const tot = estudiantes.length;
              const pctTot = tot > 0 ? Math.round((cant / tot) * 1000) / 10 : 0;
              mostrarDrillDownMetricas({
                tipo: 'segmento_modulos',
                etiqueta: etiquetasMod[idx],
                cantidad: cant,
                porcentajeTotal: pctTot,
                totalEstudiantes: tot,
                totalMentores: data.kpis?.total_mentores || 0,
                totalAdmins: data.kpis?.total_administradores || 0
              });
            }
          },
          plugins: {
            legend: {
              position: 'bottom',
              labels: {
                boxWidth: 12,
                color: esModoOscuroDona ? '#E4E4E7' : '#07101E',
                padding: 12,
                font: { size: 10, weight: '600', family: 'Plus Jakarta Sans' }
              }
            }
          }
        }
      });
    }
  }
}

function renderizarTablaEstudiantesAnalitica() {
  const tbody = document.getElementById('tabla-org-estudiantes-body');
  if (!tbody) return;

  const query = document.getElementById('input-buscar-aprendiz-analitica')?.value.toLowerCase().trim() || '';
  let lista = analiticaEstudiantesActuales;
  if (currentUser && currentUser.rol === 'Mentor') {
    lista = lista.filter(e => e.mentor_id === currentUser.id || e.mentor_correo === currentUser.correo || (e.mentor_nombre && e.mentor_nombre === currentUser.nombre));
  }

  const filtrados = lista.filter(e => {
    return !query ||
      e.nombre.toLowerCase().includes(query) ||
      e.correo.toLowerCase().includes(query) ||
      (e.mentor_nombre && e.mentor_nombre.toLowerCase().includes(query));
  });

  if (filtrados.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8" class="p-8 text-center text-slate-400">No se encontraron estudiantes para la búsqueda realizada.</td></tr>`;
    return;
  }

  const filas = [];
  filtrados.forEach(e => {
    const cursos = e.cursos || [];
    if (cursos.length === 0) {
      filas.push(`
        <tr class="hover:bg-slate-50 transition-colors">
          <td class="py-2.5 px-3">
            <strong class="text-xs text-[#0a192f] block font-bold">${e.nombre}</strong>
            <span class="text-[11px] text-slate-400 font-mono">${e.correo}</span>
          </td>
          <td class="py-2.5 px-3 text-xs text-purple-800 font-semibold">${e.mentor_nombre || 'Sin Mentor'}</td>
          <td colspan="6" class="py-2.5 px-3 text-xs text-slate-400 italic">No tiene colecciones asignadas en esta entidad</td>
        </tr>
      `);
      return;
    }

    cursos.forEach((c, idx) => {
      const totalMod = c.total_modulos || 3;
      const modComp = c.modulos_completados || 0;
      const pct = Math.round(c.porcentaje_avance || 0);

      const dots = [];
      for (let i = 1; i <= totalMod; i++) {
        if (i <= modComp) {
          dots.push('<span class="inline-block w-2.5 h-2.5 rounded-full bg-cyan-600" title="Módulo ' + i + ' completado"></span>');
        } else {
          dots.push('<span class="inline-block w-2.5 h-2.5 rounded-full bg-slate-200 border border-slate-300" title="Módulo ' + i + ' pendiente"></span>');
        }
      }

      let badgeEstado = 'bg-slate-100 text-slate-700 border-slate-200';
      if (c.estado === 'Completado' || pct >= 100) badgeEstado = 'bg-emerald-100 text-emerald-800 border-emerald-200';
      else if (c.estado === 'En Progreso' || pct > 0) badgeEstado = 'bg-cyan-100 text-cyan-800 border-cyan-200';

      filas.push(`
        <tr class="hover:bg-slate-50 transition-colors">
          ${idx === 0 ? `
            <td rowspan="${cursos.length}" class="py-2.5 px-3 border-r border-slate-100 bg-white align-top">
              <strong class="text-xs text-[#0a192f] block font-bold">${e.nombre}</strong>
              <span class="text-[11px] text-slate-400 font-mono">${e.correo}</span>
              <span class="text-[10px] font-bold text-slate-500 mt-1 block">Avance Global: <span class="text-cyan-700">${Math.round(e.promedio_avance || 0)}%</span></span>
            </td>
            <td rowspan="${cursos.length}" class="py-2.5 px-3 border-r border-slate-100 bg-white align-top text-xs text-purple-900 font-semibold">
              <div class="flex items-center gap-1.5">
                <i data-lucide="graduation-cap" class="w-3.5 h-3.5 text-purple-600 shrink-0"></i>
                <span>${e.mentor_nombre || 'Sin Mentor'}</span>
              </div>
            </td>
          ` : ''}
          <td class="py-2 px-3 text-xs font-bold text-[#0a192f] max-w-[200px] truncate" title="${c.titulo}">
            ${c.titulo}
          </td>
          <td class="py-2 px-3 whitespace-nowrap">
            <div class="flex items-center gap-1.5">
              <div class="flex items-center gap-1">${dots.join('')}</div>
              <span class="text-[11px] font-bold text-slate-700 font-mono ml-1">${modComp} / ${totalMod}</span>
            </div>
          </td>
          <td class="py-2 px-3 whitespace-nowrap">
            <div class="flex items-center gap-2">
              <div class="w-16 bg-slate-100 rounded-full h-1.5 overflow-hidden">
                <div class="h-1.5 rounded-full ${pct >= 80 ? 'bg-emerald-500' : 'bg-cyan-600'}" style="width: ${pct}%"></div>
              </div>
              <span class="text-xs font-bold ${pct >= 80 ? 'text-emerald-700' : 'text-cyan-800'} font-mono">${pct}%</span>
            </div>
          </td>
          <td class="py-2 px-3 text-[11px] font-mono text-slate-500 whitespace-nowrap">
            ${c.tiempo_dedicado_minutos || 0} min
          </td>
          <td class="py-2 px-3 whitespace-nowrap">
            <span class="px-2 py-0.5 rounded-full text-[10px] font-bold border ${badgeEstado}">${c.estado || 'No Iniciado'}</span>
          </td>
          <td class="py-2 px-3 text-right whitespace-nowrap">
            <button onclick="abrirModalSimularProgreso(${e.usuario_id}, '${escapeHtml(e.nombre)}', ${c.curso_id}, '${escapeHtml(c.titulo)}', ${modComp}, ${totalMod})" class="px-2.5 py-1 rounded-lg bg-cyan-50 hover:bg-cyan-100 text-cyan-800 border border-cyan-200 text-[11px] font-bold transition-all shadow-2xs inline-flex items-center gap-1" title="Ajustar o simular avance de módulos">
              <i data-lucide="sliders" class="w-3 h-3 text-cyan-600"></i>
              <span>Simular Módulos</span>
            </button>
          </td>
        </tr>
      `);
    });
  });

  const pagInfo = analiticaOrgActual?.paginacion_estudiantes || { page: 1, limit: 25, total: filtrados.length, total_pages: 1 };
  const pagHtml = pagInfo.total_pages > 1 ? `
    <tr class="bg-slate-50 dark:bg-slate-900/80">
      <td colspan="8" class="py-2.5 px-3">
        <div class="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
          <span>Mostrando página ${pagInfo.page} de ${pagInfo.total_pages} (<strong>${pagInfo.total}</strong> aprendices en total · 25 por página)</span>
          <div class="flex items-center gap-1.5">
            <button type="button" onclick="cargarAnaliticaPorOrganizacion(_analiticaOrgActiva, ${pagInfo.page - 1})" ${pagInfo.page <= 1 ? 'disabled' : ''} class="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-bold disabled:opacity-40 cursor-pointer">‹ Anterior</button>
            <span class="px-2 font-bold">${pagInfo.page} / ${pagInfo.total_pages}</span>
            <button type="button" onclick="cargarAnaliticaPorOrganizacion(_analiticaOrgActiva, ${pagInfo.page + 1})" ${pagInfo.page >= pagInfo.total_pages ? 'disabled' : ''} class="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-bold disabled:opacity-40 cursor-pointer">Siguiente ›</button>
          </div>
        </div>
      </td>
    </tr>
  ` : '';

  tbody.innerHTML = filas.join('') + pagHtml;
  refrescarIconos();
}

let _debounceBuscarEstAnalitica = null;
function filtrarTablaEstudiantesAnalitica() {
  if (_debounceBuscarEstAnalitica) clearTimeout(_debounceBuscarEstAnalitica);
  _debounceBuscarEstAnalitica = setTimeout(() => {
    cargarAnaliticaPorOrganizacion(_analiticaOrgActiva, 1);
  }, 250);
}

function abrirModalSimularProgreso(usuarioId, nombre, cursoId, cursoTitulo, modulosActuales, totalModulos) {
  document.getElementById('input-simular-usuario-id').value = usuarioId;
  document.getElementById('input-simular-curso-id').value = cursoId;
  document.getElementById('input-simular-total-modulos').value = totalModulos;

  document.getElementById('lbl-simular-nombre').innerText = nombre;
  document.getElementById('lbl-simular-curso').innerText = `${cursoTitulo} (${totalModulos} Módulos)`;

  const range = document.getElementById('range-simular-modulos');
  if (range) {
    range.max = totalModulos;
    range.value = modulosActuales;
  }

  cambiarRangeModulos(modulosActuales);

  const modal = document.getElementById('modal-simular-modulos');
  if (modal) modal.classList.remove('hidden');
}

function cambiarRangeModulos(val) {
  const totalMod = parseInt(document.getElementById('input-simular-total-modulos')?.value || 3);
  const mComp = parseInt(val);
  const pct = Math.round((mComp / Math.max(1, totalMod)) * 100);

  const badgeVal = document.getElementById('badge-simular-modulos-val');
  if (badgeVal) badgeVal.innerText = `${mComp} / ${totalMod}`;

  const lblPct = document.getElementById('lbl-simular-pct');
  if (lblPct) lblPct.innerText = `${pct}%`;

  const badgeEst = document.getElementById('badge-simular-estado');
  if (badgeEst) {
    if (mComp === 0) {
      badgeEst.className = 'inline-block px-2 py-0.5 rounded text-[10px] font-bold bg-slate-200 text-slate-700';
      badgeEst.innerText = 'No Iniciado';
    } else if (mComp >= totalMod) {
      badgeEst.className = 'inline-block px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800';
      badgeEst.innerText = 'Completado (100%)';
    } else {
      badgeEst.className = 'inline-block px-2 py-0.5 rounded text-[10px] font-bold bg-cyan-100 text-cyan-800';
      badgeEst.innerText = 'En Progreso';
    }
  }
}

async function ejecutarActualizarProgresoModulos(event) {
  event.preventDefault();
  const usuario_id = parseInt(document.getElementById('input-simular-usuario-id').value);
  const curso_id = parseInt(document.getElementById('input-simular-curso-id').value);
  const modulos_completados = parseInt(document.getElementById('range-simular-modulos').value);

  try {
    const res = await fetch(`${API_BASE}/api/superadmin/progreso/actualizar-modulos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ usuario_id, curso_id, modulos_completados })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || 'Error al actualizar progreso');

    mostrarToast(data.mensaje || '✓ Avance de módulos actualizado.', 'exito');
    cerrarModal('modal-simular-modulos');

    const orgId = analiticaOrgActual?.organizacion?.id;
    if (orgId) {
      cargarAnaliticaPorOrganizacion(orgId);
    }
    actualizarMetricas();
  } catch (err) {
    mostrarToast(err.message, 'error');
  }
}

async function desvincularColeccionOrganizacion(materialId, orgId) {
  if (!confirm('¿Estás seguro de que deseas desvincular esta colección de la organización seleccionada?')) return;
  try {
    const res = await fetch(`${API_BASE}/api/superadmin/colecciones/desvincular-organizacion/${materialId}/${orgId}`, {
      method: 'DELETE'
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || 'Error al desvincular');

    mostrarToast('✓ Colección desvinculada de la organización.', 'exito');
    cargarAnaliticaPorOrganizacion(orgId);
    cargarMateriales();
  } catch (err) {
    mostrarToast(err.message, 'error');
  }
}

function descargarDatasetPowerBI() {
  const orgId = document.getElementById('select-analitica-org')?.value;
  const url = orgId 
    ? `${API_BASE}/api/powerbi/exportar-metricas-colecciones.csv?organizacion_id=${orgId}`
    : `${API_BASE}/api/powerbi/exportar-metricas-colecciones.csv`;

  window.open(url, '_blank');
  mostrarToast('📥 Descargando dataset CSV compatible con Microsoft Power BI...', 'info');
}

function descargarInformeExcelMetricas() {
  const orgId = document.getElementById('select-analitica-org')?.value || (currentUser?.organizacion_id || '');
  const url = orgId 
    ? `${API_BASE}/api/metricas/exportar-excel?organizacion_id=${orgId}`
    : `${API_BASE}/api/metricas/exportar-excel`;

  mostrarToast('📊 Descargando informe profesional en Excel (.xlsx) con métricas y gráficas nativas...', 'info');
  const link = document.createElement('a');
  link.href = url;
  link.download = `metricas_desempeno_${new Date().toISOString().slice(0, 10)}.xlsx`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

function copiarUrlLivePowerBI() {
  const orgId = document.getElementById('select-analitica-org')?.value;
  const baseUrl = window.location.origin;
  const url = orgId 
    ? `${baseUrl}/api/powerbi/metricas-organizaciones-json?organizacion_id=${orgId}`
    : `${baseUrl}/api/powerbi/metricas-organizaciones-json`;

  copiarAlPortapapelesSeguro(url);
  mostrarToast(`✓ URL de datos en vivo para Power BI copiada al portapapeles: ${url}`, 'exito');
}

function abrirModalGuiaPowerBI() {
  const orgId = document.getElementById('select-analitica-org')?.value;
  const baseUrl = window.location.origin;
  const url = orgId 
    ? `${baseUrl}/api/powerbi/metricas-organizaciones-json?organizacion_id=${orgId}`
    : `${baseUrl}/api/powerbi/metricas-organizaciones-json`;

  const inputDisplay = document.getElementById('input-powerbi-url-display');
  if (inputDisplay) inputDisplay.value = url;

  const modal = document.getElementById('modal-guia-powerbi');
  if (modal) modal.classList.remove('hidden');
}

// =====================================================================
// 12. AUDITORÍA EL CELADOR & HISTORIAL DE NUEVOS INTEGRANTES (POR DÍAS)
// =====================================================================
let integranteAEliminar = { id: null, nombre: '', email: '' };
let historialIntegrantesData = { registros_por_dia: {}, resumen_dias: [] };

let auditSeleccionados = new Set();

async function cargarAuditoria() {
  try {
    const isSuperAdmin = currentUser?.rol === 'Super Administrador';
    const isAprendiz = currentUser?.rol === 'Aprendiz' || currentUser?.rol === 'Estudiante';
    const isMentor = currentUser?.rol === 'Mentor';
    const isAdmin = currentUser?.rol === 'Administrador';

    const orgFiltro = isSuperAdmin ? (document.getElementById('select-audit-org')?.value || 'TODOS') : 'TODOS';
    const fechaFiltro = document.getElementById('input-audit-fecha')?.value || '';
    const params = new URLSearchParams();
    if (fechaFiltro) params.append('fecha', fechaFiltro);

    if (isAprendiz && currentUser?.correo) {
      params.append('correo', currentUser.correo);
    } else if (isAdmin && currentUser?.organizacion_id) {
      params.append('organizacion_id', currentUser.organizacion_id);
    } else if (orgFiltro && orgFiltro !== 'TODOS') {
      params.append('organizacion_nombre', orgFiltro);
    }

    // Si es mentor y aún no ha precargado sus alumnos, consultar sus aprendices
    if (isMentor && (!window.mentorAlumnosActuales || window.mentorAlumnosActuales.length === 0)) {
      try {
        const resAlu = await fetch(`${API_BASE}/api/mentor/${currentUser.id}/alumnos-detalle`);
        const jsonAlu = await resAlu.json();
        if (jsonAlu.data) window.mentorAlumnosActuales = jsonAlu.data;
      } catch (err) {}
    }

    const res = await fetch(`${API_BASE}/api/auditoria/listar?${params.toString()}`);
    const json = await res.json();
    allAuditLogs = json.data || [];
    filtrarAuditoria();
  } catch (e) {
    console.error('Error cargando auditoria:', e);
  }
}

function obtenerCorreosAlumnosMentor() {
  const set = new Set();
  if (!currentUser) return set;
  set.add(currentUser.correo.toLowerCase().trim());
  if (window.mentorAlumnosActuales && Array.isArray(window.mentorAlumnosActuales)) {
    window.mentorAlumnosActuales.forEach(a => {
      if (a.correo) set.add(a.correo.toLowerCase().trim());
    });
  }
  if (window.adminAprendicesFiltrados && Array.isArray(window.adminAprendicesFiltrados)) {
    window.adminAprendicesFiltrados.forEach(a => {
      if (a.mentor_id === currentUser.id || a.mentor_correo === currentUser.correo || a.mentor_nombre === currentUser.nombre) {
        if (a.correo) set.add(a.correo.toLowerCase().trim());
      }
    });
  }
  if (allHierarchyData && allHierarchyData.aprendices && Array.isArray(allHierarchyData.aprendices)) {
    allHierarchyData.aprendices.forEach(a => {
      if (a.mentor_id === currentUser.id || a.mentor_correo === currentUser.correo || a.mentor_nombre === currentUser.nombre) {
        if (a.correo) set.add(a.correo.toLowerCase().trim());
      }
    });
  }
  return set;
}

function filtrarAuditoria() {
  const isSuperAdmin = currentUser?.rol === 'Super Administrador';
  const isAprendiz = currentUser?.rol === 'Aprendiz' || currentUser?.rol === 'Estudiante';
  const isMentor = currentUser?.rol === 'Mentor';
  const isAdmin = currentUser?.rol === 'Administrador';

  // Ajustes de títulos y selectores según rol
  const titCelador = document.getElementById('titulo-vista-celador');
  const subCelador = document.getElementById('subtitulo-vista-celador');
  const selOrg = document.getElementById('contenedor-filtro-org-auditoria');
  const btnTabIntegrantes = document.getElementById('btn-tab-celador-integrantes');
  const btnTabWaf = document.getElementById('btn-tab-celador-ciberseguridad');

  if (isAprendiz) {
    if (titCelador) titCelador.innerText = 'Mi Registro de Actividad';
    if (subCelador) subCelador.innerText = 'Historial exclusivo de tus accesos y actividades académicas en la plataforma.';
    if (selOrg) selOrg.classList.add('hidden');
    if (btnTabIntegrantes) btnTabIntegrantes.classList.add('hidden');
    if (btnTabWaf) btnTabWaf.classList.add('hidden');
  } else if (isMentor) {
    if (titCelador) titCelador.innerText = 'Registro de Actividad de Mis Estudiantes';
    if (subCelador) subCelador.innerText = 'Bitácora de actividad y sesiones de los aprendices a tu cargo y tus tutorías.';
    if (selOrg) selOrg.classList.add('hidden');
    if (btnTabIntegrantes) btnTabIntegrantes.classList.add('hidden');
    if (btnTabWaf) btnTabWaf.classList.add('hidden');
  } else if (isSuperAdmin) {
    if (titCelador) titCelador.innerText = 'Registro de Actividad Global';
    if (subCelador) subCelador.innerText = 'Control diario de integrantes y bitácora de auditoría en tiempo real de administradores, mentores y aprendices.';
    if (selOrg) selOrg.classList.remove('hidden');
    if (btnTabIntegrantes) btnTabIntegrantes.classList.remove('hidden');
    if (btnTabWaf) btnTabWaf.classList.remove('hidden');
  } else {
    // Administrador Institucional
    if (titCelador) titCelador.innerText = 'Registro de Actividad Institucional (Mentores y Aprendices)';
    if (subCelador) subCelador.innerText = 'Bitácora de auditoría y movimientos de los mentores y aprendices de tu institución.';
    if (selOrg) selOrg.classList.add('hidden');
    if (btnTabIntegrantes) btnTabIntegrantes.classList.remove('hidden');
    if (btnTabWaf) btnTabWaf.classList.add('hidden');
  }

  const query = document.getElementById('input-audit-search')?.value.toLowerCase().trim() || '';
  const estadoFiltro = document.getElementById('select-audit-estado')?.value || 'TODOS';
  const fechaFiltro = document.getElementById('input-audit-fecha')?.value || '';
  const orgFiltro = isSuperAdmin ? (document.getElementById('select-audit-org')?.value || 'TODOS') : 'TODOS';
  const tbody = document.getElementById('tabla-auditoria-body');
  if (!tbody) return;

  const mentorCorreos = isMentor ? obtenerCorreosAlumnosMentor() : null;

  const filtrados = allAuditLogs.filter(row => {
    const rowEmail = (row.Correo_Usuario || '').toLowerCase().trim();
    const rowRol = (row.usuario_rol || '').trim();

    if (isAprendiz) {
      if (!rowEmail || rowEmail !== (currentUser?.correo || '').toLowerCase().trim()) {
        return false;
      }
    } else if (isMentor) {
      if (!rowEmail || !mentorCorreos || !mentorCorreos.has(rowEmail)) {
        return false;
      }
    } else if (isAdmin) {
      // El Administrador solo ve a los mentores y aprendices de su institución
      if (rowRol === 'Super Administrador') {
        return false;
      }
      if (rowRol && rowRol !== 'Mentor' && rowRol !== 'Aprendiz' && rowRol !== 'Estudiante' && rowEmail !== (currentUser?.correo || '').toLowerCase().trim()) {
        return false;
      }
    }

    const matchEstado = (estadoFiltro === 'TODOS') || (row.Estado === estadoFiltro);
    const matchFecha = !fechaFiltro || (row.Fecha_Hora && row.Fecha_Hora.startsWith(fechaFiltro));
    const matchOrg = (orgFiltro === 'TODOS') || 
      (row.organizacion_nombre && row.organizacion_nombre.toLowerCase().includes(orgFiltro.toLowerCase())) ||
      (row.Detalles_Error && row.Detalles_Error.toLowerCase().includes(orgFiltro.toLowerCase()));
    const matchQuery = !query ||
      (row.Correo_Usuario && row.Correo_Usuario.toLowerCase().includes(query)) ||
      (row.organizacion_nombre && row.organizacion_nombre.toLowerCase().includes(query)) ||
      (row.Modulo && row.Modulo.toLowerCase().includes(query)) ||
      (row.Operacion && row.Operacion.toLowerCase().includes(query)) ||
      (row.Detalles_Error && row.Detalles_Error.toLowerCase().includes(query));
    return matchEstado && matchFecha && matchOrg && matchQuery;
  });

  if (filtrados.length === 0) {
    tbody.innerHTML = `<tr><td colspan="9" class="p-6 text-center text-slate-400">No se encontraron eventos de auditoría registrados para esta institución o filtro.</td></tr>`;
    return;
  }

  tbody.innerHTML = filtrados.map(r => {
    const esExito = (r.Estado === 'EXITO');
    const badgeClase = esExito 
      ? 'bg-emerald-100 text-emerald-800 border-emerald-200' 
      : 'bg-rose-100 text-rose-800 border-rose-200';

    const isChecked = auditSeleccionados.has(r.id);

    return `
      <tr class="hover:bg-slate-50 transition-colors">
        <td class="py-2.5 px-3 w-8">
          <input type="checkbox" class="check-audit-item rounded text-purple-600 focus:ring-purple-500" value="${r.id}" ${isChecked ? 'checked' : ''} onchange="toggleSeleccionAudit(${r.id}, this.checked)">
        </td>
        <td class="py-2.5 px-3 text-slate-500 whitespace-nowrap">${r.Fecha_Hora}</td>
        <td class="py-2.5 px-3 font-semibold text-slate-700 whitespace-nowrap">
          <span class="inline-flex items-center gap-1.5">
            <i data-lucide="building-2" class="w-3.5 h-3.5 text-slate-400"></i>
            ${escapeHtml(sanitizarNombreInstitucionUI(r.organizacion_nombre, 'Plataforma Global'))}
          </span>
        </td>
        <td class="py-2.5 px-3 font-bold text-slate-800">${escapeHtml(r.Correo_Usuario || '')}</td>
        <td class="py-2.5 px-3 text-cyan-800 font-semibold">${escapeHtml(r.Modulo || '')}</td>
        <td class="py-2.5 px-3 text-slate-600">${escapeHtml(r.Operacion || '')}</td>
        <td class="py-2.5 px-3">
          <span class="px-2 py-0.5 rounded text-[10px] font-bold border ${badgeClase}">${r.Estado}</span>
        </td>
        <td class="py-2.5 px-3 text-slate-500 max-w-xs truncate" title="${escapeHtml(r.Detalles_Error || '')}">${escapeHtml(r.Detalles_Error || 'Ninguno')}</td>
        <td class="py-2.5 px-3 text-right whitespace-nowrap">
          <button onclick="eliminarEventoAuditoria(${r.id}, '${escapeHtml(r.Operacion || '')}')" class="p-1.5 rounded-lg text-rose-500 hover:text-rose-700 hover:bg-rose-50 transition-colors inline-flex items-center gap-1" title="Eliminar este evento de la bitácora">
            <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
          </button>
        </td>
      </tr>
    `;
  }).join('');
  refrescarIconos();
  actualizarBarraSeleccionAudit();
}

function toggleSeleccionAudit(id, checked) {
  if (checked) {
    auditSeleccionados.add(id);
  } else {
    auditSeleccionados.delete(id);
  }
  actualizarBarraSeleccionAudit();
}

function toggleSeleccionarTodosAudit(checked) {
  document.querySelectorAll('.check-audit-item').forEach(cb => {
    cb.checked = checked;
    const id = parseInt(cb.value);
    if (checked) auditSeleccionados.add(id);
    else auditSeleccionados.delete(id);
  });
  actualizarBarraSeleccionAudit();
}

function seleccionarTodosAudit() {
  toggleSeleccionarTodosAudit(true);
  const checkAll = document.getElementById('check-all-audit');
  if (checkAll) checkAll.checked = true;
}

function cancelarSeleccionAudit() {
  auditSeleccionados.clear();
  document.querySelectorAll('.check-audit-item').forEach(cb => cb.checked = false);
  const checkAll = document.getElementById('check-all-audit');
  if (checkAll) checkAll.checked = false;
  const barra = document.getElementById('barra-seleccion-audit');
  if (barra) barra.classList.add('hidden');
}

function actualizarBarraSeleccionAudit() {
  const barra = document.getElementById('barra-seleccion-audit');
  const label = document.getElementById('label-conteo-seleccionados-audit');
  if (!barra || !label) return;

  const cantidad = auditSeleccionados.size;
  if (cantidad > 0) {
    label.innerText = `${cantidad} evento${cantidad === 1 ? '' : 's'} seleccionado${cantidad === 1 ? '' : 's'}`;
    barra.classList.remove('hidden');
  } else {
    barra.classList.add('hidden');
  }
}

async function confirmarEliminarSeleccionadosAudit() {
  const ids = Array.from(auditSeleccionados);
  if (ids.length === 0) return;

  if (!confirm(`⚠️ ¿Deseas eliminar permanentemente los ${ids.length} eventos seleccionados de la bitácora de auditoría?`)) return;

  try {
    const res = await fetch(`${API_BASE}/api/auditoria/eliminar-lote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids: ids })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || 'Error al eliminar eventos de auditoría');

    mostrarToast(`✓ ${data.mensaje || `${ids.length} eventos eliminados de auditoría.`}`, 'exito');
    cancelarSeleccionAudit();
    cargarAuditoria();
  } catch (err) {
    mostrarToast(err.message, 'error');
  }
}

function limpiarFechaAuditoria() {
  const input = document.getElementById('input-audit-fecha');
  if (input) input.value = '';
  filtrarAuditoria();
}

async function eliminarEventoAuditoria(logId, accion) {
  if (!logId) return;
  if (!confirm(`¿Deseas eliminar este registro de auditoría ("${accion || 'Operación'}") de la bitácora del Registro de Actividad?`)) {
    return;
  }
  try {
    const res = await fetch(`${API_BASE}/api/auditoria/${logId}`, { method: 'DELETE' });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || 'Error al eliminar registro de auditoría');
    mostrarToast('✓ Evento eliminado de la bitácora de auditoría.', 'exito');
    cargarAuditoria();
  } catch (e) {
    mostrarToast(e.message, 'error');
  }
}

async function confirmarLimpiarAuditoriaDia() {
  const fecha = document.getElementById('input-audit-fecha')?.value;
  if (!fecha) {
    return mostrarToast('Por favor selecciona primero una fecha en el filtro "Día" para eliminar sus eventos.', 'advertencia');
  }
  if (!confirm(`¿Eliminar TODOS los eventos de auditoría registrados en la fecha ${fecha}? Esta acción no se puede deshacer.`)) {
    return;
  }
  try {
    const res = await fetch(`${API_BASE}/api/auditoria/por-dia/${fecha}`, { method: 'DELETE' });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || 'Error al limpiar eventos del día');
    mostrarToast(data.mensaje || `✓ Eventos del día ${fecha} eliminados.`, 'exito');
    cargarAuditoria();
  } catch (e) {
    mostrarToast(e.message, 'error');
  }
}

async function confirmarVaciarTodaAuditoria() {
  if (!confirm('⚠️ ¿Estás completamente seguro de VACIAR TODA la bitácora del Registro de Actividad? Esta acción es irreversible.')) {
    return;
  }
  try {
    const res = await fetch(`${API_BASE}/api/auditoria/limpiar-todo`, { method: 'DELETE' });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || 'Error al vaciar bitácora de auditoría');
    mostrarToast('✓ Bitácora del Registro de Actividad vaciada con éxito.', 'exito');
    cargarAuditoria();
  } catch (e) {
    mostrarToast(e.message, 'error');
  }
}

function cambiarTabCelador(tab) {
  const isAprendiz = currentUser && (currentUser.rol === 'Aprendiz' || currentUser.rol === 'Estudiante');
  const isMentor = currentUser && currentUser.rol === 'Mentor';

  const btnIntegrantes = document.getElementById('btn-tab-celador-integrantes');
  const btnEventos = document.getElementById('btn-tab-celador-eventos');
  const btnCiber = document.getElementById('btn-tab-celador-ciberseguridad');

  const panelIntegrantes = document.getElementById('panel-celador-integrantes');
  const panelEventos = document.getElementById('panel-celador-eventos');
  const panelCiber = document.getElementById('panel-celador-ciberseguridad');

  if (isAprendiz || isMentor) {
    if (btnIntegrantes) btnIntegrantes.classList.add('hidden');
    if (btnCiber) btnCiber.classList.add('hidden');
    tab = 'eventos';
  } else {
    if (btnIntegrantes) btnIntegrantes.classList.remove('hidden');
    if (currentUser?.rol === 'Super Administrador' && btnCiber) {
      btnCiber.classList.remove('hidden');
    } else if (btnCiber) {
      btnCiber.classList.add('hidden');
    }
  }

  // Reset classes
  const inactivoCls = "px-3.5 py-1.5 rounded-lg font-medium text-slate-600 hover:text-slate-900 transition-all flex items-center gap-1.5";
  const activoCls = "px-3.5 py-1.5 rounded-lg font-bold bg-white text-[#0a192f] shadow-sm transition-all flex items-center gap-1.5";

  if (btnIntegrantes) btnIntegrantes.className = inactivoCls;
  if (btnEventos) btnEventos.className = inactivoCls;
  if (btnCiber) btnCiber.className = inactivoCls;

  if (panelIntegrantes) panelIntegrantes.classList.add('hidden');
  if (panelEventos) panelEventos.classList.add('hidden');
  if (panelCiber) panelCiber.classList.add('hidden');

  if (tab === 'integrantes' && !isAprendiz && !isMentor) {
    if (btnIntegrantes) btnIntegrantes.className = activoCls;
    if (panelIntegrantes) panelIntegrantes.classList.remove('hidden');
    cargarHistorialIntegrantes();
  } else if (tab === 'ciberseguridad' && !isAprendiz && !isMentor) {
    if (btnCiber) btnCiber.className = activoCls;
    if (panelCiber) panelCiber.classList.remove('hidden');
    cargarPanelCiberseguridad();
  } else {
    if (btnEventos) btnEventos.className = activoCls;
    if (panelEventos) panelEventos.classList.remove('hidden');
    cargarAuditoria();
  }
  refrescarIconos();
}

// ---------------------------------------------------------------------
// HISTORIAL DE NUEVOS INTEGRANTES (ORGANIZADO POR DÍAS Y ELIMINACIÓN)
// ---------------------------------------------------------------------
let historialDebounceTimer = null;
function filtrarHistorialIntegrantes() {
  clearTimeout(historialDebounceTimer);
  historialDebounceTimer = setTimeout(() => {
    cargarHistorialIntegrantes();
  }, 250);
}

function cambiarFechaPickerIntegrantes(val) {
  const selectDia = document.getElementById('select-filtro-dia-integrantes');
  if (selectDia && val) {
    selectDia.value = 'TODOS';
  }
  cargarHistorialIntegrantes();
}

function limpiarFechaPickerIntegrantes() {
  const picker = document.getElementById('input-fecha-picker-integrantes');
  if (picker) picker.value = '';
  cargarHistorialIntegrantes();
}

function formatearFechaDiaTexto(fechaStr) {
  if (!fechaStr) return 'Fecha sin registrar';
  const hoyStr = new Date().toISOString().slice(0, 10);
  const dHoy = new Date();
  dHoy.setDate(dHoy.getDate() - 1);
  const ayerStr = dHoy.toISOString().slice(0, 10);

  const partes = fechaStr.split('-');
  const fechaBonita = (partes.length === 3) ? `${partes[2]}/${partes[1]}/${partes[0]}` : fechaStr;

  if (fechaStr === hoyStr) {
    return `Hoy (${fechaBonita})`;
  } else if (fechaStr === ayerStr) {
    return `Ayer (${fechaBonita})`;
  } else {
    return `Jornada ${fechaBonita}`;
  }
}

let historialSeleccionados = new Set();
const _jornadasExpandidas = new Set();

function toggleAcordeonJornada(dia) {
  const cuerpo = document.getElementById(`cuerpo-jornada-${dia}`);
  const icono = document.getElementById(`icono-acordeon-${dia}`);
  if (!cuerpo) return;
  const estaOculto = cuerpo.classList.contains('hidden');
  if (estaOculto) {
    cuerpo.classList.remove('hidden');
    _jornadasExpandidas.add(dia);
    if (icono) icono.style.transform = 'rotate(180deg)';
  } else {
    cuerpo.classList.add('hidden');
    _jornadasExpandidas.delete(dia);
    if (icono) icono.style.transform = 'rotate(0deg)';
  }
}
window.toggleAcordeonJornada = toggleAcordeonJornada;

async function cargarHistorialConsolidadosMensuales() {
  const sel = document.getElementById('select-historial-consolidados');
  if (!sel) return;
  try {
    const res = await fetch(`${API_BASE}/api/consolidado-mensual/historial`);
    const json = await res.json();
    const lista = json.data || [];
    if (!res.ok || lista.length === 0) {
      sel.innerHTML = '<option value="">Sin consolidados archivados aún</option>';
      return;
    }
    sel.innerHTML = lista.map(item => `
      <option value="${item.id}" data-nombre="${escapeHtml(item.nombre_archivo)}">
        📅 ${escapeHtml(item.periodo_mes)} · ${escapeHtml(item.institucion_nombre)} (${item.total_registros || 0} reg. · ${escapeHtml(item.fecha_generacion || '')})
      </option>
    `).join('');
  } catch (e) {
    sel.innerHTML = '<option value="">No se pudo cargar historial de respaldos</option>';
  }
}
window.cargarHistorialConsolidadosMensuales = cargarHistorialConsolidadosMensuales;

async function descargarConsolidadoMensualExcel() {
  const inpMes = document.getElementById('input-consolidado-mes');
  const selOrg = document.getElementById('select-consolidado-org');
  const btn = document.getElementById('btn-descargar-consolidado-mes');
  const periodo = (inpMes && inpMes.value) ? inpMes.value.trim() : new Date().toISOString().slice(0, 7);
  const orgId = (selOrg && selOrg.value) ? parseInt(selOrg.value, 10) : null;

  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<i data-lucide="loader-2" class="w-3.5 h-3.5 animate-spin"></i><span>Generando Excel y respaldo en Azure...</span>';
    refrescarIconos();
  }
  try {
    const res = await fetch(`${API_BASE}/api/consolidado-mensual/exportar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        periodo_mes: periodo,
        organizacion_id: orgId,
        generado_por: (currentUser && (currentUser.correo || currentUser.nombre)) || 'Super Administrador'
      })
    });
    if (!res.ok) {
      let msg = 'Error generando consolidado mensual';
      try { const j = await res.json(); msg = j.detail || msg; } catch (_) {}
      throw new Error(msg);
    }
    const blob = await res.blob();
    const disp = res.headers.get('Content-Disposition') || '';
    const matchName = disp.match(/filename="([^"]+)"/);
    const filename = matchName ? matchName[1] : `Consolidado_Consultoria_${periodo}.xlsx`;
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);

    mostrarToast(`✓ Consolidado ${periodo} descargado y respaldado en Azure SQL.`, 'exito');
    await cargarHistorialConsolidadosMensuales();
  } catch (err) {
    mostrarToast(err.message, 'error');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = '<i data-lucide="download" class="w-3.5 h-3.5"></i><span>Descargar Consolidado del Mes (.xlsx) y Guardar Respaldo</span>';
      refrescarIconos();
    }
  }
}
window.descargarConsolidadoMensualExcel = descargarConsolidadoMensualExcel;

function descargarRespaldoConsolidadoSeleccionado() {
  const sel = document.getElementById('select-historial-consolidados');
  const respaldoId = sel ? sel.value : '';
  if (!respaldoId) {
    return mostrarToast('Selecciona un consolidado guardado en el historial para descargar.', 'advertencia');
  }
  window.location.href = `${API_BASE}/api/consolidado-mensual/descargar/${encodeURIComponent(respaldoId)}`;
}
window.descargarRespaldoConsolidadoSeleccionado = descargarRespaldoConsolidadoSeleccionado;

async function cargarHistorialIntegrantes() {
  const inpMes = document.getElementById('input-consolidado-mes');
  if (inpMes && !inpMes.value) {
    inpMes.value = new Date().toISOString().slice(0, 7);
  }
  cargarHistorialConsolidadosMensuales();
  try {
    const busqueda = document.getElementById('input-buscar-historial-integrantes')?.value.trim() || '';
    const selectDia = document.getElementById('select-filtro-dia-integrantes')?.value || 'TODOS';
    const pickerDia = document.getElementById('input-fecha-picker-integrantes')?.value || '';
    const rol = document.getElementById('select-filtro-rol-integrantes')?.value || 'TODOS';
    const isSuperAdmin = currentUser?.rol === 'Super Administrador';
    const orgId = isSuperAdmin
      ? (document.getElementById('select-filtro-org-integrantes')?.value || 'TODOS')
      : (currentUser?.organizacion_id ? String(currentUser.organizacion_id) : 'TODOS');

    const fechaFiltro = pickerDia || (selectDia !== 'TODOS' ? selectDia : '');

    const params = new URLSearchParams();
    if (fechaFiltro) params.append('fecha', fechaFiltro);
    if (rol && rol !== 'TODOS') params.append('rol', rol);
    if (orgId && orgId !== 'TODOS') params.append('organizacion_id', orgId);
    if (busqueda) params.append('busqueda', busqueda);

    const res = await fetch(`${API_BASE}/api/historial-integrantes/listar?${params.toString()}`);
    const json = await res.json();
    if (!res.ok) throw new Error(json.detail || 'Error al obtener historial de integrantes');

    historialIntegrantesData = json;

    // Actualizar KPIs
    const kpiHoy = document.getElementById('kpi-historial-hoy');
    const kpiAyer = document.getElementById('kpi-historial-ayer');
    const kpiTotal = document.getElementById('kpi-historial-total');
    const kpiDias = document.getElementById('kpi-historial-dias');

    if (kpiHoy) kpiHoy.textContent = json.metricas?.hoy ?? 0;
    if (kpiAyer) kpiAyer.textContent = json.metricas?.ayer ?? 0;
    if (kpiTotal) kpiTotal.textContent = json.metricas?.total_general ?? 0;
    if (kpiDias) kpiDias.textContent = json.metricas?.dias_activos ?? 0;

    // Poblar Selector de Días disponibles si existe
    if (selectDia !== 'TODOS' && !pickerDia) {
      // conservar selección actual
    } else if (json.resumen_dias && Array.isArray(json.resumen_dias)) {
      actualizarSelectorDiasIntegrantes(json.resumen_dias, selectDia);
    }

    renderizarHistorialIntegrantes(json.registros_por_dia || {}, 'contenedor-historial-dias');
    renderizarHistorialIntegrantes(json.registros_por_dia || {}, 'contenedor-celador-integrantes-dias');

  } catch (e) {
    console.error('Error cargando historial de integrantes:', e);
    const cont = document.getElementById('contenedor-historial-dias');
    if (cont) cont.innerHTML = `<div class="p-6 text-center text-rose-500 font-semibold text-xs">Error al cargar el historial: ${e.message}</div>`;
  }
}

function actualizarSelectorDiasIntegrantes(resumenDias, valorSeleccionado) {
  const select = document.getElementById('select-filtro-dia-integrantes');
  if (!select) return;

  let optionsHtml = '<option value="TODOS">Todos los días</option>';
  resumenDias.forEach(d => {
    const label = `${formatearFechaDiaTexto(d.fecha_dia)} (${d.total_integrantes} reg.)`;
    const sel = (valorSeleccionado === d.fecha_dia) ? 'selected' : '';
    optionsHtml += `<option value="${d.fecha_dia}" ${sel}>${label}</option>`;
  });
  select.innerHTML = optionsHtml;
}

function renderizarHistorialIntegrantes(registrosPorDia, contenedorId) {
  const contenedor = document.getElementById(contenedorId);
  if (!contenedor) return;

  const diasClaves = Object.keys(registrosPorDia);
  if (diasClaves.length === 0) {
    contenedor.innerHTML = `
      <div class="corp-card p-12 text-center border border-slate-200">
        <div class="w-14 h-14 rounded-2xl bg-slate-100 flex items-center justify-center mx-auto mb-3 text-slate-400">
          <i data-lucide="user-x" class="w-7 h-7"></i>
        </div>
        <h4 class="text-sm font-bold text-slate-700">No se encontraron nuevos integrantes</h4>
        <p class="text-xs text-slate-400 max-w-sm mx-auto mt-1">No hay registros que coincidan con la institución, fecha o filtro seleccionado.</p>
      </div>
    `;
    refrescarIconos();
    actualizarBarraSeleccionHistorial();
    return;
  }

  // Ordenar días descendente (más recientes primero)
  diasClaves.sort((a, b) => b.localeCompare(a));

  const bloquesHtml = diasClaves.map(dia => {
    const integrantes = registrosPorDia[dia] || [];
    const tituloDia = formatearFechaDiaTexto(dia);
    const totalDia = integrantes.length;

    const filasHtml = integrantes.map(item => {
      const hora = (item.fecha_registro && item.fecha_registro.includes(' '))
        ? item.fecha_registro.split(' ')[1]
        : (item.fecha_registro || '--:--');

      let badgeRol = 'badge-corp ' + obtenerClaseBadgeRol(item.rol);

      const esExcel = item.origen_registro && item.origen_registro.includes('Excel');
      const badgeOrigen = esExcel 
        ? '<span class="badge-origen-minimal px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">📊 Excel</span>'
        : '<span class="badge-origen-minimal px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200">✍️ Manual</span>';

      const isChecked = historialSeleccionados.has(item.id);

      return `
        <tr class="hover:bg-slate-50/80 transition-colors">
          <td class="py-2.5 px-3 w-8">
            <input type="checkbox" class="check-integrante-item rounded text-cyan-600 focus:ring-cyan-500" value="${item.id}" ${isChecked ? 'checked' : ''} onchange="toggleSeleccionIntegrante(${item.id}, this.checked)">
          </td>
          <td class="py-2.5 px-4 font-mono text-[11px] text-slate-500 whitespace-nowrap">
            <span class="inline-flex items-center gap-1">
              <i data-lucide="clock" class="w-3 h-3 text-slate-400"></i>
              ${hora}
            </span>
          </td>
          <td class="py-2.5 px-4 font-bold text-slate-800 whitespace-nowrap">${escapeHtml(item.nombre)}</td>
          <td class="py-2.5 px-4 font-mono text-xs text-slate-600">${escapeHtml(item.correo)}</td>
          <td class="py-2.5 px-4 whitespace-nowrap">
            <span class="${badgeRol}">${item.rol}</span>
          </td>
          <td class="py-2.5 px-4 text-slate-600 whitespace-nowrap font-medium">
            <span class="inline-flex items-center gap-1.5">
              <i data-lucide="building-2" class="w-3.5 h-3.5 text-slate-400"></i>
              ${escapeHtml(sanitizarNombreInstitucionUI(item.organizacion_nombre, 'Plataforma Global'))}
            </span>
          </td>
          <td class="py-2.5 px-4 whitespace-nowrap">${badgeOrigen}</td>
          <td class="py-2.5 px-4 text-right whitespace-nowrap">
            <button onclick="abrirModalEliminarIntegrante(${item.id}, '${escapeHtml(item.nombre)}', '${escapeHtml(item.correo)}')" 
                    class="px-2.5 py-1 rounded-lg text-rose-600 hover:text-white hover:bg-rose-600 border border-rose-200 text-[11px] font-bold transition-all inline-flex items-center gap-1 shadow-sm" 
                    title="Eliminar este integrante del historial">
              <i data-lucide="trash-2" class="w-3 h-3"></i>
              <span>Eliminar</span>
            </button>
          </td>
        </tr>
      `;
    }).join('');

    const estaExpandido = _jornadasExpandidas.has(dia);
    const idsDia = integrantes.map(r => r.id);
    const diaSeleccionado = idsDia.length > 0 && idsDia.every(id => historialSeleccionados.has(id));
    const modoSeleccionActivo = historialSeleccionados.size > 0;
    return `
      <div id="bloque-dia-${dia}" class="jornada-acordeon-card corp-card overflow-hidden shadow-sm border ${diaSeleccionado ? 'border-cyan-500 dark:border-[#0EA5E9]' : 'border-slate-200'}">
        <!-- Cabecera Interactiva: 1 clic selecciona, doble clic despliega/colapsa -->
        <div role="button" tabindex="0" onclick="manejarClickJornada('${dia}')" ondblclick="manejarDobleClickJornada('${dia}')" class="jornada-acordeon-header p-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3 cursor-pointer select-none">
          <div class="flex items-center gap-2.5 min-w-0">
            <div class="jornada-check-wrap flex items-center justify-center shrink-0 ${modoSeleccionActivo ? 'w-5 opacity-100 mr-1' : 'w-0 opacity-0 overflow-hidden'}" onclick="event.stopPropagation()">
              <input type="checkbox" class="check-jornada-dia w-4 h-4 rounded text-cyan-600 focus:ring-cyan-500 cursor-pointer" data-dia="${dia}" ${diaSeleccionado ? 'checked' : ''} onchange="toggleSeleccionarDiaHistorial('${dia}', this.checked)">
            </div>
            <div class="jornada-icono-cal w-9 h-9 rounded-xl bg-cyan-100 text-cyan-800 flex items-center justify-center font-bold text-sm shadow-xs shrink-0">
              <i data-lucide="calendar" class="w-4 h-4 text-cyan-700"></i>
            </div>
            <div class="min-w-0">
              <div class="flex items-center gap-2 flex-wrap">
                <button type="button" onclick="event.stopPropagation(); toggleAcordeonJornada('${dia}')" class="p-1 -ml-1 rounded-lg hover:bg-slate-200/70 dark:hover:bg-[#1E2028] text-slate-500 dark:text-slate-300 transition-colors cursor-pointer inline-flex items-center justify-center shrink-0" title="Desplegar o contraer registros de esta jornada" aria-label="Desplegar o contraer registros">
                  <i id="icono-acordeon-${dia}" data-lucide="chevron-down" class="w-4 h-4 transition-transform duration-200" style="transform: rotate(${estaExpandido ? '180deg' : '0deg'});"></i>
                </button>
                <h3 class="text-sm font-bold text-[#0a192f]">${tituloDia}</h3>
                <span class="badge-jornada-conteo px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-cyan-50 text-cyan-800 border border-cyan-200">
                  ${totalDia} ${totalDia === 1 ? 'nuevo integrante' : 'nuevos integrantes'}
                </span>
              </div>
              <p class="text-[11px] text-slate-500 font-mono mt-0.5 pl-6">Fecha: ${dia}</p>
            </div>
          </div>
        </div>

        <!-- Tabla de Integrantes del Día (Colapsada por defecto) -->
        <div id="cuerpo-jornada-${dia}" class="${estaExpandido ? '' : 'hidden'} overflow-x-auto">
          <table class="w-full text-left text-xs">
            <thead class="text-slate-400 font-semibold uppercase text-[10px] tracking-wider border-b border-slate-100 bg-white">
              <tr>
                <th class="py-2.5 px-3 w-8">
                  <input type="checkbox" onchange="toggleSeleccionarDiaHistorial('${dia}', this.checked)" class="rounded text-cyan-600 focus:ring-cyan-500" title="Seleccionar todos los de este día">
                </th>
                <th class="py-2.5 px-4">Hora</th>
                <th class="py-2.5 px-4">Nombre Completo</th>
                <th class="py-2.5 px-4">Correo Electrónico</th>
                <th class="py-2.5 px-4">Rol / Cargo</th>
                <th class="py-2.5 px-4">Institución</th>
                <th class="py-2.5 px-4">Origen</th>
                <th class="py-2.5 px-4 text-right">Acción</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 text-slate-700 font-medium bg-white">
              ${filasHtml}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }).join('');

  contenedor.innerHTML = bloquesHtml;
  refrescarIconos();
  actualizarBarraSeleccionHistorial();
}

function toggleSeleccionIntegrante(id, checked) {
  if (checked) {
    historialSeleccionados.add(id);
  } else {
    historialSeleccionados.delete(id);
  }
  actualizarBarraSeleccionHistorial();
}

const _jornadaClickTimers = {};

function manejarClickJornada(dia) {
  if (_jornadaClickTimers[dia]) clearTimeout(_jornadaClickTimers[dia]);
  _jornadaClickTimers[dia] = setTimeout(() => {
    delete _jornadaClickTimers[dia];
    const bloque = document.getElementById(`bloque-dia-${dia}`);
    if (!bloque) return;
    const cbs = Array.from(bloque.querySelectorAll('.check-integrante-item'));
    const todosMarcados = cbs.length > 0 && cbs.every(cb => historialSeleccionados.has(parseInt(cb.value)));
    toggleSeleccionarDiaHistorial(dia, !todosMarcados);
  }, 210);
}

function manejarDobleClickJornada(dia) {
  if (_jornadaClickTimers[dia]) {
    clearTimeout(_jornadaClickTimers[dia]);
    delete _jornadaClickTimers[dia];
  }
  toggleAcordeonJornada(dia);
}

function sincronizarEstadoVisualJornadas() {
  const modoActivo = historialSeleccionados.size > 0;
  document.querySelectorAll('.jornada-check-wrap').forEach(wrap => {
    if (modoActivo) {
      wrap.classList.remove('w-0', 'opacity-0', 'overflow-hidden');
      wrap.classList.add('w-5', 'opacity-100', 'mr-1');
    } else {
      wrap.classList.add('w-0', 'opacity-0', 'overflow-hidden');
      wrap.classList.remove('w-5', 'opacity-100', 'mr-1');
    }
  });
  document.querySelectorAll('.check-jornada-dia').forEach(cbDia => {
    const d = cbDia.getAttribute('data-dia');
    const bloque = document.getElementById(`bloque-dia-${d}`);
    if (!bloque) return;
    const items = Array.from(bloque.querySelectorAll('.check-integrante-item'));
    const allSel = items.length > 0 && items.every(cb => historialSeleccionados.has(parseInt(cb.value)));
    cbDia.checked = allSel;
    bloque.classList.toggle('border-cyan-500', allSel);
    bloque.classList.toggle('border-slate-200', !allSel);
  });
}

function toggleSeleccionarDiaHistorial(dia, checked) {
  const diaBloque = document.getElementById(`bloque-dia-${dia}`);
  if (!diaBloque) return;
  const checkboxes = diaBloque.querySelectorAll('.check-integrante-item');
  checkboxes.forEach(cb => {
    cb.checked = checked;
    const id = parseInt(cb.value);
    if (checked) historialSeleccionados.add(id);
    else historialSeleccionados.delete(id);
  });
  actualizarBarraSeleccionHistorial();
  sincronizarEstadoVisualJornadas();
}

function seleccionarTodosHistorial() {
  document.querySelectorAll('.check-integrante-item').forEach(cb => {
    cb.checked = true;
    historialSeleccionados.add(parseInt(cb.value));
  });
  actualizarBarraSeleccionHistorial();
  sincronizarEstadoVisualJornadas();
}

function cancelarSeleccionHistorial() {
  historialSeleccionados.clear();
  document.querySelectorAll('.check-integrante-item').forEach(cb => cb.checked = false);
  const barra = document.getElementById('barra-seleccion-historial');
  if (barra) barra.classList.add('hidden');
  sincronizarEstadoVisualJornadas();
}

function actualizarBarraSeleccionHistorial() {
  const barra = document.getElementById('barra-seleccion-historial');
  const label = document.getElementById('label-conteo-seleccionados-historial');
  if (!barra || !label) return;

  const cantidad = historialSeleccionados.size;
  if (cantidad > 0) {
    label.innerText = `${cantidad} elemento${cantidad === 1 ? '' : 's'} seleccionado${cantidad === 1 ? '' : 's'}`;
    barra.classList.remove('hidden');
  } else {
    barra.classList.add('hidden');
  }
  sincronizarEstadoVisualJornadas();
}

async function confirmarEliminarSeleccionadosHistorial() {
  const ids = Array.from(historialSeleccionados);
  if (ids.length === 0) return;

  const eliminarUsuarios = confirm(`¿Deseas dar de baja también las cuentas de los usuarios seleccionados (${ids.length} usuarios)?\n\nPresiona ACEPTAR para eliminar los registros del historial Y las cuentas de usuario.\nPresiona CANCELAR para eliminar SOLAMENTE del historial.`);

  if (!confirm(`⚠️ ¿Confirmas eliminar ${ids.length} elementos seleccionados del historial?`)) return;

  try {
    const res = await fetch(`${API_BASE}/api/historial-integrantes/eliminar-lote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids: ids, eliminar_usuarios: eliminarUsuarios })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || 'Error al eliminar selección');

    mostrarToast(`✓ ${data.mensaje || `${ids.length} registros eliminados con éxito.`}`, 'exito');
    cancelarSeleccionHistorial();
    cargarHistorialIntegrantes();
  } catch (err) {
    mostrarToast(err.message, 'error');
  }
}

function abrirModalEliminarIntegrante(registroId, nombre, email) {
  integranteAEliminar = { id: registroId, nombre: nombre, email: email };
  const labelDesc = document.getElementById('label-eliminar-integrante-desc');
  if (labelDesc) {
    labelDesc.innerHTML = `Estás a punto de eliminar a <strong>${nombre}</strong> (<code>${email}</code>) del historial cronológico.`;
  }
  const checkDel = document.getElementById('check-eliminar-usuario-bd');
  if (checkDel) checkDel.checked = false;

  const modal = document.getElementById('modal-confirmar-eliminar-integrante');
  if (modal) modal.classList.remove('hidden');
}

async function ejecutarEliminarIntegrante() {
  if (!integranteAEliminar.id) return;
  const delUsuario = document.getElementById('check-eliminar-usuario-bd')?.checked || false;

  try {
    const res = await fetch(`${API_BASE}/api/historial-integrantes/${integranteAEliminar.id}?eliminar_usuario=${delUsuario}`, {
      method: 'DELETE'
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || 'Error al eliminar integrante');

    mostrarToast(data.mensaje || '✓ Integrante eliminado del historial.', 'exito');
    cerrarModal('modal-confirmar-eliminar-integrante');
    integranteAEliminar = { id: null, nombre: '', email: '' };
    
    // Recargar historial y jerarquías si se eliminó el usuario
    cargarHistorialIntegrantes();
    if (delUsuario) {
      cargarJerarquia3Columnas();
      actualizarMetricas();
    }
  } catch (e) {
    mostrarToast(e.message, 'error');
  }
}

async function confirmarLimpiarHistorialDia(fechaDia) {
  if (!confirm(`¿Estás seguro de que deseas eliminar TODOS los registros de nuevos integrantes del día ${fechaDia}? Esta acción limpiará la lista de esa fecha del historial.`)) {
    return;
  }
  try {
    const res = await fetch(`${API_BASE}/api/historial-integrantes/por-dia/${fechaDia}`, { method: 'DELETE' });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || 'Error al limpiar día del historial');
    mostrarToast(data.mensaje || `✓ Registros del día ${fechaDia} eliminados del historial.`, 'exito');
    cargarHistorialIntegrantes();
  } catch (e) {
    mostrarToast(e.message, 'error');
  }
}

async function confirmarVaciarHistorialCompleto() {
  if (!confirm('⚠️ ¿Estás completamente seguro de que deseas VACIAR TODO el historial de nuevos integrantes? Esta acción eliminará permanentemente todos los registros históricos acumulados.')) {
    return;
  }
  try {
    const res = await fetch(`${API_BASE}/api/historial-integrantes/limpiar-todo`, { method: 'DELETE' });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || 'Error al vaciar historial');
    mostrarToast(data.mensaje || '✓ Historial de nuevos integrantes vaciado con éxito.', 'exito');
    cargarHistorialIntegrantes();
  } catch (e) {
    mostrarToast(e.message, 'error');
  }
}

// =====================================================================
// LIMPIEZA INTEGRAL DE BASE DE DATOS Y OPTIMIZACIÓN DE TRÁFICO
// =====================================================================
async function abrirModalLimpiarBD() {
  const modal = document.getElementById('modal-limpiar-base-datos');
  if (modal) modal.classList.remove('hidden');
  refrescarIconos();

  const cntAudit = document.getElementById('diag-cnt-auditoria');
  const cntHist = document.getElementById('diag-cnt-historial');
  const cntPap = document.getElementById('diag-cnt-papelera');
  const cntDb = document.getElementById('diag-cnt-db');

  if (cntAudit) cntAudit.innerText = 'Calculando...';
  if (cntHist) cntHist.innerText = 'Calculando...';
  if (cntPap) cntPap.innerText = 'Calculando...';
  if (cntDb) cntDb.innerText = 'Calculando...';

  try {
    const res = await fetch(`${API_BASE}/api/sistema/diagnostico-limpieza`);
    const json = await res.json();
    if (!res.ok) throw new Error(json.detail || 'Error obteniendo diagnóstico');

    const tot = json.datos || json.totales || {};
    const cAudit = tot.auditoria?.conteo ?? tot.auditoria ?? 0;
    const cHist = tot.historial_integrantes?.conteo ?? tot.historial_integrantes ?? 0;
    const cPap = tot.papelera?.conteo ?? tot.papelera_usuarios ?? 0;
    const cDb = tot.tamano_base_datos ?? `${tot.espacio_estimado_kb ?? 0} KB`;

    if (cntAudit) cntAudit.innerText = `${cAudit} evts`;
    if (cntHist) cntHist.innerText = `${cHist} reg`;
    if (cntPap) cntPap.innerText = `${cPap} usuarios`;
    if (cntDb) cntDb.innerText = `${cDb}`;
  } catch (err) {
    console.error('Error en diagnóstico:', err);
    if (cntAudit) cntAudit.innerText = '--';
    if (cntHist) cntHist.innerText = '--';
    if (cntPap) cntPap.innerText = '--';
    if (cntDb) cntDb.innerText = '--';
  }
}

async function ejecutarLimpiezaGranular(event) {
  if (event) event.preventDefault();

  const audit = document.getElementById('check-limpiar-auditoria')?.checked || false;
  const hist = document.getElementById('check-limpiar-historial')?.checked || false;
  const pap = document.getElementById('check-limpiar-papelera')?.checked || false;
  const users = document.getElementById('check-limpiar-usuarios')?.checked || false;
  const vac = document.getElementById('check-limpiar-vacuum')?.checked || false;

  if (!audit && !hist && !pap && !users && !vac) {
    mostrarToast('Selecciona al menos una casilla para realizar la optimización.', 'error');
    return;
  }

  let advertencia = '¿Confirmas la limpieza y optimización del sistema según las opciones seleccionadas?';
  if (users) {
    advertencia = '⚠️ Has seleccionado reiniciar usuarios y avances de prueba. Tu usuario de Super Administrador (Diego Niño) permanecerá 100% blindado. ¿Deseas continuar?';
  }

  if (!confirm(advertencia)) return;

  try {
    mostrarToast('⏳ Ejecutando optimización granular...', 'info');
    const res = await fetch(`${API_BASE}/api/sistema/limpiar-granular`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        limpiar_auditoria: audit,
        limpiar_historial_integrantes: hist,
        limpiar_papelera: pap,
        limpiar_usuarios_prueba: users,
        ejecutar_vacuum: vac
      })
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.detail || 'Error en limpieza granular');

    cerrarModal('modal-limpiar-base-datos');
    mostrarToast(json.mensaje || '¡Limpieza granular completada con éxito!', 'exito');

    // Refrescar todas las vistas en vivo
    if (typeof refrescarTodosSelectoresOrganizaciones === 'function') await refrescarTodosSelectoresOrganizaciones();
    if (typeof cargarDatosConectividadConfiguracion === 'function') cargarDatosConectividadConfiguracion();
    if (typeof cargarAuditoria === 'function') cargarAuditoria();
    if (typeof cargarHistorialIntegrantes === 'function') cargarHistorialIntegrantes();
    if (typeof cargarPapeleraUsuarios === 'function') cargarPapeleraUsuarios();
    if (typeof cargarNodosInstitucionales === 'function') cargarNodosInstitucionales();
    if (typeof cargarJerarquia3Columnas === 'function') cargarJerarquia3Columnas();
    if (typeof actualizarMetricas === 'function') actualizarMetricas();
  } catch (err) {
    console.error('Error en limpieza:', err);
    mostrarToast(err.message, 'error');
  }
}

async function ejecutarLimpiezaBD(tipo) {
  let mensajeConfirm = '';
  if (tipo === 'todo') {
    mensajeConfirm = '⚠️ ATENCIÓN: ¿Deseas ejecutar un RESET TOTAL LIMPIO?\n\n• Se eliminarán los usuarios de prueba acumulados.\n• Se limpiará el historial y la auditoría.\n• Se compactará la base de datos con VACUUM.\n• Tu cuenta de Super Administrador permanece 100% protegida.\n\n¿Deseas continuar?';
  } else if (tipo === 'historial_auditoria') {
    mensajeConfirm = '¿Deseas vaciar todos los registros de historial y la bitácora de auditoría para restablecer el tráfico a cero?';
  } else if (tipo === 'optimizar') {
    mensajeConfirm = '¿Deseas ejecutar la optimización y compactación profunda (VACUUM) de la base de datos?';
  }

  if (mensajeConfirm && !confirm(mensajeConfirm)) return;

  try {
    mostrarToast('⏳ Ejecutando limpieza y optimización...', 'info');
    const res = await fetch(`${API_BASE}/api/sistema/limpiar-base-datos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tipo: tipo, preservar_superadmin: true })
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.detail || 'Error al ejecutar limpieza de base de datos');

    cerrarModal('modal-limpiar-base-datos');
    mostrarToast(json.mensaje || 'Base de datos optimizada y limpia.', 'exito');

    // Refrescar todas las vistas en vivo
    await refrescarTodosSelectoresOrganizaciones();
    if (typeof cargarHistorialIntegrantes === 'function') cargarHistorialIntegrantes();
    if (typeof cargarAuditoria === 'function') cargarAuditoria();
    if (typeof cargarNodosInstitucionales === 'function') cargarNodosInstitucionales();
    if (typeof cargarJerarquia3Columnas === 'function') cargarJerarquia3Columnas();
    if (typeof actualizarMetricas === 'function') actualizarMetricas();
  } catch (err) {
    console.error('Error en limpieza BD:', err);
    mostrarToast(err.message, 'error');
  }
}

// =====================================================================
// 13. RED LOCAL, INTERNET GLOBAL, UTILIDADES & NOTIFICACIONES
// =====================================================================
// Función universal de copiado al portapapeles compatible con HTTP y HTTPS
function copiarAlPortapapelesSeguro(texto) {
  if (navigator.clipboard && window.isSecureContext) {
    return navigator.clipboard.writeText(texto).catch(() => {
      fallbackCopiarTexto(texto);
    });
  }
  fallbackCopiarTexto(texto);
}

function fallbackCopiarTexto(texto) {
  try {
    const textArea = document.createElement("textarea");
    textArea.value = texto;
    textArea.style.position = "fixed";
    textArea.style.left = "-9999px";
    textArea.style.top = "-9999px";
    document.body.appendChild(textArea);
    textArea.focus();
    textArea.select();
    document.execCommand('copy');
    document.body.removeChild(textArea);
  } catch (err) {
    console.warn("Fallback de copiado al portapapeles:", err);
  }
}

function copiarUrlRed() {
  if (!networkUrl) return;
  copiarAlPortapapelesSeguro(networkUrl);
  mostrarToast(`Enlace de red local copiado: ${networkUrl}`, 'info');
}

function copiarUrlInternet() {
  if (!globalInternetUrl) {
    return mostrarToast('El enlace de Internet se está sincronizando con Cloudflare. Aguarda un segundo...', 'advertencia');
  }
  copiarAlPortapapelesSeguro(globalInternetUrl);
  mostrarToast(`¡Enlace global de Internet copiado! Compártelo con quien quieras: ${globalInternetUrl}`, 'exito');
}

function escapeHtml(text) {
  if (!text) return '';
  return text.replace(/'/g, "\\'").replace(/"/g, '&quot;');
}

function cerrarModal(id) {
  const el = document.getElementById(id);
  if (el) el.classList.add('hidden');
}

function mostrarToast(mensaje, tipo = 'info') {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  const estilos = {
    exito: 'bg-emerald-50 border-emerald-300 text-emerald-900',
    error: 'bg-rose-50 border-rose-300 text-rose-900',
    advertencia: 'bg-amber-50 border-amber-300 text-amber-900',
    info: 'bg-[#091b2c] border-slate-700 text-white',
  };

  const iconos = {
    exito: 'check-circle-2',
    error: 'alert-circle',
    advertencia: 'alert-triangle',
    info: 'info',
  };

  toast.className = `p-3.5 rounded-xl border shadow-xl flex items-start gap-2.5 text-xs pointer-events-auto transition-all duration-300 transform translate-y-2 opacity-0 ${estilos[tipo] || estilos.info}`;
  toast.innerHTML = `
    <i data-lucide="${iconos[tipo] || 'info'}" class="w-4 h-4 shrink-0 mt-0.5"></i>
    <div class="flex-1 font-semibold">${mensaje}</div>
  `;

  container.appendChild(toast);
  refrescarIconos();

  setTimeout(() => toast.classList.remove('translate-y-2', 'opacity-0'), 10);
  setTimeout(() => {
    toast.classList.add('translate-y-2', 'opacity-0');
    setTimeout(() => toast.remove(), 300);
  }, 4500);
}

async function verificarEstadoServidor() {
  try {
    const res = await fetch(`${API_BASE}/api/estado-servidor`);
    if (!res.ok) throw new Error('Servidor offline');
    const data = await res.json();
    
    // Configurar URL de red local
    networkUrl = data.url_red || '';
    const labelRed = document.getElementById('label-network-url');
    const badgeRed = document.getElementById('badge-red-local');
    if (labelRed && networkUrl) {
      labelRed.innerText = networkUrl;
      if (badgeRed) badgeRed.classList.remove('hidden');
    }

    // Configurar URL global de Internet (Cloudflare Tunnel)
    globalInternetUrl = data.url_internet || '';
    const badgeInternet = document.getElementById('badge-internet-global');
    const labelInternet = document.getElementById('label-internet-url');
    if (badgeInternet) {
      badgeInternet.classList.remove('hidden');
      if (labelInternet) {
        if (globalInternetUrl) {
          labelInternet.innerText = 'En Línea';
          badgeInternet.title = `Enlace público mundial: ${globalInternetUrl}`;
        } else {
          labelInternet.innerText = 'Conectando...';
          // Reintentar en 2.5s si el túnel aún está estableciendo la conexión
          setTimeout(verificarEstadoServidor, 2500);
        }
      }
    }

    const badge = document.getElementById('badge-db-status');
    const text = document.getElementById('text-db-status');
    if (badge && text) {
      text.innerText = data.modo_bd;
      if (data.modo_bd.includes('Azure')) {
        badge.className = 'flex items-center space-x-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800';
      } else {
        badge.className = 'flex items-center space-x-2 px-3 py-1 rounded-full bg-cyan-50 border border-cyan-200 text-xs font-semibold text-cyan-800';
      }
    }
    refrescarIconos();
  } catch (e) {
    const badge = document.getElementById('badge-db-status');
    const text = document.getElementById('text-db-status');
    if (badge && text) {
      badge.className = 'flex items-center space-x-2 px-3 py-1 rounded-full bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-800';
      text.innerText = 'Servidor Offline';
    }
  }
}

// =====================================================================
// 8.6. GESTIÓN Y ORGANIZACIÓN DE GRUPOS DE TRABAJO (SUPERADMIN)
// =====================================================================
let gruposActualesData = null;
let organizacionGruposId = null;

async function abrirModalOrganizarGrupos(orgId = null, mentorIdFoco = null) {
  const selectOrg = document.getElementById('select-org-grupos');
  const badgeOrgFija = document.getElementById('badge-org-fija-grupos');
  const badgeRolGrupos = document.getElementById('badge-rol-modal-grupos');
  if (!selectOrg) return;

  const esAdminInst = currentUser && currentUser.rol === 'Administrador';
  if (badgeRolGrupos) {
    badgeRolGrupos.innerText = esAdminInst ? 'Administrador' : (currentUser?.rol || 'SuperAdmin');
  }

  let orgs = [];
  // Cargar lista de organizaciones en el select
  try {
    const res = await fetch(`${API_BASE}/api/organizaciones/listar`);
    const raw = await res.json();
    orgs = Array.isArray(raw) ? raw : (raw.data || []);
    if (orgs && orgs.length > 0) {
      selectOrg.innerHTML = orgs.map(o => `
        <option value="${o.id}">${escapeHtml(o.nombre)} (${o.tipo_organizacion})</option>
      `).join('');
    }
  } catch (e) {
    console.error("Error cargando organizaciones para grupos:", e);
  }

  // Determinar organización inicial
  if (esAdminInst) {
    organizacionGruposId = parseInt(orgId || currentUser.organizacion_id || adminConvenioData?.organizacion?.id || 0, 10) || null;
    if (organizacionGruposId) selectOrg.value = String(organizacionGruposId);
    selectOrg.classList.add('hidden');
    if (badgeOrgFija) {
      const orgObj = orgs.find(o => Number(o.id) === Number(organizacionGruposId)) || adminConvenioData?.organizacion;
      badgeOrgFija.innerText = orgObj?.nombre || currentUser.organizacion_nombre || 'Mi Institución';
      badgeOrgFija.classList.remove('hidden');
    }
  } else {
    selectOrg.classList.remove('hidden');
    if (badgeOrgFija) badgeOrgFija.classList.add('hidden');
    if (orgId) {
      organizacionGruposId = parseInt(orgId);
      selectOrg.value = String(orgId);
    } else {
      const filtroVal = document.getElementById('select-filtro-org-jerarquia')?.value;
      if (filtroVal) {
        organizacionGruposId = parseInt(filtroVal);
        selectOrg.value = String(filtroVal);
      } else if (selectOrg.value) {
        organizacionGruposId = parseInt(selectOrg.value);
      } else if (currentUser?.organizacion_id) {
        organizacionGruposId = currentUser.organizacion_id;
        selectOrg.value = String(currentUser.organizacion_id);
      }
    }
  }

  document.getElementById('modal-organizar-grupos').classList.remove('hidden');
  refrescarIconos();

  if (organizacionGruposId) {
    await cargarDetalleGrupos(organizacionGruposId, mentorIdFoco);
  }
}

function cambiarOrgGrupos(nuevaOrgId) {
  if (!nuevaOrgId) return;
  organizacionGruposId = parseInt(nuevaOrgId);
  cargarDetalleGrupos(organizacionGruposId);
}

let _abortControllerGrupos = null;
let _gruposMentorSeleccionado = null; // 'SIN_MENTOR' o mentor.id
let _gruposFiltroTexto = '';
let _gruposPaginaActual = 1;
const MENTORES_POR_PAGINA = 25;

async function cargarDetalleGrupos(orgId = null, mentorIdFoco = null) {
  const targetOrgId = orgId || organizacionGruposId;
  if (!targetOrgId) return;
  organizacionGruposId = targetOrgId;

  if (_abortControllerGrupos) {
    try { _abortControllerGrupos.abort(); } catch (e) {}
  }
  _abortControllerGrupos = new AbortController();
  const signal = _abortControllerGrupos.signal;

  // Limpiar estado previo en memoria inmediatamente para cero contaminación entre instituciones
  gruposActualesData = null;
  _gruposMentorSeleccionado = mentorIdFoco ? parseInt(mentorIdFoco) : null;
  _gruposFiltroTexto = '';
  _gruposPaginaActual = 1;
  const inpBusc = document.getElementById('buscador-mentores-grupos');
  if (inpBusc) inpBusc.value = '';

  const listaPanel = document.getElementById('lista-mentores-grupos-panel');
  const detallePanel = document.getElementById('detalle-mentor-grupos-panel');
  if (listaPanel) listaPanel.innerHTML = `<div class="p-6 text-center text-slate-400 text-xs">Cargando mentores...</div>`;
  if (detallePanel) detallePanel.innerHTML = `<div class="p-8 text-center text-slate-400 text-xs">Cargando grupos de la institución...</div>`;

  try {
    const res = await fetch(`${API_BASE}/api/superadmin/grupos/detalle/${encodeURIComponent(targetOrgId)}`, { signal });
    const json = await res.json();
    if (signal.aborted) return;
    if (!res.ok) throw new Error(json.detail || 'Error al obtener detalle de grupos');

    gruposActualesData = json.data;
    renderizarInterfazGrupos(json.data, mentorIdFoco);
  } catch (err) {
    if (err && err.name === 'AbortError') return;
    mostrarToast(err.message, 'error');
    if (listaPanel) listaPanel.innerHTML = `<div class="p-6 text-center text-rose-500 text-xs">${escapeHtml(err.message)}</div>`;
    if (detallePanel) detallePanel.innerHTML = `<div class="p-8 text-center text-rose-500 text-xs">${escapeHtml(err.message)}</div>`;
  }
}

function filtrarMentoresPanelGrupos(texto) {
  _gruposFiltroTexto = String(texto || '').trim().toLowerCase();
  _gruposPaginaActual = 1;
  if (gruposActualesData) renderizarListaMentoresIzquierda();
}

function cambiarPaginaMentoresGrupos(nuevaPagina) {
  _gruposPaginaActual = Math.max(1, parseInt(nuevaPagina, 10) || 1);
  if (gruposActualesData) renderizarListaMentoresIzquierda();
}

function seleccionarMentorPanelGrupos(seleccionId) {
  _gruposMentorSeleccionado = seleccionId;
  renderizarListaMentoresIzquierda();
  renderizarDetalleMentorDerecha();
}

function renderizarInterfazGrupos(data, mentorIdFoco = null) {
  const { mentores, sin_mentor, metricas } = data;

  const mMentores = document.getElementById('metric-grupos-mentores');
  const mAprendices = document.getElementById('metric-grupos-aprendices');
  const mAsignados = document.getElementById('metric-grupos-asignados');
  const mSinMentor = document.getElementById('metric-grupos-sin-mentor');
  const badgeContador = document.getElementById('badge-contador-sin-mentor');

  if (mMentores) mMentores.innerText = metricas.total_mentores || 0;
  if (mAprendices) mAprendices.innerText = metricas.total_aprendices || 0;
  if (mAsignados) mAsignados.innerText = metricas.aprendices_asignados || 0;
  if (mSinMentor) mSinMentor.innerText = metricas.aprendices_sin_mentor || 0;
  if (badgeContador) badgeContador.innerText = `${sin_mentor.length} sin mentor`;

  if (mentorIdFoco) {
    _gruposMentorSeleccionado = parseInt(mentorIdFoco, 10);
  } else if (_gruposMentorSeleccionado === null) {
    if (mentores.length > 0) _gruposMentorSeleccionado = mentores[0].id;
    else _gruposMentorSeleccionado = 'SIN_MENTOR';
  }

  renderizarListaMentoresIzquierda();
  renderizarDetalleMentorDerecha();
}

function renderizarListaMentoresIzquierda() {
  if (!gruposActualesData) return;
  const { mentores, sin_mentor } = gruposActualesData;
  const listaPanel = document.getElementById('lista-mentores-grupos-panel');
  const pagPanel = document.getElementById('paginacion-mentores-grupos');
  if (!listaPanel) return;

  const filtrados = _gruposFiltroTexto
    ? mentores.filter(m =>
        (m.nombre || '').toLowerCase().includes(_gruposFiltroTexto) ||
        (m.correo || '').toLowerCase().includes(_gruposFiltroTexto)
      )
    : mentores;

  const totalPaginas = Math.max(1, Math.ceil(filtrados.length / MENTORES_POR_PAGINA));
  if (_gruposPaginaActual > totalPaginas) _gruposPaginaActual = totalPaginas;
  const inicio = (_gruposPaginaActual - 1) * MENTORES_POR_PAGINA;
  const paginaItems = filtrados.slice(inicio, inicio + MENTORES_POR_PAGINA);

  const activoSin = _gruposMentorSeleccionado === 'SIN_MENTOR';
  let html = `
    <button type="button" onclick="seleccionarMentorPanelGrupos('SIN_MENTOR')" class="btn-mentor-selector-grupo w-full text-left p-2.5 rounded-xl border transition-all flex items-center justify-between gap-2 cursor-pointer ${activoSin ? 'bg-sky-50 dark:bg-[#061A33] border-sky-500 ring-1 ring-sky-400' : 'bg-white dark:bg-[#121216] border-slate-200 dark:border-[#22222A] hover:border-sky-400'}">
      <div class="min-w-0">
        <p class="text-xs font-bold text-[#0F172A] dark:text-white truncate">Sin Mentor Asignado</p>
        <p class="text-[10px] text-slate-500 dark:text-slate-400">Pendientes por asignar</p>
      </div>
      <span class="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-[#18181F] text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-[#27272A] font-extrabold text-[10px] shrink-0">${sin_mentor.length}</span>
    </button>
  `;

  if (paginaItems.length === 0) {
    html += `<div class="p-4 text-center text-slate-400 text-xs">No se encontraron mentores.</div>`;
  } else {
    html += paginaItems.map(m => {
      const activo = Number(_gruposMentorSeleccionado) === Number(m.id);
      const fotoMentor = m.foto_perfil || m.avatar_url || m.foto_url || '';
      const inisMentor = obtenerIniciales(m.nombre || 'Mentor');
      return `
        <button type="button" onclick="seleccionarMentorPanelGrupos(${m.id})" class="btn-mentor-selector-grupo w-full text-left p-2.5 rounded-xl border transition-all flex items-center justify-between gap-2 cursor-pointer ${activo ? 'bg-purple-50 dark:bg-purple-950/50 border-purple-500 ring-1 ring-purple-500' : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 hover:border-purple-300'}">
          <div class="flex items-center gap-2.5 min-w-0">
            <div class="w-8 h-8 rounded-full font-extrabold flex items-center justify-center text-[11px] overflow-hidden shrink-0 ${fotoMentor ? 'avatar-con-foto border border-slate-300 dark:border-slate-700' : 'bg-purple-100 dark:bg-[#1E1633] text-purple-800 dark:text-white border border-purple-200 dark:border-[#8B5CF6]/50'}">
              ${fotoMentor ? `<img src="${fotoMentor}" alt="${escapeHtml(m.nombre)}" class="avatar-usuario-foto w-full h-full object-cover">` : inisMentor}
            </div>
            <div class="min-w-0">
              <p class="text-xs font-bold text-[#0a192f] dark:text-white truncate">${escapeHtml(m.nombre)}</p>
              <p class="text-[10px] text-slate-500 dark:text-slate-400 font-mono truncate">${escapeHtml(m.correo)}</p>
            </div>
          </div>
          <span class="px-2 py-0.5 rounded-full bg-purple-100 dark:bg-purple-900/60 text-purple-800 dark:text-purple-200 font-bold text-[10px] shrink-0">${m.aprendices.length} aprendices</span>
        </button>
      `;
    }).join('');
  }

  listaPanel.innerHTML = html;

  if (pagPanel) {
    pagPanel.innerHTML = `
      <span>Mostrando ${paginaItems.length} de ${filtrados.length} mentores</span>
      <div class="flex items-center gap-1">
        <button type="button" onclick="cambiarPaginaMentoresGrupos(${_gruposPaginaActual - 1})" ${_gruposPaginaActual <= 1 ? 'disabled' : ''} class="px-2 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 disabled:opacity-40 cursor-pointer">‹</button>
        <span class="px-1.5 font-bold">${_gruposPaginaActual}/${totalPaginas}</span>
        <button type="button" onclick="cambiarPaginaMentoresGrupos(${_gruposPaginaActual + 1})" ${_gruposPaginaActual >= totalPaginas ? 'disabled' : ''} class="px-2 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 disabled:opacity-40 cursor-pointer">›</button>
      </div>
    `;
  }
  refrescarIconos();
}

function renderizarDetalleMentorDerecha() {
  if (!gruposActualesData) return;
  const { mentores, sin_mentor } = gruposActualesData;
  const headerEl = document.getElementById('header-detalle-mentor-grupos');
  const panelEl = document.getElementById('detalle-mentor-grupos-panel');
  if (!headerEl || !panelEl) return;

  const opcionesMentoresHtml = `<option value="">-- Sin mentor --</option>` +
    mentores.map(m => `<option value="${m.id}">${escapeHtml(m.nombre)} (${m.aprendices.length})</option>`).join('');

  if (_gruposMentorSeleccionado === 'SIN_MENTOR') {
    headerEl.innerHTML = `
      <div class="flex items-center gap-2">
        <i data-lucide="user-x" class="w-4 h-4 text-amber-600"></i>
        <div>
          <h4 class="text-xs font-extrabold text-[#0a192f] dark:text-white">Aprendices Sin Mentor (${sin_mentor.length})</h4>
          <p class="text-[10px] text-slate-500 dark:text-slate-400">Asigna a cualquier mentor en 1 clic con el desplegable.</p>
        </div>
      </div>
    `;
    if (sin_mentor.length === 0) {
      panelEl.innerHTML = `<div class="p-8 text-center text-emerald-600 dark:text-emerald-400 text-xs font-bold">✓ Todos los aprendices tienen mentor asignado.</div>`;
    } else {
      panelEl.innerHTML = sin_mentor.map(a => `
        <div class="p-3 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div class="min-w-0 flex items-center gap-2.5">
            <span class="inline-flex items-center px-2 py-0.5 rounded-full bg-slate-100 dark:bg-[#18181F] border border-slate-300 dark:border-[#27272A] text-slate-600 dark:text-slate-300 text-[10px] font-bold shrink-0">Pendiente</span>
            <div class="min-w-0">
              <button type="button" onclick="abrirExpedienteUsuario(${a.id})" class="text-xs font-bold text-[#0a192f] dark:text-white hover:text-cyan-600 truncate block text-left cursor-pointer border-0 bg-transparent p-0 shadow-none">${escapeHtml(a.nombre)}</button>
              <p class="text-[10px] text-slate-500 dark:text-slate-400 font-mono truncate">${escapeHtml(a.correo)} · Avance: ${Math.round(a.promedio_avance || 0)}%</p>
            </div>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            <select onchange="if(this.value !== '') reasignarMentorInstantaneo(${a.id}, this.value)" class="corp-input px-2.5 py-1 rounded-lg text-[11px] font-semibold">
              <option value="">Asignar Mentor...</option>
              ${mentores.map(m => `<option value="${m.id}">${escapeHtml(m.nombre)}</option>`).join('')}
            </select>
          </div>
        </div>
      `).join('');
    }
    refrescarIconos();
    return;
  }

  const mentor = mentores.find(m => Number(m.id) === Number(_gruposMentorSeleccionado));
  if (!mentor) {
    panelEl.innerHTML = `<div class="p-8 text-center text-slate-400 text-xs">Selecciona un mentor de la lista izquierda.</div>`;
    return;
  }

  const nomEsc = (mentor.nombre || '').replace(/'/g, "\\'");
  const corEsc = (mentor.correo || '').replace(/'/g, "\\'");
  const fotoMentorSel = mentor.foto_perfil || mentor.avatar_url || mentor.foto_url || '';
  const inisMentorSel = obtenerIniciales(mentor.nombre || 'Mentor');
  headerEl.innerHTML = `
    <div class="flex items-center gap-2.5 min-w-0">
      <div class="w-9 h-9 rounded-full font-extrabold flex items-center justify-center text-xs overflow-hidden shrink-0 ${fotoMentorSel ? 'avatar-con-foto border border-slate-300 dark:border-slate-700' : 'bg-purple-100 dark:bg-purple-900/60 text-purple-800 dark:text-white border border-purple-200 dark:border-[#8B5CF6]'}">
        ${fotoMentorSel ? `<img src="${fotoMentorSel}" alt="${escapeHtml(mentor.nombre)}" class="avatar-usuario-foto w-full h-full object-cover">` : inisMentorSel}
      </div>
      <div class="min-w-0">
        <h4 class="text-xs font-extrabold text-[#0a192f] dark:text-white truncate">${escapeHtml(mentor.nombre)} (${mentor.aprendices.length} aprendices)</h4>
        <p class="text-[10px] text-slate-500 dark:text-slate-400 font-mono truncate">${escapeHtml(mentor.correo)}</p>
      </div>
    </div>
    <div class="flex items-center gap-1.5">
      <button type="button" onclick="abrirExpedienteUsuario(${mentor.id})" class="btn-admin-blanco px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer">Ver Expediente</button>
      <button type="button" onclick="abrirModalSubirExcelMentor(${mentor.id}, '${nomEsc}', '${corEsc}')" class="btn-admin-blanco btn-acento-morado px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer">+ Excel</button>
    </div>
  `;

  if (mentor.aprendices.length === 0) {
    panelEl.innerHTML = `<div class="p-8 text-center text-slate-400 text-xs">Este mentor aún no tiene aprendices asignados.</div>`;
  } else {
    panelEl.innerHTML = mentor.aprendices.map(a => `
      <div class="p-3 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div class="min-w-0 flex items-center gap-2.5">
          <span class="inline-flex items-center justify-center w-5 h-5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-700 text-emerald-600 dark:text-emerald-400 text-[11px] font-black shrink-0" title="Asignado a ${escapeHtml(mentor.nombre)}">✓</span>
          <div class="min-w-0">
            <button type="button" onclick="abrirExpedienteUsuario(${a.id})" class="text-xs font-bold text-[#0a192f] dark:text-white hover:text-cyan-600 truncate block text-left cursor-pointer border-0 bg-transparent p-0 shadow-none">${escapeHtml(a.nombre)}</button>
            <p class="text-[10px] text-slate-500 dark:text-slate-400 font-mono truncate">${escapeHtml(a.correo)} · Avance: ${Math.round(a.promedio_avance || 0)}%</p>
          </div>
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
          <span class="text-[10px] text-slate-400">Reasignar:</span>
          <select onchange="reasignarMentorInstantaneo(${a.id}, this.value)" class="corp-input px-2 py-1 rounded-lg text-[11px] font-semibold max-w-[190px]">
            ${opcionesMentoresHtml.replace(`value="${mentor.id}"`, `value="${mentor.id}" selected`)}
          </select>
        </div>
      </div>
    `).join('');
  }
  refrescarIconos();
}

async function reasignarMentorInstantaneo(aprendizId, nuevoMentorId) {
  try {
    const mId = nuevoMentorId ? parseInt(nuevoMentorId, 10) : null;
    const res = await fetch(`${API_BASE}/api/usuarios/${aprendizId}/reasignar-mentor`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mentor_id: mId })
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.detail || 'Error al reasignar mentor');
    mostrarToast(`✓ ${json.mensaje || 'Reasignado en Azure SQL.'}`, 'exito');
    await cargarDetalleGrupos(organizacionGruposId, _gruposMentorSeleccionado === 'SIN_MENTOR' ? null : _gruposMentorSeleccionado);
    const filtroOrg = document.getElementById('select-filtro-org-jerarquia')?.value || organizacionGruposId;
    if (typeof cargarJerarquia3Columnas === 'function') cargarJerarquia3Columnas(filtroOrg || null);
  } catch (err) {
    mostrarToast(err.message, 'error');
  }
}

function toggleAcordeonAuditoriaJerarquica() {
  const cuerpo = document.getElementById('cuerpo-auditoria-jerarquica');
  const icono = document.getElementById('icono-acordeon-auditoria-jerarquica');
  if (!cuerpo) return;
  const abierto = !cuerpo.classList.contains('hidden');
  cuerpo.classList.toggle('hidden', abierto);
  if (icono) icono.style.transform = abierto ? 'rotate(0deg)' : 'rotate(180deg)';
}
window.toggleAcordeonAuditoriaJerarquica = toggleAcordeonAuditoriaJerarquica;

let _abortAuditoriaInst = null;
async function cargarResumenAuditoriaInstitucion(orgId) {
  const cont = document.getElementById('aud-contenedor-distribucion-usuarios');
  if (!orgId) {
    if (cont) cont.innerHTML = `<div class="p-4 text-center text-slate-400 col-span-3">Selecciona una institución para explorar su auditoría jerárquica y expedientes de actividad.</div>`;
    return;
  }
  if (_abortAuditoriaInst) { try { _abortAuditoriaInst.abort(); } catch (e) {} }
  _abortAuditoriaInst = new AbortController();
  try {
    const res = await fetch(`${API_BASE}/api/auditoria/institucion/${encodeURIComponent(orgId)}/resumen`, { signal: _abortAuditoriaInst.signal });
    const json = await res.json();
    if (!res.ok) throw new Error(json.detail || 'Error cargando auditoría institucional');
    const r = json.resumen || {};
    const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.innerText = v; };
    setTxt('aud-kpi-admins', r.cuerpo_administrativo || 0);
    setTxt('aud-kpi-mentores', r.mentores || 0);
    setTxt('aud-kpi-aprendices', r.aprendices || 0);
    const totalUsr = r.total_usuarios || 0;
    setTxt('aud-kpi-total', totalUsr);
    setTxt('badge-auditoria-resumen-usuarios', `${totalUsr} ${totalUsr === 1 ? 'usuario activo' : 'usuarios activos'}`);

    const renderLista = (titulo, items, colorBadge) => `
      <div class="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 space-y-2 max-h-60 overflow-y-auto">
        <p class="font-extrabold text-[11px] uppercase tracking-wider ${colorBadge}">${titulo} (${items.length})</p>
        ${items.length === 0 ? `<p class="text-slate-400 text-[11px]">Sin registros.</p>` : items.map(u => `
          <button type="button" onclick="abrirExpedienteUsuario(${u.id})" class="w-full text-left p-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-cyan-400 transition-all cursor-pointer">
            <span class="font-bold text-[#0a192f] dark:text-white block truncate">${escapeHtml(u.nombre)}</span>
            <span class="text-[10px] text-slate-500 dark:text-slate-400 font-mono block truncate">${escapeHtml(u.correo)}</span>
          </button>
        `).join('')}
      </div>
    `;
    if (cont) {
      cont.innerHTML =
        renderLista('Cuerpo Administrativo', json.administradores || [], 'text-cyan-700 dark:text-cyan-400') +
        renderLista('Mentores (clic para expediente)', json.mentores || [], 'text-purple-700 dark:text-purple-400') +
        renderLista('Aprendices (clic para expediente)', json.aprendices || [], 'text-emerald-700 dark:text-emerald-400');
    }
  } catch (err) {
    if (err && err.name === 'AbortError') return;
    mostrarToast(err.message, 'error');
  }
}

let _chartExpedienteUsuarioInstance = null;

function cambiarTabExpedienteUsuario(tab) {
  const pQz = document.getElementById('exp-panel-quizzes');
  const pHist = document.getElementById('exp-panel-historial');
  const bQz = document.getElementById('btn-exp-tab-quizzes');
  const bHist = document.getElementById('btn-exp-tab-historial');
  const esHistorial = tab === 'historial';
  if (pQz) pQz.classList.toggle('hidden', esHistorial);
  if (pHist) pHist.classList.toggle('hidden', !esHistorial);
  if (bQz) bQz.classList.toggle('exp-tab-activa', !esHistorial);
  if (bHist) bHist.classList.toggle('exp-tab-activa', esHistorial);
}
window.cambiarTabExpedienteUsuario = cambiarTabExpedienteUsuario;

function toggleColeccionExpedientePDF(coleccionId) {
  const idNum = Number(coleccionId);
  const cuerpo = document.getElementById(`exp-col-pdf-cuerpo-${idNum}`);
  const icono = document.getElementById(`exp-col-pdf-ico-${idNum}`);
  if (!cuerpo) return;
  if (!window._expColeccionesPdfAbiertas) window._expColeccionesPdfAbiertas = new Set();
  const ahoraOculto = cuerpo.classList.toggle('hidden');
  if (ahoraOculto) window._expColeccionesPdfAbiertas.delete(idNum);
  else window._expColeccionesPdfAbiertas.add(idNum);
  if (icono) icono.style.transform = ahoraOculto ? 'rotate(0deg)' : 'rotate(180deg)';
  refrescarIconos();
}
window.toggleColeccionExpedientePDF = toggleColeccionExpedientePDF;

async function abrirExpedienteUsuario(usuarioId) {
  const modal = document.getElementById('modal-expediente-usuario');
  const cuerpo = document.getElementById('exp-usr-cuerpo');
  const elNom = document.getElementById('exp-usr-nombre');
  const elSub = document.getElementById('exp-usr-subtitulo');
  if (!modal || !cuerpo) return;

  modal.classList.remove('hidden');
  if (elNom) elNom.innerText = 'Cargando expediente...';
  if (elSub) elSub.innerText = '';
  cuerpo.innerHTML = `<div class="p-8 text-center text-slate-400 text-xs">Consultando métricas, quizzes y certificados PDF en tiempo real...</div>`;
  refrescarIconos();

  try {
    const res = await fetch(`${API_BASE}/api/auditoria/usuario/${encodeURIComponent(usuarioId)}/expediente`);
    const json = await res.json();
    if (!res.ok) throw new Error(json.detail || 'Error al cargar expediente');

    const u = json.usuario || {};
    const rt = json.resumen_tiempo || {};
    const rm = json.resumen_metricas || {};
    const modulos = json.modulos_progreso || [];
    const coleccionesCerts = json.colecciones_certificados || [];
    const quizzes = json.quizzes || [];
    const sesiones = json.sesiones_actividad || [];
    const puedeValidarExp = currentUser && ['Mentor', 'Administrador', 'Super Administrador'].includes(currentUser.rol);

    const promedioAvance = rm.promedio_avance !== undefined
      ? Math.round(rm.promedio_avance)
      : (modulos.length > 0 ? Math.round(modulos.reduce((acc, p) => acc + Number(p.porcentaje_avance || 0), 0) / modulos.length) : 0);
    const promedioQuizzes = rm.promedio_quizzes !== undefined
      ? Math.round(rm.promedio_quizzes)
      : (quizzes.length > 0 ? Math.round(quizzes.reduce((acc, q) => acc + Number(q.calificacion || 0), 0) / quizzes.length) : 0);
    const quizzesAprobados = rm.quizzes_aprobados !== undefined ? rm.quizzes_aprobados : quizzes.filter(q => q.aprobado).length;
    const quizzesTotales = rm.quizzes_totales !== undefined ? rm.quizzes_totales : quizzes.length;
    const tiempoTotal = Math.round(rm.total_minutos !== undefined ? rm.total_minutos : (rt.total_minutos_acumulados || 0));
    const totalSesiones = rm.total_sesiones !== undefined ? rm.total_sesiones : (rt.total_sesiones || 0);
    const rachaSem = rm.racha_semanas !== undefined ? rm.racha_semanas : (u.racha_semanas || 1);

    if (elNom) elNom.innerText = `${u.nombre || 'Usuario'} · ${u.rol || ''}`;
    if (elSub) elSub.innerText = `${u.correo || ''} · ${u.organizacion_nombre || ''}${u.mentor_nombre ? ' · Mentor: ' + u.mentor_nombre : ''}`;

    const coleccionesPdfHtml = coleccionesCerts.length === 0
      ? `<p class="text-slate-400 text-xs">No hay colecciones asignadas registradas para este integrante.</p>`
      : coleccionesCerts.map(col => {
          const cid = Number(col.coleccion_id);
          const totM = Number(col.total_modulos || 3);
          const subM = Number(col.modulos_subidos || 0);
          const valM = Number(col.modulos_validados || 0);
          const abierta = Boolean(window._expColeccionesPdfAbiertas && window._expColeccionesPdfAbiertas.has(cid));
          const pillCumplCls = (subM >= totM && totM > 0)
            ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-[#0B1712] dark:text-emerald-400 dark:border-[#1E3A2F]'
            : (subM > 0
              ? 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-[#061A33] dark:text-sky-400 dark:border-[#0EA5E9]'
              : 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-[#121318] dark:text-slate-300 dark:border-[#27272A]');

          const listaModsHtml = (col.modulos || []).map(mod => {
            const est = mod.estado_validacion || 'Pendiente';
            const esVal = est === 'Validado';
            const esSub = est === 'Subido';
            const badgeModCls = esVal
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-[#0B1712] dark:text-emerald-400 dark:border-[#1E3A2F]'
              : (esSub
                ? 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-[#061A33] dark:text-sky-400 dark:border-[#0EA5E9]'
                : 'bg-slate-100 text-slate-500 border-slate-200 dark:bg-[#121318] dark:text-slate-400 dark:border-[#27272A]');
            const badgeModTxt = esVal ? 'Validado ✓' : (esSub ? 'Certificado PDF Subido' : 'Pendiente');

            return `
              <div class="p-2.5 rounded-xl bg-white dark:bg-[#08080A] border border-[#E2E8F0] dark:border-[#1E2028] flex items-center justify-between gap-2 flex-wrap">
                <div class="min-w-0">
                  <div class="flex items-center gap-2 flex-wrap">
                    <span class="text-xs font-bold text-[#0F172A] dark:text-white">Módulo ${mod.modulo_numero}</span>
                    <span class="px-2 py-0.5 rounded-full text-[10px] font-bold border ${badgeModCls}">${badgeModTxt}</span>
                  </div>
                  ${mod.id ? `
                    <p class="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                      📄 ${escapeHtml(mod.archivo_pdf_nombre || 'certificado.pdf')} · Subido: ${escapeHtml(mod.fecha_subida || '')}${esVal && mod.validado_por_nombre ? ` · Validado por ${escapeHtml(mod.validado_por_nombre)}` : ''}
                    </p>
                  ` : `<p class="text-[10px] text-slate-400 mt-0.5">Sin certificado PDF cargado aún.</p>`}
                </div>
                <div class="flex items-center gap-1.5 shrink-0">
                  ${mod.id ? `
                    <a href="${API_BASE}/api/modulos/certificado/${mod.id}/descargar" target="_blank" rel="noopener noreferrer" class="btn-admin-blanco px-2.5 py-1 rounded-lg bg-white hover:bg-[#EFF6FF] text-[#0F172A] hover:text-[#0284C7] border border-[#CBD5E1] hover:border-[#0284C7] dark:bg-[#0D0E12] dark:hover:bg-[#061A33] dark:text-white dark:border-[#1E2028] dark:hover:border-[#0EA5E9] text-[10px] font-bold inline-flex items-center gap-1 transition-all">
                      <i data-lucide="eye" class="w-3 h-3"></i>
                      <span>Ver PDF</span>
                    </a>
                    <a href="${API_BASE}/api/modulos/certificado/${mod.id}/descargar?download=1" download class="btn-admin-blanco px-2.5 py-1 rounded-lg bg-white hover:bg-[#EFF6FF] text-[#0F172A] hover:text-[#0284C7] border border-[#CBD5E1] hover:border-[#0284C7] dark:bg-[#0D0E12] dark:hover:bg-[#061A33] dark:text-white dark:border-[#1E2028] dark:hover:border-[#0EA5E9] text-[10px] font-bold inline-flex items-center gap-1 transition-all">
                      <i data-lucide="download" class="w-3 h-3"></i>
                      <span>Descargar</span>
                    </a>
                    ${(!esVal && puedeValidarExp) ? `
                      <button type="button" onclick="validarCertificadoModuloUI(${mod.id}, ${usuarioId}, 'expediente')" class="btn-admin-blanco px-2.5 py-1 rounded-lg bg-white hover:bg-[#EFF6FF] text-[#0F172A] hover:text-[#0284C7] border border-[#CBD5E1] hover:border-[#0284C7] dark:bg-[#0D0E12] dark:hover:bg-[#061A33] dark:text-white dark:border-[#1E2028] dark:hover:border-[#0EA5E9] text-[10px] font-bold inline-flex items-center gap-1 transition-all cursor-pointer">
                        <i data-lucide="check-circle-2" class="w-3 h-3"></i>
                        <span>Validar ✓</span>
                      </button>
                    ` : ''}
                  ` : ''}
                </div>
              </div>
            `;
          }).join('');

          return `
            <div class="exp-coleccion-pdf-card rounded-xl border border-[#E2E8F0] dark:border-[#1E2028] bg-white dark:bg-[#0D0E12] overflow-hidden">
              <button type="button" onclick="toggleColeccionExpedientePDF(${cid})" class="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-[#061A33] transition-colors cursor-pointer">
                <div class="flex items-center gap-2 min-w-0">
                  <i data-lucide="folder-open" class="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0"></i>
                  <span class="text-xs font-extrabold text-[#0F172A] dark:text-white truncate">${escapeHtml(col.titulo)}</span>
                </div>
                <div class="flex items-center gap-2 shrink-0 flex-wrap justify-end">
                  <span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${pillCumplCls}">
                    ${subM} de ${totM} módulos PDF subidos${valM > 0 ? ` · ${valM} validado${valM === 1 ? '' : 's'}` : ''}
                  </span>
                  <i id="exp-col-pdf-ico-${cid}" data-lucide="chevron-down" class="w-4 h-4 text-slate-400 transition-transform duration-200" style="${abierta ? 'transform: rotate(180deg);' : ''}"></i>
                </div>
              </button>
              <div id="exp-col-pdf-cuerpo-${cid}" class="${abierta ? '' : 'hidden '}p-3 border-t border-[#E2E8F0] dark:border-[#1E2028] bg-slate-50/70 dark:bg-[#0B0B0E] space-y-2">
                ${listaModsHtml}
              </div>
            </div>
          `;
        }).join('');

    cuerpo.innerHTML = `
      <!-- 1. Cabecera de Métricas Clave -->
      <div class="pt-1 grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
        <div class="p-3 rounded-xl bg-white dark:bg-[#0D0E12] border border-[#E2E8F0] dark:border-[#1E2028]">
          <span class="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase">Avance Cursos</span>
          <p class="text-xl font-black text-sky-700 dark:text-sky-400">${promedioAvance}%</p>
        </div>
        <div class="p-3 rounded-xl bg-white dark:bg-[#0D0E12] border border-[#E2E8F0] dark:border-[#1E2028]">
          <span class="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase">Promedio Quizzes</span>
          <p class="text-xl font-black text-purple-700 dark:text-purple-400">${promedioQuizzes}%</p>
        </div>
        <div class="p-3 rounded-xl bg-white dark:bg-[#0D0E12] border border-[#E2E8F0] dark:border-[#1E2028]">
          <span class="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase">Quizzes Aprobados</span>
          <p class="text-xl font-black text-[#0F172A] dark:text-white">${quizzesAprobados}/${quizzesTotales}</p>
        </div>
        <div class="p-3 rounded-xl bg-white dark:bg-[#0D0E12] border border-[#E2E8F0] dark:border-[#1E2028]">
          <span class="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase">Tiempo Total</span>
          <p class="text-xl font-black text-[#0F172A] dark:text-white">${tiempoTotal} min</p>
        </div>
        <div class="p-3 rounded-xl bg-white dark:bg-[#0D0E12] border border-[#E2E8F0] dark:border-[#1E2028] col-span-2 sm:col-span-1">
          <span class="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase">Sesiones / Racha</span>
          <p class="text-base font-black text-[#0F172A] dark:text-white mt-0.5">${totalSesiones} · 🔥 ${rachaSem}s</p>
        </div>
      </div>

      <!-- 2. Únicamente Dos Pestañas Superiores: Quizzes y Calificaciones | Historial y Sesión -->
      <div class="flex items-center gap-2 flex-wrap border-b border-[#E2E8F0] dark:border-[#1E2028] pb-3">
        <button type="button" id="btn-exp-tab-quizzes" onclick="cambiarTabExpedienteUsuario('quizzes')" class="exp-tab-btn exp-tab-activa btn-admin-blanco px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
          <i data-lucide="award" class="w-3.5 h-3.5"></i>
          <span>Quizzes y Calificaciones (${quizzes.length})</span>
        </button>
        <button type="button" id="btn-exp-tab-historial" onclick="cambiarTabExpedienteUsuario('historial')" class="exp-tab-btn btn-admin-blanco px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
          <i data-lucide="clock" class="w-3.5 h-3.5"></i>
          <span>Historial y Sesión (${sesiones.length})</span>
        </button>
      </div>

      <!-- Panel Pestaña 1: Quizzes y Calificaciones -->
      <div id="exp-panel-quizzes" class="space-y-4">
        <div class="p-4 rounded-xl bg-white dark:bg-[#0D0E12] border border-[#E2E8F0] dark:border-[#1E2028] space-y-2">
          <div class="flex items-center justify-between">
            <h4 class="text-xs font-extrabold text-[#0F172A] dark:text-white">Gráfica de Avance y Resultados Individuales</h4>
            <span class="text-[10px] font-mono text-slate-400">Última entrada: ${escapeHtml(rt.ultima_entrada || 'Sin registro')}</span>
          </div>
          <div class="h-44 w-full">
            <canvas id="chart-expediente-usuario-individual"></canvas>
          </div>
        </div>

        <div class="p-4 rounded-xl bg-white dark:bg-[#0D0E12] border border-[#E2E8F0] dark:border-[#1E2028] space-y-2 text-xs">
          <h4 class="font-extrabold text-[#0F172A] dark:text-white">Quizzes y Calificaciones (${quizzes.length})</h4>
          ${quizzes.length === 0 ? `<p class="text-slate-400">Sin quizzes entregados todavía.</p>` : `
            <div class="space-y-2">
              ${quizzes.map(q => `
                <div class="p-3 rounded-xl bg-slate-50 dark:bg-[#08080A] border border-[#E2E8F0] dark:border-[#1E2028] flex items-center justify-between gap-3 flex-wrap">
                  <div class="min-w-0">
                    <p class="font-bold text-[#0F172A] dark:text-white truncate">${escapeHtml(q.titulo_quiz || 'Quiz')}</p>
                    <p class="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                      ${q.fecha_entrega ? `Entregado: ${escapeHtml(q.fecha_entrega)}` : 'Registrado'}${q.max_intentos ? ` · Intentos: ${q.intentos_usados || 1}/${q.max_intentos}` : ''}
                    </p>
                  </div>
                  <div class="flex items-center gap-2 shrink-0">
                    <span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${q.aprobado ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-[#0B1712] dark:text-emerald-400 dark:border-[#1E3A2F]' : 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-[#1A1625] dark:text-purple-300 dark:border-[#3B2866]'}">
                      ${q.aprobado ? 'Aprobado' : 'En Revisión'}
                    </span>
                    <span class="font-mono font-extrabold text-sm ${q.aprobado ? 'text-emerald-700 dark:text-sky-400' : 'text-purple-700 dark:text-purple-400'}">${Math.round(Number(q.calificacion || 0))}%</span>
                  </div>
                </div>
              `).join('')}
            </div>
          `}
        </div>
      </div>

      <!-- Panel Pestaña 2: Historial y Sesión -->
      <div id="exp-panel-historial" class="hidden p-4 rounded-xl bg-white dark:bg-[#0D0E12] border border-[#E2E8F0] dark:border-[#1E2028] space-y-2 text-xs max-h-72 overflow-y-auto">
        <div class="flex items-center justify-between">
          <h4 class="font-extrabold text-[#0F172A] dark:text-white">Historial de Sesiones (${sesiones.length})</h4>
          <span class="text-[10px] font-mono text-slate-400">Última entrada: ${escapeHtml(rt.ultima_entrada || 'Sin registro')}</span>
        </div>
        ${sesiones.length === 0 ? `<p class="text-slate-400">Sin registros de sesión aún.</p>` : sesiones.map(s => `
          <div class="p-2.5 rounded-xl bg-slate-50 dark:bg-[#08080A] border border-[#E2E8F0] dark:border-[#1E2028]">
            <div class="flex justify-between font-mono text-[10px] text-slate-500 dark:text-slate-400">
              <span>${escapeHtml(s.tipo_evento || 'SESION')} · ${escapeHtml(s.estado || 'ACTIVA')}</span>
              <span>${s.duracion_minutos || 0} min</span>
            </div>
            <p class="font-semibold text-[#0F172A] dark:text-slate-100 mt-0.5">${escapeHtml(s.detalle || '')}</p>
            <p class="text-[10px] font-mono text-slate-400">Entrada: ${escapeHtml(s.hora_entrada || '')}${s.hora_salida ? ' | Salida: ' + escapeHtml(s.hora_salida) : ''}</p>
          </div>
        `).join('')}
      </div>

      <!-- 3. Apartado Desplegable "Certificados PDF por Módulo" Organizado por Colección -->
      <div class="p-4 rounded-xl bg-white dark:bg-[#0D0E12] border border-[#E2E8F0] dark:border-[#1E2028] space-y-3 text-xs">
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <h4 class="font-extrabold text-[#0F172A] dark:text-white flex items-center gap-2">
            <i data-lucide="file-check-2" class="w-4 h-4 text-sky-600 dark:text-sky-400"></i>
            <span>Certificados PDF por Módulo</span>
          </h4>
          <span class="text-[10px] text-slate-500 dark:text-slate-400 font-semibold">Haz clic en una colección para revisar y validar sus PDFs</span>
        </div>
        <div class="space-y-2">
          ${coleccionesPdfHtml}
        </div>
      </div>
    `;

    // Renderizar gráfica individual Chart.js (Colecciones + Quizzes)
    const canvasExp = document.getElementById('chart-expediente-usuario-individual');
    if (canvasExp && window.Chart) {
      if (_chartExpedienteUsuarioInstance) {
        try { _chartExpedienteUsuarioInstance.destroy(); } catch (_) {}
      }
      const esOscuro = (
        document.documentElement.getAttribute('data-theme') === 'dark' ||
        document.documentElement.classList.contains('dark')
      );
      const labelsGraf = [];
      const valuesGraf = [];
      const colorsGraf = [];
      coleccionesCerts.slice(0, 6).forEach(col => {
        const t = String(col.titulo || 'Colección');
        labelsGraf.push(t.length > 18 ? t.slice(0, 18) + '…' : t);
        valuesGraf.push(Math.round(col.porcentaje_avance || 0));
        colorsGraf.push('#0EA5E9');
      });
      quizzes.slice(0, 4).forEach(q => {
        const t = String(q.titulo_quiz || 'Quiz');
        labelsGraf.push('Quiz: ' + (t.length > 14 ? t.slice(0, 14) + '…' : t));
        valuesGraf.push(Math.round(q.calificacion || 0));
        colorsGraf.push('#8B5CF6');
      });
      if (labelsGraf.length === 0) {
        labelsGraf.push('Avance General', 'Quizzes');
        valuesGraf.push(promedioAvance, promedioQuizzes);
        colorsGraf.push('#0EA5E9', '#8B5CF6');
      }
      _chartExpedienteUsuarioInstance = new Chart(canvasExp.getContext('2d'), {
        type: 'bar',
        data: {
          labels: labelsGraf,
          datasets: [{
            label: 'Desempeño (%)',
            data: valuesGraf,
            backgroundColor: colorsGraf,
            borderRadius: 8,
            maxBarThickness: 38
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            y: {
              beginAtZero: true,
              max: 100,
              ticks: { color: esOscuro ? '#FFFFFF' : '#0F172A', font: { size: 11, weight: '600' }, callback: v => v + '%' },
              grid: { color: esOscuro ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)' }
            },
            x: {
              ticks: { color: esOscuro ? '#FFFFFF' : '#0F172A', font: { size: 11, weight: 'bold' } },
              grid: { display: false }
            }
          }
        }
      });
    }
    refrescarIconos();
  } catch (err) {
    cuerpo.innerHTML = `<div class="p-6 text-center text-rose-500 text-xs">${escapeHtml(err.message)}</div>`;
  }
}

async function manejarAccionAprendizGrupo(aprendizId, accion, mentorActualId) {
  if (!accion) return;
  if (accion === 'desvincular') {
    await desvincularAprendizGrupo(aprendizId);
  } else if (accion.startsWith('mover_')) {
    const nuevoMentorId = parseInt(accion.replace('mover_', ''));
    await reasignarAprendizGrupo(aprendizId, nuevoMentorId);
  }
}

async function reasignarAprendizGrupo(aprendizId, nuevoMentorId) {
  try {
    const res = await fetch(`${API_BASE}/api/superadmin/grupos/reasignar`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        aprendiz_id: parseInt(aprendizId),
        mentor_id: nuevoMentorId ? parseInt(nuevoMentorId) : null
      })
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.detail || 'Error al reasignar aprendiz');

    mostrarToast(json.mensaje || 'Asignación actualizada con éxito.', 'exito');
    await cargarDetalleGrupos(organizacionGruposId);
    if (typeof cargarJerarquiaVisual === 'function') cargarJerarquiaVisual();
  } catch (err) {
    mostrarToast(err.message, 'error');
  }
}

async function desvincularAprendizGrupo(aprendizId) {
  try {
    const res = await fetch(`${API_BASE}/api/superadmin/grupos/desvincular/${aprendizId}`, {
      method: 'PUT'
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.detail || 'Error al desvincular aprendiz');

    mostrarToast(json.mensaje || 'Aprendiz desvinculado a la bandeja sin mentor.', 'info');
    await cargarDetalleGrupos(organizacionGruposId);
    if (typeof cargarJerarquiaVisual === 'function') cargarJerarquiaVisual();
  } catch (err) {
    mostrarToast(err.message, 'error');
  }
}

async function ejecutarAutoRepartoGrupos(repartirTodos = false) {
  if (!organizacionGruposId) {
    mostrarToast('Por favor selecciona una institución primero.', 'advertencia');
    return;
  }

  const mensajeConfirm = repartirTodos 
    ? '¿Deseas reiniciar todas las asignaciones y repartir EQUITATIVAMENTE a TODOS los aprendices entre los mentores?'
    : '¿Deseas repartir equitativamente los aprendices pendientes (sin mentor) entre los mentores activos?';

  if (!confirm(mensajeConfirm)) return;

  const btnId = repartirTodos ? 'btn-rebalancear-todos' : 'btn-repartir-pendientes';
  const btn = document.getElementById(btnId);
  const textoOriginal = btn ? btn.innerHTML : '';
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = `<i data-lucide="loader-2" class="w-3.5 h-3.5 animate-spin"></i> Repartiendo...`;
    refrescarIconos();
  }

  try {
    const res = await fetch(`${API_BASE}/api/organizaciones/${organizacionGruposId}/auto-repartir?repartir_todos=${repartirTodos}`, {
      method: 'POST'
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.detail || 'Error al ejecutar reparto automático');

    mostrarToast(json.mensaje || 'Reparto realizado exitosamente.', 'exito');
    await cargarDetalleGrupos(organizacionGruposId);
    if (typeof cargarJerarquiaVisual === 'function') cargarJerarquiaVisual();
  } catch (err) {
    mostrarToast(err.message, 'error');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = textoOriginal;
      refrescarIconos();
    }
  }
}

function toggleSeleccionarTodosSinMentor(seleccionado) {
  const checks = document.querySelectorAll('.check-sin-mentor');
  checks.forEach(c => c.checked = seleccionado);
  actualizarConteoSeleccionadosLote();
}

function actualizarConteoSeleccionadosLote() {
  const checks = document.querySelectorAll('.check-sin-mentor:checked');
  const txt = document.getElementById('texto-seleccionados-lote');
  if (txt) {
    txt.innerText = `${checks.length} sel.`;
  }
}

async function ejecutarAsignacionLote() {
  const mentorId = document.getElementById('select-mentor-destino-lote')?.value;
  if (!mentorId) {
    mostrarToast('Selecciona un mentor destino para asignar los aprendices.', 'advertencia');
    return;
  }

  const checks = Array.from(document.querySelectorAll('.check-sin-mentor:checked'));
  const ids = checks.map(c => parseInt(c.value));
  if (ids.length === 0) {
    mostrarToast('Marca al menos un aprendiz de la lista para asignar.', 'advertencia');
    return;
  }

  try {
    const res = await fetch(`${API_BASE}/api/superadmin/grupos/asignar-lote`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mentor_id: parseInt(mentorId),
        aprendices_ids: ids
      })
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.detail || 'Error al asignar lote');

    mostrarToast(json.mensaje || 'Aprendices asignados exitosamente.', 'exito');
    await cargarDetalleGrupos(organizacionGruposId);
    if (typeof cargarJerarquiaVisual === 'function') cargarJerarquiaVisual();
  } catch (err) {
    mostrarToast(err.message, 'error');
  }
}

// =====================================================================
// CARGA DE APRENDICES POR EXCEL PARA UN MENTOR ESPECÍFICO
// =====================================================================
function abrirModalSubirExcelMentor(mentorId, mentorNombre, mentorCorreo) {
  if (currentUser && currentUser.rol !== 'Super Administrador' && currentUser.rol !== 'Administrador') {
    mostrarToast('Restricción de seguridad: La inserción y subida masiva de Excel queda reservada a los administradores.', 'advertencia');
    return;
  }
  const inputId = document.getElementById('input-subir-excel-mentor-id');
  const labelSub = document.getElementById('label-subir-excel-mentor-subtitulo');
  const inputArchivo = document.getElementById('input-archivo-excel-mentor');
  const labelArchivo = document.getElementById('label-archivo-excel-mentor-nombre');

  if (inputId) inputId.value = mentorId;
  if (labelSub) labelSub.innerText = `Mentor: ${mentorNombre} (${mentorCorreo})`;
  if (inputArchivo) inputArchivo.value = '';
  if (labelArchivo) {
    labelArchivo.innerText = 'Haz clic aquí para seleccionar el archivo Excel';
    labelArchivo.className = 'text-xs font-bold text-slate-700';
  }

  const modal = document.getElementById('modal-subir-excel-mentor');
  if (modal) modal.classList.remove('hidden');
  refrescarIconos();
}

function descargarPlantillaExcelMentorActual() {
  const mentorId = document.getElementById('input-subir-excel-mentor-id')?.value;
  if (!mentorId) {
    mostrarToast('No se ha detectado el mentor seleccionado.', 'advertencia');
    return;
  }
  window.location.href = `${API_BASE}/api/superadmin/mentores/${mentorId}/descargar-plantilla-excel`;
}

function actualizarInfoArchivoExcelMentor(input) {
  const labelArchivo = document.getElementById('label-archivo-excel-mentor-nombre');
  if (!labelArchivo) return;

  if (input.files && input.files[0]) {
    const file = input.files[0];
    const tamanoKb = (file.size / 1024).toFixed(1);
    labelArchivo.innerHTML = `<span class="text-emerald-700 font-bold">📄 ${escapeHtml(file.name)}</span> <span class="text-slate-400 font-normal">(${tamanoKb} KB)</span>`;
  } else {
    labelArchivo.innerText = 'Haz clic aquí para seleccionar el archivo Excel';
    labelArchivo.className = 'text-xs font-bold text-slate-700';
  }
}

async function ejecutarCargarAprendicesExcelMentor() {
  const mentorId = document.getElementById('input-subir-excel-mentor-id')?.value;
  if (!mentorId) {
    mostrarToast('No se identificó el mentor objetivo.', 'error');
    return;
  }

  const inputArchivo = document.getElementById('input-archivo-excel-mentor');
  if (!inputArchivo || !inputArchivo.files || inputArchivo.files.length === 0) {
    mostrarToast('Por favor selecciona un archivo Excel (.xlsx, .xls o .csv).', 'advertencia');
    return;
  }

  const btn = document.getElementById('btn-submit-excel-mentor');
  const textoOriginal = btn ? btn.innerHTML : '';
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = `<i data-lucide="loader-2" class="w-4 h-4 animate-spin"></i><span>Procesando archivo...</span>`;
    refrescarIconos();
  }

  try {
    const formData = new FormData();
    formData.append('archivo', inputArchivo.files[0]);

    const res = await fetch(`${API_BASE}/api/superadmin/mentores/${mentorId}/cargar-aprendices-excel`, {
      method: 'POST',
      body: formData
    });

    const json = await res.json();
    if (!res.ok) throw new Error(json.detail || 'Error al procesar el archivo Excel del mentor');

    cerrarModal('modal-subir-excel-mentor');
    mostrarToast(json.mensaje || 'Aprendices importados y asignados exitosamente.', 'exito');

    // Refrescar vistas
    if (organizacionGruposId) {
      await cargarDetalleGrupos(organizacionGruposId, parseInt(mentorId));
    }
    if (typeof cargarJerarquiaVisual === 'function') cargarJerarquiaVisual();
    if (typeof cargarHistorialIntegrantes === 'function') cargarHistorialIntegrantes();
  } catch (err) {
    console.error('Error cargando Excel para mentor:', err);
    mostrarToast(err.message, 'error');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = textoOriginal;
      refrescarIconos();
    }
  }
}

// =====================================================================
// INCORPORACIÓN MANUAL DE INTEGRANTES POR ORGANIZACIÓN (ESTUDIANTE/MENTOR/ADMIN)
// =====================================================================
let mentoresOrgManualCache = [];

async function abrirModalCrearIntegranteManual(orgId = null) {
  try {
    const selectOrg = document.getElementById('manual-usr-org');
    if (!selectOrg) return;

    if (!allOrganizations || allOrganizations.length === 0) {
      const resOrg = await fetch(`${API_BASE}/api/organizaciones/listar`);
      const jsonOrg = await resOrg.json();
      allOrganizations = jsonOrg.data || [];
    }

    if (allOrganizations.length === 0) {
      mostrarToast('No hay organizaciones creadas para vincular integrantes.', 'advertencia');
      return;
    }

    selectOrg.innerHTML = allOrganizations.map(o => 
      `<option value="${o.id}">🏛️ ${o.nombre} (${o.tipo_organizacion || 'Institución'})</option>`
    ).join('');

    const targetOrgId = orgId || (analiticaOrgActual?.organizacion?.id) || (currentUser?.organizacion_id) || allOrganizations[0].id;
    selectOrg.value = targetOrgId;

    const inpNombre = document.getElementById('manual-usr-nombre');
    const inpCorreo = document.getElementById('manual-usr-correo');
    const inpPwd = document.getElementById('manual-usr-password');
    if (inpNombre) inpNombre.value = '';
    if (inpCorreo) inpCorreo.value = '';
    if (inpPwd) {
      inpPwd.value = '123456';
      inpPwd.type = 'password';
    }

    const radioAprendiz = document.querySelector('input[name="manual-usr-rol"][value="Aprendiz"]');
    if (radioAprendiz) {
      radioAprendiz.checked = true;
      cambiarRolModalManual('Aprendiz');
    }

    await actualizarMentoresModalManual(targetOrgId);

    const modal = document.getElementById('modal-crear-integrante-manual');
    if (modal) modal.classList.remove('hidden');

    if (inpNombre) inpNombre.focus();
    refrescarIconos();
  } catch (err) {
    console.error('Error abriendo modal de nuevo integrante manual:', err);
    mostrarToast('No fue posible abrir el formulario de alta manual.', 'error');
  }
}

function cambiarRolModalManual(rol) {
  const contMentor = document.getElementById('contenedor-manual-mentor');
  if (contMentor) {
    if (rol === 'Aprendiz') {
      contMentor.classList.remove('hidden');
    } else {
      contMentor.classList.add('hidden');
    }
  }

  ['aprendiz', 'mentor', 'admin'].forEach(r => {
    const lbl = document.getElementById(`lbl-rol-${r}`);
    if (lbl) {
      lbl.className = "flex flex-col items-center p-2.5 rounded-xl border border-slate-200 bg-white cursor-pointer text-center transition-all hover:border-slate-300";
    }
  });

  if (rol === 'Aprendiz') {
    const lbl = document.getElementById('lbl-rol-aprendiz');
    if (lbl) lbl.className = "flex flex-col items-center p-2.5 rounded-xl border-2 border-cyan-500 bg-cyan-50/50 cursor-pointer text-center transition-all hover:bg-cyan-50";
  } else if (rol === 'Mentor') {
    const lbl = document.getElementById('lbl-rol-mentor');
    if (lbl) lbl.className = "flex flex-col items-center p-2.5 rounded-xl border-2 border-purple-500 bg-purple-50/50 cursor-pointer text-center transition-all hover:bg-purple-50";
  } else if (rol === 'Administrador') {
    const lbl = document.getElementById('lbl-rol-admin');
    if (lbl) lbl.className = "flex flex-col items-center p-2.5 rounded-xl border-2 border-amber-500 bg-amber-50/50 cursor-pointer text-center transition-all hover:bg-amber-50";
  }
}

async function actualizarMentoresModalManual(orgId) {
  const selectMentor = document.getElementById('manual-usr-mentor');
  if (!selectMentor || !orgId) return;

  selectMentor.innerHTML = '<option value="">Sin mentor asignado (General)</option>';

  try {
    const res = await fetch(`${API_BASE}/api/organizaciones/${orgId}/mentores`);
    const json = await res.json();
    const mentores = json.data || [];
    mentoresOrgManualCache = mentores;

    mentores.forEach(m => {
      const opt = document.createElement('option');
      opt.value = m.id;
      opt.innerText = `👨‍🏫 ${m.nombre} (${m.correo})`;
      selectMentor.appendChild(opt);
    });
  } catch (e) {
    console.warn('No se pudieron consultar los mentores de la organización:', e);
  }
}

async function ejecutarCrearIntegranteManual(event) {
  event.preventDefault();
  const orgId = parseInt(document.getElementById('manual-usr-org')?.value);
  const nombre = document.getElementById('manual-usr-nombre')?.value.trim();
  const correo = document.getElementById('manual-usr-correo')?.value.trim().toLowerCase();
  const rolRadio = document.querySelector('input[name="manual-usr-rol"]:checked');
  const rol = rolRadio ? rolRadio.value : 'Aprendiz';
  const mentorIdVal = document.getElementById('manual-usr-mentor')?.value;
  const mentorId = (rol === 'Aprendiz' && mentorIdVal) ? parseInt(mentorIdVal) : null;
  const password = document.getElementById('manual-usr-password')?.value.trim() || '123456';

  if (!orgId || !nombre || !correo) {
    mostrarToast('Por favor completa los campos obligatorios.', 'advertencia');
    return;
  }

  if (password.length < 6) {
    mostrarToast('La contraseña debe tener al menos 6 dígitos.', 'advertencia');
    return;
  }

  const btnSubmit = document.getElementById('btn-submit-crear-manual');
  if (btnSubmit) {
    btnSubmit.disabled = true;
    btnSubmit.innerHTML = `<i data-lucide="loader-2" class="w-4 h-4 animate-spin"></i><span>Guardando integrante...</span>`;
    refrescarIconos();
  }

  try {
    const res = await fetch(`${API_BASE}/api/superadmin/usuarios/crear-manual`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        organizacion_id: orgId,
        nombre,
        correo,
        rol,
        mentor_id: mentorId,
        password
      })
    });

    const json = await res.json();
    if (!res.ok) throw new Error(json.detail || 'Error al guardar integrante');

    mostrarToast(json.mensaje || `✓ Integrante guardado con éxito.`, 'exito');
    cerrarModal('modal-crear-integrante-manual');

    // Refrescar analítica de colecciones si estamos en la vista de métricas de esta organización
    if (typeof cargarAnaliticaPorOrganizacion === 'function') {
      const selectAnalitica = document.getElementById('select-analitica-org');
      if (selectAnalitica && parseInt(selectAnalitica.value) === orgId) {
        cargarAnaliticaPorOrganizacion(orgId);
      }
    }

    if (typeof cargarJerarquia3Columnas === 'function') {
      cargarJerarquia3Columnas();
    }

    if (typeof cargarHistorialIntegrantes === 'function') {
      cargarHistorialIntegrantes();
    }

    if (typeof cargarDatosAdminConvenio === 'function' && currentUser?.rol === 'Administrador') {
      cargarDatosAdminConvenio();
    }
  } catch (err) {
    mostrarToast(err.message, 'error');
  } finally {
    if (btnSubmit) {
      btnSubmit.disabled = false;
      btnSubmit.innerHTML = `<i data-lucide="check" class="w-4 h-4"></i><span>Guardar</span>`;
      refrescarIconos();
    }
  }
}

// =====================================================================
// CAMBIO DE CONTRASEÑA EN SESIÓN ACTIVA (PARA TODOS LOS USUARIOS)
// =====================================================================
function abrirModalCambiarPasswordInterno() {
  const act = document.getElementById('pwd-interno-actual');
  const n1 = document.getElementById('pwd-interno-nueva');
  const n2 = document.getElementById('pwd-interno-confirm');
  const msg = document.getElementById('msg-pwd-interno-match');

  if (act) { act.value = ''; act.type = 'password'; }
  if (n1) { n1.value = ''; n1.type = 'password'; }
  if (n2) { n2.value = ''; n2.type = 'password'; }
  if (msg) msg.classList.add('hidden');

  const modal = document.getElementById('modal-cambiar-password-interno');
  if (modal) modal.classList.remove('hidden');
  if (act) act.focus();
  refrescarIconos();
}

function validarCoincidenciaPasswordInterno() {
  const p1 = document.getElementById('pwd-interno-nueva')?.value || '';
  const p2 = document.getElementById('pwd-interno-confirm')?.value || '';
  const msg = document.getElementById('msg-pwd-interno-match');
  if (!msg) return;

  if (!p2) {
    msg.classList.add('hidden');
    return;
  }

  msg.classList.remove('hidden');
  if (p1 === p2) {
    msg.innerText = '✓ Las contraseñas coinciden';
    msg.className = 'text-[11px] font-semibold mt-1 text-emerald-600';
  } else {
    msg.innerText = '✕ Las contraseñas no coinciden';
    msg.className = 'text-[11px] font-semibold mt-1 text-rose-600';
  }
}

async function ejecutarCambiarPasswordInterno(event) {
  event.preventDefault();
  if (!currentUser || !currentUser.id) {
    mostrarToast('Debes tener una sesión activa para cambiar tu contraseña.', 'advertencia');
    return;
  }

  const pwdAct = document.getElementById('pwd-interno-actual')?.value.trim();
  const pwdNue = document.getElementById('pwd-interno-nueva')?.value.trim();
  const pwdConf = document.getElementById('pwd-interno-confirm')?.value.trim();

  if (!pwdAct || !pwdNue || !pwdConf) {
    mostrarToast('Por favor completa todos los campos de contraseña.', 'advertencia');
    return;
  }

  if (pwdNue.length < 6) {
    mostrarToast('La nueva contraseña debe tener al menos 6 caracteres o dígitos.', 'advertencia');
    return;
  }

  if (pwdNue !== pwdConf) {
    mostrarToast('Las contraseñas no coinciden. Por favor verifícalas.', 'error');
    return;
  }

  const btn = document.getElementById('btn-submit-pwd-interno');
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = `<i data-lucide="loader-2" class="w-4 h-4 animate-spin"></i><span>Actualizando clave...</span>`;
    refrescarIconos();
  }

  try {
    const res = await fetch(`${API_BASE}/api/auth/cambiar-contrasena-sesion`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        usuario_id: currentUser.id,
        password_actual: pwdAct,
        password_nueva: pwdNue
      })
    });

    const json = await res.json();
    if (!res.ok) throw new Error(json.detail || 'Error al actualizar contraseña');

    mostrarToast(json.mensaje || '¡Contraseña actualizada exitosamente!', 'exito');
    cerrarModal('modal-cambiar-password-interno');
  } catch (err) {
    mostrarToast(err.message, 'error');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = `<i data-lucide="check" class="w-4 h-4"></i><span>Guardar Nueva Clave</span>`;
      refrescarIconos();
    }
  }
}

// =====================================================================
// PESTAÑAS EN MÉTRICAS & RENDIMIENTO
// =====================================================================
function cambiarTabMetricas(tabId) {
  const tabs = ['rendimiento', 'aprendices', 'catalogo'];
  tabs.forEach(t => {
    const btn = document.getElementById(`tab-btn-metricas-${t}`);
    const content = document.getElementById(`tab-content-metricas-${t}`);
    if (btn) {
      if (t === tabId) {
        btn.className = 'px-4 py-2.5 text-xs font-bold border-b-2 border-cyan-600 text-cyan-700 flex items-center gap-2 transition-all';
      } else {
        btn.className = 'px-4 py-2.5 text-xs font-bold border-b-2 border-transparent text-slate-500 hover:text-slate-800 flex items-center gap-2 transition-all';
      }
    }
    if (content) {
      if (t === tabId) content.classList.remove('hidden');
      else content.classList.add('hidden');
    }
  });
  refrescarIconos();
}

// =====================================================================
// PESTAÑAS EN CONFIGURACIÓN & CUENTA
// =====================================================================
function cambiarTabConfiguracion(tabId) {
  // Vista unificada: siempre abre la pestaña principal de Configuración de Perfil
  tabId = 'cuenta';
  const tabsOcultas = ['personalizacion', 'conectividad', 'backups', 'papelera', 'powerbi'];

  const btnCuenta = document.getElementById('tab-btn-cfg-cuenta');
  const contCuenta = document.getElementById('tab-content-cfg-cuenta');
  if (btnCuenta) {
    btnCuenta.className = 'px-4 py-2.5 text-xs font-bold border-b-2 border-cyan-600 text-cyan-700 flex items-center gap-2 whitespace-nowrap transition-all cursor-pointer';
  }
  if (contCuenta) {
    contCuenta.classList.remove('hidden');
  }

  tabsOcultas.forEach(t => {
    const btn = document.getElementById(`tab-btn-cfg-${t}`);
    const content = document.getElementById(`tab-content-cfg-${t}`);
    if (btn) btn.classList.add('hidden');
    if (content) content.classList.add('hidden');
  });

  actualizarVisibilidadTemasSegunRol();
  refrescarIconos();
}

function cambiarSubTabPersonalizacion(subtab) {
  refrescarIconos();
}

function inicializarVistaConfiguraciones(subTabApertura = null) {
  if (!currentUser) return;

  const inNombre = document.getElementById('cfg-input-nombre');
  const inCorreo = document.getElementById('cfg-input-correo');
  const inRol = document.getElementById('cfg-input-rol');
  const inOrg = document.getElementById('cfg-input-organizacion');
  const dispNombre = document.getElementById('cfg-perfil-nombre-display');
  const dispCorreo = document.getElementById('cfg-perfil-correo-display');
  const dispRol = document.getElementById('cfg-perfil-rol-badge');
  const dispOrg = document.getElementById('cfg-perfil-org-display');
  const avatarPrev = document.getElementById('cfg-perfil-avatar-preview');

  if (inNombre) {
    inNombre.value = currentUser.nombre;
    inNombre.disabled = true;
    inNombre.readOnly = true;
  }
  if (inCorreo) {
    inCorreo.value = currentUser.correo;
    inCorreo.disabled = true;
    inCorreo.readOnly = true;
  }
  if (inRol) {
    inRol.value = currentUser.rol;
    inRol.disabled = true;
    inRol.readOnly = true;
  }

  const esSuperAdminCfg = currentUser.rol === 'Super Administrador';
  const orgNombre = esSuperAdminCfg
    ? 'Administración Global Multi-Tenant (Todas las Instituciones)'
    : sanitizarNombreInstitucionUI(currentUser.organizacion?.nombre || currentUser.organizacion_nombre || (allOrganizations.find(o => o.id === currentUser.organizacion_id)?.nombre), 'Institución Asignada');
  if (inOrg) {
    inOrg.value = orgNombre;
    inOrg.disabled = true;
    inOrg.readOnly = true;
  }
  if (dispOrg) {
    if (esSuperAdminCfg) {
      dispOrg.classList.add('hidden');
      dispOrg.innerText = '';
    } else {
      dispOrg.classList.remove('hidden');
      dispOrg.innerText = `🏛️ ${orgNombre}`;
    }
  }

  if (dispNombre) dispNombre.innerText = currentUser.nombre;
  if (dispCorreo) dispCorreo.innerText = currentUser.correo;
  if (dispRol) {
    dispRol.innerText = currentUser.rol;
    dispRol.className = 'badge-corp font-bold mt-2 inline-block ' + obtenerClaseBadgeRol(currentUser.rol);
  }

  const partes = (currentUser.nombre || 'Usuario').trim().split(/\s+/);
  const iniciales = partes.length >= 2 ? (partes[0][0] + partes[1][0]).toUpperCase() : (currentUser.nombre || 'US').substring(0, 2).toUpperCase();
  const fotoPerfilCfg = obtenerFotoPerfilPorTema(currentUser);
  renderizarAvatarUnificado(avatarPrev, iniciales, fotoPerfilCfg, 'cfg-perfil-avatar-iniciales');
  actualizarPreviewsDobleAvatarConfig();

  // Ocultar siempre Conectividad, Papelera, Power BI y pestañas extra
  const tabsOcultas = ['personalizacion', 'conectividad', 'backups', 'papelera', 'powerbi'];
  tabsOcultas.forEach(t => {
    const btn = document.getElementById(`tab-btn-cfg-${t}`);
    const content = document.getElementById(`tab-content-cfg-${t}`);
    if (btn) btn.classList.add('hidden');
    if (content) content.classList.add('hidden');
  });

  // Copia de seguridad de la institución: EXCLUSIVA para Administradores (oculta para Mentores y Aprendices)
  const seccionBackupAdmin = document.getElementById('seccion-backup-institucional-admin');
  const esAdmin = (currentUser.rol === 'Administrador' || currentUser.rol === 'Super Administrador');
  if (seccionBackupAdmin) {
    if (esAdmin) {
      seccionBackupAdmin.classList.remove('hidden');
    } else {
      seccionBackupAdmin.classList.add('hidden');
    }
  }

  cambiarTabConfiguracion('cuenta');
  refrescarIconos();
}

async function descargarCopiaSeguridadInstitucional() {
  if (!currentUser) return;
  const esAdmin = (currentUser.rol === 'Administrador' || currentUser.rol === 'Super Administrador');
  if (!esAdmin) {
    return mostrarToast('Solo los Administradores pueden descargar la copia de seguridad institucional.', 'advertencia');
  }

  const orgId = currentUser.organizacion_id || currentUser.organizacion?.id || (allOrganizations[0]?.id || null);
  if (!orgId) {
    return mostrarToast('No se identificó tu institución activa.', 'advertencia');
  }
  const btn = document.getElementById('btn-descargar-backup-institucion');
  const textoOriginal = btn ? btn.innerHTML : '';
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = `<i data-lucide="loader-2" class="w-4 h-4 animate-spin"></i><span>Generando Copia de Seguridad...</span>`;
    refrescarIconos();
  }

  try {
    const res = await fetch(`${API_BASE}/api/sistema/respaldos/exportar-excel?organizacion_id=${orgId}`, {
      method: 'POST'
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || 'Error al generar la copia de seguridad');

    mostrarToast(`✓ ${data.mensaje}`, 'exito');
    if (data.url_descarga) {
      const link = document.createElement('a');
      link.href = `${API_BASE}${data.url_descarga}`;
      link.download = data.backup?.archivo || 'backup_institucion.xlsx';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  } catch (err) {
    mostrarToast(err.message, 'error');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = textoOriginal;
      refrescarIconos();
    }
  }
}

function actualizarPreviewsDobleAvatarConfig() {
  if (!currentUser) return;
  const lightUrl = String(currentUser.avatar_light_url || '').trim();
  const darkUrl = String(currentUser.avatar_dark_url || '').trim();

  const thumbL = document.getElementById('cfg-avatar-light-thumb');
  const statusL = document.getElementById('cfg-avatar-light-status');
  if (thumbL) {
    thumbL.innerHTML = lightUrl
      ? `<img src="${lightUrl}" alt="Foto Modo Claro" class="w-full h-full object-cover rounded-full">`
      : `<i data-lucide="sun" class="w-4 h-4 text-[#08080A] dark:text-white"></i>`;
  }
  if (statusL) {
    statusL.innerText = lightUrl ? 'Cargada · Activa en Modo Claro' : (darkUrl ? 'Usando foto Oscuro como respaldo' : 'Opcional · Sin cargar');
  }

  const thumbD = document.getElementById('cfg-avatar-dark-thumb');
  const statusD = document.getElementById('cfg-avatar-dark-status');
  if (thumbD) {
    thumbD.innerHTML = darkUrl
      ? `<img src="${darkUrl}" alt="Foto Modo Oscuro" class="w-full h-full object-cover rounded-full">`
      : `<i data-lucide="moon" class="w-4 h-4 text-[#08080A] dark:text-white"></i>`;
  }
  if (statusD) {
    statusD.innerText = darkUrl ? 'Cargada · Activa en Modo Oscuro' : (lightUrl ? 'Usando foto Claro como respaldo' : 'Opcional · Sin cargar');
  }
}

async function procesarSubidaFotoPerfil(event, modo = 'light') {
  const archivo = event.target.files[0];
  if (!archivo) return;

  if (!archivo.type.startsWith('image/')) {
    mostrarToast('Por favor selecciona una imagen válida (JPG, PNG, WebP).', 'advertencia');
    return;
  }

  if (archivo.size > 3 * 1024 * 1024) {
    mostrarToast('La imagen debe pesar menos de 3 MB.', 'advertencia');
    return;
  }

  const modoFinal = (modo === 'dark') ? 'dark' : 'light';
  const reader = new FileReader();
  reader.onload = async function(e) {
    const dataUrl = e.target.result;
    try {
      const payload = {
        usuario_id: currentUser.id,
        foto_perfil: dataUrl,
        modo: modoFinal
      };
      if (modoFinal === 'dark') payload.avatar_dark_url = dataUrl;
      else payload.avatar_light_url = dataUrl;

      const res = await fetch(`${API_BASE}/api/usuarios/perfil/foto`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.detail || 'Error al guardar foto');

      currentUser.foto_perfil = json.foto_perfil ?? dataUrl;
      currentUser.avatar_light_url = json.avatar_light_url ?? (modoFinal === 'light' ? dataUrl : currentUser.avatar_light_url);
      currentUser.avatar_dark_url = json.avatar_dark_url ?? (modoFinal === 'dark' ? dataUrl : currentUser.avatar_dark_url);
      localStorage.setItem('edtech_usuario', JSON.stringify(currentUser));
      sessionStorage.setItem('edtech_usuario', JSON.stringify(currentUser));
      actualizarPerfilSidebar();
      inicializarVistaConfiguraciones();
      mostrarToast(`¡Foto de perfil (${modoFinal === 'dark' ? 'Modo Oscuro' : 'Modo Claro'}) guardada en Azure SQL!`, 'exito');
    } catch (err) {
      console.error(err);
      mostrarToast(err.message, 'error');
    } finally {
      if (event.target) event.target.value = '';
    }
  };
  reader.readAsDataURL(archivo);
}

async function eliminarFotoPerfil(modo = null) {
  const modoNorm = (modo === 'light' || modo === 'dark') ? modo : null;
  const tieneTarget = modoNorm === 'light'
    ? Boolean(currentUser.avatar_light_url)
    : (modoNorm === 'dark' ? Boolean(currentUser.avatar_dark_url) : Boolean(currentUser.foto_perfil || currentUser.avatar_light_url || currentUser.avatar_dark_url));

  if (!tieneTarget) {
    mostrarToast('No hay foto cargada para este modo.', 'info');
    return;
  }

  try {
    const qs = modoNorm ? `?modo=${modoNorm}` : '';
    const res = await fetch(`${API_BASE}/api/usuarios/perfil/foto/${currentUser.id}${qs}`, {
      method: 'DELETE'
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.detail || 'Error al eliminar foto');

    currentUser.foto_perfil = json.foto_perfil ?? null;
    currentUser.avatar_light_url = json.avatar_light_url ?? null;
    currentUser.avatar_dark_url = json.avatar_dark_url ?? null;
    localStorage.setItem('edtech_usuario', JSON.stringify(currentUser));
    sessionStorage.setItem('edtech_usuario', JSON.stringify(currentUser));
    actualizarPerfilSidebar();
    inicializarVistaConfiguraciones();
    mostrarToast('Foto de perfil eliminada y sincronizada en Azure SQL.', 'info');
  } catch (err) {
    console.error(err);
    mostrarToast(err.message, 'error');
  }
}

async function guardarCambioPasswordPerfil(event) {
  event.preventDefault();
  const pwdNueva = document.getElementById('cfg-input-pwd-nueva').value;
  const pwdConf = document.getElementById('cfg-input-pwd-conf').value;

  if (pwdNueva.length < 6) {
    mostrarToast('La nueva contraseña debe tener al menos 6 caracteres.', 'advertencia');
    return;
  }
  if (pwdNueva !== pwdConf) {
    mostrarToast('Las contraseñas no coinciden. Por favor verifica.', 'error');
    return;
  }

  try {
    const res = await fetch(`${API_BASE}/api/usuarios/perfil/contrasena`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        usuario_id: currentUser.id,
        password_nueva: pwdNueva
      })
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.detail || 'Error al actualizar contraseña');

    document.getElementById('cfg-input-pwd-nueva').value = '';
    document.getElementById('cfg-input-pwd-conf').value = '';
    mostrarToast(json.mensaje || '¡Contraseña actualizada con éxito!', 'exito');
  } catch (err) {
    console.error(err);
    mostrarToast(err.message, 'error');
  }
}

// =====================================================================
// COLORIMETRÍA INSTITUCIONAL
// =====================================================================
let orgSeleccionadaColorimetriaId = null;

async function cargarSelectorOrgsColorimetria() {
  const selectOrg = document.getElementById('select-color-org');
  const contenedor = document.getElementById('contenedor-select-color-org');
  if (!selectOrg) return;

  if (currentUser && currentUser.rol !== 'Super Administrador') {
    if (contenedor) contenedor.classList.add('hidden');
    orgSeleccionadaColorimetriaId = currentUser.organizacion_id;
    if (orgSeleccionadaColorimetriaId) {
      cargarColorimetriaOrg(orgSeleccionadaColorimetriaId);
    }
    return;
  }

  if (contenedor) contenedor.classList.remove('hidden');

  try {
    const res = await fetch(`${API_BASE}/api/organizaciones/listar`);
    const json = await res.json();
    const orgs = json.data || [];

    if (orgs.length === 0) {
      selectOrg.innerHTML = '<option value="">No hay organizaciones</option>';
      return;
    }

    const targetId = orgSeleccionadaColorimetriaId || orgs[0].id;
    selectOrg.innerHTML = orgs.map(o => 
      `<option value="${o.id}" ${o.id === targetId ? 'selected' : ''}>🏛️ ${o.nombre}</option>`
    ).join('');

    orgSeleccionadaColorimetriaId = targetId;
    cargarColorimetriaOrg(targetId);
  } catch (err) {
    console.error(err);
  }
}

async function cargarColorimetriaOrg(orgId) {
  if (!orgId) return;
  orgSeleccionadaColorimetriaId = parseInt(orgId);

  try {
    const res = await fetch(`${API_BASE}/api/organizaciones/${orgSeleccionadaColorimetriaId}/colores`);
    const json = await res.json();
    if (!res.ok) throw new Error(json.detail || 'Error al cargar colores');

    const data = json.data || {};
    const p = data.color_primario || '#0a192f';
    const s = data.color_secundario || '#0f273f';
    const a = data.color_acento || '#00b4d8';
    const personalizado = Boolean(data.color_personalizado);

    const pickP = document.getElementById('picker-color-primario');
    const hexP = document.getElementById('hex-color-primario');
    const pickS = document.getElementById('picker-color-secundario');
    const hexS = document.getElementById('hex-color-secundario');
    const pickA = document.getElementById('picker-color-acento');
    const hexA = document.getElementById('hex-color-acento');

    if (pickP) pickP.value = p;
    if (hexP) hexP.value = p;
    if (pickS) pickS.value = s;
    if (hexS) hexS.value = s;
    if (pickA) pickA.value = a;
    if (hexA) hexA.value = a;

    actualizarPreviewColorimetria(p, s, a, personalizado, data.nombre);
    cargarTemasGuardadosOrg(orgSeleccionadaColorimetriaId);
  } catch (err) {
    console.error(err);
  }
}

function seleccionarPresetColor(p, s, a, personalizado) {
  const pickP = document.getElementById('picker-color-primario');
  const hexP = document.getElementById('hex-color-primario');
  const pickS = document.getElementById('picker-color-secundario');
  const hexS = document.getElementById('hex-color-secundario');
  const pickA = document.getElementById('picker-color-acento');
  const hexA = document.getElementById('hex-color-acento');

  if (pickP) pickP.value = p;
  if (hexP) hexP.value = p;
  if (pickS) pickS.value = s;
  if (hexS) hexS.value = s;
  if (pickA) pickA.value = a;
  if (hexA) hexA.value = a;

  actualizarPreviewColorimetria(p, s, a, personalizado);
}

function actualizarHexColor(tipo) {
  const picker = document.getElementById(`picker-color-${tipo}`);
  const hex = document.getElementById(`hex-color-${tipo}`);
  if (picker && hex) hex.value = picker.value.toUpperCase();
  actualizarPreviewDesdeInputs();
}

function actualizarPickerColor(tipo) {
  const picker = document.getElementById(`picker-color-${tipo}`);
  const hex = document.getElementById(`hex-color-${tipo}`);
  if (picker && hex && /^#[0-9A-Fa-f]{6}$/.test(hex.value.trim())) {
    picker.value = hex.value.trim();
    actualizarPreviewDesdeInputs();
  }
}

function actualizarPreviewDesdeInputs() {
  const p = document.getElementById('hex-color-primario')?.value || '#0a192f';
  const s = document.getElementById('hex-color-secundario')?.value || '#0f273f';
  const a = document.getElementById('hex-color-acento')?.value || '#00b4d8';
  actualizarPreviewColorimetria(p, s, a, true);
}

function actualizarPreviewColorimetria(p, s, a, personalizado, nombreOrg) {
  const box = document.getElementById('preview-box');
  const icon = document.getElementById('preview-box-icon');
  const btn = document.getElementById('preview-box-btn');
  const title = document.getElementById('preview-box-title');
  const status = document.getElementById('preview-badge-status');

  if (box) box.style.backgroundColor = p;
  if (icon) {
    icon.style.backgroundColor = s;
    icon.style.color = a;
  }
  if (btn) {
    btn.style.backgroundColor = a;
    btn.style.color = '#ffffff';
  }
  if (title && nombreOrg) title.innerText = nombreOrg;
  if (status) {
    if (personalizado) {
      status.innerText = 'Personalizado';
      status.className = 'px-2 py-0.5 rounded text-[10px] font-bold bg-cyan-100 text-cyan-800';
    } else {
      status.innerText = 'Predeterminado';
      status.className = 'px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700';
    }
  }
}

async function guardarColoresOrg() {
  const orgId = orgSeleccionadaColorimetriaId || (currentUser?.organizacion_id) || (currentUser?.organizacion?.id);
  if (!orgId) {
    mostrarToast('Selecciona una organización para guardar sus colores.', 'error');
    return;
  }

  const p = document.getElementById('hex-color-primario')?.value.trim() || '#0a192f';
  const s = document.getElementById('hex-color-secundario')?.value.trim() || '#0f273f';
  const a = document.getElementById('hex-color-acento')?.value.trim() || '#00b4d8';

  try {
    const res = await fetch(`${API_BASE}/api/organizaciones/${orgId}/colores`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        color_primario: p,
        color_secundario: s,
        color_acento: a,
        color_personalizado: true
      })
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.detail || 'Error guardando colores');

    if (currentUser) {
      if (!currentUser.organizacion) currentUser.organizacion = {};
      currentUser.organizacion.color_primario = p;
      currentUser.organizacion.color_secundario = s;
      currentUser.organizacion.color_acento = a;
      currentUser.organizacion.color_personalizado = 1;
      currentUser.org_color_primario = p;
      currentUser.org_color_secundario = s;
      currentUser.org_color_acento = a;
      currentUser.org_color_personalizado = 1;
      localStorage.setItem('edtech_usuario', JSON.stringify(currentUser));
      sessionStorage.setItem('edtech_usuario', JSON.stringify(currentUser));
    }

    aplicarColoresInstitucion({ color_primario: p, color_secundario: s, color_acento: a, color_personalizado: 1 });
    actualizarPreviewColorimetria(p, s, a, true);

    const actual = localStorage.getItem('edtech_tema_visual');
    if (actual === 'institucional') {
      seleccionarTemaVisual('institucional');
    }

    mostrarToast('✅ ¡Colores institucionales aplicados y publicados con éxito!', 'exito');
  } catch (err) {
    console.error(err);
    mostrarToast(err.message, 'error');
  }
}

async function restablecerColoresOrg() {
  const orgId = orgSeleccionadaColorimetriaId || (currentUser?.organizacion_id) || (currentUser?.organizacion?.id);
  if (!orgId) return;

  try {
    const res = await fetch(`${API_BASE}/api/organizaciones/${orgId}/colores/restablecer`, {
      method: 'POST'
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.detail || 'Error restableciendo colores');

    seleccionarPresetColor('#0a192f', '#0f273f', '#00b4d8', false);

    if (currentUser) {
      if (!currentUser.organizacion) currentUser.organizacion = {};
      currentUser.organizacion.color_primario = '#0a192f';
      currentUser.organizacion.color_secundario = '#0f273f';
      currentUser.organizacion.color_acento = '#00b4d8';
      currentUser.organizacion.color_personalizado = 0;
      currentUser.org_color_primario = '#0a192f';
      currentUser.org_color_secundario = '#0f273f';
      currentUser.org_color_acento = '#00b4d8';
      currentUser.org_color_personalizado = 0;
      localStorage.setItem('edtech_usuario', JSON.stringify(currentUser));
      sessionStorage.setItem('edtech_usuario', JSON.stringify(currentUser));
    }

    aplicarColoresInstitucion({ color_primario: '#0a192f', color_secundario: '#0f273f', color_acento: '#00b4d8', color_personalizado: 0 });
    actualizarPreviewColorimetria('#0a192f', '#0f273f', '#00b4d8', false);

    const actual = localStorage.getItem('edtech_tema_visual');
    if (actual === 'institucional') {
      seleccionarTemaVisual('institucional');
    }

    mostrarToast('Diseño institucional restablecido a valores oficiales.', 'info');
  } catch (err) {
    console.error(err);
    mostrarToast(err.message, 'error');
  }
}

function aplicarColoresInstitucion(org) {
  if (!org) return;
  // Conservar el negro mate del Modo Oscuro y el blanco puro del Modo Claro sin sobrescribir el sidebar
  const modoActual = localStorage.getItem('edtech_tema_visual') || 'claro';
  if (modoActual === 'oscuro' || modoActual === 'claro') {
    document.documentElement.style.removeProperty('--navy-sidebar');
    document.documentElement.style.removeProperty('--navy-hover');
    return;
  }
  const p = org.color_primario || '#0a192f';
  const s = org.color_secundario || '#0f273f';
  const a = org.color_acento || '#00b4d8';

  document.documentElement.style.setProperty('--navy-sidebar', p);
  document.documentElement.style.setProperty('--navy-hover', s);
  document.documentElement.style.setProperty('--cyan-accent', a);
}

// =====================================================================
// CONECTIVIDAD & ESTADO DEL SISTEMA
// =====================================================================
async function cargarDatosConectividadConfiguracion() {
  try {
    const res = await fetch(`${API_BASE}/api/estado-servidor`);
    const json = await res.json();

    const tLocal = document.getElementById('cfg-url-local-text');
    const tRed = document.getElementById('cfg-url-red-text');
    const tInternet = document.getElementById('cfg-url-internet-text');
    const linkAbrir = document.getElementById('cfg-link-abrir-internet');

    if (tLocal) tLocal.innerText = json.url_local || window.location.origin;
    if (tRed) tRed.innerText = json.url_red || '--';
    if (tInternet) tInternet.innerText = json.url_internet || 'Conectando túnel seguro...';
    if (linkAbrir && json.url_internet && json.url_internet.startsWith('http')) {
      linkAbrir.href = json.url_internet;
      linkAbrir.classList.remove('pointer-events-none', 'opacity-50');
    }
  } catch (err) {
    console.error(err);
  }
}

// =====================================================================
// COPIAS DE SEGURIDAD (RESPALDOS EN MEMORIA Y MOTOR DE BASE DE DATOS)
// =====================================================================
async function crearCopiaSeguridadManual() {
  mostrarToast('Generando copia de seguridad de la base de datos...', 'info');
  try {
    const res = await fetch(`${API_BASE}/api/sistema/respaldos/crear`, {
      method: 'POST'
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.detail || 'Error creando respaldo');

    mostrarToast(json.mensaje || '¡Copia de seguridad generada con éxito!', 'exito');
    cargarHistorialBackups();
  } catch (err) {
    console.error(err);
    mostrarToast(err.message, 'error');
  }
}

async function cargarHistorialBackups() {
  const tbody = document.getElementById('tabla-backups-body');
  if (!tbody) return;

  try {
    const res = await fetch(`${API_BASE}/api/sistema/respaldos/listar`);
    const json = await res.json();
    const backups = json.data || [];

    if (backups.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5" class="p-6 text-center text-slate-400 text-xs">No hay copias de seguridad guardadas aún. Haz clic en "Generar Copia de Seguridad Ahora".</td></tr>';
      return;
    }

    tbody.innerHTML = backups.map(b => `
      <tr class="hover:bg-slate-50 transition-colors">
        <td class="py-2.5 px-3">
          <div class="flex items-center gap-2">
            <i data-lucide="${b.archivo.endsWith('.xlsx') ? 'file-spreadsheet' : 'database'}" class="w-4 h-4 ${b.archivo.endsWith('.xlsx') ? 'text-emerald-600' : 'text-cyan-600'} shrink-0"></i>
            <span class="font-mono text-xs font-bold text-slate-800">${b.archivo}</span>
          </div>
        </td>
        <td class="py-2.5 px-3 text-xs text-slate-600 font-mono">${b.fecha}</td>
        <td class="py-2.5 px-3">
          ${b.archivo.endsWith('.xlsx')
            ? '<span class="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">📊 Excel con Gráficos</span>'
            : `<span class="px-2 py-0.5 rounded text-[10px] font-bold bg-purple-50 text-purple-700 border border-purple-200">${b.mes}</span>`
          }
        </td>
        <td class="py-2.5 px-3 text-xs font-bold text-slate-700">${b.tamano}</td>
        <td class="py-2.5 px-3 text-right">
          <a href="${API_BASE}/api/sistema/respaldos/descargar/${b.archivo}" class="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1 transition-all shadow-2xs" download title="Descargar archivo">
            <i data-lucide="download" class="w-3.5 h-3.5"></i>
            <span>Descargar Excel</span>
          </a>
        </td>
      </tr>
    `).join('');
    refrescarIconos();
  } catch (err) {
    console.error(err);
    tbody.innerHTML = '<tr><td colspan="5" class="p-6 text-center text-rose-500 text-xs">Error al cargar copias de seguridad.</td></tr>';
  }
}

// =====================================================================
// PAPELERA DE INTEGRANTES & RECUPERACIÓN SEGURA
// =====================================================================
async function cargarPapeleraUsuarios() {
  const tbody = document.getElementById('tabla-papelera-body');
  if (!tbody) return;

  try {
    const orgId = (currentUser?.rol !== 'Super Administrador') ? currentUser?.organizacion_id : null;
    const url = orgId ? `${API_BASE}/api/papelera/usuarios?organizacion_id=${orgId}` : `${API_BASE}/api/papelera/usuarios`;

    const res = await fetch(url);
    const json = await res.json();
    const items = json.data || [];

    if (items.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5" class="p-8 text-center text-slate-400 text-xs">La papelera está vacía. No hay integrantes eliminados pendientes de recuperación.</td></tr>';
      return;
    }

    tbody.innerHTML = items.map(p => `
      <tr class="hover:bg-slate-50 transition-colors">
        <td class="py-2.5 px-3">
          <strong class="text-xs text-[#0a192f] block font-bold">${p.nombre}</strong>
          <span class="text-[11px] text-slate-400 font-mono">${p.correo}</span>
        </td>
        <td class="py-2.5 px-3">
          <span class="badge-corp ${obtenerClaseBadgeRol(p.rol)} font-bold text-[10px]">${p.rol}</span>
        </td>
        <td class="py-2.5 px-3 text-xs text-slate-600 font-semibold">${p.organizacion_nombre || 'Sin Organización'}</td>
        <td class="py-2.5 px-3 text-xs font-mono text-slate-500">${p.fecha_eliminacion || '--'}</td>
        <td class="py-2.5 px-3 text-right whitespace-nowrap space-x-1.5">
          <button onclick="restaurarUsuarioPapelera(${p.id}, '${escapeHtml(p.nombre)}')" class="px-2.5 py-1 rounded-lg bg-cyan-50 hover:bg-cyan-100 text-cyan-800 border border-cyan-200 text-xs font-bold inline-flex items-center gap-1 transition-all" title="Restaurar este integrante a la institución con su avance previo">
            <i data-lucide="rotate-ccw" class="w-3 h-3 text-cyan-600"></i>
            <span>Restaurar</span>
          </button>
          <button onclick="purgarUsuarioPapelera(${p.id}, '${escapeHtml(p.nombre)}')" class="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold inline-flex items-center gap-1 transition-all" title="Eliminar definitivamente sin posibilidad de recuperación">
            <i data-lucide="trash-2" class="w-3 h-3"></i>
            <span>Purgar</span>
          </button>
        </td>
      </tr>
    `).join('');
    refrescarIconos();
  } catch (err) {
    console.error(err);
    tbody.innerHTML = '<tr><td colspan="5" class="p-6 text-center text-rose-500 text-xs">Error cargando papelera.</td></tr>';
  }
}

async function restaurarUsuarioPapelera(papeleraId, nombre) {
  if (!confirm(`¿Deseas restaurar a '${nombre}'? El usuario recuperará su acceso y todo su avance previo en los cursos.`)) return;

  try {
    const res = await fetch(`${API_BASE}/api/papelera/usuarios/restaurar/${papeleraId}`, {
      method: 'POST'
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.detail || 'Error restaurando integrante');

    mostrarToast(json.mensaje || `¡'${nombre}' ha sido restaurado exitosamente!`, 'exito');
    cargarPapeleraUsuarios();
    if (typeof cargarJerarquia3Columnas === 'function') cargarJerarquia3Columnas();
    if (typeof cargarVistaAdminConvenio === 'function') cargarVistaAdminConvenio();
    if (typeof cargarAnaliticaPorOrganizacion === 'function') cargarAnaliticaPorOrganizacion();
  } catch (err) {
    console.error(err);
    mostrarToast(err.message, 'error');
  }
}

async function purgarUsuarioPapelera(papeleraId, nombre) {
  if (!confirm(`¿Eliminar definitivamente a '${nombre}'? Esta acción es irreversible.`)) return;

  try {
    const res = await fetch(`${API_BASE}/api/papelera/usuarios/purgar/${papeleraId}`, {
      method: 'DELETE'
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.detail || 'Error purgando registro');

    mostrarToast(`'${nombre}' eliminado definitivamente.`, 'info');
    cargarPapeleraUsuarios();
  } catch (err) {
    console.error(err);
    mostrarToast(err.message, 'error');
  }
}

async function vaciarTodaPapelera() {
  if (!confirm('¿Estás seguro de vaciar toda la papelera? Todos los integrantes eliminados se borrarán de forma irreversible.')) return;

  try {
    const orgId = (currentUser?.rol !== 'Super Administrador') ? currentUser?.organizacion_id : null;
    const url = orgId ? `${API_BASE}/api/papelera/usuarios/vaciar?organizacion_id=${orgId}` : `${API_BASE}/api/papelera/usuarios/vaciar`;
    const res = await fetch(url, { method: 'DELETE' });
    const json = await res.json();
    if (!res.ok) throw new Error(json.detail || 'Error vaciando papelera');

    mostrarToast('Papelera vaciada correctamente.', 'info');
    cargarPapeleraUsuarios();
  } catch (err) {
    console.error(err);
    mostrarToast(err.message, 'error');
  }
}

// =====================================================================
// TEMAS PERSONALIZADOS POR ORGANIZACIÓN (SIN LÍMITES)
// =====================================================================
async function cargarTemasGuardadosOrg(orgId) {
  const targetId = orgId || orgSeleccionadaColorimetriaId || currentUser?.organizacion_id;
  const grid = document.getElementById('grid-temas-guardados');
  if (!grid || !targetId) return;

  try {
    const res = await fetch(`${API_BASE}/api/organizaciones/${targetId}/temas`);
    const json = await res.json();
    const temas = json.data || [];

    if (temas.length === 0) {
      grid.innerHTML = `
        <div class="col-span-full p-6 text-center text-slate-400 text-xs border border-dashed border-slate-200 rounded-xl bg-slate-50/50">
          <i data-lucide="palette" class="w-6 h-6 mx-auto mb-2 text-slate-300"></i>
          <p class="font-bold text-slate-600">Aún no hay temas personalizados guardados para esta institución.</p>
          <p class="text-[11px] text-slate-400 mt-0.5">Puedes crear combinaciones para diferentes temporadas del año y guardarlas arriba.</p>
        </div>
      `;
      refrescarIconos();
      return;
    }

    grid.innerHTML = temas.map(t => `
      <div class="p-4 rounded-xl border border-slate-200 bg-white shadow-2xs hover:shadow-md transition-all space-y-3 ${t.activo ? 'ring-2 ring-cyan-500 border-cyan-400' : ''}">
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-2">
            <span class="w-3 h-3 rounded-full shrink-0" style="background-color: ${t.color_acento};"></span>
            <strong class="text-xs font-bold text-slate-800 truncate max-w-[130px]">${escapeHtml(t.nombre)}</strong>
          </div>
          ${t.activo ? '<span class="px-2 py-0.5 rounded text-[10px] font-bold bg-cyan-100 text-cyan-800">Activo</span>' : ''}
        </div>

        <div class="flex items-center gap-1.5 h-6 rounded-lg overflow-hidden border border-slate-200">
          <div class="h-full flex-1" style="background-color: ${t.color_primario};" title="Primario: ${t.color_primario}"></div>
          <div class="h-full flex-1" style="background-color: ${t.color_secundario};" title="Secundario: ${t.color_secundario}"></div>
          <div class="h-full flex-1" style="background-color: ${t.color_acento};" title="Acento: ${t.color_acento}"></div>
        </div>

        <div class="flex items-center justify-between gap-1.5 pt-1">
          <button type="button" onclick="aplicarTemaGuardado(${t.id}, '${t.color_primario}', '${t.color_secundario}', '${t.color_acento}', '${escapeHtml(t.nombre)}')" class="flex-1 py-1 px-2 rounded-lg bg-slate-900 hover:bg-black text-white text-[11px] font-bold transition-all flex items-center justify-center gap-1">
            <i data-lucide="check" class="w-3 h-3 text-cyan-400"></i>
            <span>Usar</span>
          </button>
          <button type="button" onclick="seleccionarPresetColor('${t.color_primario}', '${t.color_secundario}', '${t.color_acento}', true)" class="p-1 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-600 text-[11px]" title="Cargar en editor para modificar">
            <i data-lucide="edit-3" class="w-3 h-3"></i>
          </button>
          <button type="button" onclick="eliminarTemaGuardado(${t.id}, '${escapeHtml(t.nombre)}')" class="p-1 rounded-lg border border-rose-200 hover:bg-rose-50 text-rose-600 text-[11px]" title="Eliminar tema">
            <i data-lucide="trash-2" class="w-3 h-3"></i>
          </button>
        </div>
      </div>
    `).join('');
    refrescarIconos();
  } catch (err) {
    console.error('Error cargando temas:', err);
    grid.innerHTML = '<div class="col-span-full p-4 text-center text-rose-500 text-xs">Error cargando temas.</div>';
  }
}

async function guardarNuevoTemaPersonalizado() {
  const orgId = orgSeleccionadaColorimetriaId || currentUser?.organizacion_id;
  if (!orgId) {
    mostrarToast('Selecciona una organización para guardar el tema.', 'error');
    return;
  }

  const inNombre = document.getElementById('input-nombre-nuevo-tema');
  const nombre = inNombre?.value.trim() || `Tema ${new Date().toLocaleDateString('es-CO')}`;
  const p = document.getElementById('hex-color-primario')?.value.trim() || '#0a192f';
  const s = document.getElementById('hex-color-secundario')?.value.trim() || '#0f273f';
  const a = document.getElementById('hex-color-acento')?.value.trim() || '#06b6d4';

  try {
    const res = await fetch(`${API_BASE}/api/organizaciones/${orgId}/temas`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nombre: nombre,
        color_primario: p,
        color_secundario: s,
        color_acento: a,
        temporada: nombre
      })
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.detail || 'Error guardando tema');

    mostrarToast(`¡Tema '${nombre}' guardado exitosamente en tu colección!`, 'exito');
    if (inNombre) inNombre.value = '';
    cargarTemasGuardadosOrg(orgId);
  } catch (err) {
    console.error(err);
    mostrarToast(err.message, 'error');
  }
}

async function aplicarTemaGuardado(temaId, p, s, a, nombre) {
  const orgId = orgSeleccionadaColorimetriaId || currentUser?.organizacion_id;
  if (!orgId) return;

  try {
    const res = await fetch(`${API_BASE}/api/organizaciones/${orgId}/temas/${temaId}/aplicar`, {
      method: 'POST'
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.detail || 'Error aplicando tema');

    seleccionarPresetColor(p, s, a, true);
    aplicarColoresInstitucion({ color_primario: p, color_secundario: s, color_acento: a, color_personalizado: 1 });
    mostrarToast(`¡Tema '${nombre}' activado para la institución!`, 'exito');
    cargarTemasGuardadosOrg(orgId);
  } catch (err) {
    console.error(err);
    mostrarToast(err.message, 'error');
  }
}

async function eliminarTemaGuardado(temaId, nombre) {
  const orgId = orgSeleccionadaColorimetriaId || currentUser?.organizacion_id;
  if (!orgId) return;
  if (!confirm(`¿Deseas eliminar el tema '${nombre}' de tu colección?`)) return;

  try {
    const res = await fetch(`${API_BASE}/api/organizaciones/${orgId}/temas/${temaId}`, {
      method: 'DELETE'
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.detail || 'Error eliminando tema');

    mostrarToast(`Tema '${nombre}' eliminado.`, 'info');
    cargarTemasGuardadosOrg(orgId);
  } catch (err) {
    console.error(err);
    mostrarToast(err.message, 'error');
  }
}

// =====================================================================
// EXPORTACIÓN DE COPIA EN EXCEL CON GRÁFICAS NATIVAS
// =====================================================================
async function generarBackupExcelConGraficos() {
  mostrarToast('📊 Generando copia completa en Excel con gráficos nativos...', 'info');

  try {
    const res = await fetch(`${API_BASE}/api/sistema/respaldos/exportar-excel`, {
      method: 'POST'
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.detail || 'Error al exportar Excel');

    mostrarToast(`¡Archivo '${json.archivo}' generado con éxito! Iniciando descarga...`, 'exito');

    const link = document.createElement('a');
    link.href = `${API_BASE}${json.url_descarga}`;
    link.download = json.archivo;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    cargarHistorialBackups();
  } catch (err) {
    console.error(err);
    mostrarToast(err.message, 'error');
  }
}

// =====================================================================
// ESTADO DE COLECCIONES (ASIGNADAS Y DISPONIBLES POR ASIGNAR)
// =====================================================================
async function cargarColeccionesEstadoOrganizacion(orgId) {
  if (!orgId) return;
  const gridAsig = document.getElementById('grid-org-colecciones-analitica');
  const gridDisp = document.getElementById('grid-org-colecciones-disponibles-analitica');
  const badgeDisp = document.getElementById('badge-org-total-disponibles');
  const badgeTotal = document.getElementById('badge-org-total-col');

  try {
    const res = await fetch(`${API_BASE}/api/organizaciones/${orgId}/colecciones-estado`);
    const json = await res.json();
    if (!res.ok) return;

    const asignadas = json.asignadas || [];
    const disponibles = json.disponibles || [];

    if (badgeTotal) badgeTotal.innerText = `${asignadas.length} asignadas`;
    if (badgeDisp) badgeDisp.innerText = `${disponibles.length} disponibles`;

    // Renderizar Asignadas
    if (gridAsig) {
      if (asignadas.length === 0) {
        gridAsig.innerHTML = `
          <div class="col-span-full p-6 text-center bg-white border border-slate-200 rounded-xl">
            <span class="text-2xl mb-1 block">📦</span>
            <h4 class="text-xs font-bold text-slate-700 dark:text-white">Esta institución no tiene colecciones asignadas aún</h4>
            <p class="text-[11px] text-slate-400 mt-1">Cuando se asignen colecciones a esta institución, aquí aparecerán sus métricas y resultados reales.</p>
          </div>
        `;
      } else {
        gridAsig.innerHTML = asignadas.map(c => `
          <div class="p-4 rounded-xl border border-slate-200 bg-white shadow-2xs space-y-3 hover:shadow-md transition-all">
            <div class="flex items-start justify-between gap-2">
              <div>
                <span class="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 inline-block mb-1">
                  ✓ Asignada · ${escapeHtml(c.etiqueta_destino || (c.rol_destino === 'Mentor' ? 'Para Mentores' : (c.rol_destino === 'Aprendiz' ? 'Para Aprendices' : 'Para Todos')))}
                </span>
                <h5 class="text-xs font-bold text-slate-800 dark:text-white leading-snug">${escapeHtml(c.titulo)}</h5>
                <span class="text-[10px] text-slate-400 font-medium block">📅 Enviada: ${escapeHtml(c.fecha_asignacion || '--')}</span>
                ${c.mensaje_superadmin ? `<p class="text-[10px] text-amber-800 dark:text-cyan-300 bg-amber-50 dark:bg-slate-800 px-2 py-1 rounded mt-1 border border-amber-200 dark:border-cyan-800">💬 ${escapeHtml(c.mensaje_superadmin)}</p>` : ''}
              </div>
              <span class="px-2 py-0.5 rounded text-[10px] font-bold bg-cyan-50 text-cyan-800 border border-cyan-200 shrink-0">
                ${c.total_modulos} Módulos
              </span>
            </div>

            <div class="space-y-1.5 pt-1">
              <div class="flex justify-between text-[11px] font-semibold text-slate-600">
                <span>Avance Promedio:</span>
                <span class="text-cyan-700 font-bold">${c.avance_promedio || 0}%</span>
              </div>
              <div class="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                <div class="bg-cyan-600 h-2 rounded-full transition-all" style="width: ${Math.min(100, Math.max(0, c.avance_promedio || 0))}%"></div>
              </div>
              <div class="flex justify-between text-[10px] text-slate-400">
                <span>${c.total_estudiantes_cursando || 0} aprendices cursando</span>
                <span>${c.rol_destino || 'General'}</span>
              </div>
            </div>

            ${c.enlace_url ? `
              <div class="pt-1">
                <a href="${c.enlace_url}" target="_blank" rel="noopener noreferrer" class="w-full py-1.5 px-2.5 rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-700 text-center text-[11px] font-bold border border-slate-200 flex items-center justify-center gap-1.5 transition-colors">
                  <i data-lucide="external-link" class="w-3 h-3 text-cyan-600"></i>
                  <span>Ver Contenido Oficial</span>
                </a>
              </div>
            ` : ''}
          </div>
        `).join('');
      }
    }

    // Renderizar Disponibles por Asignar
    if (gridDisp) {
      if (disponibles.length === 0) {
        gridDisp.innerHTML = `
          <div class="col-span-full p-6 text-center bg-white border border-slate-200 rounded-xl">
            <span class="text-2xl mb-1 block">🎉</span>
            <h4 class="text-xs font-bold text-slate-700">¡Todas las colecciones de la plataforma están asignadas a esta institución!</h4>
            <p class="text-[11px] text-slate-400 mt-1">Puedes agregar nuevo material desde la pestaña de Catálogo de Contenidos.</p>
          </div>
        `;
      } else {
        gridDisp.innerHTML = disponibles.map(c => `
          <div class="p-4 rounded-xl border border-slate-200 bg-white shadow-2xs space-y-3 hover:shadow-md transition-all flex flex-col justify-between">
            <div class="space-y-1.5">
              <div class="flex items-start justify-between gap-2">
                <span class="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                  ⚡ Disponible por Asignar
                </span>
                <span class="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700">
                  ${c.total_modulos} Módulos
                </span>
              </div>
              <h5 class="text-xs font-bold text-slate-800 leading-snug">${escapeHtml(c.titulo)}</h5>
              <div class="text-[10px] text-slate-400">Tipo: <span class="font-medium text-slate-600">${c.tipo_material || 'Curso'}</span> | Destino: <span class="font-medium text-slate-600">${c.rol_destino || 'General'}</span></div>
            </div>

            <div class="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
              ${c.enlace_url ? `
                <a href="${c.enlace_url}" target="_blank" rel="noopener noreferrer" class="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100" title="Previsualizar enlace">
                  <i data-lucide="external-link" class="w-3.5 h-3.5"></i>
                </a>
              ` : '<span></span>'}
              <button onclick="asignarColeccionRapida(${orgId}, ${c.id}, '${escapeHtml(c.titulo)}')" class="px-3 py-1.5 rounded-lg bg-cyan-700 hover:bg-cyan-800 text-white text-xs font-bold shadow-2xs flex items-center gap-1.5 transition-all">
                <i data-lucide="plus-circle" class="w-3.5 h-3.5"></i>
                <span>Asignar a esta Institución</span>
              </button>
            </div>
          </div>
        `).join('');
      }
    }

    refrescarIconos();
  } catch (err) {
    console.error('Error cargando estado de colecciones:', err);
  }
}

async function asignarColeccionRapida(orgId, materialId, titulo) {
  if (!confirm(`¿Deseas asignar la colección '${titulo}' a esta institución? Sus aprendices tendrán acceso de inmediato.`)) return;

  try {
    const res = await fetch(`${API_BASE}/api/organizaciones/${orgId}/asignar-coleccion/${materialId}`, {
      method: 'POST'
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.detail || 'Error al asignar colección');

    mostrarToast(json.mensaje || `¡Colección '${titulo}' asignada correctamente!`, 'exito');
    cargarAnaliticaPorOrganizacion(orgId);
  } catch (err) {
    console.error(err);
    mostrarToast(err.message, 'error');
  }
}

// =====================================================================
// PERSONALIZACIÓN DEL ESPACIO DE TRABAJO (TEMAS FESTIVOS & FONDOS)
// =====================================================================
function abrirConfiguracionEspacioDesdeAprendiz() {
  navegarVista('configuraciones');
  cambiarTabConfiguracion('espacio');
}

async function cargarEstadoEspacioTrabajo() {
  if (!currentUser) return;

  try {
    const res = await fetch(`${API_BASE}/api/usuarios/${currentUser.id}/espacio-trabajo`);
    const json = await res.json();
    if (res.ok && json.data) {
      currentUser.tema_decorativo = json.data.tema_decorativo || 'estandar';
      currentUser.fondo_personalizado = json.data.fondo_personalizado || null;
      currentUser.racha_semanas = json.data.racha_semanas !== undefined ? json.data.racha_semanas : 5;
      if (json.data.foto_perfil) currentUser.foto_perfil = json.data.foto_perfil;
      if (json.data.colores_personalizados) {
        currentUser.colores_personalizados = typeof json.data.colores_personalizados === 'string'
          ? JSON.parse(json.data.colores_personalizados)
          : json.data.colores_personalizados;
      }
      if (json.data.disenos_personalizados_json) {
        currentUser.disenos_personalizados = typeof json.data.disenos_personalizados_json === 'string'
          ? JSON.parse(json.data.disenos_personalizados_json)
          : json.data.disenos_personalizados_json;
      }
      localStorage.setItem('edtech_usuario', JSON.stringify(currentUser));
      sessionStorage.setItem('edtech_usuario', JSON.stringify(currentUser));
    }
  } catch (e) {
    console.warn('Error cargando espacio de trabajo:', e);
  }

  const esAprendiz = (currentUser.rol === 'Aprendiz' || currentUser.rol === 'Estudiante');
  const badgeRachaCont = document.getElementById('badge-espacio-racha-status');
  const btnAvanzar = document.getElementById('btn-avanzar-racha-semanal');
  const bannerRacha = document.getElementById('banner-espacio-racha-info');
  const badgeRacha = document.getElementById('cfg-espacio-racha-num');
  const bannerTitulo = document.getElementById('banner-espacio-racha-titulo');
  const bannerDesc = document.getElementById('banner-espacio-racha-desc');

  if (!esAprendiz) {
    if (badgeRachaCont) badgeRachaCont.classList.add('hidden');
    if (btnAvanzar) btnAvanzar.classList.add('hidden');
    if (bannerRacha) bannerRacha.classList.add('hidden');
  } else {
    if (badgeRachaCont) badgeRachaCont.classList.remove('hidden');
    if (btnAvanzar) btnAvanzar.classList.remove('hidden');
    if (bannerRacha) bannerRacha.classList.remove('hidden');

    const rachaNum = currentUser.racha_semanas !== undefined ? currentUser.racha_semanas : 5;
    if (badgeRacha) badgeRacha.innerText = `${rachaNum} semanas`;

    if (bannerTitulo && bannerDesc) {
      if (rachaNum >= 5) {
        bannerTitulo.innerText = '🎉 ¡Nivel de Racha Alcanzado (5 Semanas)! Acceso Desbloqueado';
        bannerDesc.innerText = 'Felicitaciones por tu constancia académica. Tienes habilitados todos los fondos festivos (Navideño, Halloween, Pascuas, Superhéroes, Galaxia, Cyberpunk) y la subida de fotos personalizadas.';
      } else {
        bannerTitulo.innerText = `🔒 Desbloqueo por Racha Semanal (${rachaNum}/5 semanas)`;
        bannerDesc.innerText = `Para desbloquear los temas festivos especiales y subir fotos personalizadas, continúa completando tus rutas y quizzes para alcanzar 5 semanas consecutivas de estudio.`;
      }
    }
  }

  // Previsualización de fondo si tiene uno
  const contPreview = document.getElementById('contenedor-preview-fondo');
  const imgPreview = document.getElementById('img-preview-fondo');
  if (contPreview && imgPreview) {
    if (currentUser.fondo_personalizado) {
      imgPreview.src = currentUser.fondo_personalizado;
      contPreview.classList.remove('hidden');
    } else {
      contPreview.classList.add('hidden');
    }
  }

  // Cargar paleta personalizada guardada en los inputs
  let paletaGuardada = currentUser.colores_personalizados || JSON.parse(localStorage.getItem('edtech_colores_personalizados') || 'null');
  if (typeof paletaGuardada === 'string') {
    try { paletaGuardada = JSON.parse(paletaGuardada); } catch (e) {}
  }
  if (paletaGuardada) {
    if (paletaGuardada.primario) {
      const pPick = document.getElementById('picker-personal-primario');
      const pHex = document.getElementById('hex-personal-primario');
      if (pPick) pPick.value = paletaGuardada.primario;
      if (pHex) pHex.value = paletaGuardada.primario;
    }
    if (paletaGuardada.acento) {
      const aPick = document.getElementById('picker-personal-acento');
      const aHex = document.getElementById('hex-personal-acento');
      if (aPick) aPick.value = paletaGuardada.acento;
      if (aHex) aHex.value = paletaGuardada.acento;
    }
    if (paletaGuardada.fondo) {
      const fPick = document.getElementById('picker-personal-fondo');
      const fHex = document.getElementById('hex-personal-fondo');
      if (fPick) fPick.value = paletaGuardada.fondo;
      if (fHex) fHex.value = paletaGuardada.fondo;
    }
  }

  // Cargar galería dinámica de sugerencias y opciones de diseño
  cargarOpcionesDisenosTemas();

  // Mantener oculto el panel complejo de colorimetría para dejar solo Idioma y Modo Claro (Blanco) / Modo Oscuro (Negro)
  const panelEntornoAdmin = document.getElementById('panel-personalizacion-entorno-admin');
  if (panelEntornoAdmin) {
    panelEntornoAdmin.classList.add('hidden');
  }

  aplicarEstilosTemaWeb(currentUser.tema_decorativo || 'estandar', currentUser.fondo_personalizado);
}

async function aplicarTemaDecorativoWeb(tema) {
  if (!currentUser) return;
  const esAprendiz = (currentUser.rol === 'Aprendiz' || currentUser.rol === 'Estudiante');
  const racha = currentUser.racha_semanas !== undefined ? currentUser.racha_semanas : 5;

  if (esAprendiz && racha < 5 && tema !== 'estandar' && tema !== 'minimalista' && tema !== 'personalizado') {
    return mostrarToast('🔒 Este tema festivo requiere 5 semanas consecutivas de racha. ¡Sigue aprendiendo para desbloquearlo!', 'advertencia');
  }

  try {
    const res = await fetch(`${API_BASE}/api/usuarios/${currentUser.id}/tema-decorativo`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tema_decorativo: tema,
        fondo_personalizado: currentUser.fondo_personalizado
      })
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.detail || 'Error al guardar tema');

    currentUser.tema_decorativo = tema;
    localStorage.setItem('edtech_usuario', JSON.stringify(currentUser));
    sessionStorage.setItem('edtech_usuario', JSON.stringify(currentUser));
    aplicarEstilosTemaWeb(tema, currentUser.fondo_personalizado);
    renderizarOpcionesDisenosTemas();
    mostrarToast(`¡Estilo '${tema.toUpperCase()}' activado con éxito!`, 'exito');
  } catch (err) {
    console.error(err);
    mostrarToast(err.message, 'error');
  }
}

async function procesarSubidaFondoPersonalizado(event) {
  const archivo = event.target.files[0];
  if (!archivo) return;

  const esAprendiz = (currentUser.rol === 'Aprendiz' || currentUser.rol === 'Estudiante');
  const racha = currentUser.racha_semanas !== undefined ? currentUser.racha_semanas : 5;
  if (esAprendiz && racha < 5) {
    return mostrarToast('🔒 Subir fotos o fondos personalizados requiere una racha semanal de 5 semanas.', 'advertencia');
  }

  if (!archivo.type.startsWith('image/')) {
    return mostrarToast('Selecciona un archivo de imagen válido (JPG, PNG, WebP).', 'advertencia');
  }

  const reader = new FileReader();
  reader.onload = async (e) => {
    const base64 = e.target.result;
    try {
      mostrarToast('Guardando foto personalizada de fondo...', 'info');
      const res = await fetch(`${API_BASE}/api/usuarios/${currentUser.id}/tema-decorativo`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tema_decorativo: currentUser.tema_decorativo || 'estandar',
          fondo_personalizado: base64
        })
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.detail || 'Error al guardar fondo');

      currentUser.fondo_personalizado = base64;
      localStorage.setItem('edtech_usuario', JSON.stringify(currentUser));
      sessionStorage.setItem('edtech_usuario', JSON.stringify(currentUser));
      aplicarEstilosTemaWeb(currentUser.tema_decorativo, base64);

      const contPreview = document.getElementById('contenedor-preview-fondo');
      const imgPreview = document.getElementById('img-preview-fondo');
      if (contPreview && imgPreview) {
        imgPreview.src = base64;
        contPreview.classList.remove('hidden');
      }

      mostrarToast('¡Fondo de pantalla personalizado aplicado con éxito!', 'exito');
    } catch (err) {
      console.error(err);
      mostrarToast(err.message, 'error');
    }
  };
  reader.readAsDataURL(archivo);
}

async function eliminarFondoPersonalizado() {
  if (!currentUser) return;
  try {
    const res = await fetch(`${API_BASE}/api/usuarios/${currentUser.id}/tema-decorativo`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tema_decorativo: currentUser.tema_decorativo || 'estandar',
        fondo_personalizado: null
      })
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.detail || 'Error al eliminar');

    currentUser.fondo_personalizado = null;
    localStorage.setItem('edtech_usuario', JSON.stringify(currentUser));
    sessionStorage.setItem('edtech_usuario', JSON.stringify(currentUser));
    aplicarEstilosTemaWeb(currentUser.tema_decorativo || 'estandar', null);

    const contPreview = document.getElementById('contenedor-preview-fondo');
    if (contPreview) contPreview.classList.add('hidden');

    mostrarToast('Fondo personalizado retirado.', 'info');
  } catch (err) {
    console.error(err);
    mostrarToast(err.message, 'error');
  }
}

function sincronizarPickerPersonal(tipo) {
  const picker = document.getElementById(`picker-personal-${tipo}`);
  const hex = document.getElementById(`hex-personal-${tipo}`);
  if (picker && hex) {
    hex.value = picker.value;
  }
}

function sincronizarHexPersonal(tipo) {
  const picker = document.getElementById(`picker-personal-${tipo}`);
  const hex = document.getElementById(`hex-personal-${tipo}`);
  if (picker && hex && /^#[0-9A-Fa-f]{6}$/.test(hex.value)) {
    picker.value = hex.value;
  }
}

async function guardarEstiloPersonalizadoColores() {
  if (!currentUser) return;
  const primario = document.getElementById('hex-personal-primario')?.value || '#0a192f';
  const acento = document.getElementById('hex-personal-acento')?.value || '#06b6d4';
  const fondo = document.getElementById('hex-personal-fondo')?.value || '#0f273f';

  const paleta = { primario, acento, fondo };
  currentUser.colores_personalizados = paleta;
  currentUser.tema_decorativo = 'personalizado';
  localStorage.setItem('edtech_colores_personalizados', JSON.stringify(paleta));
  sessionStorage.setItem('edtech_colores_personalizados', JSON.stringify(paleta));
  localStorage.setItem('edtech_usuario', JSON.stringify(currentUser));
  sessionStorage.setItem('edtech_usuario', JSON.stringify(currentUser));

  aplicarEstilosTemaWeb('personalizado', currentUser.fondo_personalizado);
  renderizarOpcionesDisenosTemas();

  try {
    await fetch(`${API_BASE}/api/usuarios/${currentUser.id}/colores-personalizados`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(paleta)
    });
    await fetch(`${API_BASE}/api/usuarios/${currentUser.id}/tema-decorativo`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tema_decorativo: 'personalizado',
        fondo_personalizado: currentUser.fondo_personalizado
      })
    });
  } catch (e) {
    console.warn('Error sincronizando estilo con servidor:', e);
  }

  mostrarToast('🎨 ¡Tu estilo personalizado de colores ha sido aplicado y guardado permanentemente!', 'exito');
}

async function avanzarRachaAprendiz() {
  if (!currentUser) return;
  const btn = document.getElementById('btn-avanzar-racha-semanal');
  if (btn) btn.disabled = true;

  try {
    mostrarToast('⚡ Verificando actividad continua de esta semana...', 'info');
    const res = await fetch(`${API_BASE}/api/aprendiz/${currentUser.id}/actualizar-racha`, {
      method: 'POST'
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.detail || 'Error al actualizar racha');

    currentUser.racha_semanas = json.racha_semanas;
    localStorage.setItem('edtech_usuario', JSON.stringify(currentUser));
    sessionStorage.setItem('edtech_usuario', JSON.stringify(currentUser));

    const badgeRacha = document.getElementById('cfg-espacio-racha-num');
    if (badgeRacha) badgeRacha.innerText = `${json.racha_semanas} semanas`;

    cargarEstadoEspacioTrabajo();

    if (json.desbloqueado) {
      mostrarToast(`🔥 ${json.mensaje} ¡Todos los temas festivos y fotos están desbloqueados!`, 'exito');
    } else {
      mostrarToast(`🔥 ${json.mensaje}`, 'exito');
    }
  } catch (err) {
    console.error(err);
    mostrarToast(err.message, 'error');
  } finally {
    if (btn) btn.disabled = false;
  }
}

// =====================================================================
// OPCIONES Y SUGERENCIAS DE DISEÑOS TEMÁTICOS EDITABLES & ELIMINABLES
// =====================================================================
const DISENOS_SUGERENCIAS_PREDETERMINADOS = [];

let listaDisenosSugerencias = [];

async function cargarOpcionesDisenosTemas() {
  if (!currentUser) return;
  try {
    const res = await fetch(`${API_BASE}/api/usuarios/${currentUser.id}/disenos-sugerencias`);
    if (res.ok) {
      const json = await res.json();
      if (json.disenos && Array.isArray(json.disenos)) {
        listaDisenosSugerencias = json.disenos;
      }
    }
  } catch (err) {
    console.warn('Error cargando sugerencias de diseños:', err);
  }
  renderizarOpcionesDisenosTemas();
}

function renderizarOpcionesDisenosTemas() {
  const grid = document.getElementById('grid-tarjetas-temas-decorativos');
  if (!grid) return;

  const esAprendiz = (currentUser && (currentUser.rol === 'Aprendiz' || currentUser.rol === 'Estudiante'));
  const racha = currentUser && currentUser.racha_semanas !== undefined ? currentUser.racha_semanas : 5;
  const temaActual = currentUser ? (currentUser.tema_decorativo || 'estandar') : 'estandar';

  if (!listaDisenosSugerencias || listaDisenosSugerencias.length === 0) {
    grid.innerHTML = `<div class="p-8 text-center text-slate-400 text-xs col-span-full border border-dashed border-slate-300 rounded-2xl bg-white"><p class="font-bold text-slate-700 mb-1">No tienes temas personalizados creados</p><p class="text-slate-500">Pulsa "+ Crear Tema" arriba para crear tus propios estilos con los colores y nombres que prefieras.</p></div>`;
    return;
  }

  grid.innerHTML = listaDisenosSugerencias.map(d => {
    const tipo = d.tipo_base || d.id;
    const esActivo = (temaActual === tipo || temaActual === d.id);
    const bloqueadoPorRacha = esAprendiz && racha < 5 && tipo !== 'estandar' && tipo !== 'minimalista' && tipo !== 'personalizado';
    const gradiente = d.color_gradiente || 'from-[#0a192f] via-[#0f273f] to-[#00b4d8]';

    return `
      <div class="relative rounded-2xl border transition-all duration-200 overflow-hidden bg-white flex flex-col justify-between ${esActivo ? 'border-cyan-500 shadow-md ring-2 ring-cyan-400/40' : 'border-slate-200 hover:border-slate-300 hover:shadow-sm'}">
        <!-- Banner Superior Gradiente -->
        <div class="h-20 bg-gradient-to-br ${gradiente} p-3 flex items-start justify-between relative overflow-hidden">
          <div class="w-10 h-10 rounded-xl bg-white/20 backdrop-blur-md flex items-center justify-center text-xl shadow-xs border border-white/30">
            <span>${d.icono || '✨'}</span>
          </div>
          <div class="flex items-center gap-1 z-10">
            ${esActivo ? `
              <span class="px-2 py-0.5 rounded-full bg-cyan-400 text-[#0a192f] font-extrabold text-[10px] shadow-xs tracking-wider">
                ACTIVO
              </span>
            ` : ''}
            <button type="button" onclick="abrirModalCrearEditarDiseno('${d.id}')" class="w-6 h-6 rounded-lg bg-black/30 hover:bg-black/50 text-white flex items-center justify-center text-xs transition-colors backdrop-blur-xs" title="Editar Nombre y Opciones de este Diseño">
              <i data-lucide="edit-3" class="w-3 h-3"></i>
            </button>
            <button type="button" onclick="eliminarOpcionDiseno('${d.id}')" class="w-6 h-6 rounded-lg bg-rose-600/70 hover:bg-rose-700 text-white flex items-center justify-center text-xs transition-colors backdrop-blur-xs" title="Eliminar Sugerencia">
              <i data-lucide="trash-2" class="w-3 h-3"></i>
            </button>
          </div>
        </div>

        <!-- Contenido y Metadatos -->
        <div class="p-4 flex-1 flex flex-col justify-between space-y-3">
          <div>
            <div class="flex items-center justify-between gap-1 mb-1">
              <h4 class="text-xs font-bold text-[#0a192f] leading-snug line-clamp-1" title="${escapeHtml(d.nombre)}">${escapeHtml(d.nombre)}</h4>
              <span class="text-[9px] font-mono uppercase px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-semibold shrink-0">${d.tipo_base || 'tema'}</span>
            </div>
            <p class="text-[11px] text-slate-500 line-clamp-2 leading-relaxed">${escapeHtml(d.descripcion || 'Estilo visual para tu espacio de trabajo.')}</p>
          </div>

          <!-- Botón de Acción -->
          <div>
            ${bloqueadoPorRacha ? `
              <button type="button" disabled class="w-full py-2 px-3 rounded-xl bg-slate-100 border border-slate-200 text-slate-400 text-xs font-bold cursor-not-allowed flex items-center justify-center gap-1.5">
                <i data-lucide="lock" class="w-3.5 h-3.5"></i>
                <span>Requiere 5 sem. racha</span>
              </button>
            ` : (esActivo ? `
              <button type="button" onclick="aplicarTemaDecorativoWeb('${tipo}')" class="w-full py-2 px-3 rounded-xl bg-cyan-50 border border-cyan-300 text-cyan-800 text-xs font-bold flex items-center justify-center gap-1.5 shadow-2xs">
                <i data-lucide="check" class="w-3.5 h-3.5"></i>
                <span>Diseño Activo</span>
              </button>
            ` : `
              <button type="button" onclick="aplicarTemaDecorativoWeb('${tipo}')" class="w-full py-2 px-3 rounded-xl bg-slate-900 hover:bg-[#0f273f] text-white text-xs font-bold transition-all flex items-center justify-center gap-1.5 shadow-2xs">
                <i data-lucide="sparkles" class="w-3.5 h-3.5 text-cyan-400"></i>
                <span>Aplicar Diseño</span>
              </button>
            `)}
          </div>
        </div>
      </div>
    `;
  }).join('');

  refrescarIconos();
}

function abrirModalCrearEditarDiseno(disenoId) {
  const modal = document.getElementById('modal-editar-diseno-tema');
  if (!modal) return;

  const idInput = document.getElementById('modal-diseno-id');
  const tituloEl = document.getElementById('modal-diseno-titulo');
  const nombreInput = document.getElementById('modal-diseno-nombre');
  const iconoInput = document.getElementById('modal-diseno-icono');
  const tipoInput = document.getElementById('modal-diseno-tipo-base');
  const descInput = document.getElementById('modal-diseno-desc');

  if (disenoId) {
    const d = listaDisenosSugerencias.find(item => item.id === disenoId);
    if (d) {
      if (idInput) idInput.value = d.id;
      if (tituloEl) tituloEl.innerText = 'Editar Opción de Diseño / Sugerencia';
      if (nombreInput) nombreInput.value = d.nombre || '';
      if (iconoInput) iconoInput.value = d.icono || '✨';
      if (tipoInput) tipoInput.value = d.tipo_base || 'estandar';
      if (descInput) descInput.value = d.descripcion || '';
    }
  } else {
    if (idInput) idInput.value = '';
    if (tituloEl) tituloEl.innerText = 'Nueva Opción de Diseño / Sugerencia';
    if (nombreInput) nombreInput.value = '';
    if (iconoInput) iconoInput.value = '✨';
    if (tipoInput) tipoInput.value = 'estandar';
    if (descInput) descInput.value = '';
  }

  modal.classList.remove('hidden');
}

async function guardarModalDisenoTema(event) {
  event.preventDefault();
  if (!currentUser) return;

  const idInput = document.getElementById('modal-diseno-id');
  const nombreInput = document.getElementById('modal-diseno-nombre');
  const iconoInput = document.getElementById('modal-diseno-icono');
  const tipoInput = document.getElementById('modal-diseno-tipo-base');
  const descInput = document.getElementById('modal-diseno-desc');

  const id = idInput?.value?.trim() || '';
  const nombre = nombreInput?.value?.trim();
  const icono = iconoInput?.value?.trim() || '✨';
  const tipo_base = tipoInput?.value || 'estandar';
  const desc = descInput?.value?.trim() || '';

  if (!nombre) {
    return mostrarToast('Ingresa un nombre para el diseño.', 'advertencia');
  }

  const gradientesPorTipo = {
    estandar: 'from-[#0a192f] via-[#0f273f] to-[#00b4d8]',
    minimalista: 'from-slate-100 via-slate-200 to-slate-300',
    navidad: 'from-red-900 via-emerald-950 to-slate-900',
    halloween: 'from-amber-950 via-purple-950 to-slate-950',
    pascua: 'from-amber-200 via-teal-100 to-rose-200',
    superheroes: 'from-rose-900 via-blue-900 to-amber-700',
    galaxia: 'from-[#020617] via-indigo-950 to-purple-950',
    cyberpunk: 'from-fuchsia-950 via-cyan-950 to-slate-950'
  };

  const nuevoGradiente = gradientesPorTipo[tipo_base] || 'from-[#0a192f] via-[#0f273f] to-[#00b4d8]';

  if (id) {
    const idx = listaDisenosSugerencias.findIndex(d => d.id === id);
    if (idx !== -1) {
      listaDisenosSugerencias[idx] = {
        ...listaDisenosSugerencias[idx],
        nombre,
        icono,
        tipo_base,
        descripcion: desc,
        color_gradiente: nuevoGradiente
      };
    }
  } else {
    const nuevoId = 'sug_' + Date.now();
    listaDisenosSugerencias.push({
      id: nuevoId,
      nombre,
      icono,
      tipo_base,
      descripcion: desc,
      color_gradiente: nuevoGradiente
    });
  }

  try {
    const res = await fetch(`${API_BASE}/api/usuarios/${currentUser.id}/disenos-sugerencias`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ disenos: listaDisenosSugerencias })
    });
    if (!res.ok) {
      const errJson = await res.json();
      throw new Error(errJson.detail || 'Error al guardar diseño');
    }
    cerrarModal('modal-editar-diseno-tema');
    renderizarOpcionesDisenosTemas();
    mostrarToast('¡Opción de diseño guardada con éxito!', 'exito');
  } catch (err) {
    console.error(err);
    mostrarToast(err.message, 'error');
  }
}

async function eliminarOpcionDiseno(disenoId) {
  if (!currentUser) return;
  if (!confirm('¿Deseas eliminar esta sugerencia / opción de diseño?')) return;

  listaDisenosSugerencias = listaDisenosSugerencias.filter(d => d.id !== disenoId);

  try {
    const res = await fetch(`${API_BASE}/api/usuarios/${currentUser.id}/disenos-sugerencias`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ disenos: listaDisenosSugerencias })
    });
    if (!res.ok) {
      const errJson = await res.json();
      throw new Error(errJson.detail || 'Error al eliminar diseño');
    }
    renderizarOpcionesDisenosTemas();
    mostrarToast('Opción de diseño eliminada correctamente.', 'info');
  } catch (err) {
    console.error(err);
    mostrarToast(err.message, 'error');
  }
}

async function restablecerSugerenciasDisenos() {
  if (!currentUser) return;
  if (!confirm('¿Deseas restablecer las opciones de diseño a los estilos iniciales del sistema?')) return;

  listaDisenosSugerencias = JSON.parse(JSON.stringify(DISENOS_SUGERENCIAS_PREDETERMINADOS));

  try {
    const res = await fetch(`${API_BASE}/api/usuarios/${currentUser.id}/disenos-sugerencias`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ disenos: listaDisenosSugerencias })
    });
    if (!res.ok) {
      const errJson = await res.json();
      throw new Error(errJson.detail || 'Error al restablecer diseños');
    }
    renderizarOpcionesDisenosTemas();
    mostrarToast('Diseños restablecidos al catálogo base.', 'exito');
  } catch (err) {
    console.error(err);
    mostrarToast(err.message, 'error');
  }
}

function aplicarEstilosTemaWeb(tema, fondoPersonalizado) {
  document.body.classList.remove('tema-navidad', 'tema-halloween', 'tema-pascua', 'tema-superheroes', 'tema-galaxia', 'tema-cyberpunk', 'tema-minimalista');
  const mainLayout = document.getElementById('app-layout') || document.body;

  // Manejo de paleta de colores
  if (tema === 'personalizado') {
    const paleta = currentUser?.colores_personalizados || JSON.parse(localStorage.getItem('edtech_colores_personalizados') || 'null');
    if (paleta) {
      if (paleta.primario) document.documentElement.style.setProperty('--navy-sidebar', paleta.primario);
      if (paleta.fondo) document.documentElement.style.setProperty('--navy-hover', paleta.fondo);
      if (paleta.acento) document.documentElement.style.setProperty('--cyan-accent', paleta.acento);
    }
  } else {
    // Si la organización tiene colores propios, aplicarlos; si no, resetear a los de por defecto
    if (currentUser?.organizacion?.color_personalizado) {
      aplicarColoresInstitucion(currentUser.organizacion);
    } else {
      document.documentElement.style.removeProperty('--navy-sidebar');
      document.documentElement.style.removeProperty('--navy-hover');
      document.documentElement.style.removeProperty('--cyan-accent');
    }
  }

  // Lienzo limpio sin tintes crema/hueso ni gradientes festivos en Modo Claro / Oscuro
  mainLayout.style.removeProperty('background-image');
  mainLayout.style.removeProperty('background-size');
  mainLayout.style.removeProperty('background-attachment');
  mainLayout.style.removeProperty('background-position');

  const temaCorp = localStorage.getItem('edtech_tema_visual') || 'claro';
  if (!document.body.classList.contains('tema-oscuro') && !document.body.classList.contains('tema-claro')) {
    document.body.classList.add(`tema-${temaCorp}`);
  }
}

// =====================================================================
// MÓDULO DE CIBERSEGURIDAD, FIREWALL WAF Y ESCÁNER OWASP
// =====================================================================
const escaparHTML = typeof escapeHtml === 'function' ? escapeHtml : (str => String(str || '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' })[m]));

async function cargarPanelCiberseguridad() {
  try {
    const res = await fetch(`${API_BASE}/api/seguridad/estado`);
    if (!res.ok) throw new Error("No se pudo obtener el estado del Firewall");
    const data = await res.json();

    const elWaf = document.getElementById('sec-kpi-waf-status');
    const elTunel = document.getElementById('sec-kpi-tunnel-url');
    const elBloq = document.getElementById('sec-kpi-ips-bloqueadas');
    const elAmenazas = document.getElementById('sec-kpi-amenazas-total');
    const elLabelBloq = document.getElementById('label-total-ips-bloqueadas');
    const elLabelInc = document.getElementById('label-total-incidentes');

    if (elWaf) elWaf.innerText = data.waf_activo ? "100% ACTIVO" : "INACTIVO";
    if (elTunel) {
      const urlClean = data.enlace_publico ? data.enlace_publico.replace('https://', '') : 'trycloudflare.com';
      elTunel.innerText = urlClean;
      elTunel.title = data.enlace_publico || '';
    }
    if (elBloq) elBloq.innerText = data.total_ips_bloqueadas || 0;
    if (elAmenazas) elAmenazas.innerText = data.total_amenazas_neutralizadas || 0;
    if (elLabelBloq) elLabelBloq.innerText = `${data.total_ips_bloqueadas || 0} IPs en lista negra`;
    if (elLabelInc) elLabelInc.innerText = `${data.total_amenazas_neutralizadas || 0} interceptados`;

    await cargarIpsBloqueadasUI();
    await cargarIncidentesSeguridadUI();
    await cargarResumenEscaneoPrevioUI();
    refrescarIconos();
  } catch (err) {
    console.error("Error al cargar panel de ciberseguridad:", err);
  }
}

async function cargarIpsBloqueadasUI() {
  const tbody = document.getElementById('tabla-ips-bloqueadas-body');
  if (!tbody) return;

  try {
    const res = await fetch(`${API_BASE}/api/seguridad/ips-bloqueadas`);
    const data = await res.json();
    const ips = (data.ips || []).filter(i => i.bloqueo_activo === 1);

    if (!ips || ips.length === 0) {
      tbody.innerHTML = `<tr><td colspan="3" class="text-center py-4 text-slate-400 font-medium">No hay IPs restringidas actualmente</td></tr>`;
      return;
    }

    tbody.innerHTML = ips.map(i => `
      <tr class="hover:bg-slate-50 transition-colors">
        <td class="py-2 px-2.5 font-mono font-bold text-rose-700">${escaparHTML(i.ip)}</td>
        <td class="py-2 px-2.5 text-slate-600 truncate max-w-[140px]" title="${escaparHTML(i.motivo)}">${escaparHTML(i.motivo)}</td>
        <td class="py-2 px-2.5 text-right">
          <button onclick="desbloquearIpUI('${i.ip}')" class="px-2.5 py-1 text-[11px] font-bold rounded-lg bg-cyan-50 hover:bg-cyan-100 text-cyan-800 border border-cyan-200 transition-all">
            Desbloquear
          </button>
        </td>
      </tr>
    `).join('');
    refrescarIconos();
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="3" class="text-center py-3 text-rose-500">Error cargando lista de IPs</td></tr>`;
  }
}

async function desbloquearIpUI(ip) {
  if (!confirm(`¿Deseas desbloquear y restaurar el acceso para la IP ${ip}?`)) return;
  try {
    const res = await fetch(`${API_BASE}/api/seguridad/desbloquear-ip`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ip })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || "Error desbloqueando IP");
    mostrarToast(data.mensaje || `IP ${ip} desbloqueada`, 'exito');
    cargarPanelCiberseguridad();
  } catch (err) {
    mostrarToast(err.message, 'error');
  }
}

async function bloquearIpManualUI(event) {
  event.preventDefault();
  const inputIp = document.getElementById('input-ip-bloquear');
  const inputMotivo = document.getElementById('input-motivo-bloquear');
  const ip = inputIp ? inputIp.value.trim() : '';
  const motivo = inputMotivo ? inputMotivo.value.trim() : 'Bloqueo manual preventivo';

  if (!ip) return;
  try {
    const res = await fetch(`${API_BASE}/api/seguridad/bloquear-ip`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ip, motivo })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || "Error bloqueando IP");
    mostrarToast(data.mensaje || `IP ${ip} agregada a lista negra`, 'exito');
    if (inputIp) inputIp.value = '';
    if (inputMotivo) inputMotivo.value = '';
    cargarPanelCiberseguridad();
  } catch (err) {
    mostrarToast(err.message, 'error');
  }
}

async function cargarIncidentesSeguridadUI() {
  const tbody = document.getElementById('tabla-incidentes-body');
  if (!tbody) return;

  try {
    const res = await fetch(`${API_BASE}/api/seguridad/incidentes-recientes`);
    const data = await res.json();
    const incs = data.incidentes || [];

    if (incs.length === 0) {
      tbody.innerHTML = `<tr><td colspan="5" class="text-center py-4 text-slate-400 font-medium">Sin incidentes registrados recientemente. El perímetro está seguro.</td></tr>`;
      return;
    }

    tbody.innerHTML = incs.map(inc => {
      let badgeCls = "bg-rose-100 text-rose-800 border-rose-200";
      if (inc.tipo_amenaza.includes("BOT")) badgeCls = "bg-purple-100 text-purple-800 border-purple-200";
      if (inc.tipo_amenaza.includes("FUERZA")) badgeCls = "bg-amber-100 text-amber-800 border-amber-200";

      return `
        <tr class="hover:bg-slate-50 transition-colors">
          <td class="py-2 px-2.5 text-slate-500 whitespace-nowrap text-[11px]">${escaparHTML(inc.fecha_hora || '')}</td>
          <td class="py-2 px-2.5 font-mono font-bold text-slate-800 text-[11px]">${escaparHTML(inc.ip)}</td>
          <td class="py-2 px-2.5 whitespace-nowrap">
            <span class="px-2 py-0.5 rounded-full text-[10px] font-bold border ${badgeCls}">
              ${escaparHTML(inc.tipo_amenaza)}
            </span>
          </td>
          <td class="py-2 px-2.5 text-slate-600 text-[11px] max-w-xs truncate" title="${escaparHTML(inc.detalles)}">
            ${escaparHTML(inc.detalles)}
          </td>
          <td class="py-2 px-2.5 text-right whitespace-nowrap">
            <span class="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
              <i data-lucide="mail-check" class="w-3 h-3 text-emerald-600"></i>
              <span>Alerta Despachada</span>
            </span>
          </td>
        </tr>
      `;
    }).join('');
    refrescarIconos();
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="5" class="text-center py-3 text-rose-500">Error cargando incidentes</td></tr>`;
  }
}

async function cargarResumenEscaneoPrevioUI() {
  const cont = document.getElementById('lista-pruebas-escaneo');
  if (!cont || cont.children.length > 0) return;
  await ejecutarEscaneoVulnerabilidadesUI(false);
}

async function ejecutarEscaneoVulnerabilidadesUI(mostrarToastMsg = true) {
  const btn = document.getElementById('btn-iniciar-escaneo');
  const cont = document.getElementById('lista-pruebas-escaneo');
  const labelScore = document.getElementById('escaneo-score-label');
  const badgeScore = document.getElementById('escaneo-badge-score');
  const labelFecha = document.getElementById('escaneo-fecha-label');

  if (btn && mostrarToastMsg) {
    btn.disabled = true;
    btn.innerHTML = `<i data-lucide="loader-2" class="w-4 h-4 animate-spin"></i><span>Analizando OWASP Top 10...</span>`;
    refrescarIconos();
  }

  try {
    const res = await fetch(`${API_BASE}/api/seguridad/escaneo-vulnerabilidades`);
    if (!res.ok) throw new Error("Fallo al ejecutar el escaneo de seguridad");
    const data = await res.json();

    if (labelScore) labelScore.innerText = `${data.score_seguridad} / 100`;
    if (badgeScore) badgeScore.innerText = `${data.score_seguridad}%`;
    if (labelFecha) labelFecha.innerText = `Último escaneo ejecutado: ${data.fecha_escaneo}`;

    if (cont && data.pruebas) {
      cont.innerHTML = data.pruebas.map(p => `
        <div class="owasp-prueba-card p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-white transition-all flex items-start gap-3 shadow-xs">
          <div class="owasp-check-icon w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center font-black text-xs shrink-0 mt-0.5">
            <i data-lucide="check" class="w-4 h-4"></i>
          </div>
          <div class="min-w-0 flex-1">
            <div class="flex items-center justify-between gap-2">
              <span class="owasp-prueba-titulo text-xs font-bold text-[#0a192f] truncate">${escaparHTML(p.nombre)}</span>
              <span class="owasp-badge-aprobado px-2 py-0.5 rounded text-[10px] font-extrabold bg-emerald-100 text-emerald-800">
                ${p.estado}
              </span>
            </div>
            <p class="owasp-prueba-meta text-[10px] font-bold text-cyan-700 uppercase tracking-wider mt-0.5">${escaparHTML(p.categoria)} · ${p.id}</p>
            <p class="owasp-prueba-evidencia text-[11px] text-slate-600 mt-1 leading-snug">${escaparHTML(p.evidencia)}</p>
          </div>
        </div>
      `).join('');
    }

    if (mostrarToastMsg) {
      mostrarToast(`🛡️ Escaneo completado: ${data.score_seguridad}% de seguridad. Sistema 100% blindado.`, 'exito');
    }
  } catch (err) {
    if (mostrarToastMsg) mostrarToast(err.message, 'error');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = `<i data-lucide="scan" class="w-4 h-4"></i><span>🔍 Ejecutar Escáner OWASP</span>`;
      refrescarIconos();
    }
  }
}



// =====================================================================
// 15. CONTROL MANUAL DE PROGRESO Y MODO DE PRUEBAS (EXCLUSIVO SUPERADMIN)
// Persistencia Real en Azure SQL Database y Sincronización Instantánea
// =====================================================================
async function abrirModalControlAvancePruebas(orgIdPreseleccionada = null) {
  if (!HABILITAR_MODO_PRUEBAS_SUPERADMIN) return;
  if (currentUser && currentUser.rol !== 'Super Administrador') {
    return mostrarToast('Acceso exclusivo para el Superadministrador.', 'advertencia');
  }

  await refrescarTodosSelectoresOrganizaciones(orgIdPreseleccionada);

  if (!allOrganizations || allOrganizations.length === 0) {
    mostrarToast('Primero crea al menos una institución en el Creador de Entornos.', 'advertencia');
    return;
  }

  const targetOrgId = orgIdPreseleccionada || allOrganizations[0].id;
  ['ctrl-avance-inst-org', 'ctrl-avance-grupo-org', 'ctrl-avance-usr-org'].forEach(id => {
    const sel = document.getElementById(id);
    if (sel) sel.value = String(targetOrgId);
  });

  alCambiarOrgControlInstitucion(targetOrgId);
  await cargarMentoresYCursosParaControlGrupo(targetOrgId);
  await cargarIntegrantesParaControlIndividual(targetOrgId);

  cambiarTabControlAvance('institucion');
  const modal = document.getElementById('modal-control-avance-pruebas');
  if (modal) modal.classList.remove('hidden');
  refrescarIconos();
}

function cambiarTabControlAvance(tab) {
  const mapa = {
    institucion: { btn: 'tab-btn-ctrl-inst', form: 'form-ctrl-avance-institucion' },
    grupo: { btn: 'tab-btn-ctrl-grupo', form: 'form-ctrl-avance-grupo' },
    integrante: { btn: 'tab-btn-ctrl-usr', form: 'form-ctrl-avance-integrante' }
  };
  Object.keys(mapa).forEach(k => {
    const b = document.getElementById(mapa[k].btn);
    const f = document.getElementById(mapa[k].form);
    if (k === tab) {
      if (b) b.className = 'px-4 py-2.5 text-xs font-extrabold border-b-2 border-amber-600 text-amber-800 flex items-center gap-1.5 whitespace-nowrap cursor-pointer';
      if (f) f.classList.remove('hidden');
    } else {
      if (b) b.className = 'px-4 py-2.5 text-xs font-bold border-b-2 border-transparent text-slate-500 hover:text-slate-800 flex items-center gap-1.5 whitespace-nowrap cursor-pointer';
      if (f) f.classList.add('hidden');
    }
  });
}

function alCambiarOrgControlInstitucion(orgId) {
  const org = (allOrganizations || []).find(o => parseInt(o.id) === parseInt(orgId));
  const pct = org ? Math.round((org.porcentaje_avance || 0) * 10) / 10 : 0;
  const r = document.getElementById('ctrl-avance-inst-range');
  const n = document.getElementById('ctrl-avance-inst-num');
  if (r) r.value = pct;
  if (n) n.value = pct;
}

async function cargarMentoresYCursosParaControlGrupo(orgId) {
  if (!orgId) return;
  const selMentor = document.getElementById('ctrl-avance-grupo-mentor');
  const selMat = document.getElementById('ctrl-avance-grupo-material');
  try {
    const [resInt, resMat] = await Promise.all([
      fetch(`${API_BASE}/api/organizaciones/${orgId}/integrantes-por-rol`),
      fetch(`${API_BASE}/api/material/catalogo`)
    ]);
    const dataInt = await resInt.json();
    const dataMat = await resMat.json();
    const mentores = dataInt.mentores || [];
    const materiales = dataMat.data || [];

    if (selMentor) {
      selMentor.innerHTML = `<option value="0">🌟 Todos los Aprendices de la Institución (${(dataInt.aprendices || []).length})</option>` +
        mentores.map(m => `<option value="${m.id}">👨‍🏫 Grupo de ${escapeHtml(m.nombre)} (${m.correo})</option>`).join('');
    }
    if (selMat) {
      selMat.innerHTML = `<option value="0">📚 Todas las Colecciones Asignadas</option>` +
        materiales.map(c => `<option value="${c.id}">📘 ${escapeHtml(c.titulo)} (${c.total_modulos || 3} mód.)</option>`).join('');
    }
  } catch (e) {
    console.warn('Error cargando mentores/cursos para control de grupo:', e);
  }
}

async function cargarIntegrantesParaControlIndividual(orgId) {
  if (!orgId) return;
  const selUsr = document.getElementById('ctrl-avance-usr-id');
  const selMat = document.getElementById('ctrl-avance-usr-material');
  try {
    const [resInt, resMat] = await Promise.all([
      fetch(`${API_BASE}/api/organizaciones/${orgId}/integrantes-por-rol`),
      fetch(`${API_BASE}/api/material/catalogo`)
    ]);
    const dataInt = await resInt.json();
    const dataMat = await resMat.json();
    const aprendices = dataInt.aprendices || [];
    const mentores = dataInt.mentores || [];
    const materiales = dataMat.data || [];

    if (selUsr) {
      const opciones = [
        ...aprendices.map(a => `<option value="${a.id}">🎓 [Aprendiz] ${escapeHtml(a.nombre)} (${a.correo})</option>`),
        ...mentores.map(m => `<option value="${m.id}">👨‍🏫 [Mentor] ${escapeHtml(m.nombre)} (${m.correo})</option>`)
      ];
      selUsr.innerHTML = opciones.length > 0
        ? opciones.join('')
        : '<option value="">Sin integrantes registrados en esta institución</option>';
    }
    if (selMat) {
      selMat.innerHTML = `<option value="0">📚 Todas las Colecciones Asignadas</option>` +
        materiales.map(c => `<option value="${c.id}">📘 ${escapeHtml(c.titulo)} (${c.total_modulos || 3} mód.)</option>`).join('');
    }
  } catch (e) {
    console.warn('Error cargando integrantes para control individual:', e);
  }
}

async function guardarControlAvanceInstitucion(event) {
  event.preventDefault();
  const orgId = parseInt(document.getElementById('ctrl-avance-inst-org')?.value);
  const pct = parseFloat(document.getElementById('ctrl-avance-inst-num')?.value || 0);
  const aplicar = Boolean(document.getElementById('ctrl-avance-inst-aplicar-aprendices')?.checked);
  if (!orgId) return mostrarToast('Selecciona una institución.', 'advertencia');

  try {
    const res = await fetch(`${API_BASE}/api/superadmin/control-avance/institucion`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        organizacion_id: orgId,
        porcentaje_avance: pct,
        aplicar_a_aprendices: aplicar,
        modo_calculo: 'manual'
      })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || 'Error al guardar avance institucional');

    mostrarToast(data.mensaje || '✓ Avance institucional guardado en Azure SQL.', 'exito');
    await sincronizarVistasTrasCambioAvance(orgId);
  } catch (err) {
    mostrarToast(err.message, 'error');
  }
}

async function restaurarAvanceAutomaticoInstitucion() {
  const orgId = parseInt(document.getElementById('ctrl-avance-inst-org')?.value);
  if (!orgId) return;
  try {
    const res = await fetch(`${API_BASE}/api/superadmin/control-avance/institucion`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        organizacion_id: orgId,
        porcentaje_avance: null,
        aplicar_a_aprendices: false,
        modo_calculo: 'automatico'
      })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || 'Error al restaurar cálculo');
    mostrarToast(data.mensaje || '✓ Cálculo automático restaurado.', 'info');
    await sincronizarVistasTrasCambioAvance(orgId);
  } catch (err) {
    mostrarToast(err.message, 'error');
  }
}

async function guardarControlAvanceGrupo(event) {
  event.preventDefault();
  const orgId = parseInt(document.getElementById('ctrl-avance-grupo-org')?.value);
  const mentorIdVal = parseInt(document.getElementById('ctrl-avance-grupo-mentor')?.value || 0);
  const matIdVal = parseInt(document.getElementById('ctrl-avance-grupo-material')?.value || 0);
  const pct = parseFloat(document.getElementById('ctrl-avance-grupo-num')?.value || 0);
  const estado = document.getElementById('ctrl-avance-grupo-estado')?.value || null;
  const tiempo = parseInt(document.getElementById('ctrl-avance-grupo-tiempo')?.value || 45);

  if (!orgId) return mostrarToast('Selecciona una institución.', 'advertencia');

  try {
    const res = await fetch(`${API_BASE}/api/superadmin/control-avance/grupo`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        organizacion_id: orgId,
        mentor_id: mentorIdVal > 0 ? mentorIdVal : null,
        material_id: matIdVal > 0 ? matIdVal : null,
        porcentaje_avance: pct,
        estado: estado,
        tiempo_dedicado_minutos: tiempo
      })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || 'Error al guardar progreso del grupo');

    mostrarToast(data.mensaje || '✓ Avance del grupo actualizado en Azure SQL.', 'exito');
    await sincronizarVistasTrasCambioAvance(orgId);
  } catch (err) {
    mostrarToast(err.message, 'error');
  }
}

async function guardarControlAvanceIntegrante(event) {
  event.preventDefault();
  const orgId = parseInt(document.getElementById('ctrl-avance-usr-org')?.value);
  const usrId = parseInt(document.getElementById('ctrl-avance-usr-id')?.value);
  const matIdVal = parseInt(document.getElementById('ctrl-avance-usr-material')?.value || 0);
  const pct = parseFloat(document.getElementById('ctrl-avance-usr-num')?.value || 0);
  const modRaw = document.getElementById('ctrl-avance-usr-modulos')?.value;
  const modulos = (modRaw !== '' && modRaw !== null && modRaw !== undefined) ? parseInt(modRaw) : null;
  const estado = document.getElementById('ctrl-avance-usr-estado')?.value || null;

  if (!usrId) return mostrarToast('Selecciona un integrante.', 'advertencia');

  try {
    const res = await fetch(`${API_BASE}/api/superadmin/control-avance/integrante`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        usuario_id: usrId,
        material_id: matIdVal > 0 ? matIdVal : null,
        porcentaje_avance: pct,
        modulos_completados: modulos,
        estado: estado,
        tiempo_dedicado_minutos: 45
      })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || 'Error al guardar progreso individual');

    mostrarToast(data.mensaje || '✓ Progreso individual actualizado en Azure SQL.', 'exito');
    await sincronizarVistasTrasCambioAvance(orgId);
  } catch (err) {
    mostrarToast(err.message, 'error');
  }
}

async function sincronizarVistasTrasCambioAvance(orgId = null) {
  await cargarNodosInstitucionales();
  await refrescarTodosSelectoresOrganizaciones();
  const selAnalitica = document.getElementById('select-analitica-org');
  const orgActualMet = selAnalitica ? parseInt(selAnalitica.value || 0) : 0;
  await cargarAnaliticaPorOrganizacion(orgActualMet);
  if (typeof cargarJerarquia3Columnas === 'function') cargarJerarquia3Columnas(orgId);
  if (typeof cargarAuditoria === 'function') cargarAuditoria();
}

function descargarBackupAuditoriaExcel() {
  mostrarToast('💾 Generando y descargando Copia de Seguridad (.xlsx) del Registro de Actividad desde Azure SQL...', 'info');
  const link = document.createElement('a');
  link.href = `${API_BASE}/api/auditoria/exportar-backup`;
  link.download = `backup_registro_actividad_${new Date().toISOString().slice(0, 10)}.xlsx`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

// =====================================================================
// BÓVEDA EXCLUSIVA DE AUDITORÍA & COMPLIANCE LEGAL (LEY 1581 DE 2012)
// =====================================================================
let bovedaLegalCache = {
  configuraciones: [],
  convenios: [],
  actas: [],
  snapshots: [],
  politicas: {}
};

function obtenerCorreoSolicitanteBoveda() {
  return String(currentUser?.correo || '').toLowerCase().trim();
}

function actualizarEstadoBotonCrearOrgLegal() {
  const chk = document.getElementById('check-legal-convenio-org');
  const btn = document.getElementById('btn-submit-crear-org');
  if (!btn) return;
  const habilitado = Boolean(chk && chk.checked);
  btn.disabled = !habilitado;
  if (habilitado) {
    btn.classList.remove('opacity-50', 'cursor-not-allowed');
  } else {
    btn.classList.add('opacity-50', 'cursor-not-allowed');
  }
}

function actualizarEstadoBotonExcelLegal() {
  const chk = document.getElementById('check-legal-habeas-excel');
  const btn = document.getElementById('btn-submit-excel');
  if (!btn) return;
  const habilitado = Boolean(chk && chk.checked);
  btn.disabled = !habilitado;
  if (habilitado) {
    btn.classList.remove('opacity-50', 'cursor-not-allowed');
  } else {
    btn.classList.add('opacity-50', 'cursor-not-allowed');
  }
}

function actualizarEstadoBotonExcelConvenioLegal() {
  const chk = document.getElementById('check-legal-habeas-convenio');
  const btn = document.getElementById('btn-submit-excel-convenio');
  if (!btn) return;
  const habilitado = Boolean(chk && chk.checked);
  btn.disabled = !habilitado;
  if (habilitado) {
    btn.classList.remove('opacity-50', 'cursor-not-allowed');
  } else {
    btn.classList.add('opacity-50', 'cursor-not-allowed');
  }
}

function abrirSelectorCargaBaseDatosDirecto() {
  const card = document.getElementById('card-carga-masiva-excel');
  const lbl = document.getElementById('lbl-toggle-carga-excel');
  const selFiltro = document.getElementById('select-filtro-org-jerarquia')?.value || '';
  if (card) {
    card.classList.remove('hidden');
    if (lbl) lbl.innerText = '✕ Ocultar Cargador de Base de Datos';
    refrescarTodosSelectoresOrganizaciones(selFiltro || null);
    const selExcel = document.getElementById('excel-org-select');
    if (selExcel && selFiltro) selExcel.value = selFiltro;
    card.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  refrescarIconos();
}

function cambiarTabBovedaLegal(tab) {
  const tabs = ['consultoria', 'instituciones', 'convenios', 'actas', 'snapshots', 'politicas'];
  tabs.forEach(tId => {
    const btn = document.getElementById(`btn-tab-boveda-${tId}`);
    const panel = document.getElementById(`tab-boveda-${tId}`);
    if (btn) {
      if (tId === tab) {
        btn.className = 'px-4 py-2.5 rounded-t-xl text-xs font-bold bg-[#0a192f] text-white flex items-center gap-2 cursor-pointer transition-all shadow-sm';
      } else {
        btn.className = 'px-4 py-2.5 rounded-t-xl text-xs font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 flex items-center gap-2 cursor-pointer transition-all';
      }
    }
    if (panel) {
      if (tId === tab) panel.classList.remove('hidden');
      else panel.classList.add('hidden');
    }
  });
  refrescarIconos();
}

async function cargarVistaBovedaLegal() {
  const correo = obtenerCorreoSolicitanteBoveda();
  if (!correo) return;

  const panelSuper = document.getElementById('panel-asignar-correo-boveda-legal');
  if (panelSuper) {
    if (currentUser?.rol === 'Super Administrador' || correo === 'alexander.nino.583@gmail.com') {
      panelSuper.classList.remove('hidden');
    } else {
      panelSuper.classList.add('hidden');
    }
  }

  try {
    const res = await fetch(`${API_BASE}/api/boveda-legal/estado?correo_solicitante=${encodeURIComponent(correo)}`);
    const json = await res.json();
    if (!res.ok) throw new Error(json.detail || 'Acceso restringido a la Bodega Legal');

    bovedaLegalCache.configuraciones = json.configuraciones_correo || [];
    bovedaLegalCache.convenios = json.convenios_institucionales || [];
    bovedaLegalCache.actas = json.actas_habeas_data || [];
    bovedaLegalCache.snapshots = json.snapshots_inmutables || [];
    bovedaLegalCache.politicas = json.politicas_oficiales || {};

    const resM = json.resumen || {};
    const elConv = document.getElementById('kpi-boveda-convenios');
    const elAct = document.getElementById('kpi-boveda-actas');
    const elTit = document.getElementById('kpi-boveda-titulares');
    const elSnap = document.getElementById('kpi-boveda-snapshots');
    if (elConv) elConv.innerText = resM.total_convenios ?? bovedaLegalCache.convenios.length;
    if (elAct) elAct.innerText = resM.total_actas_excel ?? bovedaLegalCache.actas.length;
    if (elTit) elTit.innerText = resM.total_titulares_procesados ?? 0;
    if (elSnap) elSnap.innerText = resM.total_snapshots ?? bovedaLegalCache.snapshots.length;

    renderizarCorreosAutorizadosBoveda(bovedaLegalCache.configuraciones, 'lista-correos-autorizados-boveda');
    renderizarCorreosAutorizadosBoveda(bovedaLegalCache.configuraciones, 'cfg-lista-correos-boveda');
    renderizarTablaBovedaConvenios(bovedaLegalCache.convenios);
    renderizarTablaBovedaActas(bovedaLegalCache.actas);
    renderizarTablaBovedaSnapshots(bovedaLegalCache.snapshots);
    renderizarPoliticasOficialesBoveda(bovedaLegalCache.politicas);
    await cargarCarpetasBodegaLegal();
    refrescarIconos();
  } catch (err) {
    mostrarToast(err.message, 'error');
  }
}

async function cargarCorreosAutorizadosBovedaEnConfig() {
  const correo = obtenerCorreoSolicitanteBoveda();
  if (!correo) return;
  try {
    const res = await fetch(`${API_BASE}/api/boveda-legal/estado?correo_solicitante=${encodeURIComponent(correo)}`);
    if (!res.ok) return;
    const json = await res.json();
    bovedaLegalCache.configuraciones = json.configuraciones_correo || [];
    renderizarCorreosAutorizadosBoveda(bovedaLegalCache.configuraciones, 'cfg-lista-correos-boveda');
    await cargarClaveBodegaLegalEnConfig();
  } catch (e) {
    console.warn('No se pudo cargar lista de correos legales en configuración:', e);
  }
}

async function cargarClaveBodegaLegalEnConfig() {
  try {
    const res = await fetch(`${API_BASE}/api/bodega-legal/info-clave`);
    if (!res.ok) return;
    const json = await res.json();
    const input = document.getElementById('input-clave-oficial-bodega');
    if (input && json.clave_actual) {
      input.value = json.clave_actual;
    }
  } catch (e) {
    console.warn('No se pudo precargar clave oficial de Bodega Legal:', e);
  }
}

function renderizarCorreosAutorizadosBoveda(lista, containerId) {
  const cont = document.getElementById(containerId);
  if (!cont) return;
  const activos = (lista || []).filter(c => Number(c.activo) === 1);
  if (activos.length === 0) {
    cont.innerHTML = `<span class="px-3 py-1 rounded-lg bg-slate-100 text-slate-600 text-xs font-medium">Solo Superadministrador (ningún correo jurídico externo asignado aún)</span>`;
    return;
  }
  const esSuper = currentUser?.rol === 'Super Administrador' || obtenerCorreoSolicitanteBoveda() === 'alexander.nino.583@gmail.com';
  cont.innerHTML = activos.map(c => `
    <div class="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white border border-amber-300 shadow-2xs text-xs">
      <i data-lucide="shield-check" class="w-3.5 h-3.5 text-emerald-600"></i>
      <span class="font-mono font-bold text-[#0a192f]">${escapeHtml(c.correo_autorizado)}</span>
      <span class="text-slate-500">(${escapeHtml(c.nombre_responsable || 'Auditor Legal')})</span>
      ${esSuper ? `
        <button type="button" onclick="revocarCorreoBovedaLegal(${c.id}, '${escapeHtml(c.correo_autorizado)}')" class="text-rose-600 hover:text-rose-800 font-bold ml-1 cursor-pointer" title="Revocar acceso legal">
          ✕
        </button>
      ` : ''}
    </div>
  `).join('');
  refrescarIconos();
}

function renderizarTablaBovedaConvenios(convenios) {
  const tbody = document.getElementById('tabla-boveda-convenios');
  if (!tbody) return;
  if (!convenios || convenios.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8" class="py-8 text-center text-slate-400">No hay registros de convenios institucionales aún. Cuando aprovisiones una institución en Creador de Entornos, quedará certificada aquí.</td></tr>`;
    return;
  }
  tbody.innerHTML = convenios.map(r => `
    <tr class="hover:bg-slate-50/90 transition-colors">
      <td class="py-3 px-3 font-mono font-bold text-slate-500">#${r.id}</td>
      <td class="py-3 px-3 font-mono text-[11px] text-slate-700 whitespace-nowrap">${escapeHtml(r.fecha_hora || '')}</td>
      <td class="py-3 px-3">
        <strong class="font-bold text-[#0a192f] block">${escapeHtml(r.organizacion_nombre || 'Institución')}</strong>
        <span class="text-[10px] text-slate-500 font-mono">ID Org: #${r.organizacion_id || '-'}</span>
      </td>
      <td class="py-3 px-3">
        ${r.logo_institucional ? `<img src="${r.logo_institucional}" class="w-9 h-9 rounded-lg object-contain border border-slate-200 bg-white p-0.5">` : `<span class="text-[10px] text-slate-400">Estándar</span>`}
      </td>
      <td class="py-3 px-3">
        <span class="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold">
          ${escapeHtml(r.estado_convenio || 'VIGENTE')}
        </span>
      </td>
      <td class="py-3 px-3 text-[11px]">
        <span class="font-mono font-semibold text-cyan-800 block">${escapeHtml(r.usuario_correo || '')}</span>
        <span class="text-[10px] text-slate-500 font-mono">IP: ${escapeHtml(r.ip_origen || 'N/A')}</span>
      </td>
      <td class="py-3 px-3 text-[11px] text-slate-600 max-w-xs">
        <span class="line-clamp-2" title="${escapeHtml(r.declaracion_legal || '')}">${escapeHtml(r.declaracion_legal || '')}</span>
      </td>
      <td class="py-3 px-3 font-mono text-[10px] text-slate-500">
        <span class="px-2 py-0.5 rounded bg-slate-100 border border-slate-200" title="${escapeHtml(r.hash_integridad || '')}">
          🔒 ${(r.hash_integridad || '').slice(0, 14)}...
        </span>
      </td>
    </tr>
  `).join('');
}

function renderizarTablaBovedaActas(actas) {
  const tbody = document.getElementById('tabla-boveda-actas');
  if (!tbody) return;
  if (!actas || actas.length === 0) {
    tbody.innerHTML = `<tr><td colspan="9" class="py-8 text-center text-slate-400">No se han registrado cargas de Excel aún. Cada importación de base de datos generará un Acta Habeas Data inalterable aquí.</td></tr>`;
    return;
  }
  tbody.innerHTML = actas.map(a => `
    <tr class="hover:bg-slate-50/90 transition-colors">
      <td class="py-3 px-3 font-mono font-bold text-emerald-800">#ACTA-${a.id}</td>
      <td class="py-3 px-3 font-mono text-[11px] text-slate-700 whitespace-nowrap">${escapeHtml(a.fecha_hora || '')}</td>
      <td class="py-3 px-3 font-mono text-[11px] text-slate-600">${escapeHtml(a.ip_origen || '')}</td>
      <td class="py-3 px-3 font-mono text-[11px] text-cyan-800 font-semibold">${escapeHtml(a.usuario_correo || '')}</td>
      <td class="py-3 px-3 font-bold text-[#0a192f]">${escapeHtml(a.organizacion_nombre || '')}</td>
      <td class="py-3 px-3 font-mono text-xs text-slate-700">${escapeHtml(a.archivo_nombre || '')}</td>
      <td class="py-3 px-3 font-extrabold text-purple-700">${a.cantidad_registros || 0} titulares</td>
      <td class="py-3 px-3">
        <span class="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold">
          ✓ Ley 1581 + Art. 7 Menores
        </span>
      </td>
      <td class="py-3 px-3 font-mono text-[10px] text-slate-500">
        <span class="px-2 py-0.5 rounded bg-slate-100 border border-slate-200" title="${escapeHtml(a.hash_integridad || '')}">
          🔒 ${(a.hash_integridad || '').slice(0, 14)}...
        </span>
      </td>
    </tr>
  `).join('');
}

function renderizarTablaBovedaSnapshots(snapshots) {
  const tbody = document.getElementById('tabla-boveda-snapshots');
  if (!tbody) return;
  if (!snapshots || snapshots.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8" class="py-8 text-center text-slate-400">No hay snapshots registrados aún. Puedes crear uno ahora o se generarán automáticamente antes de cualquier actualización o eliminación.</td></tr>`;
    return;
  }
  tbody.innerHTML = snapshots.map(s => `
    <tr class="hover:bg-slate-50/90 transition-colors">
      <td class="py-3 px-3 font-mono font-bold text-amber-800">#SNAP-${s.id}</td>
      <td class="py-3 px-3 font-mono text-[11px] text-slate-700 whitespace-nowrap">${escapeHtml(s.fecha_hora || '')}</td>
      <td class="py-3 px-3">
        <span class="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-900 border border-amber-300 text-[10px] font-bold">
          ${escapeHtml(s.operacion_origen || '')}
        </span>
      </td>
      <td class="py-3 px-3">
        <strong class="font-bold text-[#0a192f] block">${escapeHtml(s.entidad_afectada || '')}</strong>
        <span class="text-[11px] text-slate-500">${escapeHtml(s.descripcion || '')}</span>
      </td>
      <td class="py-3 px-3 font-mono text-[11px] text-slate-600">
        ${escapeHtml(s.usuario_correo || '')}<br>
        <span class="text-[10px] text-slate-400">IP: ${escapeHtml(s.ip_origen || '')}</span>
      </td>
      <td class="py-3 px-3 font-bold text-slate-700">${s.total_registros || 0} reg.</td>
      <td class="py-3 px-3 font-mono text-[10px] text-slate-500">
        🔒 ${(s.hash_sha256 || '').slice(0, 12)}...
      </td>
      <td class="py-3 px-3 text-right whitespace-nowrap">
        <div class="inline-flex items-center gap-1.5">
          <button type="button" onclick="descargarSnapshotBoveda(${s.id}, 'excel')" class="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold transition-all cursor-pointer">
            📊 .XLSX
          </button>
          <button type="button" onclick="descargarSnapshotBoveda(${s.id}, 'json')" class="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-[11px] font-bold transition-all cursor-pointer">
            { } .JSON
          </button>
        </div>
      </td>
    </tr>
  `).join('');
}

function renderizarPoliticasOficialesBoveda(politicas) {
  const cont = document.getElementById('contenedor-boveda-politicas');
  if (!cont) return;
  const entries = Object.entries(politicas || {});
  if (entries.length === 0) {
    cont.innerHTML = `<div class="p-6 text-center text-slate-400 col-span-full">Cargando políticas legales oficiales...</div>`;
    return;
  }
  cont.innerHTML = entries.map(([clave, doc]) => `
    <div class="corp-card p-6 border border-slate-200 flex flex-col justify-between space-y-4">
      <div>
        <div class="flex items-center justify-between gap-2 mb-2">
          <span class="px-2.5 py-0.5 rounded-full bg-purple-50 text-purple-800 border border-purple-200 text-[10px] font-extrabold uppercase">
            ${escapeHtml(doc.normativa || 'Ley 1581 de 2012')}
          </span>
          <span class="text-[10px] font-mono text-slate-400">${escapeHtml(doc.version || 'v2026.1')}</span>
        </div>
        <h4 class="text-sm font-extrabold text-[#0a192f] mb-3">${escapeHtml(doc.titulo || clave)}</h4>
        <pre class="p-4 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-700 whitespace-pre-wrap font-sans leading-relaxed max-h-72 overflow-y-auto">${escapeHtml(doc.contenido || '')}</pre>
      </div>
      <div class="pt-2 border-t border-slate-100 flex justify-end">
        <button type="button" onclick="descargarPoliticaOficialTexto('${clave}')" class="px-4 py-2 rounded-xl bg-[#0a192f] hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-2 cursor-pointer">
          <i data-lucide="download" class="w-3.5 h-3.5 text-cyan-400"></i>
          <span>Descargar Documento Oficial (.txt)</span>
        </button>
      </div>
    </div>
  `).join('');
  refrescarIconos();
}

async function guardarCorreoAutorizadoBovedaLegal(event) {
  event.preventDefault();
  const correoNuevo = document.getElementById('input-boveda-correo-autorizado')?.value.trim().toLowerCase();
  const nombreResp = document.getElementById('input-boveda-nombre-responsable')?.value.trim();
  const claveAcc = document.getElementById('input-boveda-clave-acceso')?.value || '';
  await enviarAutorizacionCorreoLegal(correoNuevo, nombreResp, claveAcc);
  if (document.getElementById('input-boveda-correo-autorizado')) document.getElementById('input-boveda-correo-autorizado').value = '';
  if (document.getElementById('input-boveda-clave-acceso')) document.getElementById('input-boveda-clave-acceso').value = '';
}

async function guardarCorreoLegalDesdeConfig(event) {
  event.preventDefault();
  const correoNuevo = document.getElementById('cfg-input-boveda-correo')?.value.trim().toLowerCase();
  const nombreResp = document.getElementById('cfg-input-boveda-nombre')?.value.trim();
  const claveAcc = document.getElementById('cfg-input-boveda-clave')?.value || '';
  await enviarAutorizacionCorreoLegal(correoNuevo, nombreResp, claveAcc);
  if (document.getElementById('cfg-input-boveda-correo')) document.getElementById('cfg-input-boveda-correo').value = '';
  if (document.getElementById('cfg-input-boveda-clave')) document.getElementById('cfg-input-boveda-clave').value = '';
}

async function enviarAutorizacionCorreoLegal(correoAutorizado, nombreResponsable, passwordAcceso) {
  if (!correoAutorizado) return mostrarToast('Ingresa el correo legal a autorizar.', 'advertencia');
  try {
    const res = await fetch(`${API_BASE}/api/boveda-legal/autorizar-correo`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        correo_solicitante: obtenerCorreoSolicitanteBoveda(),
        correo_autorizado: correoAutorizado,
        nombre_responsable: nombreResponsable || 'Auditor Legal & Compliance',
        password_acceso: passwordAcceso || null
      })
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.detail || 'Error al autorizar correo legal');
    mostrarToast(json.mensaje || `✓ Correo legal '${correoAutorizado}' autorizado en Azure SQL.`, 'exito');
    await cargarVistaBovedaLegal();
  } catch (err) {
    mostrarToast(err.message, 'error');
  }
}

async function revocarCorreoBovedaLegal(configId, correoTxt) {
  if (!confirm(`¿Revocar el acceso a la Bóveda Legal para el correo ${correoTxt}?`)) return;
  try {
    const correo = obtenerCorreoSolicitanteBoveda();
    const res = await fetch(`${API_BASE}/api/boveda-legal/autorizar-correo/${configId}?correo_solicitante=${encodeURIComponent(correo)}`, {
      method: 'DELETE'
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.detail || 'Error al revocar correo');
    mostrarToast(json.mensaje || '✓ Acceso legal revocado.', 'info');
    await cargarVistaBovedaLegal();
  } catch (err) {
    mostrarToast(err.message, 'error');
  }
}

async function crearSnapshotManualBovedaLegal() {
  const correo = obtenerCorreoSolicitanteBoveda();
  try {
    mostrarToast('📸 Generando Snapshot Inmutable en Azure SQL...', 'info');
    const res = await fetch(`${API_BASE}/api/boveda-legal/snapshots/crear-manual`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        correo_solicitante: correo,
        motivo: 'Snapshot inmutable manual generado desde Bóveda Legal & Compliance'
      })
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.detail || 'Error al crear snapshot');
    mostrarToast(json.mensaje || '✓ Snapshot inmutable creado y persistido en Azure SQL.', 'exito');
    await cargarVistaBovedaLegal();
    cambiarTabBovedaLegal('snapshots');
  } catch (err) {
    mostrarToast(err.message, 'error');
  }
}

function descargarSnapshotBoveda(snapshotId, formato) {
  const correo = obtenerCorreoSolicitanteBoveda();
  const endpoint = formato === 'json' ? 'descargar-json' : 'descargar-excel';
  window.location.href = `${API_BASE}/api/boveda-legal/snapshots/${snapshotId}/${endpoint}?correo_solicitante=${encodeURIComponent(correo)}`;
}

function descargarExpedienteCompletoBovedaLegal() {
  const correo = obtenerCorreoSolicitanteBoveda();
  mostrarToast('📥 Descargando Expediente Legal Completo (.xlsx) con Convenios, Actas Habeas Data, Snapshots y Políticas...', 'info');
  window.location.href = `${API_BASE}/api/boveda-legal/exportar-expediente-completo?correo_solicitante=${encodeURIComponent(correo)}`;
}

// =====================================================================
// BODEGA LEGAL & COMPLIANCE: SEGURIDAD (BLUR GATE) & 4 PESTAÑAS EN ESPAÑOL
// =====================================================================

let estadoBodegaDesbloqueada = false;
let bodegaLegalCarpetasCache = null;

function alternarVisibilidadClaveBlur() {
  const input = document.getElementById('input-blur-clave-bodega');
  const icono = document.getElementById('icono-ojo-blur');
  if (!input) return;
  if (input.type === 'password') {
    input.type = 'text';
    if (icono) icono.setAttribute('data-lucide', 'eye-off');
  } else {
    input.type = 'password';
    if (icono) icono.setAttribute('data-lucide', 'eye');
  }
  refrescarIconos();
}

function alternarVisibilidadNuevaClaveModal() {
  const input = document.getElementById('input-modal-nueva-clave-bodega');
  const icono = document.getElementById('icono-ojo-modal-clave');
  if (!input) return;
  if (input.type === 'password') {
    input.type = 'text';
    if (icono) icono.setAttribute('data-lucide', 'eye-off');
  } else {
    input.type = 'password';
    if (icono) icono.setAttribute('data-lucide', 'eye');
  }
  refrescarIconos();
}

function bloquearBodegaLegal() {
  estadoBodegaDesbloqueada = false;
  const blurGate = document.getElementById('bodega-legal-blur-gate');
  if (blurGate) {
    blurGate.classList.remove('hidden');
    blurGate.style.display = 'flex';
  }
  const inputClave = document.getElementById('input-blur-clave-bodega');
  if (inputClave) inputClave.value = '';
}

function bloquearBodegaLegalManual() {
  sessionStorage.removeItem('bodega_desbloqueada');
  estadoBodegaDesbloqueada = false;
  bloquearBodegaLegal();
  mostrarToast('Bodega Legal bloqueada de forma segura.', 'info');
}

async function verificarAccesoBodegaLegal(event) {
  if (event) event.preventDefault();
  const correo = (document.getElementById('input-blur-correo-bodega')?.value || 'diegoalexander.nino.583@hotmail.com').trim().toLowerCase();
  const password = document.getElementById('input-blur-clave-bodega')?.value || '';

  if (!password) {
    return mostrarToast('Por favor ingrese la contraseña de acceso.', 'advertencia');
  }

  try {
    mostrarToast('Verificando acceso a la Bodega Legal en Azure SQL...', 'info');
    const res = await fetch(`${API_BASE}/api/bodega-legal/verificar-clave`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ correo, password })
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.detail || 'Credenciales inválidas');

    estadoBodegaDesbloqueada = true;
    sessionStorage.setItem('bodega_desbloqueada', 'true');
    const blurGate = document.getElementById('bodega-legal-blur-gate');
    if (blurGate) {
      blurGate.classList.add('hidden');
      blurGate.style.display = 'none';
    }
    mostrarToast(`✓ ${json.mensaje || 'Acceso concedido a la Bodega Legal.'}`, 'exito');
    await cargarVistaBovedaLegal();
  } catch (err) {
    mostrarToast(err.message, 'error');
  }
}

function abrirModalCambiarClaveBodega() {
  const modal = document.getElementById('modal-cambiar-clave-bodega');
  if (modal) {
    modal.classList.remove('hidden');
    const inp1 = document.getElementById('input-modal-nueva-clave-bodega');
    const inp2 = document.getElementById('input-modal-confirmar-clave-bodega');
    if (inp1) inp1.value = '';
    if (inp2) inp2.value = '';
    refrescarIconos();
  }
}

async function ejecutarCambioClaveBodega(event) {
  if (event) event.preventDefault();
  const p1 = document.getElementById('input-modal-nueva-clave-bodega')?.value || '';
  const p2 = document.getElementById('input-modal-confirmar-clave-bodega')?.value || '';

  if (p1.length < 4) {
    return mostrarToast('La contraseña debe tener al menos 4 caracteres.', 'advertencia');
  }
  if (p1 !== p2) {
    return mostrarToast('Las contraseñas no coinciden. Verifíquelas.', 'advertencia');
  }

  try {
    mostrarToast('Actualizando contraseña de Bodega Legal en Azure SQL Database...', 'info');
    const res = await fetch(`${API_BASE}/api/bodega-legal/actualizar-clave`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password_nueva: p1 })
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.detail || 'Error al actualizar contraseña');

    mostrarToast(`✓ ${json.mensaje || 'Contraseña de Bodega Legal actualizada en Azure SQL.'}`, 'exito');
    cerrarModal('modal-cambiar-clave-bodega');
  } catch (err) {
    mostrarToast(err.message, 'error');
  }
}

function cambiarTabBodegaLegal(tabId) {
  const tabs = ['doc-legal', 'carpetas-inst'];
  tabs.forEach(t => {
    const btn = document.getElementById(`btn-tab-boveda-${t}`);
    const sec = document.getElementById(`tab-boveda-${t}`);
    if (btn) {
      if (t === tabId) btn.classList.add('active');
      else btn.classList.remove('active');
    }
    if (sec) {
      if (t === tabId) sec.classList.remove('hidden');
      else sec.classList.add('hidden');
    }
  });
  refrescarIconos();
}

async function cargarVistaBovedaLegal() {
  const correo = obtenerCorreoSolicitanteBoveda() || 'diegoalexander.nino.583@hotmail.com';
  try {
    const [resEstado, resCarpetas] = await Promise.all([
      fetch(`${API_BASE}/api/boveda-legal/estado?correo_solicitante=${encodeURIComponent(correo)}`),
      fetch(`${API_BASE}/api/bodega-legal/carpetas?correo_solicitante=${encodeURIComponent(correo)}`)
    ]);

    const jsonEstado = await resEstado.json();
    const jsonCarpetas = await resCarpetas.json();

    if (!resEstado.ok) throw new Error(jsonEstado.detail || 'Error cargando estado legal');

    bovedaLegalCache.configuraciones = jsonEstado.configuraciones_correo || [];
    bovedaLegalCache.convenios = jsonEstado.convenios_institucionales || [];
    bovedaLegalCache.actas = jsonEstado.actas_habeas_data || [];
    bovedaLegalCache.snapshots = jsonEstado.snapshots_inmutables || [];
    bovedaLegalCache.politicas = jsonEstado.politicas_oficiales || {};
    bodegaLegalCarpetasCache = jsonCarpetas;

    // Actualizar contadores KPIs limpios
    const politicasArchivos = jsonCarpetas.documentacion_legal?.politicas_empresa?.archivos || [];
    const legalesArchivos = jsonCarpetas.documentacion_legal?.legales_empresa?.archivos || [];
    const totalDocsEmpresa = politicasArchivos.length + legalesArchivos.length;

    let totalDocsInstituciones = 0;
    (jsonCarpetas.instituciones || []).forEach(inst => {
      totalDocsInstituciones += (inst.archivos || []).length;
    });

    const granTotalArchivos = totalDocsEmpresa + totalDocsInstituciones;

    const elTotal = document.getElementById('kpi-boveda-total-archivos');
    const elDocsEmpresa = document.getElementById('kpi-boveda-docs-empresa');
    const elCarpetasInst = document.getElementById('kpi-boveda-carpetas-inst');

    if (elTotal) elTotal.innerText = granTotalArchivos;
    if (elDocsEmpresa) elDocsEmpresa.innerText = totalDocsEmpresa;
    if (elCarpetasInst) elCarpetasInst.innerText = (jsonCarpetas.instituciones || []).length;

    // 1. Renderizar Pestaña 1: Políticas de Empresa y Documentos Legales Subidos
    renderizarTablasDocumentacionLegal(jsonCarpetas.documentacion_legal);

    // 2. Renderizar Pestaña 2: Selector y Carpetas por Institución
    poblarSelectorCarpetasInstitucionales(jsonCarpetas.instituciones || []);

    // 3. Poblar instituciones en el modal de añadir archivo
    poblarSelectInstitucionesModalBodega();

    refrescarIconos();
  } catch (err) {
    mostrarToast(err.message, 'error');
  }
}

function renderizarTablasDocumentacionLegal(docLegal) {
  const tbodyPoliticas = document.getElementById('tabla-boveda-politicas-subidas');
  const tbodyLegales = document.getElementById('tabla-boveda-legales-subidos');

  const politicasArchivos = docLegal?.politicas_empresa?.archivos || [];
  const legalesArchivos = docLegal?.legales_empresa?.archivos || [];

  if (tbodyPoliticas) {
    if (politicasArchivos.length === 0) {
      tbodyPoliticas.innerHTML = `<tr><td colspan="5" class="py-4 text-center text-slate-400">Sin políticas adicionales subidas. Utilice "+ Añadir Política (.pdf)" para incorporar documentos PDF.</td></tr>`;
    } else {
      tbodyPoliticas.innerHTML = politicasArchivos.map(p => `
        <tr class="hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors">
          <td class="py-2.5 px-3 font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <i data-lucide="shield-check" class="w-4 h-4 text-amber-600 dark:text-amber-400"></i>
            <span>${escapeHtml(p.nombre_archivo)}</span>
          </td>
          <td class="py-2.5 px-3 text-slate-600 dark:text-slate-300">${escapeHtml(p.descripcion || 'Política Institucional')}</td>
          <td class="py-2.5 px-3 text-slate-500 dark:text-slate-400 font-mono">${formatearTamanoBytes(p.tamano_bytes)}</td>
          <td class="py-2.5 px-3 text-slate-500 dark:text-slate-400 font-mono text-[11px]">${escapeHtml(p.fecha_subida || '')}</td>
          <td class="py-2.5 px-3 text-right whitespace-nowrap">
            <div class="inline-flex items-center gap-1.5">
              <button type="button" onclick="descargarArchivoBodegaLegal(${p.id})" class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-[#0a192f] dark:text-white text-xs font-bold transition-all inline-flex items-center gap-1 cursor-pointer" title="Descargar PDF">
                <i data-lucide="download" class="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400"></i>
                <span>PDF</span>
              </button>
              <button type="button" onclick="renombrarArchivoBodegaLegal(${p.id}, '${escapeHtml(p.descripcion || p.nombre_archivo)}')" class="p-1 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-all cursor-pointer" title="Renombrar / editar descripción">
                <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
              </button>
              <button type="button" onclick="eliminarArchivoBodegaLegal(${p.id}, '${escapeHtml(p.nombre_archivo)}')" class="p-1 rounded-lg bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/60 dark:hover:bg-rose-900/60 text-rose-700 dark:text-rose-300 transition-all cursor-pointer" title="Eliminar de forma auditada">
                <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
              </button>
            </div>
          </td>
        </tr>
      `).join('');
    }
  }

  if (tbodyLegales) {
    if (legalesArchivos.length === 0) {
      tbodyLegales.innerHTML = `<tr><td colspan="5" class="py-4 text-center text-slate-400">Sin documentos legales adicionales subidos. Utilice "+ Añadir Documento Legal (.pdf)" para subir archivos en PDF.</td></tr>`;
    } else {
      tbodyLegales.innerHTML = legalesArchivos.map(l => `
        <tr class="hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors">
          <td class="py-2.5 px-3 font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <i data-lucide="file-text" class="w-4 h-4 text-cyan-600 dark:text-cyan-400"></i>
            <span>${escapeHtml(l.nombre_archivo)}</span>
          </td>
          <td class="py-2.5 px-3 text-slate-600 dark:text-slate-300">${escapeHtml(l.descripcion || 'Documento Legal de Empresa')}</td>
          <td class="py-2.5 px-3 text-slate-500 dark:text-slate-400 font-mono">${formatearTamanoBytes(l.tamano_bytes)}</td>
          <td class="py-2.5 px-3 text-slate-500 dark:text-slate-400 font-mono text-[11px]">${escapeHtml(l.fecha_subida || '')}</td>
          <td class="py-2.5 px-3 text-right whitespace-nowrap">
            <div class="inline-flex items-center gap-1.5">
              <button type="button" onclick="descargarArchivoBodegaLegal(${l.id})" class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-[#0a192f] dark:text-white text-xs font-bold transition-all inline-flex items-center gap-1 cursor-pointer" title="Descargar PDF">
                <i data-lucide="download" class="w-3.5 h-3.5 text-blue-600 dark:text-blue-400"></i>
                <span>PDF</span>
              </button>
              <button type="button" onclick="renombrarArchivoBodegaLegal(${l.id}, '${escapeHtml(l.descripcion || l.nombre_archivo)}')" class="p-1 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-all cursor-pointer" title="Renombrar / editar descripción">
                <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
              </button>
              <button type="button" onclick="eliminarArchivoBodegaLegal(${l.id}, '${escapeHtml(l.nombre_archivo)}')" class="p-1 rounded-lg bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/60 dark:hover:bg-rose-900/60 text-rose-700 dark:text-rose-300 transition-all cursor-pointer" title="Eliminar de forma auditada">
                <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
              </button>
            </div>
          </td>
        </tr>
      `).join('');
    }
  }
}

function poblarSelectorCarpetasInstitucionales(instituciones) {
  const selectInst = document.getElementById('select-institucion-carpeta-bodega');
  if (!selectInst) return;
  const valActual = selectInst.value;
  selectInst.innerHTML = `<option value="">Seleccionar Carpeta Institucional (${instituciones.length} entidades)...</option>` +
    instituciones.map(inst => `
      <option value="${inst.organizacion_id}" ${String(inst.organizacion_id) === String(valActual) ? 'selected' : ''}>
        🏢 ${escapeHtml(inst.nombre)} (${inst.total_archivos || 0} docs, ${inst.total_actas_habeas || 0} actas)
      </option>
    `).join('');

  if (!valActual && instituciones.length > 0) {
    selectInst.value = instituciones[0].organizacion_id;
    seleccionarCarpetaInstitucionalBodega(instituciones[0].organizacion_id);
  } else if (valActual) {
    seleccionarCarpetaInstitucionalBodega(valActual);
  }
}

function seleccionarCarpetaInstitucionalBodega(orgId) {
  const contenedor = document.getElementById('contenedor-detalle-carpeta-institucional');
  if (!contenedor) return;
  if (!orgId || !bodegaLegalCarpetasCache) {
    contenedor.innerHTML = `<div class="p-8 text-center text-slate-400">Seleccione una institución arriba para explorar su carpeta digital.</div>`;
    return;
  }

  const org = (bodegaLegalCarpetasCache.instituciones || []).find(o => String(o.organizacion_id) === String(orgId));
  if (!org) {
    contenedor.innerHTML = `<div class="p-8 text-center text-slate-400">Carpeta de la institución no encontrada.</div>`;
    return;
  }

  const contratos = org.contratos || [];
  const conveniosArchivos = org.convenios_archivos || [];
  const actasArchivos = org.actas_archivos || [];
  const convenios = org.convenios || [];
  const actasHabeas = org.actas_habeas || [];
  const autorizaciones = org.autorizaciones || [];

  const renderTarjetaArchivoPDF = (item, colorClass = 'slate') => {
    const tituloMostrar = item.descripcion && item.descripcion.trim() ? item.descripcion.trim() : item.nombre_archivo;
    return `
      <div class="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs flex items-center justify-between gap-2">
        <div class="min-w-0">
          <p class="font-bold text-slate-800 dark:text-slate-100 truncate" title="${escapeHtml(tituloMostrar)}">${escapeHtml(tituloMostrar)}</p>
          <p class="text-[10px] text-slate-500 dark:text-slate-400 font-mono truncate">${escapeHtml(item.nombre_archivo)} · ${formatearTamanoBytes(item.tamano_bytes)}</p>
        </div>
        <div class="flex items-center gap-1 shrink-0">
          <button type="button" onclick="descargarArchivoBodegaLegal(${item.id})" class="p-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-cyan-50 dark:hover:bg-slate-700 text-cyan-700 dark:text-cyan-400 cursor-pointer" title="Descargar PDF">
            <i data-lucide="download" class="w-3.5 h-3.5"></i>
          </button>
          <button type="button" onclick="renombrarArchivoBodegaLegal(${item.id}, '${escapeHtml(tituloMostrar)}')" class="p-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-amber-50 dark:hover:bg-slate-700 text-amber-700 dark:text-amber-400 cursor-pointer" title="Renombrar">
            <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
          </button>
          <button type="button" onclick="eliminarArchivoBodegaLegal(${item.id}, '${escapeHtml(item.nombre_archivo)}')" class="p-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-rose-50 dark:hover:bg-rose-900/50 text-rose-700 dark:text-rose-400 cursor-pointer" title="Eliminar">
            <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
          </button>
        </div>
      </div>
    `;
  };

  contenedor.innerHTML = `
    <!-- ENCABEZADO CARPETA INSTITUCIONAL -->
    <div class="p-5 rounded-2xl bg-gradient-to-r from-slate-900 to-[#0a192f] text-white flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-md">
      <div class="flex items-center gap-3">
        <div class="w-12 h-12 rounded-xl bg-white/10 flex items-center justify-center p-1.5 shrink-0">
          ${org.logo_url ? `<img src="${org.logo_url}" class="w-full h-full object-contain">` : `<i data-lucide="building-2" class="w-6 h-6 text-cyan-400"></i>`}
        </div>
        <div>
          <span class="px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 text-[10px] font-extrabold uppercase">${escapeHtml(org.tipo_organizacion)}</span>
          <h2 class="text-lg font-black text-white mt-0.5">${escapeHtml(org.nombre)}</h2>
          <p class="text-xs text-slate-300 font-mono">Dominio: @${escapeHtml(org.dominio_permitido)} · Cupos: ${Number(org.licencias_asignadas || 500).toLocaleString('es-CO')}</p>
        </div>
      </div>
      <div class="flex items-center gap-2">
        <button type="button" onclick="abrirModalSubirArchivoSeccion('institucion', ${org.organizacion_id}, 'INST_CONTRATOS')" class="px-3.5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold transition-all shadow-sm flex items-center gap-1.5 cursor-pointer">
          <i data-lucide="plus-circle" class="w-4 h-4"></i>
          <span>+ Añadir PDF</span>
        </button>
      </div>
    </div>

    <!-- 4 SUB-SECCIONES DE LA CARPETA INSTITUCIONAL (CON + AÑADIR, DESCARGAR PDF, RENOMBRAR Y ELIMINAR) -->
    <div class="grid grid-cols-1 lg:grid-cols-4 gap-4">
      <!-- 1. CONTRATOS FIRMADOS -->
      <div class="p-4 rounded-2xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700 shadow-2xs space-y-3">
        <div class="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
          <h4 class="text-xs font-bold text-[#0a192f] dark:text-white flex items-center gap-1.5">
            <i data-lucide="file-check" class="w-4 h-4 text-cyan-600 dark:text-cyan-400"></i>
            <span>Contratos (${contratos.length})</span>
          </h4>
          <button type="button" onclick="abrirModalSubirArchivoSeccion('institucion', ${org.organizacion_id}, 'INST_CONTRATOS')" class="px-2 py-1 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-[10px] font-bold flex items-center gap-1 cursor-pointer">
            <i data-lucide="plus" class="w-3 h-3"></i>
            <span>Añadir</span>
          </button>
        </div>
        <div class="space-y-2 max-h-64 overflow-y-auto">
          ${contratos.length === 0 ? `<p class="text-xs text-slate-400 py-3 text-center">Sin contratos PDF subidos.</p>` : contratos.map(c => renderTarjetaArchivoPDF(c)).join('')}
        </div>
      </div>

      <!-- 2. CONVENIOS REGISTRADOS -->
      <div class="p-4 rounded-2xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700 shadow-2xs space-y-3">
        <div class="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
          <h4 class="text-xs font-bold text-[#0a192f] dark:text-white flex items-center gap-1.5">
            <i data-lucide="building-2" class="w-4 h-4 text-blue-600 dark:text-blue-400"></i>
            <span>Convenios (${conveniosArchivos.length + convenios.length})</span>
          </h4>
          <button type="button" onclick="abrirModalSubirArchivoSeccion('institucion', ${org.organizacion_id}, 'INST_CONVENIOS')" class="px-2 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-[10px] font-bold flex items-center gap-1 cursor-pointer">
            <i data-lucide="plus" class="w-3 h-3"></i>
            <span>Añadir</span>
          </button>
        </div>
        <div class="space-y-2 max-h-64 overflow-y-auto">
          ${(conveniosArchivos.length === 0 && convenios.length === 0) ? `<p class="text-xs text-slate-400 py-3 text-center">Sin convenios PDF subidos.</p>` : ''}
          ${conveniosArchivos.map(cvf => renderTarjetaArchivoPDF(cvf)).join('')}
          ${convenios.map(cv => `
            <div class="p-2.5 rounded-xl bg-blue-50/60 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-xs flex items-center justify-between gap-2">
              <div class="min-w-0">
                <span class="font-bold text-blue-900 dark:text-blue-200 block truncate">${escapeHtml(cv.estado_convenio || 'CONVENIO VIGENTE')}</span>
                <p class="text-[10px] font-mono text-slate-500 dark:text-slate-400 truncate">SHA: ${cv.hash_integridad?.slice(0, 14)}...</p>
              </div>
              <div class="flex items-center gap-1 shrink-0">
                <button type="button" onclick="descargarRegistroBovedaLegalPdf(${cv.id})" class="p-1 rounded-lg bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-700 hover:bg-blue-50 text-blue-700 dark:text-blue-300 cursor-pointer" title="Descargar PDF">
                  <i data-lucide="download" class="w-3.5 h-3.5"></i>
                </button>
                <button type="button" onclick="eliminarRegistroBovedaLegal(${cv.id}, 'Convenio #${cv.id}')" class="p-1 rounded-lg bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-700 hover:bg-rose-50 text-rose-700 dark:text-rose-400 cursor-pointer" title="Eliminar registro">
                  <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                </button>
              </div>
            </div>
          `).join('')}
        </div>
      </div>

      <!-- 3. ACTAS PREVIAS -->
      <div class="p-4 rounded-2xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700 shadow-2xs space-y-3">
        <div class="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
          <h4 class="text-xs font-bold text-[#0a192f] dark:text-white flex items-center gap-1.5">
            <i data-lucide="scale" class="w-4 h-4 text-emerald-600 dark:text-emerald-400"></i>
            <span>Actas Previas (${actasArchivos.length + actasHabeas.length})</span>
          </h4>
          <button type="button" onclick="abrirModalSubirArchivoSeccion('institucion', ${org.organizacion_id}, 'INST_ACTAS')" class="px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-bold flex items-center gap-1 cursor-pointer">
            <i data-lucide="plus" class="w-3 h-3"></i>
            <span>Añadir</span>
          </button>
        </div>
        <div class="space-y-2 max-h-64 overflow-y-auto">
          ${(actasArchivos.length === 0 && actasHabeas.length === 0) ? `<p class="text-xs text-slate-400 py-3 text-center">Sin actas previas en PDF.</p>` : ''}
          ${actasArchivos.map(af => renderTarjetaArchivoPDF(af)).join('')}
          ${actasHabeas.map(a => `
            <div class="p-2.5 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs flex items-center justify-between gap-2">
              <div class="min-w-0">
                <span class="font-bold text-emerald-900 dark:text-emerald-200 block truncate">Acta #${a.id} (${a.cantidad_registros || 0} tit.)</span>
                <p class="text-[10px] font-mono text-slate-500 dark:text-slate-400 truncate">SHA: ${a.hash_integridad?.slice(0, 14)}...</p>
              </div>
              <div class="flex items-center gap-1 shrink-0">
                <button type="button" onclick="descargarRegistroBovedaLegalPdf(${a.id})" class="p-1 rounded-lg bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-700 hover:bg-emerald-50 text-emerald-700 dark:text-emerald-300 cursor-pointer" title="Descargar PDF">
                  <i data-lucide="download" class="w-3.5 h-3.5"></i>
                </button>
                <button type="button" onclick="eliminarRegistroBovedaLegal(${a.id}, 'Acta #${a.id}')" class="p-1 rounded-lg bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-700 hover:bg-rose-50 text-rose-700 dark:text-rose-400 cursor-pointer" title="Eliminar acta">
                  <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                </button>
              </div>
            </div>
          `).join('')}
        </div>
      </div>

      <!-- 4. AUTORIZACIONES -->
      <div class="p-4 rounded-2xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700 shadow-2xs space-y-3">
        <div class="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
          <h4 class="text-xs font-bold text-[#0a192f] dark:text-white flex items-center gap-1.5">
            <i data-lucide="user-check" class="w-4 h-4 text-purple-600 dark:text-purple-400"></i>
            <span>Autorizaciones (${autorizaciones.length})</span>
          </h4>
          <button type="button" onclick="abrirModalSubirArchivoSeccion('institucion', ${org.organizacion_id}, 'INST_AUTORIZACIONES')" class="px-2 py-1 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-[10px] font-bold flex items-center gap-1 cursor-pointer">
            <i data-lucide="plus" class="w-3 h-3"></i>
            <span>Añadir</span>
          </button>
        </div>
        <div class="space-y-2 max-h-64 overflow-y-auto">
          ${autorizaciones.length === 0 ? `<p class="text-xs text-slate-400 py-3 text-center">Sin autorizaciones PDF subidas.</p>` : autorizaciones.map(aut => renderTarjetaArchivoPDF(aut)).join('')}
        </div>
      </div>
    </div>
  `;
  refrescarIconos();
}

function renderizarHistorialTrazabilidad(historial) {
  const tbody = document.getElementById('tabla-boveda-historial-trazabilidad');
  if (!tbody) return;
  if (!historial || historial.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" class="py-8 text-center text-slate-400">Sin eventos de auditoría registrados aún.</td></tr>`;
    return;
  }

  tbody.innerHTML = historial.map(h => {
    let badgeColor = 'bg-slate-100 text-slate-800 border-slate-200';
    if (h.categoria === 'CONVENIO_INSTITUCIONAL') badgeColor = 'bg-blue-50 text-blue-800 border-blue-200';
    else if (h.categoria === 'ACTA_HABEAS_DATA_EXCEL') badgeColor = 'bg-emerald-50 text-emerald-800 border-emerald-200';
    else if (h.categoria === 'CREACION_DOCUMENTO_LEGAL') badgeColor = 'bg-amber-50 text-amber-800 border-amber-200';
    else if (h.categoria === 'ELIMINACION_DOCUMENTO_LEGAL') badgeColor = 'bg-rose-50 text-rose-800 border-rose-200';

    return `
      <tr class="hover:bg-slate-50 transition-colors">
        <td class="py-3 px-3 font-mono font-bold text-slate-500">#${h.id}</td>
        <td class="py-3 px-3 font-mono text-[11px] text-slate-700 whitespace-nowrap">${escapeHtml(h.fecha_hora || '')}</td>
        <td class="py-3 px-3">
          <span class="px-2 py-0.5 rounded-full ${badgeColor} border text-[10px] font-bold">
            ${escapeHtml(h.categoria)}
          </span>
        </td>
        <td class="py-3 px-3">
          <strong class="font-bold text-[#0a192f] block text-xs">${escapeHtml(h.organizacion_nombre || 'Consultoría EdTech')}</strong>
        </td>
        <td class="py-3 px-3 text-[11px]">
          <span class="font-mono text-cyan-800 font-semibold block">${escapeHtml(h.correo_responsable || '')}</span>
          <span class="text-[10px] text-slate-400 font-mono">IP: ${escapeHtml(h.direccion_ip || '127.0.0.1')}</span>
        </td>
        <td class="py-3 px-3 text-[11px] text-slate-600 max-w-sm">
          <span class="line-clamp-2" title="${escapeHtml(h.declaracion_legal || '')}">${escapeHtml(h.declaracion_legal || '')}</span>
        </td>
        <td class="py-3 px-3 font-mono text-[10px] text-slate-500 whitespace-nowrap">
          <span class="px-2 py-0.5 rounded bg-slate-100 border border-slate-200" title="${escapeHtml(h.hash_integridad || '')}">
            🔒 ${(h.hash_integridad || '').slice(0, 14)}...
          </span>
        </td>
      </tr>
    `;
  }).join('');
}

function renderizarTablaBovedaSnapshots(snapshots) {
  const tbody = document.getElementById('tabla-boveda-snapshots');
  if (!tbody) return;
  if (!snapshots || snapshots.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8" class="py-8 text-center text-slate-400">No hay snapshots registrados aún. Puede generar uno con el botón superior.</td></tr>`;
    return;
  }

  tbody.innerHTML = snapshots.map(s => `
    <tr class="hover:bg-slate-50 transition-colors">
      <td class="py-3 px-3 font-mono font-bold text-amber-800">#SNAP-${s.id}</td>
      <td class="py-3 px-3 font-mono text-[11px] text-slate-700 whitespace-nowrap">${escapeHtml(s.fecha_hora || '')}</td>
      <td class="py-3 px-3">
        <span class="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-900 border border-amber-300 text-[10px] font-bold">
          ${escapeHtml(s.operacion_origen || 'BACKUP')}
        </span>
      </td>
      <td class="py-3 px-3">
        <strong class="font-bold text-[#0a192f] block text-xs">${escapeHtml(s.entidad_afectada || 'Plataforma')}</strong>
        <span class="text-[10px] text-slate-500">${escapeHtml(s.entidad_nombre || '')}</span>
      </td>
      <td class="py-3 px-3 font-mono text-[11px] text-slate-600">
        ${escapeHtml(s.correo_responsable || '')}<br>
        <span class="text-[10px] text-slate-400">IP: ${escapeHtml(s.direccion_ip || '')}</span>
      </td>
      <td class="py-3 px-3 font-bold text-slate-700 text-xs">${s.total_registros_respaldados || s.total_registros || 0} reg.</td>
      <td class="py-3 px-3 font-mono text-[10px] text-slate-500 whitespace-nowrap">
        🔒 ${(s.hash_integridad || s.hash_sha256 || '').slice(0, 12)}...
      </td>
      <td class="py-3 px-3 text-right whitespace-nowrap">
        <div class="inline-flex items-center gap-1.5">
          <button type="button" onclick="descargarSnapshotBoveda(${s.id}, 'excel')" class="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold transition-all cursor-pointer">
            📊 .XLSX
          </button>
          <button type="button" onclick="descargarSnapshotBoveda(${s.id}, 'json')" class="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-[11px] font-bold transition-all cursor-pointer">
            { } .JSON
          </button>
        </div>
      </td>
    </tr>
  `).join('');
}

async function subirDocumentoLegalDirecto(event, categoria) {
  if (event) event.preventDefault();
  let fileInput = null;
  let descInput = null;

  if (categoria === 'POLITICAS_EMPRESA') {
    fileInput = document.getElementById('file-politica-nueva');
    descInput = document.getElementById('desc-politica-nueva');
  } else {
    fileInput = document.getElementById('file-doc-legal-nuevo');
    descInput = document.getElementById('desc-doc-legal-nuevo');
  }

  if (!fileInput || !fileInput.files.length) {
    return mostrarToast('Por favor seleccione un archivo para subir.', 'advertencia');
  }

  const fd = new FormData();
  fd.append('archivo', fileInput.files[0]);
  fd.append('categoria', categoria);
  fd.append('descripcion', descInput?.value || '');
  fd.append('correo_responsable', currentUser?.correo || 'diegoalexander.nino.583@hotmail.com');

  try {
    mostrarToast('Subiendo documento y certificando en Azure SQL...', 'info');
    const res = await fetch(`${API_BASE}/api/bodega-legal/subir-documento-legal`, {
      method: 'POST',
      body: fd
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.detail || 'Error al subir documento');

    mostrarToast(`✓ ${json.mensaje || 'Documento guardado y certificado en la Bodega Legal.'}`, 'exito');
    fileInput.value = '';
    if (descInput) descInput.value = '';

    const wrapP = document.getElementById('form-subir-politica-wrapper');
    const wrapL = document.getElementById('form-subir-doc-legal-wrapper');
    if (wrapP) wrapP.classList.add('hidden');
    if (wrapL) wrapL.classList.add('hidden');

    await cargarVistaBovedaLegal();
  } catch (err) {
    mostrarToast(err.message, 'error');
  }
}

async function subirDocumentoInstitucionDirecto(event, orgId) {
  if (event) event.preventDefault();
  const tipoSelect = document.getElementById(`select-tipo-doc-inst-${orgId}`);
  const fileInput = document.getElementById(`file-doc-inst-${orgId}`);
  const descInput = document.getElementById(`desc-doc-inst-${orgId}`);

  if (!fileInput || !fileInput.files.length) {
    return mostrarToast('Seleccione el archivo a subir.', 'advertencia');
  }

  const fd = new FormData();
  fd.append('organizacion_id', orgId);
  fd.append('archivo', fileInput.files[0]);
  fd.append('tipo_documento', tipoSelect?.value || 'Contrato Firmado');
  fd.append('descripcion', descInput?.value || '');
  fd.append('correo_responsable', currentUser?.correo || 'diegoalexander.nino.583@hotmail.com');

  try {
    mostrarToast('Subiendo documento a la carpeta institucional...', 'info');
    const res = await fetch(`${API_BASE}/api/bodega-legal/subir-documento-institucion`, {
      method: 'POST',
      body: fd
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.detail || 'Error al subir documento');

    mostrarToast(`✓ ${json.mensaje || 'Documento persistido en la carpeta institucional.'}`, 'exito');
    fileInput.value = '';
    if (descInput) descInput.value = '';
    await cargarVistaBovedaLegal();
  } catch (err) {
    mostrarToast(err.message, 'error');
  }
}

function esArchivoPDFValido(file) {
  if (!file) return false;
  const nombre = String(file.name || '').trim().toLowerCase();
  const tipo = String(file.type || '').trim().toLowerCase();
  return nombre.endsWith('.pdf') || tipo === 'application/pdf';
}

async function renombrarArchivoBodegaLegal(archivoId, nombreActual) {
  const nuevoNombre = prompt('Nuevo nombre o descripción para el documento PDF:', nombreActual || '');
  if (nuevoNombre === null) return;
  const limpio = nuevoNombre.trim();
  if (!limpio) {
    return mostrarToast('El nombre/descripción no puede estar vacío.', 'advertencia');
  }
  try {
    const res = await fetch(`${API_BASE}/api/bodega-legal/renombrar-archivo/${archivoId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        descripcion: limpio,
        correo_responsable: currentUser?.correo || 'diego.alexander.nino.583@hotmail.com'
      })
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.detail || 'Error al renombrar documento');
    mostrarToast(`✓ ${json.mensaje || 'Documento actualizado con éxito.'}`, 'exito');
    await cargarVistaBovedaLegal();
  } catch (err) {
    mostrarToast(err.message, 'error');
  }
}

async function eliminarRegistroBovedaLegal(registroId, etiqueta) {
  if (!confirm(`¿Está seguro de eliminar el registro '${etiqueta}'?`)) return;
  try {
    const correo = currentUser?.correo || 'diego.alexander.nino.583@hotmail.com';
    const res = await fetch(`${API_BASE}/api/bodega-legal/eliminar-registro/${registroId}?correo_responsable=${encodeURIComponent(correo)}`, {
      method: 'POST'
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.detail || 'Error al eliminar registro');
    mostrarToast(`✓ ${json.mensaje || 'Registro eliminado.'}`, 'info');
    await cargarVistaBovedaLegal();
  } catch (err) {
    mostrarToast(err.message, 'error');
  }
}

function descargarRegistroBovedaLegalPdf(registroId) {
  mostrarToast('Descargando certificado en formato PDF (.pdf)...', 'info');
  window.location.href = `${API_BASE}/api/bodega-legal/descargar-registro-pdf/${registroId}`;
}

async function eliminarArchivoBodegaLegal(archivoId, nombreArchivo) {
  if (!confirm(`¿Está seguro de eliminar el documento '${nombreArchivo}'?\n\nEsta acción quedará registrada en el Historial de Auditoría con sello SHA-256.`)) {
    return;
  }
  try {
    mostrarToast('Eliminando documento y registrando evento en auditoría...', 'info');
    const correo = currentUser?.correo || 'diego.alexander.nino.583@hotmail.com';
    const res = await fetch(`${API_BASE}/api/bodega-legal/eliminar-archivo/${archivoId}?correo_responsable=${encodeURIComponent(correo)}`, {
      method: 'POST'
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.detail || 'Error al eliminar archivo');

    mostrarToast(`✓ ${json.mensaje || 'Documento eliminado y auditado con éxito.'}`, 'info');
    await cargarVistaBovedaLegal();
  } catch (err) {
    mostrarToast(err.message, 'error');
  }
}

async function crearSnapshotManualBovedaLegal() {
  const correo = obtenerCorreoSolicitanteBoveda() || 'diegoalexander.nino.583@hotmail.com';
  try {
    mostrarToast('📸 Generando Snapshot Inmutable en Azure SQL...', 'info');
    const res = await fetch(`${API_BASE}/api/boveda-legal/snapshots/crear-manual`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        correo_solicitante: correo,
        motivo: 'Snapshot inmutable manual generado desde Bodega Legal & Compliance'
      })
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.detail || 'Error al crear snapshot');
    mostrarToast(json.mensaje || '✓ Snapshot inmutable creado y persistido en Azure SQL.', 'exito');
    await cargarVistaBovedaLegal();
    cambiarTabBodegaLegal('copias-seguridad');
  } catch (err) {
    mostrarToast(err.message, 'error');
  }
}

function descargarSnapshotBoveda(snapshotId, formato) {
  const correo = obtenerCorreoSolicitanteBoveda() || 'diegoalexander.nino.583@hotmail.com';
  const endpoint = formato === 'json' ? 'descargar-json' : 'descargar-excel';
  window.location.href = `${API_BASE}/api/boveda-legal/snapshots/${snapshotId}/${endpoint}?correo_solicitante=${encodeURIComponent(correo)}`;
}

function descargarExpedienteCompletoBovedaLegal() {
  const correo = obtenerCorreoSolicitanteBoveda() || 'diegoalexander.nino.583@hotmail.com';
  mostrarToast('📥 Descargando Expediente Legal Completo (.xlsx) con Convenios, Actas Habeas Data, Snapshots y Políticas...', 'info');
  window.location.href = `${API_BASE}/api/boveda-legal/exportar-expediente-completo?correo_solicitante=${encodeURIComponent(correo)}`;
}

function descargarDocumentoOficialTexto(docId) {
  mostrarToast('Descargando documento legal oficial...', 'info');
  window.location.href = `${API_BASE}/api/bodega-legal/descargar-documento-oficial/${docId}`;
}

function descargarArchivoBodegaLegal(archivoId) {
  mostrarToast('Descargando archivo de la Bodega Legal...', 'info');
  window.location.href = `${API_BASE}/api/bodega-legal/descargar-archivo/${archivoId}`;
}

function formatearTamanoBytes(bytes) {
  const b = Number(bytes || 0);
  if (b === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(b) / Math.log(k));
  return parseFloat((b / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

// =====================================================================
// BODEGA LEGAL: GESTIÓN UNIVERSAL DE ARCHIVOS (+ AÑADIR ARCHIVO)
// =====================================================================

function abrirModalSubirCualquierArchivoBodega() {
  const modal = document.getElementById('modal-subir-cualquier-archivo-bodega');
  if (!modal) return;

  const fileInput = document.getElementById('input-archivo-bodega-modal');
  if (fileInput) fileInput.value = '';
  const labelFile = document.getElementById('label-archivo-bodega-seleccionado');
  if (labelFile) labelFile.textContent = 'Haz clic aquí para examinar o arrastra tu documento PDF (.pdf)';
  const sublabel = document.getElementById('sublabel-archivo-bodega-tamano');
  if (sublabel) sublabel.textContent = 'Solo se aceptan archivos en formato PDF (.pdf). Otros formatos serán rechazados automáticamente.';
  const descInput = document.getElementById('modal-subir-archivo-descripcion');
  if (descInput) descInput.value = '';

  poblarSelectInstitucionesModalBodega();
  toggleDestinoModalBodega('empresa');
  modal.classList.remove('hidden');
  refrescarIconos();
}

function abrirModalSubirArchivoSeccion(destino, subcategoriaOOrgId, subcategoriaInst = 'INST_CONTRATOS') {
  abrirModalSubirCualquierArchivoBodega();
  if (destino === 'empresa') {
    const selDest = document.getElementById('modal-subir-archivo-destino');
    if (selDest) selDest.value = 'empresa';
    toggleDestinoModalBodega('empresa');
    if (subcategoriaOOrgId) {
      const selCat = document.getElementById('modal-subir-archivo-categoria');
      if (selCat) selCat.value = subcategoriaOOrgId;
    }
  } else if (destino === 'institucion') {
    const selDest = document.getElementById('modal-subir-archivo-destino');
    if (selDest) selDest.value = 'institucion';
    toggleDestinoModalBodega('institucion');
    if (subcategoriaOOrgId) {
      const selOrg = document.getElementById('modal-subir-archivo-org');
      if (selOrg) selOrg.value = String(subcategoriaOOrgId);
    }
    const selSubInst = document.getElementById('modal-subir-archivo-subcategoria-inst');
    if (selSubInst && subcategoriaInst) {
      selSubInst.value = subcategoriaInst;
    }
  }
}

function toggleDestinoModalBodega(destino) {
  const cEmpresa = document.getElementById('contenedor-categoria-empresa-modal');
  const cInst = document.getElementById('contenedor-institucion-bodega-modal');
  if (destino === 'institucion') {
    if (cEmpresa) cEmpresa.classList.add('hidden');
    if (cInst) cInst.classList.remove('hidden');
  } else {
    if (cEmpresa) cEmpresa.classList.remove('hidden');
    if (cInst) cInst.classList.add('hidden');
  }
  refrescarIconos();
}

function poblarSelectInstitucionesModalBodega() {
  const selOrg = document.getElementById('modal-subir-archivo-org');
  if (!selOrg) return;
  const orgs = (bodegaLegalCarpetasCache && bodegaLegalCarpetasCache.instituciones && bodegaLegalCarpetasCache.instituciones.length > 0)
    ? bodegaLegalCarpetasCache.instituciones
    : (allOrganizations || []);

  const valActual = selOrg.value;
  selOrg.innerHTML = '<option value="">-- Seleccionar Institución Destino --</option>' +
    orgs.map(o => {
      const id = o.organizacion_id || o.id;
      const nom = o.nombre || o.organizacion_nombre;
      return `<option value="${id}" ${String(id) === String(valActual) ? 'selected' : ''}>🏢 ${escapeHtml(nom)}</option>`;
    }).join('');
}

function actualizarInfoArchivoSeleccionado(input) {
  const labelFile = document.getElementById('label-archivo-bodega-seleccionado');
  const sublabel = document.getElementById('sublabel-archivo-bodega-tamano');
  if (!input || !input.files || !input.files[0]) {
    if (labelFile) labelFile.textContent = 'Haz clic aquí para examinar o arrastra tu documento PDF (.pdf)';
    if (sublabel) sublabel.textContent = 'Solo se aceptan archivos en formato PDF (.pdf). Otros formatos serán rechazados automáticamente.';
    return;
  }
  const file = input.files[0];
  if (!esArchivoPDFValido(file)) {
    input.value = '';
    if (labelFile) labelFile.textContent = '❌ Formato no permitido. Seleccione únicamente un archivo PDF (.pdf)';
    if (sublabel) sublabel.textContent = 'Word, Excel, imágenes y otros formatos están bloqueados por seguridad.';
    mostrarToast('Formato rechazado: Solo se permiten documentos en formato PDF (.pdf).', 'error');
    return;
  }
  if (labelFile) labelFile.textContent = `✓ Documento PDF: ${file.name}`;
  if (sublabel) sublabel.textContent = `Tamaño: ${formatearTamanoBytes(file.size)} · Formato válido: PDF (.pdf)`;
}

async function ejecutarSubidaArchivoBodega(event) {
  if (event) event.preventDefault();
  const fileInput = document.getElementById('input-archivo-bodega-modal');
  if (!fileInput || !fileInput.files.length) {
    return mostrarToast('Por favor seleccione un documento PDF (.pdf) para añadir.', 'advertencia');
  }
  const archivo = fileInput.files[0];
  if (!esArchivoPDFValido(archivo)) {
    fileInput.value = '';
    return mostrarToast('Formato no permitido: Solo se aceptan archivos en formato PDF (.pdf).', 'error');
  }

  const destino = document.getElementById('modal-subir-archivo-destino')?.value || 'empresa';
  const categoriaEmpresa = document.getElementById('modal-subir-archivo-categoria')?.value || 'LEGALES_EMPRESA';
  const subcategoriaInst = document.getElementById('modal-subir-archivo-subcategoria-inst')?.value || 'INST_CONTRATOS';
  const orgId = document.getElementById('modal-subir-archivo-org')?.value || '';
  const descripcion = document.getElementById('modal-subir-archivo-descripcion')?.value || '';

  if (destino === 'institucion' && !orgId) {
    return mostrarToast('Por favor seleccione la institución a la que pertenece este documento PDF.', 'advertencia');
  }

  const btnSubmit = document.getElementById('btn-submit-subir-archivo-bodega');
  const txtOriginal = btnSubmit ? btnSubmit.innerHTML : '';
  if (btnSubmit) {
    btnSubmit.disabled = true;
    btnSubmit.innerHTML = `<span class="animate-spin inline-block mr-1">⌛</span><span>Guardando PDF en Azure SQL...</span>`;
  }

  const fd = new FormData();
  fd.append('archivo', archivo);
  fd.append('destino', destino);
  if (destino === 'institucion') {
    fd.append('organizacion_id', orgId);
    fd.append('categoria', subcategoriaInst);
  } else {
    fd.append('categoria', categoriaEmpresa);
  }
  fd.append('descripcion', descripcion);
  fd.append('correo_responsable', currentUser?.correo || 'diego.alexander.nino.583@hotmail.com');

  try {
    mostrarToast('Subiendo documento PDF y persistiendo en tiempo real en Azure SQL Database...', 'info');
    const res = await fetch(`${API_BASE}/api/bodega-legal/subir-archivo`, {
      method: 'POST',
      body: fd
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.detail || 'Error al guardar el documento PDF en Azure SQL Database');

    mostrarToast(`✓ ${json.mensaje || 'Documento PDF añadido exitosamente.'}`, 'exito');
    cerrarModal('modal-subir-cualquier-archivo-bodega');
    await cargarVistaBovedaLegal();

    if (destino === 'institucion' && orgId) {
      cambiarTabBodegaLegal('carpetas-inst');
      const selInst = document.getElementById('select-institucion-carpeta-bodega');
      if (selInst) {
        selInst.value = orgId;
        seleccionarCarpetaInstitucionalBodega(orgId);
      }
    } else {
      cambiarTabBodegaLegal('doc-legal');
    }
  } catch (err) {
    mostrarToast(err.message, 'error');
  } finally {
    if (btnSubmit) {
      btnSubmit.disabled = false;
      btnSubmit.innerHTML = txtOriginal;
    }
  }
}



// =====================================================================
// VIDEOJUEGO EDUCATIVO DE MATEMÁTICAS (DIAGRAMA DE SECUENCIA)
// NIVELES: ESCOLARIZADO, EDUCATIVO, VOCACIONAL
// =====================================================================
let vjNivelActivo = null;
let vjConfiguracionNivel = null;
let vjEjerciciosNivel = [];
let vjIndiceActual = 0;
let vjVidasRestantes = 3;
let vjPuntajeAcumulado = 0;
let vjRespuestasUsuario = [];
let vjTiempoRestante = 180;
let vjIntervaloTimer = null;
let vjOpcionSeleccionadaTemporal = null;

async function cargarNivelesVideojuegoResumen() {
  const gridResumen = document.getElementById('grid-niveles-videojuego-resumen');
  const gridSelector = document.getElementById('vj-grid-niveles-selector');
  if (!gridResumen && !gridSelector) return;

  try {
    const usrParam = currentUser && currentUser.id ? `?usuario_id=${currentUser.id}` : '';
    const res = await fetch(`${API_BASE}/api/videojuego/matematicas/niveles${usrParam}`);
    if (!res.ok) return;
    const json = await res.json();
    const niveles = json.niveles || [];

    // Renderizar en el dashboard del estudiante
    if (gridResumen) {
      gridResumen.innerHTML = niveles.map(n => `
        <div class="corp-card p-5 border border-slate-200 dark:border-slate-800 hover:border-emerald-500/50 transition-all flex flex-col justify-between group shadow-sm hover:shadow-md">
          <div class="space-y-3">
            <div class="flex items-center justify-between">
              <span class="text-3xl p-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/60 shadow-xs">${n.icono}</span>
              <span class="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300/40">
                ${n.partidas_jugadas > 0 ? `Record: ${n.mejor_puntaje} pts` : 'Por Jugar'}
              </span>
            </div>
            <div>
              <h4 class="text-sm font-black text-[#0a192f] dark:text-white group-hover:text-emerald-600 transition-colors">${n.nombre}</h4>
              <p class="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">${n.subtitulo}</p>
              <p class="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">${n.descripcion}</p>
            </div>
          </div>
          <div class="pt-4 border-t border-slate-100 dark:border-slate-800 mt-4 flex items-center justify-between">
            <div class="flex items-center gap-2 text-[11px] font-semibold text-slate-400">
              <span>❤️ ${n.vidas} vidas</span>
              <span>•</span>
              <span>⏱️ ${n.tiempo_segundos}s</span>
            </div>
            <button onclick="iniciarVideojuegoNivelDirecto('${n.id}')" class="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs flex items-center gap-1 shadow-sm transition-all cursor-pointer">
              <span>Jugar</span>
              <i data-lucide="play" class="w-3.5 h-3.5"></i>
            </button>
          </div>
        </div>
      `).join('');
    }

    // Renderizar en el modal de selección de nivel
    if (gridSelector) {
      gridSelector.innerHTML = niveles.map(n => `
        <div onclick="seleccionarNivelMatematicas('${n.id}')" class="p-6 rounded-3xl bg-slate-50 dark:bg-slate-900/80 border-2 border-slate-200 dark:border-slate-800 hover:border-emerald-500 dark:hover:border-emerald-400 transition-all cursor-pointer text-center space-y-4 hover:scale-[1.02] shadow-sm hover:shadow-lg flex flex-col justify-between">
          <div class="space-y-3">
            <div class="w-16 h-16 rounded-3xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 mx-auto flex items-center justify-center text-3xl shadow-sm">
              ${n.icono}
            </div>
            <div>
              <span class="text-[10px] font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400">DESAFÍO ${n.nombre.toUpperCase()}</span>
              <h4 class="text-lg font-black text-[#0a192f] dark:text-white mt-0.5">${n.nombre}</h4>
              <p class="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">${n.descripcion}</p>
            </div>
          </div>
          <div class="pt-3 border-t border-slate-200 dark:border-slate-800 text-xs">
            <div class="flex items-center justify-between text-slate-400 mb-3 text-[11px] font-semibold">
              <span>Vidas: ❤️ ${n.vidas}</span>
              <span>Tiempo: ⏱️ ${n.tiempo_segundos}s</span>
            </div>
            <button type="button" class="w-full py-2.5 rounded-xl bg-gradient-to-r ${n.color} text-white font-black text-xs shadow-md transition-all flex items-center justify-center gap-2">
              <span>Elegir Nivel</span>
              <i data-lucide="chevron-right" class="w-4 h-4"></i>
            </button>
          </div>
        </div>
      `).join('');
    }

    refrescarIconos();
  } catch (err) {
    console.debug('Aviso niveles videojuego:', err);
  }
}

function abrirModalVideojuegoMatematicas() {
  const modal = document.getElementById('modal-videojuego-matematicas');
  if (!modal) return;
  modal.classList.remove('hidden');
  volverASeleccionNivelMatematicas();
  cargarNivelesVideojuegoResumen();
  refrescarIconos();
}

function cerrarVideojuegoMatematicas() {
  if (vjIntervaloTimer) clearInterval(vjIntervaloTimer);
  const modal = document.getElementById('modal-videojuego-matematicas');
  if (modal) modal.classList.add('hidden');
  if (typeof cargarCursosAprendiz === 'function') {
    cargarCursosAprendiz();
  }
}

function volverASeleccionNivelMatematicas() {
  if (vjIntervaloTimer) clearInterval(vjIntervaloTimer);
  document.getElementById('vj-pantalla-seleccion-nivel')?.classList.remove('hidden');
  document.getElementById('vj-pantalla-guia-usuario')?.classList.add('hidden');
  document.getElementById('vj-pantalla-arena-juego')?.classList.add('hidden');
  document.getElementById('vj-pantalla-recompensas')?.classList.add('hidden');
  const badge = document.getElementById('vj-badge-nivel-activo');
  if (badge) badge.innerText = 'Selección de Nivel';
  refrescarIconos();
}

function iniciarVideojuegoNivelDirecto(nivelId) {
  abrirModalVideojuegoMatematicas();
  seleccionarNivelMatematicas(nivelId);
}

async function seleccionarNivelMatematicas(nivelId) {
  vjNivelActivo = nivelId;
  const badge = document.getElementById('vj-badge-nivel-activo');
  if (badge) badge.innerText = `Nivel: ${nivelId.toUpperCase()}`;

  try {
    const usrParam = currentUser && currentUser.id ? `?usuario_id=${currentUser.id}` : '';
    const res = await fetch(`${API_BASE}/api/videojuego/matematicas/nivel/${nivelId}${usrParam}`);
    if (!res.ok) throw new Error('No se pudo cargar la configuración del nivel');
    const data = await res.json();

    vjConfiguracionNivel = data.configuracion || {};
    vjEjerciciosNivel = data.ejercicios || [];

    // Poblar Pantalla 2: Guía de Usuario
    const iconoEl = document.getElementById('vj-guia-icono');
    const titEl = document.getElementById('vj-guia-nivel-titulo');
    const descEl = document.getElementById('vj-guia-nivel-desc');
    const tiempoEl = document.getElementById('vj-guia-tiempo');
    const totEjEl = document.getElementById('vj-guia-total-ejercicios');
    const listaInstEl = document.getElementById('vj-guia-lista-instrucciones');

    if (iconoEl) iconoEl.innerText = vjConfiguracionNivel.icono || '🎮';
    if (titEl) titEl.innerText = `Nivel ${vjConfiguracionNivel.nombre}`;
    if (descEl) descEl.innerText = vjConfiguracionNivel.subtitulo || '';
    if (tiempoEl) tiempoEl.innerText = `${vjConfiguracionNivel.tiempo_total_segundos || 180}s`;
    if (totEjEl) totEjEl.innerText = `${vjEjerciciosNivel.length}`;

    if (listaInstEl) {
      const guias = vjConfiguracionNivel.guia_usuario || [];
      listaInstEl.innerHTML = guias.map(g => `<li>${g}</li>`).join('');
    }

    // Mostrar Pantalla 2 (Guía de Usuario)
    document.getElementById('vj-pantalla-seleccion-nivel')?.classList.add('hidden');
    document.getElementById('vj-pantalla-guia-usuario')?.classList.remove('hidden');
    document.getElementById('vj-pantalla-arena-juego')?.classList.add('hidden');
    document.getElementById('vj-pantalla-recompensas')?.classList.add('hidden');
    refrescarIconos();
  } catch (err) {
    mostrarToast(err.message, 'error');
  }
}

function comenzarPartidaNivelMatematicas() {
  if (!vjEjerciciosNivel || vjEjerciciosNivel.length === 0) {
    return mostrarToast('No hay ejercicios disponibles para este nivel.', 'advertencia');
  }

  vjIndiceActual = 0;
  vjVidasRestantes = vjConfiguracionNivel.vidas || 3;
  vjPuntajeAcumulado = 0;
  vjRespuestasUsuario = [];
  vjTiempoRestante = vjConfiguracionNivel.tiempo_total_segundos || 180;
  vjOpcionSeleccionadaTemporal = null;

  document.getElementById('vj-pantalla-guia-usuario')?.classList.add('hidden');
  document.getElementById('vj-pantalla-arena-juego')?.classList.remove('hidden');

  iniciarTemporizadorVideojuego();
  renderizarEjercicioMatematicasActual();
  refrescarIconos();
}

function iniciarTemporizadorVideojuego() {
  if (vjIntervaloTimer) clearInterval(vjIntervaloTimer);
  actualizarVistaTimer();

  vjIntervaloTimer = setInterval(() => {
    vjTiempoRestante--;
    actualizarVistaTimer();

    if (vjTiempoRestante <= 0) {
      clearInterval(vjIntervaloTimer);
      mostrarToast('⏱️ ¡Tiempo agotado en la actividad matemática!', 'advertencia');
      enviarRespuestasVideojuegoMatematicas();
    }
  }, 1000);
}

function actualizarVistaTimer() {
  const el = document.getElementById('vj-arena-timer');
  if (!el) return;
  const mins = Math.floor(Math.max(0, vjTiempoRestante) / 60);
  const secs = Math.max(0, vjTiempoRestante) % 60;
  el.innerText = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  if (vjTiempoRestante <= 30) {
    el.className = 'text-sm text-rose-600 dark:text-rose-400 animate-pulse font-black';
  } else {
    el.className = 'text-sm text-cyan-700 dark:text-cyan-400 font-black';
  }
}

function renderizarEjercicioMatematicasActual() {
  vjOpcionSeleccionadaTemporal = null;
  const ej = vjEjerciciosNivel[vjIndiceActual];
  if (!ej) return;

  const total = vjEjerciciosNivel.length;
  const pct = Math.round(((vjIndiceActual + 1) / total) * 100);

  const vidasEl = document.getElementById('vj-arena-vidas');
  const puntosEl = document.getElementById('vj-arena-puntaje-actual');
  const progTxtEl = document.getElementById('vj-arena-progreso-texto');
  const catEl = document.getElementById('vj-arena-categoria-badge');
  const barEl = document.getElementById('vj-arena-barra-progreso');

  if (vidasEl) vidasEl.innerText = '❤️'.repeat(Math.max(0, vjVidasRestantes));
  if (puntosEl) puntosEl.innerText = `${vjPuntajeAcumulado}`;
  if (progTxtEl) progTxtEl.innerText = `Ejercicio ${vjIndiceActual + 1} de ${total}`;
  if (catEl) catEl.innerText = (ej.categoria || 'Matemáticas').toUpperCase();
  if (barEl) barEl.style.width = `${pct}%`;

  const iconoEl = document.getElementById('vj-arena-ejercicio-icono');
  const titEl = document.getElementById('vj-arena-ejercicio-titulo');
  const enunEl = document.getElementById('vj-arena-ejercicio-enunciado');
  const gridOpciones = document.getElementById('vj-arena-grid-opciones');
  const btnSig = document.getElementById('vj-btn-siguiente-ejercicio');
  const feedbackEl = document.getElementById('vj-arena-feedback-instantaneo');

  if (iconoEl) iconoEl.innerText = ej.icono || '🔢';
  if (titEl) titEl.innerText = ej.titulo || 'Ejercicio';
  if (enunEl) enunEl.innerText = ej.enunciado || '';
  if (feedbackEl) feedbackEl.classList.add('hidden');

  if (btnSig) {
    btnSig.disabled = true;
    btnSig.className = 'px-6 py-2.5 rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-400 font-black text-xs transition-all flex items-center gap-2 cursor-not-allowed';
    btnSig.innerHTML = `<span>${(vjIndiceActual === total - 1) ? 'Finalizar & Evaluar' : 'Continuar'}</span><i data-lucide="chevron-right" class="w-4 h-4"></i>`;
  }

  if (gridOpciones) {
    const opciones = ej.opciones || [];
    gridOpciones.innerHTML = opciones.map((op, idx) => `
      <button type="button" onclick="seleccionarOpcionMatematicas('${escapeHtml(String(op))}', this)" class="vj-btn-opcion p-4 rounded-2xl border-2 border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 hover:border-emerald-500 text-left font-bold text-xs text-[#0a192f] dark:text-slate-100 flex items-center gap-3 transition-all cursor-pointer">
        <span class="w-7 h-7 rounded-xl bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 flex items-center justify-center font-black text-xs text-slate-700 dark:text-slate-200 shrink-0">
          ${String.fromCharCode(65 + idx)}
        </span>
        <span class="flex-1">${op}</span>
      </button>
    `).join('');
  }

  refrescarIconos();
}

function seleccionarOpcionMatematicas(opcionTexto, botonElement) {
  vjOpcionSeleccionadaTemporal = opcionTexto;

  // Actualizar estilos de los botones
  document.querySelectorAll('.vj-btn-opcion').forEach(btn => {
    btn.classList.remove('border-emerald-600', 'bg-emerald-50', 'dark:bg-emerald-950/40', 'ring-2', 'ring-emerald-500/50');
    btn.classList.add('border-slate-200', 'dark:border-slate-800');
  });

  if (botonElement) {
    botonElement.classList.remove('border-slate-200', 'dark:border-slate-800');
    botonElement.classList.add('border-emerald-600', 'bg-emerald-50', 'dark:bg-emerald-950/40', 'ring-2', 'ring-emerald-500/50');
  }

  const btnSig = document.getElementById('vj-btn-siguiente-ejercicio');
  if (btnSig) {
    btnSig.disabled = false;
    btnSig.className = 'px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-black text-xs transition-all flex items-center gap-2 shadow-md cursor-pointer';
  }
}

function siguienteEjercicioMatematicas() {
  if (!vjOpcionSeleccionadaTemporal) return;

  const ej = vjEjerciciosNivel[vjIndiceActual];
  vjRespuestasUsuario.push({
    ejercicio_id: ej.id,
    respuesta_seleccionada: vjOpcionSeleccionadaTemporal
  });

  vjIndiceActual++;
  if (vjIndiceActual < vjEjerciciosNivel.length) {
    renderizarEjercicioMatematicasActual();
  } else {
    if (vjIntervaloTimer) clearInterval(vjIntervaloTimer);
    enviarRespuestasVideojuegoMatematicas();
  }
}

async function enviarRespuestasVideojuegoMatematicas() {
  if (vjIntervaloTimer) clearInterval(vjIntervaloTimer);

  const duracionTotal = vjConfiguracionNivel.tiempo_total_segundos || 180;
  const tiempoEmpleado = Math.max(1, duracionTotal - Math.max(0, vjTiempoRestante));

  const payload = {
    usuario_id: currentUser ? currentUser.id : 1,
    nivel: vjNivelActivo,
    tiempo_segundos: tiempoEmpleado,
    respuestas: vjRespuestasUsuario
  };

  try {
    mostrarToast('⚡ Evaluando respuestas y registrando puntaje...', 'info');
    const res = await fetch(`${API_BASE}/api/videojuego/matematicas/evaluar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (!res.ok) throw new Error('Error al registrar resultados del videojuego');
    const resultado = await res.json();

    mostrarFeedbackRecompensasMatematicas(resultado);
  } catch (err) {
    mostrarToast(err.message, 'error');
  }
}

function mostrarFeedbackRecompensasMatematicas(resultado) {
  document.getElementById('vj-pantalla-arena-juego')?.classList.add('hidden');
  document.getElementById('vj-pantalla-recompensas')?.classList.remove('hidden');

  const fb = resultado.feedback || {};
  const rec = resultado.recompensas || {};
  const res = resultado.resumen || {};

  const estrellasEl = document.getElementById('vj-recompensas-estrellas');
  const badgeEl = document.getElementById('vj-recompensas-badge-medalla');
  const titEl = document.getElementById('vj-recompensas-titulo');
  const msgEl = document.getElementById('vj-recompensas-mensaje-feedback');

  const ptsEl = document.getElementById('vj-resumen-puntos');
  const aciEl = document.getElementById('vj-resumen-aciertos');
  const timEl = document.getElementById('vj-resumen-tiempo');

  const numEstrellas = fb.estrellas || 3;
  if (estrellasEl) estrellasEl.innerText = '⭐'.repeat(numEstrellas);
  if (badgeEl) badgeEl.innerText = fb.medalla || 'Medalla Académica';
  if (titEl) {
    titEl.innerText = (numEstrellas >= 2) ? '¡Excelente Desempeño Matemático!' : '¡Buen Intento Pedagógico!';
  }
  if (msgEl) msgEl.innerText = fb.mensaje || 'Tus resultados han sido confirmados y almacenados con éxito.';

  if (ptsEl) ptsEl.innerText = `${res.puntaje_total || 0}`;
  if (aciEl) aciEl.innerText = `${res.aciertos || 0} / ${res.total_ejercicios || 0}`;
  if (timEl) timEl.innerText = `${res.tiempo_segundos || 0}s`;

  mostrarToast(`🎉 ¡Partida guardada en Azure SQL! +${res.puntaje_total} puntos acumulados.`, 'exito');
  cargarNivelesVideojuegoResumen();
  refrescarIconos();
}

function reiniciarNivelMatematicasActual() {
  if (vjNivelActivo) {
    seleccionarNivelMatematicas(vjNivelActivo);
  } else {
    volverASeleccionNivelMatematicas();
  }
}


// ============================================================================
// CAPA DE SINCRONIZACIÓN EN TIEMPO REAL MULTI-TENANT (WebSockets & SSE)
// Education Technology SaaS Platform
// ============================================================================

let wsConexionTiempoReal = null;
let sseConexionTiempoReal = null;
let reconexionTimerTiempoReal = null;

let _cerrandoTiempoRealIntencional = false;
let _sseErroresConsecutivos = 0;

function desconectarTiempoReal() {
  _cerrandoTiempoRealIntencional = true;
  if (wsConexionTiempoReal) {
    try { wsConexionTiempoReal.onclose = null; wsConexionTiempoReal.onerror = null; wsConexionTiempoReal.close(); } catch (_) {}
    wsConexionTiempoReal = null;
  }
  if (sseConexionTiempoReal) {
    try { sseConexionTiempoReal.onerror = null; sseConexionTiempoReal.close(); } catch (_) {}
    sseConexionTiempoReal = null;
  }
  if (reconexionTimerTiempoReal) {
    clearTimeout(reconexionTimerTiempoReal);
    reconexionTimerTiempoReal = null;
  }
}
window.desconectarTiempoReal = desconectarTiempoReal;

function conectarTiempoReal(tenantId, token) {
  if (!currentUser || !currentUser.id) return;
  if (!tenantId) {
    tenantId = (currentUser && (currentUser.organizacion_id || currentUser.tenant_id)) || 1;
  }
  if (!token) {
    token = (currentUser && (currentUser.token || currentUser.access_token)) || localStorage.getItem('auth_token') || '';
  }
  // Exigir JWT real firmado (3 segmentos) para evitar rechazos 401/1008 o avisos en consola
  if (!token || typeof token !== 'string' || token.split('.').length !== 3) {
    return;
  }

  desconectarTiempoReal();
  _cerrandoTiempoRealIntencional = false;
  _sseErroresConsecutivos = 0;

  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const wsUrl = `${protocol}//${window.location.host}/api/realtime/ws/${tenantId}?token=${encodeURIComponent(token)}`;

  try {
    wsConexionTiempoReal = new WebSocket(wsUrl);

    wsConexionTiempoReal.onopen = function () {
      _sseErroresConsecutivos = 0;
    };

    wsConexionTiempoReal.onmessage = function (event) {
      try {
        const msg = JSON.parse(event.data);
        procesarEventoTiempoReal(msg);
      } catch (_) {}
    };

    wsConexionTiempoReal.onerror = function () {
      if (!_cerrandoTiempoRealIntencional && currentUser && !sseConexionTiempoReal) {
        iniciarFallbackSSE(tenantId, token);
      }
    };

    wsConexionTiempoReal.onclose = function () {
      if (!_cerrandoTiempoRealIntencional && currentUser && !sseConexionTiempoReal) {
        iniciarFallbackSSE(tenantId, token);
      }
    };
  } catch (_) {
    if (!_cerrandoTiempoRealIntencional && currentUser) {
      iniciarFallbackSSE(tenantId, token);
    }
  }
}

function iniciarFallbackSSE(tenantId, token) {
  if (_cerrandoTiempoRealIntencional || !currentUser || typeof EventSource === 'undefined') return;
  if (!token || typeof token !== 'string' || token.split('.').length !== 3) return;
  if (sseConexionTiempoReal) {
    try { sseConexionTiempoReal.close(); } catch (_) {}
    sseConexionTiempoReal = null;
  }
  const sseUrl = `/api/realtime/sse/${tenantId}?token=${encodeURIComponent(token)}`;

  try {
    sseConexionTiempoReal = new EventSource(sseUrl);

    sseConexionTiempoReal.onopen = function () {
      _sseErroresConsecutivos = 0;
    };

    sseConexionTiempoReal.addEventListener('LOGISTICA_ACTUALIZADA', function (e) {
      try { procesarEventoTiempoReal(JSON.parse(e.data)); } catch (_) {}
    });

    sseConexionTiempoReal.addEventListener('NOTA_CALIFICADA', function (e) {
      try { procesarEventoTiempoReal(JSON.parse(e.data)); } catch (_) {}
    });

    sseConexionTiempoReal.addEventListener('USUARIO_REGISTRADO', function (e) {
      try { procesarEventoTiempoReal(JSON.parse(e.data)); } catch (_) {}
    });

    sseConexionTiempoReal.addEventListener('USUARIO_ELIMINADO', function (e) {
      try { procesarEventoTiempoReal(JSON.parse(e.data)); } catch (_) {}
    });

    sseConexionTiempoReal.addEventListener('USUARIO_MODIFICADO', function (e) {
      try { procesarEventoTiempoReal(JSON.parse(e.data)); } catch (_) {}
    });

    sseConexionTiempoReal.addEventListener('AUDIT_LOG_NUEVO', function (e) {
      try { procesarEventoTiempoReal(JSON.parse(e.data)); } catch (_) {}
    });

    sseConexionTiempoReal.onerror = function () {
      _sseErroresConsecutivos += 1;
      if (_cerrandoTiempoRealIntencional || !currentUser || _sseErroresConsecutivos >= 2) {
        try { if (sseConexionTiempoReal) sseConexionTiempoReal.close(); } catch (_) {}
        sseConexionTiempoReal = null;
      }
    };
  } catch (_) {}
}

function procesarEventoTiempoReal(evento) {
  if (!evento) return;
  const tipo = evento.evento || evento.tipo;
  const datos = evento.datos || evento;

  if (tipo === 'USUARIO_REGISTRADO') {
    const usrName = (datos.datos && datos.datos.nombre) || datos.usuario_afectado || 'Nuevo Usuario';
    const usrRol = (datos.datos && datos.datos.rol) || 'Usuario';
    mostrarToastTiempoReal(
      '👤 Usuario Registrado en Vivo',
      `${usrName} (${usrRol}) fue agregado al colegio. Sincronizado en tiempo real.`,
      'success'
    );
    // Refrescar vistas en tiempo real sin recargar página (F5)
    if (typeof cargarJerarquia3Columnas === 'function') {
      try { cargarJerarquia3Columnas(); } catch (e) {}
    }
    if (typeof cargarAuditoria === 'function') {
      try { cargarAuditoria(); } catch (e) {}
    }
    if (typeof cargarHistorialIntegrantes === 'function') {
      try { cargarHistorialIntegrantes(); } catch (e) {}
    }
  } else if (tipo === 'USUARIO_ELIMINADO') {
    const usrMail = datos.usuario_afectado || (datos.datos && datos.datos.correo) || 'Usuario';
    mostrarToastTiempoReal(
      '🗑️ Usuario Dado de Baja',
      `El usuario ${usrMail} fue desvinculado. Tablero actualizado en vivo.`,
      'info'
    );
    // Refrescar vistas en tiempo real sin recargar página (F5)
    if (typeof cargarJerarquia3Columnas === 'function') {
      try { cargarJerarquia3Columnas(); } catch (e) {}
    }
    if (typeof cargarAuditoria === 'function') {
      try { cargarAuditoria(); } catch (e) {}
    }
    if (typeof cargarHistorialIntegrantes === 'function') {
      try { cargarHistorialIntegrantes(); } catch (e) {}
    }
  } else if (tipo === 'USUARIO_MODIFICADO') {
    mostrarToastTiempoReal(
      '✏️ Usuario Actualizado',
      `Datos de ${datos.usuario_afectado} actualizados en tiempo real.`,
      'info'
    );
    if (typeof cargarJerarquia3Columnas === 'function') {
      try { cargarJerarquia3Columnas(); } catch (e) {}
    }
  } else if (tipo === 'AUDIT_LOG_NUEVO') {
    if (typeof cargarAuditoria === 'function') {
      try { cargarAuditoria(); } catch (e) {}
    }
  } else if (tipo === 'LOGISTICA_ACTUALIZADA') {
    mostrarToastTiempoReal(
      '📦 Logística Institucional',
      `Recurso '${datos.recurso}' (${datos.estado}) actualizado en tiempo real.`,
      'info'
    );
    // Si la vista actual contiene elementos de logística, refrescarlos dinámicamente
    const containerLogistica = document.getElementById('contenedor-logistica-tiempo-real');
    if (containerLogistica) {
      cargarEstadoLogisticaRealtime();
    }
  } else if (tipo === 'NOTA_CALIFICADA') {
    mostrarToastTiempoReal(
      '🎓 Nueva Calificación Académica',
      `Se registró una nota de ${datos.nota} en ${datos.materia} para ${datos.estudiante_nombre}.`,
      'success'
    );
    // Si la vista de notas o cursos del aprendiz está visible, actualizar métricas
    if (typeof cargarCursosAprendiz === 'function') {
      try { cargarCursosAprendiz(); } catch (e) {}
    }
  }
}

function mostrarToastTiempoReal(titulo, mensaje, tipo = 'info') {
  let toastContainer = document.getElementById('contenedor-toasts-tiempo-real');
  if (!toastContainer) {
    toastContainer = document.createElement('div');
    toastContainer.id = 'contenedor-toasts-tiempo-real';
    toastContainer.className = 'fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm pointer-events-none';
    document.body.appendChild(toastContainer);
  }

  const toast = document.createElement('div');
  const colorBorde = tipo === 'success' ? 'border-emerald-500 bg-emerald-950/90 text-emerald-100' : 'border-sky-500 bg-slate-900/90 text-sky-100';
  toast.className = `pointer-events-auto p-3.5 rounded-xl border shadow-xl backdrop-blur-md transition-all duration-300 transform translate-y-2 opacity-0 flex items-start gap-3 ${colorBorde}`;
  toast.innerHTML = `
    <div class="text-xl">${tipo === 'success' ? '⭐' : '🔔'}</div>
    <div class="flex-1 text-xs">
      <p class="font-extrabold tracking-wide">${titulo}</p>
      <p class="opacity-90 mt-0.5 leading-snug">${mensaje}</p>
    </div>
  `;

  toastContainer.appendChild(toast);
  setTimeout(() => {
    toast.classList.remove('translate-y-2', 'opacity-0');
  }, 50);

  setTimeout(() => {
    toast.classList.add('opacity-0', 'translate-y-2');
    setTimeout(() => { toast.remove(); }, 350);
  }, 4500);
}

// =====================================================================
// FUNCIONES DE ENTORNO: RANKING APRENDIZ, FEEDBACK QUIZZES, COMPARATIVA MENTORES Y CAMBIO DE ROL EN LOTE
// =====================================================================
function renderizarRankingCompanerosAprendiz(companeros) {
  const contenedores = [
    document.getElementById('lista-aprendiz-ranking-grupo'),
    document.getElementById('lista-aprendiz-priv-ranking-grupo')
  ].filter(Boolean);
  const badge = document.getElementById('badge-aprendiz-total-grupo');
  const badgePrivPos = document.getElementById('badge-aprendiz-priv-posicion');
  if (contenedores.length === 0) return;

  const lista = Array.isArray(companeros) ? companeros : [];
  if (badge) badge.innerText = `${lista.length} ${lista.length === 1 ? 'integrante' : 'integrantes'}`;
  const miItem = lista.find(p => p.es_yo);
  if (badgePrivPos) {
    badgePrivPos.innerText = miItem ? `Tu posición: #${miItem.posicion} de ${lista.length}` : `${lista.length} integrantes`;
  }

  const htmlContenido = lista.length === 0
    ? `<div class="p-4 text-center text-xs text-slate-400">Aún no hay compañeros asignados en tu grupo.</div>`
    : lista.map(p => {
        const ini = obtenerIniciales(p.nombre || 'A');
        const avatarHtml = p.foto_perfil
          ? `<img src="${escapeHtml(p.foto_perfil)}" alt="${escapeHtml(p.nombre)}" class="w-full h-full object-cover">`
          : `<span class="text-xs font-extrabold text-[#07101E] dark:text-white">${ini}</span>`;
        // Privacidad estricta: mostrar posición, nombre y correo sin exponer notas ni porcentajes de compañeros
        return `
          <div class="p-3 rounded-xl border ${p.es_yo ? 'border-sky-400 bg-sky-50/60 dark:bg-[#061A33] dark:border-[#0EA5E9]' : 'border-slate-200 dark:border-[#1E2028] bg-white dark:bg-[#121216]'} flex items-center justify-between gap-3">
            <div class="flex items-center gap-3 min-w-0">
              <span class="w-8 h-8 rounded-lg bg-[#F8FAFC] dark:bg-[#0D0E12] border border-[#CBD5E1] dark:border-[#27272A] text-xs font-black text-[#0F172A] dark:text-sky-400 flex items-center justify-center shrink-0">#${p.posicion}</span>
              <div class="w-9 h-9 rounded-full bg-slate-100 dark:bg-[#18181F] border border-slate-200 dark:border-[#27272A] flex items-center justify-center overflow-hidden shrink-0">
                ${avatarHtml}
              </div>
              <div class="min-w-0">
                <p class="text-xs font-bold text-[#0F172A] dark:text-white truncate">${escapeHtml(p.nombre)} ${p.es_yo ? '<span class="ml-1 text-[10px] font-bold text-sky-600 dark:text-sky-400">(Tú)</span>' : ''}</p>
                <p class="text-[11px] text-slate-500 dark:text-slate-400 font-mono truncate">${escapeHtml(p.correo)}</p>
              </div>
            </div>
            <span class="px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#F8FAFC] dark:bg-[#0D0E12] border border-slate-200 dark:border-[#27272A] text-slate-600 dark:text-slate-300 shrink-0">
              Puesto #${p.posicion}
            </span>
          </div>
        `;
      }).join('');

  contenedores.forEach(cont => { cont.innerHTML = htmlContenido; });
}

let _feedbackQuizMentorActual = null;
async function abrirModalFeedbackQuizMentor(quizId) {
  const modal = document.getElementById('modal-feedback-quiz-mentor');
  const sel = document.getElementById('select-entrega-aprendiz-feedback');
  const cont = document.getElementById('contenedor-preguntas-feedback-mentor');
  const tit = document.getElementById('titulo-modal-feedback-mentor');
  if (!modal) return;
  try {
    const res = await fetch(`${API_BASE}/api/quizzes/${quizId}/entregas?mentor_id=${currentUser?.id || 0}`);
    const json = await res.json();
    if (!res.ok) throw new Error(json.detail || 'No se pudieron cargar las entregas');
    _feedbackQuizMentorActual = json;
    if (tit) tit.innerText = `Entregas & Retroalimentación · ${json.quiz?.titulo || 'Quiz'}`;
    const entregas = json.entregas || [];
    if (sel) {
      if (entregas.length === 0) {
        sel.innerHTML = `<option value="">Aún no hay entregas de tus aprendices</option>`;
        if (cont) cont.innerHTML = `<div class="p-6 text-center text-xs text-slate-400">Ningún aprendiz de tu grupo ha enviado respuestas todavía.</div>`;
      } else {
        sel.innerHTML = entregas.map((e, idx) => `<option value="${idx}">${escapeHtml(e.aprendiz_nombre)} — Nota: ${e.calificacion}% (${e.aprendiz_correo})</option>`).join('');
        renderizarPreguntasFeedbackMentor();
      }
    }
    modal.classList.remove('hidden');
    refrescarIconos();
  } catch (err) {
    mostrarToast(err.message, 'error');
  }
}

function renderizarPreguntasFeedbackMentor() {
  const cont = document.getElementById('contenedor-preguntas-feedback-mentor');
  const sel = document.getElementById('select-entrega-aprendiz-feedback');
  if (!cont || !_feedbackQuizMentorActual || !sel || sel.value === '') return;
  const entrega = (_feedbackQuizMentorActual.entregas || [])[parseInt(sel.value, 10)];
  const preguntas = _feedbackQuizMentorActual.quiz?.preguntas || [];
  if (!entrega) return;
  const resps = entrega.respuestas || {};
  const retro = entrega.retroalimentacion || {};

  cont.innerHTML = preguntas.map((p, idx) => {
    const respDada = Array.isArray(resps) ? (resps[idx] ?? '') : (resps[String(idx)] ?? resps[idx] ?? '');
    const corrVal = p.correcta !== undefined ? p.correcta : (p.respuesta_correcta ?? '');
    const textoCorrecta = (typeof corrVal === 'number' && Array.isArray(p.opciones) && p.opciones[corrVal]) ? p.opciones[corrVal] : String(corrVal);
    const feedbackActual = retro[String(idx)] || '';
    return `
      <div class="p-4 rounded-xl bg-slate-50 dark:bg-[#121216] border border-slate-200 dark:border-[#22222A] space-y-2">
        <p class="text-xs font-bold text-[#0a192f] dark:text-white">${idx + 1}. ${escapeHtml(p.pregunta || '')}</p>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
          <div class="p-2 rounded-lg bg-white dark:bg-[#0B0B0E] border border-slate-200 dark:border-[#1E2028]">
            <span class="text-slate-400 block">Respuesta del aprendiz:</span>
            <strong class="text-[#0a192f] dark:text-white">${escapeHtml(String(respDada || 'Sin responder'))}</strong>
          </div>
          <div class="p-2 rounded-lg bg-white dark:bg-[#0B0B0E] border border-slate-200 dark:border-[#1E2028]">
            <span class="text-slate-400 block">Respuesta correcta:</span>
            <strong class="text-emerald-700 dark:text-sky-400">${escapeHtml(textoCorrecta)}</strong>
          </div>
        </div>
        <div>
          <label class="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">Retroalimentación escrita para esta pregunta (opcional):</label>
          <textarea data-qidx="${idx}" class="input-feedback-pregunta-mentor corp-input w-full px-3 py-2 rounded-xl text-xs resize-none" rows="2" placeholder="Explica por qué la respuesta es correcta o por qué la opción elegida no aplica...">${escapeHtml(feedbackActual)}</textarea>
        </div>
      </div>
    `;
  }).join('');
}

async function guardarRetroalimentacionQuizMentor() {
  if (!_feedbackQuizMentorActual) return;
  const sel = document.getElementById('select-entrega-aprendiz-feedback');
  if (!sel || sel.value === '') return;
  const entrega = (_feedbackQuizMentorActual.entregas || [])[parseInt(sel.value, 10)];
  if (!entrega) return;
  const retroPayload = {};
  document.querySelectorAll('.input-feedback-pregunta-mentor').forEach(ta => {
    const qidx = ta.getAttribute('data-qidx');
    const val = ta.value.trim();
    if (val) retroPayload[qidx] = val;
  });
  try {
    const res = await fetch(`${API_BASE}/api/quizzes/${_feedbackQuizMentorActual.quiz.id}/retroalimentacion`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        aprendiz_id: entrega.aprendiz_id,
        mentor_id: currentUser?.id || null,
        retroalimentacion: retroPayload
      })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || 'Error al guardar retroalimentación');
    entrega.retroalimentacion = retroPayload;
    mostrarToast(data.mensaje || '✓ Retroalimentación guardada.', 'exito');
  } catch (err) {
    mostrarToast(err.message, 'error');
  }
}

function abrirModalVerFeedbackQuizAprendiz(quizId) {
  const modal = document.getElementById('modal-ver-feedback-quiz-aprendiz');
  const tit = document.getElementById('titulo-modal-feedback-aprendiz');
  const cont = document.getElementById('contenedor-detalle-feedback-aprendiz');
  const q = (aprendizQuizzesActuales || []).find(item => Number(item.id) === Number(quizId))
    || (mentorQuizzesAsignadosActuales || []).find(item => Number(item.id) === Number(quizId));
  if (!modal || !cont || !q) return;
  const maxInt = Math.max(1, Number(q.max_intentos || 1));
  const intUsados = Math.max(0, Number(q.intentos_usados || (q.completado ? 1 : 0)));
  if (tit) tit.innerText = `${q.titulo} · Nota: ${Math.round(q.calificacion || 0)}% · Intentos: ${intUsados}/${maxInt}`;
  const preguntas = q.preguntas || [];
  const resps = q.respuestas_aprendiz || {};
  const retro = q.retroalimentacion_mentor || {};
  const retroGeneral = String(q.retroalimentacion_general || '').trim();

  const bloqueGeneralHtml = retroGeneral ? `
    <div class="p-4 rounded-xl bg-sky-50 dark:bg-[#061A33] border border-sky-200 dark:border-[#0EA5E9] text-xs text-[#07101E] dark:text-white">
      <span class="block text-[10px] font-extrabold uppercase tracking-wider text-sky-700 dark:text-sky-400 mb-1">Retroalimentación Pedagógica General</span>
      <p class="leading-relaxed">${escapeHtml(retroGeneral)}</p>
    </div>
  ` : '';

  cont.innerHTML = bloqueGeneralHtml + preguntas.map((p, idx) => {
    const respRaw = Array.isArray(resps) ? (resps[idx] ?? '') : (resps[String(idx)] ?? resps[idx] ?? '');
    const respDada = (typeof respRaw === 'number' && Array.isArray(p.opciones) && p.opciones[respRaw])
      ? p.opciones[respRaw]
      : (String(respRaw).match(/^\d+$/) && Array.isArray(p.opciones) && p.opciones[Number(respRaw)] ? p.opciones[Number(respRaw)] : String(respRaw || 'Sin responder'));
    const corrVal = p.correcta !== undefined ? p.correcta : (p.respuesta_correcta ?? '');
    const textoCorrecta = (typeof corrVal === 'number' && Array.isArray(p.opciones) && p.opciones[corrVal]) ? p.opciones[corrVal] : String(corrVal);
    const retroPedagogica = String(p.retroalimentacion || '').trim();
    const comentarioMentor = String(retro[String(idx)] || '').trim();
    return `
      <div class="p-4 rounded-xl bg-slate-50 dark:bg-[#121216] border border-slate-200 dark:border-[#22222A] space-y-2">
        <p class="text-xs font-bold text-[#0a192f] dark:text-white">${idx + 1}. ${escapeHtml(p.pregunta || '')}</p>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
          <div class="p-2 rounded-lg bg-white dark:bg-[#0B0B0E] border border-slate-200 dark:border-[#1E2028]">
            <span class="text-slate-400 block">Tu respuesta:</span>
            <strong class="text-[#0a192f] dark:text-white">${escapeHtml(respDada)}</strong>
          </div>
          <div class="p-2 rounded-lg bg-white dark:bg-[#0B0B0E] border border-slate-200 dark:border-[#1E2028]">
            <span class="text-slate-400 block">Respuesta esperada:</span>
            <strong class="text-emerald-700 dark:text-sky-400">${escapeHtml(textoCorrecta)}</strong>
          </div>
        </div>
        ${retroPedagogica ? `
          <div class="p-3 rounded-xl bg-white dark:bg-[#0D0E12] border border-slate-200 dark:border-[#22222A] text-xs text-[#07101E] dark:text-white">
            <span class="block text-[10px] font-extrabold uppercase tracking-wider text-purple-700 dark:text-purple-400 mb-0.5">Explicación Pedagógica</span>
            <p class="leading-relaxed">${escapeHtml(retroPedagogica)}</p>
          </div>
        ` : ''}
        ${comentarioMentor ? `
          <div class="p-3 rounded-xl bg-sky-50 dark:bg-[#061A33] border border-sky-200 dark:border-[#0EA5E9] text-xs text-[#07101E] dark:text-white">
            <span class="block text-[10px] font-extrabold uppercase tracking-wider text-sky-700 dark:text-sky-400 mb-0.5">💬 Retroalimentación de tu Mentor</span>
            <p class="leading-relaxed">${escapeHtml(comentarioMentor)}</p>
          </div>
        ` : ''}
      </div>
    `;
  }).join('');
  modal.classList.remove('hidden');
  refrescarIconos();
}

async function cargarComparativaMentoresInstitucion() {
  const tbody = document.getElementById('tabla-mentor-comparativa-body');
  const badgePos = document.getElementById('badge-mentor-posicion-inst');
  if (!tbody || !currentUser || !currentUser.id) return;
  try {
    const res = await fetch(`${API_BASE}/api/mentor/${currentUser.id}/comparativa-institucional`);
    if (!res.ok) return;
    const json = await res.json();
    const lista = json.comparativa || [];
    if (badgePos) badgePos.innerText = `Posición #${json.mi_posicion || 1} de ${json.total_mentores || 1}`;
    if (lista.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6" class="py-4 text-center text-slate-400">No hay suficientes datos comparativos aún.</td></tr>`;
      return;
    }
    tbody.innerHTML = lista.map(item => `
      <tr class="${item.es_mi_grupo ? 'bg-sky-50/70 dark:bg-[#061A33]' : ''}">
        <td class="py-2.5 text-center font-black ${item.es_mi_grupo ? 'text-sky-700 dark:text-sky-400' : 'text-slate-500'}">#${item.posicion}</td>
        <td class="py-2.5 font-bold ${item.es_mi_grupo ? 'text-[#0a192f] dark:text-white' : 'text-slate-600 dark:text-slate-300'}">${escapeHtml(item.grupo_codigo)}</td>
        <td class="py-2.5 text-center">${item.total_aprendices}</td>
        <td class="py-2.5 text-center font-bold">${item.avance_cursos_promedio}%</td>
        <td class="py-2.5 text-center font-bold">${item.promedio_quizzes}%</td>
        <td class="py-2.5 text-right font-black text-sky-700 dark:text-sky-400">${item.indice_rendimiento} pts</td>
      </tr>
    `).join('');
  } catch (_) {}
}

function actualizarBarraRolLote() {
  const checks = Array.from(document.querySelectorAll('.check-rol-lote:checked'));
  const barra = document.getElementById('barra-cambio-rol-lote');
  const lbl = document.getElementById('lbl-conteo-rol-lote');
  if (!barra) return;
  if (checks.length > 0) {
    barra.classList.remove('hidden');
    barra.classList.add('flex');
    if (lbl) lbl.innerText = `${checks.length} sel.`;
  } else {
    barra.classList.add('hidden');
    barra.classList.remove('flex');
  }
}

async function ejecutarCambioRolEnLote() {
  const ids = Array.from(document.querySelectorAll('.check-rol-lote:checked')).map(c => parseInt(c.value, 10)).filter(Boolean);
  const nuevoRol = document.getElementById('select-rol-lote-destino')?.value || 'Aprendiz';
  if (ids.length === 0) return;
  try {
    const res = await fetch(`${API_BASE}/api/usuarios/cambiar-rol-lote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        usuario_ids: ids,
        rol: nuevoRol,
        solicitante_rol: currentUser?.rol || '',
        solicitante_org_id: currentUser?.organizacion_id || null
      })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || 'Error al cambiar roles en lote');
    mostrarToast(data.mensaje || '✓ Roles actualizados.', 'exito');
    await cargarJerarquia3Columnas();
    actualizarBarraRolLote();
  } catch (err) {
    mostrarToast(err.message, 'error');
  }
}

// =====================================================================
// BUZÓN DE COMUNICADOS UNIDIRECCIONAL EN CASCADA (4 ROLES · SIN RESPUESTA)
// =====================================================================
let _tabBuzonActual = 'recibidos';

async function actualizarVisibilidadBuzonComunicados() {
  const btn = document.getElementById('btn-header-comunicados');
  const badge = document.getElementById('badge-comunicados-no-leidos');
  if (!btn) return;
  const rol = currentUser?.rol || '';
  const habilitado = !esAdminInstitucionalLegal() && Boolean(currentUser && rol);
  if (!habilitado) {
    btn.classList.add('hidden');
    if (badge) badge.classList.add('hidden');
    return;
  }
  btn.classList.remove('hidden');
  try {
    const params = new URLSearchParams({
      usuario_id: String(currentUser.id || 0),
      rol: rol,
      organizacion_id: String(currentUser.organizacion_id || 0)
    });
    const res = await fetch(`${API_BASE}/api/comunicados/listar?${params.toString()}`);
    if (!res.ok) return;
    const data = await res.json();
    const noLeidos = Number(data.no_leidos || 0);
    if (badge) {
      if (rol !== 'Super Administrador' && noLeidos > 0) {
        badge.innerText = noLeidos > 99 ? '99+' : String(noLeidos);
        badge.classList.remove('hidden');
      } else {
        badge.classList.add('hidden');
      }
    }
  } catch (e) {}
}

let _coleccionesDisponiblesBuzon = [];

async function poblarColeccionesAdjuntasBuzon() {
  const sel = document.getElementById('com-coleccion-adjunta-select');
  if (!sel || !currentUser) return;
  let lista = [];
  if (adminConvenioData && Array.isArray(adminConvenioData.colecciones_recibidas) && adminConvenioData.colecciones_recibidas.length > 0) {
    lista = adminConvenioData.colecciones_recibidas;
  } else {
    try {
      const orgId = currentUser.organizacion_id || '';
      const q = orgId ? `?organizacion_id=${encodeURIComponent(orgId)}` : '';
      const res = await fetch(`${API_BASE}/api/material/catalogo${q}`);
      const json = await res.json();
      lista = Array.isArray(json.data) ? json.data : (Array.isArray(json) ? json : []);
    } catch (_) {}
  }
  _coleccionesDisponiblesBuzon = lista;
  sel.innerHTML = '<option value="">Selecciona una colección / material para adjuntar...</option>' +
    lista.map((m, idx) => `<option value="${idx}">${escapeHtml(m.titulo || 'Colección')} (${escapeHtml(m.tipo_material || 'Material')})</option>`).join('');
}

function toggleSelectorColeccionComunicado() {
  const wrap = document.getElementById('wrap-adjuntar-coleccion-com');
  if (!wrap) return;
  const oculto = wrap.classList.toggle('hidden');
  if (!oculto) {
    poblarColeccionesAdjuntasBuzon();
  }
}

function aplicarColeccionAdjuntaComunicado(idxStr) {
  if (idxStr === '' || idxStr === null || idxStr === undefined) return;
  const m = _coleccionesDisponiblesBuzon[parseInt(idxStr, 10)];
  if (!m) return;
  const inpEnlace = document.getElementById('com-enlace-evento');
  const inpMensaje = document.getElementById('com-mensaje');
  const inpTitulo = document.getElementById('com-titulo');
  if (inpEnlace && m.enlace_url) {
    inpEnlace.value = m.enlace_url;
  }
  if (inpTitulo && !inpTitulo.value.trim()) {
    inpTitulo.value = `Colección asignada: ${m.titulo}`;
  }
  if (inpMensaje) {
    const notaCol = `Colección adjunta: ${m.titulo}`;
    if (!inpMensaje.value.includes(m.titulo)) {
      inpMensaje.value = inpMensaje.value.trim() ? `${inpMensaje.value.trim()}\n\n${notaCol}` : `${notaCol}\nPor favor revisa y socializa este material con tu grupo.`;
    }
  }
  mostrarToast(`✓ Colección "${m.titulo}" adjuntada al comunicado.`, 'exito');
}

function cambiarTabBuzonComunicados(tab) {
  _tabBuzonActual = tab;
  const btnRec = document.getElementById('btn-tab-buzon-recibidos');
  const btnEnvLista = document.getElementById('btn-tab-buzon-enviados');
  const btnRedactar = document.getElementById('btn-tab-buzon-enviar');
  const formRedactar = document.getElementById('panel-buzon-redactar');
  const barraRecibidos = document.getElementById('barra-buzon-solo-lectura');
  const listaEl = document.getElementById('lista-buzon-comunicados');

  [
    { el: btnRec, key: 'recibidos' },
    { el: btnEnvLista, key: 'enviados' },
    { el: btnRedactar, key: 'enviar' }
  ].forEach(({ el, key }) => {
    if (!el) return;
    if (tab === key) {
      el.classList.add('btn-tab-activo-claro', 'dark:bg-[#061A33]', 'dark:border-[#0EA5E9]', 'dark:text-white');
    } else {
      el.classList.remove('btn-tab-activo-claro', 'dark:bg-[#061A33]', 'dark:border-[#0EA5E9]', 'dark:text-white');
    }
  });

  if (formRedactar) formRedactar.classList.toggle('hidden', tab !== 'enviar');
  if (barraRecibidos) barraRecibidos.classList.toggle('hidden', tab !== 'recibidos');
  if (listaEl) listaEl.classList.toggle('hidden', tab === 'enviar');

  if (tab === 'enviar') {
    poblarColeccionesAdjuntasBuzon();
  } else {
    cargarComunicadosBuzon();
  }
}

async function abrirModalBuzonComunicados() {
  const modal = document.getElementById('modal-buzon-comunicados');
  if (!modal || !currentUser) return;
  const rol = currentUser.rol || '';
  const esSuper = rol === 'Super Administrador';
  const esAdmin = rol === 'Administrador';
  const esMentor = rol === 'Mentor';

  const tabsBox = document.getElementById('tabs-buzon-comunicados');
  const formRedactar = document.getElementById('panel-buzon-redactar');
  const barraSoloLectura = document.getElementById('barra-buzon-solo-lectura');
  const listaEl = document.getElementById('lista-buzon-comunicados');
  const subtitulo = document.getElementById('subtitulo-buzon-comunicados');
  const lblEmisor = document.getElementById('lbl-emisor-buzon-rol');
  const wrapOrg = document.getElementById('com-destinatario-org-wrap');
  const wrapRol = document.getElementById('com-destinatario-rol-wrap');
  const wrapGrupo = document.getElementById('com-destinatario-grupo-wrap');
  const wrapAdjCol = document.getElementById('wrap-adjuntar-coleccion-com');
  if (wrapAdjCol) wrapAdjCol.classList.add('hidden');

  if (wrapOrg) wrapOrg.classList.toggle('hidden', !esSuper);
  if (wrapRol) wrapRol.classList.toggle('hidden', !esAdmin);
  if (wrapGrupo) wrapGrupo.classList.toggle('hidden', !esMentor);
  if (lblEmisor) lblEmisor.innerText = `Emisor: ${rol}`;

  if (esSuper) {
    _tabBuzonActual = 'enviar';
    if (tabsBox) tabsBox.classList.add('hidden');
    if (formRedactar) formRedactar.classList.remove('hidden');
    if (barraSoloLectura) barraSoloLectura.classList.add('hidden');
    if (listaEl) listaEl.classList.remove('hidden');
    if (subtitulo) subtitulo.innerText = 'Superadministrador: envía comunicados e invitaciones oficiales a Administradores Institucionales.';
    const selOrg = document.getElementById('com-destinatario-org');
    if (selOrg) {
      if (allOrganizations.length === 0) {
        try {
          const r = await fetch(`${API_BASE}/api/organizaciones/listar`);
          const j = await r.json();
          allOrganizations = j.data || [];
        } catch (_) {}
      }
      selOrg.innerHTML = '<option value="">Todas las Instituciones</option>' +
        allOrganizations.map(o => `<option value="${o.id}">${escapeHtml(o.nombre)}</option>`).join('');
    }
    poblarColeccionesAdjuntasBuzon();
  } else if (esAdmin || esMentor) {
    _tabBuzonActual = 'recibidos';
    if (tabsBox) tabsBox.classList.remove('hidden');
    if (subtitulo) {
      subtitulo.innerText = esAdmin
        ? 'Gestiona tus comunicados recibidos de Consultoría y envía avisos oficiales exclusivamente a tus Mentores.'
        : 'Consulta comunicados institucionales y envía recordatorios a los Aprendices de tu grupo.';
    }
    cambiarTabBuzonComunicados('recibidos');
  } else {
    // Aprendiz: bandeja de avisos recibidos
    _tabBuzonActual = 'recibidos';
    if (tabsBox) tabsBox.classList.add('hidden');
    if (formRedactar) formRedactar.classList.add('hidden');
    if (barraSoloLectura) barraSoloLectura.classList.remove('hidden');
    if (listaEl) listaEl.classList.remove('hidden');
    if (subtitulo) subtitulo.innerText = 'Avisos oficiales de tu institución y tu mentor.';
  }

  modal.classList.remove('hidden');
  if (_tabBuzonActual !== 'enviar' || esSuper) {
    await cargarComunicadosBuzon();
  }
  refrescarIconos();
}

async function cargarComunicadosBuzon() {
  const lista = document.getElementById('lista-buzon-comunicados');
  if (!lista || !currentUser) return;
  try {
    const params = new URLSearchParams({
      usuario_id: String(currentUser.id || 0),
      rol: currentUser.rol || '',
      organizacion_id: String(currentUser.organizacion_id || 0)
    });
    const res = await fetch(`${API_BASE}/api/comunicados/listar?${params.toString()}`);
    const json = await res.json();
    const mostrandoEnviados = (_tabBuzonActual === 'enviados' || _tabBuzonActual === 'enviar' || currentUser.rol === 'Super Administrador');
    const items = mostrandoEnviados ? (json.enviados || json.data || []) : (json.recibidos || json.data || []);

    if (items.length === 0) {
      lista.innerHTML = `<div class="p-8 rounded-xl bg-slate-50 dark:bg-[#121216] border border-slate-200 dark:border-[#22222A] text-center text-xs text-slate-500 dark:text-slate-400">No hay comunicados en esta bandeja todavía.</div>`;
      return;
    }

    lista.innerHTML = items.map(c => {
      const noLeido = !mostrandoEnviados && !c.leido;
      const badgeEstado = mostrandoEnviados
        ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-[#18181F] text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-[#27272A]">Lecturas: ${c.total_lecturas || 0}</span>`
        : (noLeido
          ? `<button type="button" onclick="marcarComunicadoLeido(${c.id})" class="btn-admin-blanco px-2.5 py-1 rounded-lg text-[10px] font-bold transition-colors cursor-pointer">Marcar como leído</button>`
          : `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-[#121216] text-slate-600 dark:text-sky-400 border border-slate-200 dark:border-[#27272A]">✓ Leído</span>`
        );

      return `
        <div class="p-4 rounded-xl ${noLeido ? 'bg-sky-50/60 dark:bg-[#0F1520] border-sky-300 dark:border-[#0EA5E9]' : 'bg-white dark:bg-[#121216] border-slate-200 dark:border-[#22222A]'} border space-y-2 transition-colors">
          <div class="flex items-start justify-between gap-2">
            <div class="space-y-0.5 min-w-0">
              <div class="flex items-center gap-2 flex-wrap">
                ${noLeido ? '<span class="w-2 h-2 rounded-full bg-sky-500 shrink-0"></span>' : ''}
                <h5 class="text-sm font-bold text-[#0a192f] dark:text-white">${escapeHtml(c.titulo)}</h5>
              </div>
              <p class="text-[11px] text-slate-500 dark:text-slate-400">
                De: <strong class="text-slate-700 dark:text-slate-200">${escapeHtml(c.remitente_nombre || c.remitente_rol || 'Consultoría')}</strong> · Para: <strong class="text-slate-700 dark:text-slate-200">${escapeHtml(c.destinatario_rol || 'Mentores')} (${escapeHtml(c.organizacion_nombre || 'Todas')})</strong> · ${escapeHtml(c.fecha_envio || '')}
              </p>
            </div>
            <div class="shrink-0">${badgeEstado}</div>
          </div>
          <p class="text-xs text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-line">${escapeHtml(c.mensaje)}</p>
          ${c.enlace_evento ? `
            <div class="pt-2 border-t border-slate-100 dark:border-[#22222A] flex items-center justify-end gap-2 flex-wrap text-[11px]">
              <a href="${escapeHtml(c.enlace_evento)}" target="_blank" class="text-sky-600 dark:text-sky-400 hover:underline font-bold inline-flex items-center gap-1">Abrir colección / enlace <i data-lucide="external-link" class="w-3 h-3"></i></a>
            </div>
          ` : ''}
        </div>
      `;
    }).join('');
    refrescarIconos();
    actualizarVisibilidadBuzonComunicados();
  } catch (e) {
    lista.innerHTML = `<div class="p-4 text-center text-xs text-slate-400">Error al cargar comunicados.</div>`;
  }
}

async function enviarComunicadoOficial(event) {
  event.preventDefault();
  const rol = currentUser?.rol || '';
  if (!currentUser || !['Super Administrador', 'Administrador', 'Mentor'].includes(rol)) {
    mostrarToast('Tu rol no tiene permisos para redactar comunicados.', 'error');
    return;
  }
  const btn = document.getElementById('btn-enviar-comunicado');
  const titulo = document.getElementById('com-titulo')?.value?.trim() || '';
  const mensaje = document.getElementById('com-mensaje')?.value?.trim() || '';
  const enlace_evento = document.getElementById('com-enlace-evento')?.value?.trim() || null;
  const orgVal = (rol === 'Super Administrador') ? (document.getElementById('com-destinatario-org')?.value || '') : (currentUser.organizacion_id || '');
  const organizacion_id = orgVal ? parseInt(orgVal, 10) : null;
  // Administrador Institucional envía EXCLUSIVAMENTE a Mentores
  const destinatario_rol = (rol === 'Super Administrador')
    ? 'Administrador'
    : (rol === 'Administrador' ? 'Mentor' : 'Aprendiz');

  try {
    if (btn) btn.disabled = true;
    const res = await fetch(`${API_BASE}/api/comunicados/enviar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        titulo,
        mensaje,
        fecha_evento: null,
        enlace_evento,
        organizacion_id,
        destinatario_rol,
        mentor_id: rol === 'Mentor' ? currentUser.id : null,
        remitente_id: currentUser.id || null,
        remitente_rol: rol,
        remitente_correo: currentUser.correo || 'alexander.nino.583@gmail.com'
      })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || 'No se pudo enviar el comunicado');
    mostrarToast(data.mensaje || '✓ Comunicado enviado oficialmente.', 'exito');
    if (document.getElementById('com-titulo')) document.getElementById('com-titulo').value = '';
    if (document.getElementById('com-mensaje')) document.getElementById('com-mensaje').value = '';
    if (document.getElementById('com-enlace-evento')) document.getElementById('com-enlace-evento').value = '';
    if (document.getElementById('com-coleccion-adjunta-select')) document.getElementById('com-coleccion-adjunta-select').value = '';
    if (rol === 'Administrador' || rol === 'Mentor') {
      cambiarTabBuzonComunicados('enviados');
    } else {
      await cargarComunicadosBuzon();
    }
  } catch (err) {
    mostrarToast(err.message, 'error');
  } finally {
    if (btn) btn.disabled = false;
  }
}

async function marcarComunicadoLeido(comunicadoId) {
  if (!currentUser) return;
  try {
    await fetch(`${API_BASE}/api/comunicados/${comunicadoId}/marcar-leido`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ usuario_id: currentUser.id, rol: currentUser.rol, organizacion_id: currentUser.organizacion_id || null })
    });
    await cargarComunicadosBuzon();
  } catch (_) {}
}

async function marcarTodosComunicadosLeidos() {
  if (!currentUser) return;
  try {
    await fetch(`${API_BASE}/api/comunicados/marcar-todos-leidos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ usuario_id: currentUser.id, rol: currentUser.rol, organizacion_id: currentUser.organizacion_id || null })
    });
    await cargarComunicadosBuzon();
  } catch (_) {}
}

// Iniciar automáticamente sincronización si el usuario ya está autenticado en localStorage
document.addEventListener('DOMContentLoaded', function () {
  try {
    const rawUser = localStorage.getItem('edtech_usuario');
    if (rawUser) {
      const u = JSON.parse(rawUser);
      if (u && (u.id || u.correo)) {
        setTimeout(() => {
          conectarTiempoReal(u.organizacion_id || u.tenant_id, u.token);
        }, 1200);
      }
    }
  } catch (e) {}
});
