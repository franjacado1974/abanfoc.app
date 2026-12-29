import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { extintorBase64 } from './icono_extintor';
import { biesBase64 } from './icono_bies';
import { logoGrimecBase64 } from './logo_grimec_base64';
import { getSistemasCategorias } from './firebase';

const MESES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
];

// Helper para formatear moneda en español (punto para miles, coma para decimales)
const formatM = (valor: any) => {
  const num = typeof valor === 'string' ? parseFloat(valor.replace(',', '.')) : Number(valor);
  if (isNaN(num)) return '0,00 €';
  const parts = num.toFixed(2).split('.');
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${parts.join(',')} €`;
};

// ============ DATOS DE EMPRESA MANTENEDORA (guardados en localStorage) ============
export function cargaDatosEmpresa(empresaId?: any): Record<string, any> | null {
  try {
    const savedEmpresas = typeof localStorage !== 'undefined' ? localStorage.getItem('firecheck_db_empresas') : null;
    let parsed: any[] = [];
    if (savedEmpresas) {
      const raw = JSON.parse(savedEmpresas);
      if (Array.isArray(raw)) parsed = raw;
    }

    if (empresaId !== undefined && empresaId !== null && empresaId !== '') {
      if (typeof empresaId === 'object') {
        const targetDocId = empresaId._docId || empresaId.id;
        const targetNombre = empresaId.nombre && typeof empresaId.nombre === 'string' ? empresaId.nombre.trim().toLowerCase() : '';
        const found = parsed.find((e: any) => 
          (targetDocId && (e._docId === targetDocId || e.id === targetDocId)) ||
          (targetNombre && e.nombre && typeof e.nombre === 'string' && e.nombre.trim().toLowerCase() === targetNombre)
        );
        if (found) return found as Record<string, any>;
        return empresaId as Record<string, any>;
      } else if (typeof empresaId === 'string') {
        const targetStr = empresaId.trim().toLowerCase();
        const found = parsed.find((e: any) => 
          e._docId === empresaId || 
          e.id === empresaId || 
          (e.nombre && typeof e.nombre === 'string' && e.nombre.trim().toLowerCase() === targetStr)
        );
        if (found) return found as Record<string, any>;
        return null;
      }
    }

    if (parsed.length > 0) {
      return parsed[0] as Record<string, any>;
    }
    const saved = typeof localStorage !== 'undefined' ? localStorage.getItem('firecheck_db_empresa') : null;
    if (saved) return JSON.parse(saved) as Record<string, any>;
  } catch (e) { console.error("Error loading company data from localStorage:", e); }
  return null;
}

export function normalizarDatosEmpresa(empresaInput?: any, empresaIdFallback?: string): Record<string, any> {
  let emp = typeof empresaInput === 'string' ? cargaDatosEmpresa(empresaInput) : empresaInput;
  if (!emp && typeof empresaIdFallback === 'string' && empresaIdFallback) {
    emp = cargaDatosEmpresa(empresaIdFallback);
  }

  const targetLookup = (emp && typeof emp === 'object' ? (emp._docId || emp.id || emp.nombre) : null) || empresaIdFallback;
  const fullEmp = targetLookup ? cargaDatosEmpresa(targetLookup) : null;

  const getField = (keys: string[], defaultVal = ''): string => {
    const checkObj = (obj: any): string => {
      if (!obj || typeof obj !== 'object') return '';
      for (const k of keys) {
        if (obj[k] !== undefined && obj[k] !== null && String(obj[k]).trim() !== '' && String(obj[k]).trim() !== '-') {
          return String(obj[k]).trim();
        }
      }
      for (const key of Object.keys(obj)) {
        const lower = key.toLowerCase();
        for (const target of keys) {
          if (lower === target.toLowerCase()) {
            const val = obj[key];
            if (val !== undefined && val !== null && String(val).trim() !== '' && String(val).trim() !== '-') {
              return String(val).trim();
            }
          }
        }
      }
      return '';
    };

    const fromEmp = checkObj(emp);
    if (fromEmp) return fromEmp;
    const fromFull = checkObj(fullEmp);
    if (fromFull) return fromFull;
    return defaultVal;
  };

  const nombre = getField(['nombre', 'razonSocial', 'empresa'], 'ABANFOC S.L.');
  const isDefaultAbanfoc = !nombre || nombre.toUpperCase().includes('ABANFOC');

  const cif = getField(['cif', 'CIF', 'Cif', 'nif', 'NIF', 'Nif', 'cif_nif', 'cifNif'], isDefaultAbanfoc ? 'B16794679' : '');
  const rasic = getField(['rasic', 'RASIC', 'Rasic', 'num_rasic', 'numRasic', 'rasicNum', 'registro', 'registroIndustrial', 'registro_industrial', 'n_rasic', 'nRasic', 'numero_rasic', 'numeroRasic'], isDefaultAbanfoc ? '106001687' : '');
  const direccion = getField(['direccion', 'DIRECCION', 'Direccion', 'dir', 'domicilio', 'calle', 'direccion_empresa'], isDefaultAbanfoc ? 'C/ America 16B Ático' : '');
  const poblacion = getField(['poblacion', 'POBLACION', 'Poblacion', 'localidad', 'LOCALIDAD', 'Localidad', 'ciudad', 'municipio'], isDefaultAbanfoc ? 'Sta. Coloma de Gramanet' : '');
  const provincia = getField(['provincia', 'PROVINCIA', 'Provincia'], isDefaultAbanfoc ? 'Barcelona' : '');
  const cp = getField(['cp', 'CP', 'codigoPostal', 'codigo_postal', 'cod_postal', 'c_p', 'codPostal'], isDefaultAbanfoc ? '08921' : '');
  const telefono = getField(['telefono', 'TELEFONO', 'Telefono', 'tel', 'TEL', 'tlf', 'TLF', 'phone', 'tel1', 'telefono1', 'telf', 'movil', 'movil1', 'contacto_telefono', 'telefonoContacto', 'numeroTelefono'], isDefaultAbanfoc ? '651 019 229' : '');
  const email = getField(['correo', 'CORREO', 'Correo', 'email', 'EMAIL', 'Email', 'mail', 'correo_electronico', 'correoElectronico', 'emailContacto'], isDefaultAbanfoc ? 'info@abanfoc.com' : '');
  const web = getField(['web', 'WEB', 'Web', 'pagina_web', 'url', 'sitio_web', 'webEmpresa'], isDefaultAbanfoc ? 'www.abanfoc.com' : '');
  
  const fallbackLogo = typeof localStorage !== 'undefined' ? (localStorage.getItem('firecheck_db_logo') || '') : '';
  const logoUrl = getField(['logoUrl', 'logo', 'logo_url', 'logoBase64', 'imagenLogo', 'logo_empresa'], fallbackLogo);
  const selloUrl = getField(['selloUrl', 'sello', 'selloBase64', 'sello_url', 'imagenSello', 'sello_empresa']);

  let fallbackFirma = '';
  try {
    const singleEmpRaw = typeof localStorage !== 'undefined' ? localStorage.getItem('firecheck_db_empresa') : null;
    if (singleEmpRaw) {
      const parsedSingle = JSON.parse(singleEmpRaw);
      fallbackFirma = parsedSingle?.firmaIngenieroBase64 || parsedSingle?.ingenieroFirmaUrl || parsedSingle?.firmaUrl || '';
    }
  } catch (_e) {}

  const ingenieroFirmaUrl = getField(['ingenieroFirmaUrl', 'firmaIngenieroBase64', 'firmaUrl', 'firma_ingeniero_url', 'firmaIngeniero', 'firmaTecnicoTitulado'], fallbackFirma);

  const ingenieroNombre = getField(['ingenieroNombre', 'tecnicoNombre', 'nombreIngeniero', 'ingeniero_nombre', 'tecnico_nombre', 'tecnicoTituladoNombre']);
  const ingenieroApellidos = getField(['ingenieroApellidos', 'tecnicoApellidos', 'apellidosIngeniero', 'ingeniero_apellidos', 'tecnico_apellidos', 'tecnicoTituladoApellidos']);
  const ingenieroNif = getField(['ingenieroNif', 'nifTecnico', 'tecnicoNif', 'ingeniero_nif', 'nif_tecnico', 'dni_tecnico', 'dniIngeniero', 'nifTecnicoTitulado']);
  const ingenieroColegiado = getField(['ingenieroColegiado', 'numTecnicoTitulado', 'numColegiado', 'colegiado', 'num_colegiado', 'n_colegiado', 'numeroColegiado', 'colegiadoNum']);
  
  const rawTecnicoTitulado = getField(['tecnicoTitulado', 'responsableTecnico']);
  const tecnicoTitulado = (ingenieroNombre && ingenieroApellidos)
    ? `${ingenieroNombre} ${ingenieroApellidos}`
    : (rawTecnicoTitulado || ingenieroNombre || 'Técnico Titulado de la Empresa');

  return {
    ...(fullEmp && typeof fullEmp === 'object' ? fullEmp : {}),
    ...(emp && typeof emp === 'object' ? emp : {}),
    _docId: (emp && typeof emp === 'object' ? emp._docId || emp.id : null) || (fullEmp && typeof fullEmp === 'object' ? fullEmp._docId || fullEmp.id : null),
    id: (emp && typeof emp === 'object' ? emp.id || emp._docId : null) || (fullEmp && typeof fullEmp === 'object' ? fullEmp.id || fullEmp._docId : null),
    nombre,
    cif,
    rasic,
    direccion,
    poblacion,
    localidad: poblacion,
    provincia,
    cp,
    codigoPostal: cp,
    telefono,
    correo: email,
    email,
    web,
    logoUrl: logoUrl || null,
    selloUrl: selloUrl || null,
    selloBase64: selloUrl || null,
    ingenieroFirmaUrl: ingenieroFirmaUrl || null,
    firmaIngenieroBase64: ingenieroFirmaUrl || null,
    ingenieroNombre,
    ingenieroApellidos,
    ingenieroNif,
    ingenieroColegiado,
    tecnicoTitulado,
    nifTecnico: ingenieroNif,
    numTecnicoTitulado: ingenieroColegiado,
    isDefaultAbanfoc
  };
}

export const guardarDatosEmpresa = (data: any) => {
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem('firecheck_db_empresa', JSON.stringify(data));
  }
};

export const obtenerDatosEmpresa = (id?: string) => cargaDatosEmpresa(id);

export function tieneFechaInvalida(eq: any): boolean {
  if (!eq) return false;

  const nombreEq = (eq.nombre && typeof eq.nombre === 'string' ? eq.nombre : '').toLowerCase();
  const claseEq = (eq.clase && typeof eq.clase === 'string' ? eq.clase : '').toLowerCase();
  const tipoEq = (eq.tipo && typeof eq.tipo === 'string' ? eq.tipo : '').toLowerCase();
  const sistEq = ((eq.sistemaNombre || eq.sistemaTipo || eq.familia || '') + '').toLowerCase();

  // Las bombas jamás son extintores ni BIEs (no tienen retimbre)
  const esBomba = nombreEq.includes('bomba') || claseEq.includes('bomba') || tipoEq.includes('bomba') || sistEq.includes('bomba') || sistEq.includes('abastecimiento');
  if (esBomba) return false;

  const tieneRetimbreKey = Object.keys(eq).some(k => k.toLowerCase().includes('retimbre'));
  const tieneHidraKey = Object.keys(eq).some(k => k.toLowerCase().includes('hidra') || k.toLowerCase().includes('pruebahidra'));

  const esExtintor = !esBomba && (nombreEq.includes('extintor') || claseEq.includes('extintor') || tipoEq.includes('extintor') || tieneRetimbreKey);
  const esBie = !esBomba && (nombreEq.includes('bie') || nombreEq.includes('boca') || claseEq.includes('bie') || claseEq.includes('boca') || tipoEq.includes('bie') || tipoEq.includes('boca') || (tieneHidraKey && !tieneRetimbreKey));

  // Si no es ninguno de los dos, no hay regla de fecha inválida estándar
  if (!esExtintor && !esBie) {
    return false;
  }

  // Encontrar claves
  let keyFab = '';
  let keyRet = '';
  let keyHidra = '';

  for (const k of Object.keys(eq)) {
    if (k.startsWith('check') || k.startsWith('item_')) {
      continue;
    }
    const kLower = k.toLowerCase();
    if (kLower.includes('revision') || kLower.includes('inspeccion') || kLower.includes('proxim')) {
      continue;
    }
    if (kLower.includes('fabricaci') || kLower.includes('fechafab') || kLower.includes('añofab') || kLower.includes('anofab')) {
      keyFab = k;
    } else if (kLower.includes('retimbre')) {
      keyRet = k;
    } else if (kLower.includes('hidra') || kLower.includes('prueba')) {
      keyHidra = k;
    }
  }

  const valFab = keyFab ? eq[keyFab] : null;
  const valRet = keyRet ? eq[keyRet] : null;
  const valHidra = keyHidra ? eq[keyHidra] : null;

  const parseDate = (val: any) => {
    if (typeof val !== 'string' || !val || val === '-') return null;
    const clean = val.trim();
    if (/^\d{4}-\d{2}(-\d{2})?$/.test(clean)) {
      const d = new Date(clean);
      return isNaN(d.getTime()) ? null : d;
    }
    return null;
  };

  const dateFab = parseDate(valFab);
  const dateRet = parseDate(valRet);
  const dateHidra = parseDate(valHidra);

  const today = new Date();

  // 1. Lógica de Extintores
  if (esExtintor && dateFab) {
    const monthsSinceFab = (today.getFullYear() - dateFab.getFullYear()) * 12 + today.getMonth() - dateFab.getMonth();
    if (monthsSinceFab >= 240) {
      return true; // Caducado >= 20 años
    }

    // Retimbre
    let refDate = dateFab;
    if (dateRet) {
      refDate = dateRet;
    }
    const monthsSinceRef = (today.getFullYear() - refDate.getFullYear()) * 12 + today.getMonth() - refDate.getMonth();
    if (monthsSinceRef >= 60 || monthsSinceFab >= 237 || monthsSinceRef >= 57) {
      return true; // Necesita retimbre o se aproxima
    }
  }

  // 2. Lógica de BIEs
  if (esBie) {
    if (dateFab) {
      let diffYears = today.getFullYear() - dateFab.getFullYear();
      if (today.getMonth() < dateFab.getMonth() || (today.getMonth() === dateFab.getMonth() && today.getDate() < dateFab.getDate())) {
        diffYears--;
      }
      if (diffYears >= 20) {
        return true; // Caducado >= 20 años (BIE)
      }
    }

    if (dateHidra) {
      let diffYears = today.getFullYear() - dateHidra.getFullYear();
      if (today.getMonth() < dateHidra.getMonth() || (today.getMonth() === dateHidra.getMonth() && today.getDate() < dateHidra.getDate())) {
        diffYears--;
      }
      if (diffYears >= 5) {
        return true; // Necesita prueba hidráulica >= 5 años (BIE)
      }
    }
  }

  return false;
}

export function equipoTieneObservaciones(eq: any, checkItemsDeSistema: any[] = []): boolean {
  if (!eq) return false;
  if (eq.observaciones && typeof eq.observaciones === 'string' && eq.observaciones.trim() !== '') {
    return true;
  }
  for (const k of Object.keys(eq)) {
    if (k === 'observaciones' || k === 'anomalias') continue;
    const val = eq[k];
    if (typeof val === 'string' && val.trim() !== '') {
      const item = checkItemsDeSistema.find(it => it.key === k);
      const lbl = (item?.label || k).toLowerCase();
      if (lbl.includes('observaci') && !lbl.includes('anomal')) {
        return true;
      }
    }
  }
  return false;
}

export function equipoTieneAnomalias(eq: any, checkItemsDeSistema: any[] = []): boolean {
  if (!eq) return false;

  // REGLA 1: El campo directo "anomalias" ("Anomalías") tiene texto → rojo → NO FAVORABLE
  if (eq.anomalias && typeof eq.anomalias === 'string' && eq.anomalias.trim() !== '') {
    return true;
  }

  // Revisar todos los campos dinámicos del equipo
  for (const k of Object.keys(eq)) {
    const kLower = k.toLowerCase();
    if (kLower === 'observaciones') continue;

    // Ignorar claves de metadatos conocidas
    if (
      kLower === 'id' ||
      kLower === 'centroid' ||
      kLower === 'sistemaid' ||
      kLower === 'codigo' ||
      kLower === 'nombre' ||
      kLower === 'ubicacion' ||
      kLower === 'revisable' ||
      kLower === 'revisado' ||
      kLower === 'placa' ||
      kLower === 'clase' ||
      kLower === 'fabricante' ||
      kLower === 'fechafabricacion' ||
      kLower === 'ultimoretimbre' ||
      kLower === 'pesocapacidad' ||
      kLower === 'longitud' ||
      kLower === 'pruebahidraulica' ||
      kLower === 'foto' ||
      kLower === 'fotos' ||
      kLower === 'cobertura' ||
      kLower === 'zona' ||
      kLower === 'createdat' ||
      kLower === 'updatedat' ||
      kLower === 'capacidad' ||
      kLower === 'peso' ||
      kLower === 'marca' ||
      kLower === 'modelo' ||
      kLower === 'tipo' ||
      kLower === 'preciounidad' ||
      kLower === 'precio' ||
      kLower === 'subtotal' ||
      kLower === 'cantidad' ||
      kLower === 'anomalias' ||
      kLower === 'ordendelista' ||
      kLower === 'ordenlista' ||
      kLower === 'fecharevision' ||
      kLower === 'fechaderevision'
    ) {
      continue;
    }

    const val = eq[k];
    const item = checkItemsDeSistema.find(it => it.key === k);
    if (item && (item.tipoRespuesta === 'tabla' || item.tipoRespuesta === 'grafico' || item.tipoRespuesta === 'seccion' || item.tipoRespuesta === 'titulo' || item.tipoRespuesta === 'imagen')) {
      continue;
    }
    const lbl = (item?.label || kLower).toLowerCase();

    // Si es explícitamente el campo de solo Observaciones, NO es una anomalía
    if (lbl.includes('observaci') && !lbl.includes('anomal')) {
      continue;
    }

    // REGLA 2a: Campo dinámico cuya clave contiene "anomal" o "nota" tiene texto → rojo → NO FAVORABLE
    if (lbl.includes('anomal') || lbl.includes('nota')) {
      if (typeof val === 'string' && val.trim() !== '') {
        return true;
      }
      continue;
    }

    // REGLA 2b: Pregunta de checklist con respuesta boolean false → equivale a "NO CORRECTO" en UI → NO FAVORABLE
    if (val === false || (typeof val === 'string' && val.trim().toLowerCase() === 'false')) {
      return true;
    }

    // REGLA 2c: Pregunta de checklist con respuesta explícita "NO CORRECTO", "INCORRECTO", "NO CONFORME", "DEFECTUOSO", "MAL" o "NO" → NO FAVORABLE
    if (typeof val === 'string') {
      const valUpper = val.toUpperCase().trim();
      if (
        valUpper === 'NO CORRECTO' ||
        valUpper.includes('NO CORRECTO') ||
        valUpper === 'INCORRECTO' ||
        valUpper.includes('INCORRECTO') ||
        valUpper === 'NO CONFORME' ||
        valUpper.includes('NO CONFORME') ||
        valUpper === 'DEFECTUOSO' ||
        valUpper === 'MAL' ||
        valUpper === 'NO'
      ) {
        return true;
      }
    }
  }

  return false;
}

export function determinarEstadoFecha(
  eq: any,
  key: string,
  label: string,
  esBie: boolean,
  esExtintor: boolean,
  keyFabOverride?: string,
  keyRetOverride?: string
): 'error' | 'warning' | null {
  if (!eq) return null;
  const val = eq[key];
  const lbl = (label || '').toLowerCase();
  
  // Si es un extintor (o el sistema es Extintores)
  if (esExtintor || lbl.includes('extintor')) {
    const esFab = lbl.includes('fabricaci') || lbl.includes('fecha fab');
    const esRet = lbl.includes('retimbre');
    
    if (esFab || esRet) {
      let keyFab = keyFabOverride || (esFab ? key : '');
      let keyRet = keyRetOverride || (esRet ? key : '');
      
      if (!keyFab) {
        const found = Object.keys(eq).find(k => k.toLowerCase().includes('fabricaci') || k.toLowerCase().includes('fechafab'));
        if (found) keyFab = found;
      }
      if (!keyRet) {
        const found = Object.keys(eq).find(k => k.toLowerCase().includes('retimbre'));
        if (found) keyRet = found;
      }
      
      const valFab = keyFab ? eq[keyFab] : null;
      const valRet = keyRet ? eq[keyRet] : null;
      const today = new Date();
      
      if (esFab) {
        if (!valFab || valFab === '-') return null;
        const dateFab = new Date(valFab);
        if (!isNaN(dateFab.getTime())) {
          const monthsSinceFab = (today.getFullYear() - dateFab.getFullYear()) * 12 + today.getMonth() - dateFab.getMonth();
          if (monthsSinceFab >= 240) {
            return 'error'; // Caducado >= 20 años
          }
          if (monthsSinceFab >= 237) {
            return 'warning'; // Se aproxima a caducidad >= 20 años (<= 3 meses)
          }
        }
      } else if (esRet) {
        const dateFab = valFab ? new Date(valFab) : null;
        const dateRet = valRet && valRet !== '-' ? new Date(valRet) : null;
        
        const isFabValid = dateFab && !isNaN(dateFab.getTime());
        const isRetValid = dateRet && !isNaN(dateRet.getTime());
        
        if (isRetValid) {
          const monthsSinceRet = (today.getFullYear() - dateRet!.getFullYear()) * 12 + today.getMonth() - dateRet!.getMonth();
          if (monthsSinceRet >= 60) {
            return 'error'; // Necesita retimbre >= 5 años
          }
          if (monthsSinceRet >= 57) {
            return 'warning'; // Se aproxima a retimbre (<= 3 meses)
          }
        } else if (isFabValid) {
          const monthsSinceFab = (today.getFullYear() - dateFab!.getFullYear()) * 12 + today.getMonth() - dateFab!.getMonth();
          if (monthsSinceFab >= 60) {
            return 'error'; // Necesita retimbre desde fabricación >= 5 años
          }
          if (monthsSinceFab >= 57) {
            return 'warning'; // Se aproxima a retimbre desde fabricación (<= 3 meses)
          }
        }
      }
    }
  }

  // Si es una BIE (o el sistema es BIEs / Bocas de Incendio)
  if (esBie || lbl.includes('bie') || lbl.includes('boca')) {
    if (!val || val === '-') return null;
    const esFabBie = lbl.includes('fabricaci') || lbl.includes('fecha fab');
    const esHidraBie = lbl.includes('hidra') || lbl.includes('prueba') || lbl.includes('manguera');
    
    if (esFabBie) {
      const dateFab = new Date(val);
      if (!isNaN(dateFab.getTime())) {
        const today = new Date();
        let diffYears = today.getFullYear() - dateFab.getFullYear();
        if (today.getMonth() < dateFab.getMonth() || (today.getMonth() === dateFab.getMonth() && today.getDate() < dateFab.getDate())) {
          diffYears--;
        }
        if (diffYears >= 20) {
          return 'error'; // Caducado >= 20 años
        }
      }
    }
    
    if (esHidraBie) {
      const dateHidra = new Date(val);
      if (!isNaN(dateHidra.getTime())) {
        const today = new Date();
        let diffYears = today.getFullYear() - dateHidra.getFullYear();
        if (today.getMonth() < dateHidra.getMonth() || (today.getMonth() === dateHidra.getMonth() && today.getDate() < dateHidra.getDate())) {
          diffYears--;
        }
        if (diffYears >= 5) {
          return 'error'; // Necesita prueba hidráulica >= 5 años
        }
      }
    }
  }

  return null;
}

export function determinarSiFechaEsInvalida(
  eq: any,
  key: string,
  label: string,
  esBie: boolean,
  esExtintor: boolean,
  keyFabOverride?: string,
  keyRetOverride?: string
): boolean {
  return determinarEstadoFecha(eq, key, label, esBie, esExtintor, keyFabOverride, keyRetOverride) !== null;
}

export const esSistemaRociadoresPuestosPDF = (sistNombre?: string, sistTipo?: string, sistFamilia?: string): boolean => {
  const sStr = `${sistNombre || ''} ${sistTipo || ''} ${sistFamilia || ''}`.toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  return sStr.includes('ROCIADOR') || sStr.includes('SPRINKLER') || (sStr.includes('PUESTO') && sStr.includes('CONTROL'));
};

export const contarEquiposInventarioPuestosPDF = (equipos: any[]): number => {
  let recuentoInventario = 0;
  for (const eq of equipos) {
    let tablaVal: any = undefined;
    for (const [k, v] of Object.entries(eq)) {
      const kLower = k.toLowerCase();
      if (kLower.includes('caudal') || kLower.includes('presi') || kLower.includes('curva') || kLower.includes('anomali') || kLower.includes('observaci') || kLower.includes('foto')) continue;
      if (kLower.includes('puesto') || kLower.includes('control') || kLower.includes('inventario') || kLower.includes('tabla')) {
        if (v && (typeof v === 'string' || Array.isArray(v))) {
          tablaVal = v;
          break;
        }
      }
    }
    if (!tablaVal) {
      for (const [k, v] of Object.entries(eq)) {
        const kLower = k.toLowerCase();
        if (kLower.includes('caudal') || kLower.includes('presi') || kLower.includes('curva') || kLower.includes('anomali') || kLower.includes('observaci') || kLower.includes('foto') || kLower === 'id' || kLower === 'codigo' || kLower === 'sistemaid' || kLower === 'ubicacion') continue;
        if (Array.isArray(v) && v.length > 0) {
          tablaVal = v;
          break;
        }
        if (typeof v === 'string') {
          const trimmed = v.trim();
          if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
            try {
              const p = JSON.parse(trimmed);
              if (Array.isArray(p) && p.length > 0) {
                tablaVal = v;
                break;
              }
            } catch {}
          }
        }
      }
    }
    let rows: any[] = [];
    if (Array.isArray(tablaVal)) {
      rows = tablaVal;
    } else if (typeof tablaVal === 'string') {
      try {
        const parsed = JSON.parse(tablaVal.trim());
        if (Array.isArray(parsed)) rows = parsed;
      } catch {}
    }
    const filasValidas = rows.filter(row => {
      if (Array.isArray(row)) return row.some(c => typeof c === 'string' && c.trim() !== '' && c.trim() !== '-');
      if (row && typeof row === 'object') return Object.values(row).some(c => typeof c === 'string' && (c as any).trim() !== '' && (c as any).trim() !== '-');
      return false;
    });
    recuentoInventario += (filasValidas.length > 0 ? filasValidas.length : rows.length);
  }
  return recuentoInventario;
};

const imageBase64Cache = new Map<string, string | null>();

export const fetchImageToBase64 = async (urlOrBase64: string | null | undefined): Promise<string | null> => {
  if (!urlOrBase64) return null;
  if (urlOrBase64.startsWith('data:')) {
    const opt = await optimizarImagenParaPDF(urlOrBase64, 800, 0.75);
    return opt.base64;
  }

  if (imageBase64Cache.has(urlOrBase64)) {
    return imageBase64Cache.get(urlOrBase64) || null;
  }

  let rawResult: string | null = null;
  let isAbort = false;

  if (urlOrBase64.startsWith('http') || urlOrBase64.startsWith('/')) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => {
        isAbort = true;
        controller.abort();
      }, 1500);
      const response = await fetch(urlOrBase64, { signal: controller.signal });
      clearTimeout(timeoutId);
      if (response.ok) {
        const blob = await response.blob();
        rawResult = await new Promise<string | null>((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => {
            if (typeof reader.result === 'string') {
              resolve(reader.result);
            } else {
              resolve(null);
            }
          };
          reader.onerror = () => resolve(null);
          reader.readAsDataURL(blob);
        });
      }
    } catch (e: any) {
      if (e?.name === 'AbortError') {
        isAbort = true;
      }
    }

    // Fallback rápido si falla el fetch (solo si no fue abortado por timeout)
    if (!rawResult && !isAbort) {
      try {
        rawResult = await new Promise<string | null>((resolve) => {
          const img = new Image();
          img.crossOrigin = 'Anonymous';
          const timeoutId = setTimeout(() => {
            img.src = '';
            resolve(null);
          }, 1500);
          img.onload = () => {
            clearTimeout(timeoutId);
            let width = img.naturalWidth || img.width;
            let height = img.naturalHeight || img.height;
            const maxWidth = 800;
            if (width > maxWidth) {
              height = Math.round((height * maxWidth) / width);
              width = maxWidth;
            }
            const canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.drawImage(img, 0, 0, width, height);
              try {
                resolve(canvas.toDataURL('image/jpeg', 0.75));
              } catch {
                resolve(null);
              }
            } else {
              resolve(null);
            }
          };
          img.onerror = () => {
            clearTimeout(timeoutId);
            resolve(null);
          };
          img.src = urlOrBase64;
        });
      } catch {
        rawResult = null;
      }
    }
  } else {
    rawResult = urlOrBase64;
  }

  let finalResult: string | null = null;
  if (rawResult && rawResult.startsWith('data:')) {
    const opt = await optimizarImagenParaPDF(rawResult, 800, 0.75);
    finalResult = opt.base64;
  }

  imageBase64Cache.set(urlOrBase64, finalResult);
  return finalResult;
};

export const removeWhiteBackground = (base64Img: string, maxWidth: number = 400): Promise<string> => {
  if (typeof window === 'undefined' || !base64Img || !base64Img.startsWith('data:')) {
    return Promise.resolve(base64Img);
  }
  return new Promise((resolve) => {
    try {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        try {
          let width = img.naturalWidth || img.width;
          let height = img.naturalHeight || img.height;
          if (!width || !height) return resolve(base64Img);

          if (width > maxWidth) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          }

          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) return resolve(base64Img);

          ctx.clearRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);
          const imgData = ctx.getImageData(0, 0, width, height);
          const data = imgData.data;
          // Eliminar fondos blancos, grisáceos y casi blancos haciendo transparente el canal alfa
          for (let i = 0; i < data.length; i += 4) {
            const r = data[i];
            const g = data[i + 1];
            const b = data[i + 2];
            const minVal = Math.min(r, g, b);
            const maxVal = Math.max(r, g, b);
            // Si los 3 canales RGB son altos (casi blanco/blanco) y con poca saturación (tono neutro de fondo)
            if (minVal > 215 && (maxVal - minVal) < 25) {
              data[i + 3] = 0; // Transparente total
            } else if (minVal > 195 && (maxVal - minVal) < 18) {
              // Suavizado en bordes cercanos al blanco
              const factor = (minVal - 195) / 20;
              data[i + 3] = Math.round(data[i + 3] * (1 - factor));
            }
          }
          ctx.putImageData(imgData, 0, 0);
          resolve(canvas.toDataURL('image/png'));
        } catch {
          resolve(base64Img);
        }
      };
      img.onerror = () => resolve(base64Img);
      img.src = base64Img;
    } catch {
      resolve(base64Img);
    }
  });
};

export const getImageFormat = (base64: string | null | undefined): string => {
  if (!base64) return 'PNG';
  if (base64.startsWith('data:image/png')) return 'PNG';
  if (base64.startsWith('data:image/jpeg') || base64.startsWith('data:image/jpg')) return 'JPEG';
  if (base64.startsWith('data:image/webp')) return 'WEBP';
  return 'PNG';
};

export const optimizarImagenParaPDF = async (
  base64Data: string | null | undefined,
  maxWidth: number = 800,
  quality: number = 0.75,
  forceJpegForSignature: boolean = false
): Promise<{ base64: string; format: string }> => {
  if (!base64Data || typeof base64Data !== 'string' || (!base64Data.startsWith('data:image') && !base64Data.startsWith('data:application'))) {
    return { base64: base64Data || '', format: 'PNG' };
  }

  const formatDetectado = getImageFormat(base64Data);

  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return { base64: base64Data, format: formatDetectado };
  }

  return new Promise((resolve) => {
    try {
      const img = new Image();
      img.crossOrigin = 'Anonymous';
      img.onload = () => {
        try {
          let width = img.naturalWidth || img.width;
          let height = img.naturalHeight || img.height;

          if (!width || !height) {
            resolve({ base64: base64Data, format: formatDetectado });
            return;
          }

          if (width > maxWidth) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          }

          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');

          if (!ctx) {
            resolve({ base64: base64Data, format: formatDetectado });
            return;
          }

          let outputMime = forceJpegForSignature
            ? 'image/jpeg'
            : (formatDetectado === 'JPEG' ? 'image/jpeg' : 'image/png');
          let outputFormat = forceJpegForSignature ? 'JPEG' : formatDetectado;

          if (outputMime === 'image/jpeg') {
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(0, 0, width, height);
          }

          ctx.drawImage(img, 0, 0, width, height);

          const compressedDataUrl = canvas.toDataURL(outputMime, quality);
          resolve({ base64: compressedDataUrl, format: outputFormat });
        } catch (e) {
          resolve({ base64: base64Data, format: formatDetectado });
        }
      };

      img.onerror = () => {
        resolve({ base64: base64Data, format: formatDetectado });
      };

      img.src = base64Data;
    } catch (e) {
      resolve({ base64: base64Data, format: formatDetectado });
    }
  });
};

export const dibujarFirmaAjustada = async (doc: jsPDF, base64Image: string | null | undefined, boxX: number, boxY: number, boxW: number, boxH: number) => {
  if (!base64Image || typeof base64Image !== 'string') return;
  const resolvedImage = (base64Image.startsWith('data:image') || base64Image.startsWith('data:application'))
    ? base64Image
    : await fetchImageToBase64(base64Image);
  if (!resolvedImage || (!resolvedImage.startsWith('data:image') && !resolvedImage.startsWith('data:application'))) return;
  try {
    const { base64: firmaOpt, format } = await optimizarImagenParaPDF(resolvedImage, 600, 0.7, true);
    const props = doc.getImageProperties(firmaOpt);
    if (!props || !props.width || !props.height) return;
    const ratio = props.width / props.height;
    let imgW = boxW;
    let imgH = imgW / ratio;
    if (imgH > boxH) {
      imgH = boxH;
      imgW = imgH * ratio;
    }
    const offsetX = boxX + (boxW - imgW) / 2;
    const offsetY = boxY + (boxH - imgH) / 2;
    doc.addImage(firmaOpt, format, offsetX, offsetY, imgW, imgH);
  } catch (err) {
    console.error("Error dibujando firma ajustada:", err);
  }
};

/**
 * Obtiene la fecha real de revisión a partir de los campos de los equipos inspeccionados.
 * Si hubo revisiones en distintos días, toma cronológicamente la última fecha.
 */
export function obtenerUltimaFechaRevision(
  equipos?: Record<string, any>[],
  checklistItemsPorSistema?: Record<string, any[]>,
  fallbackDateStr?: string
): { fechaStr: string; fechaDate: Date; fechaISO: string } {
  const fechasEncontradas: Date[] = [];

  const parseFecha = (val: any): Date | null => {
    if (!val) return null;
    if (val instanceof Date && !isNaN(val.getTime())) return val;
    if (typeof val !== 'string') return null;
    const str = val.trim();
    if (!str || str === '-' || str.toLowerCase() === 'n/a') return null;

    // Formato DD/MM/YYYY o DD-MM-YYYY
    const dmyMatch = str.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
    if (dmyMatch) {
      const d = parseInt(dmyMatch[1], 10);
      const m = parseInt(dmyMatch[2], 10) - 1;
      const y = parseInt(dmyMatch[3], 10);
      const dateObj = new Date(y, m, d, 12, 0, 0);
      return !isNaN(dateObj.getTime()) && y >= 2000 ? dateObj : null;
    }

    // Formato YYYY-MM-DD o YYYY/MM/DD o YYYY-MM-DDTHH:mm...
    const ymdMatch = str.match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})/);
    if (ymdMatch) {
      const y = parseInt(ymdMatch[1], 10);
      const m = parseInt(ymdMatch[2], 10) - 1;
      const d = parseInt(ymdMatch[3], 10);
      const dateObj = new Date(y, m, d, 12, 0, 0);
      return !isNaN(dateObj.getTime()) && y >= 2000 ? dateObj : null;
    }

    // Intento genérico
    const parsed = new Date(str);
    if (!isNaN(parsed.getTime()) && parsed.getFullYear() >= 2000) {
      return parsed;
    }
    return null;
  };

  const revisionKeys = new Set<string>();
  if (checklistItemsPorSistema) {
    Object.values(checklistItemsPorSistema).forEach(items => {
      if (Array.isArray(items)) {
        items.forEach(item => {
          const lbl = (item.label || '').toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
          const isFechaTipo = item.tipoRespuesta === 'fecha' || !item.tipoRespuesta || item.tipoRespuesta === 'texto';
          const isRevision = lbl.includes('revis') || lbl.includes('inspecc');
          const isNotOtherDate = !lbl.includes('fabric') && !lbl.includes('retimbr') && !lbl.includes('hidra') && !lbl.includes('proxim') && !lbl.includes('caduc');
          if (isRevision && isNotOtherDate && isFechaTipo) {
            revisionKeys.add(item.key);
          }
        });
      }
    });
  }

  if (Array.isArray(equipos) && equipos.length > 0) {
    equipos.forEach(eq => {
      if (!eq) return;

      const directKeys = ['fechaRevision', 'fecha_revision', 'fechaInspeccion', 'fecha_inspeccion'];
      for (const dk of directKeys) {
        if (eq[dk]) {
          const d = parseFecha(eq[dk]);
          if (d) fechasEncontradas.push(d);
        }
      }

      revisionKeys.forEach(rk => {
        if (eq[rk]) {
          const d = parseFecha(eq[rk]);
          if (d) fechasEncontradas.push(d);
        }
      });

      Object.entries(eq).forEach(([k, val]) => {
        if (!val || typeof val !== 'string') return;
        const kNorm = k.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
        const isExcluded = kNorm.includes('fabric') || kNorm.includes('retimbr') || kNorm.includes('hidra') || kNorm.includes('proxim') || kNorm.includes('caduc') || kNorm.includes('alta') || kNorm.includes('baja');
        if (isExcluded) return;

        if (kNorm.includes('revis') || kNorm.includes('inspecc') || kNorm.includes('fecharevis') || kNorm.includes('fechaderevis')) {
          const d = parseFecha(val);
          if (d) fechasEncontradas.push(d);
        }
      });
    });
  }

  if (fechasEncontradas.length === 0 && fallbackDateStr) {
    const dFallback = parseFecha(fallbackDateStr);
    if (dFallback) fechasEncontradas.push(dFallback);
  }

  let ultimaFecha: Date;
  if (fechasEncontradas.length > 0) {
    ultimaFecha = new Date(Math.max(...fechasEncontradas.map(d => d.getTime())));
  } else {
    ultimaFecha = new Date();
  }

  const dd = String(ultimaFecha.getDate()).padStart(2, '0');
  const mm = String(ultimaFecha.getMonth() + 1).padStart(2, '0');
  const yyyy = String(ultimaFecha.getFullYear());
  const fechaStr = `${dd}/${mm}/${yyyy}`;
  const fechaISO = `${yyyy}-${mm}-${dd}`;

  return { fechaStr, fechaDate: ultimaFecha, fechaISO };
}

export const generarActaExtintoresPDF = async (
  cliente: Record<string, any>,
  centro: Record<string, any>,
  sistemas: Record<string, any>[],
  equiposTodos: Record<string, any>[],
  numeroMantenimiento?: string,
  tecnicoNombre?: string,
  anomalyTextColor: [number, number, number] = [200, 0, 0],
  firmaCliente?: string,
  firmaTecnico?: string,
  nombreFirmante?: string,
  checklistItemsPorSistema?: Record<string, any[]>,
  empresa?: Record<string, any>,
  noSave?: boolean,
  observacionesTecnico?: string
) => {
  const doc = new jsPDF('landscape');
  const pageWidth = doc.internal.pageSize.getWidth();
  const empData = normalizarDatosEmpresa(empresa, centro?.empresaId);
  const { fechaStr: fechaRevisionDoc, fechaISO: fechaRevisionISO } = obtenerUltimaFechaRevision(equiposTodos, checklistItemsPorSistema);

  const firmaIngenieroBase64Raw = await fetchImageToBase64(empData?.ingenieroFirmaUrl || empData?.firmaIngenieroBase64 || empData?.firmaUrl);
  const logoDataRaw = await fetchImageToBase64(empData?.logoUrl);
  const selloEmpresaBase64Raw = await fetchImageToBase64(empData?.selloUrl);
  const gremioLogoRaw = await fetchImageToBase64(logoGrimecBase64 || empData?.gremioLogoUrl);

  const { base64: logoData } = await optimizarImagenParaPDF(logoDataRaw, 800, 0.75);
  const { base64: firmaIngenieroBase64 } = await optimizarImagenParaPDF(firmaIngenieroBase64Raw, 600, 0.7, true);
  const { base64: selloEmpresaBase64 } = await optimizarImagenParaPDF(selloEmpresaBase64Raw, 800, 0.75);
  const { base64: gremioLogoData } = await optimizarImagenParaPDF(gremioLogoRaw, 800, 0.75);

  // Cargar categorías de sistemas para obtener iconos correctos
  let categoriasSistema: any[] = [];
  try {
    const dbCats = await getSistemasCategorias();
    if (dbCats && dbCats.length > 0) {
      categoriasSistema = dbCats;
    }
  } catch (err) {
    console.error("Error fetching system categories from Firestore in pdfGenerator:", err);
  }
  if (categoriasSistema.length === 0) {
    try {
      const savedCats = typeof localStorage !== 'undefined' ? localStorage.getItem('firecheck_db_sistemas_categorias') : null;
      if (savedCats) {
        categoriasSistema = JSON.parse(savedCats);
      }
    } catch (err) {
      console.error("Error loading system categories from localStorage in pdfGenerator:", err);
    }
  }

  // ============ FIRST PAGE: INFO PAGE (REDISEÑO ELEGANTE) ============
  const drawInfoPage = async () => {
    // ── Logo (esquina superior derecha) ──
    if (logoData) {
      try {
        const logoProps = doc.getImageProperties(logoData);
        const maxLogoWidth = 65;
        const maxLogoHeight = 16;
        const logoRatio = logoProps.width / logoProps.height;
        const logoWidth = Math.min(maxLogoWidth, maxLogoHeight * logoRatio);
        const logoHeight = logoWidth / logoRatio;
        const format = getImageFormat(logoData);
        doc.addImage(logoData, format, pageWidth - 14 - logoWidth, 12, logoWidth, logoHeight);
      } catch (err) {
        console.error("Error drawing logo on cover page:", err);
      }
    }

    // ── Logo GRIMEC (esquina superior izquierda en portada) ──
    if (gremioLogoData) {
      try {
        const gremioProps = doc.getImageProperties(gremioLogoData);
        const maxGremioWidth = 22;
        const maxGremioHeight = 22;
        const gremioRatio = (gremioProps.width && gremioProps.height) ? (gremioProps.width / gremioProps.height) : 1;
        const gremioWidth = Math.min(maxGremioWidth, maxGremioHeight * gremioRatio);
        const gremioHeight = gremioWidth / gremioRatio;
        const gremioFormat = getImageFormat(gremioLogoData);
        doc.addImage(gremioLogoData, gremioFormat, 14, 10, gremioWidth, gremioHeight);
      } catch (err) {
        console.error("Error drawing gremio logo on cover page:", err);
      }
    }

    // ── Título principal ──
    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.setTextColor(30, 30, 30);
    doc.text('ACTA DE REVISIÓN', pageWidth / 2, 22, { align: 'center' });

    // ── Número de acta y fecha (debajo del título) ──
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(80, 80, 80);
    doc.text(`N.º Acta: ${numeroMantenimiento || '—'}  -  Fecha: ${fechaRevisionDoc}`, pageWidth / 2, 30, { align: 'center' });

    // ── Línea decorativa doble ──
    doc.setDrawColor(128, 0, 32);
    doc.setLineWidth(0.6);
    doc.line(14, 36, pageWidth - 14, 36);
    doc.setDrawColor(128, 0, 32);
    doc.setLineWidth(0.2);
    doc.line(14, 37.5, pageWidth - 14, 37.5);

    // ── Texto normativo Real Decreto 513/2017 (bajo la línea decorativa) ──
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.0);
    doc.setTextColor(100, 100, 100);
    const subtitleText = 'Mantenimientos realizados según el programa de mantenimiento preventivo establecido por la norma en el reglamento de instalaciones contra incendios aprobado por el Real Decreto 513/2017 del 22 de mayo.';
    doc.text(subtitleText, pageWidth / 2, 44, { align: 'center' });

    // ── SECCIÓN: DATOS DEL CLIENTE Y CENTRO (dos columnas) ──
    let y = 52;
    const col1X = 14;
    const col2X = pageWidth / 2 + 4;

    // Título de sección
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10.5);
    doc.setTextColor(50, 50, 50);
    doc.text('DATOS DEL CLIENTE Y CENTRO', 14, y + 3);
    y += 5;

    // Línea sutil bajo el título
    doc.setDrawColor(128, 0, 32);
    doc.setLineWidth(0.2);
    doc.line(14, y, pageWidth - 14, y);
    y += 5;

    // Columna izquierda: Cliente
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.0);
    doc.setTextColor(50, 50, 50);
    doc.text('DATOS CLIENTE', col1X, y);
    const clientStartY = y;
    y += 5.0;

    const cliData = [
      { label: 'Cliente:', value: cliente?.nombre || '—' },
      { label: 'CIF:', value: cliente?.cif || '—' },
      { label: 'Dirección:', value: cliente?.direccion || '—' },
      { 
        label: 'Población:', 
        value: `${cliente?.poblacion || ''}${cliente?.provincia ? ', ' + cliente.provincia : ''}${cliente?.cp ? ' - ' + cliente.cp : ''}` || '—' 
      },
      { label: 'Teléfono:', value: cliente?.telefono || '—' },
      { label: 'Email:', value: cliente?.correo || '—' },
      { label: 'Contacto:', value: cliente?.contacto || '—' },
    ];

    // Calcular el ancho máximo de las etiquetas para alinearlas a la misma columna
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.2);
    const maxLabelW = Math.max(...cliData.map(item => doc.getTextWidth(item.label)));

    cliData.forEach(item => {
      // 1. Dibujar Label en Bold
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.2);
      doc.setTextColor(50, 50, 50);
      doc.text(item.label, col1X, y);
      
      // 2. Dibujar Value en Regular/Normal
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.2);
      doc.setTextColor(80, 80, 80);
      doc.text(item.value, col1X + maxLabelW + 2, y);
      
      y += 4.4;
    });

    // Columna derecha: Centro
    const cenY = clientStartY; // misma posición Y que cliente
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.0);
    doc.setTextColor(50, 50, 50);
    doc.text('DATOS DEL CENTRO', col2X, cenY);
    let cy = cenY + 5.0;

    const cenData = [
      { label: 'Centro:', value: centro?.nombre || '—' },
      { label: 'Dirección:', value: centro?.direccion || '—' },
      { 
        label: 'Población:', 
        value: `${centro?.poblacion || ''}${centro?.provincia ? ', ' + centro.provincia : ''}${centro?.cp ? ' - ' + centro.cp : ''}` || '—' 
      },
      { label: 'Teléfono:', value: centro?.telefono || '—' },
      { label: 'Email:', value: centro?.correo || '—' },
      { label: 'Contacto:', value: centro?.contacto || '—' },
    ];

    // Calcular el ancho máximo de las etiquetas para alinearlas a la misma columna
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.2);
    const maxCenLabelW = Math.max(...cenData.map(item => doc.getTextWidth(item.label)));

    cenData.forEach(item => {
      // 1. Dibujar Label en Bold
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.2);
      doc.setTextColor(50, 50, 50);
      doc.text(item.label, col2X, cy);
      
      // 2. Dibujar Value en Regular/Normal
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.2);
      doc.setTextColor(80, 80, 80);
      doc.text(item.value, col2X + maxCenLabelW + 2, cy);
      
      cy += 4.4;
    });

    // ── SECCIÓN: INFORMACIÓN DEL MANTENIMIENTO ──
    y = Math.max(y, cy) + 5;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10.5);
    doc.setTextColor(50, 50, 50);
    doc.text('INFORMACIÓN DEL MANTENIMIENTO', 14, y + 3);
    y += 5;

    doc.setDrawColor(128, 0, 32);
    doc.setLineWidth(0.2);
    doc.line(14, y, pageWidth - 14, y);
    y += 5;

    const periodicidad: string[] = centro?.periodicidad || [];
    const mesRevision: string = (centro?.mesesRevision && centro.mesesRevision.length > 0) ? centro.mesesRevision[0] : '';

    // Buscar habilitación del técnico en localStorage
    const habilitacionTecnico = (() => {
      try {
        const stored = localStorage.getItem('firecheck_db_tecnicos');
        if (stored && tecnicoNombre) {
          const list: any[] = JSON.parse(stored);
          const match = list.find(t => {
            const full = `${t.nombre ?? ''} ${t.apellidos ?? ''}`.trim();
            return full.toLowerCase() === tecnicoNombre.trim().toLowerCase();
          });
          return match?.habilitacion || match?.numHabilitacion || match?.habilitacionNum || match?.carnet || '';
        }
      } catch (e) {
        console.error("Error looking up technician habilitation:", e);
      }
      return '';
    })();

    // Calcular revisiones programadas
    let revList = '';
    if (mesRevision) {
      const idx = MESES.indexOf(mesRevision);
      if (idx >= 0) {
        if (periodicidad.includes('Anual')) revList += mesRevision;
        if (periodicidad.includes('Trimestral')) {
          if (revList) revList += ' | ';
          revList += [3, 6, 9].map(offset => MESES[(idx + offset) % 12]).join(', ');
        }
        if (periodicidad.includes('Mensual')) {
          if (revList) revList += ' | ';
          revList += 'Mensual';
        }
      }
    }
    if (!revList) revList = periodicidad.join(', ') || 'No definidas';

    // Tabla de información en dos columnas (3 filas x 2 columnas)
    const infoFields: [string, string][] = [
      ['N.º de mantenimiento:', numeroMantenimiento || '—'],
      ['Técnico asignado:', tecnicoNombre || 'No asignado'],
      ['Fecha del mantenimiento:', fechaRevisionDoc],
      ['N.º Habilitación:', habilitacionTecnico || 'No especificado'],
      ['Periodicidad contratada:', periodicidad.length > 0 ? periodicidad.join(', ') : 'No definida'],
      ['Revisiones programadas:', revList],
    ];

    doc.setFontSize(8.2);
    let iy = y + 2;
    infoFields.forEach(([label, value], i) => {
      const colX = (i % 2 === 0) ? col1X : col2X;
      const rowY = iy + Math.floor(i / 2) * 6.0;

      doc.setFont("helvetica", "bold");
      doc.setTextColor(80, 80, 80);
      doc.text(label, colX, rowY);

      doc.setFont("helvetica", "normal");
      doc.setTextColor(50, 50, 50);
      doc.text(value, colX + 42, rowY);
    });

    // ── SECCIÓN: EMPRESA MANTENEDORA ──
    y = iy + 20;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10.5);
    doc.setTextColor(50, 50, 50);
    doc.text('EMPRESA MANTENEDORA', 14, y + 3);
    y += 5;

    doc.setDrawColor(128, 0, 32);
    doc.setLineWidth(0.2);
    doc.line(14, y, pageWidth - 14, y);
    y += 5;

    const empNombre = empData?.nombre || 'ABANFOC S.L.';
    const empCif = empData?.cif || '-';
    const empRasic = empData?.rasic || '-';
    const empDir = empData?.direccion || '-';
    const empLocParts = [empData?.poblacion, empData?.provincia, empData?.cp].filter(p => p && p !== '-');
    const empLoc = empLocParts.length > 0 ? empLocParts.join(', ') : '-';
    const empTel = empData?.telefono || '-';
    const empMail = empData?.correo || empData?.email || '-';

    const empLines = [
      { label: 'Empresa:', value: empNombre },
      { label: 'CIF:', value: empCif },
      { label: 'RASIC:', value: empRasic },
      { label: 'Dirección:', value: empDir },
      { label: 'Población:', value: empLoc },
      { label: 'Teléfono:', value: empTel },
      { label: 'Email:', value: empMail }
    ];

    // Calcular el ancho máximo de las etiquetas para alinearlas a la misma columna
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.2);
    const maxEmpLabelW = Math.max(...empLines.map(item => doc.getTextWidth(item.label)));

    empLines.forEach(item => {
      // 1. Dibujar Label en Bold
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.2);
      doc.setTextColor(50, 50, 50);
      doc.text(item.label, col1X, y);

      // 2. Dibujar Value en Normal
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.2);
      doc.setTextColor(80, 80, 80);
      doc.text(item.value, col1X + maxEmpLabelW + 2, y);

      y += 4.3;
    });

    // Bottom logo removed from cover page

    // ── Sello de empresa (esquina inferior derecha, encima del pie de página) ──
    if (selloEmpresaBase64) {
      try {
        const selloProps = doc.getImageProperties(selloEmpresaBase64);
        const maxSelloWidth = 55;
        const maxSelloHeight = 40;
        const selloRatio = selloProps.width / selloProps.height;
        const selloWidth = Math.min(maxSelloWidth, maxSelloHeight * selloRatio);
        const selloHeight = selloWidth / selloRatio;
        const format = getImageFormat(selloEmpresaBase64);
        doc.addImage(selloEmpresaBase64, format, pageWidth - 14 - selloWidth, 182 - selloHeight, selloWidth, selloHeight);
      } catch (err) {
        console.error("Error adding company stamp to PDF:", err);
      }
    }



    // ── Sello / firma digital (esquina inferior derecha) ──
    doc.setFont("helvetica", "italic");
    doc.setFontSize(7.5);
    doc.setTextColor(150, 150, 150);
    doc.text('Documento generado electrónicamente', pageWidth - 14, 185, { align: 'right' });
    doc.text(`Fecha de emisión: ${fechaRevisionDoc}`, pageWidth - 14, 189, { align: 'right' });
  };

  await drawInfoPage();

  // ============ PÁGINA 2: ÍNDICE CLICABLE Y MARCADORES ============
  const drawnTablePages = new Set<number>();
//@ts-ignore
  const infoPageEndY = 125;
  doc.addPage(); // Reserva página 2 exclusivamente para el índice
  doc.setPage(2);
  drawnTablePages.add(2);

  interface SystemStartInfo {
    id: string;
    nombre: string;
    equiposCount: number;
    pageNumber: number;
  }
  const systemStartPages: SystemStartInfo[] = [];

  const drawTableHeader = (pageNum: number) => {
    if (pageNum <= 1) return;

    const originalPage = (doc.internal as any).getCurrentPageInfo().pageNumber;
    doc.setPage(pageNum);

    if (logoData) {
      try {
        const logoProps = doc.getImageProperties(logoData);
        const maxLogoWidth = 45;
        const maxLogoHeight = 11;
        const logoRatio = logoProps.width / logoProps.height;
        const logoWidth = Math.min(maxLogoWidth, maxLogoHeight * logoRatio);
        const logoHeight = logoWidth / logoRatio;
        const format = getImageFormat(logoData);
        doc.addImage(logoData, format, pageWidth - 14 - logoWidth, 11, logoWidth, logoHeight);
      } catch (err) {
        console.error("Error drawing logo in header:", err);
      }
    }

    // ── Logo de GRIMEC (esquina superior izquierda en páginas interiores) ──
    if (gremioLogoData) {
      try {
        const gremioProps = doc.getImageProperties(gremioLogoData);
        const maxGremioWidth = 20;
        const maxGremioHeight = 20;
        const gremioRatio = (gremioProps.width && gremioProps.height) ? (gremioProps.width / gremioProps.height) : 1;
        const gremioWidth = Math.min(maxGremioWidth, maxGremioHeight * gremioRatio);
        const gremioHeight = gremioWidth / gremioRatio;
        const gremioFormat = getImageFormat(gremioLogoData);
        const gremioY = 4.0;
        doc.addImage(gremioLogoData, gremioFormat, 14, gremioY, gremioWidth, gremioHeight);
      } catch (err) {
        console.error("Error drawing gremio logo in header:", err);
      }
    }

    doc.setTextColor(0, 0, 0);
    doc.setDrawColor(0, 0, 0);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.text('ACTA DE REVISIÓN - SISTEMAS DE PROTECCIÓN CONTRA INCENDIOS', pageWidth / 2, 14, { align: 'center' });
    doc.setFont("helvetica", "italic");
    doc.setFontSize(9);
    doc.text(`${cliente?.nombre || ''} | ${centro?.nombre || ''}`, pageWidth / 2, 22, { align: 'center' });
    doc.setLineWidth(0.3);
    doc.line(14, 26, pageWidth - 14, 26);

    doc.setPage(originalPage);
  };

  const getMark = (val: any) => {
    if (val === true || (typeof val === 'string' && val.trim().toLowerCase() === 'true')) return 'TICK';
    if (val === false || (typeof val === 'string' && val.trim().toLowerCase() === 'false')) return 'X';
    if (typeof val === 'string' || typeof val === 'number') {
        const str = val.toString().trim();
        if (str.toLowerCase() === 'true') return 'TICK';
        if (str.toLowerCase() === 'false') return 'X';
        return str !== '' ? str : '-';
    }
    return '-';
  };

  const drawPumpCurveChart = (
    doc: any,
    x: number,
    y: number,
    width: number,
    height: number,
    points: { x: number; y: number }[],
    currNominalCaudal?: number,
    currNominalPresion?: number
  ) => {
    // Buscar nominales en Abastecimiento
    const eqAbast = equiposTodos.find(e => {
      const sist = sistemas.find(s => s.id === e.sistemaId);
      const name = (sist?.nombre || '').toUpperCase();
      return name.includes('ABAST') || name.includes('SALA DE BOMBAS');
    });

    let nominalCaudal = 0;
    let nominalPresion = 0;

    if (eqAbast) {
      // Buscar claves nominales dinámicamente si tenemos checklistItemsPorSistema
      let caudalNominalKey = '';
      let presionNominalKey = '';

      if (checklistItemsPorSistema) {
        const abastSistId = Object.keys(checklistItemsPorSistema).find(sId => {
          const sist = sistemas.find(s => s.id === sId);
          const sName = (sist?.nombre || '').toUpperCase();
          return sName.includes('ABAST') || sName.includes('SALA DE BOMBAS');
        });

        if (abastSistId) {
          const items = checklistItemsPorSistema[abastSistId];
          const caudalItem = items.find(i => {
            const lbl = (i.label || '').toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
            return lbl.includes('caudal') && lbl.includes('nominal');
          });
          if (caudalItem) caudalNominalKey = caudalItem.key;

          const presionItem = items.find(i => {
            const lbl = (i.label || '').toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
            return lbl.includes('presion') && lbl.includes('nominal');
          });
          if (presionItem) presionNominalKey = presionItem.key;
        }
      }

      if (caudalNominalKey && eqAbast[caudalNominalKey]) {
        nominalCaudal = parseFloat(String(eqAbast[caudalNominalKey]).replace(',', '.'));
      }
      if (presionNominalKey && eqAbast[presionNominalKey]) {
        nominalPresion = parseFloat(String(eqAbast[presionNominalKey]).replace(',', '.'));
      }

      // Fallback: buscar por texto de clave
      if (!nominalCaudal || isNaN(nominalCaudal)) {
        for (const k of Object.keys(eqAbast)) {
          if (k.toLowerCase().includes('caudal') && !k.toLowerCase().includes('jockey') && !k.toLowerCase().includes('electric')) {
            const val = parseFloat(String(eqAbast[k]).replace(',', '.'));
            if (!isNaN(val) && val > 0) {
              nominalCaudal = val;
              break;
            }
          }
        }
      }
      if (!nominalPresion || isNaN(nominalPresion)) {
        for (const k of Object.keys(eqAbast)) {
          if (k.toLowerCase().includes('presion') && !k.toLowerCase().includes('jockey') && !k.toLowerCase().includes('electric')) {
            const val = parseFloat(String(eqAbast[k]).replace(',', '.'));
            if (!isNaN(val) && val > 0) {
              nominalPresion = val;
              break;
            }
          }
        }
      }
    }

    const refNomCaudal = currNominalCaudal || nominalCaudal;
    const refNomPresion = currNominalPresion || nominalPresion;

    const sortedPoints = [...points].sort((a, b) => a.x - b.x);
    const maxCaudal = Math.max(...sortedPoints.map(p => p.x), 0);
    const referenceCaudal = maxCaudal > 0 ? maxCaudal : (refNomCaudal || 100);
    const maxX = referenceCaudal * 1.25;

    const maxPresion = Math.max(...sortedPoints.map(p => p.y), 0);
    const referencePresion = Math.max(maxPresion, refNomPresion || 10);
    const maxY = referencePresion * 1.5;

    const roundMaxX = Math.ceil(maxX / 10) * 10;
    const roundMaxY = Math.ceil(maxY / 2) * 2;

    const paddingLeft = 14;
    const paddingRight = 14;
    const paddingTop = 7;
    const paddingBottom = 10;

    const chartW = width - paddingLeft - paddingRight; // 269 - 28 = 241
    const chartH = (height - 6.5) - paddingTop - paddingBottom; // height - 23.5

    // 1. Dibujar fondo blanco y borde exterior de todo el bloque
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(220, 220, 220);
    doc.setLineWidth(0.3);
    doc.rect(x, y, width, height, 'FD');

    // 2. Dibujar la cabecera (rectángulo relleno en color burdeos, altura 6.5mm)
    doc.setFillColor(128, 0, 32);
    doc.rect(x, y, width, 6.5, 'F');

    // Separación de cabecera
    doc.setDrawColor(128, 0, 32);
    doc.setLineWidth(0.3);
    doc.line(x, y + 6.5, x + width, y + 6.5);

    // Texto de la cabecera
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(255, 255, 255);
    doc.text("12.1 GRÁFICO DE LA CURVA DE RENDIMIENTO EN CAUDAL Y PRESIÓN", x + 3, y + 4.3);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(6.5);
    doc.setTextColor(100, 100, 100);

    for (let i = 0; i <= 5; i++) {
      const valY = (roundMaxY / 5) * i;
      const py = y + 6.5 + paddingTop + chartH - (chartH * (valY / roundMaxY));
      if (i > 0 && i < 5) {
        doc.setDrawColor(240, 240, 240);
        doc.line(x + paddingLeft, py, x + paddingLeft + chartW, py);
      }
      doc.text(valY.toFixed(1), x + paddingLeft - 2, py + 1.5, { align: 'right' });
    }

    for (let i = 0; i <= 5; i++) {
      const valX = (roundMaxX / 5) * i;
      const px = x + paddingLeft + (chartW * (valX / roundMaxX));
      if (i > 0 && i < 5) {
        doc.setDrawColor(240, 240, 240);
        doc.line(px, y + 6.5 + paddingTop, px, y + 6.5 + paddingTop + chartH);
      }
      doc.text(valX.toFixed(0), px, y + 6.5 + paddingTop + chartH + 6.5, { align: 'center' });
    }

    // Dibujar punto nominal en verde si existe
    const scaleX = (val: number) => x + paddingLeft + (chartW * (val / roundMaxX));
    const scaleY = (val: number) => y + 6.5 + paddingTop + chartH - (chartH * (val / roundMaxY));

    if (refNomCaudal > 0) {
      const px = scaleX(refNomCaudal);
      doc.setDrawColor(16, 185, 129); // Verde
      doc.setLineWidth(0.4);
      if (typeof doc.setLineDashPattern === 'function') doc.setLineDashPattern([2, 2], 0);
      else if (typeof doc.setLineDash === 'function') doc.setLineDash([2, 2], 0);
      doc.line(px, y + 6.5 + paddingTop, px, y + 6.5 + paddingTop + chartH);
      
      doc.setFont("helvetica", "bold");
      doc.setFontSize(5.5);
      doc.setTextColor(16, 185, 129);
      doc.text(`Q Nom: ${refNomCaudal} m3/h`, px + 1.5, y + 6.5 + paddingTop + 8);
    }
    if (refNomPresion > 0) {
      const py = scaleY(refNomPresion);
      doc.setDrawColor(16, 185, 129);
      doc.setLineWidth(0.4);
      if (typeof doc.setLineDashPattern === 'function') doc.setLineDashPattern([2, 2], 0);
      else if (typeof doc.setLineDash === 'function') doc.setLineDash([2, 2], 0);
      doc.line(x + paddingLeft, py, x + paddingLeft + chartW, py);

      doc.setFont("helvetica", "bold");
      doc.setFontSize(5.5);
      doc.setTextColor(16, 185, 129);
      doc.text(`P Nom: ${refNomPresion} bar`, x + paddingLeft + chartW - 2, py - 1.5, { align: 'right' });
    }
    if (refNomCaudal > 0 && refNomPresion > 0) {
      doc.setFillColor(16, 185, 129);
      doc.circle(scaleX(refNomCaudal), scaleY(refNomPresion), 0.8, 'FD'); // Más discreto
    }
    
    // Restaurar línea sólida
    if (typeof doc.setLineDashPattern === 'function') doc.setLineDashPattern([], 0);
    else if (typeof doc.setLineDash === 'function') doc.setLineDash([], 0);

    doc.setDrawColor(100, 110, 120);
    doc.setLineWidth(0.5);
    doc.line(x + paddingLeft, y + 6.5 + paddingTop, x + paddingLeft, y + 6.5 + paddingTop + chartH);
    doc.line(x + paddingLeft, y + 6.5 + paddingTop + chartH, x + paddingLeft + chartW, y + 6.5 + paddingTop + chartH);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(6);
    doc.setTextColor(80, 80, 80);
    doc.text('Presión (bar)', x + 2, y + 6.5 + paddingTop - 2.5);
    doc.text('Q (m³/h)', x + paddingLeft + chartW + 1.5, y + 6.5 + paddingTop + chartH + 1.5, { align: 'left' });

    doc.setDrawColor(128, 0, 32);
    doc.setLineWidth(0.5); // Línea del gráfico más fina

    // Dibujar curva suavizada usando interpolación cúbica de Hermite (segmentos pequeños de línea)
    const nPts = sortedPoints.length;
    const mPts: number[] = Array(nPts).fill(0);
    for (let i = 0; i < nPts; i++) {
      if (i === 0) {
        mPts[i] = (sortedPoints[1].y - sortedPoints[0].y) / (sortedPoints[1].x - sortedPoints[0].x);
      } else if (i === nPts - 1) {
        mPts[i] = (sortedPoints[nPts-1].y - sortedPoints[nPts-2].y) / (sortedPoints[nPts-1].x - sortedPoints[nPts-2].x);
      } else {
        const slopeLeft = (sortedPoints[i].y - sortedPoints[i-1].y) / (sortedPoints[i].x - sortedPoints[i-1].x);
        const slopeRight = (sortedPoints[i+1].y - sortedPoints[i].y) / (sortedPoints[i+1].x - sortedPoints[i].x);
        mPts[i] = (slopeLeft + slopeRight) / 2;
      }
    }

    for (let i = 0; i < nPts - 1; i++) {
      const p0 = sortedPoints[i];
      const p1 = sortedPoints[i + 1];
      const dx = p1.x - p0.x;
      
      let lastX = scaleX(p0.x);
      let lastY = scaleY(p0.y);
      const steps = 30; // 30 segmentos para máxima suavidad
      for (let j = 1; j <= steps; j++) {
        const t = j / steps;
        // Funciones base de Hermite
        const h00 = 2 * Math.pow(t, 3) - 3 * Math.pow(t, 2) + 1;
        const h10 = Math.pow(t, 3) - 2 * Math.pow(t, 2) + t;
        const h01 = -2 * Math.pow(t, 3) + 3 * Math.pow(t, 2);
        const h11 = Math.pow(t, 3) - Math.pow(t, 2);
        
        const interpolatedX = p0.x + t * dx;
        const interpolatedY = h00 * p0.y + h10 * dx * mPts[i] + h01 * p1.y + h11 * dx * mPts[i+1];
        
        const currX = scaleX(interpolatedX);
        const currY = scaleY(interpolatedY);
        doc.line(lastX, lastY, currX, currY);
        lastX = currX;
        lastY = currY;
      }
    }

    doc.setFillColor(128, 0, 32);
    sortedPoints.forEach(p => {
      doc.circle(scaleX(p.x), scaleY(p.y), 0.8, 'FD'); // Puntos más discretos (0.8 en lugar de 1.5)
      doc.setFont("helvetica", "bold");
      doc.setFontSize(5.5); // Texto más discreto (5.5 en lugar de 6.5)
      doc.setTextColor(128, 0, 32);
      doc.text(`${p.y.toFixed(1)}`, scaleX(p.x), scaleY(p.y) - 2.5, { align: 'center' }); // Offset ajustado a 2.5
    });
  };

  const renderSection = async (title: string, equipos: any[], isBie: boolean, currentY: number, iconoBase64?: string, sistemaId?: string) => {
    if (equipos.length === 0) return currentY;
    const nombreSistemaUpper = title.toUpperCase();

    const normalizeLocal = (str: string) => {
      return (str || '')
        .toLowerCase()
        .replace(/[áäàâ]/g, 'a')
        .replace(/[éëèê]/g, 'e')
        .replace(/[íïìî]/g, 'i')
        .replace(/[óöòô]/g, 'o')
        .replace(/[úüùû]/g, 'u')
        .replace(/ñ/g, 'n')
        .trim();
    };

    let checkItemsDeSistema: any[] = (checklistItemsPorSistema && sistemaId && checklistItemsPorSistema[sistemaId]) ? checklistItemsPorSistema[sistemaId] : [];
    if ((!checkItemsDeSistema || checkItemsDeSistema.length === 0) && checklistItemsPorSistema) {
      const matchKey = Object.keys(checklistItemsPorSistema).find(k => {
        if (k === sistemaId) return true;
        const items = checklistItemsPorSistema[k];
        if (Array.isArray(items) && items.length > 0) {
          const first = items[0];
          if (first && first.sistemaId === sistemaId) return true;
          if (first && first.sistemaNombre && normalizeLocal(first.sistemaNombre) === normalizeLocal(title)) return true;
          if ((nombreSistemaUpper.includes('CANON') || nombreSistemaUpper.includes('CAÑON') || nombreSistemaUpper.includes('MONITOR')) && items.some((it: any) => {
            const l = normalizeLocal(it.label || '');
            return l.includes('canon') || l.includes('cañon') || l.includes('espumogeno') || l.includes('espumógeno') || l.includes('monitor');
          })) return true;
        }
        return false;
      });
      if (matchKey && Array.isArray(checklistItemsPorSistema[matchKey])) {
        checkItemsDeSistema = checklistItemsPorSistema[matchKey];
      }
    }

    const esBomba = nombreSistemaUpper.includes('BOMBA') || nombreSistemaUpper.includes('DIESEL') || nombreSistemaUpper.includes('GASOIL') || nombreSistemaUpper.includes('ELECTRICA') || nombreSistemaUpper.includes('ELÉCTRICA') || nombreSistemaUpper.includes('JOCKEY') || nombreSistemaUpper.includes('ABASTECIMIENTO') || nombreSistemaUpper.includes('SALA DE BOMBAS');
    const esAspiracion = !esBomba && (
      nombreSistemaUpper.includes('ASPIRAC') ||
      nombreSistemaUpper.includes('ASD') ||
      equipos.some(eq => {
        const sNom = (eq.sistemaNombre || '').toLowerCase();
        const eqTipo = (eq.tipo || '').toLowerCase();
        return sNom.includes('aspirac') || sNom.includes('asd') || eqTipo.includes('aspirac') || eqTipo.includes('asd');
      })
    );
    const esFuenteAlimentacion = !esBomba && (
      nombreSistemaUpper.includes('FUENTE') && (nombreSistemaUpper.includes('ALIMENTA') || nombreSistemaUpper.includes('AUXILIAR')) ||
      equipos.some(eq => {
        const sNom = (eq.sistemaNombre || '').toLowerCase();
        const eqTipo = (eq.tipo || '').toLowerCase();
        return (sNom.includes('fuente') && (sNom.includes('alimenta') || sNom.includes('auxiliar'))) ||
               (eqTipo.includes('fuente') && (eqTipo.includes('alimenta') || eqTipo.includes('auxiliar')));
      })
    );
    const esExtintor = nombreSistemaUpper.includes('EXTINTOR');
    const esBie = nombreSistemaUpper.includes('BIE') || nombreSistemaUpper.includes('BOCA');
    const esPuertasRF = nombreSistemaUpper.includes('PUERTA') || nombreSistemaUpper.includes('CORTAFUEGO') || nombreSistemaUpper.includes('RF');
    const esCasetas = nombreSistemaUpper.includes('CASETA') || nombreSistemaUpper.includes('DOTACION') || nombreSistemaUpper.includes('DOTACIÓN');
    const esHidrante = nombreSistemaUpper.includes('HIDRANTE') && !esCasetas;
    const esCanonMonitor = (nombreSistemaUpper.includes('CANON') || nombreSistemaUpper.includes('CAÑON') || nombreSistemaUpper.includes('CAÑÓN') || nombreSistemaUpper.includes('MONITOR')) && (nombreSistemaUpper.includes('MONITOR') || nombreSistemaUpper.includes('ESPUMA'));
    const esAlumbrado = nombreSistemaUpper.includes('ALUMBRADO') || nombreSistemaUpper.includes('EMERGENCIA');
    const esSenalizacion = !esBomba && (nombreSistemaUpper.includes('SENALIZ') || nombreSistemaUpper.includes('SEÑALIZ'));
    const esSistemaVerticalPuro = !esExtintor && !esBie && !esPuertasRF && !esHidrante && !esCasetas && !esCanonMonitor && !esAlumbrado && !esAspiracion && !esFuenteAlimentacion && !esSenalizacion;

    const repetirHeaderPorEquipo = (nombreSistemaUpper.includes('DETECCI') && !esAspiracion) || nombreSistemaUpper.includes('ROCIADOR') || nombreSistemaUpper.includes('PUESTO') || nombreSistemaUpper.includes('SPRINKLER') || esBomba || esSistemaVerticalPuro;

    const getLineasAnomalias = (eq: any): string[] => {
      const checksFallados = checkItems
        .filter(item => {
          const val = eq[item.key];
          if (val === false || (typeof val === 'string' && String(val).trim().toLowerCase() === 'false')) return true;
          if (typeof val === 'string') {
            const vUp = val.toUpperCase().trim();
            return vUp === 'NO CORRECTO' || vUp.includes('NO CORRECTO') || vUp === 'INCORRECTO' || vUp === 'NO CONFORME' || vUp === 'DEFECTUOSO' || vUp === 'MAL' || vUp === 'NO';
          }
          return false;
        })
        .map(item => item.label || '');

      const anomaliasItem = checkItemsDeSistema.find(item => {
        const lbl = (item.label || '').toLowerCase();
        return lbl.includes('anomal') || ((lbl.includes('notas') || lbl.includes('observaci')) && !checkItemsDeSistema.some(i => (i.label||'').toLowerCase().includes('anomal')));
      });
      let anomaliasValue = anomaliasItem && eq[anomaliasItem.key] ? String(eq[anomaliasItem.key]).trim() : '';
      if (!anomaliasValue) {
        for (const k of Object.keys(eq)) {
          const kLower = k.toLowerCase();
          if ((kLower.includes('anomal') || kLower.includes('nota')) && kLower !== 'observaciones') {
            if (typeof eq[k] === 'string' && eq[k].trim() !== '') {
              anomaliasValue = eq[k].trim();
              break;
            }
          }
        }
      }

      let rawText = '';
      if (eq.anomalias && typeof eq.anomalias === 'string' && eq.anomalias.trim() !== '') {
        rawText = eq.anomalias;
        if (anomaliasValue && !rawText.includes(anomaliasValue)) {
          rawText = `${rawText}\n${anomaliasValue}`;
        }
      } else {
        const fallosStr = checksFallados.length > 0 ? `Falló en: ${checksFallados.join(', ')}.` : '';
        if (anomaliasValue) {
          rawText = fallosStr 
            ? `${fallosStr} ${anomaliasValue}` 
            : anomaliasValue;
        } else {
          rawText = fallosStr || '';
        }
      }

      let lines: string[] = [];
      const firstSplit = rawText.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
      firstSplit.forEach(chunk => {
        const subSplit = chunk.split(/,\s*(?=\d+\.\d+)/).map(s => s.trim()).filter(Boolean);
        lines.push(...subSplit);
      });

      // Los sistemas y equipos que NO sean extintores ni BIEs (ej. Bombas, Espuma, etc.) jamás deben contener anomalías automáticas de extintor ni BIE
      const sistOEquipoExtintor = (title || '').toLowerCase().includes('extintor') || (eq.nombre || '').toLowerCase().includes('extintor') || (eq.tipo || '').toLowerCase().includes('extintor');
      const sistOEquipoBie = (title || '').toLowerCase().includes('bie') || (title || '').toLowerCase().includes('boca') || (eq.nombre || '').toLowerCase().includes('bie') || (eq.tipo || '').toLowerCase().includes('bie');
      if (!sistOEquipoExtintor && !sistOEquipoBie) {
        lines = lines.filter(line => {
          const lLow = line.toLowerCase();
          return !lLow.includes('extintor caducado') &&
                 !lLow.includes('extintor necesita retimbr') &&
                 !lLow.includes('bie caducado') &&
                 !lLow.includes('bie necesita realizar prueba');
        });
      } else if (lines.some(line => line.toLowerCase().includes('extintor caducado'))) {
        // Si el extintor tiene +20 años (caducado), se retira y no debe mostrarse aviso de retimbrado
        lines = lines.filter(line => !line.toLowerCase().includes('extintor necesita retimbr'));
      }

      // Los avisos de proximidad de caducidad/retimbrado van en Observaciones (azul), nunca como anomalía en rojo
      lines = lines.filter(line => {
        const lLow = line.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
        return !lLow.includes('se aproxima caducidad') &&
               !lLow.includes('proxima a caducar') &&
               !lLow.includes('fecha proxima a operacion obligatoria') &&
               !lLow.includes('se acerca la fecha de retimbrado o sustitucion');
      });

      // Deduplicar líneas equivalentes (ej. eq.anomalias vs campo dinámico con/sin punto final)
      const seenNorm = new Set<string>();
      lines = lines.filter(line => {
        const norm = line.replace(/^[-\s–—•*]+/g, '').replace(/[.\s]+$/g, '').toLowerCase();
        if (!norm || seenNorm.has(norm)) return false;
        seenNorm.add(norm);
        return true;
      });
      return lines;
    };

    const getLineasObservaciones = (eq: any): string[] => {
      const observacionesItem = checkItemsDeSistema.find(item => {
        const lbl = (item.label || '').toLowerCase();
        return lbl.includes('observaci') && !lbl.includes('anomal');
      });
      const obsDirecto = eq.observaciones && typeof eq.observaciones === 'string' ? eq.observaciones.trim() : '';
      let obsDinamico = observacionesItem && eq[observacionesItem.key] ? String(eq[observacionesItem.key]).trim() : '';
      if (!obsDinamico) {
        for (const k of Object.keys(eq)) {
          const kLower = k.toLowerCase();
          if (kLower.includes('observaci') && !kLower.includes('anomal') && k !== 'observaciones') {
            if (typeof eq[k] === 'string' && eq[k].trim() !== '') {
              obsDinamico = eq[k].trim();
              break;
            }
          }
        }
      }
      let textObservacion = obsDirecto;
      if (obsDinamico && !textObservacion.includes(obsDinamico)) {
        textObservacion = textObservacion ? `${textObservacion}\n${obsDinamico}` : obsDinamico;
      }
      const TEXTO_PROX_NUEVO = 'Se informa que se acerca la fecha de retimbrado o sustitución de este equipo en los próximos 3 meses.';
      const rawObsLines: string[] = textObservacion.split(/\r?\n/).map((l: string) => {
        const t = l.trim();
        if (!t) return '';
        const tlNorm = t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
        if (tlNorm.includes('fecha proxima a operacion obligatoria') || tlNorm.includes('posible retimbrado o sustitucion')) {
          return TEXTO_PROX_NUEVO;
        }
        return t;
      }).filter(Boolean);
      const obsLines: string[] = [];
      for (const l of rawObsLines) {
        if (!obsLines.includes(l)) obsLines.push(l);
      }
      const rawAnomStr = typeof eq.anomalias === 'string' ? eq.anomalias.toLowerCase() : '';
      const hadLegacyProximity = rawAnomStr.includes('se aproxima caducidad') || rawAnomStr.includes('próxima a caducar') || rawAnomStr.includes('proxima a caducar');
      if (hadLegacyProximity && !obsLines.some((l: string) => l.toLowerCase().includes('fecha próxima a operación obligatoria') || l.toLowerCase().includes('fecha de retimbrado o sustitución') || l.toLowerCase().includes('se aproxima caducidad'))) {
        obsLines.push(TEXTO_PROX_NUEVO);
      }
      return obsLines;
    };

    const renderAnomaliasParaEquipos = async (eqsToRender: any[], startY: number, showSinAnomalias: boolean = true) => {
      let finalY = startY + 5;
      const anomalias = eqsToRender.filter(eq => getLineasAnomalias(eq).length > 0 || getLineasObservaciones(eq).length > 0);

      if (anomalias.length === 0 && !showSinAnomalias) {
        return finalY;
      }

      // Pintar el título de anomalías (se muestran siempre en la siguiente página)
      doc.addPage();
      const newPageNum = (doc.internal as any).getNumberOfPages();
      if (!drawnTablePages.has(newPageNum)) {
        drawTableHeader(newPageNum);
        drawnTablePages.add(newPageNum);
      }
      finalY = 34;

      const prefijoTitulo = 'Anomalías y observaciones técnicas detectadas en el sistema: ';
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      doc.setTextColor(0, 0, 0);
      const prefijoW = doc.getTextWidth(prefijoTitulo);

      doc.setFont("helvetica", "bolditalic");
      doc.setFontSize(11.5);
      const titleStr = String(title || '').trim();
      const titleW = doc.getTextWidth(titleStr);

      if (prefijoW + titleW <= pageWidth - 28) {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(10);
        doc.text(prefijoTitulo, 14, finalY);
        doc.setFont("helvetica", "bolditalic");
        doc.setFontSize(11.5);
        doc.text(titleStr, 14 + prefijoW, finalY);
        finalY += 5.5;
      } else {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(10);
        doc.text(prefijoTitulo, 14, finalY);
        finalY += 5.5;
        doc.setFont("helvetica", "bolditalic");
        doc.setFontSize(11.5);
        const wrappedSistema: string[] = doc.splitTextToSize(titleStr, pageWidth - 28);
        wrappedSistema.forEach(tLine => {
          doc.text(tLine, 14, finalY);
          finalY += 5.5;
        });
      }
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      finalY += 1.5;

      if (anomalias.length === 0) {
        doc.setTextColor(5, 150, 105);
        doc.text('Sin anomalías ni observaciones. Los equipos se encuentran en correcto estado de funcionamiento.', 14, finalY);
        doc.setTextColor(0, 0, 0);
        finalY += 6;
      } else {
        for (let eqIdx = 0; eqIdx < anomalias.length; eqIdx++) {
          const eq = anomalias[eqIdx];
          // Verificar si necesitamos una nueva página
          if (finalY > 188) {
            doc.addPage();
            const newPageNum = (doc.internal as any).getNumberOfPages();
            if (!drawnTablePages.has(newPageNum)) {
              drawTableHeader(newPageNum);
              drawnTablePages.add(newPageNum);
            }
            finalY = 34;
            doc.setFont("helvetica", "bold");
            doc.setFontSize(10);
            doc.setTextColor(0, 0, 0);
            doc.text('Anomalías y observaciones (continuación):', 14, finalY);
            doc.setFont("helvetica", "normal");
            finalY += 7;
          }

          const anomaliasLines = getLineasAnomalias(eq);
          const obsLines = getLineasObservaciones(eq);

          // Si hay anomalías u observaciones para este equipo, imprimir el encabezado EQUIPO Nº X una vez y debajo cada ítem con guión
          if (anomaliasLines.length > 0 || obsLines.length > 0) {
            const pageWidth = (doc.internal.pageSize as any).getWidth ? (doc.internal.pageSize as any).getWidth() : doc.internal.pageSize.width;
            const maxTextWidth = pageWidth - 28;

            // 1) Imprimir número de equipo en MAYÚSCULA como encabezado del bloque
            const itemUbicacionEquipo = checkItemsDeSistema?.find(item => {
              const lbl = (item.label || '').toLowerCase();
              const k = (item.key || '').toLowerCase();
              return lbl.includes('ubicaci') || lbl.includes('cobertura') || lbl.includes('planta') || k === 'ubicacion';
            });
            const rawUbic = (typeof eq.ubicacion === 'string' && eq.ubicacion.trim())
              ? eq.ubicacion.trim()
              : ((typeof eq.cobertura === 'string' && eq.cobertura.trim())
                ? eq.cobertura.trim()
                : ((typeof eq.zona === 'string' && eq.zona.trim())
                  ? eq.zona.trim()
                  : ((itemUbicacionEquipo && eq[itemUbicacionEquipo.key] && typeof eq[itemUbicacionEquipo.key] === 'string' && eq[itemUbicacionEquipo.key].trim() && eq[itemUbicacionEquipo.key].trim() !== '-')
                    ? String(eq[itemUbicacionEquipo.key]).trim()
                    : '')));
            // Detectar si el equipo pertenece a un sistema de bombas para nombrarlo específicamente
            const bombaContext = `${title || ''} ${nombreSistemaUpper || ''} ${eq.sistemaNombre || ''} ${eq.tipo || ''} ${eq.nombre || ''}`.toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
            let tipoBombaRef = '';
            if (bombaContext.includes('JOCKEY')) {
              tipoBombaRef = 'BOMBA JOCKEY';
            } else if (bombaContext.includes('DIESEL') || bombaContext.includes('GASOIL') || bombaContext.includes('MOTOBOMBA')) {
              tipoBombaRef = 'BOMBA DIESEL';
            } else if (bombaContext.includes('ELECTRICA') || bombaContext.includes('ELECTROBOMBA')) {
              tipoBombaRef = 'BOMBA ELECTRICA';
            }

            let rawUbicTexto = '';
            if (tipoBombaRef) {
              rawUbicTexto = tipoBombaRef;
            } else if (rawUbic && rawUbic !== 'N/A' && rawUbic !== '-') {
              rawUbicTexto = rawUbic;
            }

            const itemTipoEquipo = checkItemsDeSistema?.find(item => {
              const lbl = (item.label || '').toLowerCase();
              const k = (item.key || '').toLowerCase();
              return k === 'tipo' || k === 'clase' || lbl === 'tipo' || lbl.includes('tipo ') || lbl.includes('agente') || lbl.includes('clase');
            });
            const isValidTipo = (v: any) => {
              if (typeof v !== 'string' && typeof v !== 'number') return false;
              const s = String(v).trim();
              if (!s || s === '-' || s.toUpperCase() === 'N/A' || s.toUpperCase() === 'S/N') return false;
              const sl = s.toLowerCase();
              return sl !== 'true' && sl !== 'false' && sl !== 'sí' && sl !== 'si' && sl !== 'no' && sl !== 'ok' && sl !== 'correcto' && sl !== 'incorrecto';
            };
            const tipoCandidates = [
              eq.tipo,
              itemTipoEquipo ? eq[itemTipoEquipo.key] : undefined,
              eq.clase,
              eq.nombre,
              eq.pesoCapacidad,
            ];
            let rawTipoTexto = '';
            for (const cand of tipoCandidates) {
              if (isValidTipo(cand)) {
                rawTipoTexto = String(cand).replace(/[\r\n]+/g, ' ').trim();
                break;
              }
            }
            if (rawTipoTexto && tipoBombaRef && rawTipoTexto.toUpperCase() === tipoBombaRef) {
              rawTipoTexto = '';
            }

            let infoTexto = '';
            if (rawUbicTexto) {
              let clean = rawUbicTexto.replace(/^\s*\(\s*/, '').replace(/\s*\)\s*$/, '').trim();
              if (clean.length > 0) {
                clean = (clean.charAt(0).toUpperCase() + clean.slice(1).toLowerCase()).replace(/\brf\b/gi, 'RF');
                infoTexto = `(${clean})`;
              }
            }

            const tipoPart = rawTipoTexto ? ` - ${rawTipoTexto}` : '';
            const boldPart = `EQUIPO Nº ${String(eq.codigo || eq.numero || 'S/N').toUpperCase()}${eq.placa ? ` (${String(eq.placa).toUpperCase()})` : ''}${tipoPart}${infoTexto ? ' - ' : ''}`;

            const checkPageBreakHeader = () => {
              if (finalY > 188) {
                doc.addPage();
                const newPageNum = (doc.internal as any).getNumberOfPages();
                if (!drawnTablePages.has(newPageNum)) {
                  drawTableHeader(newPageNum);
                  drawnTablePages.add(newPageNum);
                }
                finalY = 34;
                doc.setFont("helvetica", "bold");
                doc.setFontSize(10);
                doc.setTextColor(0, 0, 0);
                doc.text('Anomalías y observaciones (continuación):', 14, finalY);
                doc.setFont("helvetica", "normal");
                finalY += 7;
              }
            };

            if (!infoTexto) {
              checkPageBreakHeader();
              doc.setFont("helvetica", "normal");
              doc.setTextColor(0, 0, 0);
              doc.text(boldPart, 14, finalY);
              finalY += 5.5;
            } else {
              doc.setFont("helvetica", "normal");
              const boldW = doc.getTextWidth(boldPart);
              const normalW = doc.getTextWidth(infoTexto);

              if (boldW + normalW <= maxTextWidth) {
                checkPageBreakHeader();
                doc.setFont("helvetica", "normal");
                doc.setTextColor(0, 0, 0);
                doc.text(boldPart, 14, finalY);
                doc.text(infoTexto, 14 + boldW, finalY);
                finalY += 5.5;
              } else {
                const words = infoTexto.split(' ');
                let line1 = '';
                let remainingWords: string[] = [];
                for (let wIdx = 0; wIdx < words.length; wIdx++) {
                  const testStr = line1 ? `${line1} ${words[wIdx]}` : words[wIdx];
                  if (boldW + doc.getTextWidth(testStr) <= maxTextWidth) {
                    line1 = testStr;
                  } else {
                    remainingWords = words.slice(wIdx);
                    break;
                  }
                }

                checkPageBreakHeader();
                doc.setFont("helvetica", "normal");
                doc.setTextColor(0, 0, 0);
                doc.text(boldPart, 14, finalY);
                if (line1) {
                  doc.text(line1, 14 + boldW, finalY);
                }
                finalY += 5.5;

                if (remainingWords.length > 0) {
                  const remLines = doc.splitTextToSize(remainingWords.join(' '), maxTextWidth);
                  remLines.forEach((rLine: string) => {
                    checkPageBreakHeader();
                    doc.setFont("helvetica", "normal");
                    doc.setTextColor(0, 0, 0);
                    doc.text(rLine, 14, finalY);
                    finalY += 5.5;
                  });
                }
              }
            }

            // 2) Imprimir todas las anomalías debajo con guión y en ROJO
            if (anomaliasLines.length > 0) {
              doc.setTextColor(anomalyTextColor[0], anomalyTextColor[1], anomalyTextColor[2]);
              anomaliasLines.forEach((lineText, idx) => {
                const cleanLine = lineText.replace(/^anomal[íi]a(?:s)?:\s*/i, '').replace(/^[-\s–—•*]+/g, '').trim();
                const fullString = `- ${cleanLine}`;
                const wrappedLines: string[] = doc.splitTextToSize(fullString, maxTextWidth - 4);

                wrappedLines.forEach((wLine) => {
                  if (finalY > 188) {
                    doc.addPage();
                    const newPageNum = (doc.internal as any).getNumberOfPages();
                    if (!drawnTablePages.has(newPageNum)) {
                      drawTableHeader(newPageNum);
                      drawnTablePages.add(newPageNum);
                    }
                    finalY = 34;
                    doc.setFont("helvetica", "bold");
                    doc.setFontSize(10);
                    doc.setTextColor(0, 0, 0);
                    doc.text('Anomalías y observaciones (continuación):', 14, finalY);
                    doc.setFont("helvetica", "normal");
                    finalY += 7;
                    doc.setTextColor(anomalyTextColor[0], anomalyTextColor[1], anomalyTextColor[2]);
                  }

                  doc.text(wLine, 16, finalY);
                  finalY += 5.5;
                });

                if (idx < anomaliasLines.length - 1) {
                  finalY += 1.0;
                }
              });
            }

            // 3) Imprimir todas las observaciones debajo con guión y en AZUL
            if (obsLines.length > 0) {
              doc.setTextColor(0, 82, 204);
              obsLines.forEach((lineText: string, idx: number) => {
                const cleanLine = lineText.replace(/^observaci[óo]n(?:es)?:\s*/i, '').replace(/^[-\s–—•*]+/g, '').trim();
                const fullString = `- ${idx === 0 ? 'Observaciones: ' : ''}${cleanLine}`;
                const wrappedLines: string[] = doc.splitTextToSize(fullString, maxTextWidth - 4);

                wrappedLines.forEach((wLine) => {
                  if (finalY > 188) {
                    doc.addPage();
                    const newPageNum = (doc.internal as any).getNumberOfPages();
                    if (!drawnTablePages.has(newPageNum)) {
                      drawTableHeader(newPageNum);
                      drawnTablePages.add(newPageNum);
                    }
                    finalY = 34;
                    doc.setFont("helvetica", "bold");
                    doc.setFontSize(10);
                    doc.setTextColor(0, 0, 0);
                    doc.text('Anomalías y observaciones (continuación):', 14, finalY);
                    doc.setFont("helvetica", "normal");
                    finalY += 7;
                    doc.setTextColor(0, 82, 204);
                  }

                  doc.text(wLine, 16, finalY);
                  finalY += 5.5;
                });

                if (idx < obsLines.length - 1) {
                  finalY += 1.0;
                }
              });
              doc.setTextColor(0, 0, 0);
            }

          }

          // Si hay fotos, añadirlas todas (hasta 4 en la misma línea)
          const currentFotos = (Array.isArray(eq.fotos) ? eq.fotos : (eq.foto && typeof eq.foto === 'string' && eq.foto.trim() !== '' ? [eq.foto] : [])).filter(Boolean);

          if (currentFotos.length > 0) {
            const fitImage = async (rawImg: string, xStart: number) => {
              try {
                const base64Raw = rawImg.startsWith('data:') ? rawImg : await fetchImageToBase64(rawImg);
                if (!base64Raw) return 0;
                const { base64: imageData, format } = await optimizarImagenParaPDF(base64Raw, 800, 0.75);
                const imgProps = doc.getImageProperties(imageData);
                const maxWidth = 40;
                const maxHeight = 30;
                const imgRatio = imgProps.width / imgProps.height;
                let imgWidth = maxWidth;
                let imgHeight = imgWidth / imgRatio;
                
                if (imgHeight > maxHeight) {
                  imgHeight = maxHeight;
                  imgWidth = imgHeight * imgRatio;
                }
                
                const yPos = finalY;
                doc.addImage(imageData, format, xStart, yPos, imgWidth, imgHeight);
                return imgHeight;
              } catch (err) {
                console.error("Error drawing equipment photo in anomalies section:", err);
                return 0;
              }
            };

            if (finalY + 32 > 192) {
              doc.addPage();
              const newPageNum = (doc.internal as any).getNumberOfPages();
              if (!drawnTablePages.has(newPageNum)) {
                drawTableHeader(newPageNum);
                drawnTablePages.add(newPageNum);
              }
              finalY = 34;
            }

            let maxImgHeight = 0;
            const fotosProcesar = currentFotos.slice(0, 4);
            for (let fIdx = 0; fIdx < fotosProcesar.length; fIdx++) {
              const fotoUrl = fotosProcesar[fIdx];
              const xStart = 14 + fIdx * 45;
              const h = await fitImage(fotoUrl, xStart);
              if (h > maxImgHeight) maxImgHeight = h;
            }
            
            finalY += maxImgHeight + 3.5;

            if (eqIdx < anomalias.length - 1) {
              const lineY = finalY;
              if (lineY <= 186) {
                doc.setDrawColor(220, 224, 230);
                doc.setLineWidth(0.25);
                doc.line(14, lineY, pageWidth - 14, lineY);
                finalY = lineY + 5.5;
              }
            }
          } else {
            if (eqIdx < anomalias.length - 1) {
              // Línea horizontal divisoria con un pequeño respiro simétrico antes y después
              const lineY = finalY - 2.0;
              if (lineY <= 186) {
                doc.setDrawColor(220, 224, 230);
                doc.setLineWidth(0.25);
                doc.line(14, lineY, pageWidth - 14, lineY);
                finalY = lineY + 5.5;
              }
            }
          }
        }
      }
      return finalY;
    };


    if (currentY > 130) {
      doc.addPage();
      const newPageNum = (doc.internal as any).getNumberOfPages();
      if (!drawnTablePages.has(newPageNum)) {
        drawTableHeader(newPageNum);
        drawnTablePages.add(newPageNum);
      }
      currentY = 34;
    }

    const normalize = (str: string) => {
      return (str || '')
        .toLowerCase()
        .replace(/[áäàâ]/g, 'a')
        .replace(/[éëèê]/g, 'e')
        .replace(/[íïìî]/g, 'i')
        .replace(/[óöòô]/g, 'o')
        .replace(/[úüùû]/g, 'u')
        .replace(/ñ/g, 'n')
        .trim();
    };

    const findItem = (keywords: string[]) => checkItemsDeSistema.find(item => {
      if (item.tipoRespuesta === 'check') return false;
      const lbl = normalize(item.label || '');
      return keywords.some(k => {
        const normK = normalize(k);
        // Usar regex con límite de palabra (\b) para evitar coincidencias parciales como "normalizado" con "marca"
        const regex = new RegExp('\\b' + normK.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&') + '\\b', 'i');
        return regex.test(lbl);
      });
    });

    const itemUbicacion = findItem(['ubicacion', 'ubicación', 'cobertura', 'nivel planta', 'planta']);
    const itemPlaca = findItem(['placa', 'industria']);
    const itemClase = findItem(['clase']);
    const itemTipo = findItem(['tipo']);
    const itemLongitud = findItem(['longitud']);
    const itemFabricante = findItem(['fabricante', 'marca']);
    const itemFechaFab = findItem(['fabricacion', 'ano', 'fecha fab']);
    const itemRetimbre = findItem(['retimbre']);
    const itemPruebaH = findItem(['prueba hidra', 'prueba hidraulica', 'hidraulica']);
    const itemSalidaBocas = findItem(['salida bocas', 'salida', 'bocas']);
    const itemDiametro = findItem(['diametro', 'diam', 'ø']);
    const itemSubcuadro = findItem(['subcuadro', 'pertenece al subcuadro', 'cuadro']);

    // Casetas
    const findItemByCond = (cond: (lbl: string) => boolean) => checkItemsDeSistema.find(item => {
      if (item.tipoRespuesta === 'check') return false;
      return cond(normalize(item.label || ''));
    });

    const itemTipoCaseta = findItemByCond(lbl => lbl.includes('tipo de caseta') || lbl.includes('tipo caseta') || lbl.includes('tipo de armario') || lbl.includes('tipo armario'));
    const item70Fab = findItemByCond(lbl => lbl.includes('tramo 70') || (lbl.includes('70 mm') && lbl.includes('fabricaci')));
    const item70PH = findItemByCond(lbl => (lbl.includes('70 mm') || lbl.includes('tramo 70')) && (lbl.includes('p.h') || lbl.includes('prueba') || lbl.includes('ultima') || lbl.includes('ultimo')));
    
    const item45FabA = findItemByCond(lbl => lbl.includes('45 mm') && lbl.includes('fabricaci') && (lbl.includes('(a)') || lbl.includes('tramo a') || lbl.includes('tramo (a)')));
    const item45PHA = findItemByCond(lbl => lbl.includes('45 mm') && (lbl.includes('p.h') || lbl.includes('prueba') || lbl.includes('ultima') || lbl.includes('ultimo')) && (lbl.includes('(a)') || lbl.includes('tramo a') || lbl.includes('tramo (a)')));

    const item45FabB = findItemByCond(lbl => lbl.includes('45 mm') && lbl.includes('fabricaci') && (lbl.includes('(b)') || lbl.includes('tramo b') || lbl.includes('tramo (b)')));
    const item45PHB = findItemByCond(lbl => lbl.includes('45 mm') && (lbl.includes('p.h') || lbl.includes('prueba') || lbl.includes('ultima') || lbl.includes('ultimo')) && (lbl.includes('(b)') || lbl.includes('tramo b') || lbl.includes('tramo (b)')));

    const item45Fab = item45FabA || findItemByCond(lbl => lbl.includes('tramo 45') || (lbl.includes('45 mm') && lbl.includes('fabricaci')));
    const item45PH = item45PHA || findItemByCond(lbl => (lbl.includes('45 mm') || lbl.includes('tramo 45')) && (lbl.includes('p.h') || lbl.includes('prueba') || lbl.includes('ultima') || lbl.includes('ultimo')));

    // Aspiración
    const itemAreaProtege = findItemByCond(lbl => lbl.includes('area que protege') || lbl.includes('area protegida') || lbl.includes('área que protege') || lbl.includes('área protegida') || lbl.includes('zona'));
    const itemFuenteAlimenta = findItemByCond(lbl => lbl.includes('fuente que alimenta') || lbl.includes('fuente alimentacion') || lbl.includes('fuente alimentación') || lbl.includes('fuente') || lbl.includes('f.a') || lbl.includes('alimenta'));
    const itemFechaFiltro = findItemByCond(lbl => lbl.includes('fecha filtro') || lbl.includes('filtro'));
    const itemMarca = findItem(['marca', 'fabricante']);
    const itemModelo = findItem(['modelo', 'tipo']);
    const itemNumEquipo = findItem(['nº equipo', 'no equipo', 'num equipo', 'numero equipo']);

    // Cañón Monitor con Espuma: extracción 100% dinámica de las columnas de datos directamente de la plantilla
    const canonDataItems = (checkItemsDeSistema || []).filter(item => {
      if (!item) return false;
      if (item.tipoRespuesta === 'check') return false;
      const lbl = normalize(item.label || '');
      const isNotas = lbl.includes('anomal') || lbl.includes('observaci') || lbl.includes('notas');
      const isExcluded = lbl.includes('orden de lista') ||
                         lbl.includes('nº equipo') ||
                         lbl.includes('no equipo') ||
                         lbl.includes('num equipo') ||
                         lbl.includes('numero equipo') ||
                         lbl.includes('fecha de revision') ||
                         lbl.includes('fecha revision') ||
                         lbl.includes('sin uso') ||
                         item.tipoRespuesta === 'imagen' ||
                         item.tipoRespuesta === 'seccion' ||
                         item.tipoRespuesta === 'titulo' ||
                         item.tipoRespuesta === 'grafico';
      return !isNotas && !isExcluded;
    });

    const formatCanonHeader = (rawLabel: string) => {
      const l = (rawLabel || '').replace(/[\r\n]+/g, ' ').trim();
      const norm = normalize(l);
      if (norm.includes('ubicacion')) {
        return 'Ubicación del equipo';
      }
      if (norm.includes('fabricaci') && (norm.includes('ano') || norm.includes('año') || norm.includes('fecha'))) {
        return 'Año Fab.';
      }
      if (norm.includes('analitica') || norm.includes('analítica')) {
        return 'Analítica Espuma';
      }
      if (norm.includes('espumogeno') || norm.includes('espumógeno') || norm.includes('litros')) {
        return 'Litros Espuma';
      }
      if (norm.includes('area que protege') || norm.includes('area protegida')) {
        return 'Área protegida';
      }
      if (norm.includes('diametro') || norm.includes('diámetro')) {
        return 'Diámetro';
      }
      if (norm.includes('salida') && norm.includes('bocas')) {
        return 'Salida Bocas';
      }
      return l;
    };

    const headersCanon = canonDataItems.length > 0
      ? ['Nº', ...canonDataItems.map(item => formatCanonHeader(item.label))]
      : ['Nº', 'Ubicación', 'Área que protege', 'Tipo', 'Caudal', 'Diámetro', 'Fabricante', 'Modelo', 'Año Fab.', 'Litros Esp.', 'Analítica Esp.'];

    const itemTipoCanon = findItemByCond(lbl => lbl.includes('tipo de canon') || lbl.includes('tipo de cañon') || lbl.includes('tipo canon') || lbl.includes('tipo cañon') || (lbl.includes('tipo') && !lbl.includes('puerta') && !lbl.includes('caseta')));
    const itemCaudal = findItemByCond(lbl => lbl.includes('caudal'));
    const itemDiametroEntrada = findItemByCond(lbl => lbl.includes('diametro') || lbl.includes('diámetro') || lbl.includes('diam') || lbl.includes('entrada'));
    const itemAnoFabCanon = findItemByCond(lbl => (lbl.includes('ano') || lbl.includes('año') || lbl.includes('fecha')) && lbl.includes('fabricac'));
    const itemLitrosEspuma = findItemByCond(lbl => lbl.includes('espumogeno') || lbl.includes('espumógeno') || lbl.includes('litros') || lbl.includes('capacidad'));
    const itemAnaliticaEspuma = findItemByCond(lbl => lbl.includes('analitica') || lbl.includes('analítica'));

    // Clasificación dinámica de columnas para SEÑALIZACIÓN: preguntas de datos primero y tipo check al final
    const senalizacionFiltrados = esSenalizacion
      ? (checkItemsDeSistema || []).filter(item => {
          if (!item) return false;
          const lbl = normalize(item.label || '');
          const tipo = ((item as any).tipoRespuesta || '').toLowerCase();
          if (lbl.includes('notas') || lbl.includes('observaciones') || lbl.includes('anomal')) return false;
          if (lbl.includes('orden de lista') || lbl.includes('nº equipo') || lbl.includes('no equipo') || lbl.includes('num equipo') || lbl.includes('numero equipo')) return false;
          if (lbl.includes('fecha de revision') || lbl.includes('fecha revision') || lbl.includes('sin uso') || lbl.includes('imagen')) return false;
          if (tipo === 'imagen' || tipo === 'foto' || tipo === 'seccion' || tipo === 'titulo' || tipo === 'grafico') return false;
          return true;
        })
      : [];

    const esItemCheckSenalizacion = (item: any) => {
      const tipo = (item.tipoRespuesta || '').toLowerCase();
      if (tipo === 'check') return true;
      const opts: string[] = Array.isArray(item.opciones) ? item.opciones.map((o: any) => String(o).toUpperCase()) : [];
      return opts.includes('CORRECTO') || opts.includes('CONFORME');
    };

    const senalizacionDataItems = esSenalizacion
      ? senalizacionFiltrados.filter(it => !esItemCheckSenalizacion(it)).sort((a, b) => {
          const aUbic = normalize(a.label || '').includes('ubicacion') ? 0 : 1;
          const bUbic = normalize(b.label || '').includes('ubicacion') ? 0 : 1;
          return aUbic - bUbic;
        })
      : [];

    const senalizacionCheckItems = esSenalizacion
      ? senalizacionFiltrados.filter(it => esItemCheckSenalizacion(it))
      : [];

    const senalizacionTodosItems = esSenalizacion
      ? [...senalizacionDataItems, ...senalizacionCheckItems]
      : [];

    const headersBase = esSenalizacion ? [
      'Nº',
      ...(senalizacionTodosItems.length > 0 ? senalizacionTodosItems.map(it => it.label || it.key) : ['Ubicación', 'Tipo'])
    ] : (isBie ?
      ['Nº', 'Nivel planta y ubicación', 'Placa', 'Tipo', 'Longitud', 'Fabricante', 'Fecha\nFabricación', 'Prueba\nHidráulica'] :
      (esPuertasRF ?
        ['Nº', 'Nivel planta y ubicación', 'Clase', 'Tipo de puerta'] :
        (esHidrante ?
          ['Nº', 'Ubicación', 'Tipo', 'Salida Bocas', 'Diámetro', 'Fabricante', 'Fecha\nFabricación'] :
          (esCanonMonitor ?
            headersCanon :
            (esCasetas ?
            [
              'Nº',
              'Ubicación',
              'Tipo',
              'Fabricación\nTramo\n70 mm.',
              'Última P.H.\nTramo\n70 mm.',
              'Fabricación\nTramo (A)\n45 mm.',
              'Última P.H.\nTramo (A)\n45 mm.',
              'Fabricación\nTramo (B)\n45 mm.',
              'Última P.H.\nTramo (B)\n45 mm.'
            ] :
            (esAlumbrado ?
              ['Nº', 'Nivel planta y ubicación', 'Clase', 'Tipo', 'Pertenece al subcuadro:'] :
              (esAspiracion ?
                ['Nº', 'Ubicación del equipo', 'Área que protege', 'Marca', 'Modelo', 'F.A. que alimenta este equipo', 'Fecha filtro'] :
                (esFuenteAlimentacion ?
                  ['Nº', 'Ubicación de este equipo', 'Sistema que se alimenta de esta F.A.', 'Marca', 'Modelo', 'Tensión de entrada A.C.', 'Tensión de salida C.C.', 'Amperios:', 'Tipo de baterías (Ah)'] :
                  ['Nº', 'Nivel planta y ubicación', 'Placa', 'Tipo', 'Fabricante', 'Fecha\nFabricación', 'Último\nRetimbre']
                )
              )
            )
          )
        )
      )
    ));

    const fixedItemsKeys = [
        itemUbicacion?.key,
        itemPlaca?.key, itemClase?.key, itemTipo?.key, itemLongitud?.key,
        itemFabricante?.key, itemFechaFab?.key, itemRetimbre?.key, itemPruebaH?.key,
        itemSalidaBocas?.key, itemDiametro?.key, itemSubcuadro?.key,
        itemTipoCaseta?.key, item70Fab?.key, item70PH?.key,
        item45FabA?.key, item45PHA?.key, item45FabB?.key, item45PHB?.key,
        item45Fab?.key, item45PH?.key,
        itemAreaProtege?.key, itemFuenteAlimenta?.key, itemFechaFiltro?.key,
        itemMarca?.key, itemModelo?.key, itemNumEquipo?.key,
        ...(esCanonMonitor ? canonDataItems.map(item => item.key) : [itemTipoCanon?.key, itemCaudal?.key, itemDiametroEntrada?.key, itemAnoFabCanon?.key, itemLitrosEspuma?.key, itemAnaliticaEspuma?.key]),
        ...(esAspiracion ? [
          'item_1783245292700', // Fecha revision
          'item_1781450951153', // Nº equipo
          'item_1781450347606', // Ubicacion del equipo
          'item_1782812695799', // Area que protege
          'item_1783242843266', // Marca
          'item_1783242860536', // Modelo
          'item_1790796399005', // F.A. que alimenta este equipo
          'item_1790796110621', // Fecha filtro
          'item_1781453714983', // Anomalias
          'item_1784474513681', // Observaciones
          'item_1781454486991'  // Imagen
        ] : []),
        ...(esFuenteAlimentacion ? [
          'item_1782157928777', // Fecha de revision
          'item_1783446879754', // Nº
          'item_1782080105158', // Ubicacion de este equipo
          'item_1790809265310', // Sistema que se alimenta de esta F.A.
          'item_1782080045862', // Marca
          'item_1790809287180', // Modelo
          'item_1785327947110', // Tension de entrada A.C.
          'item_1785328062685', // Tension de salida C.C.
          'item_1785328074061', // Amperios:
          'item_1785328192547', // Tipo de baterias (Ah)
          'item_1785335311540', // 2 CONCLUSIONES
          'item_1785335328483', // 2.1 Realizada la correspondiente...
          'item_1784476255961', // Anomalias
          'item_1784476278954', // Observaciones
          'item_1782306724681'  // Imagenes
        ] : [])
    ].filter(Boolean);

    const checkItems = esSenalizacion
      ? []
      : (esCanonMonitor
      ? (checkItemsDeSistema || []).filter(item => {
          if (!item) return false;
          if (item.tipoRespuesta !== 'check') return false;
          const lbl = normalize(item.label || '');
          const isNotas = lbl.includes('notas') || lbl.includes('observaciones') || lbl.includes('anomal');
          return !isNotas;
        })
      : (checkItemsDeSistema || []).filter(item => {
          const lbl = normalize(item.label || '');
          const isNotas = lbl.includes('notas') || lbl.includes('observaciones') || lbl.includes('anomal');
          const isFixed = fixedItemsKeys.includes(item.key);
      const isExcluded = lbl.includes('orden de lista') || 
                         lbl.includes('nº equipo') ||
                         lbl.includes('no equipo') ||
                         lbl.includes('num equipo') ||
                         lbl.includes('numero equipo') ||
                         lbl.includes('ubicacion') || 
                         lbl.includes('sin uso') || 
                         lbl.includes('imagen') ||
                         lbl.includes('fecha de revision') || // Exclude from PDF
                         lbl.includes('fecha revision') ||    // Exclude from PDF
                         item.tipoRespuesta === 'imagen' ||
                         item.tipoRespuesta === 'seccion' ||
                         item.tipoRespuesta === 'titulo' ||
                         item.tipoRespuesta === 'grafico'; // Excluir campos de imagen, secciones y graficos explícitamente

      return !isNotas && !isFixed && !isExcluded;
    }));

    const checkKeys = esSenalizacion ? [] : (esAlumbrado ? [
      checkItems.find(it => {
        const l = normalize(it.label || '');
        return l.includes('reposo') || l.includes('con tension') || l.includes('con tensión');
      })?.key || 'item_1785511239807',
      checkItems.find(it => {
        const l = normalize(it.label || '');
        return l.includes('bateria') || l.includes('batería') || l.includes('sin tension') || l.includes('sin tensión');
      })?.key || 'item_1785511357990'
    ] : (esAspiracion ? (
      checkItems.length >= 9
        ? checkItems.map(item => item.key)
        : [
            checkItems.find(it => normalize(it.label || '').includes('marcado ce'))?.key || 'item_1782813184830',
            checkItems.find(it => normalize(it.label || '').includes('acceso'))?.key || 'item_1783242925468',
            checkItems.find(it => normalize(it.label || '').includes('tuberia') || normalize(it.label || '').includes('conexion'))?.key || 'item_1783242937070',
            checkItems.find(it => normalize(it.label || '').includes('orificio') || normalize(it.label || '').includes('muestreo'))?.key || 'item_1790796303149',
            checkItems.find(it => normalize(it.label || '').includes('alarma') || normalize(it.label || '').includes('actuacion'))?.key || 'item_1783242906595',
            checkItems.find(it => normalize(it.label || '').includes('tiempo') || normalize(it.label || '').includes('respuesta'))?.key || 'item_1782813229843',
            checkItems.find(it => normalize(it.label || '').includes('caudal bajo'))?.key || 'item_1783242965868',
            checkItems.find(it => normalize(it.label || '').includes('caudal alto'))?.key || 'item_1782813197046',
            checkItems.find(it => normalize(it.label || '').includes('transmision') || normalize(it.label || '').includes('senales'))?.key || 'item_1783242992888'
          ]
    ) : (esFuenteAlimentacion ? (
      checkItems.length >= 6
        ? checkItems.map(item => item.key)
        : [
            checkItems.find(it => normalize(it.label || '').includes('marcado ce'))?.key || 'item_1782080193557',
            checkItems.find(it => normalize(it.label || '').includes('baterias') || normalize(it.label || '').includes('batería'))?.key || 'item_1782157877715',
            checkItems.find(it => normalize(it.label || '').includes('con bateria') || normalize(it.label || '').includes('con batería'))?.key || 'item_1785328295083',
            checkItems.find(it => normalize(it.label || '').includes('230 v') || normalize(it.label || '').includes('230v'))?.key || 'item_1790809518416',
            checkItems.find(it => normalize(it.label || '').includes('supervision') || normalize(it.label || '').includes('fallo'))?.key || 'item_1785328267906',
            checkItems.find(it => normalize(it.label || '').includes('cableado') || normalize(it.label || '').includes('estado general'))?.key || 'item_1785328469505'
          ]
    ) : (checkItems.length > 0 
      ? checkItems.map(item => item.key)
      : (isBie ? [
          'checkAcceso', 'checkAltura', 'checkSenalizacion', 'checkArmario',
          'checkManeta', 'checkDevanadera', 'checkPuertaCristal', 'checkManguera', 'checkMarcado',
          'checkEtiquetas', 'checkPruebaH', 'checkLanza',
          'checkDistancia', 'checkValvula', 'checkPresion'
        ] : ['checkAcceso', 'checkAltura', 'checkSoporte', 'checkSenalizacion',
         'checkManguera', 'checkPeso', 'checkManometro', 'checkMarcado',
         'checkEtiquetas', 'checkRetimbre', 'checkRiesgo', 'checkDistancia',
         'checkPasador', 'checkMovilidad'])))));

    // Cabeceras de los checks: usar labels de los items o números por defecto
    const checkHeaders = esSenalizacion
      ? []
      : (esAlumbrado
      ? ['1', '2']
      : (checkItems.length > 0
          ? checkItems.map((_, idx) => String(idx + 1))
          : (isBie
              ? ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13', '14', '15']
              : (esAspiracion
                  ? ['1', '2', '3', '4', '5', '6', '7', '8', '9']
                  : (esFuenteAlimentacion
                      ? ['1', '2', '3', '4', '5', '6']
                      : ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13', '14'])))));

    const checkLabels = esSenalizacion
      ? []
      : esAlumbrado ? [
      'Funcionamiento en reposo\ncon tensión 230v.',
      'Funcionamiento sin tensión 230v.\nsolo con la batería interna:'
    ] : (esAspiracion ? (
      checkItems.length >= 9
        ? checkItems.map(item => (item.label || '').trim())
        : [
            'Dispone de marcado CE',
            'Acceso al equipo',
            'Tuberías y conexiones',
            'Orificios de muestreo',
            'Actuación en alarma',
            'Tiempo de respuesta (segundos)',
            'Avería caudal bajo',
            'Avería caudal alto',
            'Transmisión de señales'
          ]
    ) : (esFuenteAlimentacion ? (
      checkItems.length >= 6
        ? checkItems.map(item => (item.label || '').trim())
        : [
            'Marcado CE',
            'Baterías',
            'Funcionamiento con batería',
            'Funcionamiento con 230 v',
            'Supervisión fallo alimentación',
            'Estado general y cableado'
          ]
    ) : (checkItems.length > 0
      ? checkItems.map(item => item.label || '')
      : (isBie ? [
          'Acceso al BIE', 'Altura de la válvula y maneta', 'Señalización', 'Estado general del armario',
          'Estado maneta o cerradura', 'Estado de la devanadera', 'Puerta y/o cristal', 'Tramo de manguera', 'Dispone del Marcado CE',
          'Etiquetas de uso y manejo', 'Etiquetas de prueba hidráulica', 'Estado de la lanza y posiciones',
          'Distancia entre Bies es < 25 m.', 'Válvula y manómetro', 'Presión de la red (bar)'
        ] : [
          'Acceso al extintor', 'Altura del extintor', 'Soporte correcto', 'Señalización',
          'Difusor - manguera', 'Peso total del aparato', 'Presión manómetro', 'Extintor con Marcado CE',
          'Etiquetas de tipo y manejo', 'Etiqueta último Retimbre', 'Adecuado para su riesgo',
          'Distancia < 15 m. al siguiente', 'Anilla pasador y precinto', 'Si es carro verificar movilidad'
        ]))));

    const getVal = (eq: any, item: any, fixedKey: string) => {
        const isValidTextVal = (v: any) => {
            if (v === undefined || v === null || v === '') return false;
            const s = String(v).trim().toLowerCase();
            return s !== 'true' && s !== 'false' && s !== 'sí' && s !== 'no' && s !== 'ok' && s !== 'correcto' && s !== 'incorrecto';
        };
        let val = '-';
        if (item && isValidTextVal(eq[item.key])) val = eq[item.key];
        else if (isValidTextVal(eq[fixedKey])) val = eq[fixedKey];
        else if (fixedKey === 'nombre' || fixedKey === 'tipo' || fixedKey === 'clase') {
            const validCandidates = [eq.nombre, eq.tipo, eq.clase, eq.modelo, eq.pesoCapacidad, eq.descripcion];
            for (const c of validCandidates) {
                if (isValidTextVal(c)) { val = c; break; }
            }
        }
        const isUbicacion = fixedKey === 'ubicacion' || fixedKey === 'cobertura' ||
            (item && ((item.key && item.key.toLowerCase().includes('ubicacion')) ||
                      (item.label && item.label.toLowerCase().includes('ubicacion')) ||
                      (item.label && item.label.toLowerCase().includes('planta')) ||
                      (item.label && item.label.toLowerCase().includes('nivel'))));
        if (isUbicacion && val && val !== '-') {
            val = String(val).toUpperCase().replace(/[\r\n]+/g, ' ').trim();
            if (val.length > 40) {
                val = val.substring(0, 40);
            }
        } else if (val && val !== '-') {
            val = String(val).replace(/[\r\n]+/g, ' ').trim();
        }
        return val;
    };

    const formatMesAnoSlash = (val: any): string => {
      if (!val || val === '-') return '-';
      const str = String(val).trim();
      if (!str || str === 'TICK' || str === 'X') return str;

      // 1. Formato YYYY-MM-DD o YYYY/MM/DD (ej: 2014-04-01) -> 04/2014
      const ymdMatch = str.match(/^(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})/);
      if (ymdMatch) {
        const y = ymdMatch[1];
        const m = ymdMatch[2].padStart(2, '0');
        return `${m}/${y}`;
      }

      // 2. Formato YYYY-MM o YYYY/MM (ej: 2014-04) -> 04/2014
      const ymMatch = str.match(/^(\d{4})[-\/](\d{1,2})$/);
      if (ymMatch) {
        const y = ymMatch[1];
        const m = ymMatch[2].padStart(2, '0');
        return `${m}/${y}`;
      }

      // 3. Formato DD-MM-YYYY o DD/MM/YYYY (ej: 01/04/2014) -> 04/2014
      const dmyMatch = str.match(/^(\d{1,2})[-\/](\d{1,2})[-\/](\d{4})/);
      if (dmyMatch) {
        const m = dmyMatch[2].padStart(2, '0');
        const y = dmyMatch[3];
        return `${m}/${y}`;
      }

      // 4. Formato MM-YYYY o MM/YYYY (ej: 04/2014 o 4/2014) -> 04/2014
      const myMatch = str.match(/^(\d{1,2})[-\/](\d{4})$/);
      if (myMatch) {
        const m = myMatch[1].padStart(2, '0');
        const y = myMatch[2];
        return `${m}/${y}`;
      }

      return str;
    };

    const parseFechaLocal = (val: any): Date | null => {
      if (!val) return null;
      if (val instanceof Date) return isNaN(val.getTime()) ? null : val;
      if (typeof val !== 'string') return null;
      const str = val.trim().toLowerCase();
      if (!str || str === '-' || str === 'n/a') return null;
      const myMatch = str.match(/^(\d{1,2})[\/\-](\d{4})$/);
      if (myMatch) {
        const mes = parseInt(myMatch[1], 10) - 1;
        const anio = parseInt(myMatch[2], 10);
        if (mes >= 0 && mes <= 11) return new Date(anio, mes, 1);
      }
      const ymMatch = str.match(/^(\d{4})[\/\-](\d{1,2})$/);
      if (ymMatch) {
        const anio = parseInt(ymMatch[1], 10);
        const mes = parseInt(ymMatch[2], 10) - 1;
        if (mes >= 0 && mes <= 11) return new Date(anio, mes, 1);
      }
      const dmyMatch = str.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
      if (dmyMatch) {
        return new Date(parseInt(dmyMatch[3], 10), parseInt(dmyMatch[2], 10) - 1, parseInt(dmyMatch[1], 10));
      }
      const ymdMatch = str.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})$/);
      if (ymdMatch) {
        return new Date(parseInt(ymdMatch[1], 10), parseInt(ymdMatch[2], 10) - 1, parseInt(ymdMatch[3], 10));
      }
      const yOnly = str.match(/^\b(19\d{2}|20\d{2})\b$/);
      if (yOnly) {
        return new Date(parseInt(yOnly[1], 10), 0, 1);
      }
      const d = new Date(str);
      return isNaN(d.getTime()) ? null : d;
    };

    const esFechaMayor10AnosLocal = (val: any): boolean => {
      const d = parseFechaLocal(val);
      if (!d) return false;
      const today = new Date();
      let diffY = today.getFullYear() - d.getFullYear();
      if (today.getMonth() < d.getMonth() || (today.getMonth() === d.getMonth() && today.getDate() < d.getDate())) {
        diffY--;
      }
      return diffY >= 10;
    };

    const formatMesAno = (val: any) => {
        if (!val || val === '-') return '-';
        return formatMesAnoSlash(val);
    };

    const padCodigo = (val: any) => {
      if (!val || val === '-') return '-';
      const num = parseInt(String(val), 10);
      if (!isNaN(num)) return String(num).padStart(3, '0');
      return String(val);
    };

    const tableData = equipos.map(eq => {
      let baseRow: any[] = [];
      if (isBie) {
        baseRow = [
          padCodigo(eq.codigo),
          getVal(eq, itemUbicacion, 'ubicacion'),
          getVal(eq, itemPlaca, 'placa'),
          getVal(eq, itemTipo, 'nombre'),
          getVal(eq, itemLongitud, 'longitud'),
          getVal(eq, itemFabricante, 'fabricante'),
          formatMesAno(getVal(eq, itemFechaFab, 'fechaFabricacion')),
          formatMesAno(getVal(eq, itemPruebaH, 'pruebaHidraulica'))
        ];
      } else if (esPuertasRF) {
        baseRow = [
          padCodigo(eq.codigo),
          getVal(eq, itemUbicacion, 'ubicacion'),
          getVal(eq, itemClase, 'clase'),
          getVal(eq, itemTipo, 'tipo')
        ];
      } else if (esHidrante) {
        baseRow = [
          padCodigo(eq.codigo),
          getVal(eq, itemUbicacion, 'ubicacion'),
          getVal(eq, itemTipo, 'tipo'),
          getVal(eq, itemSalidaBocas, 'salidaBocas'),
          getVal(eq, itemDiametro, 'diametro'),
          getVal(eq, itemFabricante, 'fabricante'),
          formatMesAno(getVal(eq, itemFechaFab, 'fechaFabricacion'))
        ];
      } else if (esCanonMonitor) {
        if (canonDataItems.length > 0) {
          baseRow = [
            padCodigo(eq.codigo),
            ...canonDataItems.map(item => {
              const val = eq[item.key] ?? eq[item.id];
              const lbl = normalize(item.label || '');
              
              let candidate = val;
              if (candidate === undefined || candidate === null || candidate === '' || candidate === '-') {
                if (lbl.includes('ubicacion') || lbl.includes('planta') || lbl.includes('nivel') || lbl.includes('cobertura')) {
                  candidate = eq.ubicacion || eq.cobertura;
                } else if (lbl.includes('area') || lbl.includes('área') || lbl.includes('zona')) {
                  candidate = eq.areaProtege || eq.zona;
                } else if (lbl.includes('tipo')) {
                  candidate = eq.tipo || eq.nombre;
                } else if (lbl.includes('caudal')) {
                  candidate = eq.caudal;
                } else if (lbl.includes('diametro') || lbl.includes('diámetro') || lbl.includes('diam')) {
                  candidate = eq.diametro;
                } else if (lbl.includes('fabricante') || lbl.includes('marca')) {
                  candidate = eq.fabricante || eq.marca;
                } else if (lbl.includes('modelo')) {
                  candidate = eq.modelo;
                } else if (lbl.includes('fabricac') || lbl.includes('ano') || lbl.includes('año')) {
                  candidate = eq.fechaFabricacion;
                } else if (lbl.includes('espumogeno') || lbl.includes('espumógeno') || lbl.includes('litros')) {
                  candidate = eq.capacidadEspumogeno;
                } else if (lbl.includes('analitica') || lbl.includes('analítica')) {
                  candidate = eq.fechaAnaliticaEspuma;
                }
              }

              if (item.tipoRespuesta === 'fecha' || lbl.includes('fecha') || lbl.includes('fabricac') || lbl.includes('analitica') || lbl.includes('analítica')) {
                return formatMesAno(candidate || '-');
              }
              
              if (lbl.includes('ubicacion') || lbl.includes('planta') || lbl.includes('nivel') || lbl.includes('cobertura')) {
                let uStr = candidate !== undefined && candidate !== null && candidate !== '' ? String(candidate).toUpperCase().replace(/[\r\n]+/g, ' ').trim() : '-';
                if (uStr.length > 40) uStr = uStr.substring(0, 40);
                return uStr;
              }

              if (candidate !== undefined && candidate !== null && candidate !== '') {
                return String(candidate).replace(/[\r\n]+/g, ' ').trim();
              }
              return '-';
            })
          ];
        } else {
          baseRow = [
            padCodigo(eq.codigo),
            getVal(eq, itemUbicacion, 'ubicacion'),
            getVal(eq, itemAreaProtege, 'areaProtege'),
            getVal(eq, itemTipoCanon || itemTipo, 'tipo'),
            getVal(eq, itemCaudal, 'caudal'),
            getVal(eq, itemDiametroEntrada || itemDiametro, 'diametro'),
            getVal(eq, itemFabricante || itemMarca, 'fabricante'),
            getVal(eq, itemModelo, 'modelo'),
            getVal(eq, itemAnoFabCanon || itemFechaFab, 'fechaFabricacion'),
            getVal(eq, itemLitrosEspuma, 'capacidadEspumogeno'),
            formatMesAno(getVal(eq, itemAnaliticaEspuma, 'fechaAnaliticaEspuma'))
          ];
        }
      } else if (esCasetas) {
        baseRow = [
          padCodigo(eq.codigo),
          getVal(eq, itemUbicacion, 'ubicacion'),
          getVal(eq, itemTipoCaseta, 'tipo'),
          formatMesAno(getVal(eq, item70Fab, 'fechaFabricacion70')),
          formatMesAno(getVal(eq, item70PH, 'fechaPH70')),
          formatMesAno(getVal(eq, item45FabA, 'fechaFabricacion45A') !== '-' ? getVal(eq, item45FabA, 'fechaFabricacion45A') : getVal(eq, item45Fab, 'fechaFabricacion45')),
          formatMesAno(getVal(eq, item45PHA, 'fechaPH45A') !== '-' ? getVal(eq, item45PHA, 'fechaPH45A') : getVal(eq, item45PH, 'fechaPH45')),
          formatMesAno(getVal(eq, item45FabB, 'fechaFabricacion45B')),
          formatMesAno(getVal(eq, item45PHB, 'fechaPH45B'))
        ];
      } else if (esAlumbrado) {
        const getAlumbradoVal = (checkKey: string, keywords: string[]) => {
          let raw: any = undefined;
          if (checkKey && eq[checkKey] !== undefined && eq[checkKey] !== null && eq[checkKey] !== '') {
            raw = eq[checkKey];
          }
          if (raw === undefined) {
            const item = checkItemsDeSistema.find(it => {
              const l = normalize(it.label || '');
              return keywords.some(kw => l.includes(kw));
            });
            if (item && eq[item.key] !== undefined && eq[item.key] !== null && eq[item.key] !== '') {
              raw = eq[item.key];
            }
          }
          if (raw === undefined) {
            for (const [k, v] of Object.entries(eq)) {
              if (v === undefined || v === null || v === '') continue;
              const kNorm = normalize(k);
              if (keywords.some(kw => kNorm.includes(kw))) {
                raw = v;
                break;
              }
            }
          }
          if (raw === undefined || raw === null || raw === '') {
            return 'CORRECTO';
          }
          if (raw === true || (typeof raw === 'string' && raw.trim().toLowerCase() === 'true')) return 'CORRECTO';
          if (raw === false || (typeof raw === 'string' && raw.trim().toLowerCase() === 'false')) return 'NO CORRECTO';

          const strUpper = String(raw).trim().toUpperCase();
          if (strUpper.includes('NO CORRECTO') || strUpper.includes('INCORRECTO') || strUpper.includes('NO CONFORME') || strUpper === 'NO' || strUpper === 'X') {
            return 'NO CORRECTO';
          }
          if (strUpper.includes('CORRECTO') || strUpper.includes('CONFORME') || strUpper === 'SI' || strUpper === 'SÍ' || strUpper === 'OK' || strUpper === 'TICK') {
            return 'CORRECTO';
          }
          return String(raw).trim();
        };

        const mark1 = getAlumbradoVal(checkKeys[0], ['reposo', 'con tension', '230v']);
        const mark2 = getAlumbradoVal(checkKeys[1], ['bateria', 'sin tension']);
        baseRow = [
          padCodigo(eq.codigo),
          getVal(eq, itemUbicacion, 'ubicacion'),
          getVal(eq, itemClase, 'clase'),
          getVal(eq, itemTipo, 'tipo'),
          getVal(eq, itemSubcuadro, 'subcuadro'),
          mark1,
          mark2
        ];
        return baseRow;
      } else if (esAspiracion) {
        const numVal = padCodigo(eq.codigo || (itemNumEquipo ? eq[itemNumEquipo.key] : '') || eq['item_1781450951153']);
        const ubicVal = getVal(eq, itemUbicacion, 'ubicacion') !== '-' ? getVal(eq, itemUbicacion, 'ubicacion') : (eq['item_1781450347606'] || '-');
        const areaVal = getVal(eq, itemAreaProtege, 'areaProtege') !== '-' 
          ? getVal(eq, itemAreaProtege, 'areaProtege') 
          : (getVal(eq, null, 'cobertura') !== '-' ? getVal(eq, null, 'cobertura') : (eq['item_1782812695799'] || getVal(eq, null, 'zona')));
        const marcaVal = getVal(eq, itemMarca || itemFabricante, 'marca') !== '-' 
          ? getVal(eq, itemMarca || itemFabricante, 'marca') 
          : (eq['item_1783242843266'] || getVal(eq, null, 'fabricante'));
        const modeloVal = getVal(eq, itemModelo || itemTipo, 'modelo') !== '-' 
          ? getVal(eq, itemModelo || itemTipo, 'modelo') 
          : (eq['item_1783242860536'] || getVal(eq, null, 'tipo'));
        const fuenteVal = getVal(eq, itemFuenteAlimenta, 'fuenteAlimentacion') !== '-' 
          ? getVal(eq, itemFuenteAlimenta, 'fuenteAlimentacion') 
          : (eq['item_1790796399005'] || getVal(eq, null, 'fuente'));
        const fechaFiltroVal = formatMesAno(getVal(eq, itemFechaFiltro, 'fechaFiltro') !== '-' ? getVal(eq, itemFechaFiltro, 'fechaFiltro') : eq['item_1790796110621']);

        baseRow = [
          numVal,
          ubicVal,
          areaVal,
          marcaVal,
          modeloVal,
          fuenteVal,
          fechaFiltroVal
        ];
      } else if (esFuenteAlimentacion) {
        const numVal = padCodigo(eq.codigo || eq['item_1783446879754']);
        const ubicVal = getVal(eq, itemUbicacion, 'ubicacion') !== '-' ? getVal(eq, itemUbicacion, 'ubicacion') : (eq['item_1782080105158'] || '-');
        const sistAlimVal = eq['item_1790809265310'] || getVal(eq, null, 'sistemaAlimentado') || getVal(eq, null, 'sistemaAlimenta') || '-';
        const marcaVal = getVal(eq, itemMarca || itemFabricante, 'marca') !== '-' ? getVal(eq, itemMarca || itemFabricante, 'marca') : (eq['item_1782080045862'] || '-');
        const modeloVal = getVal(eq, itemModelo || itemTipo, 'modelo') !== '-' ? getVal(eq, itemModelo || itemTipo, 'modelo') : (eq['item_1790809287180'] || '-');
        const tensEntVal = eq['item_1785327947110'] || eq['tensionEntrada'] || '-';
        const tensSalVal = eq['item_1785328062685'] || eq['tensionSalida'] || '-';
        const ampVal = eq['item_1785328074061'] || eq['amperios'] || '-';
        const tipoBatVal = eq['item_1785328192547'] || eq['tipoBaterias'] || '-';

        baseRow = [
          numVal,
          ubicVal,
          sistAlimVal,
          marcaVal,
          modeloVal,
          tensEntVal,
          tensSalVal,
          ampVal,
          tipoBatVal
        ];
      } else if (esSenalizacion) {
        baseRow = [
          padCodigo(eq.codigo || eq.numero),
          ...(senalizacionTodosItems.length > 0
            ? senalizacionTodosItems.map(it => {
                if (esItemCheckSenalizacion(it)) {
                  const raw = eq[it.key];
                  if (raw === true || (typeof raw === 'string' && ['true', 'correcto', 'conforme', 'si', 'sí', 'ok'].includes(raw.trim().toLowerCase()))) return 'CORRECTO';
                  if (raw === false || (typeof raw === 'string' && ['false', 'no correcto', 'no conforme', 'incorrecto', 'no'].includes(raw.trim().toLowerCase()))) return 'NO CORRECTO';
                  return '-';
                }
                const v = getVal(eq, it, it.key);
                return (it.tipoRespuesta === 'fecha' && v !== '-') ? formatMesAno(v) : v;
              })
            : [getVal(eq, itemUbicacion, 'ubicacion'), getVal(eq, itemTipo, 'tipo')])
        ];
      } else {
        baseRow = [
          padCodigo(eq.codigo),
          getVal(eq, itemUbicacion, 'ubicacion'),
          getVal(eq, itemPlaca, 'placa'),
          getVal(eq, itemTipo, 'nombre'),
          getVal(eq, itemFabricante, 'fabricante'),
          formatMesAno(getVal(eq, itemFechaFab, 'fechaFabricacion')),
          formatMesAno(getVal(eq, itemRetimbre, 'ultimoRetimbre'))
        ];
      }

      return [
        ...baseRow,
        ...checkKeys.map(k => {
          let val = eq[k];
          if (val === undefined && esAspiracion) {
            if (k === 'item_1782813184830') val = eq['marcadoCe'] ?? eq['ce'] ?? eq['marcado'];
            else if (k === 'item_1783242925468') val = eq['accesoEquipo'] ?? eq['acceso'];
            else if (k === 'item_1783242937070') val = eq['tuberiasConexiones'] ?? eq['tuberias'];
            else if (k === 'item_1790796303149') val = eq['orificiosMuestreo'] ?? eq['orificios'];
            else if (k === 'item_1783242906595') val = eq['actuacionAlarma'] ?? eq['alarma'];
            else if (k === 'item_1782813229843') val = eq['tiempoRespuesta'] ?? eq['tiempo'];
            else if (k === 'item_1783242965868') val = eq['averiaCaudalBajo'] ?? eq['caudalBajo'];
            else if (k === 'item_1782813197046') val = eq['averiaCaudalAlto'] ?? eq['caudalAlto'];
            else if (k === 'item_1783242992888') val = eq['transmisionSenales'] ?? eq['transmision'];
          }
          if (val === undefined && esFuenteAlimentacion) {
            if (k === 'item_1782080193557') val = eq['marcadoCe'] ?? eq['ce'] ?? eq['marcado'];
            else if (k === 'item_1782157877715') val = eq['baterias'] ?? eq['bateria'];
            else if (k === 'item_1785328295083') val = eq['funcionamientoBateria'];
            else if (k === 'item_1790809518416') val = eq['funcionamiento230v'];
            else if (k === 'item_1785328267906') val = eq['supervisionFallo'];
            else if (k === 'item_1785328469505') val = eq['estadoGeneralCableado'] ?? eq['cableado'];
          }
          if (val === undefined) {
            if (k === 'checkPuertaCristal') val = eq['item_1790629281657'];
            else if (k === 'item_1790629281657') val = eq['checkPuertaCristal'];
          }
          return getMark(val);
        })
      ];
    });

    const usarLayoutVertical = !esAlumbrado && !esAspiracion && !esFuenteAlimentacion && !esSenalizacion && ((!esExtintor && !esBie && !esPuertasRF && !esHidrante && !esCasetas && !esCanonMonitor) || checkKeys.length > 22);

    let finalY = currentY;

    if (usarLayoutVertical) {
      // 1. Cabecera de la sección con título e icono
      const dibujarHeaderDeSistema = () => {
        if (currentY > 140) {
          doc.addPage();
          const newPageNum = (doc.internal as any).getNumberOfPages();
          if (!drawnTablePages.has(newPageNum)) {
            drawTableHeader(newPageNum);
            drawnTablePages.add(newPageNum);
          }
          currentY = 34;
        }

        if (iconoBase64) {
          try {
            const imgProps = doc.getImageProperties(iconoBase64);
            const maxWidth = 12;
            const maxHeight = 12;
            const imgRatio = imgProps.width / imgProps.height;
            let imgWidth = maxWidth;
            let imgHeight = imgWidth / imgRatio;
            if (imgHeight > maxHeight) {
              imgHeight = maxHeight;
              imgWidth = imgHeight * imgRatio;
            }
            const xOffset = 14 + (maxWidth - imgWidth) / 2;
            const yOffset = (currentY + 2) + (maxHeight - imgHeight) / 2;
            doc.addImage(iconoBase64, 'PNG', xOffset, yOffset, imgWidth, imgHeight);
          } catch (err) {
            console.error("Error rendering section icon:", err);
          }
        }
        doc.setFont("helvetica", "bold");
        doc.setFontSize(12);
        doc.setTextColor(0, 0, 0);
        doc.text(title, iconoBase64 ? 30 : 14, currentY + 7);

        doc.setFont("helvetica", "normal");
        doc.setFontSize(8.5);
        doc.setTextColor(0, 0, 0);
        const textoAnomalias = 'Las anotaciones en ';
        const textoRojo = 'rojo';
        const textoO = ' o con una ';
        const textoX = 'X';
        const textoFinal = ' indican anomalías que deben corregirse.';
        const subX = iconoBase64 ? 30 : 14;
        const subY = currentY + 12;
        doc.text(textoAnomalias, subX, subY);
        const w1 = doc.getTextWidth(textoAnomalias);
        doc.setTextColor(anomalyTextColor[0], anomalyTextColor[1], anomalyTextColor[2]);
        doc.text(textoRojo, subX + w1, subY);
        const w2 = doc.getTextWidth(textoRojo);
        doc.setTextColor(0, 0, 0);
        doc.text(textoO, subX + w1 + w2, subY);
        const w3 = doc.getTextWidth(textoO);
        doc.setTextColor(anomalyTextColor[0], anomalyTextColor[1], anomalyTextColor[2]);
        doc.text(textoX, subX + w1 + w2 + w3, subY);
        const w4 = doc.getTextWidth(textoX);
        doc.setTextColor(0, 0, 0);
        doc.text(textoFinal, subX + w1 + w2 + w3 + w4, subY);

        currentY += 16;
      };

      // Paso 1: Agrupar checkItemsDeSistema en secciones
      interface SectionData {
        title: string;
        items: any[];
        key: string;
      }

      // Reordenar items para DETECCIÓN DE MONÓXIDO (CO) o cualquier sistema con Cobertura y Ubicación de Central:
      // Colocar "Ubicación de la central" justo después de "Área de cobertura de este sistema"
      let itemsParaAgrupar = [...checkItemsDeSistema];

      const isItemUbicCentral = (it: any) => {
        if (!it) return false;
        const l = (it.label || '').toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
        const k = (it.key || '').toLowerCase();
        return l.includes('ubicacion de la central') ||
               l.includes('ubicacion central') ||
               l.includes('centralita') ||
               (l.includes('central') && (l.includes('ubicaci') || l.includes('situaci') || l.includes('emplazamiento') || l.includes('donde') || l.includes('lugar'))) ||
               (l.includes('ubicaci') && (k.includes('central') || l.includes('central'))) ||
               k === 'item_1784698128934';
      };

      const isItemCobertura = (it: any) => {
        if (!it) return false;
        const l = (it.label || '').toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
        const k = (it.key || '').toLowerCase();
        return l.includes('cobertura') || k.includes('cobertura') || k === 'item_1783446879754';
      };

      const ubicCentralIdx = itemsParaAgrupar.findIndex(isItemUbicCentral);
      const coberturaIdx = itemsParaAgrupar.findIndex(isItemCobertura);

      if (ubicCentralIdx !== -1 && coberturaIdx !== -1 && ubicCentralIdx !== coberturaIdx + 1) {
        const [ubicItem] = itemsParaAgrupar.splice(ubicCentralIdx, 1);
        const newCoberturaIdx = itemsParaAgrupar.findIndex(isItemCobertura);
        if (newCoberturaIdx !== -1) {
          itemsParaAgrupar.splice(newCoberturaIdx + 1, 0, ubicItem);
        } else {
          itemsParaAgrupar.splice(coberturaIdx + 1, 0, ubicItem);
        }
      }

      const sectionsList: SectionData[] = [];
      let currentSection: SectionData | null = null;

      for (const item of itemsParaAgrupar) {
        if (item.tipoRespuesta === 'seccion' || item.tipoRespuesta === 'titulo') {
          currentSection = {
            title: item.label || 'Sección',
            items: [],
            key: item.key
          };
          sectionsList.push(currentSection);
        } else if (item.tipoRespuesta === 'grafico' || (
          typeof item.label === 'string' && (
            item.label.toUpperCase().includes('CAUDAL Y PRESI') ||
            item.label.toUpperCase().includes('CURVA DE CAUDAL')
          )
        )) {
          currentSection = {
            title: item.label || 'Prueba de Caudal y Presión',
            items: [item],
            key: item.key
          };
          sectionsList.push(currentSection);
          currentSection = null;
        } else {
          if (!currentSection) {
            currentSection = {
              title: 'General',
              items: [],
              key: 'default_sec'
            };
            sectionsList.push(currentSection);
          }
          currentSection.items.push(item);
        }
      }

      // Definir valor de visualización genérico
      const getDisplayValue = (val: any) => {
        if (val === true || (typeof val === 'string' && val.trim().toLowerCase() === 'true')) return 'SÍ';
        if (val === false || (typeof val === 'string' && val.trim().toLowerCase() === 'false')) return 'NO';
        if (val === undefined || val === null || val === '') return '-';
        const str = String(val).trim();
        if (str.toLowerCase() === 'true') return 'SÍ';
        if (str.toLowerCase() === 'false') return 'NO';
        if (/^\d{4}[-\/]\d{1,2}/.test(str) || /^\d{1,2}[-\/]\d{4}/.test(str)) {
          return formatMesAnoSlash(str);
        }
        return str;
      };

      // 2. Tablas por cada equipo
      for (let eqIdx = 0; eqIdx < equipos.length; eqIdx++) {
        const eq = equipos[eqIdx];

        if (eqIdx === 0) {
          dibujarHeaderDeSistema();
        } else if (repetirHeaderPorEquipo) {
          doc.addPage();
          const newPageNum = (doc.internal as any).getNumberOfPages();
          if (!drawnTablePages.has(newPageNum)) {
            drawTableHeader(newPageNum);
            drawnTablePages.add(newPageNum);
          }
          currentY = 34;
          dibujarHeaderDeSistema();
        } else if (currentY > 150) {
          doc.addPage();
          const newPageNum = (doc.internal as any).getNumberOfPages();
          if (!drawnTablePages.has(newPageNum)) {
            drawTableHeader(newPageNum);
            drawnTablePages.add(newPageNum);
          }
          currentY = 34;
        }

        // Renderizar las secciones de este equipo
        let previousSecWas218 = false;

        for (const sec of sectionsList) {
          // Filtrar items fijos y excluidos de esta sección
          const nombreSistemaUpper = title.toUpperCase();

          const filteredSecItems = sec.items.filter(item => {
            if (!item.label || item.label.trim() === '') return false;
            // Filtrar ítems que no contengan letras (solo números, puntos, guiones o espacios) ya que son filas vacías/fantasma
            const hasLetters = /[a-zA-ZáéíóúüñÁÉÍÓÚÜÑ]/.test(item.label);
            if (!hasLetters) return false;
            const lbl = normalize(item.label || '');
            const isNotas = lbl.includes('notas') || lbl.includes('observaciones') || lbl.includes('anomal');
            
            const esExtintor = nombreSistemaUpper.includes('EXTINTOR');
            const esBie = nombreSistemaUpper.includes('BIE') || nombreSistemaUpper.includes('BOCA');
            const esPuertasRF = nombreSistemaUpper.includes('PUERTA') || nombreSistemaUpper.includes('CORTAFUEGO') || nombreSistemaUpper.includes('RF');
            const esCasetas = nombreSistemaUpper.includes('CASETA') || nombreSistemaUpper.includes('DOTACION') || nombreSistemaUpper.includes('DOTACIÓN');
            const esHidrante = nombreSistemaUpper.includes('HIDRANTE') && !esCasetas;
            const esCanonMonitor = (nombreSistemaUpper.includes('CANON') || nombreSistemaUpper.includes('CAÑON') || nombreSistemaUpper.includes('CAÑÓN') || nombreSistemaUpper.includes('MONITOR')) && (nombreSistemaUpper.includes('MONITOR') || nombreSistemaUpper.includes('ESPUMA'));
            const esSistemaVerticalPuro = !esExtintor && !esBie && !esPuertasRF && !esHidrante && !esCasetas && !esCanonMonitor;

            const isFixed = fixedItemsKeys.includes(item.key);
            
            // Si es un sistema vertical puro (como Bomba Jockey, Detección, Abastecimiento, etc.),
            // no debemos ocultar los campos de ubicación ni los campos fijos como marca/fabricante/fecha_fab,
            // ya que estos sistemas no tienen una tabla horizontal inicial donde se muestren dichos campos.
            const excludeUbicacion = !esSistemaVerticalPuro;
            
            const isExcluded = lbl.includes('orden de lista') || 
                               (excludeUbicacion && lbl.includes('ubicacion')) || 
                               lbl.includes('sin uso') || 
                               lbl.includes('imagen') ||
                               lbl.includes('fecha de revision') ||
                               lbl.includes('fecha revision') ||
                               item.tipoRespuesta === 'imagen' ||
                               (sec.title.toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").includes('DATOS INSTALACI') && isItemUbicCentral(item));
                               
            const bypassFixed = esSistemaVerticalPuro || nombreSistemaUpper.includes('DETECCIÓN') || nombreSistemaUpper.includes('DETECCION');
            
            return !isNotas && !(isFixed && !bypassFixed) && !isExcluded;
          });

          if (filteredSecItems.length === 0) continue;

          const secTitleNorm = sec.title.toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
          const isSecPuestoControl = secTitleNorm.includes('2.18') || 
                                     secTitleNorm.includes('PUESTO DE CONTROL') || 
                                     secTitleNorm.includes('PUESTOS DE CONTROL') ||
                                     filteredSecItems.some(it => {
                                       const l = (it.label || '').toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
                                       return l.includes('2.18') || l.includes('PUESTO DE CONTROL') || l.includes('PUESTOS DE CONTROL');
                                     });

          const isEspumaSystem = nombreSistemaUpper.includes('ESPUMA') || nombreSistemaUpper.includes('AGUA-ESPUMA') || nombreSistemaUpper.includes('AGUA ESPUMA');
          const shouldBreakAfter218 = isEspumaSystem && previousSecWas218;

          // En Extinción con Espuma tras el puesto de control 2.18, la sección posterior salta obligatoriamente a la siguiente hoja (Regla 57)
          if (shouldBreakAfter218) {
            if (currentY > 34) {
              doc.addPage();
              const newPageNum = (doc.internal as any).getNumberOfPages();
              if (!drawnTablePages.has(newPageNum)) {
                drawTableHeader(newPageNum);
                drawnTablePages.add(newPageNum);
              }
              currentY = 34;
            }
            previousSecWas218 = false;
          } else {
            const isItemTablaOGraficoPag = (item: any) => {
              if (item.tipoRespuesta === 'tabla' || item.tipoRespuesta === 'grafico') return true;
              const lbl = (item.label || '').toUpperCase();
              return lbl.includes('CAUDAL Y PRESI') || lbl.includes('CURVA DE CAUDAL');
            };
            const normalItemsCount = filteredSecItems.filter(item => !isItemTablaOGraficoPag(item)).length;
            const hasTableItem = filteredSecItems.some(item => isItemTablaOGraficoPag(item));
            const hasGraficoItem = filteredSecItems.some(item => {
              if (item.tipoRespuesta === 'grafico') return true;
              const lbl = (item.label || '').toUpperCase();
              return lbl.includes('CAUDAL Y PRESI') || lbl.includes('CURVA DE CAUDAL');
            });
            const isCurvaOCaudalSec = (hasGraficoItem || (hasTableItem && (secTitleNorm.includes('PRUEBA DE CAUDAL') || secTitleNorm.includes('CURVA')))) && !secTitleNorm.includes('11.');

            let shouldBreakPage = false;

            if (isCurvaOCaudalSec || hasGraficoItem) {
              // El bloque de curva de bomba (tabla 12 + nominales + gráfico) requiere ~105 mm.
              // La sección 11 (pregunta de curva) se mantiene en la página anterior.
              if (currentY > 34 && (currentY + 105 > 195)) {
                shouldBreakPage = true;
              }
            } else if (isSecPuestoControl) {
              if (currentY > 34 && (currentY + 30 > 195)) {
                shouldBreakPage = true;
              }
            } else if (hasTableItem) {
              if (currentY > 34 && (currentY + 35 > 195)) {
                shouldBreakPage = true;
              }
            } else if (normalItemsCount <= 3) {
              // Secciones cortas (como Conclusiones de 1 sola pregunta):
              // Solo saltar si no cabe en el espacio restante (hasta Y = 195 mm, o 200 mm para Conclusiones para evitar hoja suelta)
              const isConclusionesSec = secTitleNorm.includes('CONCLUSIONES') || secTitleNorm.includes('CONCLUSIO');
              const neededHeight = normalItemsCount * 4.9 + 7.5;
              const maxAllowedY = isConclusionesSec ? 200 : 195;
              if (currentY > 34 && (currentY + neededHeight > maxAllowedY)) {
                shouldBreakPage = true;
              }
            } else {
              // Cuestionarios más largos: permitir que aprovechen el final de la página actual
              // y continúen en la siguiente mediante la paginación natural de autoTable.
              // Solo saltar si no cabe ni la cabecera con preguntas (Y > 180)
              if (currentY > 180) {
                shouldBreakPage = true;
              }
            }

            if (shouldBreakPage) {
              doc.addPage();
              const newPageNum = (doc.internal as any).getNumberOfPages();
              if (!drawnTablePages.has(newPageNum)) {
                drawTableHeader(newPageNum);
                drawnTablePages.add(newPageNum);
              }
              currentY = 34;
            }
          }

          const isCheckOInspeccion = (lbl: string, it?: any) => {
            const l = (lbl || '').toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
            if (l.includes('arranque') || l.includes('manual') || l.includes('automatic') || l.includes('prueba') || l.includes('comprobaci') || l.includes('maniobra') || l.includes('pulsador') || l.includes('paro') || l.includes('tension') || l.includes('fusible') || l.includes('alarma') || l.includes('presostato')) return true;
            if (/^\s*[2-9]\.\d+/.test(l)) return true;
            if (it && (it.tipoRespuesta === 'check' || (Array.isArray(it.opciones) && (it.opciones.includes('CORRECTO') || it.opciones.includes('CONFORME'))))) return true;
            return false;
          };

          if (secTitleNorm.includes('DATOS INSTALACIÓN') || secTitleNorm.includes('DATOS INSTALACION')) {
            // Renderizar Sección 1: Datos de instalación en 6 columnas (3 pares de datos)
            const datosRows: any[] = [];
            let i = 0;
            while (i < filteredSecItems.length) {
              const item1 = filteredSecItems[i];
              const lbl1Norm = (item1.label || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
              const isFullWidthItem = lbl1Norm.includes('tipo de instalacion') || (item1.label || '').trim().startsWith('1.1');

              if (isFullWidthItem) {
                let val1 = getDisplayValue(eq[item1.key]);
                if ((val1 === '-' || !val1) && (item1.key === 'ubicacion' || lbl1Norm.includes('ubicacion') || lbl1Norm.includes('cobertura') || lbl1Norm.includes('planta'))) {
                  val1 = getDisplayValue(eq.ubicacion || eq.cobertura);
                }
                if ((item1.key === 'ubicacion' || lbl1Norm.includes('ubicacion') || lbl1Norm.includes('cobertura') || lbl1Norm.includes('planta')) && val1 && val1 !== '-') {
                  val1 = String(val1).toUpperCase();
                }
                datosRows.push([
                  { content: item1.label || '', colSpan: 2, styles: { fontStyle: 'bold', fillColor: [245, 247, 250] } },
                  { content: val1, colSpan: 4, styles: { halign: 'left', fontStyle: 'bold' } },
                  '', '', '', ''
                ]);
                i += 1;
                continue;
              }

              let val1 = getDisplayValue(eq[item1.key]);
              if ((val1 === '-' || !val1) && (item1.key === 'ubicacion' || lbl1Norm.includes('ubicacion') || lbl1Norm.includes('cobertura') || lbl1Norm.includes('planta'))) {
                val1 = getDisplayValue(eq.ubicacion || eq.cobertura);
              }
              if ((item1.key === 'ubicacion' || lbl1Norm.includes('ubicacion') || lbl1Norm.includes('cobertura') || lbl1Norm.includes('planta')) && val1 && val1 !== '-') {
                val1 = String(val1).toUpperCase();
              }
              
              let label2 = '';
              let val2 = '';
              let advance = 1;

              if (i + 1 < filteredSecItems.length) {
                const item2 = filteredSecItems[i + 1];
                const lbl2Norm = (item2.label || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
                if (!lbl2Norm.includes('tipo de instalacion') && !(item2.label || '').trim().startsWith('1.1')) {
                  label2 = item2.label || '';
                  val2 = getDisplayValue(eq[item2.key]);
                  if ((val2 === '-' || !val2) && (item2.key === 'ubicacion' || lbl2Norm.includes('ubicacion') || lbl2Norm.includes('cobertura') || lbl2Norm.includes('planta'))) {
                    val2 = getDisplayValue(eq.ubicacion || eq.cobertura);
                  }
                  if ((item2.key === 'ubicacion' || lbl2Norm.includes('ubicacion') || lbl2Norm.includes('cobertura') || lbl2Norm.includes('planta')) && val2 && val2 !== '-') {
                    val2 = String(val2).toUpperCase();
                  }
                  advance = 2;
                }
              }
              
              let label3 = '';
              let val3 = '';
              if (advance === 2 && i + 2 < filteredSecItems.length) {
                const item3 = filteredSecItems[i + 2];
                const lbl3Norm = (item3.label || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
                if (!lbl3Norm.includes('tipo de instalacion') && !(item3.label || '').trim().startsWith('1.1')) {
                  label3 = item3.label || '';
                  val3 = getDisplayValue(eq[item3.key]);
                  if ((val3 === '-' || !val3) && (item3.key === 'ubicacion' || lbl3Norm.includes('ubicacion') || lbl3Norm.includes('cobertura') || lbl3Norm.includes('planta'))) {
                    val3 = getDisplayValue(eq.ubicacion || eq.cobertura);
                  }
                  if ((item3.key === 'ubicacion' || lbl3Norm.includes('ubicacion') || lbl3Norm.includes('cobertura') || lbl3Norm.includes('planta')) && val3 && val3 !== '-') {
                    val3 = String(val3).toUpperCase();
                  }
                  advance = 3;
                }
              }
              
              datosRows.push([
                item1.label || '',
                val1,
                label2,
                val2,
                label3,
                val3
              ]);
              i += advance;
            }

            autoTable(doc, {
              startY: currentY,
              margin: { top: 40, left: 14, right: 14 },
              tableWidth: 269,
              headStyles: { fillColor: [128, 0, 32], textColor: [255, 255, 255], fontSize: 7.5, halign: 'center', valign: 'middle', lineWidth: 0.1, lineColor: [255, 255, 255] },
              bodyStyles: { fontSize: 7, halign: 'left', valign: 'middle', lineWidth: 0.1, lineColor: [200, 200, 200] },
              columnStyles: {
                0: { halign: 'left', cellWidth: 55 },
                1: { halign: 'center', cellWidth: 34 },
                2: { halign: 'left', cellWidth: 55 },
                3: { halign: 'center', cellWidth: 34 },
                4: { halign: 'left', cellWidth: 55 },
                5: { halign: 'center', cellWidth: 36 }
              },
                head: [
                  [{ content: sec.title, colSpan: 6, styles: { fillColor: [128, 0, 32], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8.5, halign: 'left' } }]
                ],
              body: datosRows,
              didDrawPage: function (_data: any) {
                const absolutePageNum = (doc.internal as any).getCurrentPageInfo().pageNumber;
                if (!drawnTablePages.has(absolutePageNum)) {
                  drawTableHeader(absolutePageNum);
                  drawnTablePages.add(absolutePageNum);
                }
              },
              didParseCell: function (data: any) {
                if (data.section === 'body') {
                  data.cell.styles.overflow = 'hidden';
                  data.cell.styles.valign = 'middle';
                  const rawVal = data.cell.raw !== undefined && data.cell.raw !== null ? data.cell.raw : data.cell.text;
                  const strVal = Array.isArray(rawVal) ? rawVal.join(' ') : String(rawVal);
                  const cleanStr = strVal.replace(/[\r\n]+/g, ' ').trim();
                  if (cleanStr && cleanStr !== 'TICK') {
                    data.cell.text = [cleanStr];
                  }

                  const idx = data.row.index * 3;
                  const item1 = filteredSecItems[idx];
                  const item2 = filteredSecItems[idx + 1];
                  const item3 = filteredSecItems[idx + 2];

                  const esExtintor = title.toUpperCase().includes('EXTINTOR') || (typeof eq.nombre === 'string' ? eq.nombre : '').toUpperCase().includes('EXTINTOR') || (typeof eq.clase === 'string' ? eq.clase : '').toUpperCase().includes('EXTINTOR');
                  const esBie = title.toUpperCase().includes('BIE') || title.toUpperCase().includes('BOCA') || (typeof eq.nombre === 'string' ? eq.nombre : '').toUpperCase().includes('BIE') || (typeof eq.clase === 'string' ? eq.clase : '').toUpperCase().includes('BIE');

                  if (data.column.index === 1 && item1 && item1.tipoRespuesta === 'fecha') {
                    const estF1 = determinarEstadoFecha(eq, item1.key, item1.label || '', esBie, esExtintor, itemFechaFab?.key, itemRetimbre?.key || itemPruebaH?.key);
                    if (estF1 === 'error') {
                      data.cell.styles.textColor = [200, 0, 0];
                      data.cell.styles.fontStyle = 'bold';
                    } else if (estF1 === 'warning') {
                      data.cell.styles.textColor = [0, 82, 204];
                      data.cell.styles.fontStyle = 'bold';
                    }
                  }
                  if (data.column.index === 3 && item2 && item2.tipoRespuesta === 'fecha') {
                    const estF2 = determinarEstadoFecha(eq, item2.key, item2.label || '', esBie, esExtintor, itemFechaFab?.key, itemRetimbre?.key || itemPruebaH?.key);
                    if (estF2 === 'error') {
                      data.cell.styles.textColor = [200, 0, 0];
                      data.cell.styles.fontStyle = 'bold';
                    } else if (estF2 === 'warning') {
                      data.cell.styles.textColor = [0, 82, 204];
                      data.cell.styles.fontStyle = 'bold';
                    }
                  }
                  if (data.column.index === 5 && item3 && item3.tipoRespuesta === 'fecha') {
                    const estF3 = determinarEstadoFecha(eq, item3.key, item3.label || '', esBie, esExtintor, itemFechaFab?.key, itemRetimbre?.key || itemPruebaH?.key);
                    if (estF3 === 'error') {
                      data.cell.styles.textColor = [200, 0, 0];
                      data.cell.styles.fontStyle = 'bold';
                    } else if (estF3 === 'warning') {
                      data.cell.styles.textColor = [0, 82, 204];
                      data.cell.styles.fontStyle = 'bold';
                    }
                  }

                  if (data.column.index === 0 || data.column.index === 2 || data.column.index === 4) {
                    data.cell.styles.fontStyle = 'bold';
                    if (title.toUpperCase().includes('DETECCIÓN') || title.toUpperCase().includes('DETECCION')) {
                      data.cell.styles.fillColor = [70, 80, 95];
                      data.cell.styles.textColor = [255, 255, 255];
                      data.cell.styles.lineColor = [255, 255, 255];
                    } else {
                      data.cell.styles.fillColor = [245, 247, 250];
                    }
                  }
                  if (data.column.index === 1 || data.column.index === 3 || data.column.index === 5) {
                    const rawStr = String(data.cell.raw || '').toUpperCase().trim();
                    if (rawStr.includes('NO CORRECTO') || rawStr.includes('NO CONFORME')) {
                      data.cell.styles.textColor = [200, 0, 0];
                      data.cell.styles.fontStyle = 'bold';
                    } else if (rawStr.includes('CORRECTO') || rawStr.includes('CONFORME')) {
                      data.cell.styles.textColor = [0, 128, 0];
                      data.cell.styles.fontStyle = 'bold';
                    }
                  }

                  const itemForCol = data.column.index < 2 ? item1 : (data.column.index < 4 ? item2 : item3);
                  if (itemForCol) {
                    const lblNorm = (itemForCol.label || '').toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
                    const esBombaDieselNum = lblNorm.includes('esta es la bomba') && (lblNorm.includes('numero') || lblNorm.includes('nº') || lblNorm.includes('no.'));
                    const isCheckCol = isCheckOInspeccion(lblNorm, itemForCol);
                    const esCuadroPregunta = !isCheckCol && ((lblNorm.includes('cuadro') && (lblNorm.includes('control') || lblNorm.includes('mando'))) || lblNorm.includes('ubicacion del cuadro') || lblNorm.includes('ubicacion cuadro'));
                    const esCentralPregunta = !isCheckCol && (
                      lblNorm.includes('ubicacion de la central') ||
                      lblNorm.includes('ubicacion central') ||
                      lblNorm.includes('centralita') ||
                      (lblNorm.includes('central') && (lblNorm.includes('ubicaci') || lblNorm.includes('situaci') || lblNorm.includes('emplazamiento')))
                    );
                    if (!isCheckCol && (lblNorm.includes('cobertura') || esBombaDieselNum || lblNorm.includes('instalaciones que abastece') || lblNorm.includes('se alimenta') || esCuadroPregunta || esCentralPregunta)) {
                      data.cell.styles.fillColor = [255, 249, 196]; // amarillo claro #FFF9C4
                      if (data.column.index % 2 === 1) {
                        data.cell.styles.fontStyle = 'bold';
                        data.cell.styles.textColor = [0, 0, 0];
                      } else {
                        data.cell.styles.textColor = [0, 0, 0];
                      }
                    }
                  }
                }
              }
            });
            currentY = (doc as any).lastAutoTable.finalY || currentY;

          } else {
            const isItemTablaOGrafico = (item: any) => {
              if (item.tipoRespuesta === 'tabla' || item.tipoRespuesta === 'grafico') return true;
              const lbl = (item.label || '').toUpperCase();
              return lbl.includes('CAUDAL Y PRESI') || lbl.includes('CURVA DE CAUDAL');
            };
            const normalItems = filteredSecItems.filter(item => !isItemTablaOGrafico(item));
            const tableItem = filteredSecItems.find(item => isItemTablaOGrafico(item));

            if (normalItems.length > 0) {
              // Cuestionarios normales (Secciones 2 a 9, 11, etc.): Tabla de 2 columnas por filas
              const checkRows: any[] = [];
              for (const item of normalItems) {
                let rawVal = eq[item.key];
                const itemLblNorm = (item.label || '').toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
                if ((rawVal === undefined || rawVal === '' || rawVal === '-')) {
                  if (itemLblNorm.includes('cuadro')) {
                    rawVal = eq[item.key] || (eq as any).cuadroControl || (eq as any).ubicacionCuadro || (eq as any).cuadro || rawVal;
                  } else if (itemLblNorm.includes('central')) {
                    rawVal = eq[item.key] || (eq as any).ubicacionCentral || (eq as any).central || eq.ubicacion || rawVal;
                  } else if (itemLblNorm.includes('ubicacion') || itemLblNorm.includes('cobertura')) {
                    rawVal = eq[item.key] || eq.ubicacion || eq.cobertura || rawVal;
                  }
                }
                const itemOpciones = (item as any).opciones || [];
                if (rawVal === undefined || rawVal === '') {
                  if ((item as any).valorPredeterminado) {
                    rawVal = (item as any).valorPredeterminado;
                  } else if (itemOpciones.includes('CORRECTO')) {
                    rawVal = 'CORRECTO';
                  } else if (itemOpciones.includes('CONFORME')) {
                    rawVal = 'CONFORME';
                  }
                }

                const secTitleUpper = (sec.title || '').toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
                const isManifoldSec = secTitleUpper.includes('MANIFOLD') || secTitleUpper.includes('COLECTOR');
                const itemIndex = normalItems.indexOf(item);
                const isManifoldRefOUbic = isManifoldSec && (
                  itemIndex === 0 ||
                  itemIndex === 1 ||
                  itemLblNorm.includes('referencia') ||
                  itemLblNorm.includes('ubicaci') ||
                  itemLblNorm.includes('cobertura') ||
                  itemLblNorm.includes('planta')
                );
                const isCheckItem = isCheckOInspeccion(itemLblNorm, item);
                const isAbastecePregunta = !isCheckItem && (itemLblNorm.includes('instalaciones que abastece') || (itemLblNorm.includes('abastece') && !itemLblNorm.includes('quedo') && !itemLblNorm.includes('quedó') && !itemLblNorm.includes('comprobacion')));
                const isCuadroControlPregunta = !isCheckItem && ((itemLblNorm.includes('cuadro') && (itemLblNorm.includes('control') || itemLblNorm.includes('mando'))) || itemLblNorm.includes('ubicacion del cuadro') || itemLblNorm.includes('ubicacion cuadro'));
                const isUbicacionCentralPregunta = !isCheckItem && isItemUbicCentral(item);
                const isUbicacionRecipientesPregunta = !isCheckItem && itemLblNorm.includes('ubicacion') && (itemLblNorm.includes('alojad') || itemLblNorm.includes('almacenad') || itemLblNorm.includes('recipiente') || itemLblNorm.includes('cilindro') || secTitleUpper.includes('RECIPIENTE'));
                const isAreaCobertura = !isCheckItem && (isItemCobertura(item) || isManifoldRefOUbic || isAbastecePregunta || isCuadroControlPregunta || isUbicacionCentralPregunta || isUbicacionRecipientesPregunta);

                if (isAreaCobertura) {
                  let labelText = (item.label || '').trim().replace(/[\.:\s]+$/, '') + ':';
                  const rawValStr = Array.isArray(rawVal) ? rawVal.join(', ') : String(rawVal || '');
                  let respUpper = rawValStr.trim().toUpperCase();
                  if (respUpper === '-') respUpper = '';
                  const displayText = respUpper ? `${labelText}  ${respUpper}` : labelText;

                  checkRows.push([
                    {
                      content: displayText,
                      colSpan: 2,
                      styles: {
                        fillColor: [255, 249, 196],
                        textColor: [0, 0, 0],
                        halign: 'left',
                        fontStyle: 'normal'
                      }
                    }
                  ]);
                } else {
                  let labelPregunta = item.label || '';
                  if (itemLblNorm.includes('5.7') && itemLblNorm.includes('arranque en manual')) {
                    labelPregunta = labelPregunta.trim().replace(/[:\s]+$/, '') + ':';
                  }
                  let val = getMark(rawVal);
                  const isFechaItem = item.tipoRespuesta === 'fecha' || (
                    item.tipoRespuesta !== 'texto' && (
                      itemLblNorm.includes('3.1') || 
                      itemLblNorm.includes('3.2') || 
                      itemLblNorm.includes('fecha de fab') || 
                      itemLblNorm.includes('fecha de ret') ||
                      itemLblNorm.includes('fecha fab') ||
                      itemLblNorm.includes('fecha ret')
                    )
                  );
                  if (isFechaItem && rawVal && rawVal !== '-' && rawVal !== 'TICK' && rawVal !== 'X') {
                    const formatted = formatMesAnoSlash(rawVal);
                    if (formatted !== '-') val = formatted;
                  }
                  checkRows.push([
                    labelPregunta,
                    val
                  ]);
                }
              }

              const secTitleUpper = (sec.title || '').toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
              const isManifoldSec = secTitleUpper.includes('MANIFOLD') || secTitleUpper.includes('COLECTOR');
              const isRecipientesConTabla = !!tableItem && secTitleUpper.includes('RECIPIENTE');

              autoTable(doc, {
                startY: currentY,
                margin: { top: 40, left: 14, right: 14 },
                tableWidth: 269,
                headStyles: { fillColor: [128, 0, 32], textColor: [255, 255, 255], fontSize: 7.5, halign: 'center', valign: 'middle', lineWidth: 0.1, lineColor: [255, 255, 255], minCellHeight: 4.8, cellPadding: 1.5 },
                bodyStyles: { fontSize: 7, halign: 'left', valign: 'middle', lineWidth: 0.1, lineColor: [200, 200, 200], minCellHeight: 4.5, cellPadding: { top: 1.0, bottom: 1.0, left: 2, right: 2 } },
                columnStyles: (sec.title && (sec.title.toUpperCase().includes('CONCLUSIONES') || sec.title.toUpperCase().includes('CONCLUSIO'))) ? {
                  0: { halign: 'left', cellWidth: 200 },
                  1: { halign: 'center', cellWidth: 69 }
                } : {
                  0: { halign: 'left', cellWidth: 229 },
                  1: { halign: 'center', cellWidth: 40 }
                },
                head: isManifoldSec ? [
                  [{ content: sec.title, colSpan: 2, styles: { fillColor: [128, 0, 32], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8.5, halign: 'left', lineWidth: 0.1, lineColor: [128, 0, 32] } }]
                ] : isRecipientesConTabla ? [
                  [{ content: sec.title, colSpan: 2, styles: { fillColor: [128, 0, 32], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8.5, halign: 'left', lineWidth: 0.1, lineColor: [128, 0, 32] } }]
                ] : ((sec.title && (sec.title.trim().toUpperCase() === 'GENERAL' || sec.title.trim().toUpperCase().replace(/^[0-9\.\s]+/, '') === 'GENERAL' || sec.key === 'default_sec')) ? [
                  [{ content: 'REFERENCIA', colSpan: 2, styles: { fillColor: [128, 0, 32], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8.5, halign: 'left', lineWidth: 0.1, lineColor: [128, 0, 32] } }]
                ] : [
                  [
                    { content: sec.title, styles: { halign: 'left', fontStyle: 'bold', fontSize: 8.5 } },
                    { content: 'ESTADO', styles: { halign: 'center', fontStyle: 'bold', fontSize: 8.5 } }
                  ]
                ]),
                body: checkRows,
                didDrawPage: function (_data: any) {
                  const absolutePageNum = (doc.internal as any).getCurrentPageInfo().pageNumber;
                  if (!drawnTablePages.has(absolutePageNum)) {
                    drawTableHeader(absolutePageNum);
                    drawnTablePages.add(absolutePageNum);
                  }
                },
                didParseCell: function (data: any) {
                  if (data.section === 'body') {
                    data.cell.styles.overflow = 'hidden';
                    data.cell.styles.valign = 'middle';

                    const itemNorm = normalItems[data.row.index];
                    const lblNorm = itemNorm ? (itemNorm.label || '').toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "") : '';
                    const isCheckNorm = isCheckOInspeccion(lblNorm, itemNorm);
                    const isCuadroControlPregunta = !isCheckNorm && ((lblNorm.includes('cuadro') && (lblNorm.includes('control') || lblNorm.includes('mando'))) || lblNorm.includes('ubicacion del cuadro') || lblNorm.includes('ubicacion cuadro'));
                    const isUbicacionCentralPregunta = !isCheckNorm && isItemUbicCentral(itemNorm);
                    const isUbicacionRecipientesPregunta = !isCheckNorm && lblNorm.includes('ubicacion') && (lblNorm.includes('alojad') || lblNorm.includes('almacenad') || lblNorm.includes('recipiente') || lblNorm.includes('cilindro') || secTitleUpper.includes('RECIPIENTE'));
                    const isAreaCobertura = !isCheckNorm && (isItemCobertura(itemNorm) || data.cell.colSpan === 2 || isCuadroControlPregunta || isUbicacionCentralPregunta || isUbicacionRecipientesPregunta);

                    if (isAreaCobertura) {
                      data.cell.styles.fillColor = [255, 249, 196]; // amarillo claro #FFF9C4
                      data.cell.styles.textColor = [0, 0, 0];
                      data.cell.text = ['']; // Dibujado exacto en didDrawCell
                      return;
                    }

                    const rawVal = data.cell.raw !== undefined && data.cell.raw !== null ? data.cell.raw : data.cell.text;
                    const strVal = Array.isArray(rawVal) ? rawVal.join(' ') : String(rawVal);
                    const cleanStr = strVal.replace(/[\r\n]+/g, ' ').trim();
                    if (cleanStr && cleanStr !== 'TICK') {
                      data.cell.text = [cleanStr];
                    }

                    if (itemNorm) {
                      const esBombaDieselNum = lblNorm.includes('esta es la bomba') && (lblNorm.includes('numero') || lblNorm.includes('nº') || lblNorm.includes('no.'));
                      const isTipoInstRow = lblNorm.includes('tipo de instalacion') || (itemNorm.label || '').trim().startsWith('1.1');
                      if (isTipoInstRow && data.column.index === 1) {
                        data.cell.styles.halign = 'center';
                        data.cell.styles.fontStyle = 'bold';
                      }
                      if (!isCheckNorm && (esBombaDieselNum || lblNorm.includes('instalaciones que abastece') || lblNorm.includes('se alimenta') || isCuadroControlPregunta || isUbicacionCentralPregunta)) {
                        data.cell.styles.fillColor = [255, 249, 196]; // amarillo claro #FFF9C4
                        if (data.column.index === 1) {
                          data.cell.styles.fontStyle = 'bold';
                          data.cell.styles.textColor = [0, 0, 0];
                        } else {
                          data.cell.styles.textColor = [0, 0, 0];
                        }
                      }
                    }
                    if (data.column.index === 1) {
                      const item = normalItems[data.row.index];
                      const itemLbl = (item?.label || '').toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
                      const isFechaField = item && (item.tipoRespuesta === 'fecha' || (item.tipoRespuesta !== 'texto' && (itemLbl.includes('3.1') || itemLbl.includes('3.2') || itemLbl.includes('fecha'))));
                      if (isFechaField) {
                        const cellVal = data.cell.raw !== undefined && data.cell.raw !== null ? data.cell.raw : (data.cell.text ? data.cell.text[0] : '');
                        const formatted = formatMesAnoSlash(cellVal);
                        if (formatted !== '-') {
                          data.cell.text = [formatted];
                        }
                      }
                      if (item && item.tipoRespuesta === 'fecha') {
                      const esExtintor = title.toUpperCase().includes('EXTINTOR') || (typeof eq.nombre === 'string' ? eq.nombre : '').toUpperCase().includes('EXTINTOR') || (typeof eq.clase === 'string' ? eq.clase : '').toUpperCase().includes('EXTINTOR');
                      const esBie = title.toUpperCase().includes('BIE') || title.toUpperCase().includes('BOCA') || (typeof eq.nombre === 'string' ? eq.nombre : '').toUpperCase().includes('BIE') || (typeof eq.clase === 'string' ? eq.clase : '').toUpperCase().includes('BIE');
                      const estFC = determinarEstadoFecha(eq, item.key, item.label || '', esBie, esExtintor, itemFechaFab?.key, itemRetimbre?.key || itemPruebaH?.key);
                      if (estFC === 'error') {
                        data.cell.styles.textColor = [200, 0, 0];
                        data.cell.styles.fontStyle = 'bold';
                        return;
                      } else if (estFC === 'warning') {
                        data.cell.styles.textColor = [0, 82, 204];
                        data.cell.styles.fontStyle = 'bold';
                        return;
                      }
                    }
                    if (data.cell.raw === 'X' || (typeof data.cell.raw === 'string' && data.cell.raw.trim().toLowerCase() === 'false') || data.cell.raw === false) {
                      data.cell.text = ['X'];
                      data.cell.raw = 'X';
                      data.cell.styles.textColor = anomalyTextColor;
                      data.cell.styles.fontStyle = 'bold';
                      data.cell.styles.fontSize = 8.5;
                    } else if (data.cell.raw === 'TICK' || (typeof data.cell.raw === 'string' && data.cell.raw.trim().toLowerCase() === 'true') || data.cell.raw === true) {
                      data.cell.text = [''];
                      data.cell.raw = 'TICK';
                    } else if (data.cell.raw !== '-') {
                      const rawStr = String(data.cell.raw || '').toUpperCase().trim();
                      if (rawStr.includes('NO CORRECTO') || rawStr.includes('NO CONFORME') || rawStr.includes('PENDIENTES DE CORREGIR') || rawStr.includes('CON LAS ANOMAL')) {
                        data.cell.styles.textColor = [200, 0, 0];
                        data.cell.styles.fontStyle = 'bold';
                      } else if (rawStr.includes('CORRECTO') || rawStr.includes('CONFORME')) {
                        data.cell.styles.textColor = [0, 128, 0];
                        data.cell.styles.fontStyle = 'bold';
                      } else {
                        data.cell.styles.textColor = [0, 0, 0];
                        data.cell.styles.fontStyle = 'normal';
                      }
                    }
                  }
                }
                },
                didDrawCell: function (data: any) {
                  if (data.section === 'body') {
                    const itemNorm = normalItems[data.row.index];
                    const lblNorm = itemNorm ? (itemNorm.label || '').toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "") : '';
                    const isCheckNorm = isCheckOInspeccion(lblNorm, itemNorm);
                    const isCuadroControlPregunta = !isCheckNorm && ((lblNorm.includes('cuadro') && (lblNorm.includes('control') || lblNorm.includes('mando'))) || lblNorm.includes('ubicacion del cuadro') || lblNorm.includes('ubicacion cuadro'));
                    const isUbicacionCentralPregunta = !isCheckNorm && isItemUbicCentral(itemNorm);
                    const isUbicacionRecipientesPregunta = !isCheckNorm && lblNorm.includes('ubicacion') && (lblNorm.includes('alojad') || lblNorm.includes('almacenad') || lblNorm.includes('recipiente') || lblNorm.includes('cilindro') || secTitleUpper.includes('RECIPIENTE'));
                    const isAreaCobertura = !isCheckNorm && (isItemCobertura(itemNorm) || data.cell.colSpan === 2 || isCuadroControlPregunta || isUbicacionCentralPregunta || isUbicacionRecipientesPregunta);

                    if (isAreaCobertura) {
                      const { x, y, height } = data.cell;
                      const textX = x + 2;
                      const textY = y + height / 2 + 1;

                      let labelText = (itemNorm ? itemNorm.label || '' : 'Área de cobertura:').trim().replace(/[\.:\s]+$/, '') + ':';

                      let rawVal = itemNorm ? eq[itemNorm.key] : undefined;
                      if ((rawVal === undefined || rawVal === '' || rawVal === '-') && itemNorm) {
                        const lLower = (itemNorm.label || '').toLowerCase();
                        if (lLower.includes('cuadro')) {
                          rawVal = eq[itemNorm.key] || (eq as any).cuadroControl || (eq as any).ubicacionCuadro || (eq as any).cuadro || '';
                        } else if (isItemUbicCentral(itemNorm) || lLower.includes('central')) {
                          rawVal = eq[itemNorm.key] || (eq as any).ubicacionCentral || (eq as any).central || eq.ubicacion || '';
                        } else if (lblNorm.includes('ubicacion') || lblNorm.includes('cobertura')) {
                          rawVal = eq[itemNorm.key] || eq.ubicacion || eq.cobertura || rawVal;
                        } else if (lLower.includes('referencia')) {
                          rawVal = eq.referencia || eq.codigo || rawVal;
                        }
                      }
                      const rawValStr = Array.isArray(rawVal) ? rawVal.join(', ') : String(rawVal || '');
                      let respUpper = rawValStr.trim().toUpperCase();
                      if (respUpper === '-') respUpper = '';

                      doc.setFont('helvetica', 'normal');
                      doc.setFontSize(7);
                      doc.setTextColor(0, 0, 0);

                      let currentFontSize = 7;
                      while (currentFontSize > 5 && (doc.getTextWidth(labelText) + 3 + (respUpper ? doc.getTextWidth(respUpper) : 0) > 260)) {
                        currentFontSize -= 0.5;
                        doc.setFontSize(currentFontSize);
                      }

                      doc.text(labelText, textX, textY);

                      if (respUpper) {
                        const labelWidth = doc.getTextWidth(labelText);
                        doc.setFont('helvetica', 'bold');
                        doc.text(respUpper, textX + labelWidth + 2.5, textY);
                      }
                      return;
                    }

                    if (data.column.index === 1 && (data.cell.raw === 'TICK' || data.cell.raw === true || (typeof data.cell.raw === 'string' && data.cell.raw.trim().toLowerCase() === 'true'))) {
                      const { x, y, width, height } = data.cell;
                      const cx = x + width / 2;
                      const cy = y + height / 2;
                      doc.setDrawColor(34, 197, 94);
                      doc.setLineWidth(0.6);
                      doc.line(cx - 1, cy + 0.2, cx - 0.2, cy + 1);
                      doc.line(cx - 0.2, cy + 1, cx + 1.2, cy - 1.2);
                    }
                  }
                }
              });
              currentY = (doc as any).lastAutoTable.finalY || currentY;
            }

            if (tableItem) {
              const tableItemLblNorm = (tableItem.label || '').toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
              const isPuestoItem = tableItemLblNorm.includes('2.18') || tableItemLblNorm.includes('PUESTO DE CONTROL') || tableItemLblNorm.includes('PUESTOS DE CONTROL') || isSecPuestoControl;

              if (normalItems.length > 0) {
                const isRecipientesTable = tableItemLblNorm.includes('RECIPIENTE') || tableItemLblNorm.includes('BOTELLA') || tableItemLblNorm.includes('DEPOSITO') || secTitleNorm.includes('RECIPIENTE');
                // Si es Puesto de Control o Tabla de Recipientes con ubicación 3.1 encima, queda pegada con mínima separación
                currentY += (isPuestoItem || isRecipientesTable) ? 1.5 : 6;
              }
              const tableVal = eq[tableItem.key];
              const isGrafico = tableItem.tipoRespuesta === 'grafico' ||
                tableItemLblNorm.includes('CAUDAL Y PRESI') ||
                tableItemLblNorm.includes('CURVA DE CAUDAL') ||
                (sec.title || '').toUpperCase().includes('CAUDAL Y PRESI');
              let tableHeaders: string[] = isGrafico ? ['Caudal (m³/h)', 'L.P.M.', 'Presión (bar)', 'R.P.M.'] : (tableItem.opciones || []);
              const effectiveFilasNombres = isGrafico ? ['0%', '50%', '100%', '140%'] : (tableItem.filasNombres || []);
              const hasVerticalHeaders = isGrafico || (Array.isArray(tableItem.filasNombres) && tableItem.filasNombres.length > 0);
              let tableRows: string[][] = [];
              let currentNominalCaudal = 0;
              let currentNominalPresion = 0;
              try {
                if (tableVal && typeof tableVal === 'string') {
                  const parsed = JSON.parse(tableVal);
                  if (Array.isArray(parsed)) {
                    tableRows = parsed;
                  }
                }
              } catch (err) {
                console.error("Error parsing table input value:", err);
              }

              // Forzar longitud y etiquetas de fila si es gráfico
              if (isGrafico) {
                const targetRows = effectiveFilasNombres.length;
                const actualCols = tableHeaders.length + 1;
                while (tableRows.length < targetRows) {
                  tableRows.push(Array(actualCols).fill(''));
                }

                // Obtener nominales del equipo actual
                const currentSistItems = (checklistItemsPorSistema && eq.sistemaId) ? checklistItemsPorSistema[eq.sistemaId] : [];
                let currentCaudalNominalKey = '';
                let currentPresionNominalKey = '';

                if (currentSistItems && currentSistItems.length > 0) {
                  const caudalItem = currentSistItems.find((i: any) => {
                    const lbl = (i.label || '').toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
                    return lbl.includes('caudal') && lbl.includes('nominal');
                  });
                  if (caudalItem) currentCaudalNominalKey = caudalItem.key;

                  const presionItem = currentSistItems.find((i: any) => {
                    const lbl = (i.label || '').toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
                    return lbl.includes('presion') && lbl.includes('nominal');
                  });
                  if (presionItem) currentPresionNominalKey = presionItem.key;
                }

                if (currentCaudalNominalKey && eq[currentCaudalNominalKey]) {
                  currentNominalCaudal = parseFloat(String(eq[currentCaudalNominalKey]).replace(',', '.'));
                }
                if (currentPresionNominalKey && eq[currentPresionNominalKey]) {
                  currentNominalPresion = parseFloat(String(eq[currentPresionNominalKey]).replace(',', '.'));
                }

                // Encontrar los índices de columna
                let pdfCaudalColIdx = tableHeaders.findIndex(h => {
                  const norm = h.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
                  return norm.includes('caudal') || norm.includes('flow') || norm.includes('m3') || norm.trim() === 'q' || norm.includes('(q)');
                });
                let pdfLpmColIdx = tableHeaders.findIndex(h => {
                  const norm = h.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\./g, "");
                  return norm.includes('lpm') || norm.includes('litro');
                });
                let pdfPresionColIdx = tableHeaders.findIndex(h => {
                  const norm = h.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
                  return norm.includes('presion') || norm.includes('pressure') || norm.includes('bar') || norm.trim() === 'p' || norm.trim() === 'h' || norm.includes('(p)') || norm.includes('(h)');
                });

                const rowCaudalIdx = pdfCaudalColIdx !== -1 ? pdfCaudalColIdx + 1 : 1;
                const rowLpmIdx = pdfLpmColIdx !== -1 ? pdfLpmColIdx + 1 : 2;
                const rowPresionIdx = pdfPresionColIdx !== -1 ? pdfPresionColIdx + 1 : 3;

                tableRows = tableRows.slice(0, targetRows).map((row, rIdx) => {
                  let newRow = [...row];
                  while (newRow.length < actualCols) {
                    newRow.push('');
                  }
                  newRow = newRow.slice(0, actualCols);
                  newRow[0] = effectiveFilasNombres[rIdx];

                  // Autocalcular Caudal y LPM en base a los nominales actuales
                  if (rIdx === 0) {
                    newRow[rowCaudalIdx] = '0';
                    newRow[rowLpmIdx] = '0';
                  } else if (rIdx === 1) {
                    newRow[rowCaudalIdx] = currentNominalCaudal ? String(Math.round((currentNominalCaudal / 2) * 1000) / 1000).replace('.', ',') : '';
                    newRow[rowLpmIdx] = currentNominalCaudal ? String(Math.round(((currentNominalCaudal / 2) / 0.06) * 10) / 10).replace('.', ',') : '';
                  } else if (rIdx === 2) {
                    newRow[rowCaudalIdx] = currentNominalCaudal ? String(Math.round(currentNominalCaudal * 1000) / 1000).replace('.', ',') : '';
                    newRow[rowLpmIdx] = currentNominalCaudal ? String(Math.round((currentNominalCaudal / 0.06) * 10) / 10).replace('.', ',') : '';
                    newRow[rowPresionIdx] = currentNominalPresion ? String(Math.round(currentNominalPresion * 1000) / 1000).replace('.', ',') : '';
                  } else if (rIdx === 3) {
                    newRow[rowCaudalIdx] = currentNominalCaudal ? String(Math.round((currentNominalCaudal * 1.4) * 1000) / 1000).replace('.', ',') : '';
                    newRow[rowLpmIdx] = currentNominalCaudal ? String(Math.round(((currentNominalCaudal * 1.4) / 0.06) * 10) / 10).replace('.', ',') : '';
                  }

                  return newRow;
                });
              }

              if (tableHeaders.length === 0) {
                tableHeaders = ['Detalle'];
              }
              if (tableRows.length === 0) {
                tableRows = [Array(tableHeaders.length).fill('-')];
              }

              const isPuestosControl = (sec.title || '').toLowerCase().includes('puesto') || 
                                      (tableItem.label || '').toLowerCase().includes('puesto') ||
                                      (tableHeaders.length >= 12 && tableHeaders.some(h => (h||'').toLowerCase().includes('gong') || (h||'').toLowerCase().includes('sprinkler')));

              const isTablaRecipientesGas = (sec.title || '').toLowerCase().includes('recipiente') ||
                                            (sec.title || '').toLowerCase().includes('deposito') ||
                                            (sec.title || '').toLowerCase().includes('botella') ||
                                            (tableItem.label || '').toLowerCase().includes('recipiente') ||
                                            (tableItem.label || '').toLowerCase().includes('deposito') ||
                                            (tableItem.label || '').toLowerCase().includes('botella');

              const formatHeader = (h: string) => {
                let norm = String(h || '').trim();
                const normLower = norm.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
                
                if (normLower.includes('ubicacion')) {
                  return 'Ubicación';
                }

                if (isPuestosControl) {
                  if (normLower.includes('actuacion') && normLower.includes('valvula')) return 'Actuación válvula\npruebas';
                  if (normLower.includes('comprobacion') && normLower.includes('valvula')) return 'Comprobación\nválvulas';
                  if (normLower.includes('presostato')) return 'Accionamiento\npresostatos';
                  if (normLower.includes('gong')) return 'Actuación\nGONG';
                  if (normLower.includes('sprinkler') || normLower.includes('cantidad')) return 'Cantidad\nSprinklers';
                  if (normLower.includes('diametro')) return 'Diámetro\nentrada';
                  if (normLower.includes('presion') && normLower.includes('entrada')) return 'Presión\nentrada';
                  if (normLower.includes('presion') && normLower.includes('red')) return 'Presión\nred';
                  if (normLower.includes('zona') || normLower.includes('cobertura')) return 'Zona\ncobertura';
                  if (normLower.includes('marca') || normLower.includes('modelo')) return 'Marca\nmodelo';
                  if (normLower.includes('fabricacion') || normLower.includes('ano')) return 'Año\nfabricación';
                  if (normLower === 'orden' || normLower === 'nº' || normLower.startsWith('orden')) return 'Orden';
                  if (normLower === 'tipo' || normLower.startsWith('tipo')) return 'Tipo';
                }

                if (isTablaRecipientesGas) {
                  if (normLower === 'nº' || normLower === 'no' || normLower === '#' || normLower === 'item' || normLower === 'orden' || (normLower.includes('recipiente') && (normLower.startsWith('n') || normLower.includes('nº')))) {
                    return 'Nº';
                  }
                  if (normLower.includes('serie') || (normLower.includes('numero') && normLower.includes('serie')) || normLower.includes('fabricante')) {
                    return 'Nº Serie';
                  }
                  if (normLower.includes('agente') || normLower.includes('gas') || normLower.includes('extintor')) {
                    return 'Agente\nextintor';
                  }
                  if (normLower.includes('funcion') || normLower.includes('tipo') || normLower.includes('rol')) {
                    return 'Función /\ntipo';
                  }
                  if (normLower.includes('volumen') || normLower.includes('capacidad') || normLower.includes('litro')) {
                    return 'Volumen\n(L)';
                  }
                  if (normLower.includes('fabricac') || normLower.includes('fechafab') || normLower.includes('ano fab')) {
                    return 'Fecha\nfabricación';
                  }
                  if (normLower.includes('retimbr') || normLower.includes('hidrostat') || normLower.includes('hidraul') || normLower === 'ph' || normLower.includes(' ph')) {
                    return 'Prueba\nhidrostática';
                  }
                  if (normLower.includes('carga') || (normLower.includes('peso') && normLower.includes('neto'))) {
                    return 'Carga\n(kg)';
                  }
                  if (normLower.includes('tara')) {
                    return 'Tara\n(kg)';
                  }
                  if (normLower.includes('bruto') || (normLower.includes('peso') && (normLower.includes('total') || normLower.includes('bruto')))) {
                    return 'Peso total\n(kg)';
                  }
                  if (normLower.includes('presion') || normLower.includes('bar')) {
                    return 'Presión\n(bar)';
                  }
                  if (normLower.includes('estado') || normLower.includes('conforme') || normLower.includes('resultado')) {
                    return 'Estado /\nconforme';
                  }
                }

                norm = norm
                  .replace(/Detector\s+(optico|óptico)?\s*de\s+humo/gi, 'Detector humo')
                  .replace(/Detector\s+de\s+humo/gi, 'Detector humo')
                  .replace(/Detector\s+de\s+calor/gi, 'Detector calor')
                  .replace(/Detector\s+de\s+llama/gi, 'Detector llama')
                  .replace(/Detector\s+de\s+gas/gi, 'Detector gas')
                  .replace(/Pulsador\s+de\s+paro/gi, 'Pulsador paro')
                  .replace(/Pulsador\s+de\s+disparo/gi, 'Pulsador disparo')
                  .replace(/Pulsador\s+(manual\s+)?de\s+alarma/gi, 'Pulsador alarma')
                  .replace(/Retenedor\s+de\s+puerta/gi, 'Retenedor puerta')
                  .replace(/\s+de\s+la\s+/gi, ' ')
                  .replace(/\s+de\s+los\s+/gi, ' ')
                  .replace(/\s+de\s+las\s+/gi, ' ')
                  .replace(/\s+de\s+/gi, ' ')
                  .replace(/\s+del\s+/gi, ' ');

                const words = norm.split(/\s+/).filter(Boolean);
                if (words.length <= 1) {
                  return norm;
                }
                if (words.length === 2) {
                  return words[0] + '\n' + words[1];
                }

                let bestSplitIndex = 1;
                let minDiff = Infinity;
                for (let i = 1; i < words.length; i++) {
                  const line1 = words.slice(0, i).join(' ');
                  const line2 = words.slice(i).join(' ');
                  const diff = Math.abs(line1.length - line2.length);
                  if (diff < minDiff) {
                    minDiff = diff;
                    bestSplitIndex = i;
                  }
                }
                
                return words.slice(0, bestSplitIndex).join(' ') + '\n' + words.slice(bestSplitIndex).join(' ');
              };

              const colStyles: any = {};
              let ubicColIdx = -1;
              const totalColsCount = hasVerticalHeaders ? tableHeaders.length + 1 : tableHeaders.length;
              const maxTableWidth = 269; // Ancho total idéntico al de extintores (297 - 14 - 14)
              
              if (isPuestosControl) {
                tableHeaders.forEach((h, index) => {
                  const colIdx = hasVerticalHeaders ? index + 1 : index;
                  const norm = String(h || '').toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
                  if (norm.includes('orden') || norm === 'nº' || norm === 'no.' || norm === '#' || colIdx === 0) {
                    colStyles[colIdx] = { cellWidth: 12, halign: 'center' };
                  } else if (norm.includes('ubicacion')) {
                    colStyles[colIdx] = { cellWidth: 28, halign: 'left' };
                  } else if (norm.includes('zona') || norm.includes('cobertura')) {
                    colStyles[colIdx] = { cellWidth: 22, halign: 'left' };
                  } else if (norm === 'tipo' || norm.startsWith('tipo')) {
                    colStyles[colIdx] = { cellWidth: 14, halign: 'center' };
                  } else if (norm.includes('marca') || norm.includes('modelo')) {
                    colStyles[colIdx] = { cellWidth: 19, halign: 'center' };
                  } else if (norm.includes('fabricacion') || norm.includes('ano')) {
                    colStyles[colIdx] = { cellWidth: 17, halign: 'center' };
                  } else if (norm.includes('diametro')) {
                    colStyles[colIdx] = { cellWidth: 16, halign: 'center' };
                  } else if (norm.includes('presion') && norm.includes('entrada')) {
                    colStyles[colIdx] = { cellWidth: 15, halign: 'center' };
                  } else if (norm.includes('presion') && norm.includes('red')) {
                    colStyles[colIdx] = { cellWidth: 15, halign: 'center' };
                  } else if (norm.includes('sprinkler') || norm.includes('cantidad')) {
                    colStyles[colIdx] = { cellWidth: 17, halign: 'center' };
                  } else if (norm.includes('comprobacion')) {
                    colStyles[colIdx] = { cellWidth: 24, halign: 'center' };
                  } else if (norm.includes('actuacion') && norm.includes('valvula')) {
                    colStyles[colIdx] = { cellWidth: 28, halign: 'center' };
                  } else if (norm.includes('presostato')) {
                    colStyles[colIdx] = { cellWidth: 24, halign: 'center' };
                  } else if (norm.includes('gong')) {
                    colStyles[colIdx] = { cellWidth: 18, halign: 'center' };
                  } else {
                    colStyles[colIdx] = { cellWidth: 18, halign: 'center' };
                  }
                });
              } else if (isTablaRecipientesGas) {
                tableHeaders.forEach((h, index) => {
                  const colIdx = hasVerticalHeaders ? index + 1 : index;
                  const norm = String(h || '').toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\./g, "").trim();

                  if (norm === 'orden' || norm === 'nº' || norm === 'no' || norm === '#' || norm === 'item' || (norm.includes('recipiente') && (norm.startsWith('n') || norm.includes('nº')))) {
                    colStyles[colIdx] = { cellWidth: 10, halign: 'center' };
                  } else if (norm.includes('serie') || (norm.includes('numero') && norm.includes('serie')) || norm.includes('fabricante') || norm.includes('codigo')) {
                    colStyles[colIdx] = { cellWidth: 26, halign: 'center' };
                  } else if (norm.includes('agente') || norm.includes('gas') || norm.includes('extintor')) {
                    colStyles[colIdx] = { cellWidth: 28, halign: 'center' };
                  } else if (norm.includes('funcion') || norm.includes('tipo') || norm.includes('rol')) {
                    colStyles[colIdx] = { cellWidth: 22, halign: 'center' };
                  } else if (norm.includes('retimbr') || norm.includes('hidrostat') || norm.includes('hidraul') || norm === 'ph' || norm.includes(' ph')) {
                    colStyles[colIdx] = { cellWidth: 28, halign: 'center' };
                  } else if (norm.includes('fabricac') || norm.includes('fechafab') || norm.includes('ano fab')) {
                    colStyles[colIdx] = { cellWidth: 26, halign: 'center' };
                  } else if (norm.includes('volumen') || norm.includes('capacidad') || norm.includes('litro')) {
                    colStyles[colIdx] = { cellWidth: 18, halign: 'center' };
                  } else if (norm.includes('carga') || (norm.includes('peso') && norm.includes('neto'))) {
                    colStyles[colIdx] = { cellWidth: 18, halign: 'center' };
                  } else if (norm.includes('tara')) {
                    colStyles[colIdx] = { cellWidth: 18, halign: 'center' };
                  } else if (norm.includes('presion') || norm.includes('bar')) {
                    colStyles[colIdx] = { cellWidth: 18, halign: 'center' };
                  } else if (norm.includes('bruto') || norm.includes('total')) {
                    colStyles[colIdx] = { cellWidth: 18, halign: 'center' };
                  } else if (norm.includes('ubicacion') || norm.includes('zona') || norm.includes('planta')) {
                    ubicColIdx = colIdx;
                    colStyles[colIdx] = { cellWidth: 28, halign: 'left' };
                  } else if (norm.includes('estado') || norm.includes('conforme') || norm.includes('resultado')) {
                    colStyles[colIdx] = { cellWidth: 19, halign: 'center' };
                  } else {
                    colStyles[colIdx] = { cellWidth: 20, halign: 'center' };
                  }
                });

                let totalW = 0;
                for (let c = 0; c < totalColsCount; c++) {
                  totalW += colStyles[c]?.cellWidth || 20;
                }
                if (totalW < maxTableWidth) {
                  const diff = maxTableWidth - totalW;
                  const colsToExpand: number[] = [];
                  for (let c = 0; c < totalColsCount; c++) {
                    const hText = hasVerticalHeaders ? (c === 0 ? '' : tableHeaders[c - 1]) : tableHeaders[c];
                    const norm = String(hText || '').toLowerCase().trim();
                    const isOrden = norm === 'orden' || norm === 'nº' || norm === 'no' || norm === '#' || (c === 0 && hasVerticalHeaders);
                    if (!isOrden) {
                      colsToExpand.push(c);
                    }
                  }
                  if (colsToExpand.length > 0) {
                    const add = diff / colsToExpand.length;
                    colsToExpand.forEach(c => {
                      if (colStyles[c]) {
                        colStyles[c].cellWidth = Math.round(((colStyles[c].cellWidth || 20) + add) * 10) / 10;
                      }
                    });
                  }
                } else if (totalW > maxTableWidth) {
                  const scale = maxTableWidth / totalW;
                  for (let c = 0; c < totalColsCount; c++) {
                    if (colStyles[c]?.cellWidth) {
                      colStyles[c].cellWidth = Math.floor(colStyles[c].cellWidth * scale * 10) / 10;
                    }
                  }
                }
              } else {
                tableHeaders.forEach((h, index) => {
                  const colIdx = hasVerticalHeaders ? index + 1 : index;
                  const norm = String(h || '').toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
                  const isColOrden = norm === 'orden' || norm === 'nº' || norm === 'no.' || norm === '#' || norm === 'item' || norm.startsWith('orden');
                  if (isColOrden) {
                    colStyles[colIdx] = { cellWidth: 14, halign: 'center' };
                  } else if (norm.includes('ubicacion') || norm.includes('planta')) {
                    ubicColIdx = colIdx;
                  } else if (norm.includes('tipo') || norm.includes('clase') || norm.includes('modelo')) {
                    const w = tableHeaders.length >= 10 ? 20 : 38;
                    colStyles[colIdx] = { cellWidth: w, halign: 'center' };
                  } else if (norm.includes('fecha') || norm.includes('fabricacion') || norm.includes('retimbre')) {
                    const w = tableHeaders.length >= 10 ? 16 : 20;
                    colStyles[colIdx] = { cellWidth: w, halign: 'center' };
                  } else if (norm.includes('presion') || norm.includes('tara') || norm.includes('peso') || norm.includes('carga') || norm.includes('bar')) {
                    const w = tableHeaders.length >= 10 ? 16 : 22;
                    colStyles[colIdx] = { cellWidth: w, halign: 'center' };
                  } else {
                    colStyles[colIdx] = { halign: 'center' };
                  }
                });

                if (hasVerticalHeaders) {
                  const isColRendimiento = isGrafico || 
                    (tableItem.label || '').toUpperCase().includes('CAUDAL') || 
                    (sec.title || '').toUpperCase().includes('CAUDAL');
                  colStyles[0] = { 
                    halign: isColRendimiento ? 'center' : 'left', 
                    fontStyle: 'bold' 
                  };
                }

                // Si hay columna de ubicación, se expande a la izquierda; si no, la columna principal (col 0) se expande solo si es descriptiva
                if (ubicColIdx !== -1) {
                  colStyles[ubicColIdx] = { halign: 'left' };
                } else if (!hasVerticalHeaders && !colStyles[0]?.cellWidth) {
                  const firstHeaderNorm = String(tableHeaders[0] || '').toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
                  const isFirstColDescriptive = firstHeaderNorm.includes('descrip') || firstHeaderNorm.includes('detalle') || firstHeaderNorm.includes('concepto');
                  if (isFirstColDescriptive) {
                    colStyles[0] = { halign: 'left' };
                  }
                }
              }

              // ─── BLINDAJE DE ANCHO 100% (269 mm) PARA LA TABLA SEGÚN REGLA 20 ───
              if (isPuestosControl) {
                // Para Puesto de Control: Ubicación se mantiene equilibrada (~34mm) y el resto de columnas
                // absorben el ancho restante proporcionalmente para verse grandes y espaciosas
                let ubicIdx = -1;
                tableHeaders.forEach((h, idx) => {
                  const cIdx = hasVerticalHeaders ? idx + 1 : idx;
                  const norm = String(h || '').toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
                  if (norm.includes('ubicacion')) ubicIdx = cIdx;
                });

                if (ubicIdx !== -1 && colStyles[ubicIdx]) {
                  colStyles[ubicIdx].cellWidth = 34;
                }

                let curW = 0;
                for (let c = 0; c < totalColsCount; c++) {
                  curW += colStyles[c]?.cellWidth || 20;
                }

                if (curW < maxTableWidth) {
                  const diff = maxTableWidth - curW;
                  // Expandir las demás columnas (todas excepto 'orden' y 'ubicacion')
                  const expandCols: number[] = [];
                  for (let c = 0; c < totalColsCount; c++) {
                    const hText = hasVerticalHeaders ? (c === 0 ? '' : tableHeaders[c - 1]) : tableHeaders[c];
                    const norm = String(hText || '').toLowerCase();
                    const isOrden = norm.includes('orden') || norm.includes('nº') || norm.includes('item') || (c === 0 && hasVerticalHeaders);
                    const isUbic = c === ubicIdx;
                    if (!isOrden && !isUbic) {
                      expandCols.push(c);
                    }
                  }

                  if (expandCols.length > 0) {
                    const totalBase = expandCols.reduce((sum, c) => sum + (colStyles[c]?.cellWidth || 20), 0);
                    expandCols.forEach(c => {
                      const base = colStyles[c]?.cellWidth || 20;
                      const share = (base / totalBase) * diff;
                      colStyles[c].cellWidth = Math.round((base + share) * 10) / 10;
                    });
                  } else if (ubicIdx !== -1 && colStyles[ubicIdx]) {
                    colStyles[ubicIdx].cellWidth += diff;
                  }
                } else if (curW > maxTableWidth) {
                  const scale = maxTableWidth / curW;
                  for (let c = 0; c < totalColsCount; c++) {
                    if (colStyles[c]?.cellWidth) {
                      colStyles[c].cellWidth = Math.floor(colStyles[c].cellWidth * scale * 10) / 10;
                    }
                  }
                }
              } else if (isTablaRecipientesGas) {
                // Ya ajustado al 100% (269 mm) proporcionalmente arriba
              } else {
                // Identificar columna para absorber el ancho restante (Ubicación, Zona/Cobertura o la más descriptiva)
                let colExpandible = -1;
                tableHeaders.forEach((h, index) => {
                  const cIdx = hasVerticalHeaders ? index + 1 : index;
                  const norm = String(h || '').toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
                  if (norm.includes('ubicacion') || norm.includes('planta')) {
                    colExpandible = cIdx;
                  } else if (colExpandible === -1 && (norm.includes('zona') || norm.includes('cobertura') || norm.includes('descrip') || norm.includes('detalle'))) {
                    colExpandible = cIdx;
                  }
                });

                // Sumar anchos definidos
                let currentTableWidth = 0;
                let allDefined = true;
                for (let c = 0; c < totalColsCount; c++) {
                  if (colStyles[c]?.cellWidth) {
                    currentTableWidth += colStyles[c].cellWidth;
                  } else {
                    allDefined = false;
                  }
                }

                // Si todas las columnas tienen ancho fijo pero suman menos de 269 mm
                if (allDefined && currentTableWidth > 0 && currentTableWidth < maxTableWidth) {
                  const diff = maxTableWidth - currentTableWidth;
                  if (colExpandible !== -1 && colStyles[colExpandible]) {
                    colStyles[colExpandible].cellWidth += diff;
                  } else {
                    const columnasContenido: number[] = [];
                    for (let c = 0; c < totalColsCount; c++) {
                      const hText = hasVerticalHeaders ? (c === 0 ? '' : tableHeaders[c - 1]) : tableHeaders[c];
                      const norm = String(hText || '').toLowerCase();
                      if (!norm.includes('orden') && !norm.includes('nº') && !(c === 0 && hasVerticalHeaders)) {
                        columnasContenido.push(c);
                      }
                    }
                    const cols = columnasContenido.length > 0 ? columnasContenido : Array.from({ length: totalColsCount }, (_, i) => i);
                    const addPerCol = diff / cols.length;
                    cols.forEach(c => {
                      if (colStyles[c]) {
                        colStyles[c].cellWidth = Math.round(((colStyles[c].cellWidth || 20) + addPerCol) * 10) / 10;
                      }
                    });
                  }
                } else if (allDefined && currentTableWidth > maxTableWidth) {
                  const scale = maxTableWidth / currentTableWidth;
                  for (let c = 0; c < totalColsCount; c++) {
                    if (colStyles[c]?.cellWidth) {
                      colStyles[c].cellWidth = Math.floor(colStyles[c].cellWidth * scale * 10) / 10;
                    }
                  }
                }
              }

              if (isGrafico) {
                // Solo saltar si la tabla + nominales + gráfico (~105 mm) no caben en la página actual
                if (currentY > 34 && (currentY + 105 > 195)) {
                  doc.addPage();
                  const newPageNum = (doc.internal as any).getNumberOfPages();
                  if (!drawnTablePages.has(newPageNum)) {
                    drawTableHeader(newPageNum);
                    drawnTablePages.add(newPageNum);
                  }
                  currentY = 34;
                }
              }

              autoTable(doc, {
                startY: currentY,
                margin: { top: 40, left: 14, right: 14 },
                tableWidth: 269,
                headStyles: { 
                  fillColor: [70, 80, 95], 
                  textColor: [255, 255, 255], 
                  fontSize: 7, 
                  halign: 'center', 
                  valign: 'middle', 
                  lineWidth: 0.1, 
                  lineColor: [255, 255, 255],
                  cellPadding: 2
                },
                bodyStyles: { 
                  fontSize: 7, 
                  halign: 'center', 
                  valign: 'middle', 
                  lineWidth: 0.1, 
                  lineColor: [200, 200, 200],
                  cellPadding: 2
                },
                columnStyles: colStyles,
                head: [
                  [{ content: normalItems.length > 0 ? tableItem.label : sec.title, colSpan: hasVerticalHeaders ? tableHeaders.length + 1 : tableHeaders.length, styles: { fillColor: [128, 0, 32], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8.5, halign: 'left' } }],
                  hasVerticalHeaders 
                    ? [(isGrafico ? 'RENDIMIENTO' : 'Concepto'), ...tableHeaders.map(formatHeader)]
                    : tableHeaders.map(formatHeader)
                ],
                body: tableRows,
                didDrawPage: function (_data: any) {
                  const absolutePageNum = (doc.internal as any).getCurrentPageInfo().pageNumber;
                  if (!drawnTablePages.has(absolutePageNum)) {
                    drawTableHeader(absolutePageNum);
                    drawnTablePages.add(absolutePageNum);
                  }
                },
                didParseCell: function (data: any) {
                  if (data.section === 'body') {
                    data.cell.styles.valign = 'middle';
                    data.cell.styles.overflow = 'hidden';

                    // Si es columna de fecha de retimbre o hidrostática
                    const colHeader = hasVerticalHeaders 
                      ? (data.column.index > 0 ? tableHeaders[data.column.index - 1] : '')
                      : tableHeaders[data.column.index];
                    const colHeaderNorm = String(colHeader || '').toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\./g, "").trim();
                    const isRetimbreCol = colHeaderNorm.includes('retimbr') || colHeaderNorm.includes('hidrostat') || colHeaderNorm.includes('hidraul') || colHeaderNorm === 'ph' || colHeaderNorm.includes(' ph');
                    if (isRetimbreCol) {
                      const cellRaw = data.cell.raw !== undefined && data.cell.raw !== null ? data.cell.raw : (data.cell.text ? data.cell.text[0] : '');
                      const cellStr = Array.isArray(cellRaw) ? cellRaw.join(' ') : String(cellRaw || '');
                      if (cellStr && cellStr !== '-') {
                        const formatted = formatMesAnoSlash(cellStr);
                        if (formatted !== '-') {
                          data.cell.text = [formatted];
                        }
                        if (esFechaMayor10AnosLocal(cellStr)) {
                          data.cell.styles.textColor = [200, 0, 0];
                          data.cell.styles.fontStyle = 'bold';
                        }
                      }
                    }

                    const colStyleWidth = colStyles[data.column.index]?.cellWidth;
                    if (typeof colStyleWidth === 'number') {
                      const availW = Math.max(6, colStyleWidth - 2.5);
                      const rawVal = data.cell.raw !== undefined && data.cell.raw !== null ? data.cell.raw : data.cell.text;
                      const strVal = Array.isArray(rawVal) ? rawVal.join(' ') : String(rawVal);
                      const cleanStr = strVal.replace(/[\r\n]+/g, ' ').trim();
                      doc.setFont("helvetica", data.cell.styles.fontStyle || "normal");
                      let fs = data.cell.styles.fontSize || 7;
                      doc.setFontSize(fs);
                      let tw = doc.getTextWidth(cleanStr);
                      while (tw > availW && fs > 4.5) {
                        fs -= 0.2;
                        doc.setFontSize(fs);
                        tw = doc.getTextWidth(cleanStr);
                      }
                      data.cell.styles.fontSize = fs;
                    }
                  }
                  const isColRendimiento = isGrafico || 
                    (tableItem.label || '').toUpperCase().includes('CAUDAL') || 
                    (sec.title || '').toUpperCase().includes('CAUDAL');
                  if (data.section === 'head' && (isPuestosControl || isTablaRecipientesGas)) {
                    data.cell.styles.cellPadding = { top: 2, bottom: 2, left: 1, right: 1 };
                  }
                  if (data.section === 'head' && data.row.index === 0) {
                    data.cell.styles.halign = 'left';
                  } else if (isColRendimiento && data.column.index === 0) {
                    data.cell.styles.halign = 'center';
                  }
                  if (isGrafico && data.section === 'body') {
                    if (data.row.index === 2 || (data.row.raw && data.row.raw[0] === '100%')) {
                      data.cell.styles.fontStyle = 'bold';
                    }
                  }
                }
              });
              currentY = (doc as any).lastAutoTable.finalY || currentY;

              if (isPuestosControl || isPuestoItem || (tableItem.label || '').toUpperCase().includes('2.18') || (sec.title || '').toUpperCase().includes('2.18')) {
                previousSecWas218 = true;
              }

              try {
                let caudalColIdx = tableHeaders.findIndex(h => {
                  const norm = h.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
                  return norm.includes('caudal') || norm.includes('flow') || norm.includes('m3') || norm.trim() === 'q' || norm.includes('(q)');
                });
                let presionColIdx = tableHeaders.findIndex(h => {
                  const norm = h.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
                  return norm.includes('presion') || norm.includes('pressure') || norm.includes('bar') || norm.trim() === 'p' || norm.trim() === 'h' || norm.includes('(p)') || norm.includes('(h)');
                });

                if (caudalColIdx === -1 && presionColIdx === -1) {
                  caudalColIdx = tableHeaders.findIndex(h => h.toLowerCase().trim().startsWith('q'));
                  presionColIdx = tableHeaders.findIndex(h => h.toLowerCase().trim().startsWith('p') || h.toLowerCase().trim().startsWith('h'));
                }

                if (caudalColIdx === -1 && presionColIdx !== -1) {
                  caudalColIdx = presionColIdx === 0 ? 1 : 0;
                } else if (presionColIdx === -1 && caudalColIdx !== -1) {
                  presionColIdx = caudalColIdx === 0 ? 1 : 0;
                } else if (caudalColIdx === -1 && presionColIdx === -1) {
                  const firstColLower = (tableHeaders[0] || '').toLowerCase();
                  if (firstColLower.includes('p') || firstColLower.includes('bar') || firstColLower.includes('h') || firstColLower.includes('pres')) {
                    caudalColIdx = 1;
                    presionColIdx = 0;
                  } else {
                    caudalColIdx = 0;
                    presionColIdx = 1;
                  }
                }

                if (caudalColIdx !== -1 && presionColIdx !== -1 && tableHeaders[caudalColIdx] !== undefined) {
                  const rowCaudalIdx = hasVerticalHeaders ? caudalColIdx + 1 : caudalColIdx;
                  const rowPresionIdx = hasVerticalHeaders ? presionColIdx + 1 : presionColIdx;

                  const dataPoints: { x: number; y: number }[] = [];
                  tableRows.forEach(row => {
                    const cVal = parseFloat(String(row[rowCaudalIdx] || '').replace(',', '.'));
                    const pVal = parseFloat(String(row[rowPresionIdx] || '').replace(',', '.'));
                    if (!isNaN(cVal) && !isNaN(pVal)) {
                      dataPoints.push({ x: cVal, y: pVal });
                    }
                  });

                  if (isGrafico && dataPoints.length >= 2) {
                    const chartHeight = 68;
                    // Margen requerido: 15mm para los textos de nominales + chartHeight + 10mm espaciado
                    if (currentY + chartHeight + 25 > 195) {
                      doc.addPage();
                      const newPageNum = (doc.internal as any).getNumberOfPages();
                      if (!drawnTablePages.has(newPageNum)) {
                        drawTableHeader(newPageNum);
                        drawnTablePages.add(newPageNum);
                      }
                      currentY = 34;
                    } else {
                      currentY += 4; // Espacio inicial
                    }

                    // Dibujar los nominales de la sección 1.2 y 1.3
                    doc.setFont("helvetica", "bold");
                    doc.setFontSize(8);
                    doc.setTextColor(60, 60, 60);

                    const caudalStr = String(currentNominalCaudal || '-').replace('.', ',');
                    const presionStr = String(currentNominalPresion || '-').replace('.', ',');

                    doc.text(`1.2 Caudal nominal (m³/h.): ${caudalStr}`, 14, currentY + 3.5);
                    doc.text(`1.3 Presión nominal (bar): ${presionStr}`, 14, currentY + 8);

                    currentY += 12; // Espacio antes del gráfico (incluye el hueco de los textos)

                    drawPumpCurveChart(doc, 14, currentY, 269, chartHeight, dataPoints, currentNominalCaudal, currentNominalPresion);
                    currentY += chartHeight + 4;
                  }
                }
              } catch (err) {
                console.error("Error generating pump curve chart:", err);
              }
            }
          }
          if (isSecPuestoControl) {
            previousSecWas218 = true;
          }
        }
        currentY += 2;
      }
      finalY = currentY;

    } else {
      // Layout Horizontal Clásico
      const dynamicColumnStyles: any = {};
      const maxTableWidth = 269; // Ancho total de tabla idéntico al de extintores (297 - 14 - 14)
      
      let colUbicacionIdx = -1;
      let anchoOtrasColumnas = 0;

      headersBase.forEach((headerText, colIdx) => {
        const normH = String(headerText || '').toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
        if (colIdx === 0) {
          dynamicColumnStyles[colIdx] = { halign: 'center', cellWidth: 9, fillColor: [128, 0, 32], textColor: [255, 255, 255] };
          anchoOtrasColumnas += 9;
        } else if (normH.includes('ubicacion') || normH.includes('planta')) {
          colUbicacionIdx = colIdx;
        } else if (normH.includes('area que protege') || normH.includes('area protegida') || normH.includes('zona')) {
          const w = 38;
          dynamicColumnStyles[colIdx] = { halign: 'left', cellWidth: w };
          anchoOtrasColumnas += w;
        } else if (normH.includes('sistema que se alimenta') || normH.includes('alimenta de esta')) {
          const w = 36;
          dynamicColumnStyles[colIdx] = { halign: 'left', cellWidth: w };
          anchoOtrasColumnas += w;
        } else if (normH.includes('fuente') || normH.includes('f.a') || normH.includes('alimenta')) {
          const w = 42;
          dynamicColumnStyles[colIdx] = { halign: 'center', cellWidth: w };
          anchoOtrasColumnas += w;
        } else if (normH.includes('tension de entrada') || normH.includes('entrada a.c')) {
          const w = 22;
          dynamicColumnStyles[colIdx] = { halign: 'center', cellWidth: w };
          anchoOtrasColumnas += w;
        } else if (normH.includes('tension de salida') || normH.includes('salida c.c')) {
          const w = 22;
          dynamicColumnStyles[colIdx] = { halign: 'center', cellWidth: w };
          anchoOtrasColumnas += w;
        } else if (normH.includes('amperios')) {
          const w = 16;
          dynamicColumnStyles[colIdx] = { halign: 'center', cellWidth: w };
          anchoOtrasColumnas += w;
        } else if (normH.includes('tipo de baterias') || normH.includes('baterias (ah)')) {
          const w = 22;
          dynamicColumnStyles[colIdx] = { halign: 'center', cellWidth: w };
          anchoOtrasColumnas += w;
        } else if (normH.includes('filtro')) {
          const w = 22.8;
          dynamicColumnStyles[colIdx] = { halign: 'center', cellWidth: w };
          anchoOtrasColumnas += w;
        } else if (normH.includes('subcuadro') || normH.includes('cuadro')) {
          const w = esAlumbrado ? 28 : 40;
          dynamicColumnStyles[colIdx] = { halign: 'center', cellWidth: w };
          anchoOtrasColumnas += w;
        } else if (normH.includes('tipo') || normH.includes('clase') || normH.includes('modelo')) {
          const w = esCanonMonitor ? 16 : (esPuertasRF ? 55 : (isBie ? 38 : (esCasetas ? 38 : (esAlumbrado ? (normH.includes('clase') ? 22 : 20) : (esAspiracion ? 26 : (esFuenteAlimentacion ? 20 : 42))))));
          dynamicColumnStyles[colIdx] = { halign: 'center', cellWidth: w };
          anchoOtrasColumnas += w;
        } else if (normH.includes('placa')) {
          const w = isBie ? 14 : 15;
          dynamicColumnStyles[colIdx] = { halign: 'center', cellWidth: w };
          anchoOtrasColumnas += w;
        } else if (normH.includes('longitud')) {
          dynamicColumnStyles[colIdx] = { halign: 'center', cellWidth: 14 };
          anchoOtrasColumnas += 14;
        } else if (normH.includes('fabricante') || normH.includes('marca')) {
          const w = esCanonMonitor ? 18 : (isBie ? 22 : (esAspiracion ? 26 : (esFuenteAlimentacion ? 20 : 24)));
          dynamicColumnStyles[colIdx] = { halign: 'center', cellWidth: w };
          anchoOtrasColumnas += w;
        } else if (normH.includes('fecha') || normH.includes('fabricacion') || normH.includes('retimbre') || normH.includes('prueba') || normH.includes('hidraulica') || normH.includes('p.h')) {
          const w = 17;
          dynamicColumnStyles[colIdx] = { halign: 'center', cellWidth: w };
          anchoOtrasColumnas += w;
        } else if (normH.includes('salida') || normH.includes('bocas')) {
          dynamicColumnStyles[colIdx] = { halign: 'center', cellWidth: 20 };
          anchoOtrasColumnas += 20;
        } else if (normH.includes('diametro') || normH.includes('diámetro') || normH.includes('diam')) {
          dynamicColumnStyles[colIdx] = { halign: 'center', cellWidth: 16 };
          anchoOtrasColumnas += 16;
        } else if (normH.includes('caudal')) {
          dynamicColumnStyles[colIdx] = { halign: 'center', cellWidth: 16 };
          anchoOtrasColumnas += 16;
        } else if (normH.includes('espuma') || normH.includes('litros') || normH.includes('espumogeno') || normH.includes('espumógeno')) {
          dynamicColumnStyles[colIdx] = { halign: 'center', cellWidth: 16 };
          anchoOtrasColumnas += 16;
        } else if (normH.includes('tramo')) {
          dynamicColumnStyles[colIdx] = { halign: 'center', cellWidth: 14.5 };
          anchoOtrasColumnas += 14.5;
        } else {
          dynamicColumnStyles[colIdx] = { halign: 'center', cellWidth: 20 };
          anchoOtrasColumnas += 20;
        }
      });

      if (esAlumbrado) {
        dynamicColumnStyles[0] = { halign: 'center', cellWidth: 8, fillColor: [128, 0, 32], textColor: [255, 255, 255] };
        dynamicColumnStyles[1] = { halign: 'left', cellWidth: 60 };
        dynamicColumnStyles[2] = { halign: 'center', cellWidth: 18 };
        dynamicColumnStyles[3] = { halign: 'center', cellWidth: 18 };
        dynamicColumnStyles[4] = { halign: 'center', cellWidth: 34 };
        dynamicColumnStyles[5] = { halign: 'center', cellWidth: 57 };
        dynamicColumnStyles[6] = { halign: 'center', cellWidth: 74 };
      } else if (esCanonMonitor) {
        // Adaptación armónica y equilibrada al texto para Cañón Monitor (sin ensanchamiento excesivo de Ubicación)
        const colNaturalWidths: number[] = [];

        headersBase.forEach((h, colIdx) => {
          const normH = normalize(h);
          if (colIdx === 0) {
            colNaturalWidths.push(10);
            return;
          }

          doc.setFont("helvetica", "bold");
          doc.setFontSize(7.0);
          const headerClean = h.replace(/[\r\n]+/g, ' ');
          const headerTextW = doc.getTextWidth(headerClean);

          doc.setFont("helvetica", "normal");
          doc.setFontSize(6.8);
          let maxCellTextW = 0;
          tableData.forEach(row => {
            const cellVal = String(row[colIdx] || '').replace(/[\r\n]+/g, ' ').trim();
            if (cellVal && cellVal !== '-') {
              const tw = doc.getTextWidth(cellVal);
              if (tw > maxCellTextW) maxCellTextW = tw;
            }
          });

          const maxContentW = Math.max(headerTextW, maxCellTextW);
          let naturalW = Math.max(18, maxContentW + 8);

          if (normH.includes('ubicacion')) {
            naturalW = Math.max(40, Math.min(62, naturalW));
          } else if (normH.includes('tipo') || normH.includes('modelo') || normH.includes('fabricante') || normH.includes('marca')) {
            naturalW = Math.max(26, Math.min(42, naturalW));
          } else if (normH.includes('area') || normH.includes('área') || normH.includes('zona')) {
            naturalW = Math.max(28, Math.min(42, naturalW));
          } else if (normH.includes('caudal') || normH.includes('diametro') || normH.includes('diámetro')) {
            naturalW = Math.max(20, Math.min(30, naturalW));
          } else if (normH.includes('fecha') || normH.includes('fabricac') || normH.includes('ano') || normH.includes('año') || normH.includes('analitica')) {
            naturalW = Math.max(20, Math.min(28, naturalW));
          } else if (normH.includes('espuma') || normH.includes('litros')) {
            naturalW = Math.max(20, Math.min(30, naturalW));
          }

          colNaturalWidths.push(naturalW);
        });

        const checkColWidth = checkHeaders.length > 8 ? 6.5 : (checkHeaders.length > 5 ? 7.5 : 8.5);
        const totalChecksWidth = checkHeaders.length * checkColWidth;
        const totalBaseNatural = colNaturalWidths.reduce((a, b) => a + b, 0);

        const availableForBase = maxTableWidth - totalChecksWidth;
        const scaleFactor = availableForBase / totalBaseNatural;

        headersBase.forEach((h, colIdx) => {
          const normH = normalize(h);
          let finalW: number;
          if (colIdx === 0) {
            finalW = 10;
          } else {
            finalW = Math.round(colNaturalWidths[colIdx] * scaleFactor * 10) / 10;
          }

          const isUbic = normH.includes('ubicacion');
          dynamicColumnStyles[colIdx] = {
            halign: isUbic ? 'left' : 'center',
            cellWidth: finalW,
            ...(colIdx === 0 ? { fillColor: [128, 0, 32], textColor: [255, 255, 255] } : {})
          };
        });

        // Asegurar que la suma total sea exactamente 269 mm
        let sumW = 0;
        headersBase.forEach((_, c) => { sumW += dynamicColumnStyles[c]?.cellWidth || 0; });
        sumW += totalChecksWidth;
        const diff = Math.round((maxTableWidth - sumW) * 10) / 10;
        const ubicIdx = headersBase.findIndex((h, idx) => idx > 0 && normalize(h).includes('ubicacion'));
        const adjustCol = ubicIdx !== -1 ? ubicIdx : 1;
        if (dynamicColumnStyles[adjustCol]) {
          dynamicColumnStyles[adjustCol].cellWidth = Math.round((dynamicColumnStyles[adjustCol].cellWidth + diff) * 10) / 10;
        }

        checkHeaders.forEach((_, i) => {
          dynamicColumnStyles[headersBase.length + i] = { halign: 'center', cellWidth: checkColWidth };
        });
      } else if (esSenalizacion) {
        // Adaptación proporcional al ancho real del texto y aprovechamiento completo de 269 mm para SEÑALIZACIÓN
        const colNaturalWidths: number[] = [];

        headersBase.forEach((h, colIdx) => {
          if (colIdx === 0) {
            colNaturalWidths.push(10);
            return;
          }

          doc.setFont("helvetica", "bold");
          doc.setFontSize(7.0);
          const headerClean = h.replace(/[\r\n]+/g, ' ').trim();
          const headerTextW = doc.getTextWidth(headerClean);

          doc.setFont("helvetica", "normal");
          doc.setFontSize(6.8);
          let maxCellTextW = 0;
          tableData.forEach(row => {
            const cellVal = String(row[colIdx] || '').replace(/[\r\n]+/g, ' ').trim();
            if (cellVal && cellVal !== '-') {
              const tw = doc.getTextWidth(cellVal);
              if (tw > maxCellTextW) maxCellTextW = tw;
            }
          });

          const maxContentW = Math.max(headerTextW, maxCellTextW);
          const normH = normalize(h);
          let naturalW = Math.max(16, maxContentW + 7);
          if (normH.includes('ubicacion')) {
            naturalW = Math.max(36, naturalW);
          }
          colNaturalWidths.push(naturalW);
        });

        const fixedFirstW = 10;
        const otherNaturalSum = colNaturalWidths.slice(1).reduce((a, b) => a + b, 0);
        const availableForOthers = maxTableWidth - fixedFirstW;
        const scaleFactor = otherNaturalSum > 0 ? availableForOthers / otherNaturalSum : 1;

        headersBase.forEach((h, colIdx) => {
          const normH = normalize(h);
          const finalW = colIdx === 0
            ? fixedFirstW
            : Math.round(colNaturalWidths[colIdx] * scaleFactor * 10) / 10;

          const isUbic = normH.includes('ubicacion');
          dynamicColumnStyles[colIdx] = {
            halign: isUbic ? 'left' : 'center',
            cellWidth: finalW,
            ...(colIdx === 0 ? { fillColor: [128, 0, 32], textColor: [255, 255, 255] } : {})
          };
        });

        let sumW = 0;
        headersBase.forEach((_, c) => { sumW += dynamicColumnStyles[c]?.cellWidth || 0; });
        const diff = Math.round((maxTableWidth - sumW) * 10) / 10;
        const ubicIdx = headersBase.findIndex((h, idx) => idx > 0 && normalize(h).includes('ubicacion'));
        const adjustCol = ubicIdx !== -1 ? ubicIdx : (headersBase.length > 1 ? 1 : 0);
        if (dynamicColumnStyles[adjustCol]) {
          dynamicColumnStyles[adjustCol].cellWidth = Math.round((dynamicColumnStyles[adjustCol].cellWidth + diff) * 10) / 10;
        }
      } else {
        const checkWidth = (isBie || esExtintor) ? 5.8 : (esAspiracion ? 6.8 : (esFuenteAlimentacion ? 7 : (esCanonMonitor ? (checkHeaders.length > 8 ? 6 : 7.5) : 6.5)));
        checkHeaders.forEach((_, i) => {
          dynamicColumnStyles[headersBase.length + i] = { halign: 'center', cellWidth: checkWidth };
          anchoOtrasColumnas += checkWidth;
        });

        // La columna de Ubicación absorbe automáticamente todo el ancho restante para que la tabla sea exactamente de 269 mm
        let anchoUbic = Math.round((maxTableWidth - anchoOtrasColumnas) * 10) / 10;
        if (anchoUbic < 22) {
          const factor = (maxTableWidth - 25) / anchoOtrasColumnas;
          anchoOtrasColumnas = 0;
          headersBase.forEach((_, idx) => {
            if (idx !== 0 && idx !== (colUbicacionIdx !== -1 ? colUbicacionIdx : 1) && dynamicColumnStyles[idx]?.cellWidth) {
              dynamicColumnStyles[idx].cellWidth = Math.max(12, Math.floor(dynamicColumnStyles[idx].cellWidth * factor * 10) / 10);
              anchoOtrasColumnas += dynamicColumnStyles[idx].cellWidth;
            } else if (idx === 0) {
              anchoOtrasColumnas += dynamicColumnStyles[idx].cellWidth || 9;
            }
          });
          checkHeaders.forEach((_, i) => {
            const cIdx = headersBase.length + i;
            if (dynamicColumnStyles[cIdx]?.cellWidth) {
              dynamicColumnStyles[cIdx].cellWidth = Math.max(5.0, Math.floor(dynamicColumnStyles[cIdx].cellWidth * factor * 10) / 10);
              anchoOtrasColumnas += dynamicColumnStyles[cIdx].cellWidth;
            }
          });
          anchoUbic = Math.max(20, Math.round((maxTableWidth - anchoOtrasColumnas) * 10) / 10);
        }

        if (colUbicacionIdx !== -1) {
          dynamicColumnStyles[colUbicacionIdx] = { halign: 'left', cellWidth: anchoUbic };
        } else {
          dynamicColumnStyles[1] = { halign: 'left', cellWidth: anchoUbic };
        }
      }

      doc.setFont("helvetica", "normal");
      doc.setFontSize(6.5);
      let maxLabelWidth = 0;
      checkLabels.forEach(lbl => {
        const cleanLbl = lbl.replace(/^\d+\.\s*/, '');
        const w = doc.getTextWidth(cleanLbl);
        if (w > maxLabelWidth) maxLabelWidth = w;
      });
      const calculatedHeaderHeight = esAlumbrado ? 13.5 : Math.max(20, maxLabelWidth + 1); // 5 puntos más corta

      autoTable(doc, {
        startY: currentY + 4,
        margin: { top: 40, left: 14, right: 14 },
        tableWidth: 269,
        headStyles: { fillColor: [128, 0, 32], textColor: [255, 255, 255], fontSize: 7, halign: 'center', valign: 'middle', lineWidth: 0.1, lineColor: [255, 255, 255] },
        bodyStyles: { fontSize: 6.8, halign: 'center', valign: 'middle', lineWidth: 0.1, lineColor: [200, 200, 200], cellPadding: { top: 1.5, bottom: 1.5, left: 1, right: 1 }, overflow: 'ellipsize' },

        columnStyles: dynamicColumnStyles,
        head: esAlumbrado ? [
          [
            { content: '', colSpan: 7, styles: { fillColor: [255, 255, 255], lineWidth: 0.1, lineColor: [255, 255, 255], minCellHeight: 13.5 } }
          ],
          [
            'Nº',
            'Nivel planta y ubicación',
            'Clase',
            'Tipo',
            'Pertenece al subcuadro:',
            'Funcionamiento en reposo con tensión 230v.',
            'Funcionamiento sin tensión 230v. solo con la batería interna:'
          ]
        ] : [
          [
            { content: '', colSpan: headersBase.length, styles: { fillColor: [255, 255, 255], lineWidth: 0.1, lineColor: [255, 255, 255], minCellHeight: calculatedHeaderHeight } },
            ...checkHeaders.map(h => ({ content: h, rowSpan: 2 }))
          ],
          headersBase
        ],
        body: tableData,
        didDrawPage: function (_data: any) {
          const absolutePageNum = (doc.internal as any).getCurrentPageInfo().pageNumber;
          if (!drawnTablePages.has(absolutePageNum)) {
            drawTableHeader(absolutePageNum);
            drawnTablePages.add(absolutePageNum);
          }
        },
        didParseCell: function (data: any) {
          if (data.section === 'head') {
            if (esAlumbrado) {
              if (data.row.index === 1) {
                data.cell.styles.minCellHeight = 7;
                data.cell.styles.valign = 'middle';
                data.cell.styles.halign = data.column.index === 1 ? 'left' : 'center';
                data.cell.styles.fontSize = 6.2;
                data.cell.styles.cellPadding = { top: 1.2, bottom: 1.2, left: 1, right: 1 };
              }
            } else {
              if (data.row.index === 1 && data.column.index < headersBase.length) {
                 data.cell.styles.minCellHeight = 10;
                 data.cell.styles.valign = 'middle';
                 data.cell.styles.halign = data.column.index === 1 ? 'left' : 'center';
              }
              if (data.column.index >= headersBase.length) {
                 data.cell.text = [''];
              }
            }
          }
          if (data.section === 'body') {
            data.cell.styles.overflow = 'hidden';
            data.cell.styles.valign = 'middle';

            // Forzar estrictamente 1 sola línea por celda eliminando cualquier salto de línea
            const rawVal = data.cell.raw !== undefined && data.cell.raw !== null ? data.cell.raw : data.cell.text;
            const strVal = Array.isArray(rawVal) ? rawVal.join(' ') : String(rawVal);
            const cleanStr = strVal.replace(/[\r\n]+/g, ' ').trim();
            if (cleanStr && cleanStr !== 'TICK') {
              data.cell.text = [cleanStr];
            }

            // Auto-fit dinámico de tamaño de fuente para que NUNCA salte a 2 filas
            if ((data.column.index < headersBase.length || esAlumbrado) && cleanStr && cleanStr !== '-' && cleanStr !== 'TICK') {
              const colStyleWidth = dynamicColumnStyles[data.column.index]?.cellWidth;
              const cellW = (typeof colStyleWidth === 'number') ? colStyleWidth : 25;
              const availW = Math.max(6, cellW - 2.5);

              doc.setFont("helvetica", data.cell.styles.fontStyle || "normal");
              let fs = data.cell.styles.fontSize || 6.8;
              if (esCanonMonitor) {
                // En Cañón Monitor, mantener tamaño de letra 6.8pt uniforme en toda la tabla
                fs = 6.8;
                doc.setFontSize(fs);
                let tw = doc.getTextWidth(cleanStr);
                while (tw > availW && fs > 4.8) {
                  fs -= 0.2;
                  doc.setFontSize(fs);
                  tw = doc.getTextWidth(cleanStr);
                }
                data.cell.styles.fontSize = fs;
              } else {
                doc.setFontSize(fs);
                let tw = doc.getTextWidth(cleanStr);
                while (tw > availW && fs > 4.0) {
                  fs -= 0.2;
                  doc.setFontSize(fs);
                  tw = doc.getTextWidth(cleanStr);
                }
                data.cell.styles.fontSize = fs;
              }
            }

            if (data.column.index < headersBase.length) {
              const eq = equipos[data.row.index];
              if (eq) {
                let isDateAnomaly = false;
                if (isBie) {
                  if (data.column.index === 6 && itemFechaFab) {
                    isDateAnomaly = determinarSiFechaEsInvalida(eq, itemFechaFab.key, itemFechaFab.label || 'Fabricación', true, false, itemFechaFab.key, itemPruebaH?.key);
                  } else if (data.column.index === 7 && itemPruebaH) {
                    isDateAnomaly = determinarSiFechaEsInvalida(eq, itemPruebaH.key, itemPruebaH.label || 'Prueba Hidráulica', true, false, itemFechaFab?.key, itemPruebaH.key);
                  }
                } else if (esHidrante) {
                  if (data.column.index === 6 && itemFechaFab) {
                    isDateAnomaly = determinarSiFechaEsInvalida(eq, itemFechaFab.key, itemFechaFab.label || 'Fabricación', false, false, itemFechaFab.key);
                  }
                } else if (esCasetas) {
                  if (data.column.index === 3 && item70Fab) {
                    isDateAnomaly = determinarSiFechaEsInvalida(eq, item70Fab.key, item70Fab.label || 'Fabricación 70', true, false, item70Fab.key, item70PH?.key);
                  } else if (data.column.index === 4 && item70PH) {
                    isDateAnomaly = determinarSiFechaEsInvalida(eq, item70PH.key, item70PH.label || 'Prueba 70', true, false, item70Fab?.key, item70PH.key);
                  } else if (data.column.index === 5) {
                    const activeItem = item45FabA || item45Fab;
                    const activePH = item45PHA || item45PH;
                    if (activeItem) {
                      isDateAnomaly = determinarSiFechaEsInvalida(eq, activeItem.key, activeItem.label || 'Fabricación 45 (A)', true, false, activeItem.key, activePH?.key);
                    }
                  } else if (data.column.index === 6) {
                    const activeItem = item45FabA || item45Fab;
                    const activePH = item45PHA || item45PH;
                    if (activePH) {
                      isDateAnomaly = determinarSiFechaEsInvalida(eq, activePH.key, activePH.label || 'Prueba 45 (A)', true, false, activeItem?.key, activePH.key);
                    }
                  } else if (data.column.index === 7 && item45FabB) {
                    isDateAnomaly = determinarSiFechaEsInvalida(eq, item45FabB.key, item45FabB.label || 'Fabricación 45 (B)', true, false, item45FabB.key, item45PHB?.key);
                  } else if (data.column.index === 8 && item45PHB) {
                    isDateAnomaly = determinarSiFechaEsInvalida(eq, item45PHB.key, item45PHB.label || 'Prueba 45 (B)', true, false, item45FabB?.key, item45PHB.key);
                  }
                } else if (!esPuertasRF && !esAspiracion) {
                  const esExtintor = title.toUpperCase().includes('EXTINTOR');
                  let estadoFechaExt: 'error' | 'warning' | null = null;
                  if (data.column.index === 5 && itemFechaFab) {
                    estadoFechaExt = determinarEstadoFecha(eq, itemFechaFab.key, itemFechaFab.label || 'Fabricación', false, esExtintor, itemFechaFab.key, itemRetimbre?.key);
                  } else if (data.column.index === 6 && itemRetimbre) {
                    estadoFechaExt = determinarEstadoFecha(eq, itemRetimbre.key, itemRetimbre.label || 'Retimbre', false, esExtintor, itemFechaFab?.key, itemRetimbre.key);
                  }
                  if (estadoFechaExt === 'error') {
                    data.cell.styles.textColor = [200, 0, 0];
                    data.cell.styles.fontStyle = 'bold';
                  } else if (estadoFechaExt === 'warning') {
                    data.cell.styles.textColor = [0, 82, 204];
                    data.cell.styles.fontStyle = 'bold';
                  }
                }
                if (isDateAnomaly) {
                  data.cell.styles.textColor = [200, 0, 0];
                  data.cell.styles.fontStyle = 'bold';
                }
              }
              if (esSenalizacion && data.column.index > 0) {
                const rawStr = String(data.cell.raw || '').toUpperCase().trim();
                if (rawStr === 'NO CORRECTO' || rawStr === 'NO CONFORME' || rawStr === 'INCORRECTO') {
                  data.cell.styles.textColor = [200, 0, 0];
                  data.cell.styles.fontStyle = 'bold';
                } else if (rawStr === 'CORRECTO' || rawStr === 'CONFORME') {
                  data.cell.styles.textColor = [0, 128, 0];
                  data.cell.styles.fontStyle = 'bold';
                }
              }
            } else if (data.column.index >= headersBase.length) {
              const item = checkItems[data.column.index - headersBase.length];
              if (item && item.tipoRespuesta === 'fecha') {
                const val = data.cell.raw;
                if (val && val !== '-') {
                  const str = String(val).trim();
                  const isRevision = (item.label || '').toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").includes('revision');
                  if (isRevision) {
                    const parts = str.split('-');
                    if (parts.length === 3) {
                      data.cell.text = [`${parts[2]}/${parts[1]}/${parts[0]}`];
                    }
                  } else {
                    const parts = str.split('-');
                    if (parts.length === 3) {
                      data.cell.text = [`${parts[1]}-${parts[0]}`];
                    } else if (parts.length === 2) {
                      data.cell.text = [`${parts[1]}-${parts[0]}`];
                    }
                  }
                }
              }
              if (esAlumbrado && data.column.index >= 5) {
                const cellRawStr = String(data.cell.raw || '').toUpperCase().trim();
                if (cellRawStr.includes('NO CORRECTO') || cellRawStr === 'X' || cellRawStr === 'FALSE' || cellRawStr === 'NO CONFORME' || cellRawStr === 'NO') {
                  data.cell.text = ['NO CORRECTO'];
                  data.cell.raw = 'NO CORRECTO';
                  data.cell.styles.textColor = [200, 0, 0];
                  data.cell.styles.fontStyle = 'bold';
                  data.cell.styles.fontSize = 6.8;
                } else {
                  data.cell.text = ['CORRECTO'];
                  data.cell.raw = 'CORRECTO';
                  data.cell.styles.textColor = [0, 128, 0];
                  data.cell.styles.fontStyle = 'bold';
                  data.cell.styles.fontSize = 6.8;
                }
              } else if (data.cell.raw === 'X' || (typeof data.cell.raw === 'string' && data.cell.raw.trim().toLowerCase() === 'false') || data.cell.raw === false) {
                data.cell.text = ['X'];
                data.cell.raw = 'X';
                data.cell.styles.textColor = anomalyTextColor;
                data.cell.styles.fontStyle = 'bold';
                data.cell.styles.fontSize = 9;
              } else if (data.cell.raw === 'TICK' || (typeof data.cell.raw === 'string' && data.cell.raw.trim().toLowerCase() === 'true') || data.cell.raw === true) {
                data.cell.text = [''];
                data.cell.raw = 'TICK';
              } else if (data.cell.raw !== '-') {
                const rawStr = String(data.cell.raw || '').toUpperCase().trim();
                if (rawStr.includes('NO CORRECTO') || rawStr.includes('NO CONFORME')) {
                  data.cell.styles.textColor = [200, 0, 0];
                  data.cell.styles.fontStyle = 'bold';
                } else if (rawStr.includes('CORRECTO') || rawStr.includes('CONFORME')) {
                  data.cell.styles.textColor = [0, 128, 0];
                  data.cell.styles.fontStyle = 'bold';
                } else {
                  data.cell.styles.textColor = [0,0,0];
                  data.cell.styles.fontStyle = 'normal';
                }
              }
            }
          }
        },
        didDrawCell: function (data: any) {
          if (data.section === 'head' && data.row.index === 0 && data.column.index === 0) {
            const cellX = data.cell.x;
            const cellY = data.cell.y;
            const cellH = data.cell.height;
            const centerY = cellY + (cellH / 2);

            if (iconoBase64) {
              try {
                const imgProps = doc.getImageProperties(iconoBase64);
                const maxWidth = 12;
                const maxHeight = 12;
                const imgRatio = imgProps.width / imgProps.height;
                let imgWidth = maxWidth;
                let imgHeight = imgWidth / imgRatio;
                if (imgHeight > maxHeight) {
                  imgHeight = maxHeight;
                  imgWidth = imgHeight * imgRatio;
                }
                const xOffset = cellX + 3 + (maxWidth - imgWidth) / 2;
                const yOffset = centerY - (imgHeight / 2);
                doc.addImage(iconoBase64, 'PNG', xOffset, yOffset, imgWidth, imgHeight);
              } catch (err) {
                console.error("Error rendering table header icon:", err);
              }
            }

            doc.setFont("helvetica", "bold");
            doc.setFontSize(10.5);
            doc.setTextColor(0, 0, 0);
            doc.text(title, cellX + (iconoBase64 ? 18 : 6), centerY - 1.5);

            doc.setFont("helvetica", "normal");
            doc.setFontSize(8);
            doc.setTextColor(0, 0, 0);
            const textoAnomalias = 'Las anotaciones en ';
            const textoRojo = 'rojo';
            const textoO = ' o con una ';
            const textoX = 'X';
            const textoFinal = ' indican anomalías que deben corregirse.';
            const totalX = cellX + (iconoBase64 ? 18 : 6);
            doc.text(textoAnomalias, totalX, centerY + 3.5);
            const w1 = doc.getTextWidth(textoAnomalias);
            doc.setTextColor(anomalyTextColor[0], anomalyTextColor[1], anomalyTextColor[2]);
            doc.text(textoRojo, totalX + w1, centerY + 3.5);
            const w2 = doc.getTextWidth(textoRojo);
            doc.setTextColor(0, 0, 0);
            doc.text(textoO, totalX + w1 + w2, centerY + 3.5);
            const w3 = doc.getTextWidth(textoO);
            doc.setTextColor(anomalyTextColor[0], anomalyTextColor[1], anomalyTextColor[2]);
            doc.text(textoX, totalX + w1 + w2 + w3, centerY + 3.5);
            const w4 = doc.getTextWidth(textoX);
            doc.setTextColor(0, 0, 0);
            doc.text(textoFinal, totalX + w1 + w2 + w3 + w4, centerY + 3.5);
          }

          if (!esAlumbrado && data.section === 'head' && data.column.index >= headersBase.length && data.row.index === 0) {
            const lbl = checkLabels[data.column.index - headersBase.length];
            if (lbl) {
              const cleanLbl = lbl.replace(/^\d+\.\s*/, '');
              doc.setTextColor(255, 255, 255);
              doc.setFontSize(6.5);
              const x = data.cell.x + (data.cell.width / 2) + 0.8;
              const y = data.cell.y + data.cell.height - 3;
              doc.text(cleanLbl, x, y, { angle: 90 });
            }
          }
          if (!esAlumbrado && data.section === 'body' && data.column.index >= headersBase.length && (data.cell.raw === 'TICK' || data.cell.raw === true || (typeof data.cell.raw === 'string' && data.cell.raw.trim().toLowerCase() === 'true'))) {
            const { x, y, width, height } = data.cell;
            const cx = x + width / 2;
            const cy = y + height / 2;
            doc.setDrawColor(34, 197, 94);
            doc.setLineWidth(0.6);
            doc.line(cx - 1, cy + 0.2, cx - 0.2, cy + 1);
            doc.line(cx - 0.2, cy + 1, cx + 1.2, cy - 1.2);
          }
        }
      });

      finalY = (doc as any).lastAutoTable.finalY || currentY;
    }

    if (!repetirHeaderPorEquipo) {
      finalY += 8;
    }

    // 1. Si es Casetas, pintar primero el listado de material obligatorio requerido
    if (esCasetas) {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.5);
      doc.setTextColor(0, 0, 0);
      
      if (finalY > 275) {
        doc.addPage();
        const newPageNum = (doc.internal as any).getNumberOfPages();
        if (!drawnTablePages.has(newPageNum)) {
          drawTableHeader(newPageNum);
          drawnTablePages.add(newPageNum);
        }
        finalY = 34;
      }
      doc.text("Las casetas de intemperie deben estar dotadas del siguiente material en su interior y de forma ordenada:", 14, finalY);
      finalY += 4.5;

      doc.setFont("helvetica", "normal");
      const textoCaseta = [
        "• 1 und. Tramo de manguera de 70 mm (15 metros de longitud).",
        "• 2 und. Tramo de manguera de 45 mm (15 metros de longitud).",
        "• 1 und. Lanza de 70 mm. con Sistema de cierre, apertura y doble efecto.",
        "• 2 und. Lanza de 45 mm. con Sistema de cierre, apertura y doble efecto.",
        "• 1 und. De Bifurcación de 70 mm. con 2 salidas de 45 mm. con válvulas en ambas salidas.",
        "• 1 und. De reducción de 70 mm. x 45 mm.",
        "• 1 und. Llave de apertura del hidrante."
      ];

      for (const linea of textoCaseta) {
        if (finalY > 275) {
          doc.addPage();
          const newPageNum = (doc.internal as any).getNumberOfPages();
          if (!drawnTablePages.has(newPageNum)) {
            drawTableHeader(newPageNum);
            drawnTablePages.add(newPageNum);
          }
          finalY = 34;
          doc.setFont("helvetica", "normal");
        }
        doc.text(linea, 14, finalY);
        finalY += 4.5;
      }
      finalY += 3;
    }

    // 2. Pintar el título "Anomalías y observaciones:" de cada sistema siempre en página nueva
    finalY = await renderAnomaliasParaEquipos(equipos, finalY, true);
    
    return finalY + 5;
  };

  let tableStartY = 34;

  // Orden de sistemas en Actas: 1º EXTINTORES, 2º BOCAS DE INCENDIO (BIE), 3º HIDRANTES, 4º CASETAS, resto...
  const sistemasOrdenados = [...sistemas].sort((a, b) => {
    const getWeight = (s: any) => {
      const familyOrType = `${s.familia || ''} ${s.tipo || ''} ${s.nombre || ''} ${s.name || ''} ${s.descripcion || ''} ${s.categoria || ''} ${s.id || ''}`.toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      // 1º Extintores
      if (familyOrType.includes('EXTINTOR')) return 10;
      // 2º Bocas de Incendios (BIE)
      if (familyOrType.includes('BIE') || familyOrType.includes('BOCA')) return 20;
      // 3º Hidrantes (excluyendo casetas/dotación)
      if (familyOrType.includes('HIDRANTE') && !familyOrType.includes('CASETA') && !familyOrType.includes('DOTACION')) return 30;
      // 4º Casetas
      if (familyOrType.includes('CASETA') || familyOrType.includes('DOTACION')) return 40;
      if (familyOrType.includes('ARQUETA') || familyOrType.includes('ACOMETIDA')) return 45;
      // Después el resto
      if (familyOrType.includes('ABASTECIMIENTO') || familyOrType.includes('SALA DE BOMBAS')) return 50;
      if (familyOrType.includes('JOCKEY')) return 51;
      if (familyOrType.includes('ELECTRICA') || familyOrType.includes('ELECTROBOMBA')) return 52;
      if (familyOrType.includes('GASOIL') || familyOrType.includes('DIESEL') || familyOrType.includes('MOTOBOMBA')) return 53;
      if (familyOrType.includes('ROCIADOR') || familyOrType.includes('SPRINKLER')) return 60;
      if (familyOrType.includes('DETECCI') && !familyOrType.includes('MONOXIDO') && !familyOrType.includes('ASPIRACI')) return 70;
      if (familyOrType.includes('ASPIRACI') || familyOrType.includes('ASD')) return 71;
      if (familyOrType.includes('FUENTE') || (familyOrType.includes('ALIMENTA') && familyOrType.includes('AUXILIAR')) || familyOrType.includes('F.A.')) return 71.5;
      if (familyOrType.includes('MONOXIDO') || familyOrType.includes('(CO)')) return 72;
      if (familyOrType.includes('COCINA') || familyOrType.includes('CAMPANA')) return 80;
      if (familyOrType.includes('MANUAL') && familyOrType.includes('AGUA')) return 81.5;
      if ((familyOrType.includes('MONITOR') || familyOrType.includes('CANON') || familyOrType.includes('CAÑON')) && (familyOrType.includes('MONITOR') || familyOrType.includes('ESPUMA'))) return 81.6;
      if (familyOrType.includes('AGUA') || familyOrType.includes('ESPUMA')) return 81;
      if (familyOrType.includes('GAS') || familyOrType.includes('EXTINCION')) return 82;
      if (familyOrType.includes('ALUMBRADO') || familyOrType.includes('EMERGENCIA')) return 85;
      if (familyOrType.includes('SENALIZ') || familyOrType.includes('SEÑALIZ')) return 86;
      if (familyOrType.includes('PUERTA') || familyOrType.includes('CORTAFUEGO') || familyOrType.includes('RF')) return 90;
      return 100;
    };
    const wA = getWeight(a);
    const wB = getWeight(b);
    if (wA !== wB) return wA - wB;
    
    const nameA = (a.tipo || a.nombre || '').toUpperCase();
    const nameB = (b.tipo || b.nombre || '').toUpperCase();
    return nameA.localeCompare(nameB);
  });

  // Renderizar cada sistema en una página separada
  for (let index = 0; index < sistemasOrdenados.length; index++) {
    const sist = sistemasOrdenados[index];
    const equiposSistema = equiposTodos.filter(eq => eq.sistemaId === sist.id);
    if (equiposSistema.length === 0) continue;

    let nombreSistema = sist.nombre || sist.familia || sist.tipo || 'Sistema';
    const sistNormMonox = nombreSistema.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    if ((sistNormMonox.includes('monoxido') || sistNormMonox.includes('monox')) && !nombreSistema.toUpperCase().includes('(CO)')) {
      nombreSistema = `${nombreSistema} (CO)`;
    }
    const esBie = nombreSistema.toUpperCase().includes('BIE') || nombreSistema.toUpperCase().includes('BOCA');
    
    // Buscar si hay una imagen personalizada guardada en localStorage o en el sistema
    let customIconUrl: string | null = sist.imagenUrl || sist.imagen || null;
    if (!customIconUrl && categoriasSistema && categoriasSistema.length > 0) {
      try {
        const normalizarParaIcono = (nombre: string) => {
          return (nombre || '')
            .toLowerCase()
            .trim()
            .replace(/[áàäâ]/g, 'a')
            .replace(/[éèëê]/g, 'e')
            .replace(/[íìïî]/g, 'i')
            .replace(/[óòöô]/g, 'o')
            .replace(/[úùüû]/g, 'u')
            .replace(/ñ/g, 'n');
        };

        const coincidenSistemas = (nombreA: string, nombreB: string) => {
          const a = normalizarParaIcono(nombreA);
          const b = normalizarParaIcono(nombreB);
          if (a === b) return true;
          // Reglas específicas por tipo de sistema (orden importante: más específicas primero)
          const isMonoxA = a.includes('monoxido') || a.includes('monox') || a.includes('(co)');
          const isMonoxB = b.includes('monoxido') || b.includes('monox') || b.includes('(co)');
          if (isMonoxA || isMonoxB) {
            return isMonoxA && isMonoxB;
          }
          const isAspiracionA = a.includes('aspiraci') || a.includes('aspirac') || a.includes('asd');
          const isAspiracionB = b.includes('aspiraci') || b.includes('aspirac') || b.includes('asd');
          if (isAspiracionA || isAspiracionB) {
            return isAspiracionA && isAspiracionB;
          }
          const isCocinaA = a.includes('cocina') || a.includes('campana');
          const isCocinaB = b.includes('cocina') || b.includes('campana');
          if (isCocinaA || isCocinaB) {
            return isCocinaA && isCocinaB;
          }
          const isCanonMonitorA = (a.includes('canon') || a.includes('cañon') || a.includes('cañón') || a.includes('monitor')) && (a.includes('monitor') || a.includes('espuma'));
          const isCanonMonitorB = (b.includes('canon') || b.includes('cañon') || b.includes('cañón') || b.includes('monitor')) && (b.includes('monitor') || b.includes('espuma'));
          if (isCanonMonitorA || isCanonMonitorB) {
            return isCanonMonitorA && isCanonMonitorB;
          }
          const isArquetaA = a.includes('arqueta') || a.includes('acometida');
          const isArquetaB = b.includes('arqueta') || b.includes('acometida');
          if (isArquetaA || isArquetaB) {
            return isArquetaA && isArquetaB;
          }
          const isManualAguaA = a.includes('manual') && a.includes('agua');
          const isManualAguaB = b.includes('manual') && b.includes('agua');
          if (isManualAguaA || isManualAguaB) {
            return isManualAguaA && isManualAguaB;
          }
          const isEspumaA = a.includes('espuma') && !isCanonMonitorA;
          const isEspumaB = b.includes('espuma') && !isCanonMonitorB;
          if (isEspumaA || isEspumaB) {
            return isEspumaA && isEspumaB;
          }
          const isAguaA = a.includes('agua') && !isEspumaA && !isManualAguaA && !isCanonMonitorA;
          const isAguaB = b.includes('agua') && !isEspumaB && !isManualAguaB && !isCanonMonitorB;
          if (isAguaA || isAguaB) {
            return isAguaA && isAguaB;
          }
          const isGasA = (a.includes('gas') || (a.includes('extinci') && !a.includes('extintor'))) && !isCocinaA && !isEspumaA && !isAguaA && !isManualAguaA && !isCanonMonitorA;
          const isGasB = (b.includes('gas') || (b.includes('extinci') && !b.includes('extintor'))) && !isCocinaB && !isEspumaB && !isAguaB && !isManualAguaB && !isCanonMonitorB;
          if (isGasA || isGasB) {
            return isGasA && isGasB;
          }
          if (a.includes('rociador') && b.includes('rociador')) return true;
          if (a.includes('deteccion') && b.includes('deteccion')) return true;
          if (a.includes('extintor') && b.includes('extintor')) return true;
          if (a.includes('senaliz') && b.includes('senaliz')) return true;
          if ((a.includes('bie') || a.includes('boca de incendio') || a.includes('boca de equipamiento')) && 
              (b.includes('bie') || b.includes('boca de incendio') || b.includes('boca de equipamiento'))) return true;
          // Coincidencia por substring solo si el nombre de categoría tiene suficiente longitud (>=5 chars)
          // para evitar falsos positivos con nombres cortos como "BIE", "RED", etc.
          if (b.length >= 5 && a.includes(b)) return true;
          if (a.length >= 5 && b.includes(a)) return true;
          const stopWords = ['incendio', 'incendios', 'sistema', 'sistemas', 'proteccion', 'equipo', 'equipos', 'automatica', 'automatico', 'manual', 'manuales', 'red', 'puesto', 'control', 'bomba', 'bombas', 'grupo', 'grupos', 'sala', 'salas'];
          const palabrasA = a.split(/\s+/).filter(w => w.length > 4 && !stopWords.includes(w));
          const palabrasB = b.split(/\s+/).filter(w => w.length > 4 && !stopWords.includes(w));
          return palabrasA.length > 0 && palabrasB.length > 0 && palabrasA.some(wa => palabrasB.some(wb => wa === wb));
        };

        const cat = categoriasSistema.find((c: any) => coincidenSistemas(c.nombre, nombreSistema));
        if (cat && cat.imagenUrl) {
          customIconUrl = cat.imagenUrl;
        }
      } catch (err) {
        console.error("Error matching custom system image:", err);
      }
    }

    let icono = esBie ? biesBase64 : extintorBase64;
    if (customIconUrl) {
      try {
        const base64Icon = await fetchImageToBase64(customIconUrl);
        if (base64Icon && base64Icon.startsWith('data:')) {
          const { base64: iconoOpt } = await optimizarImagenParaPDF(base64Icon, 800, 0.75);
          icono = await removeWhiteBackground(iconoOpt);
        }
      } catch (err) {
        console.error("Error loading custom system icon to base64:", err);
      }
    }

    // Cada sistema se renderiza en una página nueva dedicada (empezando en pág. 3 tras el índice)
    doc.addPage();
    const newPageNum = (doc.internal as any).getNumberOfPages();
    drawnTablePages.add(newPageNum);
    drawTableHeader(newPageNum);
    tableStartY = 34;

    const esRociadoresPuestos = esSistemaRociadoresPuestosPDF(nombreSistema, sist.tipo, sist.familia);
    let equiposCount = equiposSistema.length;
    if (esRociadoresPuestos) {
      const recuento = contarEquiposInventarioPuestosPDF(equiposSistema);
      if (recuento > 0) {
        equiposCount = recuento;
      }
    }

    systemStartPages.push({
      id: sist.id,
      nombre: nombreSistema,
      equiposCount: equiposCount,
      pageNumber: newPageNum
    });

    tableStartY = await renderSection(nombreSistema.toUpperCase(), equiposSistema, esBie, tableStartY, icono, sist.id);
  }

  // ============ SIGNATURE PAGE (PÁGINA FINAL DEDICADA) ============
  doc.addPage();
  const sigPageNum = (doc.internal as any).getNumberOfPages();
  doc.setPage(sigPageNum);

  // Dibujar cabecera estándar en la página de firmas
  drawTableHeader(sigPageNum);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.setTextColor(0, 0, 0);
  doc.text('FIRMAS', pageWidth / 2, 34, { align: 'center' });

  // Información del acta
  let sigY = 44;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(0, 0, 0);

  const fechaHora = fechaRevisionDoc;

  const infoFields: [string, string][] = [
    ['Cliente:', cliente?.nombre || 'No especificado'],
    ['Centro:', centro?.nombre || 'No especificado'],
    ['N.º de mantenimiento:', numeroMantenimiento || 'No especificado'],
    ['Fecha de revisión:', fechaHora],
    ['Técnico actuante:', tecnicoNombre || 'No asignado'],
    ['Firmante del cliente:', nombreFirmante || 'No especificado'],
  ];

  const col1X = 20;
  const col2X = pageWidth / 2 + 10;

  infoFields.forEach(([label, value], index) => {
    const colX = index < 3 ? col1X : col2X;
    const rowY = sigY + (index % 3) * 8;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.text(label, colX, rowY);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.text(value, colX + 42, rowY);
  });

  // Subir línea separadora 10 puntos (sigY += 22 en lugar de 32)
  sigY += 22;

  // Línea separadora
  doc.setDrawColor(180, 180, 180);
  doc.setLineWidth(0.3);
  doc.line(10, sigY, pageWidth - 10, sigY);
  // Subir observaciones pegado a la línea gris (sigY += 5 en lugar de 12)
  sigY += 5;

  // Observaciones del técnico
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(0, 0, 0);
  doc.text('OBSERVACIONES DEL TÉCNICO', 20, sigY);
  sigY += 6;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(0, 82, 204);
  const obsTexto = (centro?.comentariosTecnico || observacionesTecnico || centro?.observaciones || 'Sin observaciones adicionales por parte del técnico actuante.');
  const lines = doc.splitTextToSize(obsTexto, pageWidth - 40);
  doc.text(lines, 20, sigY);
  sigY += (lines.length * 4) + 6;

  sigY += 10;

  // Título de la sección de firmas
  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.5);
  doc.line(10, sigY, pageWidth - 10, sigY);
  sigY += 10;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(0, 0, 0);
  doc.text('FIRMAS DE CONFORMIDAD', pageWidth / 2, sigY, { align: 'center' });
  sigY += 6;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(80, 80, 80);
  doc.text('Los abajo firmantes certifican la conformidad con el mantenimiento realizado y los resultados reflejados en la presente acta.',
    pageWidth / 2, sigY, { align: 'center' });
  sigY += 16;

  // Bloques de firma (3 columnas) sin cuadros coloreados
  const blockW = 75;
  const gap = 20;
  const totalBlocksWidth = blockW * 3 + gap * 2;
  const startBlocksX = (pageWidth - totalBlocksWidth) / 2;

  // Subir la sección de firmas 10 puntos adicionales (sigY -= 15)
  sigY -= 15;

  for (let i = 0; i < 3; i++) {
    const bx = startBlocksX + i * (blockW + gap);
    const by = sigY;

    // Título del bloque (Cargo)
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(80, 80, 80);
    const titles = ['TÉCNICO TITULADO', 'TÉCNICO HABILITADO', 'CLIENTE / TITULAR'];
    doc.text(titles[i], bx + blockW / 2, by + 8, { align: 'center' });

    // Imagen de firma si existe
    if (i === 2 && firmaCliente) {
      try {
        await dibujarFirmaAjustada(doc, firmaCliente, bx + 11, by + 10, blockW - 22, 16);
      } catch (_e) { }
    }
    if (i === 1 && firmaTecnico) {
      try {
        await dibujarFirmaAjustada(doc, firmaTecnico, bx + 11, by + 10, blockW - 22, 16);
      } catch (_e) { }
    }
    if (i === 0 && firmaIngenieroBase64) {
      try {
        await dibujarFirmaAjustada(doc, firmaIngenieroBase64, bx + 11, by + 10, blockW - 22, 16);
      } catch (_e) { }
    }

    // Nombre del firmante debajo de la firma
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(40, 40, 40);
    const nombreIngenieroCompleto = (empData?.ingenieroNombre && empData?.ingenieroApellidos) 
      ? `${empData.ingenieroNombre} ${empData.ingenieroApellidos}`
      : (empData?.tecnicoTitulado || 'Técnico Titulado');

    const names = [
      nombreIngenieroCompleto,
      (tecnicoNombre || 'Técnico Habilitado'),
      (nombreFirmante || 'Cliente / Titular')
    ];
    doc.text(names[i], bx + blockW / 2, by + 36, { align: 'center' });

    // Cargo / cualificación
    doc.setFont("helvetica", "normal");
    doc.setFontSize(6.5);
    doc.setTextColor(100, 100, 100);
    const cargoIngeniero = empData?.ingenieroColegiado
      ? `Ingeniero Industrial N.º ${empData.ingenieroColegiado}`
      : (empData?.numTecnicoTitulado ? `Ingeniero Industrial N.º ${empData.numTecnicoTitulado}` : 'Ingeniero Industrial');
      
    const cargos = [
      cargoIngeniero,
      'Técnico Habilitado',
      'Titular / Responsable del centro'
    ];
    doc.text(cargos[i], bx + blockW / 2, by + 40, { align: 'center' });
  }

  sigY += 55;

  // ============ DIBUJAR ÍNDICE EN PÁGINA 2 Y MARCADORES LATERALES ============
  const drawIndicePage = () => {
    const originalPage = (doc.internal as any).getCurrentPageInfo().pageNumber;
    doc.setPage(2);
    drawTableHeader(2);

    // Título de la sección Índice
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.setTextColor(128, 0, 32); // Borgoña corporativo
    doc.text('ÍNDICE DE SISTEMAS Y SECCIONES', 14, 35);

    doc.setFont("helvetica", "italic");
    doc.setFontSize(8.2);
    doc.setTextColor(100, 100, 100);
    doc.text('Haga clic en cualquiera de los sistemas o apartados para navegar directamente a su sección correspondiente.', 14, 40.5);

    // Línea divisoria decorativa doble
    doc.setDrawColor(128, 0, 32);
    doc.setLineWidth(0.5);
    doc.line(14, 43, pageWidth - 14, 43);
    doc.setLineWidth(0.2);
    doc.line(14, 44.5, pageWidth - 14, 44.5);

    // Lista de elementos a mostrar en el índice
    const itemsIndice = [
      ...systemStartPages.map((item, idx) => ({
        tipo: 'sistema' as const,
        num: idx + 1,
        titulo: item.nombre,
        subtitulo: `${item.equiposCount} ${item.equiposCount === 1 ? 'equipo revisado' : 'equipos revisados'}`,
        pageNumber: item.pageNumber
      })),
      {
        tipo: 'firmas' as const,
        num: systemStartPages.length + 1,
        titulo: 'FIRMAS Y CONFORMIDAD TÉCNICA',
        subtitulo: 'Acreditación y firmas del cliente y técnico',
        pageNumber: sigPageNum
      }
    ];

    const totalItems = itemsIndice.length;
    const startY = 48.5;
    const availableHeight = 145; // De 48.5 mm a 193.5 mm

    const renderCard = (
      it: { tipo: string; num: number; titulo: string; subtitulo: string; pageNumber: number },
      x: number,
      y: number,
      w: number,
      h: number
    ) => {
      const isFirmas = it.tipo === 'firmas';
      
      // Fondo de la tarjeta con borde sutil
      if (isFirmas) {
        doc.setFillColor(254, 249, 235); // Ámbar suave para firmas
        doc.setDrawColor(245, 158, 11);
      } else {
        doc.setFillColor(248, 250, 252); // Gris perla pizarra
        doc.setDrawColor(226, 232, 240);
      }
      doc.setLineWidth(0.3);
      doc.roundedRect(x, y, w, h, 1.8, 1.8, 'FD');

      // Círculo del número de sección
      const badgeR = Math.min(3.8, (h - 2.5) / 2);
      const badgeX = x + 3.5 + badgeR;
      const badgeY = y + h / 2;

      if (isFirmas) {
        doc.setFillColor(217, 119, 6);
      } else {
        doc.setFillColor(128, 0, 32);
      }
      doc.circle(badgeX, badgeY, badgeR, 'F');

      doc.setFont("helvetica", "bold");
      doc.setFontSize(badgeR >= 3.5 ? 7.2 : 6.5);
      doc.setTextColor(255, 255, 255);
      doc.text(String(it.num), badgeX, badgeY + 1.0, { align: 'center' });

      // Título del sistema
      const textX = x + 3.5 + badgeR * 2 + 3.5;
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.2);
      if (isFirmas) {
        doc.setTextColor(146, 64, 14);
      } else {
        doc.setTextColor(30, 41, 59);
      }

      let tituloText = it.titulo.toUpperCase();
      const maxTitleW = w - 46 - (textX - x);
      if (doc.getTextWidth(tituloText) > maxTitleW) {
        while (doc.getTextWidth(tituloText + '...') > maxTitleW && tituloText.length > 3) {
          tituloText = tituloText.slice(0, -1);
        }
        tituloText += '...';
      }

      const titleY = h > 10 ? y + (h / 2) - 1.2 : y + (h / 2) + 1.0;
      doc.text(tituloText, textX, titleY);

      // Subtítulo
      if (h > 10) {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(6.8);
        doc.setTextColor(100, 116, 139);
        doc.text(it.subtitulo, textX, y + (h / 2) + 2.8);
      }

      // Pastilla del número de página (Pág. X)
      const pillW = 16;
      const pillH = Math.min(6, h - 3.5);
      const pillX = x + w - pillW - 3.5;
      const pillY = y + (h - pillH) / 2;

      if (isFirmas) {
        doc.setFillColor(254, 240, 138);
        doc.setDrawColor(202, 138, 4);
      } else {
        doc.setFillColor(241, 245, 249);
        doc.setDrawColor(203, 213, 225);
      }
      doc.setLineWidth(0.2);
      doc.roundedRect(pillX, pillY, pillW, pillH, 1, 1, 'FD');

      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.0);
      if (isFirmas) {
        doc.setTextColor(180, 83, 9);
      } else {
        doc.setTextColor(128, 0, 32);
      }
      doc.text(`Pág. ${it.pageNumber}`, pillX + pillW / 2, pillY + pillH / 2 + 1.0, { align: 'center' });

      // Enlace clicable en todo el área de la tarjeta hacia la página de destino
      try {
        doc.link(x, y, w, h, { pageNumber: it.pageNumber });
      } catch (eLink) {
        console.warn("Error adding link annotation to PDF card:", eLink);
      }
    };

    if (totalItems <= 5) {
      // 1 columna ancha centrada
      const colW = 240;
      const colX = (pageWidth - colW) / 2;
      const itemH = Math.min(13.5, Math.max(10, Math.floor((availableHeight - (totalItems - 1) * 3) / totalItems)));
      const gap = 3;

      itemsIndice.forEach((it, i) => {
        const itemY = startY + i * (itemH + gap);
        renderCard(it, colX, itemY, colW, itemH);
      });
    } else {
      // 2 columnas
      const colW = 129;
      const gapX = 11;
      const col1X = 14;
      const col2X = 14 + colW + gapX;

      const itemsPerCol = Math.ceil(totalItems / 2);
      const itemH = Math.min(12, Math.max(8.5, Math.floor((availableHeight - (itemsPerCol - 1) * 2) / itemsPerCol)));
      const gapY = Math.min(2.5, Math.max(1.5, (availableHeight - itemH * itemsPerCol) / Math.max(itemsPerCol - 1, 1)));

      itemsIndice.forEach((it, i) => {
        const col = i < itemsPerCol ? 0 : 1;
        const row = i < itemsPerCol ? i : i - itemsPerCol;
        const x = col === 0 ? col1X : col2X;
        const y = startY + row * (itemH + gapY);
        renderCard(it, x, y, colW, itemH);
      });
    }

    // Marcadores laterales de navegación directa (PDF Outlines / Bookmarks)
    try {
      if (doc.outline && typeof doc.outline.add === 'function') {
        doc.outline.add(null, '1. Portada y Datos Generales', { pageNumber: 1 });
        doc.outline.add(null, '2. Índice de Sistemas', { pageNumber: 2 });
        systemStartPages.forEach((item, idx) => {
          doc.outline.add(null, `${idx + 3}. ${item.nombre} (${item.equiposCount} eq.)`, { pageNumber: item.pageNumber });
        });
        doc.outline.add(null, `${systemStartPages.length + 3}. Firmas y Conformidad`, { pageNumber: sigPageNum });
      }
    } catch (errOutline) {
      console.error("Error setting outline/bookmarks in PDF:", errOutline);
    }

    doc.setPage(originalPage);
  };

  try {
    drawIndicePage();
  } catch (errIndice) {
    console.error("Error drawing index page in PDF:", errIndice);
  }

  // Footer en todas las páginas
  const totalPages = (doc.internal as any).getNumberOfPages();
  const footerDate = fechaRevisionDoc;
  const footerCentro = centro?.nombre || '';

  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.setTextColor(160, 160, 160);
    const text = `${footerDate} - Centro: ${footerCentro} - (página ${i} de ${totalPages})`;
    const textWidth = doc.getTextWidth(text);
    doc.text(text, (pageWidth - textWidth) / 2, 200);
  }

  if (!noSave) doc.save(`Acta_Revision_${centro?.nombre || 'Centro'}_${fechaRevisionISO}.pdf`);
  return doc;
};

/** 
 * Versión para visualizar el PDF del Acta en el navegador sin descargar
 */
export const generarActaExtintoresPDFView = async (
  cliente: Record<string, any>,
  centro: Record<string, any>,
  sistemas: Record<string, any>[],
  equiposTodos: Record<string, any>[],
  numeroMantenimiento?: string,
  tecnicoNombre?: string,
  anomalyTextColor: [number, number, number] = [200, 0, 0],
  firmaCliente?: string,
  firmaTecnico?: string,
  nombreFirmante?: string,
  checklistItemsPorSistema?: Record<string, any[]>,
  empresa?: Record<string, any>,
  observacionesTecnico?: string
): Promise<string> => {
  const doc = await generarActaExtintoresPDF(
    cliente,
    centro,
    sistemas,
    equiposTodos,
    numeroMantenimiento,
    tecnicoNombre,
    anomalyTextColor,
    firmaCliente,
    firmaTecnico,
    nombreFirmante,
    checklistItemsPorSistema,
    empresa,
    true,
    observacionesTecnico
  );
  return doc.output('bloburl').toString();
};

// ============ ALBARÁN ============
export const generarAlbaranPDF = async (
  cliente: Record<string, any>,
  centro: Record<string, any>,
  equiposTodos: Record<string, any>[],
  numeroMantenimiento?: string,
  tecnicoNombre?: string,
  firmaCliente?: string,
  firmaTecnico?: string,
  nombreFirmante?: string,
  items?: { cantidad: number; concepto: string; descripcion: string; precioUnidad: number; descuento?: number; subtotal: number }[],
  empresa?: Record<string, any>,
  noSave?: boolean,
  titulo?: string,
  periodicidad?: string,
  sistemas?: Record<string, any>[],
  numeroPedido?: string,
  fechaCreacion?: string,
  sinValorar?: boolean
) => {
  const doc = new jsPDF('p', 'mm', 'a4');
  const pageWidth = doc.internal.pageSize.getWidth();

  // Determinar si es un albarán sin valorar (Albarán de Trabajo / Revisión)
  const esSinValorar = Boolean(
    sinValorar ||
    (titulo && titulo.toLowerCase().includes('trabajo')) ||
    (titulo && titulo.toLowerCase().includes('revisión') && !titulo.toLowerCase().includes('facturar') && items && items.length > 0 && items.every(i => !i.precioUnidad && !i.subtotal))
  );

  // Datos de empresa: usar la empresa pasada como parámetro, o cargar de localStorage
  const empData = normalizarDatosEmpresa(empresa, centro?.empresaId);

  // ── CABECERA: Logo + Datos empresa ──
  let headerY = 12;

  // Logo a la derecha - cargar desde URL si es necesario
  try {
    const logoRaw = await fetchImageToBase64(empData?.logoUrl);
    if (logoRaw) {
      const { base64: logoData, format } = await optimizarImagenParaPDF(logoRaw, 800, 0.75);
      const logoProps = doc.getImageProperties(logoData);
      const maxLogoWidth = 55;
      const maxLogoHeight = 18;
      const logoRatio = logoProps.width / logoProps.height;
      const logoWidth = Math.min(maxLogoWidth, maxLogoHeight * logoRatio);
      const logoHeight = logoWidth / logoRatio;
      doc.addImage(logoData, format, pageWidth - 10 - logoWidth, headerY, logoWidth, logoHeight);
    }
  } catch (_e) { }

  // Título del documento
  const tituloDocPrincipal = esSinValorar
    ? 'ALBARÁN DE TRABAJO'
    : (titulo && titulo.toLowerCase().includes('facturar') ? 'ALBARÁN PARA FACTURAR' : 'ALBARÁN DE TRABAJO');

  doc.setFontSize(18);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(40, 40, 40);
  doc.text(tituloDocPrincipal, pageWidth - 14, headerY + 35.5, { align: 'right' });

  // Mostrar el título del albarán si existe (sin etiquetas "(SIN VALORAR)" o "(VALORADO)")
  let rightSideY = headerY + 42;
  const tituloLimpio = (titulo || '').replace(/\s*\((?:SIN\s+VALORAR|VALORADO)\)\s*/gi, ' ').trim();
  if (tituloLimpio) {
    doc.setFontSize(9);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(100, 100, 100);
    doc.text(`${tituloLimpio}`, pageWidth - 14, rightSideY, { align: 'right' });
    rightSideY += 5.5;
  }

  // Mostrar el número de pedido si existe
  if (numeroPedido) {
    doc.setFontSize(9);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(100, 100, 100);
    doc.text(`N. Pedido: ${numeroPedido}`, pageWidth - 14, rightSideY, { align: 'right' });
  }

  doc.setFontSize(10);
  doc.setTextColor(0, 0, 0);

  doc.setFont("helvetica", "normal");
  doc.text('Referencia: ', 14, headerY + 8);
  doc.setFont("helvetica", "bold");
  doc.text(numeroMantenimiento || 'S/R', 14 + doc.getTextWidth('Referencia: '), headerY + 8);

  doc.setFont("helvetica", "normal");
  doc.text('Fecha: ', 14, headerY + 14);
  doc.setFont("helvetica", "bold");
  const { fechaStr: fechaRevisionDocAlb } = obtenerUltimaFechaRevision(equiposTodos, undefined, fechaCreacion);
  const dateStr = fechaRevisionDocAlb;
  doc.text(dateStr, 14 + doc.getTextWidth('Fecha: '), headerY + 14);

  doc.setFont("helvetica", "normal");
  doc.text('Técnico: ', 14, headerY + 20);
  doc.setFont("helvetica", "bold");
  doc.text(tecnicoNombre || 'N/A', 14 + doc.getTextWidth('Técnico: '), headerY + 20);

  // Línea separadora
  doc.setDrawColor(200, 200, 200);
  doc.setLineWidth(0.3);
  doc.line(14, headerY + 26, pageWidth - 14, headerY + 26);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(0, 0, 0);
  doc.text('Datos del cliente:', 14, headerY + 32);
  doc.setFont("helvetica", "normal");
  doc.text(`${cliente?.nombre || 'Cliente'}`, 14, headerY + 37.5);

  doc.setFont("helvetica", "bold");
  doc.text('Datos del centro:', 14, headerY + 44.5);
  doc.setFont("helvetica", "normal");
  doc.text(`${centro?.nombre || 'Centro'}`, 14, headerY + 50);
  doc.text(`${centro?.direccion || ''}`, 14, headerY + 55.5);
  doc.text(`${[centro?.poblacion, centro?.provincia].filter(Boolean).join(', ')}`, 14, headerY + 61);

  // Si hay items del albarán, usarlos; si no, agrupar equipos por modelo
  let tableData: string[][];
  let subtotalTotal = 0;

  if (items && items.length > 0) {
    // Excluir cualquier línea de cuota trimestral/anual/mensual para que nunca aparezca en el albarán
    const esLineaCuotaGen = (it: any) => {
      const d = (it.descripcion || '').toLowerCase();
      const c = (it.concepto || '').toLowerCase();
      return d.includes('cuota') || c.includes('cuota') || d.includes('revisión sistemas') || d.includes('revision sistemas');
    };

    const getOrdenBombaAlbaran = (it: any): number | null => {
      const txt = `${it?.descripcion || ''} ${it?.concepto || ''} ${it?.nombre || ''} ${it?.tipo || ''} ${it?.familia || ''}`.toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      if (txt.includes('ABASTECIMIENTO') || txt.includes('SALA DE BOMBAS')) return 1;
      if (txt.includes('JOCKEY')) return 2;
      if (txt.includes('ELECTRICA') || txt.includes('ELECTROBOMBA')) return 3;
      if (txt.includes('DIESEL') || txt.includes('GASOIL') || txt.includes('MOTOBOMBA')) return 4;
      return null;
    };

    const itemsFiltrados = items.filter(item => !esLineaCuotaGen(item));
    const firstPumpIdx = itemsFiltrados.findIndex(it => getOrdenBombaAlbaran(it) !== null);
    let itemsLimpios = itemsFiltrados;
    if (firstPumpIdx !== -1) {
      const itemsBombas = itemsFiltrados
        .filter(it => getOrdenBombaAlbaran(it) !== null)
        .sort((a, b) => (getOrdenBombaAlbaran(a) || 99) - (getOrdenBombaAlbaran(b) || 99));
      const beforePump = itemsFiltrados.slice(0, firstPumpIdx);
      const afterPump = itemsFiltrados.slice(firstPumpIdx).filter(it => getOrdenBombaAlbaran(it) === null);
      itemsLimpios = [...beforePump, ...itemsBombas, ...afterPump];
    }

    tableData = itemsLimpios.map(item => {
      const desc = (item.descripcion || '').trim();
      const formattedDesc = desc ? (desc.charAt(0).toUpperCase() + desc.slice(1).toLowerCase()).replace(/\brf\b/gi, 'RF') : '';
      const dtoVal = Number((item as any).descuento) || 0;
      const dtoStr = dtoVal > 0 ? `${dtoVal}%` : '0%';
      return [
        String(item.cantidad),
        item.concepto || '',
        formattedDesc,
        formatM(item.precioUnidad),
        dtoStr,
        formatM(item.subtotal)
      ];
    });
    subtotalTotal = itemsLimpios.reduce((acc, item) => acc + (item.subtotal || 0), 0);
  } else {
    const conteoPorSistema: Record<string, { cantidad: number, nombre: string }> = {};
    equiposTodos.forEach(eq => {
      const sistId = eq.sistemaId || 'sin-sistema';
      if (!conteoPorSistema[sistId]) {
        const sist = sistemas?.find(s => s.id === sistId);
        conteoPorSistema[sistId] = {
           cantidad: 0,
           nombre: sist?.nombre || sist?.tipo || sist?.familia || eq.nombre || eq.clase || 'Equipos varios'
        };
      }
      conteoPorSistema[sistId].cantidad += 1;
    });

    // Ajuste exclusivo para RED DE ROCIADORES Y PUESTO DE CONTROL en albarán
    sistemas?.forEach(sist => {
      const esRociadoresPuestos = esSistemaRociadoresPuestosPDF(sist.nombre, sist.tipo, sist.familia);
      if (esRociadoresPuestos) {
        const equiposSist = equiposTodos.filter(eq => eq.sistemaId === sist.id);
        if (equiposSist.length > 0) {
          const recuentoInventario = contarEquiposInventarioPuestosPDF(equiposSist);
          if (recuentoInventario > 0 && conteoPorSistema[sist.id]) {
            conteoPorSistema[sist.id].cantidad = recuentoInventario;
            conteoPorSistema[sist.id].nombre = 'Red de rociadores y puestos de control';
          }
        }
      }
    });

    const per = periodicidad || 'Revisión';
    const conceptoStr = per.toLowerCase().includes('revisión') || per.toLowerCase().includes('revision') ? per : `Revisión ${per}`;

    const getOrdenBombaSistema = (nombre: string): number | null => {
      const u = (nombre || '').toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      if (u.includes('ABASTECIMIENTO') || u.includes('SALA DE BOMBAS')) return 1;
      if (u.includes('JOCKEY')) return 2;
      if (u.includes('ELECTRICA') || u.includes('ELECTROBOMBA')) return 3;
      if (u.includes('DIESEL') || u.includes('GASOIL') || u.includes('MOTOBOMBA')) return 4;
      return null;
    };

    const rawSistemasAlb = Object.values(conteoPorSistema);
    const firstPumpAlbIdx = rawSistemasAlb.findIndex(sys => getOrdenBombaSistema(sys.nombre) !== null);
    let sistemasOrdenadosAlb = rawSistemasAlb;
    if (firstPumpAlbIdx !== -1) {
      const listBombasAlb = rawSistemasAlb
        .filter(sys => getOrdenBombaSistema(sys.nombre) !== null)
        .sort((a, b) => (getOrdenBombaSistema(a.nombre) || 99) - (getOrdenBombaSistema(b.nombre) || 99));
      const beforeAlb = rawSistemasAlb.slice(0, firstPumpAlbIdx);
      const afterAlb = rawSistemasAlb.slice(firstPumpAlbIdx).filter(sys => getOrdenBombaSistema(sys.nombre) === null);
      sistemasOrdenadosAlb = [...beforeAlb, ...listBombasAlb, ...afterAlb];
    }

    tableData = sistemasOrdenadosAlb.map((sys) => {
      const desc = (sys.nombre || '').trim();
      const sNorm = desc.toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      const isRociador = sNorm.includes('ROCIADOR') || sNorm.includes('SPRINKLER') || (sNorm.includes('PUESTO') && sNorm.includes('CONTROL'));
      let formattedDesc = isRociador
        ? 'Red de rociadores y puestos de control'
        : (desc ? desc.charAt(0).toUpperCase() + desc.slice(1).toLowerCase() : '');
      formattedDesc = formattedDesc.replace(/\brf\b/gi, 'RF');
      return [
        `${sys.cantidad} und.`,
        conceptoStr,
        formattedDesc,
        '',
        '',
        ''
      ];
    });
    subtotalTotal = equiposTodos.reduce((acc, eq) => acc + (parseFloat(eq.precioUnidad || eq.precio || 0) || 0), 0);
  }

  const ivaPorc = 21;
  const ivaImporte = subtotalTotal * ivaPorc / 100;
  const totalConIva = subtotalTotal + ivaImporte;
  const totalRows = tableData.length;

  let tableHead: string[][];
  let tableBodyToDraw: any[][];
  let dynamicColumnStyles: Record<number, any>;

  if (esSinValorar) {
    tableHead = [['Cant.', 'Concepto', 'Descripción']];
    tableBodyToDraw = tableData.map(row => [row[0] || '', row[1] || '', row[2] || '']);
    dynamicColumnStyles = {
      0: { halign: 'center', cellWidth: 24 },
      1: { cellWidth: 54 },
      2: { cellWidth: 'auto' }
    };
  } else {
    tableHead = [['Cant.', 'Concepto', 'Descripción', 'Precio ud.', 'Dto. %', 'Subtotal']];
    tableBodyToDraw = [
      ...tableData,
      ['', '', '', { content: 'Total:', colSpan: 2, styles: { halign: 'right' } }, formatM(subtotalTotal)],
      ['', '', '', { content: `IVA (${ivaPorc}%):`, colSpan: 2, styles: { halign: 'right' } }, formatM(ivaImporte)],
      ['', '', '', { content: 'Total + IVA:', colSpan: 2, styles: { halign: 'right' } }, formatM(totalConIva)],
    ];
    dynamicColumnStyles = {
      0: { halign: 'center', cellWidth: 18 },
      1: { cellWidth: 38 },
      2: { cellWidth: 'auto' },
      3: { halign: 'right', cellWidth: 22 },
      4: { halign: 'center', cellWidth: 16 },
      5: { halign: 'right', cellWidth: 22 }
    };
  }

  autoTable(doc, {
    startY: headerY + 65,
    head: tableHead,
    body: tableBodyToDraw,
    theme: 'grid',
    headStyles: { fillColor: [128, 0, 32], halign: 'center', lineColor: [255, 255, 255], lineWidth: 0.3 },
    bodyStyles: { lineColor: [255, 255, 255], lineWidth: 0.3 },
    columnStyles: dynamicColumnStyles,
    didParseCell: (data: any) => {
      if (!esSinValorar && data.section === 'body' && data.row.index >= totalRows) {
        data.cell.styles.fillColor = [255, 255, 255];
        data.cell.styles.fontStyle = 'bold';
      }
    },
    didDrawCell: (data: any) => {
      if (!esSinValorar && data.section === 'body' && data.row.index === totalRows) {
        doc.setDrawColor(180, 180, 180);
        doc.setLineWidth(0.4);
        doc.line(data.cell.x, data.cell.y, data.cell.x + data.cell.width, data.cell.y);
      }
    }
  });

  const finalY = (doc as any).lastAutoTable.finalY + 20;
  
  doc.setFontSize(8);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(60, 60, 60);

  // Firma del Técnico
  doc.text('Firma del Técnico:', 14, finalY);
  doc.setDrawColor(220, 220, 220);
  doc.setLineWidth(0.2);
  doc.roundedRect(14, finalY + 3, 56, 30, 2, 2);
  if (firmaTecnico) {
    await dibujarFirmaAjustada(doc, firmaTecnico, 15, finalY + 4, 54, 28);
  }
  doc.text(`Nombre: ${tecnicoNombre || 'N/A'}`, 14, finalY + 37);

  // Conformidad Cliente
  doc.text('Conformidad del Cliente:', 80, finalY);
  doc.setDrawColor(220, 220, 220);
  doc.setLineWidth(0.2);
  doc.roundedRect(80, finalY + 3, 56, 30, 2, 2);
  if (firmaCliente) {
    await dibujarFirmaAjustada(doc, firmaCliente, 81, finalY + 4, 54, 28);
  }
  doc.text(`Nombre: ${nombreFirmante || 'N/A'}`, 80, finalY + 37);

  // ── PIE DE PÁGINA: Datos de la empresa (todas las páginas) ──
  const pageHeight = doc.internal.pageSize.getHeight();
  const totalPagesAlb = (doc.internal as any).getNumberOfPages();
  for (let i = 1; i <= totalPagesAlb; i++) {
    doc.setPage(i);
    // Línea separadora del pie
    doc.setDrawColor(200, 200, 200);
    doc.setLineWidth(0.2);
    doc.line(14, pageHeight - 18, pageWidth - 14, pageHeight - 18);
    // Línea 1: Nombre empresa en negrita + CIF + RASIC
    const rasic = empData?.rasic && empData.rasic !== '-' ? `  |  RASIC: ${empData.rasic}` : '';
    const cifText = empData?.cif && empData.cif !== '-' ? `CIF: ${empData.cif}` : '';
    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(60, 60, 60);
    const line1 = `${empData?.nombre || ''}`;
    doc.text(line1, 14, pageHeight - 13);
    // Nombre en negrita, luego CIF y RASIC sin negrita en la misma línea
    const nombreWidth = doc.getTextWidth(line1);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 100, 100);
    const cifRasic = `  ${cifText}${rasic}`;
    doc.text(cifRasic, 14 + nombreWidth, pageHeight - 13);
    // Línea 2: Dirección y teléfono
    const dirParts = [empData?.direccion, empData?.poblacion, empData?.provincia, empData?.cp].filter(p => p && p !== '-').join(', ');
    const telPart = empData?.telefono && empData.telefono !== '-' ? `  |  Tel: ${empData.telefono}` : '';
    doc.setFontSize(7);
    doc.text(`${dirParts}${telPart}`, 14, pageHeight - 8);
  }

  if (!noSave) doc.save(`${esSinValorar ? 'Albaran' : 'Albaran_valorado'}_${centro?.nombre || 'Centro'}_${numeroMantenimiento}.pdf`);
  return doc;
};

/**
 * Versión para visualizar el PDF del Albarán en el navegador sin descargar
 */
export const generarAlbaranPDFView = async (
  cliente: Record<string, any>,
  centro: Record<string, any>,
  equiposTodos: Record<string, any>[],
  numeroMantenimiento?: string,
  tecnicoNombre?: string,
  firmaCliente?: string,
  firmaTecnico?: string,
  nombreFirmante?: string,
  items?: { cantidad: number; concepto: string; descripcion: string; precioUnidad: number; descuento?: number; subtotal: number }[],
  empresa?: Record<string, any>,
  titulo?: string,
  periodicidad?: string,
  numeroPedido?: string,
  fechaCreacion?: string,
  sinValorar?: boolean
): Promise<string> => {
  const doc = await generarAlbaranPDF(cliente, centro, equiposTodos, numeroMantenimiento, tecnicoNombre, firmaCliente, firmaTecnico, nombreFirmante, items, empresa, true, titulo, periodicidad, undefined, numeroPedido, fechaCreacion, sinValorar);
  return doc.output('bloburl').toString();
};

// ============ CERTIFICADO ============
export const generarCertificadoPDF = async (
  cliente: Record<string, any>,
  centro: Record<string, any>,
  parte: Record<string, any>,
  tecnicoNombre?: string,
  estadoCertificado?: string,
  sistemas?: Record<string, any>[],
  equiposTodos?: Record<string, any>[],
  _firmaCliente?: string,
  _firmaTecnico?: string,
  _nombreFirmante?: string,
  noSave?: boolean,
  _empresa?: Record<string, any>
) => {
  const doc = new jsPDF('p', 'mm', 'a4');
  const pageWidth = doc.internal.pageSize.getWidth(); // 210 mm
  // Para Certificados Oficiales, la empresa mantenedora y logotipos son siempre de ABANFOC
  const abanfocEmp = cargaDatosEmpresa('ABANFOC S.L.') || cargaDatosEmpresa('ABANFOC') || cargaDatosEmpresa('abanfoc') || _empresa;
  const empData = normalizarDatosEmpresa(abanfocEmp || _empresa || 'ABANFOC S.L.');
  const margen = 14;

  const tipoCert = parte?.tipoCertificado || 'revision';
  const getTituloPorTipo = (t: string) => {
    if (parte?.tituloCertificado && parte.tituloCertificado.trim() !== '') {
      return parte.tituloCertificado.toUpperCase();
    }
    switch (t) {
      case 'instalacion': return 'CERTIFICADO DE INSTALACIÓN';
      case 'reparacion': return 'CERTIFICADO DE REPARACIÓN';
      case 'puesta_en_marcha': return 'CERTIFICADO DE PUESTA EN MARCHA';
      case 'obligacion_salarial': return 'CERTIFICADO DE OBLIGACIÓN SALARIAL';
      case 'generico': return 'CERTIFICADO OFICIAL';
      default: return 'CERTIFICADO DE REVISIÓN';
    }
  };
  const tituloHeader = getTituloPorTipo(tipoCert);
  const esInstalacion = tipoCert === 'instalacion' || 
    (typeof parte?.tipoCertificado === 'string' && parte.tipoCertificado.toLowerCase().includes('instalaci')) ||
    (typeof parte?.tituloCertificado === 'string' && parte.tituloCertificado.toLowerCase().includes('instalaci'));
  const subtituloHeader = parte?.subtitulo || `Instalaciones y sistemas de protección contra incendios - ${parte?.numeroMantenimiento || parte?.id || '—'}`;

  // ── CABECERA: TÍTULO CENTRADO (y = 18) ──
  let y = 18;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(40, 40, 40);
  doc.text(tituloHeader, pageWidth / 2, y + 3, { align: 'center' });

  // Subtítulo y Nº certificado en una línea
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 100, 100);
  doc.text(subtituloHeader, pageWidth / 2, y + 9, { align: 'center' });

  // Línea decorativa bajo la cabecera
  y += 13;
  doc.setDrawColor(128, 0, 32);
  doc.setLineWidth(0.8);
  doc.line(margen, y, pageWidth - margen, y);
  doc.setLineWidth(0.2);
  doc.line(margen, y + 1.5, pageWidth - margen, y + 1.5);
  y += 5;

  // ── FECHA DE EMISIÓN / REVISIÓN ──
  const formatearFechaCertificado = (val: any): string | null => {
    if (!val) return null;
    if (val instanceof Date && !isNaN(val.getTime())) {
      return `${String(val.getDate()).padStart(2, '0')}/${String(val.getMonth() + 1).padStart(2, '0')}/${val.getFullYear()}`;
    }
    if (typeof val !== 'string') return null;
    const s = val.trim();
    if (!s || s === '-' || s.toLowerCase() === 'n/a') return null;
    if (s.includes('T')) {
      const parsedIso = new Date(s);
      if (!isNaN(parsedIso.getTime()) && parsedIso.getFullYear() >= 2000) {
        return `${String(parsedIso.getDate()).padStart(2, '0')}/${String(parsedIso.getMonth() + 1).padStart(2, '0')}/${parsedIso.getFullYear()}`;
      }
    }
    const dmy = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
    if (dmy) return `${dmy[1].padStart(2, '0')}/${dmy[2].padStart(2, '0')}/${dmy[3]}`;
    const ymd = s.match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})/);
    if (ymd) return `${ymd[3].padStart(2, '0')}/${ymd[2].padStart(2, '0')}/${ymd[1]}`;
    const parsed = new Date(s);
    if (!isNaN(parsed.getTime()) && parsed.getFullYear() >= 2000) {
      return `${String(parsed.getDate()).padStart(2, '0')}/${String(parsed.getMonth() + 1).padStart(2, '0')}/${parsed.getFullYear()}`;
    }
    return null;
  };
  const fechaFirmaDirecta = formatearFechaCertificado(
    parte?.fechaFirmaCliente ||
    parte?.fechaFinalizacion ||
    (parte?.parteId ? parte?.fechaCreacion : undefined)
  );
  const { fechaStr: fechaRevisionFallback } = obtenerUltimaFechaRevision(equiposTodos, undefined, parte?.fechaCreacion || parte?.fecha || parte?.fechaRevision);
  const fechaRevisionDocCert = fechaFirmaDirecta || fechaRevisionFallback;

  // ── DATOS DE LA EMPRESA MANTENEDORA (título + línea + contenido sin cajetín) ──
  const empNombre = empData?.nombre || 'ABANFOC S.L.';
  const empCif = empData?.cif || '-';
  const empDir = empData?.direccion || '-';
  const empLocParts = [empData?.poblacion, empData?.provincia, empData?.cp].filter(p => p && p !== '-');
  const empLoc = empLocParts.length > 0 ? empLocParts.join(', ') : '-';
  const empTel = empData?.telefono || '-';
  const empMail = empData?.correo || empData?.email || '-';
  const empRasic = empData?.rasic || '-';

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(115, 115, 115);
  doc.text('EMPRESA MANTENEDORA', margen, y + 4);

  doc.setDrawColor(210, 210, 210);
  doc.setLineWidth(0.3);
  doc.line(margen, y + 5.8, pageWidth - margen, y + 5.8);

  const empLines = [
    { label: 'Empresa:', value: empNombre },
    { label: 'CIF:', value: empCif },
    { label: 'RASIC:', value: empRasic },
    { label: 'Dirección:', value: empDir },
    { label: 'Población:', value: empLoc },
    { label: 'Teléfono:', value: empTel },
    { label: 'Email:', value: empMail }
  ];

  // Calcular el ancho máximo de las etiquetas para alinearlas a la misma columna
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  const maxEmpLabelW = Math.max(...empLines.map(item => doc.getTextWidth(item.label)));

  let ey = y + 10;
  empLines.forEach(item => {
    // 1. Dibujar Label en Regular/Normal
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(80, 80, 80);
    doc.text(item.label, margen, ey);

    // 2. Dibujar Value en Bold alineado
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(40, 40, 40);
    doc.text(item.value, margen + maxEmpLabelW + 2, ey, { maxWidth: pageWidth - margen * 2 - 80 });

    ey += 4.3;
  });

  // Logo a la derecha (siempre logotipo oficial de Abanfoc)
  try {
    const logoUrl = empData?.logoUrl || _empresa?.logoUrl || '/logo.png';
    let logoRaw = await fetchImageToBase64(logoUrl);
    if (!logoRaw && logoUrl !== '/logo.png') {
      logoRaw = await fetchImageToBase64('/logo.png');
    }
    if (logoRaw) {
      const { base64: logoData, format } = await optimizarImagenParaPDF(logoRaw, 800, 0.75);
      const logoProps = doc.getImageProperties(logoData);
      const maxLogoWidth = 68;
      const maxLogoHeight = 14;
      const logoRatio = logoProps.width / logoProps.height;
      const logoWidth = Math.min(maxLogoWidth, maxLogoHeight * logoRatio);
      const logoHeight = logoWidth / logoRatio;
      doc.addImage(logoData, format, pageWidth - margen - logoWidth, y + 7.5, logoWidth, logoHeight);
    }
  } catch (e) { console.error("Error loading logo for Certificado PDF:", e); }

  // N.º Mantenimiento, Fecha de emisión y Técnico actuante debajo del logotipo
  const metaRightX = pageWidth - margen - 70;
  const metaLines: [string, string][] = [
    ['N.º de certificado:', parte?.numeroMantenimiento || 'No especificado'],
    ['Fecha de emisión:', fechaRevisionDocCert],
    ['Técnico actuante:', tecnicoNombre || 'No asignado'],
  ];
  metaLines.forEach(([label, value], idx) => {
    const my = y + 30 + idx * 4.2;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(80, 80, 80);
    doc.text(label, metaRightX, my);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(40, 40, 40);
    doc.text(value, metaRightX + 27, my, { maxWidth: 43 });
  });

  y += 42.5;

  // ── DATOS DE LA INSTALACIÓN (título + línea + contenido sin cajetín) ──
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(115, 115, 115);
  doc.text('DATOS DE LA INSTALACIÓN', margen, y + 4);

  doc.setDrawColor(210, 210, 210);
  doc.setLineWidth(0.3);
  doc.line(margen, y + 5.8, pageWidth - margen, y + 5.8);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(80, 80, 80);

  const colA = margen;
  const rowH = 4.3;

  const datosInstalacion: [string, string][] = [
    ['Cliente:', cliente?.nombre || 'No especificado'],
    ['Centro:', centro?.nombre || 'No especificado'],
    ['Dirección:', centro?.direccion || 'No especificada'],
    ['Población:', centro?.poblacion || 'No especificada'],
    ['Provincia:', centro?.provincia || 'No especificada'],
  ];

  datosInstalacion.forEach(([label, value], i) => {
    const isColA = true;
    const ry = y + 10 + i * rowH;
    
    // Etiqueta (pregunta) en fuente normal
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(80, 80, 80);
    doc.text(label, colA, ry);

    // Respuesta (valor) en negrita
    const offsetVal = isColA ? 20 : 28;
    const maxValW = pageWidth - margen * 2 - 22;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(40, 40, 40);
    doc.text(value, colA + offsetVal, ry, { maxWidth: maxValW });
  });

  y += 30.5;

  // ── SISTEMAS Y EQUIPOS REVISADOS ──
  if (sistemas && sistemas.length > 0 && equiposTodos && equiposTodos.length > 0) {
    const equiposPorSistema: Record<string, any[]> = {};
    equiposTodos.forEach(eq => {
      const sistId = eq.sistemaId || 'sin-sistema';
      if (!equiposPorSistema[sistId]) equiposPorSistema[sistId] = [];
      equiposPorSistema[sistId].push(eq);
    });

    interface SystemWithHeight {
      sistId: string;
      nombreSistema: string;
      conteoPorTipo: Record<string, number>;
      height: number;
    }

    const entries = Object.entries(equiposPorSistema);
    const systemsWithHeight: SystemWithHeight[] = entries.map(([sistId, eqs]) => {
      const sist = sistemas.find(s => s.id === sistId);
      const nombreSistema = (sist?.nombre || sist?.tipo || 'Sistema sin nombre').toUpperCase();

      // Recuento de equipos por sistema idéntico al Índice del Acta de Revisión
      let totalEquipos = eqs.length;
      const esRociadoresPuestosCert = esSistemaRociadoresPuestosPDF(nombreSistema, sist?.tipo, sist?.familia);
      if (esRociadoresPuestosCert) {
        const recuentoPuestos = contarEquiposInventarioPuestosPDF(eqs);
        if (recuentoPuestos > 0) {
          totalEquipos = recuentoPuestos;
        }
      }

      const subtituloEquipos = esInstalacion
        ? `${totalEquipos} ${totalEquipos === 1 ? 'equipo instalado' : 'equipos instalados'}`
        : `${totalEquipos} ${totalEquipos === 1 ? 'equipo revisado' : 'equipos revisados'}`;

      const conteoPorTipo: Record<string, number> = {
        [subtituloEquipos]: totalEquipos
      };

      const linesCount = 1;
      const height = 5 + linesCount * 4.5 + 2;

      return {
        sistId,
        nombreSistema,
        conteoPorTipo,
        height
      };
    });

    // Ordenar de forma estricta según Regla 8: Extintores -> BIEs -> Detección -> Resto
    const sistemasExtintores: SystemWithHeight[] = [];
    const sistemasBies: SystemWithHeight[] = [];
    const sistemasDeteccion: SystemWithHeight[] = [];
    const sistemasResto: SystemWithHeight[] = [];

    systemsWithHeight.forEach(s => {
      const nsUpper = s.nombreSistema.toUpperCase();
      if (nsUpper.includes('EXTINTOR')) {
        sistemasExtintores.push(s);
      } else if (nsUpper.includes('BIE') || nsUpper.includes('BOCA')) {
        sistemasBies.push(s);
      } else if (nsUpper.includes('DETEC') || nsUpper.includes('HUMO') || nsUpper.includes('ASPIRAC')) {
        sistemasDeteccion.push(s);
      } else {
        sistemasResto.push(s);
      }
    });

    sistemasResto.sort((a, b) => {
      const getRestoWeight = (name: string) => {
        const u = name.toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
        if (u.includes('HIDRANTE') && !u.includes('CASETA') && !u.includes('DOTACION')) return 30;
        if (u.includes('CASETA') || u.includes('DOTACION')) return 40;
        if (u.includes('ARQUETA') || u.includes('ACOMETIDA')) return 45;
        if (u.includes('ABASTECIMIENTO') || u.includes('SALA DE BOMBAS')) return 50;
        if (u.includes('JOCKEY')) return 51;
        if (u.includes('ELECTRICA') || u.includes('ELECTROBOMBA')) return 52;
        if (u.includes('GASOIL') || u.includes('DIESEL') || u.includes('MOTOBOMBA')) return 53;
        if (u.includes('ROCIADOR') || u.includes('SPRINKLER')) return 60;
        if (u.includes('COCINA') || u.includes('CAMPANA')) return 80;
        if (u.includes('AGUA') || u.includes('ESPUMA')) return 81;
        if (u.includes('GAS') || u.includes('EXTINCION')) return 82;
        if (u.includes('ALUMBRADO') || u.includes('EMERGENCIA')) return 85;
        if (u.includes('PUERTA') || u.includes('CORTAFUEGO') || u.includes('RF')) return 90;
        return 100;
      };
      return getRestoWeight(a.nombreSistema) - getRestoWeight(b.nombreSistema);
    });

    const ordenSistemas = [...sistemasExtintores, ...sistemasBies, ...sistemasDeteccion, ...sistemasResto];

    // Distribución y balanceo inteligente en 2 columnas:
    // Permite que la tarjeta nunca quede descompensada ni empuje las firmas hacia abajo.
    interface ColumnaItem {
      nombreSistema: string;
      lineas: { clave: string; cantidad: number }[];
      height: number;
    }

    const itemsCol0: ColumnaItem[] = [];
    const itemsCol1: ColumnaItem[] = [];

    const todosColItems: ColumnaItem[] = ordenSistemas.map(s => {
      const claves = Object.keys(s.conteoPorTipo);
      const lineas = claves.map(c => ({ clave: c, cantidad: s.conteoPorTipo[c] }));
      const sistH = 5 + lineas.length * 4.5 + 2;
      return {
        nombreSistema: s.nombreSistema,
        lineas,
        height: sistH
      };
    });

    // Reparto secuencial en 2 columnas (primera mitad en izquierda, segunda en derecha)
    // para respetar siempre el orden estricto (incluidas las bombas 1º..4º)
    const totalHeightCert = todosColItems.reduce((sum, it) => sum + it.height, 0);
    let hAcum0 = 0;
    todosColItems.forEach((it, idx) => {
      if (idx === 0 || (itemsCol1.length === 0 && hAcum0 + it.height <= totalHeightCert / 2 + 4)) {
        itemsCol0.push(it);
        hAcum0 += it.height;
      } else {
        itemsCol1.push(it);
      }
    });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(115, 115, 115);
    const tituloSistemas = esInstalacion ? 'SISTEMAS Y EQUIPOS INSTALADOS' : 'SISTEMAS Y EQUIPOS REVISADOS';
    doc.text(tituloSistemas, margen, y + 4);

    doc.setDrawColor(210, 210, 210);
    doc.setLineWidth(0.3);
    doc.line(margen, y + 5.8, pageWidth - margen, y + 5.8);

    let currentBlockY = y + 10;

    // Dibujar Columna 0 (Izquierda)
    let col0_Y = currentBlockY;
    itemsCol0.forEach(s => {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(50, 70, 120);
      doc.text(s.nombreSistema.toUpperCase(), margen, col0_Y);
      col0_Y += 3.8;

      s.lineas.forEach(({ clave }) => {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.5);
        doc.setTextColor(80, 80, 80);
        doc.text(clave, margen, col0_Y, { maxWidth: (pageWidth / 2) - margen - 6 });
        col0_Y += 3.8;
      });
      col0_Y += 1.6;
    });

    // Dibujar Columna 1 (Derecha)
    let col1_Y = currentBlockY;
    itemsCol1.forEach(s => {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(50, 70, 120);
      doc.text(s.nombreSistema.toUpperCase(), pageWidth / 2 + 4, col1_Y);
      col1_Y += 3.8;

      s.lineas.forEach(({ clave }) => {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.5);
        doc.setTextColor(80, 80, 80);
        doc.text(clave, pageWidth / 2 + 4, col1_Y, { maxWidth: (pageWidth / 2) - margen - 6 });
        col1_Y += 3.8;
      });
      col1_Y += 1.6;
    });

    y = Math.max(col0_Y, col1_Y) + 3;
  }

  // ── RESULTADO DE LA REVISIÓN ──
  // Comprobar si hay anomalías reales en los equipos ("NO CORRECTO", checks en false, o casilla de observaciones en rojo)
  const hayAnomaliasReal = Array.isArray(equiposTodos) && equiposTodos.some(eq => equipoTieneAnomalias(eq));
  const rawEstado = (estadoCertificado || parte?.estadoCertificado || parte?.estado || '').toLowerCase();
  const esNegativo = hayAnomaliasReal || rawEstado.includes('no favorable') || rawEstado.includes('negativo') || rawEstado.includes('no favorabl') || rawEstado.includes('desfavorable') || rawEstado.includes('anomal');
  const estadoLimpio = esNegativo ? 'NO favorable' : 'Favorable';

  // Texto de certificación formal
  const nombreCentro = centro?.nombre || 'el centro indicado';
  const tecnicoTitulado = (empData?.ingenieroNombre && empData?.ingenieroApellidos) 
      ? `${empData.ingenieroNombre} ${empData.ingenieroApellidos}`
      : (empData?.tecnicoTitulado || 'Técnico Titulado de la Empresa');
  const nifTecnico = empData?.ingenieroNif || empData?.nifTecnico || 'N.I.F. no especificado';
  const numTecnico = empData?.ingenieroColegiado || empData?.numTecnicoTitulado || 'N.º de colegiado no especificado';

  let textoCertificacion = parte?.textoCertificado || parte?.observaciones ||
    (esInstalacion
      ? `ABANFOC S.L. CERTIFICA: que se ha realizado la instalación completa de los sistemas de protección contra incendios indicados en "${nombreCentro}", habiendo sido ejecutados según proyecto técnico y normativa R.D. 513/2017.`
      : `Don ${tecnicoTitulado}, con N.I.F. ${nifTecnico}, Técnico titulado n.º ${numTecnico} y en calidad de responsable técnico ` +
        `de la empresa instaladora y mantenedora de sistemas de protección contra incendios ${empNombre} con N.I.F. ` +
        `${empCif}, autorizada por la Generalitat de Catalunya con n.º de RASIC ${empData?.rasic || '106001687'}, ` +
        `CERTIFICA que se ha efectuado la revisión/actuación correspondiente en las instalaciones de "${nombreCentro}" ` +
        `según REAL DECRETO 513/2017 del Reglamento de Instalaciones de Protección Contra Incendios.`);

  if (esInstalacion) {
    let cleanT = textoCertificacion.trim();
    if (!cleanT.toUpperCase().startsWith('ABANFOC S.L. CERTIFICA')) {
      if (cleanT.toUpperCase().startsWith('CERTIFICA:')) {
        cleanT = 'ABANFOC S.L. ' + cleanT;
      } else if (cleanT.toUpperCase().startsWith('CERTIFICA')) {
        cleanT = 'ABANFOC S.L. CERTIFICA: ' + cleanT.substring(9).replace(/^[:\s]+/, '');
      } else {
        cleanT = 'ABANFOC S.L. CERTIFICA: ' + cleanT;
      }
    }
    textoCertificacion = cleanT;
  }

  const contentWidth = pageWidth - margen * 2;
  const lineSpacing = 4.0;

  // Comprobar si la frase empieza por ABANFOC S.L. CERTIFICA:
  const matchCertifica = textoCertificacion.match(/^ABANFOC\s+S\.L\.?\s*CERTIFICA:?\s*/i);
  let firstLineRest = '';
  let boldPrefixStr = '';
  let prefixWidth = 0;
  let subsequentLines: string[] = [];

  if (matchCertifica) {
    boldPrefixStr = 'ABANFOC S.L. CERTIFICA: ';
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    prefixWidth = doc.getTextWidth(boldPrefixStr);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    const availFirstLineW = contentWidth - prefixWidth;
    const restText = textoCertificacion.slice(matchCertifica[0].length).trim();
    const paragraphs = restText.split(/\r?\n/);

    if (paragraphs.length > 0) {
      const para0Words = paragraphs[0].split(/\s+/).filter(Boolean);
      let wordIdx = 0;
      for (; wordIdx < para0Words.length; wordIdx++) {
        const candidate = firstLineRest ? `${firstLineRest} ${para0Words[wordIdx]}` : para0Words[wordIdx];
        if (doc.getTextWidth(candidate) <= availFirstLineW) {
          firstLineRest = candidate;
        } else {
          break;
        }
      }
      const remainingInPara0 = para0Words.slice(wordIdx).join(' ');
      if (remainingInPara0) {
        const linesPara0 = doc.splitTextToSize(remainingInPara0, contentWidth);
        subsequentLines.push(...linesPara0);
      }
      for (let p = 1; p < paragraphs.length; p++) {
        if (paragraphs[p].trim()) {
          const linesP = doc.splitTextToSize(paragraphs[p], contentWidth);
          subsequentLines.push(...linesP);
        } else {
          subsequentLines.push('');
        }
      }
    }
  } else {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    const textLines = doc.splitTextToSize(textoCertificacion, contentWidth);
    subsequentLines = textLines;
  }

  const tituloResultado = esInstalacion ? 'SISTEMAS Y EQUIPOS INSTALADOS:' : 'RESULTADO DE LA REVISIÓN';
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(115, 115, 115);
  doc.text(tituloResultado, margen, y + 4);

  doc.setDrawColor(210, 210, 210);
  doc.setLineWidth(0.3);
  doc.line(margen, y + 5.8, pageWidth - margen, y + 5.8);

  let ly = y + 10;
  if (matchCertifica) {
    // Dibujar primera línea con ABANFOC S.L. CERTIFICA: en mayúscula y negrita
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(60, 60, 60);
    doc.text(boldPrefixStr, margen, ly);

    if (firstLineRest) {
      doc.setFont('helvetica', 'normal');
      doc.text(firstLineRest, margen + prefixWidth, ly);
    }

    // Dibujar líneas posteriores en texto normal
    doc.setFont('helvetica', 'normal');
    subsequentLines.forEach((line: string) => {
      ly += lineSpacing;
      if (line) {
        doc.text(line, margen, ly);
      }
    });
    ly += lineSpacing;
  } else {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(60, 60, 60);
    subsequentLines.forEach((line: string) => {
      doc.text(line, margen, ly);
      ly += lineSpacing;
    });
  }

  // Estado del resultado (no se muestra en certificados de instalación)
  if (!esInstalacion) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    const colorRes: [number, number, number] = esNegativo ? [220, 38, 38] : [22, 163, 74];
    doc.setTextColor(colorRes[0], colorRes[1], colorRes[2]);
    doc.text(`Resultado: ${estadoLimpio}`, margen, ly + 1);
    y = ly + 7;
  } else {
    y = ly + 4;
  }

  // ── FIRMAS (Certificado: El Técnico Titulado y Técnico mantenedor) ──
  const firmaTecnicoFinal = _firmaTecnico || parte?.firmaTecnico;
  const firmaIngenieroBase64 = await fetchImageToBase64(empData?.ingenieroFirmaUrl || empData?.firmaIngenieroBase64 || empData?.firmaUrl);
  if (y + 42 > 275) {
    doc.addPage();
    y = 20;
  }
  {
    const firmasY = y;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(60, 60, 60);

    // Buscar habilitación del técnico en localStorage
    const habilitacionTecnico = (() => {
      try {
        const stored = localStorage.getItem('firecheck_db_tecnicos');
        if (stored && tecnicoNombre) {
          const list: any[] = JSON.parse(stored);
          const match = list.find(t => {
            const full = `${t.nombre ?? ''} ${t.apellidos ?? ''}`.trim();
            return full.toLowerCase() === tecnicoNombre.trim().toLowerCase();
          });
          return match?.habilitacion || match?.numHabilitacion || match?.habilitacionNum || match?.carnet || '';
        }
      } catch (e) {
        console.error("Error looking up technician habilitation:", e);
      }
      return '';
    })();

    const boxW = 75;
    const boxH = 26;
    const box1X = margen;
    const box2X = pageWidth - margen - boxW;
    
    // 1. Firma Ingeniero / Técnico Titulado
    doc.text('El Técnico Titulado', box1X, firmasY);
    doc.setDrawColor(220, 220, 220);
    doc.roundedRect(box1X, firmasY + 3, boxW, boxH, 2, 2);
    if (firmaIngenieroBase64) {
      await dibujarFirmaAjustada(doc, firmaIngenieroBase64, box1X + 2, firmasY + 4, boxW - 4, boxH - 2);
    }
    
    // 2. Firma Técnico Mantenedor
    doc.text('Técnico mantenedor', box2X, firmasY);
    doc.roundedRect(box2X, firmasY + 3, boxW, boxH, 2, 2);
    if (firmaTecnicoFinal) {
      await dibujarFirmaAjustada(doc, firmaTecnicoFinal, box2X + 2, firmasY + 4, boxW - 4, boxH - 2);
    }

    // Nombres y cargos debajo de las firmas
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.setTextColor(40, 40, 40);

    // Nombre Ingeniero
    const nombreIngeniero = (empData?.ingenieroNombre && empData?.ingenieroApellidos) 
      ? `${empData.ingenieroNombre} ${empData.ingenieroApellidos}`
      : (empData?.tecnicoTitulado || 'Técnico Titulado');
    doc.text(nombreIngeniero, box1X, firmasY + 33);

    // Nombre Técnico
    doc.text(tecnicoNombre || 'Técnico mantenedor', box2X, firmasY + 33);

    // Cargos y números
    doc.setFont("helvetica", "normal");
    doc.setFontSize(6.5);
    doc.setTextColor(100, 100, 100);

    // Cargo e Ingeniero nº
    const numColegiado = empData?.ingenieroColegiado || empData?.numTecnicoTitulado || '—';
    doc.text(`Ingeniero nº: ${numColegiado}`, box1X, firmasY + 37);

    // Cargo Técnico
    const numHab = habilitacionTecnico || '—';
    doc.text(`Habilitación nº: ${numHab}`, box2X, firmasY + 37);
  }

  // Footer (solo número de página alineado a la derecha)
  const totalPages = (doc.internal as any).getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(120, 120, 120);
    doc.text(`Página ${i} de ${totalPages}`, pageWidth - 14, 287, { align: 'right' });
  }

  if (!noSave) doc.save(`Certificado_${centro?.nombre || 'Centro'}_${parte?.numeroMantenimiento || parte?.id || 'N-A'}.pdf`);
  return doc;
};

/**
 * Versión para visualizar el PDF del Certificado en el navegador sin descargar
 */
export const generarCertificadoPDFView = async (
  cliente: Record<string, any>,
  centro: Record<string, any>,
  parte: Record<string, any>,
  tecnicoNombre?: string,
  estadoCertificado?: string,
  sistemas?: Record<string, any>[],
  equiposTodos?: Record<string, any>[],
  _firmaCliente?: string,
  _firmaTecnico?: string,
  _nombreFirmante?: string,
  _noSave?: boolean,
  empresa?: Record<string, any>
): Promise<string> => {
  const doc = await generarCertificadoPDF(
    cliente,
    centro,
    parte,
    tecnicoNombre,
    estadoCertificado,
    sistemas,
    equiposTodos,
    _firmaCliente,
    _firmaTecnico,
    _nombreFirmante,
    true, // Force noSave to true for viewing in browser
    empresa
  );
  return doc.output('bloburl').toString();
};

// ─────────────────────────────────────────────────────────────────────────────
// PRESUPUESTO PDF
// ─────────────────────────────────────────────────────────────────────────────
export const generarPresupuestoPDF = async (
  presupuesto: {
    titulo: string;
    numeroPresupuesto?: string;
    nombreCliente: string;
    cliente?: any;
    fechaCreacion: string;
    fechaValidez?: string;
    estado: string;
    lineas: { concepto: string; descripcion?: string; familia?: string; codigo?: string; fotoUrl?: string; cantidad: number; precioUnidad: number; subtotal: number; tipo?: string; capitulo?: string; capituloId?: string }[];
    subtotal: number;
    descuentoPorcentaje?: number;
    descuentoImporte?: number;
    iva: number;
    total: number;
    notas?: string;
    esPedido?: boolean;
    tituloDocumento?: string;
    sinValorar?: boolean;
    autoPrint?: boolean;
    returnBlob?: boolean;
    firmaCliente?: { nombre?: string; dni?: string; fecha?: string; firmaBase64?: string };
  },
  _empresa?: Record<string, any>,
  onProgress?: (percent: number, stage?: string) => void
) => {
  const reportProgress = async (percent: number, stage?: string) => {
    if (onProgress) {
      onProgress(percent, stage);
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
  };
  await reportProgress(8, 'Cargando cabecera y logotipo...');
  const doc = new jsPDF('p', 'mm', 'a4');
  const pageWidth = doc.internal.pageSize.getWidth(); // 210 mm
  const pageHeight = doc.internal.pageSize.getHeight(); // 297 mm
  const margen = 16;
  // Los presupuestos y pedidos de venta SIEMPRE se emiten con el nombre, datos oficiales y logo de ABANFOC S.L.
  let abanfocData: Record<string, any> | null = null;
  try {
    const rawEmpresas = typeof localStorage !== 'undefined' ? localStorage.getItem('firecheck_db_empresas') : null;
    if (rawEmpresas) {
      const listEmp: any[] = JSON.parse(rawEmpresas);
      abanfocData = listEmp.find(e => e?.nombre && e.nombre.toLowerCase().includes('abanfoc')) || null;
    }
  } catch (e) {
    console.error('Error buscando empresa ABANFOC en base de datos local:', e);
  }
  const empData = normalizarDatosEmpresa(abanfocData || cargaDatosEmpresa('abanfoc') || { nombre: 'ABANFOC S.L.' });

  // Sin marco exterior para mayor amplitud y margen limpio
  let y = 14;

  // ─────────────────────────────────────────────────────────────────────────
  // 1. CABECERA: [LOGO] | [DATOS EMPRESA] | [FORMAS CONTACTO] (2 líneas rojas)
  // ─────────────────────────────────────────────────────────────────────────
  const margenHeader = 12;
  const headerTopY = 5;
  const headerBottomY = 32;

  // Altura acortada de las líneas rojas (más pequeñas y estilizadas)
  const lineRedTopY = 9.5;
  const lineRedBottomY = 25.5;

  // Cargar y dibujar Logo oficial de ABANFOC (a la izquierda - extra grande)
  try {
    let logoData: string | null = null;
    // 1º Prioridad: Logo directo de la empresa ABANFOC en base de datos si existe
    if (abanfocData?.logoUrl) {
      logoData = await fetchImageToBase64(abanfocData.logoUrl);
    }
    // 2º Prioridad: Logo oficial de la aplicación en public (/logo.png)
    if (!logoData) {
      const fetched = await fetchImageToBase64('/logo.png');
      if (fetched) logoData = fetched;
    }
    // 3º Prioridad: Logo almacenado en caché de sesión/local si no hay otro
    if (!logoData) {
      const storedLogo = typeof localStorage !== 'undefined' ? localStorage.getItem('firecheck_db_logo') : null;
      if (storedLogo) logoData = storedLogo;
    }
    if (logoData) {
      const { base64: logoDataOpt, format } = await optimizarImagenParaPDF(logoData, 800, 0.75);
      const logoProps = doc.getImageProperties(logoDataOpt);
      const maxLogoW = 68;
      const maxLogoH = 26;
      const ratio = logoProps.width / logoProps.height;
      let logoW = Math.min(maxLogoW, maxLogoH * ratio);
      const logoH = logoW / ratio;
      const logoYCalculado = headerTopY + (headerBottomY - headerTopY - logoH) / 2;
      const logoY = Math.max(3, logoYCalculado - 2);
      doc.addImage(logoDataOpt, format, margenHeader, logoY, logoW, logoH);
    }
  } catch (e) {
    console.error('Error cargando logo en presupuesto:', e);
  }

  // 1ª LÍNEA ROJA VERTICAL (separada más a la derecha para dar espacio al logo grande)
  doc.setDrawColor(220, 38, 38);
  doc.setLineWidth(0.45);
  doc.line(84, lineRedTopY, 84, lineRedBottomY);

  // DATOS OFICIALES DE ABANFOC S.L. (en medio - bajados 2 puntos)
  const empNombre = 'ABANFOC S.L.';
  const empCif = abanfocData?.cif || empData?.cif || 'B16794679';
  const empDir = abanfocData?.direccion || 'C/ America 16 B Ático (08921)';
  const empLoc = (abanfocData?.poblacion && abanfocData?.provincia)
    ? `${abanfocData.poblacion}, ${abanfocData.provincia}`
    : 'Sta. Coloma Gramanet, Barcelona';
  const empRasic = abanfocData?.rasic || empData?.rasic || '10600168';

  const colEmpresaX = 88;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(20, 20, 20);
  doc.text(`${empNombre}  ${empCif}`, colEmpresaX, 12.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.7);
  doc.setTextColor(70, 75, 85);
  doc.text(empDir, colEmpresaX, 16.3);
  doc.text(empLoc, colEmpresaX, 20.1);
  doc.text(`RASIC: ${empRasic}`, colEmpresaX, 23.9);

  // 2ª LÍNEA ROJA VERTICAL (entre Datos Empresa y Contacto)
  doc.setDrawColor(220, 38, 38);
  doc.setLineWidth(0.45);
  doc.line(146, lineRedTopY, 146, lineRedBottomY);

  // FORMAS DE CONTACTO OFICIALES DE ABANFOC (a la derecha - bajados 2 puntos)
  const empWeb = abanfocData?.web || 'www.abanfoc.es';
  const empTelOficina = abanfocData?.telefonoOficina || '930108917';
  const empTelTecnicos = abanfocData?.telefono || '615864999';
  const empEmail = abanfocData?.email || abanfocData?.correo || 'abanfoc@abanfoc.es';

  const colContactoX = 150;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.7);
  doc.setTextColor(70, 75, 85);
  doc.text(empWeb, colContactoX, 12.5);
  doc.text(`Oficina: ${empTelOficina}`, colContactoX, 16.3);
  doc.text(`Técnicos: ${empTelTecnicos}`, colContactoX, 20.1);
  doc.text(empEmail, colContactoX, 23.9);

  // ─────────────────────────────────────────────────────────────────────────
  // TÍTULO Y DESCRIPCIÓN DEL DOCUMENTO (PRESUPUESTO O PEDIDO DE VENTA)
  // ─────────────────────────────────────────────────────────────────────────
  const esSinValorar = !!presupuesto.sinValorar;
  const esPdv = !!presupuesto.esPedido || (presupuesto.numeroPresupuesto && /^(PDV|PDR|PDI|PDA)/i.test(presupuesto.numeroPresupuesto.trim()));
  let tituloEncabezado = presupuesto.tituloDocumento || (esPdv ? 'PEDIDO DE VENTA' : 'PRESUPUESTO');
  if (esSinValorar && !presupuesto.tituloDocumento) {
    tituloEncabezado = esPdv ? 'PEDIDO DE VENTA' : 'PRESUPUESTO (SIN VALORAR)';
  }

  y = 37;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(20, 20, 25);
  doc.text(tituloEncabezado, pageWidth / 2, y, { align: 'center' });

  // Descripción del documento justo debajo del título (no negrita)
  const descripcionPresupuesto = (presupuesto.titulo || '').trim();
  if (descripcionPresupuesto) {
    y += 5.5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(60, 65, 75);
    doc.text(descripcionPresupuesto.toUpperCase(), pageWidth / 2, y, { align: 'center' });
  }

  y += 7;

  // ─────────────────────────────────────────────────────────────────────────
  // 2. DATOS DE PRESUPUESTO / PEDIDO Y CLIENTE SEPARADOS POR LÍNEA ROJA VERTICAL
  // ─────────────────────────────────────────────────────────────────────────
  const colStartY = y;
  const colMidX = 104;

  // Columna Izquierda: DATOS DE PRESUPUESTO / PEDIDO DE VENTA
  const rawNum = presupuesto.numeroPresupuesto || '';
  const matchPrefijoPedido = rawNum.trim().match(/^(PDV|PDR|PDI|PDA)/i);
  const numLimpio = rawNum.replace(/^(PRV|PDV|PDR|PDI|PDA|PRE)[-\s]*/i, '').replace('.', '');
  const prefijoDoc = matchPrefijoPedido ? matchPrefijoPedido[1].toUpperCase() : (esPdv ? 'PDV' : 'PRV');
  const numDoc = numLimpio ? `${prefijoDoc}${numLimpio}` : (esPdv ? `${prefijoDoc}263326` : 'PRV263326');

  const fechaDoc = presupuesto.fechaCreacion 
    ? new Date(presupuesto.fechaCreacion).toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' })
    : '03/09/2026';

  const cuentaBanco = empData?.cuenta || empData?.iban || 'ES2800810039810001554059';

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(220, 38, 38);
  const tituloSeccionDatos = esPdv ? 'DATOS DE PEDIDO DE VENTA' : 'DATOS DE PRESUPUESTO DE VENTA';
  doc.text(tituloSeccionDatos, margen, colStartY);

  // Línea gris sutil bajo título de presupuesto / pedido
  doc.setDrawColor(220, 225, 235);
  doc.setLineWidth(0.3);
  doc.line(margen, colStartY + 1.5, margen + (esPdv ? 58 : 55), colStartY + 1.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(70, 75, 85);
  doc.text('Número: ', margen, colStartY + 5.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(20, 20, 20);
  doc.text(numDoc, margen + 14, colStartY + 5.5);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(70, 75, 85);
  doc.text('Fecha: ', margen, colStartY + 9.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(20, 20, 20);
  doc.text(fechaDoc, margen + 11, colStartY + 9.5);

  if (!esSinValorar) {
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(70, 75, 85);
    doc.text('Forma de pago: ', margen, colStartY + 13.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(20, 20, 20);
    doc.text('Transferencia bancaria', margen + 23, colStartY + 13.5);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(70, 75, 85);
    doc.text('Cuenta: ', margen, colStartY + 17.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(20, 20, 20);
    doc.text(cuentaBanco, margen + 13, colStartY + 17.5);
  } else {
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(70, 75, 85);
    doc.text('Tipo documento: ', margen, colStartY + 13.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(20, 20, 20);
    doc.text('Copia para Operario (Sin valorar)', margen + 24, colStartY + 13.5);
  }

  // BARRA VERTICAL ROJA SEPARADORA (más corta y estilizada)
  doc.setDrawColor(220, 38, 38);
  doc.setLineWidth(0.45);
  doc.line(colMidX, colStartY + 2.5, colMidX, colStartY + 25.5);

  // Columna Derecha: DATOS DEL CLIENTE (más a la derecha)
  const cli = presupuesto.cliente || {};
  const cliNombre = (presupuesto.nombreCliente && presupuesto.nombreCliente !== 'Cliente') 
    ? presupuesto.nombreCliente 
    : (cli.nombre || 'PREVENCIÓN Y AYUDA CONTRA INCENDIOS S.L');
  const cliCodVal = cli.codigoCliente || cli.codigo || cli.id;
  const cliCodigo = cliCodVal ? `Nº CLIENTE ${cliCodVal}` : 'Nº CLIENTE CLI00018';
  const cliCif = cli.cif ? `${cli.cif}` : 'B-83846055';
  const cliDir = cli.direccion ? `${cli.direccion}` : 'Calle Joaquín Sorolla 4';
  const cliLocParts = [cli.cp, cli.poblacion, cli.provincia, 'España'].filter(Boolean);
  const cliLoc = cliLocParts.length > 1 ? cliLocParts.join(', ') : '28522, Rivas Vaciamadrid, Madrid, España';
  const cliTel = cli.telefono ? `Telf: ${cli.telefono}` : 'Telf: 914990499';

  const colCliX = colMidX + 16;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(220, 38, 38);
  doc.text('DATOS DEL CLIENTE', colCliX, colStartY);

  // Línea gris sutil bajo título de cliente (más corta)
  doc.setDrawColor(220, 225, 235);
  doc.setLineWidth(0.3);
  doc.line(colCliX, colStartY + 1.5, colCliX + 40, colStartY + 1.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(20, 20, 20);
  doc.text(cliNombre, colCliX, colStartY + 5.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.text(cliCodigo, colCliX, colStartY + 9.5);
  doc.text(cliCif, colCliX, colStartY + 13.5);
  doc.text(cliDir, colCliX, colStartY + 17.5);
  doc.text(cliLoc, colCliX, colStartY + 21.5);
  doc.text(cliTel, colCliX, colStartY + 25.5);

  // ─────────────────────────────────────────────────────────────────────────
  // 3. TABLA DE ARTÍCULOS:
  // Encabezados: Código | Artículo | Precio | Unidades | Subtotal
  // Subrayados por la línea gris horizontal
  // ─────────────────────────────────────────────────────────────────────────
  await reportProgress(25, 'Cargando datos y partidas...');
  const lineasConFoto = (presupuesto.lineas || []).filter(l => l.fotoUrl);
  const imagenesCargadas: Record<number, string> = {};
  if (lineasConFoto.length > 0) {
    for (let fIdx = 0; fIdx < lineasConFoto.length; fIdx++) {
      const l = lineasConFoto[fIdx];
      const pct = 25 + Math.round(((fIdx + 1) / lineasConFoto.length) * 50);
      await reportProgress(pct, `Procesando imágenes (${fIdx + 1}/${lineasConFoto.length})...`);
      if (l.fotoUrl) {
        try {
          const base64 = await fetchImageToBase64(l.fotoUrl);
          if (base64) {
            // Eliminar fondo blanco y recortar a transparencia limpia
            const sinFondo = await removeWhiteBackground(base64, 400);
            // Optimizar manteniendo PNG con canal alfa transparente
            const { base64: base64Opt } = await optimizarImagenParaPDF(sinFondo, 600, 0.8);
            imagenesCargadas[(presupuesto.lineas || []).indexOf(l)] = base64Opt;
          }
        } catch (e) {}
      }
    }
  } else {
    await reportProgress(70, 'Preparando partidas y capítulos...');
  }

  const isCapitulo = (lin?: any) => {
    if (!lin) return false;
    if (lin.tipo === 'capitulo') return true;
    if (typeof lin.concepto === 'string' && /^\s*CAP[IÍ]TULO\b/i.test(lin.concepto)) return true;
    return false;
  };

  const tableBody = (presupuesto.lineas || []).map((l, lIdx) => {
    if (isCapitulo(l)) {
      let subtotalCap = 0;
      for (let k = lIdx + 1; k < (presupuesto.lineas || []).length; k++) {
        if (isCapitulo(presupuesto.lineas[k])) break;
        subtotalCap += (Number(presupuesto.lineas[k].cantidad) || 0) * (Number(presupuesto.lineas[k].precioUnidad) || 0);
      }
      const capTitulo = (l.concepto || 'CAPÍTULO').toUpperCase();
      const capDesc = (l.descripcion || '').trim();
      const capTexto = capDesc ? `${capTitulo}\n${capDesc}` : capTitulo;
      if (esSinValorar) {
        return [
          '', // Código vacío en filas de capítulo
          capTexto, // Título y descripción opcional del capítulo
          ''  // Unidades
        ];
      }
      return [
        '', // Código vacío en filas de capítulo
        capTexto, // Título y descripción opcional del capítulo
        '', // Precio
        '', // Unidades
        formatM(subtotalCap) // Subtotal del capítulo
      ];
    }

    const fam = (l.familia || '').trim();
    const desc = (l.descripcion || l.concepto || '').trim();
    let textoArticulo = '';
    if (fam && desc) {
      textoArticulo = `${fam.toUpperCase()}\n${desc}`;
    } else {
      textoArticulo = fam ? fam.toUpperCase() : desc;
    }

    if (esSinValorar) {
      return [
        l.codigo || '-', // Código del artículo (imagen arriba si existe)
        textoArticulo, // Artículo
        String(l.cantidad || 1) // Unidades
      ];
    }

    return [
      l.codigo || '-', // Código del artículo (imagen arriba si existe)
      textoArticulo, // Artículo: Familia en negrita arriba + Descripción debajo
      formatM(l.precioUnidad || 0), // Precio
      String(l.cantidad || 1), // Unidades
      formatM(l.subtotal || 0) // Subtotal
    ];
  });

  const tableHead = esSinValorar
    ? [[
        { content: 'Código', styles: { halign: 'center' } },
        'Artículo',
        { content: 'Und.', styles: { halign: 'center' } }
      ]]
    : [[
        { content: 'Código', styles: { halign: 'center' } },
        'Artículo',
        { content: 'Precio', styles: { halign: 'right' } },
        { content: 'Und.', styles: { halign: 'center' } },
        { content: 'Subtotal', styles: { halign: 'right' } }
      ]];

  const tableColumnStyles = esSinValorar
    ? {
        0: { cellWidth: 16, halign: 'center', fontStyle: 'bold', fontSize: 6.5, textColor: [110, 115, 125], cellPadding: { top: 2.2, bottom: 2.2, left: 1, right: 1 } },
        1: { cellWidth: 'auto', halign: 'left', cellPadding: { top: 2.2, bottom: 2.2, left: 1.5, right: 1 } },
        2: { cellWidth: 15, halign: 'center', cellPadding: { left: 1, right: 1 } }
      }
    : {
        0: { cellWidth: 15, halign: 'center', fontStyle: 'bold', fontSize: 6.5, textColor: [110, 115, 125], cellPadding: { top: 2.2, bottom: 2.2, left: 1, right: 1 } },
        1: { cellWidth: 'auto', halign: 'left', cellPadding: { top: 2.2, bottom: 2.2, left: 1.5, right: 1 } },
        2: { cellWidth: 21, halign: 'right', textColor: [0, 0, 0], fontStyle: 'normal', cellPadding: { left: 1, right: 1.5 } },
        3: { cellWidth: 10.5, halign: 'center', cellPadding: { left: 1, right: 1 } },
        4: { cellWidth: 22, halign: 'right', textColor: [0, 0, 0], fontStyle: 'normal', cellPadding: { left: 1, right: 2 } }
      };

  await reportProgress(82, 'Maquetando tabla y totales...');
  autoTable(doc, {
    startY: colStartY + 30,
    head: tableHead as any,
    body: tableBody,
    theme: 'plain', // Sin fondos pesados ni líneas verticales
    headStyles: {
      fillColor: [255, 255, 255], // Fondo blanco limpio encima de la línea gris
      textColor: [25, 30, 40],
      fontStyle: 'bold',
      fontSize: 8,
      cellPadding: { top: 2, bottom: 2.5, left: 2, right: 2 },
      lineWidth: { bottom: 0.8, top: 0, left: 0, right: 0 },
      lineColor: [100, 110, 125], // Línea más gruesa y oscura para resaltar el encabezado
    },
    bodyStyles: {
      fontSize: 8,
      textColor: [100, 105, 115], // Texto en gris elegante
      cellPadding: { top: 2.2, bottom: 2.2, left: 2, right: 2 },
      valign: 'middle',
      minCellHeight: 9, // Altura mínima de fila de 9 mm
      lineWidth: { bottom: 0.25, top: 0, left: 0, right: 0 },
      lineColor: [225, 228, 235], // Línea divisoria gris suave entre artículos
      fillColor: [255, 255, 255], // Fondo blanco unificado (sin alternar)
    },
    alternateRowStyles: {
      fillColor: [255, 255, 255], // Sin alternancia de color
    },
    rowPageBreak: 'avoid',
    margin: { left: margen, right: margen, bottom: 24 },
    columnStyles: tableColumnStyles as any,
    didParseCell: (data: any) => {
      const linea = (presupuesto.lineas || [])[data.row.index];
      if (data.section === 'body' && isCapitulo(linea)) {
        data.cell.styles.fillColor = [246, 249, 255]; // Fondo azul muy suave
        data.cell.styles.fontStyle = 'bold';
        data.cell.styles.textColor = [59, 98, 173]; // Azul suave en negrita
        if (data.column.index === 0) {
          data.cell.styles.fontSize = 6.8;
          data.cell.styles.fontStyle = 'bold';
          data.cell.styles.textColor = [59, 98, 173];
        }
        if (data.column.index === 1) {
          // Usar 8pt negrita en didParseCell para que autoTable reserve la altura real de todas las líneas del capítulo
          data.cell.styles.fontSize = 8;
          data.cell.styles.fontStyle = 'bold';
          data.cell.styles.textColor = [59, 98, 173];
        }
        if (!esSinValorar && data.column.index === 4) {
          data.cell.styles.textColor = [59, 98, 173];
        }
        return;
      }
      if (data.section === 'body' && data.column.index === 0 && imagenesCargadas[data.row.index]) {
        // Reservar espacio arriba para imagen (8.5x8.5 mm) y mostrar el código justo debajo con pequeña separación
        data.cell.styles.cellPadding = { top: 11.2, bottom: 1.8, left: 1, right: 1 };
        data.cell.styles.halign = 'center';
        data.cell.styles.valign = 'top';
        data.cell.styles.minCellHeight = 14.5;
      }
      if (data.section === 'body' && data.column.index === 1) {
        data.cell.styles.fontSize = 7.5;
      }
    },
    willDrawCell: (data: any) => {
      const linea = (presupuesto.lineas || [])[data.row.index];
      if (data.section === 'body' && isCapitulo(linea)) {
        if (data.column.index === 1 && (linea.descripcion || '').trim()) {
          data.cell._savedCapText = data.cell.text;
          data.cell.text = [];
        }
        return;
      }
      // Guardar líneas calculadas por autoTable y limpiar para dibujar con tipografía mixta (negrita/normal)
      if (data.section === 'body' && data.column.index === 1) {
        data.cell._savedText = data.cell.text;
        data.cell.text = [];
      }
    },
    didDrawCell: (data: any) => {
      if (data.section === 'body' && data.column.index === 0) {
        const rowIndex = data.row.index;
        const imgBase64 = imagenesCargadas[rowIndex];
        if (imgBase64) {
          try {
            const props = doc.getImageProperties(imgBase64);
            const cellW = data.cell.width;
            // Imagen más grande (8.5 x 8.5 mm) arriba centrada, con el código debajo
            const targetDim = 8.5;
            const ratio = (props.width && props.height) ? (props.width / props.height) : 1;

            let finalW = targetDim;
            let finalH = finalW / ratio;
            if (finalH > targetDim) {
              finalH = targetDim;
              finalW = finalH * ratio;
            }

            const posX = data.cell.x + (cellW - finalW) / 2;
            const posY = data.cell.y + 1.4 + (targetDim - finalH) / 2;
            doc.addImage(imgBase64, 'PNG', posX, posY, finalW, finalH);
          } catch (e) {
            console.error('Error dibujando foto artículo:', e);
          }
        }
      }

      // Renderizar Celda de Capítulo con descripción: Título en azul negrita (mayúsculas) + Descripción debajo en azul normal (mayúsculas y minúsculas)
      if (data.section === 'body' && data.column.index === 1 && data.cell._savedCapText) {
        const cell = data.cell;
        const lineaCap = (presupuesto.lineas || [])[data.row.index];
        const leftPad = typeof cell.padding === 'function' ? cell.padding('left') : 2;
        const rightPad = typeof cell.padding === 'function' ? cell.padding('right') : 2;
        const usableW = Math.max(40, cell.width - leftPad - rightPad);

        const capTitle = (lineaCap?.concepto || 'CAPÍTULO').toUpperCase();
        const capDesc = (lineaCap?.descripcion || '').trim();
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        const titleLines: string[] = doc.splitTextToSize(capTitle, usableW);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.2);
        const descLines: string[] = capDesc ? doc.splitTextToSize(capDesc, usableW) : [];

        const lines: string[] = [...titleLines, ...descLines];
        const numTitleLines: number = titleLines.length;
        const leftX = cell.x + leftPad;
        const topPadding = typeof cell.padding === 'function' ? cell.padding('top') : 2.2;
        const lineH = 3.3;
        const totalTextH = lines.length * lineH;
        let startY = cell.y + (cell.height - totalTextH) / 2 + 2.5;
        if (startY < cell.y + topPadding + 2.2) {
          startY = cell.y + topPadding + 2.2;
        }

        lines.forEach((lineText: string, idx: number) => {
          if (idx < numTitleLines) {
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(8);
            doc.setTextColor(59, 98, 173); // Azul suave en negrita para el título
          } else {
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(7.2);
            doc.setTextColor(75, 112, 180); // Azul suave normal para la descripción
          }
          doc.text(lineText, leftX, startY + (idx * lineH));
        });
      }

      // Renderizar Celda de Artículo: Familia en Negrita y Descripción debajo en normal (mismo tamaño 7.5pt)
      if (data.section === 'body' && data.column.index === 1 && data.cell._savedText) {
        const cell = data.cell;
        const lineaArt = (presupuesto.lineas || [])[data.row.index];
        const leftPad = typeof cell.padding === 'function' ? cell.padding('left') : 2;
        const rightPad = typeof cell.padding === 'function' ? cell.padding('right') : 2;
        const usableW = Math.max(40, cell.width - leftPad - rightPad);

        const fam = (lineaArt?.familia || '').trim();
        const desc = (lineaArt?.descripcion || lineaArt?.concepto || '').trim();
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.5);
        const famLines: string[] = fam ? doc.splitTextToSize(fam.toUpperCase(), usableW) : [];
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.5);
        const descLines: string[] = desc ? doc.splitTextToSize(desc, usableW) : [];

        const lines: string[] = [...famLines, ...descLines];
        const numFamLines: number = famLines.length;
        const leftX = cell.x + leftPad;
        const topPadding = typeof cell.padding === 'function' ? cell.padding('top') : 2.2;
        const lineH = 3.2;
        const totalTextH = lines.length * lineH;
        let startY = cell.y + (cell.height - totalTextH) / 2 + 2.4;
        if (startY < cell.y + topPadding + 2.2) {
          startY = cell.y + topPadding + 2.2;
        }

        lines.forEach((lineText: string, idx: number) => {
          if (idx < numFamLines) {
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(7.5);
            doc.setTextColor(25, 30, 40); // Mismo tamaño que descripción pero en negrita
          } else {
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(7.5);
            doc.setTextColor(100, 105, 115); // Texto gris elegante para la descripción
          }
          doc.text(lineText, leftX, startY + (idx * lineH));
        });
      }
    }
  });

  const finalY = (doc as any).lastAutoTable?.finalY || y + 10;
  const totalX = pageWidth - margen;

  const ivaExento = !esSinValorar && presupuesto.iva === 0;
  const tieneDescuento = !esSinValorar && !!(presupuesto.descuentoPorcentaje && Number(presupuesto.descuentoPorcentaje) > 0);
  const descPorc = Number(presupuesto.descuentoPorcentaje) || 0;
  const descImp = Number(presupuesto.descuentoImporte) || (presupuesto.subtotal * descPorc / 100);
  const baseTrasDescuento = Math.max(0, presupuesto.subtotal - descImp);

  const firmaBoxW = 74;
  const firmaBoxH = 34;
  const rowH = Math.max(firmaBoxH, !esSinValorar && tieneDescuento ? 36 : 34);

  const textoExencion = 'Factura exenta de IVA por inversión del sujeto pasivo de acuerdo con el artículo 84 letra f-Uno. 2º - Ley 37/1992 - art. 5 Ley 7/2012';
  const exencionSplit = ivaExento ? doc.splitTextToSize(textoExencion, pageWidth - margen * 2 - 8) : [];
  const exencionH = ivaExento ? 8 + exencionSplit.length * 4 : 0;

  const notasFullW = pageWidth - margen * 2;
  const notasSplit = presupuesto.notas ? doc.splitTextToSize(presupuesto.notas, notasFullW - 8) : [];
  const notasH = presupuesto.notas ? Math.min(30, 11 + notasSplit.length * 3.8) : 0;

  const totalNeededH = rowH + (exencionH > 0 ? exencionH + 4 : 0) + (notasH > 0 ? notasH + 4 : 0);

  // Anclar el bloque conjunto (Conforme + Importes + Exención/Notas) en la parte inferior de la página,
  // manteniendo 6 mm de separación sobre la cláusula RGPD (pageHeight - 16).
  const anchoredBlockY = (pageHeight - 22) - totalNeededH;
  if (finalY + 6 > anchoredBlockY) {
    doc.addPage();
  }
  const blockStartY = anchoredBlockY;

  // ── MISMA FILA HORIZONTAL: CONFORME Y ACEPTACIÓN (IZQUIERDA) + IMPORTES (DERECHA) ──
  const firmaBoxX = margen;
  const firmaBoxY = blockStartY;

  doc.setDrawColor(228, 231, 238);
  doc.setLineWidth(0.2);
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(firmaBoxX, firmaBoxY, firmaBoxW, firmaBoxH, 2.5, 2.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.setTextColor(60, 65, 75);
  doc.text('CONFORME Y ACEPTACIÓN DEL CLIENTE', firmaBoxX + 4, firmaBoxY + 5);

  doc.setDrawColor(235, 238, 245);
  doc.setLineWidth(0.2);
  doc.line(firmaBoxX + 4, firmaBoxY + 6.5, firmaBoxX + firmaBoxW - 4, firmaBoxY + 6.5);

  // Fecha y Firma (si el cliente ya firmó digitalmente, insertar fecha, datos y firma optimizada)
  const firmaCli = presupuesto.firmaCliente;
  let fechaFirmaTexto = 'Fecha: ..... / ..... / .........';
  if (firmaCli?.fecha) {
    try {
      const dtF = new Date(firmaCli.fecha);
      if (!Number.isNaN(dtF.getTime())) {
        fechaFirmaTexto = `Fecha: ${dtF.toLocaleDateString('es-ES')}`;
      }
    } catch {}
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.8);
  doc.setTextColor(100, 105, 115);
  doc.text(fechaFirmaTexto, firmaBoxX + 4, firmaBoxY + 11.5);
  doc.text('Firma y Sello:', firmaBoxX + 4, firmaBoxY + 16);

  if (firmaCli?.firmaBase64) {
    try {
      const { base64: firmaOpt, format } = await optimizarImagenParaPDF(firmaCli.firmaBase64, 600, 0.7, true);
      if (firmaOpt) {
        const props = doc.getImageProperties(firmaOpt);
        const maxW = 36;
        const maxH = 12;
        const ratio = props.width && props.height ? props.width / props.height : 2;
        let w = maxW;
        let h = w / ratio;
        if (h > maxH) {
          h = maxH;
          w = h * ratio;
        }
        doc.addImage(firmaOpt, format, firmaBoxX + 24, firmaBoxY + 13, w, h);
      }
    } catch (e) {
      console.error('Error insertando firma de cliente en presupuesto PDF:', e);
    }
  }
  if (firmaCli?.nombre || firmaCli?.dni) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.2);
    doc.setTextColor(60, 65, 75);
    const firmanteLabel = [firmaCli.nombre, firmaCli.dni ? `DNI: ${firmaCli.dni}` : ''].filter(Boolean).join(' · ');
    doc.text(firmanteLabel, firmaBoxX + 4, firmaBoxY + firmaBoxH - 3.5, { maxWidth: firmaBoxW - 8 });
  }

  if (!esSinValorar) {
    let currentTotY = blockStartY + 5;

    // 1. TOTAL PRESUPUESTO
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(80, 80, 80);
    doc.text('Total presupuesto:', totalX - 50, currentTotY, { align: 'right' });
    doc.text(formatM(presupuesto.subtotal), totalX, currentTotY, { align: 'right' });

    // 2. LÍNEA DE DESCUENTO (si aplica)
    if (tieneDescuento) {
      const descPorcStr = descPorc.toFixed(2).replace('.', ',');
      const labelDesc = `Descuento (${descPorcStr}%):`;

      currentTotY += 5.5;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(220, 38, 38);
      doc.text(labelDesc, totalX - 50, currentTotY, { align: 'right' });
      doc.text(`-${formatM(descImp)}`, totalX, currentTotY, { align: 'right' });

      currentTotY += 3.2;
      doc.setDrawColor(200, 205, 215);
      doc.setLineWidth(0.35);
      doc.line(totalX - 75, currentTotY, totalX, currentTotY);
    }

    // 3. SUBTOTAL SIN IMPUESTOS
    currentTotY += 5.5;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(60, 65, 75);
    doc.text('Subtotal sin impuestos:', totalX - 50, currentTotY, { align: 'right' });
    doc.text(formatM(baseTrasDescuento), totalX, currentTotY, { align: 'right' });

    // 4. IVA
    currentTotY += 5.5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(80, 80, 80);
    if (ivaExento) {
      doc.text('IVA:', totalX - 50, currentTotY, { align: 'right' });
      doc.text('Exento (0%)', totalX, currentTotY, { align: 'right' });
    } else {
      doc.text(`IVA (${presupuesto.iva}%):`, totalX - 50, currentTotY, { align: 'right' });
      doc.text(formatM(baseTrasDescuento * presupuesto.iva / 100), totalX, currentTotY, { align: 'right' });
    }

    // 5. LÍNEA SEPARADORA Y TOTAL CON IMPUESTOS
    currentTotY += 3.8;
    doc.setDrawColor(40, 40, 40);
    doc.setLineWidth(0.4);
    doc.line(totalX - 65, currentTotY, totalX, currentTotY);

    currentTotY += 5.5;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(24, 24, 27);
    doc.text('TOTAL con impuestos:', totalX - 50, currentTotY, { align: 'right' });
    doc.text(formatM(presupuesto.total), totalX, currentTotY, { align: 'right' });
  }

  let currentBottomY = blockStartY + rowH + 4;

  if (ivaExento) {
    doc.setDrawColor(230, 220, 200);
    doc.setFillColor(255, 250, 243);
    doc.roundedRect(margen, currentBottomY, pageWidth - margen * 2, exencionH, 2.5, 2.5, 'FD');
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(7);
    doc.setTextColor(170, 110, 30);
    let exy = currentBottomY + 5;
    exencionSplit.forEach((line: string) => { doc.text(line, margen + 4, exy); exy += 4; });
    currentBottomY += exencionH + 4;
  }

  if (presupuesto.notas) {
    doc.setDrawColor(228, 231, 238);
    doc.setLineWidth(0.2);
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(margen, currentBottomY, notasFullW, notasH, 2.5, 2.5, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.2);
    doc.setTextColor(60, 65, 75);
    doc.text('NOTAS Y CONDICIONES', margen + 4, currentBottomY + 5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.8);
    doc.setTextColor(85, 90, 100);
    let nty = currentBottomY + 9.5;
    notasSplit.forEach((line: string) => {
      if (nty < currentBottomY + notasH - 2) {
        doc.text(line, margen + 4, nty);
        nty += 3.8;
      }
    });
  }

  const totalPages = (doc.internal as any).getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);

    // Cláusula de protección de datos (RGPD) alineada a la izquierda
    const textoRgpd = 'De acuerdo a lo establecido en la normativa de protección de datos, ABANFOC SL con CIF B16794679, le informa que tratará sus datos con la finalidad de llevar a cabo la gestión administrativa, facturación, contabilidad y obligaciones legales. Podrá ejercer sus derechos dirigiéndose a la dirección postal C/AMERICA, 16 B 08921 SANTA COLOMA DE GRAMENET (BARCELONA) o a través de abanfoc@abanfoc.es. Para información adicional podrá diríjase a abanfoc@abanfoc.es.';
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(4.8);
    doc.setTextColor(140, 145, 155);
    const anchoRgpd = pageWidth - margen * 2 - 22; // Deja espacio para la barra y la paginación a la derecha
    const rgpdSplit = doc.splitTextToSize(textoRgpd, anchoRgpd);
    const footerTopY = pageHeight - 16;
    let rgpdY = footerTopY;
    rgpdSplit.forEach((line: string) => {
      doc.text(line, margen, rgpdY);
      rgpdY += 2.2;
    });

    // Barra separadora vertical desplazada a la derecha
    const separatorX = pageWidth - margen - 18;
    doc.setDrawColor(210, 215, 225);
    doc.setLineWidth(0.35);
    doc.line(separatorX, footerTopY - 1, separatorX, footerTopY + 9);

    // Número de página alineado a la derecha en el margen derecho
    const rightMarginX = pageWidth - margen;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.8);
    doc.setTextColor(120, 125, 135);
    doc.text(`Pág. ${i} / ${totalPages}`, rightMarginX, footerTopY + 5, { align: 'right' });

    // Texto legal en vertical en el margen izquierdo del documento (bajado hacia la esquina inferior)
    const textoRegistro = 'ABANFOC S.L. Empresa inscrita en el registro mercantil de Barcelona, Tomo 48030, Folio 80 , Hoja 570011, Sección general Inscripción 1';
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(5.5);
    doc.setTextColor(115, 120, 130);
    // Bajado en el lateral izquierdo, iniciando en Y = 220 (+15 puntos) y extendiéndose hacia abajo
    doc.text(textoRegistro, 5.5, 220, { angle: 90 });
  }

  await reportProgress(95, 'Finalizando documento PDF...');
  if (presupuesto.returnBlob) {
    const pdfBlob = doc.output('blob');
    await reportProgress(100, '¡PDF generado!');
    return pdfBlob;
  }
  const filePrefix = esPdv 
    ? (esSinValorar ? 'Pedido_Sin_Valorar' : 'Pedido') 
    : (esSinValorar ? 'Presupuesto_Sin_Valorar' : 'Presupuesto');
  if (presupuesto.autoPrint) {
    try {
      doc.autoPrint();
      const blobUrl = doc.output('bloburl');
      const win = window.open(blobUrl, '_blank');
      if (!win) {
        doc.save(`${filePrefix}_${presupuesto.numeroPresupuesto || 'N-A'}.pdf`);
      }
      await reportProgress(100, '¡PDF generado y descargado!');
      return;
    } catch {
      doc.save(`${filePrefix}_${presupuesto.numeroPresupuesto || 'N-A'}.pdf`);
      await reportProgress(100, '¡PDF generado y descargado!');
      return;
    }
  }
  doc.save(`${filePrefix}_${presupuesto.numeroPresupuesto || 'N-A'}.pdf`);
  await reportProgress(100, '¡PDF generado y descargado!');
};

// ============ CONTRATO DE MANTENIMIENTO (ALTA / FINALIZACIÓN) ============
export const generarContratoMantenimientoPDF = async (
  contrato: {
    numeroContrato: string;
    tipo: 'alta' | 'baja';
    empresaContratante: string;
    fechaInicio: string;
    fechaFin?: string;
    indefinido?: boolean;
    centro: string;
    direccion?: string;
    sistemas: { nombre: string; mensual: boolean; trimestral: boolean; anual: boolean }[];
    mesesAnual?: string[];
    mesesTrimestral?: string[];
    personaSolicitante: string;
    firmaSolicitante?: string;
    motivoBaja?: string;
    fechaBaja?: string;
    personaBaja?: string;
    firmaBaja?: string;
    estadoContrato?: 'activo' | 'finalizado';
    fechaCreacion?: string;
  },
  viewOnly?: boolean
): Promise<string | void> => {
  const doc = new jsPDF('p', 'mm', 'a4');
  const pageWidth = doc.internal.pageSize.getWidth(); // 210 mm
  const margen = 15;

  const abanfocEmp = cargaDatosEmpresa('ABANFOC S.L.') || cargaDatosEmpresa('ABANFOC') || cargaDatosEmpresa('abanfoc');
  const empData = normalizarDatosEmpresa(abanfocEmp || 'ABANFOC S.L.');

  // Cabecera con Logo oficial de ABANFOC y datos fiscales
  let y = 10;
  try {
    const logoUrl = empData?.logoUrl || '/logo.png';
    let logoRaw = await fetchImageToBase64(logoUrl);
    if (!logoRaw && logoUrl !== '/logo.png') {
      logoRaw = await fetchImageToBase64('/logo.png');
    }
    if (logoRaw) {
      const { base64: logoData, format } = await optimizarImagenParaPDF(logoRaw, 800, 0.75);
      const props = doc.getImageProperties(logoData);
      const maxW = 55;
      const maxH = 18;
      const ratio = props.width / props.height;
      const lw = Math.min(maxW, maxH * ratio);
      const lh = lw / ratio;
      doc.addImage(logoData, format, pageWidth - margen - lw, y, lw, lh);
    }
  } catch (e) {
    console.error('Error cargando logotipo ABANFOC en contrato PDF:', e);
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(30, 30, 30);
  doc.text(empData?.nombre || 'ABANFOC S.L.', margen, y + 4);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(90, 90, 90);
  const empLoc = [empData?.cp, empData?.poblacion, empData?.provincia].filter(Boolean).join(', ');
  doc.text(`CIF: ${empData?.cif || 'B16794679'}  |  RASIC: ${empData?.rasic || '106001687'}`, margen, y + 9);
  doc.text(empData?.direccion || 'C/ America 16B Ático', margen, y + 13.5);
  if (empLoc) doc.text(empLoc, margen, y + 18);
  doc.text(`Tel: ${empData?.telefono || '651 019 229'}  |  ${empData?.correo || 'info@abanfoc.com'}`, margen, y + 22.5);

  y += 30;
  // Título principal y N.º de contrato en la misma línea por encima de la línea roja
  const esBaja = contrato.tipo === 'baja';
  const titulo = esBaja ? 'SOLICITUD DE FINALIZACIÓN DE CONTRATO' : 'CONTRATO DE SERVICIOS';
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  doc.setTextColor(25, 25, 25);
  doc.text(titulo, margen, y);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(128, 0, 32);
  doc.text(`N.º de contrato: ${contrato.numeroContrato || '—'}`, pageWidth - margen, y, { align: 'right' });
  y += 3;

  doc.setDrawColor(128, 0, 32);
  doc.setLineWidth(0.8);
  doc.line(margen, y, pageWidth - margen, y);
  y += 6;

  // Texto formal del acuerdo
  const formatFechaC = (iso?: string) => {
    if (!iso) return '—';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    return d.toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' });
  };

  const empNameStr = (contrato.empresaContratante || '—').trim();
  const maxFormalW = pageWidth - margen * 2;

  if (esBaja) {
    const restFormal = 'comunica y solicita formalmente la baja y finalización de los trabajos de mantenimiento contra incendios realizados por ABANFOC S.L. en el siguiente centro:';
    const formalTokens: { text: string; bold: boolean }[] = [
      ...['La', 'empresa'].map(w => ({ text: w, bold: false })),
      ...empNameStr.split(/\s+/).filter(Boolean).map(w => ({ text: w, bold: true })),
      ...restFormal.split(/\s+/).filter(Boolean).map(w => ({ text: w, bold: false })),
    ];

    doc.setFontSize(10);
    doc.setTextColor(40, 40, 40);
    let curX = margen;
    let curY = y;
    formalTokens.forEach((tok, idx) => {
      doc.setFont('helvetica', tok.bold ? 'bold' : 'normal');
      const spaceW = idx > 0 ? doc.getTextWidth(' ') : 0;
      const tokW = doc.getTextWidth(tok.text);
      if (curX > margen && curX + spaceW + tokW > margen + maxFormalW) {
        curX = margen;
        curY += 5;
      } else if (curX > margen) {
        curX += spaceW;
      }
      doc.text(tok.text, curX, curY);
      curX += tokW;
    });
    y = curY + 10;
  } else {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(30, 30, 30);
    doc.text('OBJETO DEL CONTRATO', margen, y);
    y += 5;

    const restParrafo1 = 'contrata los servicios de ABANFOC, S.L., empresa especializada en protección contra incendios, para la realización de trabajos de mantenimiento preventivo y correctivo de las instalaciones y sistemas de protección contra incendios existentes en el centro que se identifica a continuación, perteneciente a su cliente final.';
    const formalTokens: { text: string; bold: boolean }[] = [
      ...['La', 'empresa'].map(w => ({ text: w, bold: false })),
      ...empNameStr.split(/\s+/).filter(Boolean).map(w => ({ text: w, bold: true })),
      ...restParrafo1.split(/\s+/).filter(Boolean).map(w => ({ text: w, bold: false })),
    ];

    doc.setFontSize(8.8);
    doc.setTextColor(40, 40, 40);
    let curX = margen;
    let curY = y;
    formalTokens.forEach((tok, idx) => {
      doc.setFont('helvetica', tok.bold ? 'bold' : 'normal');
      const spaceW = idx > 0 ? doc.getTextWidth(' ') : 0;
      const tokW = doc.getTextWidth(tok.text);
      if (curX > margen && curX + spaceW + tokW > margen + maxFormalW) {
        curX = margen;
        curY += 4.2;
      } else if (curX > margen) {
        curX += spaceW;
      }
      doc.text(tok.text, curX, curY);
      curX += tokW;
    });
    curY += 5.5;

    doc.setFont('helvetica', 'normal');
    const parrafo2 = 'Los servicios se realizarán por encargo de la empresa contratante, de conformidad con la normativa vigente aplicable y con el alcance y las condiciones establecidos en el presente contrato en base al presupuesto previo enviado y aceptado.';
    const p2Lines = doc.splitTextToSize(parrafo2, maxFormalW);
    doc.text(p2Lines, margen, curY);
    curY += p2Lines.length * 4.2 + 1.5;

    const parrafo3 = 'La empresa contratante será la responsable del cumplimiento de las obligaciones económicas derivadas de los servicios prestados por ABANFOC, S.L., a quien corresponderá emitir las facturas a nombre de dicha empresa, con independencia de la relación comercial existente entre esta y su cliente final, así como del cobro de los servicios por parte de aquella.';
    const p3Lines = doc.splitTextToSize(parrafo3, maxFormalW);
    doc.text(p3Lines, margen, curY);
    curY += p3Lines.length * 4.2;

    y = curY + 5;
  }

  // Datos del contrato (con meses de revisión debajo de las fechas de inicio y finalización)
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(115, 115, 115);
  doc.text('DATOS DEL CONTRATO Y CENTRO', margen, y);
  doc.setDrawColor(210, 210, 210);
  doc.setLineWidth(0.3);
  doc.line(margen, y + 1.8, pageWidth - margen, y + 1.8);
  y += 6.5;

  const mesesAnualTxt = Array.isArray(contrato.mesesAnual) && contrato.mesesAnual.length > 0
    ? contrato.mesesAnual.join(', ')
    : '';
  const mesesTrimTxt = Array.isArray(contrato.mesesTrimestral) && contrato.mesesTrimestral.length > 0
    ? contrato.mesesTrimestral.join(', ')
    : '';

  const campos: { label: string; val: string; color?: [number, number, number] }[] = esBaja
    ? [
        { label: 'Empresa solicitante:', val: contrato.empresaContratante || '—' },
        { label: 'Centro de trabajo:', val: contrato.centro || '—' },
        ...(contrato.direccion ? [{ label: 'Dirección completa:', val: contrato.direccion }] : []),
        { label: 'Fecha de finalización:', val: formatFechaC(contrato.fechaFin || contrato.fechaInicio) },
        ...(contrato.motivoBaja ? [{ label: 'Motivo / Observaciones:', val: contrato.motivoBaja }] : []),
      ]
    : [
        { label: 'Empresa contratante:', val: contrato.empresaContratante || '—' },
        { label: 'Centro de trabajo:', val: contrato.centro || '—' },
        { label: 'Dirección completa:', val: contrato.direccion || '—' },
        { label: 'Fecha inicio contrato:', val: formatFechaC(contrato.fechaInicio) },
        { label: 'Finalización de contrato:', val: contrato.indefinido ? 'Indefinido hasta nueva orden' : formatFechaC(contrato.fechaFin) },
        ...(mesesAnualTxt ? [{ label: 'Mes revisión anual:', val: mesesAnualTxt, color: [22, 101, 52] as [number, number, number] }] : []),
        ...(mesesTrimTxt ? [{ label: 'Meses revisiones trimestrales:', val: mesesTrimTxt, color: [180, 83, 9] as [number, number, number] }] : []),
      ];

  const valX = margen + 46;
  const valMaxW = pageWidth - margen * 2 - 46;
  campos.forEach(({ label, val, color }) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(90, 90, 90);
    doc.text(label, margen, y);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...(color || [30, 30, 30]));
    const valLines = doc.splitTextToSize(val, valMaxW);
    doc.text(valLines, valX, y);
    y += Math.max(5, valLines.length * 4.2 + 1.2);
  });

  y += 3;

  // Tabla de sistemas y periodicidad (solo para Alta)
  if (!esBaja && contrato.sistemas && contrato.sistemas.length > 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(115, 115, 115);
    doc.text('SISTEMAS Y PERIODICIDAD DEL MANTENIMIENTO', margen, y);
    doc.setDrawColor(210, 210, 210);
    doc.setLineWidth(0.3);
    doc.line(margen, y + 1.8, pageWidth - margen, y + 1.8);
    y += 5;

    autoTable(doc, {
      startY: y,
      margin: { left: margen, right: margen },
      head: [['Sistema contra incendios', 'Mensual', 'Trimestral', 'Anual']],
      body: contrato.sistemas.map(s => [
        s.nombre,
        s.mensual ? 'X' : '',
        s.trimestral ? 'X' : '',
        s.anual ? 'X' : '',
      ]),
      theme: 'grid',
      headStyles: {
        fillColor: [30, 30, 35],
        textColor: [255, 255, 255],
        fontSize: 8,
        fontStyle: 'bold',
        halign: 'center',
        cellPadding: { top: 1.4, bottom: 1.4, left: 2.5, right: 2.5 }
      },
      columnStyles: {
        0: { halign: 'left', cellWidth: 'auto', fontStyle: 'bold', textColor: [40, 40, 40] },
        1: { halign: 'center', cellWidth: 26, fontStyle: 'bold', textColor: [180, 0, 30] },
        2: { halign: 'center', cellWidth: 26, fontStyle: 'bold', textColor: [180, 0, 30] },
        3: { halign: 'center', cellWidth: 26, fontStyle: 'bold', textColor: [180, 0, 30] },
      },
      styles: {
        fontSize: 7.5,
        cellPadding: { top: 1.1, bottom: 1.1, left: 2.5, right: 2.5 },
      }
    });

    y = (doc as any).lastAutoTable?.finalY ? (doc as any).lastAutoTable.finalY + 6 : y + 24;
  }

  // Solicitante, Firmas y Sello de ABANFOC en la misma fila horizontal
  if (y + 52 > 280) {
    doc.addPage();
    y = 20;
  }

  const tieneBaja = Boolean(contrato.firmaBaja || contrato.estadoContrato === 'finalizado' || esBaja);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(115, 115, 115);
  doc.text('CONFORMIDAD Y FIRMAS (ALTA Y FINALIZACIÓN)', margen, y);
  doc.setDrawColor(210, 210, 210);
  doc.setLineWidth(0.3);
  doc.line(margen, y + 1.8, pageWidth - margen, y + 1.8);
  y += 6;

  const boxW = 56;
  const boxH = 21;
  const leftX = margen;          // 15
  const midX = margen + 62;      // 77
  const rightX = margen + 124;   // 139

  // 1. Firma de Alta (sin marco)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(40, 40, 40);
  doc.text('Firma de Alta del Contrato', leftX, y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(80, 80, 80);
  doc.text(`Solicitante: ${contrato.personaSolicitante || '—'}`, leftX, y + 4, { maxWidth: boxW });
  if (contrato.firmaSolicitante) {
    await dibujarFirmaAjustada(doc, contrato.firmaSolicitante, leftX + 2, y + 7.5, boxW - 4, boxH - 2);
  }
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(110, 110, 110);
  doc.text(`Fecha alta: ${formatFechaC(contrato.fechaInicio || contrato.fechaCreacion)}`, leftX, y + 31.5);

  // 2. Firma de Baja / Finalización (sin marco)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(tieneBaja ? 180 : 120, tieneBaja ? 0 : 120, tieneBaja ? 30 : 120);
  doc.text('Firma de Baja / Finalización', midX, y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(80, 80, 80);
  doc.text(`Solicitante: ${tieneBaja ? (contrato.personaBaja || contrato.personaSolicitante || '—') : 'Pendiente (vigente)'}`, midX, y + 4, { maxWidth: boxW });
  if (contrato.firmaBaja) {
    await dibujarFirmaAjustada(doc, contrato.firmaBaja, midX + 2, y + 7.5, boxW - 4, boxH - 2);
  }
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(110, 110, 110);
  if (tieneBaja) {
    doc.text(`Fecha baja: ${formatFechaC(contrato.fechaBaja || contrato.fechaFin)}`, midX, y + 31.5);
  } else {
    doc.text('Fecha baja: —', midX, y + 31.5);
  }

  // 3. Sello de la empresa ABANFOC en la misma fila (sin marco y más grande)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(40, 40, 40);
  doc.text('Sello ABANFOC S.L.', rightX, y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 100, 100);
  doc.text('Empresa mantenedora', rightX, y + 4, { maxWidth: boxW });
  if ((tieneBaja || contrato.firmaSolicitante) && empData?.selloUrl) {
    try {
      const selloRaw = await fetchImageToBase64(empData.selloUrl);
      if (selloRaw) {
        const { base64: selloBase64, format } = await optimizarImagenParaPDF(selloRaw, 800, 0.75);
        const selloProps = doc.getImageProperties(selloBase64);
        const maxSelloW = 62;
        const maxSelloH = 30;
        const ratio = selloProps.width / selloProps.height;
        const selloW = Math.min(maxSelloW, maxSelloH * ratio);
        const selloH = selloW / ratio;
        const sx = Math.min(rightX + (boxW - selloW) / 2, pageWidth - margen - selloW);
        const sy = y + 5.5;
        doc.addImage(selloBase64, format, sx, sy, selloW, selloH);
      }
    } catch (e) {
      console.warn('Error cargando sello en contrato PDF:', e);
    }
  }

  // Confirmación al pie de página alineada a la izquierda con tick verde (sin numeración "Página X de Y")
  const totalPages = (doc.internal as any).getNumberOfPages();
  doc.setPage(totalPages);

  const tieneConfirmacion = tieneBaja || Boolean(contrato.firmaSolicitante);
  if (tieneConfirmacion) {
    const tickY = tieneBaja ? 278.5 : 276.5;
    let textX = margen;
    try {
      const tickRaw = await fetchImageToBase64('/tick-verde.jpg');
      if (tickRaw) {
        const { base64: tickBase64, format } = await optimizarImagenParaPDF(tickRaw, 800, 0.75);
        doc.addImage(tickBase64, format, margen, tickY, 8.5, 8.5);
        textX = margen + 10.5;
      }
    } catch (e) {
      console.warn('Error cargando tick verde en contrato PDF:', e);
    }

    const footerMaxW = pageWidth - margen - textX;
    if (tieneBaja) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(22, 101, 52);
      doc.text('Realizada la baja de forma correcta', textX, 281);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.8);
      doc.setTextColor(25, 25, 25);
      const bajaLines = doc.splitTextToSize(
        'No se realizarán más planificaciones para los mantenimientos contra incendios en este centro.',
        footerMaxW
      );
      doc.text(bajaLines, textX, 285);
    } else if (contrato.firmaSolicitante) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(22, 101, 52);
      doc.text('Realizada el alta de los servicios de forma correcta.', textX, 279);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(25, 25, 25);
      const altaLines = doc.splitTextToSize(
        'Se incluirán los datos en el sistema para realizar planificaciones automáticas de los sistemas contra incendios para realizar mantenimientos periódicos autorizados desde la firma de este contrato.',
        footerMaxW
      );
      doc.text(altaLines, textX, 283);
    }
  }

  const fileName = `${esBaja ? 'Baja_Contrato' : 'Contrato'}_${contrato.numeroContrato || 'CTR'}.pdf`;
  if (viewOnly) {
    return doc.output('bloburl').toString();
  }
  doc.save(fileName);
};