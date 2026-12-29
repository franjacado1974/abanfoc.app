#!/usr/bin/env node
/**
 * VERIFICADOR AUTOMÁTICO DE BLINDAJE INTEGRAL DE FUNCIONALIDADES
 * Se ejecuta antes de cada build/deploy (prebuild).
 * Si alguna regla de blindaje de AGENTS.md se rompe, aborta la compilación con error.
 */

const fs = require('fs');
const path = require('path');

console.log('🛡️ Verificando blindaje integral de todas las funcionalidades del proyecto...');

let errors = [];

// 0. Mandato Supremo: NO SALTARSE LAS REGLAS
const agentsMdPath = path.join(__dirname, '../.agents/AGENTS.md');
if (fs.existsSync(agentsMdPath)) {
  const agentsMdContent = fs.readFileSync(agentsMdPath, 'utf8');
  if (!agentsMdContent.includes('NO SALTARSE LAS REGLAS')) {
    errors.push('CRÍTICO: AGENTS.md carece del mandato supremo "NO SALTARSE LAS REGLAS".');
  }
}

// 1. Verificación de RevisionChecklist.tsx
const revChecklistPath = path.join(__dirname, '../src/RevisionChecklist.tsx');
if (!fs.existsSync(revChecklistPath)) {
  errors.push('No se encontró src/RevisionChecklist.tsx');
} else {
  const content = fs.readFileSync(revChecklistPath, 'utf8');

  // a. Autogeneración directa a eq.anomalias
  if (!content.includes('updated.anomalias = resultAnoStr') && !content.includes('updated.anomalias = lineasActuales.join') && !content.includes('evaluarAnomaliasPorFecha')) {
    errors.push('CRÍTICO: RevisionChecklist.tsx carece de la asignación incondicional a updated.anomalias en handleCheckChange.');
  }

  // b. Reglas de anomalías de fecha oficial de Extintores y BIEs
  if (!content.includes('- Extintor caducado + de 20 años') || !content.includes('- Extintor necesita retimbrado obligatorio de los 5 años.')) {
    errors.push('CRÍTICO: RevisionChecklist.tsx carece del texto reglamentario obligatorio para anomalías de fecha (AGENTS.md REGLA 7).');
  }

  // c. Exclusión de la pregunta de estado final del sistema
  if (!content.includes('esPreguntaEstadoFinal')) {
    errors.push('CRÍTICO: RevisionChecklist.tsx carece de la exclusión de la pregunta resumen de estado final en la autogeneración de anomalías.');
  }

  // d. Preservación estricta de espacios y saltos de línea manuales en anomalías
  if (!content.includes('matchEndNewlines') || content.includes('split(/\\r?\\n/).map((l: string) => l.trim()).filter(Boolean)')) {
    errors.push('CRÍTICO: RevisionChecklist.tsx carece de la preservación estricta de espacios y saltos de línea manuales en evaluarAnomaliasPorFecha.');
  }
  // e. Modales flotantes de advertencias, retimbrado y mensaje final de 3 segundos
  if (!content.includes('showEquiposSinRevisarModal') || !content.includes('showEquiposFechaInvalidaModal') || !content.includes('showPreguntaRetimbrarModal')) {
    errors.push('CRÍTICO: RevisionChecklist.tsx carece de los modales flotantes obligatorios de aviso de equipos/fechas o retimbrado (AGENTS.md REGLA 10).');
  }
  if (!content.includes('Parte finalizado pendiente de supervisar por el responsable')) {
    errors.push('CRÍTICO: RevisionChecklist.tsx carece del mensaje de cierre obligatorio "Parte finalizado pendiente de supervisar por el responsable".');
  }
  if (!content.includes('3000')) {
    errors.push('CRÍTICO: RevisionChecklist.tsx carece del temporizador de 3 segundos (3000ms) para la permanencia del mensaje final.');
  }

  // f. Aviso de proximidad obligatorio en observaciones de extintores (AGENTS.md REGLA 7)
  if (!content.includes('TEXTO_AVISO_PROXIMIDAD_EXTINTOR') || !content.includes('evaluarObservacionesPorFecha') || !content.includes('Se informa que se acerca la fecha de retimbrado o sustitución de este equipo en los próximos 3 meses.')) {
    errors.push('CRÍTICO: RevisionChecklist.tsx carece del aviso de proximidad reglamentario obligatorio en observaciones de extintores (AGENTS.md REGLA 7).');
  }
  if (!content.includes('parseFechaUniversal') || !content.includes('extraerFechasEquipo')) {
    errors.push('CRÍTICO: RevisionChecklist.tsx carece de las funciones blindadas parseFechaUniversal y extraerFechasEquipo para extintores.');
  }
}

// 2. Verificación de los 18 componentes de sistemas
const sistemasDir = path.join(__dirname, '../src/components/RevisionSistemas');
if (!fs.existsSync(sistemasDir)) {
  errors.push('No se encontró el directorio src/components/RevisionSistemas');
} else {
  const files = fs.readdirSync(sistemasDir).filter(f => f.endsWith('.tsx'));
  if (files.length === 0) {
    errors.push('No hay componentes en src/components/RevisionSistemas');
  }

  files.forEach(file => {
    const filePath = path.join(sistemasDir, file);
    const content = fs.readFileSync(filePath, 'utf8');

    const hasAnomalias = content.includes('Anomalías del equipo:');
    const hasObservaciones = content.includes('Observaciones del equipo:');
    const hasMerged = content.includes('Observaciones y anomalías');

    if (!hasAnomalias) {
      errors.push(`${file} no contiene la casilla separada 'Anomalías del equipo:'.`);
    }
    if (!hasObservaciones) {
      errors.push(`${file} no contiene la casilla separada 'Observaciones del equipo:'.`);
    }
    if (hasMerged) {
      errors.push(`${file} contiene la etiqueta errónea unificada 'Observaciones y anomalías'.`);
    }
  });
}

// 3. Verificación de la maquetación y ordenación en pdfGenerator.ts
const pdfGenPath = path.join(__dirname, '../src/pdfGenerator.ts');
if (!fs.existsSync(pdfGenPath)) {
  errors.push('No se encontró src/pdfGenerator.ts');
} else {
  const content = fs.readFileSync(pdfGenPath, 'utf8');
  if (!content.includes('sistemasExtintores') || !content.includes('sistemasBies') || !content.includes('sistemasDeteccion')) {
    errors.push('CRÍTICO: pdfGenerator.ts carece de la ordenación estricta (Extintores -> BIEs -> Detección -> Resto) en el Certificado PDF.');
  }
}

// 4. Verificación de Partes.tsx (Estado Retimbrando y Luz Roja Parpadeante)
const partesPath = path.join(__dirname, '../src/Partes.tsx');
if (!fs.existsSync(partesPath)) {
  errors.push('No se encontró src/Partes.tsx');
} else {
  const content = fs.readFileSync(partesPath, 'utf8');
  if (!content.includes('Retimbrando') || !content.includes('animate-pulse') || !content.includes('bg-red-600')) {
    errors.push('CRÍTICO: Partes.tsx carece del estado "Retimbrando" o la luz roja parpadeante obligatoria (AGENTS.md REGLA 11).');
  }
}

// 5. Verificación de Sidebar.tsx (Barra de accesos directos sin texto, Modal Flotante y Estructura de 7 Categorías)
const sidebarPath = path.join(__dirname, '../src/components/Sidebar.tsx');
if (fs.existsSync(sidebarPath)) {
  const content = fs.readFileSync(sidebarPath, 'utf8');
  if (!content.includes('showLogoutModal') || !content.includes('¿Cerrar sesión?')) {
    errors.push('CRÍTICO: Sidebar.tsx carece de la ventana flotante de confirmación de cierre de sesión (AGENTS.md REGLA 12).');
  }
  if (!content.includes('APP_VERSION') || !content.includes('/ajustes') || !content.includes('/buzon')) {
    errors.push('CRÍTICO: Sidebar.tsx carece de los accesos directos por icono debajo del número de versión (AGENTS.md REGLA 13).');
  }
  if (!content.includes('CATEGORIAS_MENU') || !content.includes('subItems') || !content.includes('ChevronDown')) {
    errors.push('CRÍTICO: Sidebar.tsx carece de la estructura de categorías con submenús desplegables.');
  }
  if (!content.includes('/metodos')) {
    errors.push('CRÍTICO: Sidebar.tsx carece de la sección Métodos (/metodos).');
  }
}

// 6. Verificación de Reparaciones.tsx (AGENTS.md REGLA 14)
const reparacionesPath = path.join(__dirname, '../src/Reparaciones.tsx');
if (!fs.existsSync(reparacionesPath)) {
  errors.push('No se encontró src/Reparaciones.tsx');
} else {
  const content = fs.readFileSync(reparacionesPath, 'utf8');
  if (!content.includes('REPARACIÓN') || !content.includes('TÉCNICO ASIGNADO') || !content.includes('COMERCIAL') || !content.includes('NOTA')) {
    errors.push('CRÍTICO: Reparaciones.tsx carece de las columnas obligatorias de la tabla (AGENTS.md REGLA 14).');
  }
  if (!content.includes('StickyNote') || !content.includes('animate-ping') || !content.includes('bg-red-600')) {
    errors.push('CRÍTICO: Reparaciones.tsx carece del icono StickyNote con indicador de notificación rojo parpadeante (AGENTS.md REGLA 14).');
  }
  if (!content.includes('MESES_CONFIG') || !content.includes('activeMonth')) {
    errors.push('CRÍTICO: Reparaciones.tsx carece de la navegación mensual por pestañas y configuración de meses (AGENTS.md REGLA 14).');
  }
  if ((!content.includes('ReceiptText') && !content.includes('Albarán creado')) || !content.includes('albaranModalItem')) {
    errors.push('CRÍTICO: Reparaciones.tsx carece del botón o modal para crear albaranes directos (AGENTS.md REGLA 14).');
  }
  if (!content.includes('!r.facturado')) {
    errors.push('CRÍTICO: Reparaciones.tsx carece del filtrado para excluir tareas facturadas (AGENTS.md REGLA 14).');
  }
  if (!content.includes('subscribeReparaciones') || !content.includes('updateReparacion')) {
    errors.push('CRÍTICO: Reparaciones.tsx carece de la integración de sincronización Firestore.');
  }
}

// 7. Verificación de Instalaciones.tsx (AGENTS.md REGLA 15)
const instalacionesPath = path.join(__dirname, '../src/Instalaciones.tsx');
if (!fs.existsSync(instalacionesPath)) {
  errors.push('No se encontró src/Instalaciones.tsx');
} else {
  const content = fs.readFileSync(instalacionesPath, 'utf8');
  if (!content.includes('INSTALACIÓN') || !content.includes('TÉCNICO ASIGNADO') || !content.includes('COMERCIAL') || !content.includes('NOTA')) {
    errors.push('CRÍTICO: Instalaciones.tsx carece de las columnas obligatorias de la tabla (AGENTS.md REGLA 15).');
  }
  if (!content.includes('StickyNote') || !content.includes('animate-ping') || !content.includes('bg-red-600')) {
    errors.push('CRÍTICO: Instalaciones.tsx carece del icono StickyNote con indicador de notificación rojo parpadeante (AGENTS.md REGLA 15).');
  }
  if (!content.includes('MESES_CONFIG') || !content.includes('activeMonth')) {
    errors.push('CRÍTICO: Instalaciones.tsx carece de la navegación mensual por pestañas y configuración de meses (AGENTS.md REGLA 15).');
  }
  if ((!content.includes('ReceiptText') && !content.includes('Albarán creado')) || !content.includes('albaranModalItem')) {
    errors.push('CRÍTICO: Instalaciones.tsx carece del botón o modal para crear albaranes directos (AGENTS.md REGLA 15).');
  }
  if (!content.includes('!i.facturado')) {
    errors.push('CRÍTICO: Instalaciones.tsx carece del filtrado para excluir tareas facturadas (AGENTS.md REGLA 15).');
  }
  if (!content.includes('subscribeInstalaciones') || !content.includes('updateInstalacion')) {
    errors.push('CRÍTICO: Instalaciones.tsx carece de la integración de sincronización Firestore.');
  }
}

// 8. Verificación de Observaciones del Técnico en Azul en el Acta PDF (AGENTS.md REGLA 16)
if (fs.existsSync(pdfGenPath)) {
  const content = fs.readFileSync(pdfGenPath, 'utf8');
  if (!content.includes('OBSERVACIONES DEL TÉCNICO') || !content.includes('doc.setTextColor(0, 82, 204)')) {
    errors.push('CRÍTICO: pdfGenerator.ts carece de la impresión de Observaciones del Técnico en color Azul (AGENTS.md REGLA 16).');
  }
}

// 9. Verificación de Lógica del Triángulo de Aviso, Luces Numeradas y Scroll Posicionado (AGENTS.md REGLAS 17 y 18)
if (fs.existsSync(revChecklistPath)) {
  const content = fs.readFileSync(revChecklistPath, 'utf8');
  if (!content.includes("typeof eq.anomalias === 'string' && eq.anomalias.trim() !== ''")) {
    errors.push('CRÍTICO: RevisionChecklist.tsx carece de la comprobación estricta de anomalías escritas para el triángulo de aviso (AGENTS.md REGLA 17).');
  }
  if (!content.includes('headerOffset = 160') || (!content.includes('min-w-[22px] h-[22px]') && !content.includes('min-w-[14px] h-[14px]'))) {
    errors.push('CRÍTICO: RevisionChecklist.tsx carece del desfasamiento de scroll de 160px o las luces numeradas (AGENTS.md REGLA 18).');
  }
}

// 10. Verificación de alerta >40 caracteres en campo Ubicación (AGENTS.md REGLA 19)
const eqFormPath = path.join(__dirname, '../src/components/EquipoFormulario.tsx');
if (fs.existsSync(eqFormPath)) {
  const content = fs.readFileSync(eqFormPath, 'utf8');
  if (!content.includes('isUbicacionExcedida') || !content.includes('value.length > 40')) {
    errors.push('CRÍTICO: EquipoFormulario.tsx carece de la alerta en rojo para ubicaciones > 40 caracteres (AGENTS.md REGLA 19).');
  }
}

// 11. Verificación de 1 sola fila y ancho 269mm en Actas PDF (AGENTS.md REGLA 20)
if (fs.existsSync(pdfGenPath)) {
  const content = fs.readFileSync(pdfGenPath, 'utf8');
  if (!content.includes('tableWidth: 269') || !content.includes('data.cell.styles.overflow = \'hidden\'')) {
    errors.push('CRÍTICO: pdfGenerator.ts carece del forzado de 1 sola fila y ancho uniforme de 269mm (AGENTS.md REGLA 20).');
  }
  // 12. Verificación del orden reglamentario de sistemas en Actas (AGENTS.md REGLA 21)
  if (!content.includes('// Orden de sistemas en Actas: 1º EXTINTORES, 2º BOCAS DE INCENDIO (BIE), 3º HIDRANTES, 4º CASETAS') && !content.includes('sistemasOrdenados')) {
    errors.push('CRÍTICO: pdfGenerator.ts carece del orden reglamentario estricto de sistemas (AGENTS.md REGLA 21).');
  }
}

// 13. Verificación de exclusividad de Configuraciones para SuperUsuario (AGENTS.md REGLA 22)
if (fs.existsSync(sidebarPath)) {
  const content = fs.readFileSync(sidebarPath, 'utf8');
  if (content.includes("['super-administrador', 'administrador'].includes(userRole)") && content.includes('/ajustes')) {
    errors.push('CRÍTICO: Sidebar.tsx no debe permitir el menú configuraciones al rol administrador (AGENTS.md REGLA 22).');
  }
  if (!content.includes("['super-administrador', 'superusuario', 'superadministrador'].includes(userRole)")) {
    errors.push('CRÍTICO: Sidebar.tsx carece de la restricción exclusiva de Configuraciones para SuperUsuario (AGENTS.md REGLA 22).');
  }
}

const appPath = path.join(__dirname, '../src/App.tsx');
if (fs.existsSync(appPath)) {
  const content = fs.readFileSync(appPath, 'utf8');
  const matchAjustes = content.match(/<Route\s+path="\/ajustes"[\s\S]*?allowedRoles=\{([^}]+)\}/);
  if (matchAjustes && matchAjustes[1].includes("'administrador'")) {
    errors.push('CRÍTICO: App.tsx permite acceso a /ajustes a usuarios administradores no superusuarios (AGENTS.md REGLA 22).');
  }
  if (!content.includes('path="/ajustes"') || (matchAjustes && !matchAjustes[1].includes("'super-administrador'"))) {
    errors.push('CRÍTICO: App.tsx carece de la ruta protegida /ajustes para super-administrador (AGENTS.md REGLA 22).');
  }
}

// 14. Verificación de Pruebas Técnicas y Ensayos Hidráulicos (AGENTS.md REGLA 25)
const pruebasTecPath = path.join(__dirname, '../src/PruebasTecnicas.tsx');
if (!fs.existsSync(pruebasTecPath)) {
  errors.push('CRÍTICO: No se encontró src/PruebasTecnicas.tsx (AGENTS.md REGLA 25).');
} else {
  const content = fs.readFileSync(pruebasTecPath, 'utf8');
  if (!content.includes("'pruebas_tecnicas'") || !content.includes('onSnapshot')) {
    errors.push('CRÍTICO: PruebasTecnicas.tsx carece de la sincronización en tiempo real con la colección pruebas_tecnicas (AGENTS.md REGLA 25).');
  }
  if (!content.includes('empresaMantenedora') || !content.includes('equipoMedicion') || !content.includes('tipoEquipo')) {
    errors.push('CRÍTICO: PruebasTecnicas.tsx carece de los campos unificados en Datos Generales del Ensayo (AGENTS.md REGLA 25).');
  }
  if (!content.includes('qTotalNum') || !content.includes('q1Num + q2Num')) {
    errors.push('CRÍTICO: PruebasTecnicas.tsx carece del cálculo automático de caudal simultáneo Q1 + Q2 (AGENTS.md REGLA 25).');
  }
  if (!content.includes('handleExportPDF') || !content.includes('Descargar Informe PDF')) {
    errors.push('CRÍTICO: PruebasTecnicas.tsx carece de la generación/descarga de informe PDF oficial (AGENTS.md REGLA 25).');
  }
  if (!content.includes('Recuperar ensayo anterior') && !content.includes('Recuperar ensayos anteriores')) {
    errors.push('CRÍTICO: PruebasTecnicas.tsx carece del desplegable/buscador de ensayos anteriores guardados (AGENTS.md REGLA 25).');
  }

  // 15. Verificación de Aislamiento de Firmas por Empresa y Maquetación (AGENTS.md REGLA 26)
  if (!content.includes('matchedEmpRaw?.selloUrl') && !content.includes('matchedEmpRaw?.ingenieroFirmaUrl')) {
    errors.push('CRÍTICO: PruebasTecnicas.tsx carece del aislamiento estricto de firmas y sellos por empresa (AGENTS.md REGLA 26).');
  }
  if (!content.includes('PRUEBA NO CONFORME.') && !content.includes('PRUEBA CONFORME.')) {
    errors.push('CRÍTICO: PruebasTecnicas.tsx carece de la estructuración en 2 líneas del dictamen en el PDF (AGENTS.md REGLA 26).');
  }
  if (!content.includes('selloX = 105')) {
    errors.push('CRÍTICO: PruebasTecnicas.tsx carece de la posición centrada del sello de empresa (AGENTS.md REGLA 26).');
  }

  // 16. Verificación de Valores Normativos en Ensayos Hidráulicos (AGENTS.md REGLA 27)
  if (!content.includes('caudalMin1Eq: 100') || !content.includes('caudalMin2Eq: 200') || !content.includes('caudalMin1Eq: 500') || !content.includes('caudalMin1Eq: 1000')) {
    errors.push('CRÍTICO: PruebasTecnicas.tsx carece de los valores normativos mínimos de caudal y presión (AGENTS.md REGLA 27).');
  }
  if (!content.includes('UNE 23500:2021 y Real Decreto 513/2017 de 22 de mayo') || !content.includes('UNE 23500:2021 y R.I.P.CI.')) {
    errors.push('CRÍTICO: PruebasTecnicas.tsx carece de las referencias normativas obligatorias (AGENTS.md REGLA 27).');
  }
  if (!content.includes('formatFechaEnsayo')) {
    errors.push('CRÍTICO: PruebasTecnicas.tsx carece de la función de formateo de fecha DD/MM/YYYY (AGENTS.md REGLA 27).');
  }
}

// 17. Verificación de Edición, Membrete Oficial y Firmas en Certificados (AGENTS.md REGLA 28)
const certsPath = path.join(__dirname, '../src/Certificados.tsx');
if (!fs.existsSync(certsPath)) {
  errors.push('CRÍTICO: No se encontró src/Certificados.tsx (AGENTS.md REGLA 28).');
} else {
  const certContent = fs.readFileSync(certsPath, 'utf8');
  if (!certContent.includes('handleOpenEditModal') || !certContent.includes('editingCert')) {
    errors.push('CRÍTICO: Certificados.tsx carece del soporte de edición completa de certificados (AGENTS.md REGLA 28).');
  }
  if (!certContent.includes('canvasTecnicoRef') || !certContent.includes('firmaTecnico')) {
    errors.push('CRÍTICO: Certificados.tsx carece del canvas digital para la firma del técnico mantenedor (AGENTS.md REGLA 28).');
  }
}

if (fs.existsSync(pdfGenPath)) {
  const pdfContent = fs.readFileSync(pdfGenPath, 'utf8');
  if (!pdfContent.includes("cargaDatosEmpresa('ABANFOC S.L.')") && !pdfContent.includes('ABANFOC S.L.')) {
    errors.push('CRÍTICO: pdfGenerator.ts carece del forzado permanente de ABANFOC S.L. en certificados oficiales (AGENTS.md REGLA 28).');
  }
  const certIdx = pdfContent.indexOf('export const generarCertificadoPDF');
  const certSlice = certIdx !== -1 ? pdfContent.slice(certIdx) : '';
  if ((!certSlice.includes('box1X = margen') && !certSlice.includes('box1X = 22')) || (!certSlice.includes('box2X = pageWidth - margen - boxW') && !certSlice.includes('box2X = 113')) || certSlice.includes('Conformidad Cliente')) {
    errors.push('CRÍTICO: pdfGenerator.ts carece de la distribución de 2 firmas oficiales o contiene la casilla cliente en el Certificado Oficial (AGENTS.md REGLA 28).');
  }
}

// 18. Verificación de Papelera de Reciclaje y Retención de 100 Días (AGENTS.md REGLA 29)
const papeleraPath = path.join(__dirname, '../src/Papelera.tsx');
if (!fs.existsSync(papeleraPath)) {
  errors.push('CRÍTICO: No se encontró src/Papelera.tsx (AGENTS.md REGLA 29).');
} else {
  const papContent = fs.readFileSync(papeleraPath, 'utf8');
  if (!papContent.includes('subscribePapelera') || !papContent.includes('restaurarElementoPapelera')) {
    errors.push('CRÍTICO: Papelera.tsx carece de las funciones de suscripción y restauración (AGENTS.md REGLA 29).');
  }
  if (!papContent.includes('100') || !papContent.includes('calcularDiasRestantes')) {
    errors.push('CRÍTICO: Papelera.tsx carece del cálculo y visualización de retención de 100 días (AGENTS.md REGLA 29).');
  }
}

if (fs.existsSync(sidebarPath)) {
  const sideContent = fs.readFileSync(sidebarPath, 'utf8');
  if (!sideContent.includes('/papelera') || !sideContent.includes('Trash2')) {
    errors.push('CRÍTICO: Sidebar.tsx carece del acceso directo a la Papelera con icono Trash2 (AGENTS.md REGLA 29).');
  }
}

const firebasePath = path.join(__dirname, '../src/firebase.tsx');
if (fs.existsSync(firebasePath)) {
  const fbContent = fs.readFileSync(firebasePath, 'utf8');
  if (!fbContent.includes('moverAPapelera') || !fbContent.includes('cleanUndefinedForFirestore')) {
    errors.push('CRÍTICO: firebase.tsx carece de moverAPapelera o sanitización cleanUndefinedForFirestore (AGENTS.md REGLA 29).');
  }
}

// 19. Verificación de 7 Categorías y Submenús en el Menú Lateral (AGENTS.md REGLA 30)
if (fs.existsSync(sidebarPath)) {
  const sideContent = fs.readFileSync(sidebarPath, 'utf8');
  if (!sideContent.includes('CATEGORIAS_MENU') || !sideContent.includes('subItems') || !sideContent.includes('ChevronDown')) {
    errors.push('CRÍTICO: Sidebar.tsx carece de la estructura CATEGORIAS_MENU o subItems reglamentarios (AGENTS.md REGLA 30).');
  }
  if (!sideContent.includes('title: \'Tutoriales\'') && !sideContent.includes('title: "Tutoriales"')) {
    errors.push('CRÍTICO: Sidebar.tsx carece del menú oficial con título Tutoriales (AGENTS.md REGLA 30 y 31).');
  }
}

// 20. Verificación del Módulo de Tutoriales y Soporte OneDrive (AGENTS.md REGLA 31)
const metodosPath = path.join(__dirname, '../src/Metodos.tsx');
if (!fs.existsSync(metodosPath)) {
  errors.push('CRÍTICO: No se encontró src/Metodos.tsx para el módulo de Tutoriales (AGENTS.md REGLA 31).');
} else {
  const metContent = fs.readFileSync(metodosPath, 'utf8');
  if (!metContent.includes('tutoriales_metodos') || !metContent.includes('getEmbedInfo')) {
    errors.push('CRÍTICO: Metodos.tsx carece de persistencia en tutoriales_metodos o del analizador getEmbedInfo (AGENTS.md REGLA 31).');
  }
  if (!metContent.includes('1drv.ms') || !metContent.includes('Abrir y Reproducir en OneDrive')) {
    errors.push('CRÍTICO: Metodos.tsx carece del soporte e interfaz específica para enlaces de Microsoft OneDrive (AGENTS.md REGLA 31).');
  }
  if (!metContent.includes('handleOpenCreateModal') || !metContent.includes('handleConfirmDelete')) {
    errors.push('CRÍTICO: Metodos.tsx carece de las funciones completas de creación, edición y eliminación de tutoriales (AGENTS.md REGLA 31).');
  }
}

// 21. Verificación del Módulo de Calendario Principal (AGENTS.md REGLA 32)
const calPath = path.join(__dirname, '../src/Calendario.tsx');
if (!fs.existsSync(calPath)) {
  errors.push('CRÍTICO: No se encontró src/Calendario.tsx (AGENTS.md REGLA 32).');
} else {
  const calContent = fs.readFileSync(calPath, 'utf8');
  if (!calContent.includes('h-screen') || !calContent.includes('max-h-screen')) {
    errors.push('CRÍTICO: Calendario.tsx carece del ajuste de altura completa h-screen / max-h-screen (AGENTS.md REGLA 32).');
  }
  if (!calContent.includes('handleDrop') || (!calContent.includes('draggable') && !calContent.includes('draggable={true}'))) {
    errors.push('CRÍTICO: Calendario.tsx carece del sistema de arrastrar y soltar (Drag & Drop) (AGENTS.md REGLA 32).');
  }
  if (!calContent.includes('bg-amber-100') || !calContent.includes('bg-sky-100') || !calContent.includes('bg-red-100')) {
    errors.push('CRÍTICO: Calendario.tsx carece del esquema oficial de colores (Dorado, Azul, Rojo) (AGENTS.md REGLA 32).');
  }
  if (!calContent.includes('selectedEvento') || !calContent.includes('selectedEvento.comercial')) {
    errors.push('CRÍTICO: Calendario.tsx carece del modal de detalles o del campo Comercial (AGENTS.md REGLA 32).');
  }
  if (!calContent.includes('mostrarFinSemana') || !calContent.includes('grid-cols-5')) {
    errors.push('CRÍTICO: Calendario.tsx carece del conmutador o soporte para ocultar fin de semana (AGENTS.md REGLA 32).');
  }
  if (!calContent.includes('getFestivosBarcelona') || !calContent.includes('bg-emerald-600') || !calContent.includes('bg-slate-200')) {
    errors.push('CRÍTICO: Calendario.tsx carece de la integración automática de festivos de Barcelona y España (AGENTS.md REGLA 32).');
  }
}
if (fs.existsSync(sidebarPath)) {
  const sideContent = fs.readFileSync(sidebarPath, 'utf8');
  if (!sideContent.includes('/calendario')) {
    errors.push('CRÍTICO: Sidebar.tsx carece de la ruta /calendario debajo de INICIO (AGENTS.md REGLA 32).');
  }
}

// 21. Verificación de Presupuestos, Pedidos y Albaranes (AGENTS.md REGLA 33)
const presupuestosPath = path.join(__dirname, '../src/Presupuestos.tsx');
if (fs.existsSync(presupuestosPath)) {
  const presContent = fs.readFileSync(presupuestosPath, 'utf8');
  if (!presContent.includes('PRV') || !presContent.includes('tipoTrabajoSeleccionado') || !presContent.includes('presupuestoParaAceptar')) {
    errors.push('CRÍTICO: Presupuestos.tsx carece del flujo modal o nomenclatura PRV (AGENTS.md REGLA 33).');
  }
}
const pedidosPath = path.join(__dirname, '../src/Pedidos.tsx');
if (fs.existsSync(pedidosPath)) {
  const pedContent = fs.readFileSync(pedidosPath, 'utf8');
  if (!pedContent.includes('handleOpenCrearAlbaran') || !pedContent.includes('ReceiptText') || !pedContent.includes('prefillAlbaran')) {
    errors.push('CRÍTICO: Pedidos.tsx carece de la generación directa de albarán (AGENTS.md REGLA 33).');
  }
}
if (fs.existsSync(instalacionesPath)) {
  const insContent = fs.readFileSync(instalacionesPath, 'utf8');
  if (!insContent.includes('navigate = useNavigate') || !insContent.includes('prefillAlbaran')) {
    errors.push('CRÍTICO: Instalaciones.tsx carece de la navegación directa a albaranes (AGENTS.md REGLA 33).');
  }
}
if (fs.existsSync(reparacionesPath)) {
  const repContent = fs.readFileSync(reparacionesPath, 'utf8');
  if (!repContent.includes('navigate = useNavigate') || !repContent.includes('prefillAlbaran')) {
    errors.push('CRÍTICO: Reparaciones.tsx carece de la navegación directa a albaranes (AGENTS.md REGLA 33).');
  }
}

// 22. Verificación de Presupuestos y PDV oficiales con ABANFOC S.L. (AGENTS.md REGLA 34)
if (fs.existsSync(pdfGenPath)) {
  const pdfContent = fs.readFileSync(pdfGenPath, 'utf8');
  if (!pdfContent.includes('const empNombre = \'ABANFOC S.L.\'') || !pdfContent.includes('B16794679') || !pdfContent.includes('abanfoc@abanfoc.es')) {
    errors.push('CRÍTICO: pdfGenerator.ts carece de los datos oficiales inviolables de ABANFOC S.L. en generarPresupuestoPDF (AGENTS.md REGLA 34).');
  }
}
if (fs.existsSync(reparacionesPath)) {
  const repContent = fs.readFileSync(reparacionesPath, 'utf8');
  if (!repContent.includes('handleDescargarPDV') || !repContent.includes('Ver / Descargar Pedido de Venta (PDV)')) {
    errors.push('CRÍTICO: Reparaciones.tsx carece de la acción de lupa para ver/descargar PDV (AGENTS.md REGLA 34).');
  }
}
if (fs.existsSync(instalacionesPath)) {
  const insContent = fs.readFileSync(instalacionesPath, 'utf8');
  if (!insContent.includes('handleDescargarPDV') || !insContent.includes('Ver / Descargar Pedido de Venta (PDV)')) {
    errors.push('CRÍTICO: Instalaciones.tsx carece de la acción de lupa para ver/descargar PDV (AGENTS.md REGLA 34).');
  }
}
if (fs.existsSync(pedidosPath)) {
  const pedContent = fs.readFileSync(pedidosPath, 'utf8');
  if (!pedContent.includes('handleDescargarPDV') || !pedContent.includes('Ver / Descargar Pedido de Venta (PDV)')) {
    errors.push('CRÍTICO: Pedidos.tsx carece de la acción de lupa para ver/descargar PDV (AGENTS.md REGLA 34).');
  }
}

// 23. Verificación de Permisos en el Módulo Buzón (AGENTS.md REGLA 35)
const buzonPath = path.join(__dirname, '../src/Buzon.tsx');
if (fs.existsSync(buzonPath)) {
  const buzonContent = fs.readFileSync(buzonPath, 'utf8');
  if (!buzonContent.includes('rol === \'super-administrador\' || rol === \'superusuario\' || rol === \'superadministrador\'') ||
      !buzonContent.includes('if (!id || !isSuperUser) return;') ||
      !buzonContent.includes('if (!registroAEliminar || !registroAEliminar.id || !isSuperUser) return;')) {
    errors.push('CRÍTICO: Buzon.tsx carece de las restricciones exclusivas de Super Administrador para editar, borrar o cambiar estado (AGENTS.md REGLA 35).');
  }
}

// 24. Verificación de Personalización de Imagen y Escala del Loader (AGENTS.md REGLA 36)
const ajustesPath = path.join(__dirname, '../src/Ajustes.tsx');
if (fs.existsSync(ajustesPath)) {
  const ajustesContent = fs.readFileSync(ajustesPath, 'utf8');
  if (!ajustesContent.includes('Cambio de imagen inicio') || !ajustesContent.includes('loaderEscala') || !ajustesContent.includes('saveLoaderConfig') || !ajustesContent.includes('subscribeLoaderConfig')) {
    errors.push('CRÍTICO: Ajustes.tsx carece de la tarjeta o lógica de personalización y escala del loader (AGENTS.md REGLA 36).');
  }
}
const loaderPath = path.join(__dirname, '../src/components/Loader.tsx');
if (fs.existsSync(loaderPath)) {
  const loaderContent = fs.readFileSync(loaderPath, 'utf8');
  if (!loaderContent.includes('subscribeLoaderConfig') || !loaderContent.includes('loaderEscala') || !loaderContent.includes('loaderImage')) {
    errors.push('CRÍTICO: Loader.tsx carece de la reactividad a la imagen o escala configurada (AGENTS.md REGLA 36).');
  }
}

// 25. Verificación de Tarjeta Calendario en Panel Técnico y Centrado de Mes (AGENTS.md REGLA 37)
const dashTecnicoPath = path.join(__dirname, '../src/DashboardTecnico.tsx');
if (fs.existsSync(dashTecnicoPath)) {
  const dashContent = fs.readFileSync(dashTecnicoPath, 'utf8');
  if (!dashContent.includes('id: \'calendario\'') || !dashContent.includes('currentView === \'calendario\'') || !dashContent.includes('Volver al panel')) {
    errors.push('CRÍTICO: DashboardTecnico.tsx carece de la tarjeta de Calendario o de su navegación con retorno (AGENTS.md REGLA 37).');
  }
}
const calendarioPath = path.join(__dirname, '../src/Calendario.tsx');
if (fs.existsSync(calendarioPath)) {
  const calContent = fs.readFileSync(calendarioPath, 'utf8');
  if (calContent.includes('CalendarIcon') || (!calContent.includes('justify-center gap-2') && !calContent.includes('Calendario unificado de todas las tareas.'))) {
    errors.push('CRÍTICO: Calendario.tsx debe mantener el título sin CalendarIcon en cabecera (AGENTS.md REGLA 37 y 123).');
  }
}

// 26. Verificación de Módulo Urgencias e Integración en Calendario (AGENTS.md REGLA 38)
const urgenciasPath = path.join(__dirname, '../src/Urgencias.tsx');
if (!fs.existsSync(urgenciasPath)) {
  errors.push('CRÍTICO: No se encontró src/Urgencias.tsx (AGENTS.md REGLA 38).');
} else {
  const urgContent = fs.readFileSync(urgenciasPath, 'utf8');
  if (!urgContent.includes('subscribeUrgencias') || !urgContent.includes('firecheck_db_urgencias')) {
    errors.push('CRÍTICO: Urgencias.tsx carece de la sincronización dual con Firestore y LocalStorage (AGENTS.md REGLA 38).');
  }
}
if (fs.existsSync(appPath)) {
  const appContent = fs.readFileSync(appPath, 'utf8');
  if (!appContent.includes('path="/urgencias"') || !appContent.includes('<Urgencias />')) {
    errors.push('CRÍTICO: App.tsx carece del enrutamiento protegido para /urgencias (AGENTS.md REGLA 38).');
  }
}
if (fs.existsSync(calendarioPath)) {
  const calContent = fs.readFileSync(calendarioPath, 'utf8');
  if (!calContent.includes('subscribeUrgencias') || !calContent.includes('bg-black text-white')) {
    errors.push('CRÍTICO: Calendario.tsx debe mostrar las urgencias en fondo negro con letra blanca y suscribirse a subscribeUrgencias (AGENTS.md REGLA 38).');
  }
}

// 27. Verificación de Presupuestos, Modal de Acciones y Maquetación PDF (AGENTS.md REGLA 39)
const presPath = path.join(__dirname, '../src/Presupuestos.tsx');
if (!fs.existsSync(presPath)) {
  errors.push('CRÍTICO: No se encontró src/Presupuestos.tsx (AGENTS.md REGLA 39).');
} else {
  const pContent = fs.readFileSync(presPath, 'utf8');
  if (!pContent.includes('Selecciona') || !pContent.includes('presupuestoParaAcciones')) {
    errors.push('CRÍTICO: Presupuestos.tsx carece del botón limpio "Selecciona" o del estado modal de acciones (AGENTS.md REGLA 39).');
  }
  if (!pContent.includes('handleDuplicar')) {
    errors.push('CRÍTICO: Presupuestos.tsx carece de la función handleDuplicar para clonar y crear nuevas versiones (AGENTS.md REGLA 39).');
  }
  if (!pContent.includes('bg-red-600') || !pContent.includes('text-white')) {
    errors.push('CRÍTICO: Presupuestos.tsx carece del botón de cierre en fondo rojo con cruz blanca en el modal de acciones (AGENTS.md REGLA 39).');
  }
  if (!pContent.includes('Cambiar estado del presupuesto:') || !pContent.includes('ESTADOS.map')) {
    errors.push('CRÍTICO: Presupuestos.tsx carece del selector rápido de estados al pie del modal de acciones (AGENTS.md REGLA 39).');
  }
}
if (fs.existsSync(pdfGenPath)) {
  const pdfContent = fs.readFileSync(pdfGenPath, 'utf8');
  if (!pdfContent.includes('generarPresupuestoPDF') || !pdfContent.includes('familia') || !pdfContent.includes('logoYCalculado')) {
    errors.push('CRÍTICO: pdfGenerator.ts carece del soporte de familia en líneas o de la posición ajustada de cabecera en presupuestos (AGENTS.md REGLA 39).');
  }
}

// 28. Verificación de Adjunto PDF de Albarán en Correos (AGENTS.md REGLA 42)
if (fs.existsSync(firebasePath)) {
  const fbContent = fs.readFileSync(firebasePath, 'utf8');
  if (!fbContent.includes('generarAlbaranPDF') || !fbContent.includes('attachments') || !fbContent.includes('application/pdf')) {
    errors.push('CRÍTICO: firebase.tsx carece del generador y adjunto PDF obligatorio en los correos de albarán firmado (AGENTS.md REGLA 42).');
  }
}

// 29. Verificación de Modal de Progreso y Confirmación Verde en Albaranes (AGENTS.md REGLA 43)
const albaranesPagePath = path.join(__dirname, '../src/Albaranes.tsx');
if (fs.existsSync(albaranesPagePath)) {
  const albContent = fs.readFileSync(albaranesPagePath, 'utf8');
  if (!albContent.includes('isSending') || !albContent.includes('sendProgress') || !albContent.includes('Albarán registrado en Firebase')) {
    errors.push('CRÍTICO: Albaranes.tsx carece del modal de progreso y aviso verde de registro en Firebase (AGENTS.md REGLA 43).');
  }
}

// 30. Verificación de 3 Tarjetas, Permisos y Control de Fecha/Orden en Versiones (AGENTS.md REGLA 44)
const buzonOficinaPath = path.join(__dirname, '../src/oficina/pages/Buzon.tsx');
const buzonFiles = [
  { path: buzonPath, name: 'src/Buzon.tsx' },
  { path: buzonOficinaPath, name: 'src/oficina/pages/Buzon.tsx' }
];

buzonFiles.forEach(({ path: bPath, name }) => {
  if (fs.existsSync(bPath)) {
    const content = fs.readFileSync(bPath, 'utf8');
    if (!content.includes("'versiones'") || !content.includes("collection(db, 'versiones')")) {
      errors.push(`CRÍTICO: ${name} carece de la sincronización en Firestore con la colección 'versiones' (AGENTS.md REGLA 44).`);
    }
    if (!content.includes('versionFechaInput') || !content.includes('type="date"')) {
      errors.push(`CRÍTICO: ${name} carece del selector y soporte de cambio de fecha en versiones (AGENTS.md REGLA 44).`);
    }
    if (!content.includes('handleMoveVersion') || !content.includes('handleAutoOrdenarPorFecha')) {
      errors.push(`CRÍTICO: ${name} carece de los controles de reordenación manual y por fecha de versiones (AGENTS.md REGLA 44).`);
    }
    if (!content.includes('activeSection === \'versiones\'') || !content.includes('activeSection === \'sugerencias\'') || !content.includes('activeSection === \'fallos\'')) {
      errors.push(`CRÍTICO: ${name} carece de la estructura independiente de 3 tarjetas en el menú Buzón (AGENTS.md REGLA 44).`);
    }
  }
});

// 31. Verificación de Certificado de Instalación (AGENTS.md REGLA 46)
if (fs.existsSync(pdfGenPath)) {
  const pdfContent = fs.readFileSync(pdfGenPath, 'utf8');
  if (!pdfContent.includes('SISTEMAS Y EQUIPOS INSTALADOS:') || !pdfContent.includes('ABANFOC S.L. CERTIFICA:')) {
    errors.push('CRÍTICO: pdfGenerator.ts carece del título "SISTEMAS Y EQUIPOS INSTALADOS:" o del prefijo en negrita "ABANFOC S.L. CERTIFICA:" (AGENTS.md REGLA 46).');
  }
  if (!pdfContent.includes('!esInstalacion') || (!pdfContent.includes('isColA ? 20 : 28') && !pdfContent.includes('i < 4 ? 20 : 28'))) {
    errors.push('CRÍTICO: pdfGenerator.ts carece de la supresión de resultado o el desplazamiento de 8 puntos en certificados de instalación (AGENTS.md REGLA 46).');
  }
}
if (fs.existsSync(certsPath)) {
  const certContent = fs.readFileSync(certsPath, 'utf8');
  if (!certContent.includes('ABANFOC S.L. CERTIFICA:')) {
    errors.push('CRÍTICO: Certificados.tsx carece del prefijo oficial "ABANFOC S.L. CERTIFICA:" en la plantilla de instalación (AGENTS.md REGLA 46).');
  }
}

// 32. Verificación de Búsqueda Predictiva en Tiempo Real para Cliente y Centro (AGENTS.md REGLA 47)
const searchableSelectPath = path.join(__dirname, '../src/components/SearchableSelect.tsx');
if (!fs.existsSync(searchableSelectPath)) {
  errors.push('CRÍTICO: No se encontró src/components/SearchableSelect.tsx (AGENTS.md REGLA 47).');
} else {
  const sContent = fs.readFileSync(searchableSelectPath, 'utf8');
  if (!sContent.includes('onTouchEnd') || !sContent.includes("normalize('NFD')")) {
    errors.push('CRÍTICO: SearchableSelect.tsx carece de soporte táctil móvil onTouchEnd o de normalización de acentos NFD (AGENTS.md REGLA 47).');
  }
}
if (fs.existsSync(reparacionesPath)) {
  const repContent = fs.readFileSync(reparacionesPath, 'utf8');
  if (!repContent.includes('SearchableSelect') || !repContent.includes('clienteOptions')) {
    errors.push('CRÍTICO: Reparaciones.tsx carece de SearchableSelect o de opciones ordenadas de cliente (AGENTS.md REGLA 47).');
  }
}
if (fs.existsSync(instalacionesPath)) {
  const insContent = fs.readFileSync(instalacionesPath, 'utf8');
  if (!insContent.includes('SearchableSelect') || !insContent.includes('clienteOptions')) {
    errors.push('CRÍTICO: Instalaciones.tsx carece de SearchableSelect o de opciones ordenadas de cliente (AGENTS.md REGLA 47).');
  }
}
if (fs.existsSync(urgenciasPath)) {
  const urgContent = fs.readFileSync(urgenciasPath, 'utf8');
  if (!urgContent.includes('SearchableSelect') || !urgContent.includes('clienteOptions')) {
    errors.push('CRÍTICO: Urgencias.tsx carece de SearchableSelect o de opciones ordenadas de cliente (AGENTS.md REGLA 47).');
  }
}

// 33. Verificación del Botón de Guardado por Equipo, Orden de Acciones y Sincronización Firestore (AGENTS.md REGLA 48)
const botonGuardarPath = path.join(__dirname, '../src/components/BotonGuardarEquipo.tsx');
if (!fs.existsSync(botonGuardarPath)) {
  errors.push('CRÍTICO: No se encontró src/components/BotonGuardarEquipo.tsx (AGENTS.md REGLA 48).');
} else {
  const bgContent = fs.readFileSync(botonGuardarPath, 'utf8');
  const hasGuardarText = bgContent.includes('Guardar') || bgContent.includes('Equipo revisado');
  const hasSavedText = bgContent.includes('✓ Guardado') || bgContent.includes('✓ Equipo revisado');
  const hasLocalText = bgContent.includes('Guardado en local') || bgContent.includes('Equipo revisado (Local)');
  if (!hasGuardarText || !hasSavedText || !hasLocalText) {
    errors.push('CRÍTICO: BotonGuardarEquipo.tsx carece de los 3 estados reactivos (AGENTS.md REGLA 48 y 62).');
  }
}

if (fs.existsSync(revChecklistPath)) {
  const rcContent = fs.readFileSync(revChecklistPath, 'utf8');
  if (!rcContent.includes('handleGuardarEquipoManual') || !rcContent.includes('eqSyncStates') || !rcContent.includes('getEquipoSyncStatus')) {
    errors.push('CRÍTICO: RevisionChecklist.tsx carece de handleGuardarEquipoManual o del control de estado eqSyncStates (AGENTS.md REGLA 48).');
  }
}

if (fs.existsSync(firebasePath)) {
  const fbContent = fs.readFileSync(firebasePath, 'utf8');
  if (!fbContent.includes('firecheck_db_equipos_instalados')) {
    errors.push('CRÍTICO: firebase.tsx carece de la resolución de respaldo de centroId/sistemaId en updateEquipoInstalado (AGENTS.md REGLA 48).');
  }
}

if (fs.existsSync(sistemasDir)) {
  const sisFiles = fs.readdirSync(sistemasDir).filter(f => f.endsWith('.tsx'));
  sisFiles.forEach(file => {
    const sPath = path.join(sistemasDir, file);
    const sCont = fs.readFileSync(sPath, 'utf8');
    if (!sCont.includes('BotonGuardarEquipo')) {
      errors.push(`CRÍTICO: ${file} no incorpora BotonGuardarEquipo (AGENTS.md REGLA 48).`);
    }
    if (!sCont.includes('Checks ok')) {
      errors.push(`CRÍTICO: ${file} carece de la nomenclatura reglamentaria "Checks ok" (AGENTS.md REGLA 48).`);
    }
    if (!sCont.includes('handleGuardarEquipoManual(eq.id, equipoModificado)')) {
      errors.push(`CRÍTICO: ${file} no delega la persistencia de Checks ok y Equipo no encontrado a handleGuardarEquipoManual (AGENTS.md REGLA 48).`);
    }
  });
}

// 34. Verificación de Alertas Preventivas de Extintores y BIEs (AGENTS.md REGLA 49)
const sisUtilsPath = path.join(__dirname, '../src/recursos-compartidos/services/sistemasUtils.ts');
if (!fs.existsSync(sisUtilsPath)) {
  errors.push('CRÍTICO: No se encontró src/recursos-compartidos/services/sistemasUtils.ts (AGENTS.md REGLA 49).');
} else {
  const suContent = fs.readFileSync(sisUtilsPath, 'utf8');
  if (!suContent.includes('esEquipoBie') || !suContent.includes('calcularAlertasBies')) {
    errors.push('CRÍTICO: sistemasUtils.ts carece de las funciones esEquipoBie o calcularAlertasBies (AGENTS.md REGLA 49).');
  }
  if (!suContent.includes('BIE_FAB_KEYS') || !suContent.includes('BIE_RET_KEYS')) {
    errors.push('CRÍTICO: sistemasUtils.ts carece de las claves de plantilla para BIEs (BIE_FAB_KEYS / BIE_RET_KEYS) (AGENTS.md REGLA 49).');
  }
  if (!suContent.includes('bie caducado') || !suContent.includes('prueba hidráulica obligatoria')) {
    errors.push('CRÍTICO: sistemasUtils.ts carece del respaldo por anomalías de BIE (AGENTS.md REGLA 49).');
  }
}

if (fs.existsSync(partesPath)) {
  const pContent = fs.readFileSync(partesPath, 'utf8');
  if (!pContent.includes('Ext+20 años:') || !pContent.includes('Bie+20 años:') || !pContent.includes('PH:')) {
    errors.push('CRÍTICO: Partes.tsx carece del formato exacto de alertas (Ext+20 años:, Bie+20 años:, PH:) (AGENTS.md REGLA 49).');
  }
  if (!pContent.includes("getDocs(collection(db, 'centros', targetDocId, 'inventario'))") || !pContent.includes("getDocs(collection(db, 'centros', targetDocId, 'sistemas'))")) {
    errors.push('CRÍTICO: Partes.tsx carece de la consulta dual de inventario y sistemas para alertas (AGENTS.md REGLA 49).');
  }
}

const partesTecPath = path.join(__dirname, '../src/PartesTecnico.tsx');
if (fs.existsSync(partesTecPath)) {
  const ptContent = fs.readFileSync(partesTecPath, 'utf8');
  if (!ptContent.includes('Ext+20 años:') || !ptContent.includes('Bie+20 años:') || !ptContent.includes('PH:')) {
    errors.push('CRÍTICO: PartesTecnico.tsx carece del formato exacto de alertas (Ext+20 años:, Bie+20 años:, PH:) (AGENTS.md REGLA 49).');
  }
  if (!ptContent.includes('Todas las alertas preventivas en la parte inferior')) {
    errors.push('CRÍTICO: PartesTecnico.tsx carece del bloque de alertas en la parte inferior de la tarjeta móvil (AGENTS.md REGLA 49).');
  }
}

const revisionesPath = path.join(__dirname, '../src/Revisiones.tsx');
if (fs.existsSync(revisionesPath)) {
  const revContent = fs.readFileSync(revisionesPath, 'utf8');
  if (!revContent.includes('Ext+20 años:') || !revContent.includes('Bie+20 años:') || !revContent.includes('PH:')) {
    errors.push('CRÍTICO: Revisiones.tsx carece del formato exacto de alertas (Ext+20 años:, Bie+20 años:, PH:) (AGENTS.md REGLA 49).');
  }
}

// 35. Verificación del Modal de Selección de Vista, Carga Selectiva y Fondo Corporativo (AGENTS.md REGLA 50)
if (fs.existsSync(partesTecPath)) {
  const ptContent = fs.readFileSync(partesTecPath, 'utf8');
  if (!ptContent.includes('1º Vista rápida de los partes') || !ptContent.includes('2º Mostrar alertas en partes')) {
    errors.push('CRÍTICO: PartesTecnico.tsx carece del modal con las 2 opciones de visualización (1º Vista rápida / 2º Mostrar alertas) (AGENTS.md REGLA 50).');
  }
  if (!ptContent.includes('leyendo fechas y alertas en los partes,...')) {
    errors.push('CRÍTICO: PartesTecnico.tsx carece del texto reglamentario de carga "leyendo fechas y alertas en los partes,..." (AGENTS.md REGLA 50).');
  }
  if (!ptContent.includes('bg-[#1d3557]')) {
    errors.push('CRÍTICO: PartesTecnico.tsx carece del fondo azul corporativo bg-[#1d3557] (AGENTS.md REGLA 50).');
  }
  if (!ptContent.includes('partesObjetivo')) {
    errors.push('CRÍTICO: PartesTecnico.tsx carece del filtrado selectivo de partes objetivo planificados o en curso (AGENTS.md REGLA 50).');
  }
}

// 36. Verificación de Tablas de Inventario y Cabeceras en 2 Filas (AGENTS.md REGLA 52)
const tableInputPath = path.join(__dirname, '../src/components/TableInput.tsx');
if (fs.existsSync(tableInputPath)) {
  const tiContent = fs.readFileSync(tableInputPath, 'utf8');
  if (!tiContent.includes('formatTableHeader') || !tiContent.includes('min-w-[110px]')) {
    errors.push('CRÍTICO: TableInput.tsx carece del formateo de cabeceras en 2 líneas o ancho mínimo de 110px (AGENTS.md REGLA 52).');
  }
}

// 37. Verificación de Filtrado Estricto de Alertas Preventivas por Sistema (AGENTS.md REGLA 53)
if (fs.existsSync(sisUtilsPath)) {
  const suContent = fs.readFileSync(sisUtilsPath, 'utf8');
  if (!suContent.includes('esSistemaExtintores') || !suContent.includes('esSistemaBies')) {
    errors.push('CRÍTICO: sistemasUtils.ts carece de las funciones esSistemaExtintores o esSistemaBies (AGENTS.md REGLA 53).');
  }
}

// 38. Verificación del Check «Puerta y/o cristal» en Sistemas de BIEs (AGENTS.md REGLA 54)
if (fs.existsSync(pdfGenPath)) {
  const pdfContent = fs.readFileSync(pdfGenPath, 'utf8');
  if (!pdfContent.includes('Puerta y/o cristal') || !pdfContent.includes('checkPuertaCristal')) {
    errors.push('CRÍTICO: pdfGenerator.ts carece del check "Puerta y/o cristal" en BIEs (AGENTS.md REGLA 54).');
  }
}
const plantillasPath = path.join(__dirname, '../src/plantillas.ts');
if (fs.existsSync(plantillasPath)) {
  const plContent = fs.readFileSync(plantillasPath, 'utf8');
  if (!plContent.includes('item_1790629281657')) {
    errors.push('CRÍTICO: plantillas.ts carece del check "Puerta y/o cristal" en SISTEMA BIES (AGENTS.md REGLA 54).');
  }
}

// 39. Verificación de Campo Multilínea y Extensible en Versiones (AGENTS.md REGLA 55)
buzonFiles.forEach(({ path: bPath, name }) => {
  if (fs.existsSync(bPath)) {
    const content = fs.readFileSync(bPath, 'utf8');
    if (!content.includes('<textarea') || !content.includes('resize-y') || !content.includes('min-h-[90px]')) {
      errors.push(`CRÍTICO: ${name} carece del campo textarea multilínea y extensible para la descripción de versiones (AGENTS.md REGLA 55).`);
    }
  }
});

// 40. Verificación del Catálogo/Inventario: Estados Físicos de Material y Aviso de Stock 0 (AGENTS.md REGLA 56)
const catalogoPath = path.join(__dirname, '../src/Catalogo.tsx');
if (fs.existsSync(catalogoPath)) {
  const catContent = fs.readFileSync(catalogoPath, 'utf8');
  if (!catContent.includes("'Nuevo'") || !catContent.includes("'Usado'") || !catContent.includes("'Reparado'")) {
    errors.push('CRÍTICO: Catalogo.tsx carece de los estados físicos de material (Nuevo, Usado, Reparado) (AGENTS.md REGLA 56).');
  }
  if (!catContent.includes("estado: 'Nuevo'") && !catContent.includes("estado: formData.estado || 'Nuevo'")) {
    errors.push('CRÍTICO: Catalogo.tsx carece del estado por defecto "Nuevo" (AGENTS.md REGLA 56).');
  }
  if (!catContent.includes('registrarAvisoStock') || !catContent.includes('desactivarAvisoStock')) {
    errors.push('CRÍTICO: Catalogo.tsx carece de las funciones para registrar y desactivar avisos de stock 0 (AGENTS.md REGLA 56).');
  }
}
const avisoStockModalPath = path.join(__dirname, '../src/components/AvisoStockModal.tsx');
if (!fs.existsSync(avisoStockModalPath)) {
  errors.push('CRÍTICO: No se encontró src/components/AvisoStockModal.tsx para el modal de stock 0 (AGENTS.md REGLA 56).');
} else {
  const asmContent = fs.readFileSync(avisoStockModalPath, 'utf8');
  if (!asmContent.includes('fotoUrl') || !asmContent.includes('AudioContext') || !asmContent.includes('navigator.vibrate')) {
    errors.push('CRÍTICO: AvisoStockModal.tsx carece de la foto del artículo, sonido o vibración háptica (AGENTS.md REGLA 56).');
  }
}

// 41. Verificación de la Tabla 2.18 Puesto de Control en Extinción con Espuma y Secciones en Actas PDF (AGENTS.md REGLA 57)
if (fs.existsSync(pdfGenPath)) {
  const pdfContent = fs.readFileSync(pdfGenPath, 'utf8');
  if (!pdfContent.includes('isSecPuestoControl') || !pdfContent.includes('previousSecWas218')) {
    errors.push('CRÍTICO: pdfGenerator.ts carece del control de salto de página para la tabla 2.18 Puesto de Control y Sección 3 (AGENTS.md REGLA 57).');
  }
  if (!pdfContent.includes('isPuestosControl') || !pdfContent.includes('colStyles[ubicIdx].cellWidth = 34')) {
    errors.push('CRÍTICO: pdfGenerator.ts carece del equilibrio de columnas para la tabla 2.18 Puesto de Control (AGENTS.md REGLA 57).');
  }
  if (!pdfContent.includes('Sin anomalías ni observaciones. Los equipos se encuentran en correcto estado de funcionamiento.')) {
    errors.push('CRÍTICO: pdfGenerator.ts carece del mensaje de conformidad oficial en verde al finalizar el sistema (AGENTS.md REGLA 57).');
  }
}

// 42. Verificación de Curva de Caudal y Presión en Bombas (AGENTS.md REGLA 63)
const dieselPath = path.join(__dirname, '../src/components/RevisionSistemas/SistemaBombaDiesel.tsx');
if (fs.existsSync(dieselPath)) {
  const dContent = fs.readFileSync(dieselPath, 'utf8');
  if (!dContent.includes('isTablaOGrafico') || !dContent.includes("tipo === 'grafico'")) {
    errors.push('CRÍTICO: SistemaBombaDiesel.tsx carece del renderizado incondicional para tipo === "grafico" (AGENTS.md REGLA 63).');
  }
}

// 43. Verificación de Alineación Centrada de RENDIMIENTO en Bombas PDF (AGENTS.md REGLA 68)
if (fs.existsSync(pdfGenPath)) {
  const pdfContent = fs.readFileSync(pdfGenPath, 'utf8');
  if (!pdfContent.includes('isColRendimiento') || !pdfContent.includes("data.cell.styles.halign = 'center'")) {
    errors.push('CRÍTICO: pdfGenerator.ts carece del centrado obligatorio en la columna RENDIMIENTO (AGENTS.md REGLA 68).');
  }
}

// 44. Verificación del Icono Mail, Badge Limpio "NUEVO" y Control de Lectura por Usuario en Buzón (AGENTS.md REGLA 69)
[buzonPath, buzonOficinaPath].forEach(bPath => {
  if (fs.existsSync(bPath)) {
    const bContent = fs.readFileSync(bPath, 'utf8');
    const bName = path.basename(bPath);
    if (!bContent.includes('NUEVO') || !bContent.includes('activeSection')) {
      errors.push(`CRÍTICO: ${bName} carece del distintivo "NUEVO" por tarjeta o su desaparición al entrar (AGENTS.md REGLA 69).`);
    }
    if (!bContent.includes('getLoggedUserId') || !bContent.includes('buzon_lecturas')) {
      errors.push(`CRÍTICO: ${bName} carece del control y persistencia de lectura individual por usuario (buzon_lecturas / getLoggedUserId) (AGENTS.md REGLA 69).`);
    }
    if (bContent.includes('ring-4 ring-red-500/20')) {
      errors.push(`CRÍTICO: ${bName} contiene destellos o anillos rojos invasivos en las tarjetas del menú (AGENTS.md REGLA 69).`);
    }
  }
});

// 45. Verificación de la Fecha Real de Revisión en Documentos PDF (AGENTS.md REGLA 70)
if (fs.existsSync(pdfGenPath)) {
  const pdfContent = fs.readFileSync(pdfGenPath, 'utf8');
  if (!pdfContent.includes('obtenerUltimaFechaRevision') || !pdfContent.includes('fechaRevisionDoc')) {
    errors.push('CRÍTICO: pdfGenerator.ts carece de la función obtenerUltimaFechaRevision para fechas reales de equipos (AGENTS.md REGLA 70).');
  }
}

// 46. Verificación de Imagen en Plantillas y Sistema EXTINCIÓN MANUAL CON AGUA (AGENTS.md REGLA 71)
{
  const manualAguaCompPath = path.join(__dirname, '../src/components/RevisionSistemas/SistemaExtincionManualAgua.tsx');
  if (!fs.existsSync(manualAguaCompPath)) {
    errors.push('CRÍTICO: Falta el componente SistemaExtincionManualAgua.tsx (AGENTS.md REGLA 71).');
  }
  const rcPath = path.join(__dirname, '../src/RevisionChecklist.tsx');
  if (fs.existsSync(rcPath)) {
    const rcContent = fs.readFileSync(rcPath, 'utf8');
    if (!rcContent.includes('SistemaExtincionManualAgua') || !rcContent.includes('isExtincionManualAgua')) {
      errors.push('CRÍTICO: RevisionChecklist.tsx carece del enrutamiento o discriminación isExtincionManualAgua (AGENTS.md REGLA 71).');
    }
  }
}

// 47. Verificación de Indicadores CSS Nativos de Sincronización sin Mojibake (AGENTS.md REGLA 72)
const revSistemasDir = path.join(__dirname, '../src/components/RevisionSistemas');
if (fs.existsSync(revSistemasDir)) {
  for (const f of fs.readdirSync(revSistemasDir)) {
    if (f.endsWith('.tsx')) {
      const fPath = path.join(revSistemasDir, f);
      const c = fs.readFileSync(fPath, 'utf8');
      if (c.includes('ðŸŸ¢') || c.includes('🟢 Sincronizado')) {
        errors.push(`CRÍTICO: ${f} contiene emoji o mojibake en la etiqueta Sincronizado en lugar de indicador CSS nativo (AGENTS.md REGLA 72).`);
      }
    }
  }
}

// 48. Verificación del Sistema CAÑÓN MONITOR CON ESPUMA (AGENTS.md REGLA 73)
{
  const canonCompPath = path.join(__dirname, '../src/components/RevisionSistemas/SistemaCanonMonitorEspuma.tsx');
  if (!fs.existsSync(canonCompPath)) {
    errors.push('CRÍTICO: Falta el componente SistemaCanonMonitorEspuma.tsx (AGENTS.md REGLA 73).');
  }
  const rcPath = path.join(__dirname, '../src/RevisionChecklist.tsx');
  if (fs.existsSync(rcPath)) {
    const rcContent = fs.readFileSync(rcPath, 'utf8');
    if (!rcContent.includes('SistemaCanonMonitorEspuma') || !rcContent.includes('isCanonMonitor')) {
      errors.push('CRÍTICO: RevisionChecklist.tsx carece del enrutamiento a SistemaCanonMonitorEspuma (AGENTS.md REGLA 73).');
    }
  }
  if (fs.existsSync(pdfGenPath)) {
    const pdfContent = fs.readFileSync(pdfGenPath, 'utf8');
    if (!pdfContent.includes('esCanonMonitor') || !pdfContent.includes('formatCanonHeader')) {
      errors.push('CRÍTICO: pdfGenerator.ts carece del tratamiento específico o formatCanonHeader para Cañón Monitor (AGENTS.md REGLA 73).');
    }
  }
}

// 49. Verificación de Índice Interactivo en Página 2 y Marcadores Laterales en Acta PDF (AGENTS.md REGLA 74)
if (fs.existsSync(pdfGenPath)) {
  const pdfContent = fs.readFileSync(pdfGenPath, 'utf8');
  if (!pdfContent.includes('drawIndicePage') || !pdfContent.includes('systemStartPages') || !pdfContent.includes('doc.outline')) {
    errors.push('CRÍTICO: pdfGenerator.ts carece del índice interactivo o marcadores laterales en Acta PDF (AGENTS.md REGLA 74).');
  }
  // Verificar orden estricto de inicialización de drawnTablePages antes de página 2
  const drawnDeclIdx = pdfContent.indexOf('const drawnTablePages = new Set<number>()');
  const page2Idx = pdfContent.indexOf('drawnTablePages.add(2)');
  if (drawnDeclIdx === -1 || page2Idx === -1 || drawnDeclIdx > page2Idx) {
    errors.push('CRÍTICO: pdfGenerator.ts tiene drawnTablePages declarado después de su uso en la página 2 (AGENTS.md REGLA 74).');
  }
}

// 50. Verificación del Sistema ARQUETA Y ACOMETIDA (AGENTS.md REGLA 75)
{
  const arquetaCompPath = path.join(__dirname, '../src/components/RevisionSistemas/SistemaArquetaAcometida.tsx');
  if (!fs.existsSync(arquetaCompPath)) {
    errors.push('CRÍTICO: Falta el componente SistemaArquetaAcometida.tsx (AGENTS.md REGLA 75).');
  }
  const rcPath = path.join(__dirname, '../src/RevisionChecklist.tsx');
  if (fs.existsSync(rcPath)) {
    const rcContent = fs.readFileSync(rcPath, 'utf8');
    if (!rcContent.includes('SistemaArquetaAcometida') || !rcContent.includes('isArquetaAcometida')) {
      errors.push('CRÍTICO: RevisionChecklist.tsx carece del enrutamiento a SistemaArquetaAcometida (AGENTS.md REGLA 75).');
    }
  }
  if (fs.existsSync(pdfGenPath)) {
    const pdfContent = fs.readFileSync(pdfGenPath, 'utf8');
    if (!pdfContent.includes('isArquetaA') || !pdfContent.includes('ARQUETA') || !pdfContent.includes('ACOMETIDA')) {
      errors.push('CRÍTICO: pdfGenerator.ts carece del tratamiento o peso de sistema para Arqueta y Acometida (AGENTS.md REGLA 75).');
    }
  }
}


  // 60. Verificación de visibilidad permanente de eliminación de fotos (AGENTS.md REGLA 60)
  const sistemasDirParaFotos = path.join(__dirname, '../src/components/RevisionSistemas');
  if (fs.existsSync(sistemasDirParaFotos)) {
    const sistFiles = fs.readdirSync(sistemasDirParaFotos).filter(f => f.endsWith('.tsx'));
    sistFiles.forEach(file => {
      const fContent = fs.readFileSync(path.join(sistemasDirParaFotos, file), 'utf8');
      if (fContent.includes('title="Eliminar foto"') && fContent.includes('opacity-0 group-hover:opacity-100')) {
        errors.push(`CRÍTICO: El botón de eliminar foto en ${file} está oculto con opacity-0 group-hover:opacity-100 (AGENTS.md REGLA 60).`);
      }
    });
  }

  // 76. Verificación de cabeceras de bombas y ubicación en anomalías de Actas PDF (AGENTS.md REGLA 76)
  if (fs.existsSync(pdfGenPath)) {
    const pdfContent = fs.readFileSync(pdfGenPath, 'utf8');
    if (!pdfContent.includes('BOMBA JOCKEY') || !pdfContent.includes('BOMBA ELECTRICA') || !pdfContent.includes('BOMBA DIESEL')) {
      errors.push('CRÍTICO: pdfGenerator.ts carece de la identificación reglamentaria de bombas (AGENTS.md REGLA 76).');
    }
  }

  // 77. Verificación del concepto '*Desplazamientos' en Albaranes (AGENTS.md REGLA 77)
  const albPath = path.join(__dirname, '../src/Albaranes.tsx');
  if (fs.existsSync(albPath)) {
    const albContent = fs.readFileSync(albPath, 'utf8');
    if (!albContent.includes("'*Desplazamientos'")) {
      errors.push('CRÍTICO: Albaranes.tsx carece del concepto "*Desplazamientos" en su lista de opciones (AGENTS.md REGLA 77).');
    }
  }

  // 78. Verificación de Población y Google Maps en Calendario (AGENTS.md REGLA 78)
  const calPath78 = path.join(__dirname, '../src/Calendario.tsx');
  if (fs.existsSync(calPath78)) {
    const calContent78 = fs.readFileSync(calPath78, 'utf8');
    if (!calContent78.includes('poblacion?: string;') || !calContent78.includes('google.com/maps/search/')) {
      errors.push('CRÍTICO: Calendario.tsx carece de la interfaz de población o del enlace a Google Maps (AGENTS.md REGLA 78).');
    }
    if (!calContent78.includes('#EA4335') || !calContent78.includes('#4285F4') || !calContent78.includes('#FBBC04') || !calContent78.includes('#34A853')) {
      errors.push('CRÍTICO: Calendario.tsx carece del icono multicolor oficial de Google Maps (AGENTS.md REGLA 78).');
    }
    if (!calContent78.includes('Lugar / Dirección y Población')) {
      errors.push('CRÍTICO: Calendario.tsx carece del campo unificado "Lugar / Dirección y Población" en el modal de detalle (AGENTS.md REGLA 78).');
    }
  }

  // 79. Verificación de la regla de carpeta en Escritorio con versión (AGENTS.md REGLA 79)
  const agentsPath = path.join(__dirname, '../.agents/AGENTS.md');
  if (fs.existsSync(agentsPath)) {
    const agentsContent = fs.readFileSync(agentsPath, 'utf8');
    if (!agentsContent.includes('REGLA 79') && !agentsContent.includes('## 79.')) {
      errors.push('CRÍTICO: AGENTS.md carece del registro obligatorio de la REGLA 79 (Renombrado de carpeta en Escritorio con versión).');
    }
  }

  // 80. Verificación de maquetación de Manifold/Colector en Actas PDF (AGENTS.md REGLA 80)
  if (fs.existsSync(pdfGenPath)) {
    const pdfContent = fs.readFileSync(pdfGenPath, 'utf8');
    if (!pdfContent.includes('isManifoldSec') || !pdfContent.includes('[255, 249, 196]')) {
      errors.push('CRÍTICO: pdfGenerator.ts carece de la maquetación reglamentaria de Manifold/Colector en fondo amarillo (AGENTS.md REGLA 80).');
    }
    if (!pdfContent.includes('isManifoldSec ? [')) {
      errors.push('CRÍTICO: pdfGenerator.ts carece de la cabecera unificada colSpan: 2 sin la columna ESTADO para Manifold/Colector (AGENTS.md REGLA 80).');
    }
  }

  // 81. Verificación de modal flotante de progreso de descarga de PDFs (AGENTS.md REGLA 81)
  const partesPath81 = path.join(__dirname, '../src/Partes.tsx');
  if (fs.existsSync(partesPath81)) {
    const partesContent = fs.readFileSync(partesPath81, 'utf8');
    if (!partesContent.includes('isGeneratingPDFs') || !partesContent.includes('downloadProgress') || !partesContent.includes('downloadCompleted')) {
      errors.push('CRÍTICO: Partes.tsx carece del estado de control del modal de progreso de generación de PDFs (AGENTS.md REGLA 81).');
    }
    if (!partesContent.includes('¡Documentos generados y descargados con éxito!')) {
      errors.push('CRÍTICO: Partes.tsx carece del mensaje reglamentario de confirmación al 100% de descarga (AGENTS.md REGLA 81).');
    }
  }

  // 82. Verificación de anchos de columnas de Puestos de Control en Acta PDF (AGENTS.md REGLA 82)
  if (fs.existsSync(pdfGenPath)) {
    const pdfContent = fs.readFileSync(pdfGenPath, 'utf8');
    if (!pdfContent.includes('isPuestosControl') || !pdfContent.includes("colStyles[colIdx] = { cellWidth: 12, halign: 'center' };")) {
      errors.push('CRÍTICO: pdfGenerator.ts carece de la adaptación de columnas y ancho específico para Puestos de Control (AGENTS.md REGLA 82).');
    }
  }

  // 83. Verificación de recuento de puestos de control del inventario en certificado y albarán (AGENTS.md REGLA 83)
  if (fs.existsSync(pdfGenPath)) {
    const pdfContent = fs.readFileSync(pdfGenPath, 'utf8');
    if (!pdfContent.includes('contarEquiposInventarioPuestosPDF') || !pdfContent.includes('esSistemaRociadoresPuestosPDF')) {
      errors.push('CRÍTICO: pdfGenerator.ts carece del cálculo por puestos de control de inventario en Certificado y Albarán (AGENTS.md REGLA 83).');
    }
  }

  // 84. Verificación de tarjeta en 2 columnas y formato unificado de sistemas y equipos revisados en Certificado (AGENTS.md REGLA 84)
  if (fs.existsSync(pdfGenPath)) {
    const pdfContent = fs.readFileSync(pdfGenPath, 'utf8');
    if (!pdfContent.includes('subtituloEquipos') || !pdfContent.includes('equipo revisado') || !pdfContent.includes('equipos revisados')) {
      errors.push('CRÍTICO: pdfGenerator.ts carece del formato unificado de unidades y equipos revisados en el Certificado Oficial (AGENTS.md REGLA 84).');
    }
    if (!pdfContent.includes('itemsCol0') || !pdfContent.includes('itemsCol1')) {
      errors.push('CRÍTICO: pdfGenerator.ts carece del balanceo dinámico en 2 columnas de la tarjeta de sistemas en el Certificado Oficial (AGENTS.md REGLA 84).');
    }
  }

  // 85. Verificación de persistencia multi-pestaña, loadingSafetyTimer y selector SuperAdmin (AGENTS.md REGLA 85)
  const fbPath = path.join(__dirname, '../src/firebase.tsx');
  if (fs.existsSync(fbPath)) {
    const fbContent = fs.readFileSync(fbPath, 'utf8');
    if (!fbContent.includes('persistentMultipleTabManager')) {
      errors.push('CRÍTICO: firebase.tsx carece de persistentMultipleTabManager (AGENTS.md REGLA 85).');
    }
  }

  const opFiles = [
    { file: '../src/Revisiones.tsx', name: 'Revisiones.tsx' },
    { file: '../src/Reparaciones.tsx', name: 'Reparaciones.tsx' },
    { file: '../src/Instalaciones.tsx', name: 'Instalaciones.tsx' },
    { file: '../src/Urgencias.tsx', name: 'Urgencias.tsx' }
  ];
  opFiles.forEach(({ file, name }) => {
    const p = path.join(__dirname, file);
    if (fs.existsSync(p)) {
      const c = fs.readFileSync(p, 'utf8');
      if (!c.includes('loadingSafetyTimer')) {
        errors.push(`CRÍTICO: ${name} carece del loadingSafetyTimer de seguridad (AGENTS.md REGLA 85).`);
      }
    }
  });

  const revChkPath = path.join(__dirname, '../src/RevisionChecklist.tsx');
  if (fs.existsSync(revChkPath)) {
    const revChkContent = fs.readFileSync(revChkPath, 'utf8');
    if (!revChkContent.includes('isSuperAdmin') || !revChkContent.includes('Cambiar estado del parte (Exclusivo SuperAdmin)')) {
      errors.push('CRÍTICO: RevisionChecklist.tsx carece del selector de cambio de estado para SuperAdmin (AGENTS.md REGLA 85).');
    }
  }

  // 86. Verificación de Cierre Incondicional de Detalle de Centro (AGENTS.md REGLA 86)
  const centrosPaths = ['../src/Centros.tsx', '../src/oficina/pages/Centros.tsx'];
  centrosPaths.forEach(relPath => {
    const fullPath = path.join(__dirname, relPath);
    if (fs.existsSync(fullPath)) {
      const c = fs.readFileSync(fullPath, 'utf8');
      if (!c.includes('const handleTryCloseDetail = () => {') || !c.includes('setIsDetailOpen(false);')) {
        errors.push(`CRÍTICO: ${relPath} carece de handleTryCloseDetail incondicional con setIsDetailOpen(false) (AGENTS.md REGLA 86).`);
      }
      const closeSection = c.split('const handleTryCloseDetail')[1]?.slice(0, 150) || '';
      if (closeSection.includes('setShowValidationModal(true)') || closeSection.includes('missingFields.push')) {
        errors.push(`CRÍTICO: ${relPath} contiene validaciones bloqueantes dentro de handleTryCloseDetail (AGENTS.md REGLA 86).`);
      }
    }
  });

  // 87, 88, 89. Verificación de Calendario.tsx (AGENTS.md REGLAS 87, 88 y 89)
  const calPath87 = path.join(__dirname, '../src/Calendario.tsx');
  if (fs.existsSync(calPath87)) {
    const calContent87 = fs.readFileSync(calPath87, 'utf8');
    if (!calContent87.includes('handleToggleResuelta') || !calContent87.includes('resueltaManual')) {
      errors.push('CRÍTICO: Calendario.tsx carece del conmutador handleToggleResuelta / resueltaManual (AGENTS.md REGLA 87).');
    }
    if (!calContent87.includes('filtrosVisibles') || !calContent87.includes('toggleFiltro') || !calContent87.includes('line-through')) {
      errors.push('CRÍTICO: Calendario.tsx carece de filtrosVisibles o botones conmutadores con tachado (AGENTS.md REGLA 88).');
    }
    if (!calContent87.includes('tituloAviso = u.titulo || u.urgencia')) {
      errors.push('CRÍTICO: Calendario.tsx no mapea u.titulo / u.urgencia en la etiqueta de Urgencias (AGENTS.md REGLA 89).');
    }
  }

  // 89. Verificación de Etiqueta Obligatoria en Formulario de Urgencias (AGENTS.md REGLA 89)
  const urgPath = path.join(__dirname, '../src/Urgencias.tsx');
  if (fs.existsSync(urgPath)) {
    const urgContent = fs.readFileSync(urgPath, 'utf8');
    if (!urgContent.includes('TITULO OBLIGATORIO A MOSTRAR EN EL AVISO')) {
      errors.push('CRÍTICO: Urgencias.tsx carece de la etiqueta "TITULO OBLIGATORIO A MOSTRAR EN EL AVISO" (AGENTS.md REGLA 89).');
    }
  }

  // 90. Verificación de Eliminación de Partes con Confirmación Modal a la Papelera (AGENTS.md REGLA 90)
  const partesPath90 = path.join(__dirname, '../src/Partes.tsx');
  if (fs.existsSync(partesPath90)) {
    const pContent90 = fs.readFileSync(partesPath90, 'utf8');
    if (!pContent90.includes('parteAEliminar') || !pContent90.includes('confirmarEliminarParte')) {
      errors.push('CRÍTICO: Partes.tsx carece del estado o handler de confirmación para eliminar partes (AGENTS.md REGLA 90).');
    }
    if (!pContent90.includes('deleteParte') || !pContent90.toLowerCase().includes('mover a papelera')) {
      errors.push('CRÍTICO: Partes.tsx carece de la llamada deleteParte o del botón modal "mover a papelera" (AGENTS.md REGLA 90).');
    }
  }

  // 91. Verificación del Logotipo de GRIMEC en la Esquina Superior Izquierda de Todas las Hojas del Acta PDF (AGENTS.md REGLA 91)
  const pdfGenPath91 = path.join(__dirname, '../src/pdfGenerator.ts');
  const sharedPdfGenPath91 = path.join(__dirname, '../src/recursos-compartidos/services/pdfGenerator.ts');
  [pdfGenPath91, sharedPdfGenPath91].forEach(pPath => {
    if (fs.existsSync(pPath)) {
      const pContent = fs.readFileSync(pPath, 'utf8');
      const pName = path.basename(pPath);
      if (
        !pContent.includes('logoGrimecBase64') ||
        !pContent.includes('gremioLogoData') ||
        !pContent.includes('doc.addImage(gremioLogoData, gremioFormat, 14,')
      ) {
        errors.push(`CRÍTICO: ${pName} carece de la carga y renderizado del logotipo de GRIMEC en la esquina superior izquierda de todas las páginas (AGENTS.md REGLA 91).`);
      }
    }
  });

  // 92. Verificación de Eliminación Certera de Equipos y Prevención de Resurrección (AGENTS.md REGLA 92)
  const fbPath92 = path.join(__dirname, '../src/firebase.tsx');
  if (fs.existsSync(fbPath92)) {
    const fbContent92 = fs.readFileSync(fbPath92, 'utf8');
    if (!fbContent92.includes('deleteEquipoInstalado') || !fbContent92.includes('deleteEquipoInstalado omitido')) {
      errors.push('CRÍTICO: firebase.tsx carece de validación o fallback en deleteEquipoInstalado (AGENTS.md REGLA 92).');
    }
  }

  const revPath92 = path.join(__dirname, '../src/RevisionChecklist.tsx');
  if (fs.existsSync(revPath92)) {
    const revContent92 = fs.readFileSync(revPath92, 'utf8');
    if (!revContent92.includes('deletedEquiposIdsRef') || !revContent92.includes('pendingEquiposRef.current.has(e.id)')) {
      errors.push('CRÍTICO: RevisionChecklist.tsx carece de deletedEquiposIdsRef o comprobación de pendingEquiposRef en el listener (AGENTS.md REGLA 92).');
    }
  }

  const centrosPath92 = path.join(__dirname, '../src/Centros.tsx');
  if (fs.existsSync(centrosPath92)) {
    const cContent92 = fs.readFileSync(centrosPath92, 'utf8');
    if (!cContent92.includes('centroSeleccionado?._docId') || !cContent92.includes('setEquiposInstalados(prev => prev.filter')) {
      errors.push('CRÍTICO: Centros.tsx carece de borrado local inmediato o fallback de centroId en confirmDeleteEquipo (AGENTS.md REGLA 92).');
    }
  }

  // 93. Verificación de Celdas Combinadas en Cuadro de Control y Datos Generales de Sistemas en Actas PDF (AGENTS.md REGLA 93)
  [pdfGenPath91, sharedPdfGenPath91].forEach(pPath => {
    if (fs.existsSync(pPath)) {
      const pContent = fs.readFileSync(pPath, 'utf8');
      const pName = path.basename(pPath);
      if (!pContent.includes('isCuadroControlPregunta')) {
        errors.push(`CRÍTICO: ${pName} carece de la definición de isCuadroControlPregunta para celdas combinadas de cuadro de control (AGENTS.md REGLA 93).`);
      }
      if (!pContent.includes('isCheckOInspeccion')) {
        errors.push(`CRÍTICO: ${pName} carece de la exclusión isCheckOInspeccion para preguntas operativas de inspección (AGENTS.md REGLA 93).`);
      }
      if (!pContent.includes('220, 224, 230')) {
        errors.push(`CRÍTICO: ${pName} carece de la línea divisoria horizontal gris suave [220, 224, 230] entre anomalías (AGENTS.md REGLA 93).`);
      }
    }
  });

  // 94. Verificación de Sincronización Multi-Técnico y Prevención de Sobreescrituras Concurrentes (AGENTS.md REGLA 94)
  const revPath94 = path.join(__dirname, '../src/RevisionChecklist.tsx');
  if (fs.existsSync(revPath94)) {
    const revContent94 = fs.readFileSync(revPath94, 'utf8');
    if (!revContent94.includes('pendingEquiposRef.current.get(itemFromFirestore.id)') || !revContent94.includes('guardado manual explícito')) {
      errors.push('CRÍTICO: RevisionChecklist.tsx carece de dirty tracking por equipo o de guardado manual explícito (AGENTS.md REGLA 94).');
    }
    if (!revContent94.includes('getEquiposInstalados') || !revContent94.includes('FASE 2: PULL')) {
      errors.push('CRÍTICO: RevisionChecklist.tsx carece de sincronización bidireccional PUSH + PULL con getEquiposInstalados (AGENTS.md REGLA 94).');
    }
    if (!revContent94.includes('NUNCA sobreescribir ciegamente todos los equipos')) {
      errors.push('CRÍTICO: RevisionChecklist.tsx carece de la protección contra sobreescrituras masivas en saveEquiposProgress (AGENTS.md REGLA 94).');
    }
    if (!revContent94.includes('Promise.allSettled(equiposDelSistema.map') || !revContent94.includes('pendingEquiposRef.current.set(targetId, fullMergedEq')) {
      errors.push('CRÍTICO: RevisionChecklist.tsx carece del blindaje atómico en Revisar Todo o en guardado modal de equipos (AGENTS.md REGLA 94).');
    }
  }

  // 95. Verificación de Edición Rápida Exclusiva de Estado y Notas en Tareas del Calendario (AGENTS.md REGLA 95)
  const calPath95 = path.join(__dirname, '../src/Calendario.tsx');
  if (fs.existsSync(calPath95)) {
    const calContent95 = fs.readFileSync(calPath95, 'utf8');
    if (
      !calContent95.includes('handleGuardarCambiosEvento') ||
      !calContent95.includes('editEstado') ||
      !calContent95.includes('editNota') ||
      !calContent95.includes('Guardar cambios')
    ) {
      errors.push('CRÍTICO: Calendario.tsx carece de la edición rápida de Estado y Notas o de handleGuardarCambiosEvento en el modal de detalle (AGENTS.md REGLA 95).');
    }
  }

  // 96. Verificación de Blindaje contra Errores de Cuota de Almacenamiento Local (QuotaExceededError / b815) en main.tsx (AGENTS.md REGLA 96)
  const mainPath96 = path.join(__dirname, '../src/main.tsx');
  if (fs.existsSync(mainPath96)) {
    const mainContent96 = fs.readFileSync(mainPath96, 'utf8');
    if (
      !mainContent96.includes('instalarBlindajeStorageQuota') ||
      !mainContent96.includes('compactarPayloadMasivoLocalStorage') ||
      !mainContent96.includes('EVICTABLE_CACHE_PRIORITY') ||
      !mainContent96.includes('PROTECTED_STORAGE_KEYS')
    ) {
      errors.push('CRÍTICO: main.tsx carece del interceptor instalarBlindajeStorageQuota o de compactarPayloadMasivoLocalStorage contra errores b815 de Firestore (AGENTS.md REGLA 96).');
    }
  }

  // 97. Verificación de Casilla "Fecha confirmada" y Bola Roja Independiente con Devolución en 2 Pasos (AGENTS.md REGLAS 11 y 97)
  if (fs.existsSync(calPath95)) {
    const calContent97 = fs.readFileSync(calPath95, 'utf8');
    if (!calContent97.includes('editFechaConfirmada') || !calContent97.includes('Fecha confirmada')) {
      errors.push('CRÍTICO: Calendario.tsx carece del check "Fecha confirmada" (editFechaConfirmada) (AGENTS.md REGLA 97).');
    }
  }
  if (fs.existsSync(partesPath)) {
    const partesContent11 = fs.readFileSync(partesPath, 'utf8');
    if (
      !partesContent11.includes('tieneRetimbrePendiente') ||
      !partesContent11.includes('parteDevolucionRetimbre') ||
      !partesContent11.includes('confirmarDevolucionRetimbre')
    ) {
      errors.push('CRÍTICO: Partes.tsx carece de la bola roja independiente (tieneRetimbrePendiente) o del modal en 2 pasos de devolución de extintores (parteDevolucionRetimbre / confirmarDevolucionRetimbre) (AGENTS.md REGLA 11).');
    }
  }

  // 98. Verificación del Flujo Comercial Completo (Pedidos -> Albaranes -> Facturación) y PDF Oficial con VERI*FACTU (AGENTS.md REGLA 98)
  const pedidosPath98 = path.join(__dirname, '../src/Pedidos.tsx');
  if (!fs.existsSync(pedidosPath98)) {
    errors.push('CRÍTICO: Falta el módulo src/Pedidos.tsx (AGENTS.md REGLA 98).');
  } else {
    const pedContent98 = fs.readFileSync(pedidosPath98, 'utf8');
    if (!pedContent98.includes('prefillAlbaran') || !pedContent98.includes('sortField')) {
      errors.push('CRÍTICO: Pedidos.tsx carece de la tabla ordenable o del botón "A" (prefillAlbaran) para crear albarán (AGENTS.md REGLA 98).');
    }
  }

  const albaranesPath98 = path.join(__dirname, '../src/Albaranes.tsx');
  if (fs.existsSync(albaranesPath98)) {
    const albContent98 = fs.readFileSync(albaranesPath98, 'utf8');
    if (!albContent98.includes('handleOpenCrearFactura')) {
      errors.push('CRÍTICO: Albaranes.tsx carece del botón "F" de conexión directa con Facturación (handleOpenCrearFactura) (AGENTS.md REGLA 98).');
    }
  }

  const facturasPath98 = path.join(__dirname, '../src/Facturas.tsx');
  if (!fs.existsSync(facturasPath98)) {
    errors.push('CRÍTICO: Falta el módulo src/Facturas.tsx (AGENTS.md REGLA 98).');
  } else {
    const facContent98 = fs.readFileSync(facturasPath98, 'utf8');
    if (
      !facContent98.includes('generarFacturaOficialPDF') ||
      !facContent98.includes('generarQRVerifactuDataUrl') ||
      !facContent98.includes('VERI*FACTU') ||
      !facContent98.includes('max-h-[142px] overflow-y-auto')
    ) {
      errors.push('CRÍTICO: Facturas.tsx carece de generarFacturaOficialPDF, del código QR tributario VERI*FACTU (generarQRVerifactuDataUrl) o del contenedor desplazable de albaranes pendientes (max-h-[142px] overflow-y-auto) (AGENTS.md REGLA 98).');
    }
  }

  // 99. Verificación del Formulario de Albarán Unificado en Avisos, Reparaciones e Instalaciones (AGENTS.md REGLA 99)
  const urgenciasPath99 = path.join(__dirname, '../src/Urgencias.tsx');
  const reparacionesPath99 = path.join(__dirname, '../src/Reparaciones.tsx');
  const instalacionesPath99 = path.join(__dirname, '../src/Instalaciones.tsx');

  [
    { name: 'Reparaciones.tsx', path: reparacionesPath99 },
    { name: 'Instalaciones.tsx', path: instalacionesPath99 },
    { name: 'Urgencias.tsx', path: urgenciasPath99 }
  ].forEach(({ name, path: filePath }) => {
    if (!fs.existsSync(filePath)) {
      errors.push(`CRÍTICO: Falta el módulo src/${name} (AGENTS.md REGLA 99).`);
    } else {
      const content = fs.readFileSync(filePath, 'utf8');
      if (
        !content.includes('Líneas del Trabajo / Albarán') ||
        !content.includes('empresaId') ||
        !content.includes('numeroPedido') ||
        !content.includes('precioUnidad') ||
        !content.includes('subtotal')
      ) {
        errors.push(`CRÍTICO: ${name} carece de la estructura unificada de formulario de albarán (líneas de trabajo, empresaId, numeroPedido, precioUnidad, subtotal) (AGENTS.md REGLA 99).`);
      }
    }
  });

  // 100. Verificación de Numeración Secuencial Unificada y No Duplicable (AGENTS.md REGLA 100)
  const firebasePath100 = path.join(__dirname, '../src/firebase.tsx');
  if (fs.existsSync(firebasePath100)) {
    const fbContent = fs.readFileSync(firebasePath100, 'utf8');
    if (
      !fbContent.includes('obtenerSiguienteNumeroPedido') ||
      !fbContent.includes('obtenerSiguienteNumeroAlbaran') ||
      !fbContent.includes('extraerSufijoSecuencia') ||
      !fbContent.includes('contadores/pedidos_secuencia')
    ) {
      errors.push('CRÍTICO: firebase.tsx carece del sistema unificado de recuento y anti-duplicidad de pedidos/albaranes (obtenerSiguienteNumeroPedido, obtenerSiguienteNumeroAlbaran, extraerSufijoSecuencia, contadores/pedidos_secuencia) (AGENTS.md REGLA 100).');
    }
  }
  const facturasPath100 = path.join(__dirname, '../src/Facturas.tsx');
  if (fs.existsSync(facturasPath100)) {
    const facContent = fs.readFileSync(facturasPath100, 'utf8');
    if (!facContent.includes('limpiarNotasFactura')) {
      errors.push('CRÍTICO: Facturas.tsx carece de la función limpiarNotasFactura para asegurar que observaciones solo haga referencia al albarán (AGENTS.md REGLA 100).');
    }
    if (facContent.includes("drawLeftRow('Ref. Pedido'")) {
      errors.push('CRÍTICO: Facturas.tsx imprime Ref. Pedido en el PDF de la factura (AGENTS.md REGLA 100).');
    }
  }

  // 101. Verificación de Empresa Mantenedora Predeterminada ABANFOC (AGENTS.md REGLA 101)
  if (fs.existsSync(firebasePath100)) {
    const fbContent = fs.readFileSync(firebasePath100, 'utf8');
    if (!fbContent.includes('obtenerEmpresaPorDefecto') || !fbContent.includes('abanfoc')) {
      errors.push('CRÍTICO: firebase.tsx carece de obtenerEmpresaPorDefecto priorizando ABANFOC (AGENTS.md REGLA 101).');
    }
  }

  [
    { name: 'Reparaciones.tsx', path: reparacionesPath99 },
    { name: 'Instalaciones.tsx', path: instalacionesPath99 },
    { name: 'Urgencias.tsx', path: urgenciasPath99 },
    { name: 'Albaranes.tsx', path: path.join(__dirname, '../src/Albaranes.tsx') },
    { name: 'Pedidos.tsx', path: path.join(__dirname, '../src/Pedidos.tsx') }
  ].forEach(({ name, path: filePath }) => {
    if (fs.existsSync(filePath)) {
      const content = fs.readFileSync(filePath, 'utf8');
      if (!content.includes('obtenerEmpresaPorDefecto')) {
        errors.push(`CRÍTICO: ${name} no utiliza obtenerEmpresaPorDefecto para predeterminar ABANFOC como empresa mantenedora (AGENTS.md REGLA 101).`);
      }
    }
  });

  // 102. Verificación de Reordenación de Líneas con Drag & Drop y Botones Subir/Bajar (AGENTS.md REGLA 102)
  const albaranesPath102 = path.join(__dirname, '../src/Albaranes.tsx');
  if (fs.existsSync(albaranesPath102)) {
    const albContent = fs.readFileSync(albaranesPath102, 'utf8');
    if (
      !albContent.includes('handleDragStart') ||
      !albContent.includes('handleDrop') ||
      !albContent.includes('handleMoverLinea') ||
      !albContent.includes('GripVertical') ||
      !albContent.includes('ChevronUp') ||
      !albContent.includes('ChevronDown')
    ) {
      errors.push('CRÍTICO: Albaranes.tsx carece del sistema completo de reordenación de líneas (GripVertical, ChevronUp, ChevronDown, handleDragStart, handleDrop, handleMoverLinea) (AGENTS.md REGLA 102).');
    }
  }

  // 103. Verificación de Fecha Creación en Presupuestos (AGENTS.md REGLA 103)
  const presupuestosPath103 = path.join(__dirname, '../src/Presupuestos.tsx');
  if (fs.existsSync(presupuestosPath103)) {
    const preContent = fs.readFileSync(presupuestosPath103, 'utf8');
    if (!preContent.includes('Fecha creación')) {
      errors.push('CRÍTICO: Presupuestos.tsx carece de la etiqueta "Fecha creación" en el campo de fecha del formulario (AGENTS.md REGLA 103).');
    }
  }

  // 104. Verificación de Controles Compactos en Cabecera, Tablas Gris Neutro y Paginación en Avisos, Reparaciones, Instalaciones y Revisiones (AGENTS.md REGLA 104)
  const modulosOperaciones = [
    { name: 'Urgencias.tsx', path: path.join(__dirname, '../src/Urgencias.tsx'), limitKey: 'limiteUrgencias' },
    { name: 'Reparaciones.tsx', path: path.join(__dirname, '../src/Reparaciones.tsx'), limitKey: 'limiteReparaciones' },
    { name: 'Instalaciones.tsx', path: path.join(__dirname, '../src/Instalaciones.tsx'), limitKey: 'limiteInstalaciones' },
    { name: 'Revisiones.tsx', path: path.join(__dirname, '../src/Revisiones.tsx'), limitKey: 'limiteRevisiones' }
  ];

  modulosOperaciones.forEach(({ name, path: mPath, limitKey }) => {
    if (fs.existsSync(mPath)) {
      const mContent = fs.readFileSync(mPath, 'utf8');
      if (!mContent.includes(limitKey)) {
        errors.push(`CRÍTICO: ${name} carece del estado de paginación ${limitKey} (AGENTS.md REGLA 104).`);
      }
      if (!mContent.includes('bg-zinc-200/90') || !mContent.includes('border-zinc-300')) {
        errors.push(`CRÍTICO: ${name} carece de la cabecera gris neutro en la tabla (AGENTS.md REGLA 104).`);
      }
      if (!mContent.includes('hover:bg-amber-100/90')) {
        errors.push(`CRÍTICO: ${name} carece del resaltado ámbar en filas de la tabla (AGENTS.md REGLA 104).`);
      }
      if (!mContent.includes('window.scrollTo(0, 0)')) {
        errors.push(`CRÍTICO: ${name} carece del scroll al inicio window.scrollTo(0, 0) al montar (AGENTS.md REGLA 104).`);
      }
    }
  });

  // 105. Verificación del Calendario y Columna Lateral de Tareas en Planificación (AGENTS.md REGLA 105)
  const planificacionPath105 = path.join(__dirname, '../src/Planificacion.tsx');
  if (fs.existsSync(planificacionPath105)) {
    const planContent = fs.readFileSync(planificacionPath105, 'utf8');
    if (!planContent.includes('bg-zinc-200/90') || !planContent.includes('border-zinc-300')) {
      errors.push('CRÍTICO: Planificacion.tsx carece de la cabecera gris en el calendario (AGENTS.md REGLA 105).');
    }
    if (!planContent.includes('Tareas a Planificar')) {
      errors.push('CRÍTICO: Planificacion.tsx carece de la cabecera "Tareas a Planificar" en la columna lateral (AGENTS.md REGLA 105).');
    }
    if (!planContent.includes('border-l-amber-500') || !planContent.includes('border-l-sky-500') || !planContent.includes('border-l-emerald-500')) {
      errors.push('CRÍTICO: Planificacion.tsx carece de los acentos cromáticos por periodicidad en las tarjetas (AGENTS.md REGLA 105).');
    }
  }

  // 106. Verificación de Código de Sistema con Prefijo "S" en Editor de Plantillas (AGENTS.md REGLA 106)
  const plantillasPath106 = path.join(__dirname, '../src/plantillas.ts');
  const formBuilderPath106 = path.join(__dirname, '../src/FormBuilderPlantillas.tsx');
  if (fs.existsSync(plantillasPath106)) {
    const pContent = fs.readFileSync(plantillasPath106, 'utf8');
    if (!pContent.includes('codigo?: string;')) {
      errors.push('CRÍTICO: plantillas.ts carece de la propiedad codigo en Plantilla (AGENTS.md REGLA 106).');
    }
  }
  if (fs.existsSync(formBuilderPath106)) {
    const fbContent = fs.readFileSync(formBuilderPath106, 'utf8');
    if (!fbContent.includes('numeroSistema') || !fbContent.includes('bg-teal-600 text-white font-black')) {
      errors.push('CRÍTICO: FormBuilderPlantillas.tsx carece del campo con prefijo "S" para código de sistema (AGENTS.md REGLA 106).');
    }
  }

  // 107. Verificación de Tablas Limpias en 1 Fila y Botón Varita Mágica (Wand2) (AGENTS.md REGLA 107)
  const modulosWand = [
    { name: 'Reparaciones.tsx', path: path.join(__dirname, '../src/Reparaciones.tsx') },
    { name: 'Instalaciones.tsx', path: path.join(__dirname, '../src/Instalaciones.tsx') },
    { name: 'Urgencias.tsx', path: path.join(__dirname, '../src/Urgencias.tsx') },
    { name: 'Pedidos.tsx', path: path.join(__dirname, '../src/Pedidos.tsx') },
    { name: 'Albaranes.tsx', path: path.join(__dirname, '../src/Albaranes.tsx') },
    { name: 'Facturas.tsx', path: path.join(__dirname, '../src/Facturas.tsx') }
  ];

  modulosWand.forEach(({ name, path: wPath }) => {
    if (fs.existsSync(wPath)) {
      const wContent = fs.readFileSync(wPath, 'utf8');
      if (!wContent.includes('Wand2') && !wContent.includes('HandOptionsIcon')) {
        errors.push(`CRÍTICO: ${name} carece del icono Wand2 o HandOptionsIcon para el botón de acciones agrupadas (AGENTS.md REGLA 107).`);
      }
      if (!wContent.includes('accionesModalItem') || !wContent.includes('setAccionesModalItem')) {
        errors.push(`CRÍTICO: ${name} carece del modal accionesModalItem para agrupar acciones (AGENTS.md REGLA 107).`);
      }
    }
  });

  // 108. Verificación de Descargas Valorado y Sin Valorar para Operarios (AGENTS.md REGLA 108)
  const modulosPDVOperario = [
    { name: 'Pedidos.tsx', path: path.join(__dirname, '../src/Pedidos.tsx') },
    { name: 'Reparaciones.tsx', path: path.join(__dirname, '../src/Reparaciones.tsx') },
    { name: 'Instalaciones.tsx', path: path.join(__dirname, '../src/Instalaciones.tsx') },
    { name: 'Urgencias.tsx', path: path.join(__dirname, '../src/Urgencias.tsx') }
  ];

  modulosPDVOperario.forEach(({ name, path: opPath }) => {
    if (fs.existsSync(opPath)) {
      const opContent = fs.readFileSync(opPath, 'utf8');
      if (!opContent.toLowerCase().includes('sin valorar') || !opContent.toLowerCase().includes('operario')) {
        errors.push(`CRÍTICO: ${name} carece de la opción de descarga sin valorar para operario (AGENTS.md REGLA 108).`);
      }
    }
  });

  // 109. Verificación de Tablas Limpias, Cabecera Gris, Cebra, Paginación 10 y Varita Mágica en Clientes, Centros y Catálogo (AGENTS.md REGLA 109)
  const modulosDirectorios109 = [
    { name: 'Clientes.tsx', path: path.join(__dirname, '../src/Clientes.tsx'), limitKey: 'limiteClientes' },
    { name: 'Centros.tsx', path: path.join(__dirname, '../src/Centros.tsx'), limitKey: 'limiteCentros' },
    { name: 'Catalogo.tsx', path: path.join(__dirname, '../src/Catalogo.tsx'), limitKey: 'limiteArticulos' }
  ];

  modulosDirectorios109.forEach(({ name, path: dPath, limitKey }) => {
    if (fs.existsSync(dPath)) {
      const dContent = fs.readFileSync(dPath, 'utf8');
      if (!dContent.includes(limitKey)) {
        errors.push(`CRÍTICO: ${name} carece del estado de paginación ${limitKey} (AGENTS.md REGLA 109).`);
      }
      if (!dContent.includes('bg-zinc-200/90') || !dContent.includes('border-zinc-300')) {
        errors.push(`CRÍTICO: ${name} carece de la cabecera gris neutro en la tabla (AGENTS.md REGLA 109).`);
      }
      if (!dContent.includes('hover:bg-amber-100/90')) {
        errors.push(`CRÍTICO: ${name} carece del resaltado ámbar en filas de la tabla (AGENTS.md REGLA 109).`);
      }
      if (!dContent.includes('Wand2') && !dContent.includes('HandOptionsIcon')) {
        errors.push(`CRÍTICO: ${name} carece del icono Wand2 o HandOptionsIcon para las acciones agrupadas (AGENTS.md REGLA 109).`);
      }
      if (!dContent.includes('accionesModalItem') || !dContent.includes('setAccionesModalItem')) {
        errors.push(`CRÍTICO: ${name} carece del modal accionesModalItem para agrupar acciones (AGENTS.md REGLA 109).`);
      }
      if (!dContent.includes('w-48 sm:w-60 lg:w-72') || !dContent.includes('searchTerm')) {
        errors.push(`CRÍTICO: ${name} carece del buscador compacto integrado en la fila superior de acciones (AGENTS.md REGLA 109).`);
      }
      if (dContent.includes('Volver al panel')) {
        errors.push(`CRÍTICO: ${name} contiene el botón 'Volver al panel' que debe permanecer retirado (AGENTS.md REGLA 109).`);
      }
    }
  });

  // 110. Verificación del Diseño Visual de Casillas en Calendario (AGENTS.md REGLA 110)
  const calPath110 = path.join(__dirname, '../src/Calendario.tsx');
  if (fs.existsSync(calPath110)) {
    const calContent110 = fs.readFileSync(calPath110, 'utf8');
    if (!calContent110.includes('border border-red-500')) {
      errors.push('CRÍTICO: Calendario.tsx carece del marco con línea roja para los días del mes (AGENTS.md REGLA 110).');
    }
    if (!calContent110.includes('text-blue-500')) {
      errors.push('CRÍTICO: Calendario.tsx carece del número pequeño en azul vivo para la cantidad de tareas (AGENTS.md REGLA 110).');
    }
    if (!calContent110.includes('scrollbar-color: #000000 transparent') && !calContent110.includes('#000000')) {
      errors.push('CRÍTICO: Calendario.tsx carece de la scrollbar en negro para alertar de tareas ocultas (AGENTS.md REGLA 110).');
    }
    if (!calContent110.includes('bg-zinc-200/90') || !calContent110.includes('border-zinc-300')) {
      errors.push('CRÍTICO: Calendario.tsx carece de la cabecera con color para los días de la semana (AGENTS.md REGLA 110).');
    }
  }

  // 111. Verificación del Icono Vectorial de Mano con Botones 1-2-3 (AGENTS.md REGLA 111)
  const handIconPath111 = path.join(__dirname, '../src/components/HandOptionsIcon.tsx');
  if (!fs.existsSync(handIconPath111)) {
    errors.push('CRÍTICO: Falta el componente src/components/HandOptionsIcon.tsx (AGENTS.md REGLA 111).');
  } else {
    const handContent111 = fs.readFileSync(handIconPath111, 'utf8');
    if (!handContent111.includes('viewBox="0 0 100 100"') || !handContent111.includes('M 44 28.4 A 12 12 0 1 1 56 28.4')) {
      errors.push('CRÍTICO: HandOptionsIcon.tsx no posee la geometría vectorial exacta de los botones 1-2-3 y arco abierto del botón 2 (AGENTS.md REGLA 111).');
    }
  }

  // 112. Verificación de Tablas a Ancho Completo sin Columna de Acciones y Apertura al Pulsar en la Línea (AGENTS.md REGLA 112)
  const modulosTablaOperativa112 = [
    { name: 'Revisiones.tsx', path: path.join(__dirname, '../src/Revisiones.tsx') },
    { name: 'Instalaciones.tsx', path: path.join(__dirname, '../src/Instalaciones.tsx') },
    { name: 'Reparaciones.tsx', path: path.join(__dirname, '../src/Reparaciones.tsx') },
    { name: 'Urgencias.tsx', path: path.join(__dirname, '../src/Urgencias.tsx') },
    { name: 'PruebasTecnicas.tsx', path: path.join(__dirname, '../src/PruebasTecnicas.tsx') }
  ];

  modulosTablaOperativa112.forEach(({ name, path: tPath }) => {
    if (fs.existsSync(tPath)) {
      const tContent = fs.readFileSync(tPath, 'utf8');
      if (!tContent.includes('HandOptionsIcon')) {
        errors.push(`CRÍTICO: ${name} carece del icono HandOptionsIcon para la cabecera del modal de acciones (AGENTS.md REGLA 112).`);
      }
      if (!tContent.includes('accionesModalItem') || !tContent.includes('setAccionesModalItem')) {
        errors.push(`CRÍTICO: ${name} carece del modal accionesModalItem para apertura al pulsar en la fila (AGENTS.md REGLA 112).`);
      }
      if (name === 'Revisiones.tsx' && tContent.includes('Volver al panel')) {
        errors.push(`CRÍTICO: ${name} contiene el botón 'Volver al panel' que debe permanecer retirado (AGENTS.md REGLA 112).`);
      }
    }
  });

  // 113. Verificación de Pruebas Técnicas con 2 Pestañas Estacionales y Tabla a Ancho Completo (AGENTS.md REGLA 113)
  const pruebasTecPath113 = path.join(__dirname, '../src/PruebasTecnicas.tsx');
  if (fs.existsSync(pruebasTecPath113)) {
    const ptContent113 = fs.readFileSync(pruebasTecPath113, 'utf8');
    if (!ptContent113.includes("activeTab === 'red-publica'") || !ptContent113.includes("activeTab === 'grupo-presion'")) {
      errors.push('CRÍTICO: PruebasTecnicas.tsx carece de las 2 pestañas estacionales (red-publica / grupo-presion) (AGENTS.md REGLA 113).');
    }
    if (!ptContent113.includes('w-full px-4 sm:px-8 py-6') && !ptContent113.includes('w-full px-4')) {
      errors.push('CRÍTICO: PruebasTecnicas.tsx carece del contenedor a ancho completo w-full en su vista de tabla (AGENTS.md REGLA 113).');
    }
    if (!ptContent113.includes('firecheck_db_pruebas_tecnicas')) {
      errors.push('CRÍTICO: PruebasTecnicas.tsx carece de sincronización inmediata con firecheck_db_pruebas_tecnicas (AGENTS.md REGLA 113).');
    }
  }

  // 114. Verificación del Título Oficial Listado de mantenimientos anuales "LISTMAN" (AGENTS.md REGLA 114)
  const revPath114 = path.join(__dirname, '../src/Revisiones.tsx');
  const revSubPath114 = path.join(__dirname, '../src/mantenimientos/pages/Revisiones.tsx');
  const appPath114 = path.join(__dirname, '../src/App.tsx');
  const expectedTitle114 = 'Listado de mantenimientos anuales "LISTMAN"';

  if (fs.existsSync(revPath114)) {
    const rContent114 = fs.readFileSync(revPath114, 'utf8');
    if (!rContent114.includes(expectedTitle114)) {
      errors.push('CRÍTICO: Revisiones.tsx carece del título oficial Listado de mantenimientos anuales "LISTMAN" (AGENTS.md REGLA 114).');
    }
  }
  if (fs.existsSync(revSubPath114)) {
    const rsContent114 = fs.readFileSync(revSubPath114, 'utf8');
    if (!rsContent114.includes(expectedTitle114)) {
      errors.push('CRÍTICO: mantenimientos/pages/Revisiones.tsx carece del título oficial Listado de mantenimientos anuales "LISTMAN" (AGENTS.md REGLA 114).');
    }
  }
  if (fs.existsSync(appPath114)) {
    const aContent114 = fs.readFileSync(appPath114, 'utf8');
    if (!aContent114.includes(expectedTitle114)) {
      errors.push('CRÍTICO: App.tsx carece de la referencia a Listado de mantenimientos anuales "LISTMAN" en su tooltip (AGENTS.md REGLA 114).');
    }
  }

  // 115. Verificación de Cabecera Ampliada y Modal en Lista con Scroll en Facturación (AGENTS.md REGLA 115)
  const facPath115 = path.join(__dirname, '../src/Facturas.tsx');
  if (fs.existsSync(facPath115)) {
    const fContent115 = fs.readFileSync(facPath115, 'utf8');
    if (!fContent115.includes('Emisión de facturas a partir de albaranes finalizados')) {
      errors.push('CRÍTICO: Facturas.tsx carece del subtítulo oficial "Emisión de facturas a partir de albaranes finalizados" (AGENTS.md REGLA 115).');
    }
    if (!fContent115.includes('showModalAlbaranesPendientes') || !fContent115.includes('flex flex-col gap-2')) {
      errors.push('CRÍTICO: Facturas.tsx carece del modal de albaranes en lista de 1 sola línea por fila (AGENTS.md REGLA 115).');
    }
  }

  // 116. Verificación de Tabla Limpia sin Columna de Acciones, Cliente sin Negrita, Filtro Inicial Planificados y Modal Flotante de Acciones al Pulsar en Fila en Partes de Trabajo (AGENTS.md REGLA 116)
  const partesPath116 = path.join(__dirname, '../src/Partes.tsx');
  if (fs.existsSync(partesPath116)) {
    const pContent116 = fs.readFileSync(partesPath116, 'utf8');
    if (!pContent116.includes("const [estadoFilter, setEstadoFilter] = useState('Abierto');")) {
      errors.push('CRÍTICO: Partes.tsx carece de la inicialización de estadoFilter en "Abierto" (Planificado) (AGENTS.md REGLA 116).');
    }
    if (!pContent116.includes('setAccionesModalItem(parte)') || !pContent116.includes('accionesModalItem &&')) {
      errors.push('CRÍTICO: Partes.tsx carece del modal flotante de acciones al hacer clic en la fila de la tabla (AGENTS.md REGLA 116).');
    }
    if (!pContent116.includes('font-medium text-zinc-800 text-sm') || pContent116.includes('font-bold text-zinc-900 text-sm')) {
      errors.push('CRÍTICO: Partes.tsx debe mostrar el nombre del cliente sin negrita en la tabla (AGENTS.md REGLA 116).');
    }
  }

  // 117. Verificación del Rediseño del Módulo Certificados (AGENTS.md REGLA 117)
  const certsPath117 = path.join(__dirname, '../src/Certificados.tsx');
  if (fs.existsSync(certsPath117)) {
    const cContent117 = fs.readFileSync(certsPath117, 'utf8');
    if (!cContent117.includes('Gestión y edición de certificados')) {
      errors.push('CRÍTICO: Certificados.tsx carece del subtítulo oficial "Gestión y edición de certificados" (AGENTS.md REGLA 117).');
    }
    if (!cContent117.includes('FILTER_STYLES') || !cContent117.includes('bg-red-50 text-red-700') || !cContent117.includes('bg-amber-50 text-amber-800')) {
      errors.push('CRÍTICO: Certificados.tsx carece de la paleta de colores suaves en los filtros por categoría (AGENTS.md REGLA 117).');
    }
    if (!cContent117.includes('w-52 shrink-0 pr-2">Nº Certificado</div>')) {
      errors.push('CRÍTICO: Certificados.tsx carece de la columna Nº Certificado ampliada a w-52 (AGENTS.md REGLA 117).');
    }
    if (!cContent117.includes('setAccionesModalItem(cert)') || !cContent117.includes('accionesModalItem &&')) {
      errors.push('CRÍTICO: Certificados.tsx carece del modal flotante de acciones rápidas al hacer clic en la fila (AGENTS.md REGLA 117).');
    }
    if (!cContent117.includes("limiteCertificados, setLimiteCertificados] = useState<number | 'todos'>(10)")) {
      errors.push('CRÍTICO: Certificados.tsx carece de la paginación con límite inicial de 10 certificados (AGENTS.md REGLA 117).');
    }
  }

  // 118. Verificación de Tabla de Recipientes en Extinción por Gas, Anomalía > 10 Años y Limpieza de Anomalías (AGENTS.md REGLA 118)
  const tableInputPath118 = path.join(__dirname, '../src/components/TableInput.tsx');
  if (fs.existsSync(tableInputPath118)) {
    const tiContent118 = fs.readFileSync(tableInputPath118, 'utf8');
    if (!tiContent118.includes('esFechaMayor10Anos') || !tiContent118.includes('getColWidthClass')) {
      errors.push('CRÍTICO: TableInput.tsx carece de la validación de fechas > 10 años o adaptación de columnas para la tabla de recipientes (AGENTS.md REGLA 118).');
    }
  }
  if (fs.existsSync(revChecklistPath)) {
    const rcContent118 = fs.readFileSync(revChecklistPath, 'utf8');
    if (!rcContent118.includes('evaluarAnomaliasTablasRecipientes') || !rcContent118.includes('Fecha de prueba hidrostatica supera los 10 años. Se debe realizar retimbrado.')) {
      errors.push('CRÍTICO: RevisionChecklist.tsx carece de la autogeneración de anomalía por retimbrado > 10 años en tabla de recipientes (AGENTS.md REGLA 118).');
    }
    if (!rcContent118.includes("if (checkKey === 'anomalias')") || !rcContent118.includes('anoItems.forEach')) {
      errors.push('CRÍTICO: RevisionChecklist.tsx carece de la limpieza sincronizada de claves secundarias al vaciar manualmente el campo anomalias (AGENTS.md REGLA 118).');
    }
  }
  if (fs.existsSync(pdfGenPath)) {
    const pdfContent118 = fs.readFileSync(pdfGenPath, 'utf8');
    if (!pdfContent118.includes('isTablaRecipientesGas') || !pdfContent118.includes('formatMesAnoSlash')) {
      errors.push('CRÍTICO: pdfGenerator.ts carece del formateo MM/YYYY o ajuste de columnas para la tabla de recipientes de gas (AGENTS.md REGLA 118).');
    }
  }

  // 119. Verificación de Prefijos PDR/PDI/PDA/PDV, Columnas NÚMERO y TÍTULO Completo, y Ampliar Rango de Fecha Programada en Calendario (AGENTS.md REGLA 119)
  if (fs.existsSync(firebasePath)) {
    const fbContent119 = fs.readFileSync(firebasePath, 'utf8');
    if (!fbContent119.includes("prefijo: 'PDV' | 'PDR' | 'PDI' | 'PDA' = 'PDV'") || !fbContent119.includes('fechaFinProgramada')) {
      errors.push('CRÍTICO: firebase.tsx carece del soporte de prefijos diferenciados PDV/PDR/PDI/PDA o de fechaFinProgramada (AGENTS.md REGLA 119).');
    }
  }
  [
    { name: 'Reparaciones.tsx', path: reparacionesPath, pref: "'PDR'" },
    { name: 'Instalaciones.tsx', path: instalacionesPath, pref: "'PDI'" },
    { name: 'Urgencias.tsx', path: urgenciasPath, pref: "'PDA'" }
  ].forEach(({ name, path: fPath, pref }) => {
    if (fs.existsSync(fPath)) {
      const fContent119 = fs.readFileSync(fPath, 'utf8');
      if (!fContent119.includes(`obtenerSiguienteNumeroPedido(${pref})`) || !fContent119.includes('>NÚMERO<') || !fContent119.includes('>TÍTULO<') || !fContent119.includes('whitespace-normal break-words')) {
        errors.push(`CRÍTICO: ${name} carece del prefijo ${pref}, de las columnas NÚMERO / TÍTULO o de la visualización completa del título (AGENTS.md REGLA 119).`);
      }
    }
  });
  if (fs.existsSync(calendarioPath)) {
    const calContent119 = fs.readFileSync(calendarioPath, 'utf8');
    if (!calContent119.includes('Ampliar rango de fecha programada') || !calContent119.includes('getDatesInRange') || !calContent119.includes('editFechaInicio') || !calContent119.includes('editFechaFin')) {
      errors.push('CRÍTICO: Calendario.tsx carece de la funcionalidad "Ampliar rango de fecha programada" (AGENTS.md REGLA 119).');
    }
  }

  // 120. Verificación de Reorganización de Operaciones y Apertura Directa sin Lista (AGENTS.md REGLA 120)
  const sidebarPath120 = path.join(__dirname, '../src/components/Sidebar.tsx');
  if (fs.existsSync(sidebarPath120)) {
    const sbContent120 = fs.readFileSync(sidebarPath120, 'utf8');
    if (!sbContent120.includes("path: '/crear-parte'") || !sbContent120.includes("title: 'Crear nuevo parte'")) {
      errors.push('CRÍTICO: Sidebar.tsx carece de la opción "Crear nuevo parte" (/crear-parte) en Operaciones (AGENTS.md REGLA 120).');
    }
    if (!sbContent120.includes("path: '/partes-trabajo'") || !sbContent120.includes("title: 'Partes de Trabajo'")) {
      errors.push('CRÍTICO: Sidebar.tsx carece de la opción "Partes de Trabajo" (/partes-trabajo) en Operaciones (AGENTS.md REGLA 120).');
    }
    if (!sbContent120.includes("path: '/partes', title: 'Partes de Revisión', Icon: FileText, allowedRoles: ['super-administrador', 'administrador', 'editor', 'visualizador', 'tecnico']")) {
      errors.push('CRÍTICO: Sidebar.tsx debe permitir acceso al rol tecnico en Mantenimiento / Partes de Revisión (AGENTS.md REGLA 120).');
    }
  }
  const crearPartePath120 = path.join(__dirname, '../src/CrearNuevoParte.tsx');
  if (!fs.existsSync(crearPartePath120)) {
    errors.push('CRÍTICO: No se encontró el componente src/CrearNuevoParte.tsx (AGENTS.md REGLA 120).');
  } else {
    const cpContent120 = fs.readFileSync(crearPartePath120, 'utf8');
    if (!cpContent120.includes("abrirCrear: true") || !cpContent120.includes("reparaciones") || !cpContent120.includes("instalaciones") || !cpContent120.includes("pruebas-tecnicas") || !cpContent120.includes("urgencias")) {
      errors.push('CRÍTICO: CrearNuevoParte.tsx carece de las 4 opciones oficiales con estado abrirCrear: true (AGENTS.md REGLA 120).');
    }
  }
  [
    { name: 'Reparaciones.tsx', path: reparacionesPath },
    { name: 'Instalaciones.tsx', path: instalacionesPath },
    { name: 'Urgencias.tsx', path: urgenciasPath }
  ].forEach(({ name, path: fPath }) => {
    if (fs.existsSync(fPath)) {
      const fc120 = fs.readFileSync(fPath, 'utf8');
      if (!fc120.includes('desdeCrearParteRef') || !fc120.includes("navigate('/crear-parte')") || !fc120.includes("navigate('/partes-trabajo')")) {
        errors.push(`CRÍTICO: ${name} carece del flujo directo desdeCrearParteRef o navegación a /crear-parte / /partes-trabajo (AGENTS.md REGLA 120).`);
      }
    }
  });

  // 121. Verificación del Módulo Unificado Partes de Trabajo de Operaciones (AGENTS.md REGLA 121)
  const partesTrabajoPath121 = path.join(__dirname, '../src/PartesTrabajoOperaciones.tsx');
  if (!fs.existsSync(partesTrabajoPath121)) {
    errors.push('CRÍTICO: No se encontró el componente src/PartesTrabajoOperaciones.tsx (AGENTS.md REGLA 121).');
  } else {
    const ptContent121 = fs.readFileSync(partesTrabajoPath121, 'utf8');
    if (!ptContent121.includes('bg-emerald-600 text-white border-emerald-600')) {
      errors.push('CRÍTICO: PartesTrabajoOperaciones.tsx carece del color verde esmeralda en la pestaña Todas las Operaciones (AGENTS.md REGLA 121).');
    }
    if (!ptContent121.includes('bg-blue-600 text-white border-blue-600') || !ptContent121.includes('bg-red-600 text-white border-red-600') || !ptContent121.includes('bg-purple-600 text-white border-purple-600') || !ptContent121.includes('bg-zinc-950 text-white border-black')) {
      errors.push('CRÍTICO: PartesTrabajoOperaciones.tsx carece de la paleta reglamentaria en pestañas de operaciones (AGENTS.md REGLA 121).');
    }
    if (!ptContent121.includes('rounded-2xl border border-zinc-200/80 shadow-sm mb-6')) {
      errors.push('CRÍTICO: PartesTrabajoOperaciones.tsx carece de la tarjeta alargada contenedora estilo Listman (AGENTS.md REGLA 121).');
    }
    if (!ptContent121.includes('tareaOpcionesModal') || !ptContent121.includes('renderTareaOpcionesModal')) {
      errors.push('CRÍTICO: PartesTrabajoOperaciones.tsx carece del modal interactivo de opciones al hacer clic en fila/tarjeta (AGENTS.md REGLA 121).');
    }
    if (!ptContent121.includes("limitePartes, setLimitePartes] = useState<number | 'todos'>(10)")) {
      errors.push('CRÍTICO: PartesTrabajoOperaciones.tsx carece de la paginación predeterminada a 10 filas (AGENTS.md REGLA 121).');
    }
    if (!ptContent121.includes('countsPorEstado') || !ptContent121.includes('( {selectedOption.count} )')) {
      errors.push('CRÍTICO: PartesTrabajoOperaciones.tsx carece del recuento reactivo o marca de conteo en el filtro de estados (AGENTS.md REGLA 121).');
    }
  }

  // 122. Verificación del Campo Descuento ("Dto. %") en Albaranes Multiorigen y Generador de PDF (AGENTS.md REGLA 122)
  const albaranesMainPath = path.join(__dirname, '../src/Albaranes.tsx');
  if (fs.existsSync(albaranesMainPath)) {
    const albContent = fs.readFileSync(albaranesMainPath, 'utf8');
    if (!albContent.includes('Dto. %') || !albContent.includes('item.descuento')) {
      errors.push('CRÍTICO: Albaranes.tsx carece de la columna o campo de descuento "Dto. %" (AGENTS.md REGLA 122).');
    }
    if (!albContent.includes('1 - dto / 100')) {
      errors.push('CRÍTICO: Albaranes.tsx carece del cálculo matemático de subtotal con descuento (AGENTS.md REGLA 122).');
    }
  }

  const ptoPath122 = path.join(__dirname, '../src/PartesTrabajoOperaciones.tsx');
  if (fs.existsSync(ptoPath122)) {
    const ptoContent122 = fs.readFileSync(ptoPath122, 'utf8');
    if (!ptoContent122.includes('Dto. %') || !ptoContent122.includes('1 - dto / 100')) {
      errors.push('CRÍTICO: PartesTrabajoOperaciones.tsx carece de la columna "Dto. %" o del cálculo con descuento en albaranes (AGENTS.md REGLA 122).');
    }
  }

  [
    { name: 'Reparaciones.tsx', path: reparacionesPath },
    { name: 'Instalaciones.tsx', path: instalacionesPath },
    { name: 'Urgencias.tsx', path: urgenciasPath }
  ].forEach(({ name, path: fPath }) => {
    if (fs.existsSync(fPath)) {
      const fc = fs.readFileSync(fPath, 'utf8');
      if (!fc.includes('Dto. %') || !fc.includes('1 - dto / 100')) {
        errors.push(`CRÍTICO: ${name} carece de la columna "Dto. %" o del cálculo de subtotal con descuento (AGENTS.md REGLA 122).`);
      }
    }
  });

  const pdfPath122 = path.join(__dirname, '../src/pdfGenerator.ts');
  if (fs.existsSync(pdfPath122)) {
    const pdfContent122 = fs.readFileSync(pdfPath122, 'utf8');
    if (!pdfContent122.includes("'Dto. %'") && !pdfContent122.includes('"Dto. %"')) {
      errors.push('CRÍTICO: pdfGenerator.ts carece de la columna "Dto. %" en la tabla del Albarán oficial (AGENTS.md REGLA 122).');
    }
  }

  const rcPdfPath122 = path.join(__dirname, '../src/recursos-compartidos/services/pdfGenerator.ts');
  if (fs.existsSync(rcPdfPath122)) {
    const rcPdfContent122 = fs.readFileSync(rcPdfPath122, 'utf8');
    if (!rcPdfContent122.includes("'Dto. %'") && !rcPdfContent122.includes('"Dto. %"')) {
      errors.push('CRÍTICO: recursos-compartidos/services/pdfGenerator.ts carece de la columna "Dto. %" en la tabla del Albarán oficial (AGENTS.md REGLA 122).');
    }
  }

  // 123. Verificación de Cabecera y Barra de Filtros en Calendario (AGENTS.md REGLA 123)
  if (fs.existsSync(calendarioPath)) {
    const calContent123 = fs.readFileSync(calendarioPath, 'utf8');
    if (!calContent123.includes('Calendario unificado de todas las tareas.')) {
      errors.push('CRÍTICO: Calendario.tsx carece del subtítulo oficial "Calendario unificado de todas las tareas." (AGENTS.md REGLA 123).');
    }
  }

  // 124. Verificación del Botón Rápido "+ Crear artículo" y 25 Familias (AGENTS.md REGLA 124)
  const presPath124 = path.join(__dirname, '../src/Presupuestos.tsx');
  const constPath124 = path.join(__dirname, '../src/constants.ts');
  if (fs.existsSync(presPath124)) {
    const pContent124 = fs.readFileSync(presPath124, 'utf8');
    if (!pContent124.includes('Crear artículo') && !pContent124.includes('Crear art')) {
      errors.push('CRÍTICO: Presupuestos.tsx carece del botón rápido "Crear artículo" (AGENTS.md REGLA 124).');
    }
  }
  if (fs.existsSync(constPath124)) {
    const cContent124 = fs.readFileSync(constPath124, 'utf8');
    if (!cContent124.includes('FAMILIAS_SISTEMAS_EXISTENTES')) {
      errors.push('CRÍTICO: constants.ts carece de FAMILIAS_SISTEMAS_EXISTENTES (AGENTS.md REGLA 124).');
    }
  }

  // 125. Verificación del Subtítulo Oficial de Partes de Trabajo (AGENTS.md REGLA 125)
  if (fs.existsSync(partesTrabajoPath121)) {
    const ptContent125 = fs.readFileSync(partesTrabajoPath121, 'utf8');
    if (!ptContent125.includes('seguimiento de los partes y tareas.')) {
      errors.push('CRÍTICO: PartesTrabajoOperaciones.tsx carece del subtítulo oficial "...seguimiento de los partes y tareas." (AGENTS.md REGLA 125).');
    }
  }

  // 126. Verificación de Plantillas de Sistemas y Otras Plantillas (AGENTS.md REGLA 126)
  const ajustesPath126 = path.join(__dirname, '../src/Ajustes.tsx');
  const plantillasPath126 = path.join(__dirname, '../src/plantillas.ts');
  const formBuilderPath126 = path.join(__dirname, '../src/FormBuilderPlantillas.tsx');
  if (fs.existsSync(ajustesPath126)) {
    const ajContent126 = fs.readFileSync(ajustesPath126, 'utf8');
    if (!ajContent126.includes('Plantillas de sistemas') || !ajContent126.includes('Otras plantillas')) {
      errors.push('CRÍTICO: Ajustes.tsx carece de los menús independientes "Plantillas de sistemas" y "Otras plantillas" (AGENTS.md REGLA 126).');
    }
  }
  if (fs.existsSync(plantillasPath126)) {
    const plContent126 = fs.readFileSync(plantillasPath126, 'utf8');
    if (!plContent126.includes('coleccionNom') || !plContent126.includes('OTRAS_PLANTILLAS_POR_DEFECTO')) {
      errors.push('CRÍTICO: plantillas.ts carece del soporte multi-colección o de OTRAS_PLANTILLAS_POR_DEFECTO (AGENTS.md REGLA 126).');
    }
  }
  if (fs.existsSync(formBuilderPath126)) {
    const fbContent126 = fs.readFileSync(formBuilderPath126, 'utf8');
    if (!fbContent126.includes('isOtrasPlantillas')) {
      errors.push('CRÍTICO: FormBuilderPlantillas.tsx carece de soporte para isOtrasPlantillas (AGENTS.md REGLA 126).');
    }
  }

  // 127. Verificación del Módulo Vehículos, Ficha Interior y 4 Tarjetas en HOY con Alertas de 15 Días (AGENTS.md REGLA 127)
  const vehiculosPath127 = path.join(__dirname, '../src/Vehiculos.tsx');
  if (fs.existsSync(vehiculosPath127)) {
    const vehContent127 = fs.readFileSync(vehiculosPath127, 'utf8');
    if (!vehContent127.includes('vehiculoSeleccionadoId')) {
      errors.push('CRÍTICO: Vehiculos.tsx carece de estado para vista de tarjeta exterior y ficha interior (AGENTS.md REGLA 127).');
    }
    if (!vehContent127.includes('Volver al listado de vehículos')) {
      errors.push('CRÍTICO: Vehiculos.tsx carece del botón para volver al listado de vehículos (AGENTS.md REGLA 127).');
    }
    if (!vehContent127.includes('previewImagenModal')) {
      errors.push('CRÍTICO: Vehiculos.tsx carece del visor a pantalla completa de fotos de checklist (AGENTS.md REGLA 127).');
    }
    if (!vehContent127.includes('bg-blue-50/40') || vehContent127.includes('* Requerido') || vehContent127.includes('>Tipo<')) {
      errors.push('CRÍTICO: Vehiculos.tsx carece del diseño cebra blanco/azul suave, o contiene la columna Tipo o la etiqueta * Requerido (AGENTS.md REGLA 127).');
    }
    if (!vehContent127.includes('PlacaMatriculaReal') || !vehContent127.includes('INFORMACIÓN DEL VEHICULO')) {
      errors.push('CRÍTICO: Vehiculos.tsx carece de PlacaMatriculaReal o del título INFORMACIÓN DEL VEHICULO (AGENTS.md REGLA 127).');
    }
  }
  if (fs.existsSync(appPath114)) {
    const appContent127 = fs.readFileSync(appPath114, 'utf8');
    if (!appContent127.includes('xl:grid-cols-4') || !appContent127.includes('1. Notificaciones') || !appContent127.includes('notificacionesAlertas')) {
      errors.push('CRÍTICO: App.tsx carece de la cuadrícula de 4 tarjetas en HOY o del sistema de alertas de vehículos a 15 días (AGENTS.md REGLA 127).');
    }
  }

  // 128. Reporte de Anomalías en PDF Apaisado, Presupuesto Borrador y Pantalla Dividida Split-Screen
  const repAnomPath = path.join(__dirname, '../src/pdfReporteAnomaliasGenerator.ts');
  const servPresupPath = path.join(__dirname, '../src/services/presupuestoBorradorFromAnomalias.ts');
  const partesPath128 = path.join(__dirname, '../src/Partes.tsx');
  const presupPath128 = path.join(__dirname, '../src/Presupuestos.tsx');

  if (!fs.existsSync(repAnomPath)) {
    errors.push('CRÍTICO: No existe src/pdfReporteAnomaliasGenerator.ts (AGENTS.md REGLA 128).');
  } else {
    const repContent = fs.readFileSync(repAnomPath, 'utf8');
    if (!repContent.includes("new jsPDF('l', 'mm', 'a4')") || !repContent.includes('REPORTE DE ANOMALÍAS')) {
      errors.push("CRÍTICO: pdfReporteAnomaliasGenerator.ts carece de orientación apaisada ('l', 'mm', 'a4') (AGENTS.md REGLA 128).");
    }
  }

  if (!fs.existsSync(servPresupPath)) {
    errors.push('CRÍTICO: No existe src/services/presupuestoBorradorFromAnomalias.ts (AGENTS.md REGLA 128).');
  } else {
    const servContent = fs.readFileSync(servPresupPath, 'utf8');
    if (!servContent.includes('generarPresupuestoBorradorDesdeAnomalias') || !servContent.includes('anomaliasReporte')) {
      errors.push('CRÍTICO: presupuestoBorradorFromAnomalias.ts carece de generarPresupuestoBorradorDesdeAnomalias o anomaliasReporte (AGENTS.md REGLA 128).');
    }
  }

  if (fs.existsSync(partesPath128)) {
    const partesContent128 = fs.readFileSync(partesPath128, 'utf8');
    if (!partesContent128.includes('reporteAnomalias') || !partesContent128.includes('generarPresupuesto')) {
      errors.push('CRÍTICO: Partes.tsx carece de las opciones de reporteAnomalias o generarPresupuesto en el modal de descarga (AGENTS.md REGLA 128).');
    }
  }

  if (fs.existsSync(presupPath128)) {
    const presupContent128 = fs.readFileSync(presupPath128, 'utf8');
    if (!presupContent128.includes('anomaliasSplitList') || !presupContent128.includes('handleAgregarLineaDesdeAnomalia')) {
      errors.push('CRÍTICO: Presupuestos.tsx carece del soporte de pantalla dividida (Split-Screen) para anomalías vinculadas (AGENTS.md REGLA 128).');
    }
  }

  // 129. Blindaje Inviolable del Módulo Reinicio de Contadores (Ajustes > Reinicio de Contadores)
  const contadoresServPath = path.join(__dirname, '..', 'src', 'services', 'contadoresService.ts');
  const reinicioContPath = path.join(__dirname, '..', 'src', 'ReinicioContadores.tsx');
  const ajustesPath129 = path.join(__dirname, '..', 'src', 'Ajustes.tsx');

  if (!fs.existsSync(contadoresServPath)) {
    errors.push('CRÍTICO: No existe src/services/contadoresService.ts (AGENTS.md REGLA 129).');
  } else {
    const cServContent = fs.readFileSync(contadoresServPath, 'utf8');
    if (!cServContent.includes('formatearCodigoDocumento') || !cServContent.includes('guardarConfiguracionContadores')) {
      errors.push('CRÍTICO: contadoresService.ts carece de formatearCodigoDocumento o guardarConfiguracionContadores (AGENTS.md REGLA 129).');
    }
  }

  if (!fs.existsSync(reinicioContPath)) {
    errors.push('CRÍTICO: No existe src/ReinicioContadores.tsx (AGENTS.md REGLA 129).');
  }

  if (fs.existsSync(ajustesPath129)) {
    const ajContent129 = fs.readFileSync(ajustesPath129, 'utf8');
    if (!ajContent129.includes("view === 'contadores'") || !ajContent129.includes('Reinicio de contadores')) {
      errors.push("CRÍTICO: Ajustes.tsx carece de la tarjeta o vista de 'contadores' (AGENTS.md REGLA 129).");
    }
  }

  // 130. Blindaje Inviolable del Contrato de Mantenimiento Dual (Cuota Fija y Por Sistemas)
  const centrosPath130 = path.join(__dirname, '..', 'src', 'Centros.tsx');
  const checklistPath130 = path.join(__dirname, '..', 'src', 'RevisionChecklist.tsx');
  const pdfContratoPath130 = path.join(__dirname, '..', 'src', 'pdfContratoGenerator.ts');

  if (fs.existsSync(centrosPath130)) {
    const cContent130 = fs.readFileSync(centrosPath130, 'utf8');
    if (!cContent130.includes('tipoModalidadContrato') || !cContent130.includes('por_sistema') || !cContent130.includes('preciosSistemasContrato')) {
      errors.push('CRÍTICO: Centros.tsx carece de soporte para modalidad por_sistema o preciosSistemasContrato (AGENTS.md REGLA 130).');
    }
  }
  if (fs.existsSync(checklistPath130)) {
    const chContent130 = fs.readFileSync(checklistPath130, 'utf8');
    if (!chContent130.includes('tipoModalidadContrato') || !chContent130.includes('preciosSistemasContrato')) {
      errors.push('CRÍTICO: RevisionChecklist.tsx no aplica la valoración automática según tipoModalidadContrato (AGENTS.md REGLA 130).');
    }
  }
  if (fs.existsSync(pdfContratoPath130)) {
    const pdfContent130 = fs.readFileSync(pdfContratoPath130, 'utf8');
    if (!pdfContent130.includes('tipoModalidadContrato') || !pdfContent130.includes('por_sistema')) {
      errors.push('CRÍTICO: pdfContratoGenerator.ts no adapta la tabla según modalidad por_sistema (AGENTS.md REGLA 130).');
    }
  }

  const firebasePath130 = path.join(__dirname, '..', 'src', 'firebase.tsx');
  const albaranesPath130 = path.join(__dirname, '..', 'src', 'Albaranes.tsx');
  const facturasPath130 = path.join(__dirname, '..', 'src', 'Facturas.tsx');

  if (fs.existsSync(firebasePath130)) {
    const fbContent130 = fs.readFileSync(firebasePath130, 'utf8');
    if (!fbContent130.includes('resolverPrecioUnitarioContrato') || !fbContent130.includes('obtenerCuotaFijaContrato')) {
      errors.push('CRÍTICO: firebase.tsx carece del motor de resolución semántica de precios de contrato (AGENTS.md REGLA 130).');
    }
  }
  if (fs.existsSync(albaranesPath130)) {
    const albContent130 = fs.readFileSync(albaranesPath130, 'utf8');
    if (!albContent130.includes('revalorarAlbaranSiProcede') || !albContent130.includes('resolverPrecioUnitarioContrato')) {
      errors.push('CRÍTICO: Albaranes.tsx carece de revaloración automática de albaranes desde contrato (AGENTS.md REGLA 130).');
    }
  }
  if (fs.existsSync(facturasPath130)) {
    const facContent130 = fs.readFileSync(facturasPath130, 'utf8');
    if (!facContent130.includes('resolverPrecioUnitarioContrato')) {
      errors.push('CRÍTICO: Facturas.tsx carece de valoración automática desde contrato en iniciarFacturaDesdeAlbaran (AGENTS.md REGLA 130).');
    }
  }

  // ============================================================================
  // REGLA 131: Blindaje de Capítulos en Azul, Descripción, Progreso PDF, Desglose de Totales y Duplicar Línea en Presupuestos
  // ============================================================================
  const presPath131 = path.join(__dirname, '..', 'src', 'Presupuestos.tsx');
  const pdfGenPath131 = path.join(__dirname, '..', 'src', 'pdfGenerator.ts');

  if (fs.existsSync(presPath131)) {
    const pContent131 = fs.readFileSync(presPath131, 'utf8');
    if (!pContent131.includes('tipo: l.tipo') || !pContent131.includes('handleDuplicarLinea') || !pContent131.includes('pdfDownloadProgress')) {
      errors.push('CRÍTICO: Presupuestos.tsx carece de paso de tipo en descarga, duplicación de líneas o indicador de progreso PDF (REGLA 131).');
    }
    if (!pContent131.includes('Total presupuesto:') || !pContent131.includes('Subtotal sin impuestos:') || !pContent131.includes('TOTAL con impuestos:')) {
      errors.push('CRÍTICO: Presupuestos.tsx no mantiene el desglose de totales (Total presupuesto / Subtotal sin impuestos / TOTAL con impuestos) (REGLA 131).');
    }
  }
  if (fs.existsSync(pdfGenPath131)) {
    const pdfContent131 = fs.readFileSync(pdfGenPath131, 'utf8');
    if (!pdfContent131.includes('isCapitulo') || !pdfContent131.includes('_savedCapText')) {
      errors.push('CRÍTICO: pdfGenerator.ts carece de resaltado de capítulos en azul o descripción debajo del título (REGLA 131).');
    }
    if (!pdfContent131.includes("'Total presupuesto:'") || !pdfContent131.includes("'Subtotal sin impuestos:'") || !pdfContent131.includes("'TOTAL con impuestos:'")) {
      errors.push('CRÍTICO: pdfGenerator.ts no mantiene el desglose de totales (Total presupuesto / Subtotal sin impuestos / TOTAL con impuestos) (REGLA 131).');
    }
    if (!pdfContent131.includes('onProgress?:')) {
      errors.push('CRÍTICO: pdfGenerator.ts carece del callback onProgress en generarPresupuestoPDF (REGLA 131).');
    }
  }

  // ============================================================================
  // REGLA 132: Blindaje de Albarán PDF en 1 línea, Móvil (Calendario, Partes, Técnico) y Flujo Finalizado -> Albarán
  // ============================================================================
  if (fs.existsSync(pdfGenPath131)) {
    const pdfContent132 = fs.readFileSync(pdfGenPath131, 'utf8');
    if (!pdfContent132.includes("content: `IVA (${ivaPorc}%):`, colSpan: 2") || !pdfContent132.includes("content: 'Total + IVA:', colSpan: 2")) {
      errors.push('CRÍTICO: pdfGenerator.ts debe mantener colSpan: 2 en IVA y Total + IVA para evitar saltos a 2 líneas (REGLA 132).');
    }
  }

  const calPath132 = path.join(__dirname, '..', 'src', 'Calendario.tsx');
  if (fs.existsSync(calPath132)) {
    const calContent132 = fs.readFileSync(calPath132, 'utf8');
    if (!calContent132.includes('selectedDayModal') || !calContent132.includes('z-[90]')) {
      errors.push('CRÍTICO: Calendario.tsx carece del modal ampliado de día para móvil (selectedDayModal) (REGLA 132).');
    }
    if (!calContent132.includes('showConfirmAlbaranModal') || !calContent132.includes('handleIrAAlbaranDesdeCalendario') || !calContent132.includes('¿Quieres hacer el albarán de esta tarea?')) {
      errors.push('CRÍTICO: Calendario.tsx carece del modal de confirmación para generar/abrir el albarán al pulsar Finalizado (REGLA 132).');
    }
    if (!calContent132.includes('showTiposDropdown') || !calContent132.includes('tiposDropdownRef')) {
      errors.push('CRÍTICO: Calendario.tsx carece del desplegable móvil de tipos de tareas (showTiposDropdown) (REGLA 132).');
    }
  }

  const appPath132 = path.join(__dirname, '..', 'src', 'App.tsx');
  if (fs.existsSync(appPath132)) {
    const appContent132 = fs.readFileSync(appPath132, 'utf8');
    if (!appContent132.includes('flex-1 min-w-0 overflow-y-auto')) {
      errors.push('CRÍTICO: App.tsx PageLayout debe mantener min-w-0 en el contenedor flex-1 para evitar desbordamiento horizontal en móvil (REGLA 132).');
    }
  }

  const ptTecPath132 = path.join(__dirname, '..', 'src', 'PartesTecnico.tsx');
  if (fs.existsSync(ptTecPath132)) {
    const ptTecContent132 = fs.readFileSync(ptTecPath132, 'utf8');
    if (!ptTecContent132.includes('grid grid-cols-2 md:flex')) {
      errors.push('CRÍTICO: PartesTecnico.tsx debe mantener la distribución móvil de búsqueda y estado en 2 columnas debajo de la fecha (REGLA 132).');
    }
  }

  const ptoPath132 = path.join(__dirname, '..', 'src', 'PartesTrabajoOperaciones.tsx');
  if (fs.existsSync(ptoPath132)) {
    const ptoContent132 = fs.readFileSync(ptoPath132, 'utf8');
    if (!ptoContent132.includes('showTipoDropdown') || !ptoContent132.includes('tipoDropdownRef')) {
      errors.push('CRÍTICO: PartesTrabajoOperaciones.tsx carece del desplegable móvil de tipos de tareas en modo técnico (REGLA 132).');
    }
  }

  const dtPath132 = path.join(__dirname, '..', 'src', 'DashboardTecnico.tsx');
  if (fs.existsSync(dtPath132)) {
    const dtContent132 = fs.readFileSync(dtPath132, 'utf8');
    if (!dtContent132.includes('<Albaranes isTecnicoMode={true} tipoAlbaranFiltro="todos" />')) {
      errors.push('CRÍTICO: DashboardTecnico.tsx debe abrir Albaranes unificados (tipoAlbaranFiltro="todos") (REGLA 132/149).');
    }
  }

  if (fs.existsSync(albaranesPath130)) {
    const albContent132 = fs.readFileSync(albaranesPath130, 'utf8');
    if (!albContent132.includes('editAlbaranId')) {
      errors.push('CRÍTICO: Albaranes.tsx carece del soporte editAlbaranId para abrir albaranes existentes desde Calendario (REGLA 132).');
    }
  }

  // REGLA 133: Blindaje de integración segura OneDrive + Make (Firebase Custom Token + Proxy) y maquetación ancha/suave de capítulos en PDF de Presupuestos
  const fnIndexPath133 = path.join(__dirname, '..', 'functions', 'src', 'index.ts');
  if (!fs.existsSync(fnIndexPath133)) {
    errors.push('CRÍTICO: Falta functions/src/index.ts con salamandraAuth y onedriveProxy (REGLA 133).');
  } else {
    const fnIndexContent = fs.readFileSync(fnIndexPath133, 'utf8');
    if (
      !fnIndexContent.includes('export const salamandraAuth') ||
      !fnIndexContent.includes('export const onedriveProxy') ||
      !fnIndexContent.includes('verifyIdToken') ||
      !fnIndexContent.includes('MAKE_ONEDRIVE_WEBHOOK_URL')
    ) {
      errors.push('CRÍTICO: functions/src/index.ts debe mantener salamandraAuth, onedriveProxy, verifyIdToken y MAKE_ONEDRIVE_WEBHOOK_URL (REGLA 133).');
    }
  }

  const authSvcPath133 = path.join(__dirname, '..', 'src', 'services', 'salamandraAuthService.ts');
  if (!fs.existsSync(authSvcPath133)) {
    errors.push('CRÍTICO: Falta src/services/salamandraAuthService.ts (REGLA 133).');
  } else {
    const authSvcContent = fs.readFileSync(authSvcPath133, 'utf8');
    if (
      !authSvcContent.includes('syncFirebaseAuthSession') ||
      !authSvcContent.includes('getSalamandraIdToken') ||
      !authSvcContent.includes('clearFirebaseAuthSession') ||
      !authSvcContent.includes('authStateReady')
    ) {
      errors.push('CRÍTICO: salamandraAuthService.ts debe mantener syncFirebaseAuthSession, getSalamandraIdToken, clearFirebaseAuthSession y authStateReady (REGLA 133).');
    }
  }

  if (fs.existsSync(appPath132)) {
    const appContent133 = fs.readFileSync(appPath132, 'utf8');
    if (!appContent133.includes('syncFirebaseAuthSession') || !appContent133.includes('clearFirebaseAuthSession')) {
      errors.push('CRÍTICO: App.tsx debe mantener syncFirebaseAuthSession y clearFirebaseAuthSession (REGLA 133).');
    }
  }

  const modalOneDrivePath133 = path.join(__dirname, '..', 'src', 'components', 'PresupuestoAdjuntosOneDriveModal.tsx');
  if (!fs.existsSync(modalOneDrivePath133)) {
    errors.push('CRÍTICO: Falta src/components/PresupuestoAdjuntosOneDriveModal.tsx (REGLA 133).');
  } else {
    const modalOneDriveContent = fs.readFileSync(modalOneDrivePath133, 'utf8');
    if (!modalOneDriveContent.includes('max-w-4xl') || !modalOneDriveContent.includes('25 MB')) {
      errors.push('CRÍTICO: PresupuestoAdjuntosOneDriveModal.tsx debe mantener la ventana ampliada (max-w-4xl) y el límite de 25 MB (REGLA 133).');
    }
  }

  const pdfGenPath133 = path.join(__dirname, '..', 'src', 'pdfGenerator.ts');
  if (fs.existsSync(pdfGenPath133)) {
    const pdfContent133 = fs.readFileSync(pdfGenPath133, 'utf8');
    if (
      !pdfContent133.includes('[246, 249, 255]') ||
      !pdfContent133.includes('doc.setTextColor(59, 98, 173)') ||
      !pdfContent133.includes('Math.max(40, cell.width - leftPad - rightPad)')
    ) {
      errors.push('CRÍTICO: pdfGenerator.ts debe mantener el azul suave de capítulos y el ajuste de ancho completo en didDrawCell (REGLA 133).');
    }
  }

  const fbJsonPath133 = path.join(__dirname, '..', 'firebase.json');
  if (fs.existsSync(fbJsonPath133)) {
    const fbJsonContent = fs.readFileSync(fbJsonPath133, 'utf8');
    if (
      !fbJsonContent.includes('/api/salamandra-auth') ||
      !fbJsonContent.includes('/api/onedrive-upload') ||
      !fbJsonContent.includes('service-account*.json')
    ) {
      errors.push('CRÍTICO: firebase.json debe mantener los rewrites /api/salamandra-auth, /api/onedrive-upload y la exclusión de service-account*.json (REGLA 133).');
    }
  }

  // REGLA 134: Tipo de equipo en anomalías (Acta y Reporte), sin negrita, agrupación por equipo, extintor +20 años sin aviso de retimbrado, deduplicación en PDF y toast de descarga en esquina en Partes.tsx
  const pdfGenPath134 = path.join(__dirname, '..', 'src', 'pdfGenerator.ts');
  if (fs.existsSync(pdfGenPath134)) {
    const pdfContent134 = fs.readFileSync(pdfGenPath134, 'utf8');
    if (
      !pdfContent134.includes('const tipoPart = rawTipoTexto ?') ||
      !pdfContent134.includes('seenNorm') ||
      !pdfContent134.includes("lines.some(line => line.toLowerCase().includes('extintor caducado'))")
    ) {
      errors.push('CRÍTICO: pdfGenerator.ts debe mantener el tipo en EQUIPO Nº, supresión de retimbrado en extintor +20 años y deduplicación de anomalías (REGLA 134).');
    }
  }

  const pdfRepPath134 = path.join(__dirname, '..', 'src', 'pdfReporteAnomaliasGenerator.ts');
  if (fs.existsSync(pdfRepPath134)) {
    const pdfRepContent134 = fs.readFileSync(pdfRepPath134, 'utf8');
    if (
      !pdfRepContent134.includes('gruposPorEquipo') ||
      !pdfRepContent134.includes('EQUIPO Nº ') ||
      !pdfRepContent134.includes("lista.some(a => a.toLowerCase().includes('extintor caducado'))")
    ) {
      errors.push('CRÍTICO: pdfReporteAnomaliasGenerator.ts debe mantener EQUIPO Nº + tipo, agrupación por equipo y supresión de retimbrado en extintor +20 años (REGLA 134).');
    }
  }

  const rcPath134 = path.join(__dirname, '..', 'src', 'RevisionChecklist.tsx');
  if (fs.existsSync(rcPath134)) {
    const rcContent134 = fs.readFileSync(rcPath134, 'utf8');
    if (!rcContent134.includes('!caducado20 && retimbre5')) {
      errors.push('CRÍTICO: RevisionChecklist.tsx debe mantener !caducado20 && retimbre5 para no mostrar retimbrado obligatorio en extintores de +20 años (REGLA 134).');
    }
  }

  const partesPath134 = path.join(__dirname, '..', 'src', 'Partes.tsx');
  if (fs.existsSync(partesPath134)) {
    const partesContent134 = fs.readFileSync(partesPath134, 'utf8');
    if (!partesContent134.includes('fixed bottom-6 right-6 z-[200]')) {
      errors.push('CRÍTICO: Partes.tsx debe mantener el aviso compacto de descarga de PDFs en esquina inferior derecha (REGLA 134).');
    }
  }

  // REGLA 135: Módulos Proveedores (Gestión), Compras y Gastos (Documentos) y Análisis Financiero (Análisis)
  const fbPath135 = path.join(__dirname, '..', 'src', 'firebase.tsx');
  if (fs.existsSync(fbPath135)) {
    const fbContent135 = fs.readFileSync(fbPath135, 'utf8');
    if (
      !fbContent135.includes('subscribeProveedores') ||
      !fbContent135.includes('subscribeCompras')
    ) {
      errors.push('CRÍTICO: firebase.tsx debe mantener las suscripciones y CRUD de proveedores y compras (REGLA 135).');
    }
  }

  const provPath135 = path.join(__dirname, '..', 'src', 'Proveedores.tsx');
  const compPath135 = path.join(__dirname, '..', 'src', 'Compras.tsx');
  const afPath135 = path.join(__dirname, '..', 'src', 'AnalisisFinanciero.tsx');
  if (!fs.existsSync(provPath135) || !fs.existsSync(compPath135) || !fs.existsSync(afPath135)) {
    errors.push('CRÍTICO: Faltan src/Proveedores.tsx, src/Compras.tsx o src/AnalisisFinanciero.tsx (REGLA 135).');
  } else {
    const provContent135 = fs.readFileSync(provPath135, 'utf8');
    const compContent135 = fs.readFileSync(compPath135, 'utf8');
    const afContent135 = fs.readFileSync(afPath135, 'utf8');
    if (
      !provContent135.includes('PROV.') ||
      !provContent135.includes('toUpperCase()') ||
      !provContent135.includes('accionesModalItem')
    ) {
      errors.push('CRÍTICO: Proveedores.tsx debe mantener referencia PROV.XXXXX, nombre en mayúsculas y modal al tocar línea (REGLA 135).');
    }
    if (
      !compContent135.includes('Compras y Gastos') ||
      !compContent135.includes('resolveProveedor') ||
      !compContent135.includes('accionesModalItem')
    ) {
      errors.push('CRÍTICO: Compras.tsx debe mantener Compras y Gastos, datos de proveedor en fila y modal al tocar línea (REGLA 135).');
    }
    if (
      !afContent135.includes('subscribeFacturas') ||
      !afContent135.includes('subscribeCompras')
    ) {
      errors.push('CRÍTICO: AnalisisFinanciero.tsx debe mantener la comparativa en tiempo real de Facturas y Compras (REGLA 135).');
    }
  }

  const sbPath135 = path.join(__dirname, '..', 'src', 'components', 'Sidebar.tsx');
  if (fs.existsSync(sbPath135)) {
    const sbContent135 = fs.readFileSync(sbPath135, 'utf8');
    if (
      !sbContent135.includes("path: '/proveedores'") ||
      !sbContent135.includes("title: 'Compras y Gastos'") ||
      !sbContent135.includes("path: '/analisis-financiero'")
    ) {
      errors.push('CRÍTICO: Sidebar.tsx debe mantener los menús Proveedores (Gestión), Compras y Gastos (Documentos) y Análisis Financiero (REGLA 135).');
    }
  }

  // REGLA 136: Guardar y seguir editando en Presupuestos, importes en negro en PDF Presupuesto, proximidad en Observaciones (Extintores y BIEs) y Albarán Sin Valorar/Valorado en Partes y correo
  const presPath136 = path.join(__dirname, '..', 'src', 'Presupuestos.tsx');
  if (fs.existsSync(presPath136)) {
    const presContent136 = fs.readFileSync(presPath136, 'utf8');
    if (!presContent136.includes('Guardar y seguir editando') || !presContent136.includes('savedContinueNotice')) {
      errors.push('CRÍTICO: Presupuestos.tsx debe mantener el botón "Guardar y seguir editando" y savedContinueNotice (REGLA 136).');
    }
  }

  const pdfPath136 = path.join(__dirname, '..', 'src', 'pdfGenerator.ts');
  if (fs.existsSync(pdfPath136)) {
    const pdfContent136 = fs.readFileSync(pdfPath136, 'utf8');
    if (
      !pdfContent136.includes("textColor: [0, 0, 0], fontStyle: 'normal'") ||
      !pdfContent136.includes("!lLow.includes('se aproxima caducidad')") ||
      !pdfContent136.includes('hadLegacyProximity')
    ) {
      errors.push('CRÍTICO: pdfGenerator.ts debe mantener los importes en negro sin negrita en presupuestos y los avisos de proximidad en observaciones azules (REGLA 136).');
    }
  }

  const rcPath136 = path.join(__dirname, '..', 'src', 'RevisionChecklist.tsx');
  if (fs.existsSync(rcPath136)) {
    const rcContent136 = fs.readFileSync(rcPath136, 'utf8');
    if (!rcContent136.includes('if (isExtintor || isBie)')) {
      errors.push('CRÍTICO: RevisionChecklist.tsx debe mantener la evaluación de proximidad en observaciones para Extintores y BIEs (REGLA 136).');
    }
  }

  const fbPath136 = path.join(__dirname, '..', 'src', 'firebase.tsx');
  if (fs.existsSync(fbPath136)) {
    const fbContent136 = fs.readFileSync(fbPath136, 'utf8');
    if (!fbContent136.includes('esAlbaranSinValorar') || !fbContent136.includes('Ha finalizado un trabajo generando un albarán tipo:')) {
      errors.push('CRÍTICO: firebase.tsx debe mantener el envío por correo del albarán unificado con el resumen de tipo, cliente y empresa mantenedora.');
    }
  }

  const partesPath136 = path.join(__dirname, '..', 'src', 'Partes.tsx');
  if (fs.existsSync(partesPath136)) {
    const partesContent136 = fs.readFileSync(partesPath136, 'utf8');
    if (!partesContent136.includes('albaranSinValorar') || !partesContent136.includes('albaranValorado')) {
      errors.push('CRÍTICO: Partes.tsx debe mantener las opciones separadas Albarán Sin Valorar y Albarán Valorado (REGLA 136).');
    }
  }

  // REGLA 137: Sistemas Instalados en Editar Centro, Albarán Valorado ABANFOC (Albaran_valorado_), estado "Descargado y enviado fuera de Salamandra" + recordatorio, y Contrato en 2 hojas con INVENTARIO DE SISTEMAS Y CUOTAS
  const centrosPath137 = path.join(__dirname, '..', 'src', 'Centros.tsx');
  if (fs.existsSync(centrosPath137)) {
    const centrosContent137 = fs.readFileSync(centrosPath137, 'utf8');
    if (
      !centrosContent137.includes("view === 'form' ? (form._docId || form.id) : ''") ||
      !centrosContent137.includes('getEquiposInstalados(docIdCentroContrato, s.id)')
    ) {
      errors.push('CRÍTICO: Centros.tsx debe mantener la suscripción de sistemas en edición y carga de equipos para contrato (REGLA 137).');
    }
  }

  const partesPath137 = path.join(__dirname, '..', 'src', 'Partes.tsx');
  if (fs.existsSync(partesPath137)) {
    const partesContent137 = fs.readFileSync(partesPath137, 'utf8');
    if (!partesContent137.includes('obtenerEmpresaAvanfoc(empresasLocal)')) {
      errors.push('CRÍTICO: Partes.tsx debe mantener obtenerEmpresaAvanfoc para el Albarán Valorado (REGLA 137).');
    }
  }

  const pdfGenPath137 = path.join(__dirname, '..', 'src', 'pdfGenerator.ts');
  if (fs.existsSync(pdfGenPath137)) {
    const pdfGenContent137 = fs.readFileSync(pdfGenPath137, 'utf8');
    if (!pdfGenContent137.includes("'Albaran_valorado'")) {
      errors.push('CRÍTICO: pdfGenerator.ts debe mantener el nombre de archivo Albaran_valorado para albaranes valorados (REGLA 137).');
    }
  }

  const presPath137 = path.join(__dirname, '..', 'src', 'Presupuestos.tsx');
  if (fs.existsSync(presPath137)) {
    const presContent137 = fs.readFileSync(presPath137, 'utf8');
    if (
      !presContent137.includes('Descargado y enviado fuera de Salamandra') ||
      !presContent137.includes('confirmCloseAcciones') ||
      !presContent137.includes('max-w-4xl lg:max-w-5xl')
    ) {
      errors.push('CRÍTICO: Presupuestos.tsx debe mantener el estado "Descargado y enviado fuera de Salamandra", modal ensanchado y recordatorio al cerrar (REGLA 137).');
    }
  }

  const contratoPath137 = path.join(__dirname, '..', 'src', 'pdfContratoGenerator.ts');
  if (fs.existsSync(contratoPath137)) {
    const contratoContent137 = fs.readFileSync(contratoPath137, 'utf8');
    if (
      !contratoContent137.includes('INVENTARIO DE SISTEMAS Y CUOTAS') ||
      !contratoContent137.includes('dibujarCabeceraContrato') ||
      !contratoContent137.includes('dibujarFirmasContrato') ||
      !contratoContent137.includes('colCenter')
    ) {
      errors.push('CRÍTICO: pdfContratoGenerator.ts debe mantener la hoja anexa INVENTARIO DE SISTEMAS Y CUOTAS, cabeceras/firmas en ambas hojas y columnas centradas (REGLA 137).');
    }
  }

  // REGLA 138: Sistema SEÑALIZACIÓN completo (componente, RevisionChecklist, constants, PDF horizontal 269mm verde/rojo) y título de anomalías con sistema en negrita cursiva
  const senalPath138 = path.join(__dirname, '..', 'src', 'components', 'RevisionSistemas', 'SistemaSenalizacion.tsx');
  if (!fs.existsSync(senalPath138)) {
    errors.push('CRÍTICO: Falta src/components/RevisionSistemas/SistemaSenalizacion.tsx (REGLA 138).');
  } else {
    const senalContent138 = fs.readFileSync(senalPath138, 'utf8');
    if (
      !senalContent138.includes('Anomalías del equipo:') ||
      !senalContent138.includes('Observaciones del equipo:') ||
      !senalContent138.includes('BotonGuardarEquipo')
    ) {
      errors.push('CRÍTICO: SistemaSenalizacion.tsx debe mantener los cuadros independientes y BotonGuardarEquipo (REGLA 138).');
    }
  }

  const constPath138 = path.join(__dirname, '..', 'src', 'constants.ts');
  if (fs.existsSync(constPath138)) {
    const constContent138 = fs.readFileSync(constPath138, 'utf8');
    if (!constContent138.includes('SISTEMA SEÑALIZACIÓN')) {
      errors.push('CRÍTICO: constants.ts debe mantener SISTEMA SEÑALIZACIÓN en FAMILIAS_SISTEMAS_EXISTENTES (REGLA 138).');
    }
  }

  const rcPath138 = path.join(__dirname, '..', 'src', 'RevisionChecklist.tsx');
  if (fs.existsSync(rcPath138)) {
    const rcContent138 = fs.readFileSync(rcPath138, 'utf8');
    if (!rcContent138.includes('SistemaSenalizacion') || !rcContent138.includes('isSenalizacion')) {
      errors.push('CRÍTICO: RevisionChecklist.tsx debe mantener la integración de SistemaSenalizacion (REGLA 138).');
    }
  }

  const pdfPath138 = path.join(__dirname, '..', 'src', 'pdfGenerator.ts');
  if (fs.existsSync(pdfPath138)) {
    const pdfContent138 = fs.readFileSync(pdfPath138, 'utf8');
    if (
      !pdfContent138.includes('esSenalizacion') ||
      !pdfContent138.includes('senalizacionTodosItems') ||
      !pdfContent138.includes("a.includes('senaliz') && b.includes('senaliz')") ||
      !pdfContent138.includes('bolditalic')
    ) {
      errors.push('CRÍTICO: pdfGenerator.ts debe mantener la tabla horizontal de SEÑALIZACIÓN (269mm, verde/rojo) y el título de anomalías con sistema en bolditalic (REGLA 138).');
    }
  }

  // REGLA 139: Notas con Alarmas (Hoy + Modal aviso) y Secciones por zonas con editor de planos CAD PCI (solo Presupuestos)
  const fbPath139 = path.join(__dirname, '..', 'src', 'firebase.tsx');
  if (fs.existsSync(fbPath139)) {
    const fbContent139 = fs.readFileSync(fbPath139, 'utf8');
    if (
      !fbContent139.includes('NotaSeccionItem') ||
      !fbContent139.includes('NotaPlanoElemento') ||
      !fbContent139.includes('alarmaActiva') ||
      !fbContent139.includes('alarmaFecha') ||
      !fbContent139.includes('empresaMantenedora') ||
      !fbContent139.includes("'sprinkler'") ||
      !fbContent139.includes("'escalera'") ||
      !fbContent139.includes('planoSymbolSize')
    ) {
      errors.push('CRÍTICO: firebase.tsx debe mantener NotaSeccionItem, NotaPlanoElemento, campos de alarma, cajetín y símbolos PCI (REGLA 139).');
    }
  }

  const notasPath139 = path.join(__dirname, '..', 'src', 'Notas.tsx');
  if (fs.existsSync(notasPath139)) {
    const notasContent139 = fs.readFileSync(notasPath139, 'utf8');
    if (
      !notasContent139.includes('Activar alarma') ||
      !notasContent139.includes('NotaSeccionesEditor') ||
      !notasContent139.includes('modalVerNota.secciones') ||
      !notasContent139.includes("formCategoria === 'Presupuestos'") ||
      !notasContent139.includes('handleDescargarNotaPDF') ||
      !notasContent139.includes('handleImprimirNota') ||
      !notasContent139.includes('exportarDataUrlConCajetin')
    ) {
      errors.push('CRÍTICO: Notas.tsx debe mantener Activar alarma, NotaSeccionesEditor solo en Presupuestos, PDF, impresión y cajetín (REGLA 139).');
    }
  }

  const editorPath139 = path.join(__dirname, '..', 'src', 'components', 'NotaSeccionesEditor.tsx');
  if (!fs.existsSync(editorPath139)) {
    errors.push('CRÍTICO: Falta src/components/NotaSeccionesEditor.tsx (REGLA 139).');
  } else {
    const edContent139 = fs.readFileSync(editorPath139, 'utf8');
    if (
      !edContent139.includes('Mover / Editar') ||
      !edContent139.includes('Añadir zona / plano') ||
      !edContent139.includes('Línea continua') ||
      !edContent139.includes('Línea discontinua') ||
      !edContent139.includes('Escalera') ||
      !edContent139.includes('Puerta RF') ||
      !edContent139.includes('Centralita') ||
      !edContent139.includes('Pulsador') ||
      !edContent139.includes('Sirena') ||
      !edContent139.includes('Barrera lineal') ||
      !edContent139.includes('Depósito') ||
      !edContent139.includes('Grupo presión') ||
      !edContent139.includes('Sprinkler') ||
      !edContent139.includes('BIE 25') ||
      !edContent139.includes('ABC 6') ||
      !edContent139.includes('composarCanvasConCajetin') ||
      !edContent139.includes('handleChangeSymbolSize') ||
      !edContent139.includes('Pequeño') ||
      !edContent139.includes('Volver a la nota') ||
      !edContent139.includes('¿Borrar todo el plano?') ||
      !edContent139.includes('#dc2626')
    ) {
      errors.push('CRÍTICO: NotaSeccionesEditor.tsx debe mantener herramientas, símbolos PCI rojos, cajetín, pantalla completa y confirmación de borrado (REGLA 139).');
    }
  }

  const appPath139 = path.join(__dirname, '..', 'src', 'App.tsx');
  if (fs.existsSync(appPath139)) {
    const appContent139 = fs.readFileSync(appPath139, 'utf8');
    if (!appContent139.includes('AlarmaNotasModal') || !appContent139.includes('subscribeNotasBloc')) {
      errors.push('CRÍTICO: App.tsx debe mantener AlarmaNotasModal y las notas con alarma en Hoy (REGLA 139).');
    }
  }

  // REGLA 140: Blindaje de auto-numeración correlativa entre secciones, Etiqueta (FF/UT/PH/Señal), Barrera B+E, rotación, y Reporte de Sistemas y Equipos con und. y #
  if (fs.existsSync(editorPath139)) {
    const edContent140 = fs.readFileSync(editorPath139, 'utf8');
    if (
      !edContent140.includes('buildReporteEquiposPorSecciones') ||
      !edContent140.includes('formatCodigoEquipo') ||
      !edContent140.includes('isEquipoNumerado') ||
      !edContent140.includes('prevSectionsElementos') ||
      !edContent140.includes("'barrera-espejo'") ||
      !edContent140.includes('handleRotateSelected') ||
      !edContent140.includes('drawMultiLineSymbolFooter') ||
      !edContent140.includes('formatMonthYear') ||
      !edContent140.includes('ESTADOS_SENAL') ||
      !edContent140.includes('estadoSenal') ||
      !edContent140.includes('Reporte de Sistemas y Equipos') ||
      !edContent140.includes('und.') ||
      !edContent140.includes('#${numStr}')
    ) {
      errors.push('CRÍTICO: NotaSeccionesEditor.tsx debe mantener numeración correlativa entre secciones, barrera B+E redimensionable, rotación, panel Etiqueta (FF/UT/PH/Señal) y Reporte de Sistemas y Equipos con und. y # (REGLA 140).');
    }
  }

  if (fs.existsSync(notasPath139)) {
    const notasContent140 = fs.readFileSync(notasPath139, 'utf8');
    if (
      !notasContent140.includes('buildReporteEquiposPorSecciones') ||
      !notasContent140.includes('handleDescargarReporteEquiposPDF') ||
      !notasContent140.includes('Reporte de Sistemas y Equipos') ||
      !notasContent140.includes('RECUENTO TOTAL GLOBAL') ||
      !notasContent140.includes('und.') ||
      !notasContent140.includes('Recordatorio con Alarma') ||
      !notasContent140.includes('ejecutarGuardadoNota')
    ) {
      errors.push('CRÍTICO: Notas.tsx debe mantener el Recordatorio con Alarma destacado arriba, guardado inline y el Reporte de Sistemas y Equipos en modal y PDF con und. (REGLA 140).');
    }
  }

  const fbPath140 = path.join(__dirname, '..', 'src', 'firebase.tsx');
  if (fs.existsSync(fbPath140)) {
    const fbContent140 = fs.readFileSync(fbPath140, 'utf8');
    if (
      !fbContent140.includes("'barrera-espejo'") ||
      !fbContent140.includes('estadoSenal?: string') ||
      !fbContent140.includes('numero?: number') ||
      !fbContent140.includes('labelPos?:') ||
      !fbContent140.includes('rotation?: number')
    ) {
      errors.push('CRÍTICO: firebase.tsx debe mantener los campos de plano (barrera-espejo, numero, estadoSenal, labelPos, rotation) (REGLA 140).');
    }
  }

  // REGLA 141: Blindaje de nomenclatura Zonas (Zona 1, Zona 2...), casilla ZONA en cajetín, y botones Descargar PDF / Descargar imagen en el editor
  if (fs.existsSync(editorPath139)) {
    const edContent141 = fs.readFileSync(editorPath139, 'utf8');
    if (
      !edContent141.includes("'ZONA'") ||
      !edContent141.includes("'CENTRO'") ||
      !edContent141.includes('Zonas y planos') ||
      !edContent141.includes('Añadir zona / plano') ||
      !edContent141.includes('Zona {idx + 1}') ||
      !edContent141.includes('Descargar imagen') ||
      !edContent141.includes('onDescargarNotaPdf')
    ) {
      errors.push('CRÍTICO: NotaSeccionesEditor.tsx debe mantener la casilla ZONA en el cajetín, nomenclatura Zona X, y botones Descargar PDF / Descargar imagen (REGLA 141).');
    }
  }

  if (fs.existsSync(notasPath139)) {
    const notasContent141 = fs.readFileSync(notasPath139, 'utf8');
    if (
      !notasContent141.includes('REPORTE DE ELEMENTOS POR ZONAS') ||
      !notasContent141.includes('Reporte de Elementos por Zonas') ||
      !notasContent141.includes('Zonas y planos') ||
      !notasContent141.includes('onDescargarNotaPdf')
    ) {
      errors.push('CRÍTICO: Notas.tsx debe mantener la nomenclatura Zonas y el botón Descargar PDF en el editor (REGLA 141).');
    }
  }

  // REGLA 142: Blindaje de contadores en filtro de Partes.tsx, Puerta corredera RF, presets RF 60/90/120, MonthYearSelect (MM/AAAA) y panel compacto unificado en NotaSeccionesEditor.tsx
  const partesPath142 = path.join(__dirname, '..', 'src', 'Partes.tsx');
  if (fs.existsSync(partesPath142)) {
    const partesContent142 = fs.readFileSync(partesPath142, 'utf8');
    if (
      !partesContent142.includes('countsPorEstado') ||
      !partesContent142.includes('( {selectedOption.count} )') ||
      !partesContent142.includes('( {op.count} )')
    ) {
      errors.push('CRÍTICO: Partes.tsx debe mantener los contadores por estado en el filtro con el mismo formato que PartesTrabajoOperaciones (REGLA 142).');
    }
  }

  if (fs.existsSync(editorPath139)) {
    const edContent142 = fs.readFileSync(editorPath139, 'utf8');
    if (
      !edContent142.includes("'puerta-corredera'") ||
      !edContent142.includes('drawPuertaCorrederaSymbol') ||
      !edContent142.includes('PUERTA_RF_PRESETS') ||
      !edContent142.includes("'RF 60'") ||
      !edContent142.includes('MonthYearSelect') ||
      !edContent142.includes('Movimiento icono') ||
      !edContent142.includes('Posición etiqueta') ||
      !edContent142.includes('handleRecolorSelected') ||
      !edContent142.includes('handleRedo')
    ) {
      errors.push('CRÍTICO: NotaSeccionesEditor.tsx debe mantener Puerta corredera RF, presets RF 60/90/120, MonthYearSelect, paleta unificada, Rehacer y encabezados Movimiento icono / Posición etiqueta (REGLA 142).');
    }
  }

  const fbPath142 = path.join(__dirname, '..', 'src', 'firebase.tsx');
  if (fs.existsSync(fbPath142)) {
    const fbContent142 = fs.readFileSync(fbPath142, 'utf8');
    if (!fbContent142.includes("'puerta-corredera'")) {
      errors.push('CRÍTICO: firebase.tsx debe mantener puerta-corredera en NotaPlanoElemento (REGLA 142).');
    }
    if (!fbContent142.includes("'polygon'") || !fbContent142.includes('subscribeVacacionesSolicitudes')) {
      errors.push('CRÍTICO: firebase.tsx debe mantener polygon en NotaPlanoElemento y subscribeVacacionesSolicitudes (REGLA 143).');
    }
  }

  // REGLA 143: Blindaje de Polígono 90°, Puerta sin numerar, Puertas RF correlativas, Leyenda vertical PDF, Nitidez 2x, Aplicar verde 3s y 3 Calendarios unificados
  if (fs.existsSync(editorPath139)) {
    const edContent143 = fs.readFileSync(editorPath139, 'utf8');
    if (
      !edContent143.includes("'polygon'") ||
      !edContent143.includes('polygonOrtho') ||
      !edContent143.includes('getEquipoGrupoKey') ||
      !edContent143.includes('ExtintorIcon') ||
      !edContent143.includes('dibujarLeyendaEnCanvas') ||
      !edContent143.includes('renderPlanoConCajetinHiRes') ||
      !edContent143.includes('appliedFeedback')
    ) {
      errors.push('CRÍTICO: NotaSeccionesEditor.tsx debe mantener Área/Polígono, getEquipoGrupoKey, ExtintorIcon, dibujarLeyendaEnCanvas, renderPlanoConCajetinHiRes y appliedFeedback (REGLA 143).');
    }
  }
  const notasPath143 = path.join(__dirname, '..', 'src', 'Notas.tsx');
  if (fs.existsSync(notasPath143)) {
    const notasContent143 = fs.readFileSync(notasPath143, 'utf8');
    if (!notasContent143.includes('renderPlanoConCajetinHiRes') || notasContent143.includes("doc.text('MOTIVO / QUÉ HAY QUE HACER:'")) {
      errors.push('CRÍTICO: Notas.tsx debe usar renderPlanoConCajetinHiRes y omitir la etiqueta MOTIVO / QUÉ HAY QUE HACER: en el PDF (REGLA 143).');
    }
  }
  const calPath143 = path.join(__dirname, '..', 'src', 'Calendario.tsx');
  const calLabPath143 = path.join(__dirname, '..', 'src', 'components', 'CalendarioLaboral.tsx');
  const calVacPath143 = path.join(__dirname, '..', 'src', 'components', 'CalendarioVacaciones.tsx');
  if (!fs.existsSync(calLabPath143) || !fs.existsSync(calVacPath143)) {
    errors.push('CRÍTICO: Deben existir src/components/CalendarioLaboral.tsx y src/components/CalendarioVacaciones.tsx (REGLA 143).');
  } else {
    const labContent143 = fs.readFileSync(calLabPath143, 'utf8');
    const vacContent143 = fs.readFileSync(calVacPath143, 'utf8');
    if (fs.existsSync(sidebarPath)) {
      const sideContent143 = fs.readFileSync(sidebarPath, 'utf8');
      if (
        !sideContent143.includes('Calendario de Tareas') ||
        !sideContent143.includes('Calendario Laboral') ||
        !sideContent143.includes('Calendario Vacaciones') ||
        !sideContent143.includes('SombrillaIcon')
      ) {
        errors.push('CRÍTICO: Sidebar.tsx debe incluir los 3 submenús de Calendario y el icono SombrillaIcon en Vacaciones (REGLA 143).');
      }
    }
    if (!labContent143.includes('BARCELONA_FESTIVOS_OFICIALES') || !labContent143.includes('https://ajuntament.barcelona.cat/calendarifestius/es/') || !labContent143.includes('lg:grid-cols-4')) {
      errors.push('CRÍTICO: CalendarioLaboral.tsx debe incluir BARCELONA_FESTIVOS_OFICIALES, la URL oficial de Barcelona y el diseño 3x4 (lg:grid-cols-4) (REGLA 143).');
    }
    if (!vacContent143.includes('addVacacionSolicitud') || !vacContent143.includes('https://ajuntament.barcelona.cat/calendarifestius/es/') || !vacContent143.includes('min-h-[68px]')) {
      errors.push('CRÍTICO: CalendarioVacaciones.tsx debe incluir addVacacionSolicitud, la URL oficial de Barcelona y casillas compactas (min-h-[68px]) (REGLA 143).');
    }
  }

  // REGLA 144: Blindaje de Clientes Potenciales, conversión automática en Presupuestos y maquetación compacta/completa de PDF de Presupuestos
  const cliPotPath144 = path.join(__dirname, '..', 'src', 'ClientesPotenciales.tsx');
  if (!fs.existsSync(cliPotPath144)) {
    errors.push('CRÍTICO: Falta src/ClientesPotenciales.tsx (REGLA 144).');
  } else {
    const cliPotContent = fs.readFileSync(cliPotPath144, 'utf8');
    if (
      !cliPotContent.includes('Directorio de Clientes Potenciales') ||
      !cliPotContent.includes('subscribeClientesPotenciales') ||
      !cliPotContent.includes('addClientePotencial')
    ) {
      errors.push('CRÍTICO: ClientesPotenciales.tsx debe mantener la tabla y formulario idénticos a Clientes con persistencia en clientes_potenciales (REGLA 144).');
    }
  }
  if (fs.existsSync(sidebarPath)) {
    const sideContent144 = fs.readFileSync(sidebarPath, 'utf8');
    if (!sideContent144.includes('/clientes-potenciales') || !sideContent144.includes('Clientes potenciales')) {
      errors.push('CRÍTICO: Sidebar.tsx debe mantener el submenú Clientes potenciales debajo de Clientes (REGLA 144).');
    }
  }
  if (fs.existsSync(fbPath142)) {
    const fbContent144 = fs.readFileSync(fbPath142, 'utf8');
    if (!fbContent144.includes('clientes_potenciales') || !fbContent144.includes('promoverClientePotencialACliente')) {
      errors.push('CRÍTICO: firebase.tsx debe mantener clientes_potenciales y promoverClientePotencialACliente (REGLA 144).');
    }
  }
  if (fs.existsSync(presupuestosPath)) {
    const presContent144 = fs.readFileSync(presupuestosPath, 'utf8');
    if (!presContent144.includes('allClientesParaPresupuesto') || !presContent144.includes('promoverClientePotencialACliente')) {
      errors.push('CRÍTICO: Presupuestos.tsx debe incluir clientes potenciales en allClientesParaPresupuesto y promoverlos automáticamente al aceptar pedido (REGLA 144).');
    }
  }
  if (fs.existsSync(pdfGenPath)) {
    const pdfContent144 = fs.readFileSync(pdfGenPath, 'utf8');
    if (
      !pdfContent144.includes('CONFORME Y ACEPTACIÓN DEL CLIENTE') ||
      !pdfContent144.includes('blockStartY') ||
      !pdfContent144.includes('anchoredBlockY') ||
      !pdfContent144.includes('data.cell.styles.fontSize = 8;') ||
      pdfContent144.includes("'CAPÍTULO:'")
    ) {
      errors.push('CRÍTICO: pdfGenerator.ts debe mantener importes + Conforme anclados abajo (anchoredBlockY), altura de capítulos 8pt bold y sin la palabra CAPÍTULO: a la izquierda (REGLA 144).');
    }
  }
  const calVacPath144 = path.join(__dirname, '..', 'src', 'components', 'CalendarioVacaciones.tsx');
  if (fs.existsSync(calVacPath144)) {
    const calVacContent144 = fs.readFileSync(calVacPath144, 'utf8');
    if (!calVacContent144.includes('allSolicitudesAdmin') || !calVacContent144.includes('handleOpenEdit') || !calVacContent144.includes('confirmDeleteSol')) {
      errors.push('CRÍTICO: CalendarioVacaciones.tsx debe mantener la lista general de solicitudes y edición/eliminación exclusiva para Super Administrador (REGLA 144).');
    }
  }

  // REGLA 145: Blindaje de ajustes visuales Calendario Laboral, Portal Presupuesto (PDF rojo + firma en PDF + aviso correo abanfoc@abanfoc.es) y avisos de presupuestos firmados pendientes de pedido
  const portalPath145 = path.join(__dirname, '..', 'src', 'PortalPresupuesto.tsx');
  if (fs.existsSync(portalPath145)) {
    const portalContent145 = fs.readFileSync(portalPath145, 'utf8');
    if (
      !portalContent145.includes('Descargar presupuesto firmado') ||
      !portalContent145.includes('bg-red-600') ||
      !portalContent145.includes('firmaCliente: presupuesto.seguimiento?.firmado')
    ) {
      errors.push('CRÍTICO: PortalPresupuesto.tsx debe mantener el botón Descargar PDF en rojo, el botón Descargar presupuesto firmado y el envío de firmaCliente al PDF (REGLA 145).');
    }
  }
  if (fs.existsSync(pdfGenPath)) {
    const pdfContent145 = fs.readFileSync(pdfGenPath, 'utf8');
    if (!pdfContent145.includes('presupuesto.firmaCliente') || !pdfContent145.includes('optimizarImagenParaPDF(firmaCli.firmaBase64, 600, 0.7, true)')) {
      errors.push('CRÍTICO: pdfGenerator.ts debe insertar firmaCliente optimizada en el recuadro CONFORME Y ACEPTACIÓN DEL CLIENTE (REGLA 145).');
    }
  }
  if (fs.existsSync(presupuestosPath)) {
    const presContent145 = fs.readFileSync(presupuestosPath, 'utf8');
    if (
      !presContent145.includes('firmadosSinPedido') ||
      !presContent145.includes('showFirmadosPendientesModal') ||
      !presContent145.includes('max-w-3xl') ||
      !presContent145.includes('firmaCliente: p.seguimiento?.firmado')
    ) {
      errors.push('CRÍTICO: Presupuestos.tsx debe mantener el aviso superior y modal ancha (max-w-3xl) para presupuestos firmados pendientes de pedido (REGLA 145).');
    }
  }
  if (fs.existsSync(fbPath142)) {
    const fbContent145 = fs.readFileSync(fbPath142, 'utf8');
    if (!fbContent145.includes("to: 'abanfoc@abanfoc.es'") || !fbContent145.includes('Presupuesto Aceptado y Firmado:')) {
      errors.push('CRÍTICO: firebase.tsx debe enviar notificación por correo a abanfoc@abanfoc.es al firmar un presupuesto en PortalPresupuesto (REGLA 145).');
    }
  }
  if (fs.existsSync(calLabPath143)) {
    const labContent145 = fs.readFileSync(calLabPath143, 'utf8');
    if (labContent145.includes('Trabajo extraordinario') || !labContent145.includes('max-w-[95%]') || !labContent145.includes('justify-center gap-x-10')) {
      errors.push('CRÍTICO: CalendarioLaboral.tsx debe mantener tamaño ~95% (max-w-[95%]), leyenda centrada (gap-x-10) y sin Trabajo extraordinario (REGLA 145).');
    }
    if (!labContent145.includes('hidden lg:inline-flex') || !labContent145.includes('flex md:hidden flex-nowrap')) {
      errors.push('CRÍTICO: CalendarioLaboral.tsx debe ocultar Imprimir en tablet/móvil (hidden lg:inline-flex) y mantener leyenda en una fila (REGLA 146).');
    }
  }

  // REGLA 146: Blindaje de Reporte de Anomalías (6 columnas + ubicación/tipo/fecha + móvil) y Tarjetas/Calendarios en DashboardTecnico
  const repAnomPath146 = path.join(__dirname, '..', 'src', 'pdfReporteAnomaliasGenerator.ts');
  if (!fs.existsSync(repAnomPath146)) {
    errors.push('CRÍTICO: Debe existir src/pdfReporteAnomaliasGenerator.ts (REGLA 146).');
  } else {
    const repContent146 = fs.readFileSync(repAnomPath146, 'utf8');
    if (
      !repContent146.includes('resolverChecklistItemsSistema') ||
      !repContent146.includes('obtenerUbicacionEquipo') ||
      !repContent146.includes('obtenerTipoEquipo') ||
      !repContent146.includes('obtenerUltimaFechaRevision') ||
      !repContent146.includes("['Nº', 'SISTEMA', 'EQUIPO', 'TIPO', 'UBICACIÓN', 'ANOMALÍA / DEFECTO DETECTADO']") ||
      !repContent146.includes('Observación:') ||
      !repContent146.includes('doc.setTextColor(0, 82, 204)')
    ) {
      errors.push('CRÍTICO: pdfReporteAnomaliasGenerator.ts debe mantener las 6 columnas, resolución completa de ubicación/tipo/fecha y observaciones en azul (REGLA 146).');
    }
  }
  const partesTecPath146 = path.join(__dirname, '..', 'src', 'PartesTecnico.tsx');
  if (fs.existsSync(partesTecPath146)) {
    const ptContent146 = fs.readFileSync(partesTecPath146, 'utf8');
    if (!ptContent146.includes('generarReporteAnomaliasPDF') || !ptContent146.includes('reporteAnomalias')) {
      errors.push('CRÍTICO: PartesTecnico.tsx debe mantener la descarga de Reporte de Anomalías en móvil/tablet (REGLA 146).');
    }
  }
  const dashTecPath146 = path.join(__dirname, '..', 'src', 'DashboardTecnico.tsx');
  if (fs.existsSync(dashTecPath146)) {
    const dtContent146 = fs.readFileSync(dashTecPath146, 'utf8');
    const reqIcons146 = [
      '/calendario-icon.jpg',
      '/catalogo-icon.jpg',
      '/partes-icon.jpg',
      '/partes-trabajo-icon.jpg',
      '/albaranes-icon.jpg',
      '/notas-icon.jpg',
      '/centros-icon.jpg',
      '/buzon-icon.jpg'
    ];
    if (
      !dtContent146.includes("title: 'Calendarios'") ||
      !dtContent146.includes('Calendario de tareas, laboral y vacaciones') ||
      !dtContent146.includes('Semana ${semanaActualCal}') ||
      !dtContent146.includes('Calendario Laboral') ||
      !dtContent146.includes('Calendario Vacaciones') ||
      !dtContent146.includes('bg-blue-600 text-white') ||
      reqIcons146.some((ic) => !dtContent146.includes(ic))
    ) {
      errors.push('CRÍTICO: DashboardTecnico.tsx debe mantener la tarjeta Calendarios, pestañas de 3 calendarios, botón volver azul y los iconos personalizados (REGLA 146).');
    }
  }

  // REGLA 147: Blindaje del menú HOY (Notificaciones en 1ª col roja con presupuestos firmados + parpadeo escalonado, Tareas 2ª, Facturación 3ª índigo, Stock 4ª, iconos Flat Long Shadow)
  if (fs.existsSync(appPath114)) {
    const appContent147 = fs.readFileSync(appPath114, 'utf8');
    const reqHoyIcons147 = ['/avisos-icon.jpg', '/calendario-icon.png', '/albaranes-icon.jpg', '/catalogo-icon.jpg'];
    if (
      !appContent147.includes('presupuestosList') ||
      !appContent147.includes('Presupuesto aceptado y firmado') ||
      !appContent147.includes('animationDelay: delayMs') ||
      !appContent147.includes('order-1 rounded-2xl bg-gradient-to-br from-red-50') ||
      !appContent147.includes('order-2 rounded-2xl bg-gradient-to-br from-sky-50') ||
      !appContent147.includes('order-3 rounded-2xl bg-gradient-to-br from-indigo-50') ||
      !appContent147.includes('order-4 rounded-2xl bg-gradient-to-br from-emerald-50') ||
      reqHoyIcons147.some((ic) => !appContent147.includes(ic))
    ) {
      errors.push('CRÍTICO: App.tsx debe mantener Notificaciones (1ª col roja con presupuestos firmados y parpadeo escalonado), Tareas (2ª), Facturación (3ª índigo), Stock (4ª) y sus iconos Flat Long Shadow (REGLA 147).');
    }
  }

  // REGLA 148: Blindaje de Vista Previa Albarán, Anulación de Cuotas en Albaranes, Papelera, Atrás en móvil, Planificación ON/OFF, Deduplicación Presupuestos y Planos (1 zona/hoja + cabecera + H: + m²/m³)
  const albPath148 = path.join(__dirname, '..', 'src', 'Albaranes.tsx');
  if (fs.existsSync(albPath148)) {
    const albContent148 = fs.readFileSync(albPath148, 'utf8');
    if (
      !albContent148.includes('generarAlbaranPDFView') ||
      !albContent148.includes('previewPdfModal') ||
      !albContent148.includes('prepararDatosAlbaranPDF') ||
      !albContent148.includes('Vista Previa del Albarán (PDF)') ||
      !albContent148.includes('max-w-2xl') ||
      !albContent148.includes('max-w-5xl h-[90vh]') ||
      !albContent148.includes('handleDeleteAlbaran((alb as any)._docId || alb.id)') ||
      albContent148.includes('obtenerCuotaFijaContrato')
    ) {
      errors.push('CRÍTICO: Albaranes.tsx debe mantener vista previa PDF, modal ancho (max-w-2xl), visor (max-w-5xl h-[90vh]), borrado por _docId || id y sin cuota fija (REGLA 148).');
    }
  }
  const revChkPath148 = path.join(__dirname, '..', 'src', 'RevisionChecklist.tsx');
  if (fs.existsSync(revChkPath148)) {
    const revContent148 = fs.readFileSync(revChkPath148, 'utf8');
    if (
      revContent148.includes('obtenerCuotaFijaContrato') ||
      !revContent148.includes('bg-blue-600 text-white') ||
      !revContent148.includes('<span>Atrás</span>')
    ) {
      errors.push('CRÍTICO: RevisionChecklist.tsx debe mantener el botón Atrás azul con flecha blanca y sin cuota fija en albaranes (REGLA 148).');
    }
  }
  if (fs.existsSync(pdfGenPath)) {
    const pdfContent148 = fs.readFileSync(pdfGenPath, 'utf8');
    if (
      !pdfContent148.includes('items.filter(item => !esLineaCuotaGen(item))') ||
      pdfContent148.includes('revisión sistemas contra incendios`')
    ) {
      errors.push('CRÍTICO: pdfGenerator.ts debe filtrar líneas de cuota en generarAlbaranPDF y no generar texto de cuota (REGLA 148).');
    }
  }
  if (fs.existsSync(partesTecPath146) && fs.existsSync(dashTecPath146)) {
    const pt148 = fs.readFileSync(partesTecPath146, 'utf8');
    const dt148 = fs.readFileSync(dashTecPath146, 'utf8');
    if (!pt148.includes("sessionStorage.setItem('tecnico_return_view', 'partes')") || !dt148.includes("sessionStorage.getItem('tecnico_return_view')")) {
      errors.push('CRÍTICO: PartesTecnico.tsx y DashboardTecnico.tsx deben restaurar la vista partes al volver desde un parte en móvil/tablet (REGLA 148).');
    }
  }
  const centrosPath148 = path.join(__dirname, '..', 'src', 'Centros.tsx');
  const planifPath148 = path.join(__dirname, '..', 'src', 'Planificacion.tsx');
  if (fs.existsSync(centrosPath148) && fs.existsSync(planifPath148)) {
    const cen148 = fs.readFileSync(centrosPath148, 'utf8');
    const plan148 = fs.readFileSync(planifPath148, 'utf8');
    if (
      !cen148.includes('planificacionActiva: false') ||
      !cen148.includes('if (planificacionOn)') ||
      !cen148.includes('<span>Planificación</span>') ||
      !plan148.includes('if (centro?.planificacionActiva === false) return null;')
    ) {
      errors.push('CRÍTICO: Centros.tsx y Planificacion.tsx deben mantener el interruptor Planificación ON/OFF (OFF por defecto en nuevos centros) (REGLA 148).');
    }
  }
  if (fs.existsSync(presupuestosPath)) {
    const pres148 = fs.readFileSync(presupuestosPath, 'utf8');
    if (!pres148.includes('const savedDocId = (saved as any)._docId;')) {
      errors.push('CRÍTICO: Presupuestos.tsx debe deduplicar al añadir un presupuesto nuevo con savedDocId (REGLA 148).');
    }
  }
  const notasPath148 = path.join(__dirname, '..', 'src', 'Notas.tsx');
  const notaEdPath148 = path.join(__dirname, '..', 'src', 'components', 'NotaSeccionesEditor.tsx');
  if (fs.existsSync(notasPath148) && fs.existsSync(notaEdPath148)) {
    const notas148 = fs.readFileSync(notasPath148, 'utf8');
    const ed148 = fs.readFileSync(notaEdPath148, 'utf8');
    if (
      !notas148.includes('drawCabeceraNotaPdf()') ||
      !ed148.includes('calcularSuperficieYVolumen') ||
      !ed148.includes('heightText') ||
      !ed148.includes('H:${heightTxt}') ||
      !ed148.includes("tool === 'measure' && el.tipo === 'text'")
    ) {
      errors.push('CRÍTICO: Notas.tsx y NotaSeccionesEditor.tsx deben mantener 1 zona/hoja con cabecera repetida, barra dividida Medida + H: movible y cálculo m²/m³ en Leyenda (REGLA 148).');
    }
  }

  // REGLA 149: Blindaje de Albaranes Unificados en Documentos / Albaranes
  const sidebarPath149 = path.join(__dirname, '..', 'src', 'components', 'Sidebar.tsx');
  const appPath149 = path.join(__dirname, '..', 'src', 'App.tsx');
  const albPath149 = path.join(__dirname, '..', 'src', 'Albaranes.tsx');
  const revPath149 = path.join(__dirname, '..', 'src', 'RevisionChecklist.tsx');
  const opPath149 = path.join(__dirname, '..', 'src', 'PartesTrabajoOperaciones.tsx');
  if (fs.existsSync(sidebarPath149)) {
    const sb149 = fs.readFileSync(sidebarPath149, 'utf8');
    if (sb149.includes('albaranes-revision') || sb149.includes('albaranes-trabajo') || !sb149.includes("title: 'Albaranes'")) {
      errors.push('CRÍTICO: Sidebar.tsx debe mantener un único menú Albaranes bajo Documentos y anular albaranes-revision y albaranes-trabajo (REGLA 149).');
    }
  }
  if (fs.existsSync(appPath149)) {
    const app149 = fs.readFileSync(appPath149, 'utf8');
    if (!app149.includes('tipoAlbaranFiltro="todos"')) {
      errors.push('CRÍTICO: App.tsx debe renderizar Albaranes con tipoAlbaranFiltro="todos" (REGLA 149).');
    }
  }
  if (fs.existsSync(albPath149)) {
    const alb149 = fs.readFileSync(albPath149, 'utf8');
    if (!alb149.includes('obtenerTipoTrabajoAlbaran') || !alb149.includes('albaranesUnificados') || !alb149.includes('filtroTipoTrabajo')) {
      errors.push('CRÍTICO: Albaranes.tsx debe mantener el listado unificado con filtro por tipo de trabajo y columna de empresa mantenedora (REGLA 149).');
    }
  }
  if (fs.existsSync(revPath149)) {
    const rev149 = fs.readFileSync(revPath149, 'utf8');
    if (!rev149.includes('albaranUnificado') || rev149.includes('albaranFacturacion')) {
      errors.push('CRÍTICO: RevisionChecklist.tsx debe generar un único albaranUnificado al finalizar la revisión (REGLA 149).');
    }
  }
  if (fs.existsSync(opPath149)) {
    const op149 = fs.readFileSync(opPath149, 'utf8');
    if (!op149.includes('albaranUnificado') || op149.includes('albaranFacturacion')) {
      errors.push('CRÍTICO: PartesTrabajoOperaciones.tsx debe generar un único albaranUnificado al finalizar el trabajo (REGLA 149).');
    }
  }

  // REGLA 150: Blindaje de Ventana Extra al Albarán al Finalizar Revisión (RevisionChecklist.tsx + Albaranes.tsx)
  if (fs.existsSync(revPath149) && fs.existsSync(albPath149)) {
    const rev150 = fs.readFileSync(revPath149, 'utf8');
    const alb150 = fs.readFileSync(albPath149, 'utf8');
    if (
      !rev150.includes('showPreguntaExtraAlbaranModal') ||
      !rev150.includes('showEditorExtraAlbaranModal') ||
      !rev150.includes('Has finalizado la revisión, ¿quieres añadir algo extra al albarán?') ||
      !rev150.includes('embeddedInitialForm={embeddedAlbaranInitialForm}') ||
      !alb150.includes('Finalizar Revisión y Guardar Albarán')
    ) {
      errors.push('CRÍTICO: RevisionChecklist.tsx y Albaranes.tsx deben mantener el modal de pregunta y apertura del formulario completo de Albarán con firma definitiva antes de finalizar (REGLA 150).');
    }
  }

  // REGLA 151: Blindaje de Coincidencia 1:1 de Albarán entre Correo, Menú Albaranes y Descarga de Revisión
  const partesPath151 = path.join(__dirname, '..', 'src', 'Partes.tsx');
  if (fs.existsSync(partesPath151)) {
    const p151 = fs.readFileSync(partesPath151, 'utf8');
    if (!p151.includes('itemsAlbaranGuardado') || !p151.includes('itemsSinValorar')) {
      errors.push('CRÍTICO: Partes.tsx debe recuperar itemsAlbaranGuardado (revisión + extras) al descargar el albarán de una revisión (REGLA 151).');
    }
  }
  if (fs.existsSync(albPath149)) {
    const alb151 = fs.readFileSync(albPath149, 'utf8');
    if (!alb151.includes('porOrigen') || !alb151.includes('onEmbeddedSubmitFinal')) {
      errors.push('CRÍTICO: Albaranes.tsx debe mantener la deduplicación por origen (porOrigen) y el envío definitivo embebido (onEmbeddedSubmitFinal) (REGLA 151).');
    }
  }

  // REGLA 152: Blindaje de Albarán en PartesTecnico, Botón Atrás Azul/Blanco e Iconos de Tablet
  const ptTecPath152 = path.join(__dirname, '..', 'src', 'PartesTecnico.tsx');
  if (fs.existsSync(ptTecPath152)) {
    const pt152 = fs.readFileSync(ptTecPath152, 'utf8');
    if (
      !pt152.includes('generarAlbaranPDF') ||
      !pt152.includes('pdfOptions.albaran') ||
      !pt152.includes('Albarán de Revisión') ||
      !pt152.includes('bg-blue-600 text-white')
    ) {
      errors.push('CRÍTICO: PartesTecnico.tsx debe incluir Albarán de Revisión en descarga PDF y botón Atrás en círculo azul con flecha blanca (REGLA 152).');
    }
  }
  const buzonPath152 = path.join(__dirname, '..', 'src', 'Buzon.tsx');
  const centrosPath152 = path.join(__dirname, '..', 'src', 'Centros.tsx');
  if (fs.existsSync(buzonPath152) && fs.existsSync(centrosPath152)) {
    const buz152 = fs.readFileSync(buzonPath152, 'utf8');
    const cen152 = fs.readFileSync(centrosPath152, 'utf8');
    if (!buz152.includes('bg-blue-600 text-white') || !cen152.includes('bg-blue-600 text-white')) {
      errors.push('CRÍTICO: Buzon.tsx y Centros.tsx deben mantener el botón Atrás con círculo azul y flecha blanca (REGLA 152).');
    }
  }

  // REGLA 153: Blindaje de PDF Presupuestos (Código+Foto, 7 cifras, salto de página), Vista Previa y Botones Inferiores
  const pdfPath153 = path.join(__dirname, '..', 'src', 'pdfGenerator.ts');
  if (fs.existsSync(pdfPath153)) {
    const pdf153 = fs.readFileSync(pdfPath153, 'utf8');
    if (
      !pdf153.includes("rowPageBreak: 'avoid'") ||
      !pdf153.includes('margin: { left: margen, right: margen, bottom: 24 }') ||
      !pdf153.includes('cellWidth: 21') ||
      !pdf153.includes('cellPadding = { top: 11.2, bottom: 1.8, left: 1, right: 1 }')
    ) {
      errors.push('CRÍTICO: pdfGenerator.ts debe mantener la columna única Código+Foto, Precio 21mm y rowPageBreak avoid + bottom 24 en presupuestos (REGLA 153).');
    }
  }
  const presPath153 = path.join(__dirname, '..', 'src', 'Presupuestos.tsx');
  if (fs.existsSync(presPath153)) {
    const pres153 = fs.readFileSync(presPath153, 'utf8');
    if (
      !pres153.includes('Vista Previa del Documento (PDF)') ||
      !pres153.includes('handleVistaPrevia') ||
      !pres153.includes('botonesLineas')
    ) {
      errors.push('CRÍTICO: Presupuestos.tsx debe mantener Vista Previa PDF en primer lugar, columna de estados y botonesLineas duplicados debajo (REGLA 153).');
    }
  }

  // REGLA 154: Blindaje de Identidad Visual (Salamandra negra/amarilla, favicon sin fondo y escudo navideño 10 dic - 10 ene)
  const publicDir154 = path.join(__dirname, '..', 'public');
  ['salamandra-negra.png', 'salamandra-negra-icon.png', 'salamandra-negra-favicon.png', 'escudo_navidad.png', 'logo_login_navidad.png'].forEach((img) => {
    if (!fs.existsSync(path.join(publicDir154, img))) {
      errors.push(`CRÍTICO: Falta el activo visual public/${img} (REGLA 154).`);
    }
  });
  const index154 = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  if (!index154.includes('/salamandra-negra-favicon.png') || !index154.includes('/salamandra-negra-icon.png')) {
    errors.push('CRÍTICO: index.html debe mantener el favicon /salamandra-negra-favicon.png y los Apple Touch Icons /salamandra-negra-icon.png (REGLA 154).');
  }
  const app154 = fs.readFileSync(path.join(__dirname, '..', 'src', 'App.tsx'), 'utf8');
  if (!app154.includes('esTemporadaNavidad') || !app154.includes('/logo_login_navidad.png') || !app154.includes('/salamandra-negra.png')) {
    errors.push('CRÍTICO: src/App.tsx debe mantener esTemporadaNavidad con /logo_login_navidad.png y /salamandra-negra.png (REGLA 154).');
  }
  if (fs.existsSync(sidebarPath)) {
    const sb154 = fs.readFileSync(sidebarPath, 'utf8');
    if (!sb154.includes('esTemporadaNavidad') || !sb154.includes('/escudo_navidad.png')) {
      errors.push('CRÍTICO: Sidebar.tsx debe mantener esTemporadaNavidad con /escudo_navidad.png en el escudo superior (REGLA 154).');
    }
  }

  // REGLA 155: Blindaje de Reordenación de Gestión (Clientes -> Centros -> Clientes potenciales -> Centros potenciales) y Promoción Conjunta
  const sidebar155 = fs.readFileSync(path.join(__dirname, '..', 'src', 'components', 'Sidebar.tsx'), 'utf8');
  const idxCli = sidebar155.indexOf("id: 'clientes'");
  const idxCen = sidebar155.indexOf("id: 'centros'");
  const idxCliPot = sidebar155.indexOf("id: 'clientes-potenciales'");
  const idxCenPot = sidebar155.indexOf("id: 'centros-potenciales'");
  if (!(idxCli !== -1 && idxCen > idxCli && idxCliPot > idxCen && idxCenPot > idxCliPot)) {
    errors.push('CRÍTICO: Sidebar.tsx debe mantener el orden Clientes -> Centros -> Clientes potenciales -> Centros potenciales (REGLA 155).');
  }
  if (!fs.existsSync(path.join(__dirname, '..', 'src', 'CentrosPotenciales.tsx')) || !app154.includes('/centros-potenciales')) {
    errors.push('CRÍTICO: Debe mantenerse CentrosPotenciales.tsx y la ruta /centros-potenciales en App.tsx (REGLA 155).');
  }
  const fb155 = fs.readFileSync(path.join(__dirname, '..', 'src', 'firebase.tsx'), 'utf8');
  if (!fb155.includes('subscribeCentrosPotenciales') || !fb155.includes('centroIdMap')) {
    errors.push('CRÍTICO: firebase.tsx debe mantener subscribeCentrosPotenciales y la promoción conjunta de centros potenciales en promoverClientePotencialACliente (REGLA 155).');
  }
  if (fs.existsSync(presPath153)) {
    const pres155 = fs.readFileSync(presPath153, 'utf8');
    if (!pres155.includes('subscribeCentrosPotenciales') || !pres155.includes('centroIdMap')) {
      errors.push('CRÍTICO: Presupuestos.tsx debe filtrar centrosPotenciales y aplicar centroIdMap al aprobar un presupuesto (REGLA 155).');
    }
    if (!pres155.includes('downloadingPdfRef') || !pres155.includes('if (downloadingPdfRef.current || pdfDownloadProgress?.active) return;')) {
      errors.push('CRÍTICO: Presupuestos.tsx debe mantener el bloqueo síncrono downloadingPdfRef para evitar doble descarga de PDF (REGLA 156).');
    }
    if (!pres155.includes('<th className="px-4 py-3 text-left">Cliente / Centro</th>') || !pres155.includes('text-sm font-bold text-zinc-800">{p.nombreCliente')) {
      errors.push('CRÍTICO: Presupuestos.tsx debe mantener la columna Cliente / Centro (cliente en negrita y centro debajo) y la columna Título (REGLA 157).');
    }
  }

  // REGLA 157: Códigos consecutivos al promover potenciales, paginación en Proveedores y apertura por fila en Pedidos
  if (!fb155.includes('CLI ${nextCliNumStr}') || !fb155.includes('CEN ${nextCliNumStr}-${centerNum}-(${customPart})')) {
    errors.push('CRÍTICO: firebase.tsx debe generar códigos consecutivos CLI XXXX y CEN XXXX-XX-(XXXX) al promover clientes y centros potenciales (REGLA 157).');
  }
  const provPath157 = path.join(__dirname, '..', 'src', 'Proveedores.tsx');
  if (fs.existsSync(provPath157)) {
    const prov157 = fs.readFileSync(provPath157, 'utf8');
    if (!prov157.includes('limiteProveedores') || !prov157.includes('proveedoresAMostrar')) {
      errors.push('CRÍTICO: Proveedores.tsx debe mantener la paginación inicial de 10 elementos y selector Mostrar (REGLA 157).');
    }
  }
  const pedPath157 = path.join(__dirname, '..', 'src', 'Pedidos.tsx');
  if (fs.existsSync(pedPath157)) {
    const ped157 = fs.readFileSync(pedPath157, 'utf8');
    if (ped157.includes('Wand2') || !ped157.includes('HandOptionsIcon') || !ped157.includes('onClick={() => setAccionesModalItem(ped)}')) {
      errors.push('CRÍTICO: Pedidos.tsx debe abrir acciones al pulsar cualquier parte de la fila con HandOptionsIcon y sin columna Wand2 (REGLA 157).');
    }
    if (!ped157.includes('Cliente / Centro') || !ped157.includes('Tipo de pedido')) {
      errors.push('CRÍTICO: Pedidos.tsx debe mantener las columnas Cliente / Centro, Tipo de pedido y Título (REGLA 158).');
    }
  }

  // REGLA 158: Albarán PDF limpio, Tarjeta 4 líneas en Reporte Anomalías, Buscador tolerante Catálogo y vistas Cliente / Centro
  if (fs.existsSync(pdfGenPath)) {
    const pdf158 = fs.readFileSync(pdfGenPath, 'utf8');
    if (!pdf158.includes('const tituloLimpio = (titulo ||')) {
      errors.push('CRÍTICO: pdfGenerator.ts debe limpiar (SIN VALORAR)/(VALORADO) del subtítulo del albarán (REGLA 158).');
    }
  }
  if (fs.existsSync(repAnomPath146)) {
    const rep158 = fs.readFileSync(repAnomPath146, 'utf8');
    if (!rep158.includes('EMPRESA MANTENEDORA:') || !rep158.includes('TÉCNICO ASIGNADO:')) {
      errors.push('CRÍTICO: pdfReporteAnomaliasGenerator.ts debe mantener la tarjeta de 4 líneas con FECHA, EMPRESA MANTENEDORA y TÉCNICO ASIGNADO en línea 1 (REGLA 158).');
    }
  }
  const catPath158 = path.join(__dirname, '..', 'src', 'Catalogo.tsx');
  if (fs.existsSync(catPath158)) {
    const cat158 = fs.readFileSync(catPath158, 'utf8');
    if (!cat158.includes('normalizarTexto') || !cat158.includes('distanciaEdicion')) {
      errors.push('CRÍTICO: Catalogo.tsx debe mantener el buscador tolerante sin tildes y con distanciaEdicion (REGLA 158).');
    }
  }
  if (fs.existsSync(albPath148)) {
    const alb158 = fs.readFileSync(albPath148, 'utf8');
    if (!alb158.includes('Empresa mantenedora') || !alb158.includes('Cliente / Centro')) {
      errors.push('CRÍTICO: Albaranes.tsx debe mantener las columnas Empresa mantenedora y Cliente / Centro (REGLA 158).');
    }
  }
  const facPath158 = path.join(__dirname, '..', 'src', 'Facturas.tsx');
  if (fs.existsSync(facPath158)) {
    const fac158 = fs.readFileSync(facPath158, 'utf8');
    if (!fac158.includes('Cliente / Centro') || fac158.includes('MapPin')) {
      errors.push('CRÍTICO: Facturas.tsx debe mantener Cliente / Centro y Título sin el import sin usar MapPin (REGLA 158).');
    }
  }
  if (fs.existsSync(partesPath)) {
    const pt158 = fs.readFileSync(partesPath, 'utf8');
    if (!pt158.includes('Cliente / Centro') || !pt158.includes('Información del parte')) {
      errors.push('CRÍTICO: Partes.tsx debe mantener las columnas Cliente / Centro e Información del parte (REGLA 158).');
    }
  }
  if (fs.existsSync(certsPath)) {
    const crt158 = fs.readFileSync(certsPath, 'utf8');
    if (!crt158.includes('Tipo de Certificado') || !crt158.includes('Cliente / Centro')) {
      errors.push('CRÍTICO: Certificados.tsx debe mantener las columnas Tipo de Certificado y Cliente / Centro (REGLA 158).');
    }
  }

  // REGLA 159: Aviso visual de entrada/salida del día en Fichaje Rápido (App.tsx)
  if (
    !app154.includes('subscribeRegistroHorario') ||
    !app154.includes('entradaHoy') ||
    !app154.includes('salidaHoy') ||
    !app154.includes('XCircle')
  ) {
    errors.push('CRÍTICO: App.tsx debe mostrar el aviso visual verde (CheckCircle2) / rojo (XCircle) de entrada y salida registrada hoy en Fichaje Rápido (REGLA 159).');
  }

  // REGLA 160: Fecha real de firma en Certificados PDF
  const revPath160 = path.join(__dirname, '..', 'src', 'RevisionChecklist.tsx');
  if (fs.existsSync(revPath160)) {
    const rev160 = fs.readFileSync(revPath160, 'utf8');
    if (!rev160.includes('fechaFirmaCliente: fechaRevisionFinalISO') || !rev160.includes('fechaFinalizacion: fechaRevisionFinalISO')) {
      errors.push('CRÍTICO: RevisionChecklist.tsx debe guardar fechaFirmaCliente y fechaFinalizacion al finalizar con firmas (REGLA 160).');
    }
  }
  if (fs.existsSync(pdfGenPath)) {
    const pdf160 = fs.readFileSync(pdfGenPath, 'utf8');
    if (!pdf160.includes('formatearFechaCertificado') || !pdf160.includes('parte?.fechaFirmaCliente')) {
      errors.push('CRÍTICO: pdfGenerator.ts debe priorizar fechaFirmaCliente / fechaFinalizacion al calcular la fecha de emisión del certificado (REGLA 160).');
    }
  }
  if (fs.existsSync(partesPath)) {
    const pt160 = fs.readFileSync(partesPath, 'utf8');
    if (!pt160.includes('fechaFirmaRespaldo')) {
      errors.push('CRÍTICO: Partes.tsx debe incluir el respaldo de fecha de firma desde el albarán asociado al generar el certificado (REGLA 160).');
    }
  }
  if (fs.existsSync(ptTecPath152)) {
    const ptTec160 = fs.readFileSync(ptTecPath152, 'utf8');
    if (!ptTec160.includes('albLocal?.fechaCreacion') || !ptTec160.includes('fechaFirmaCliente: albLocal.fechaCreacion')) {
      errors.push('CRÍTICO: PartesTecnico.tsx debe incluir el respaldo de fecha de firma desde el albarán asociado al generar el certificado (REGLA 160).');
    }
  }

  // REGLA 161: Selector triple en Cambio de imagen inicio (Ajustes.tsx, firebase.tsx, App.tsx, Loader.tsx, main.tsx)
  if (!fb155.includes('fondoLoginUrl') || !fb155.includes('fondoLoaderUrl')) {
    errors.push('CRÍTICO: firebase.tsx debe soportar fondoLoginUrl y fondoLoaderUrl en configuracion_inicio (REGLA 161).');
  }
  const ajustesPath161 = path.join(__dirname, '..', 'src', 'Ajustes.tsx');
  if (fs.existsSync(ajustesPath161)) {
    const aj161 = fs.readFileSync(ajustesPath161, 'utf8');
    if (!aj161.includes('grid-cols-1 md:grid-cols-3') || !aj161.includes('Fondo pantalla de acceso') || !aj161.includes('Fondo animado al entrar')) {
      errors.push('CRÍTICO: Ajustes.tsx debe mostrar las 3 tarjetas (Logotipo, Fondo acceso y Fondo animado) en una fila compacta md:grid-cols-3 (REGLA 161).');
    }
  }
  if (!app154.includes('firecheck_login_bg') || !app154.includes('bgLoginImage')) {
    errors.push('CRÍTICO: App.tsx debe aplicar bgLoginImage desde configuracion_inicio / firecheck_login_bg (REGLA 161).');
  }
  const loaderPath161 = path.join(__dirname, '..', 'src', 'components', 'Loader.tsx');
  if (fs.existsSync(loaderPath161)) {
    const ld161 = fs.readFileSync(loaderPath161, 'utf8');
    if (!ld161.includes('firecheck_loader_bg') || !ld161.includes('loaderBg')) {
      errors.push('CRÍTICO: Loader.tsx debe aplicar loaderBg desde configuracion_inicio / firecheck_loader_bg (REGLA 161).');
    }
  }
  const mainPath161 = path.join(__dirname, '..', 'src', 'main.tsx');
  if (fs.existsSync(mainPath161)) {
    const mn161 = fs.readFileSync(mainPath161, 'utf8');
    if (!mn161.includes('firecheck_login_bg') || !mn161.includes('firecheck_loader_bg')) {
      errors.push('CRÍTICO: main.tsx debe proteger firecheck_login_bg y firecheck_loader_bg en PROTECTED_STORAGE_KEYS (REGLA 161).');
    }
  }

  // REGLA 162: Presupuestos mail, PDV descuentos y modal, menú Compras, Pedidos Completados y Panel Técnico centrado
  if (fs.existsSync(presPath153)) {
    const pres162 = fs.readFileSync(presPath153, 'utf8');
    if (!pres162.includes("etiqueta: 'Descargado y enviado por mail'")) {
      errors.push('CRÍTICO: Presupuestos.tsx debe mostrar la etiqueta "Descargado y enviado por mail" (REGLA 162).');
    }
  }
  if (fs.existsSync(pedPath157)) {
    const ped162 = fs.readFileSync(pedPath157, 'utf8');
    if (
      !ped162.includes("tituloDocumento: 'PEDIDO DE VENTA'") ||
      !ped162.includes('descuentoPorcentaje') ||
      !ped162.includes('max-w-2xl') ||
      !ped162.includes('matchPresModal') ||
      !ped162.includes('syncedCompletadosRef')
    ) {
      errors.push('CRÍTICO: Pedidos.tsx debe mantener título PEDIDO DE VENTA, descuentos en PDF, modal max-w-2xl con descuento y sincronización a Completado (REGLA 162).');
    }
  }
  if (fs.existsSync(pdfGenPath)) {
    const pdf162 = fs.readFileSync(pdfGenPath, 'utf8');
    if (!pdf162.includes("tituloEncabezado = esPdv ? 'PEDIDO DE VENTA' : 'PRESUPUESTO (SIN VALORAR)'")) {
      errors.push('CRÍTICO: pdfGenerator.ts debe imprimir PEDIDO DE VENTA sin "(SIN VALORAR)" en pedidos (REGLA 162).');
    }
  }
  if (fs.existsSync(albPath148)) {
    const alb162 = fs.readFileSync(albPath148, 'utf8');
    if (!alb162.includes('updatePedido') || !alb162.includes('Error al marcar pedido como Completado')) {
      errors.push('CRÍTICO: Albaranes.tsx debe marcar automáticamente el pedido asociado como Completado al crear un albarán (REGLA 162).');
    }
  }
  const idxOps162 = sidebar155.indexOf("id: 'operaciones'");
  const idxCompMenu162 = sidebar155.indexOf("id: 'compras_menu'");
  const idxDocs162 = sidebar155.indexOf("id: 'documentos'");
  if (!(idxOps162 !== -1 && idxCompMenu162 > idxOps162 && idxDocs162 > idxCompMenu162)) {
    errors.push('CRÍTICO: Sidebar.tsx debe mantener la categoría Compras (compras_menu) entre Operaciones y Documentos (REGLA 162).');
  }
  const dashTecPath162 = path.join(__dirname, '..', 'src', 'DashboardTecnico.tsx');
  if (fs.existsSync(dashTecPath162)) {
    const dt162 = fs.readFileSync(dashTecPath162, 'utf8');
    if (
      !dt162.includes('w-20 h-20 sm:w-24 sm:h-24') ||
      !dt162.includes("description: 'Reparaciones e instalaciones'") ||
      !dt162.includes("description: 'Albaranes de trabajos realizados'") ||
      !dt162.includes("description: 'Notas para compras y visitas'")
    ) {
      errors.push('CRÍTICO: DashboardTecnico.tsx debe mantener iconos circulares uniformes w-20/w-24 centrados y las descripciones actualizadas (REGLA 162).');
    }
  }

  // REGLA 163: Aviso proximidad azul, partes abiertos para todos los técnicos, botón Atrás login, Loader 3s y ON/OFF inicio
  const sisExtPath163 = path.join(__dirname, '..', 'src', 'components', 'RevisionSistemas', 'SistemaExtintores.tsx');
  if (fs.existsSync(sisExtPath163)) {
    const se163 = fs.readFileSync(sisExtPath163, 'utf8');
    if (!se163.includes('isWarningDate') || !se163.includes('bg-blue-50 border-blue-400 text-blue-700')) {
      errors.push('CRÍTICO: SistemaExtintores.tsx debe resaltar en azul (isWarningDate) la proximidad de retimbrado/caducidad y reservar rojo para caducados (REGLA 163).');
    }
  }
  if (fs.existsSync(pdfGenPath)) {
    const pdf163 = fs.readFileSync(pdfGenPath, 'utf8');
    if (!pdf163.includes('determinarEstadoFecha') || !pdf163.includes("data.cell.styles.textColor = [0, 82, 204]") || !pdf163.includes("? 'Observaciones: '")) {
      errors.push('CRÍTICO: pdfGenerator.ts debe diferenciar warning azul [0, 82, 204] de error rojo [200, 0, 0] e imprimir siempre Observaciones: (REGLA 163).');
    }
  }
  if (fs.existsSync(ptTecPath152)) {
    const ptTec163 = fs.readFileSync(ptTecPath152, 'utf8');
    if (ptTec163.includes('p.tecnicoId === tecnicoLogueado.id')) {
      errors.push('CRÍTICO: PartesTecnico.tsx no debe filtrar los partes por tecnicoLogueado para que cualquier técnico vea todos los partes activos (REGLA 163).');
    }
  }
  if (fs.existsSync(loaderPath161)) {
    const ld163 = fs.readFileSync(loaderPath161, 'utf8');
    if (!ld163.includes('Cargando información y entorno de Salamandra') || !ld163.includes('duration = 3000') || !ld163.includes('loaderEnabled') || !ld163.includes('#000000') || !ld163.includes('bg-red-600')) {
      errors.push('CRÍTICO: Loader.tsx debe mantener fondo negro (#000000), barra segmentada roja (bg-red-600) de 3s (0-100%), texto oficial y soporte loaderEnabled/loaderBgEnabled (REGLA 163).');
    }
  }
  if (fs.existsSync(ajustesPath161)) {
    const aj163 = fs.readFileSync(ajustesPath161, 'utf8');
    if (!aj163.includes('handleToggleInicioActivo') || !aj163.includes('loaderEnabled') || !aj163.includes('loginBgEnabled') || !aj163.includes('loaderBgEnabled')) {
      errors.push('CRÍTICO: Ajustes.tsx debe mantener los interruptores ON/OFF en las 3 tarjetas de Cambio de imagen inicio (REGLA 163).');
    }
  }
  if (!app154.includes('bgLoginEnabled') || !app154.includes('Atrás')) {
    errors.push('CRÍTICO: App.tsx debe mantener bgLoginEnabled y el botón circular azul Atrás en login/horario (REGLA 163).');
  }

// 92. Verificación de Extinción Gas 3.1, Configuración de Firmas y Certificado PDF (AGENTS.md REGLA 164)
const gasPath164 = path.join(__dirname, '..', 'src', 'components', 'RevisionSistemas', 'SistemaExtincionGas.tsx');
if (fs.existsSync(gasPath164)) {
  const gas164 = fs.readFileSync(gasPath164, 'utf8');
  if (!gas164.includes('esUbicRecipientes') || !gas164.includes('bg-yellow-100')) {
    errors.push('CRÍTICO: SistemaExtincionGas.tsx debe mantener el resaltado amarillo en el campo 3.1 Ubicación de recipientes (REGLA 164).');
  }
}
if (fs.existsSync(ajustesPath161)) {
  const aj164 = fs.readFileSync(ajustesPath161, 'utf8');
  if (!aj164.includes('Configuración de firmas') || !aj164.includes('subscribeFirmasConfig') || !aj164.includes('addFirmaConfig')) {
    errors.push('CRÍTICO: Ajustes.tsx debe mantener la tarjeta y gestión de Configuración de firmas (REGLA 164).');
  }
}
if (fs.existsSync(certsPath)) {
  const c164 = fs.readFileSync(certsPath, 'utf8');
  if (!c164.includes('modoCentroManual') || !c164.includes('centroNombreLibre') || !c164.includes('firmasConfig') || c164.includes('Observaciones Adicionales (Resaltadas en Amarillo)')) {
    errors.push('CRÍTICO: Certificados.tsx debe mantener centro manual dual, selector de firmas guardadas y omitir el cuadro amarillo de observaciones del formulario (REGLA 164).');
  }
}
if (fs.existsSync(firebasePath)) {
  const fb164 = fs.readFileSync(firebasePath, 'utf8');
  if (!fb164.includes('configuracion_firmas') || !fb164.includes('subscribeFirmasConfig') || !fb164.includes('centroNombreLibre')) {
    errors.push('CRÍTICO: firebase.tsx debe mantener configuracion_firmas y centroNombreLibre en subscribeCertificados (REGLA 164).');
  }
}
if (fs.existsSync(pdfGenPath)) {
  const pdf164 = fs.readFileSync(pdfGenPath, 'utf8');
  if (!pdf164.includes('metaRightX') || !pdf164.includes('ey += 4.3') || !pdf164.includes('box1X = margen') || !pdf164.includes('doc.line(margen, y + 5.8, pageWidth - margen, y + 5.8)')) {
    errors.push('CRÍTICO: pdfGenerator.ts debe mantener la maquetación compacta del Certificado (títulos alineados a la izquierda con línea inferior sin cajetines, meta bajo logo, ey+=4.3 y box1X=margen) (REGLA 164).');
  }

  // 93. Verificación de Certificado sin cajetines en gris, N.º de certificado, Orden Bombas y Puertas RF (AGENTS.md REGLA 165)
  if (!pdf164.includes('N.º de certificado:') || !pdf164.includes('getOrdenBombaAlbaran') || !pdf164.includes('getOrdenBombaSistema') || !pdf164.includes('ELECTROBOMBA') || !pdf164.includes('doc.setTextColor(115, 115, 115)')) {
    errors.push('CRÍTICO: pdfGenerator.ts debe mantener "N.º de certificado:", títulos en gris (115,115,115), orden consecutivo de bombas (1º Abastecimiento, 2º Jockey, 3º Eléctrica, 4º Diésel) y soporte ELECTROBOMBA (REGLA 165).');
  }
}
const pedidosPath165 = path.join(__dirname, '..', 'src', 'Pedidos.tsx');
if (fs.existsSync(pedidosPath165)) {
  const ped165 = fs.readFileSync(pedidosPath165, 'utf8');
  if (!ped165.includes('subscribeArticulos') || !ped165.includes('subscribeTrabajos') || !ped165.includes('Artículo catálogo') || !ped165.includes('handleAddFromCatalogo')) {
    errors.push('CRÍTICO: Pedidos.tsx debe mantener el selector de catálogo (Artículo catálogo / Servicio) y desplegable de Concepto con subscribeTrabajos (REGLA 165).');
  }
}
const revChkPath165 = path.join(__dirname, '..', 'src', 'RevisionChecklist.tsx');
if (fs.existsSync(revChkPath165)) {
  const rev165 = fs.readFileSync(revChkPath165, 'utf8');
  if (!rev165.includes('getOrdenBombaChecklist') || !rev165.includes('entriesConteoOrdenadas')) {
    errors.push('CRÍTICO: RevisionChecklist.tsx debe mantener la ordenación consecutiva de bombas al generar albaranes (REGLA 165).');
  }
}

// 94. Verificación de Módulo Contratos, Portal Público, PDF Contratos y Orden Documentos (AGENTS.md REGLA 166)
const contratosPath166 = path.join(__dirname, '..', 'src', 'Contratos.tsx');
const portalContratoPath166 = path.join(__dirname, '..', 'src', 'PortalContrato.tsx');
if (!fs.existsSync(contratosPath166) || !fs.existsSync(portalContratoPath166)) {
  errors.push('CRÍTICO: Faltan src/Contratos.tsx o src/PortalContrato.tsx (REGLA 166).');
} else {
  const con166 = fs.readFileSync(contratosPath166, 'utf8');
  const por166 = fs.readFileSync(portalContratoPath166, 'utf8');
  if (!con166.includes('Alta y Baja de Contratos') || !con166.includes('Generar enlace seguro de alta para enviar al cliente') || !con166.includes('Enlace de baja') || !con166.includes('contratoConfirmModal')) {
    errors.push('CRÍTICO: Contratos.tsx debe mantener la tarjeta única, enlaces de alta y baja en rojo y modal de confirmación con descarga PDF (REGLA 166).');
  }
  if (!por166.includes('obtenerEnlaceContratoPublico') || !por166.includes('Firmar la Baja del Contrato') || !por166.includes('Descargar copia en PDF')) {
    errors.push('CRÍTICO: PortalContrato.tsx debe mantener la verificación de token, sección de baja protegida y descarga PDF (REGLA 166).');
  }
}
if (fs.existsSync(sidebarPath)) {
  const sb166 = fs.readFileSync(sidebarPath, 'utf8');
  const iNotas = sb166.indexOf("id: 'notas'");
  const iContratos = sb166.indexOf("id: 'contratos'");
  const iPres = sb166.indexOf("id: 'presupuestos'");
  const iPed = sb166.indexOf("id: 'pedidos'");
  const iAlb = sb166.indexOf("id: 'albaranes'");
  const iFact = sb166.indexOf("id: 'facturas'");
  const iCert = sb166.indexOf("id: 'certificados'");
  if (!(iNotas > 0 && iNotas < iContratos && iContratos < iPres && iPres < iPed && iPed < iAlb && iAlb < iFact && iFact < iCert)) {
    errors.push('CRÍTICO: Sidebar.tsx debe mantener el orden de Documentos: Notas -> Contratos -> Presupuestos -> Pedidos -> Albaranes -> Facturas -> Certificados (REGLA 166).');
  }
}
if (fs.existsSync(appPath)) {
  const app166 = fs.readFileSync(appPath, 'utf8');
  if (!app166.includes('/contrato-publico/') || !app166.includes('/contratos')) {
    errors.push('CRÍTICO: App.tsx debe mantener las rutas /contratos y /contrato-publico/ (REGLA 166).');
  }
}
if (fs.existsSync(firebasePath)) {
  const fb166 = fs.readFileSync(firebasePath, 'utf8');
  if (!fb166.includes('contratos_mantenimiento') || !fb166.includes('contratos_enlaces') || !fb166.includes('crearEnlaceContratoPublico')) {
    errors.push('CRÍTICO: firebase.tsx debe mantener contratos_mantenimiento y contratos_enlaces (REGLA 166).');
  }
}
if (fs.existsSync(pdfGenPath)) {
  const pdf166 = fs.readFileSync(pdfGenPath, 'utf8');
  if (!pdf166.includes('generarContratoMantenimientoPDF') || !pdf166.includes('Firma de Alta del Contrato') || !pdf166.includes('Firma de Baja / Finalización')) {
    errors.push('CRÍTICO: pdfGenerator.ts debe mantener generarContratoMantenimientoPDF con ambas firmas (Alta y Baja) (REGLA 166).');
  }

  // 95. Verificación de Tarjeta Verde de Alta, Selector Único Horizontal de Meses, Texto Automático y Sello de Baja/Alta en 3 columnas (AGENTS.md REGLA 167)
  if (!pdf166.includes('Mes revisión anual:') || !pdf166.includes('Meses revisiones trimestrales:') || !pdf166.includes('Realizada la baja de forma correcta') || !pdf166.includes('Realizada el alta de los servicios de forma correcta.') || !pdf166.includes('Sello ABANFOC S.L.') || !pdf166.includes('CONTRATO DE SERVICIOS') || !pdf166.includes('OBJETO DEL CONTRATO') || !pdf166.includes('/tick-verde.jpg') || !pdf166.includes('presupuesto previo enviado y aceptado')) {
    errors.push('CRÍTICO: pdfGenerator.ts debe mantener título CONTRATO DE SERVICIOS, OBJETO DEL CONTRATO, etiquetas de meses, fila de 3 columnas (Alta, Baja, Sello ABANFOC S.L.), tick verde y confirmaciones de alta y baja al pie (REGLA 167).');
  }
}
if (fs.existsSync(contratosPath166) && fs.existsSync(portalContratoPath166)) {
  const con167 = fs.readFileSync(contratosPath166, 'utf8');
  const por167 = fs.readFileSync(portalContratoPath166, 'utf8');
  if (!con167.includes('bg-emerald-50/50 border-2 border-emerald-200') || !con167.includes('mesesTrimestralCalc') || !con167.includes('construirTextoEnlaceSeguro')) {
    errors.push('CRÍTICO: Contratos.tsx debe mantener tarjeta verde de Alta, selector único horizontal de meses con cálculo trimestral y texto automático en enlace seguro (REGLA 167).');
  }
  if (!por167.includes('bg-emerald-50/50 border-2 border-emerald-200') || !por167.includes('mesesTrimestralCalc')) {
    errors.push('CRÍTICO: PortalContrato.tsx debe mantener tarjeta verde de Alta y selector único horizontal de meses con cálculo trimestral (REGLA 167).');
  }
}
if (fs.existsSync(firebasePath)) {
  const fb167 = fs.readFileSync(firebasePath, 'utf8');
  if (!fb167.includes('mesesAnual') || !fb167.includes('mesesTrimestral')) {
    errors.push('CRÍTICO: firebase.tsx debe mantener mesesAnual y mesesTrimestral en ContratoMantenimiento (REGLA 167).');
  }
}

// Resultado de la verificación
if (errors.length > 0) {
  console.error('\n❌ ERROR CRÍTICO DE BLINDAJE INTEGRAL (AGENTS.md):');
  errors.forEach(err => console.error(`  - ${err}`));
  console.error('\nSe ha abortado el build para prevenir publicar versiones con regresiones.\n');
  process.exit(1);
} else {
  console.log('✅ BLINDAJE INTEGRAL VERIFICADO CON ÉXITO: 100% de reglas y salvaguardas validadas.\n');
}




