import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, collection, getDocs, getDoc, query, where, orderBy, addDoc, doc, updateDoc, setDoc, deleteDoc, onSnapshot } from "firebase/firestore";
import { getStorage, ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { generarAlbaranPDF } from "./pdfGenerator";

const firebaseConfig = {
  apiKey: "AIzaSyAqxTDdTXikySejIXDDIjm1ZYzlmZXS0zs",
  authDomain: "app-abanfoc-v1.firebaseapp.com",
  projectId: "app-abanfoc-v1",
  storageBucket: "app-abanfoc-v1.firebasestorage.app",
  messagingSenderId: "468455047562",
  appId: "1:468455047562:web:3d8fb53011ca4b1718c873",
  measurementId: "G-JW0T2BFDY8"
};

export interface SistemaCategoria {
  id: string;
  nombre: string;
  imagenUrl?: string;
  tipos?: { id: string; nombre: string }[];
}
export interface SistemaEquipo {
  id: string;
  idCategoria: string;
  codigo: string;
  nombre: string;
  familia: string;
  revisable: boolean;
}

export interface Articulo {
  id: string;
  codigo: string;
  nombre: string;
  familiaId?: string;
  familia: string;
  precioCompra: number;
  precioVenta: number;
  revisable: boolean;
  fotoUrl?: string;
  tipo?: string;
  modelo?: string;
  cantidad?: number;
  estado?: 'Nuevo' | 'Usado' | 'Reparado' | string;
  observaciones?: string;
}

export interface Familia {
  id: string;
  nombre: string;
}

export interface Tecnico {
  id: string;
  nombre: string;
  apellidos: string;
  _docId?: string;
  habilitacion?: string;
  [key: string]: any;
}

export interface Pedido {
  id: string;
  empresaId: string;
  clienteId: string;
  centroId: string;
  titulo: string;
  fechaCreacion: string;
  fechaPrevista?: string;
  tipoPedido?: 'Reparación' | 'Instalación' | '';
  items: { cantidad: number; concepto: string; descripcion: string; precioUnidad: number; subtotal: number; }[];
  estado: 'Pendiente' | 'En Proceso' | 'Completado';
  presupuestoId?: string;
  numeroPedido?: string;
  notas?: string;
  tareaGeneradaId?: string;
  _docId?: string;
}

export interface Albaran {
  id: string;
  empresaId: string;
  clienteId: string;
  centroId: string;
  fechaCreacion: string;
  items: { cantidad: number; concepto: string; descripcion: string; precioUnidad: number; descuento?: number; subtotal: number; }[];
  nombreFirmante: string;
  tecnicoId: string;
  facturado: boolean;
  firmaCliente?: string;
  firmaTecnico?: string;
  numeroMantenimiento?: string;
  parteId?: string;
  reparacionId?: string;
  instalacionId?: string;
  urgenciaId?: string;
  numeroPedido?: string;
  titulo?: string;
  periodicidad?: string;
  clienteNombreLibre?: string;
  centroNombreLibre?: string;
  tipoAlbaran?: 'revision' | 'trabajo' | 'facturacion';
  albaranRelacionadoId?: string;
  sinValorar?: boolean;
  _docId?: string;
}

export interface TrabajoConfig {
  id: string;
  opciones: string[];
}

export interface Cliente {
  id: string;
  nombre: string;
  cif?: string;
  direccion?: string;
  poblacion?: string;
  cp?: string;
  provincia?: string;
  telefono?: string;
  contacto?: string;
  correo?: string;
  correoGeneral?: string;
  correoAdministracion?: string;
  correoFacturacion?: string;
  correoMantenimiento?: string;
  correoCompras?: string;
  correoPedidos?: string;
  correoOtro?: string;
}

export interface Centro {
  _docId?: string;
  id: string;
  clienteId: string;
  nombre: string;
  direccion?: string;
  poblacion?: string;
  provincia?: string;
  telefono?: string;
  empresaId?: string;
  periodicidad?: string[];
  mesesRevision?: string[];
  tecnicoId?: string;
  numeroContrato?: string;
  fechaInicioContrato?: string;
  fechaFinContrato?: string;
  importeAnualContrato?: string;
  observacionesContrato?: string;
  sistemasContrato?: string[];
  precioAnualContrato?: string;
  precioTrimestralContrato?: string;
  precioMensualContrato?: string;
  tipoModalidadContrato?: 'cuota_fija' | 'por_sistema';
  preciosSistemasContrato?: Record<string, string>;
  preciosSistemasAnualContrato?: Record<string, string>;
  preciosSistemasTrimestralContrato?: Record<string, string>;
  formaPagoContrato?: string;
  comentariosTecnico?: string;
  comentariosPrivados?: string;
  formaPago?: string;
  vencimiento?: string;
  iban?: string;
  notas?: string;
  correo?: string;
  correoGeneral?: string;
  correoAdministracion?: string;
  correoFacturacion?: string;
  correoMantenimiento?: string;
  correoCompras?: string;
  correoPedidos?: string;
  correoOtro?: string;
}

export interface Equipo {
  id: string;
  centroId: string;
}

export interface Empresa {
  _docId?: string;
  id?: string;
  nombre: string;
  direccion?: string;
  localidad?: string;
  poblacion?: string;
  codigoPostal?: string;
  cp?: string;
  cif?: string;
  rasic?: string;
  telefono?: string;
  email?: string;
  correo?: string;
  logoUrl?: string;
  selloUrl?: string;
}

// ─── PRESUPUESTO Interfaces ──────────────────────────────────────────────

export interface ImpuestoConfig {
  id: string;
  iva: number;
  exento: boolean;
  _docId?: string;
}

export interface PresupuestoLinea {
  id: string;
  tipo: 'articulo' | 'servicio' | 'manual' | 'capitulo';
  codigo?: string;
  concepto: string;
  descripcion?: string;
  familia?: string;
  fotoUrl?: string;
  cantidad: number;
  precioUnidad: number;
  subtotal: number;
  capitulo?: string;
  capituloId?: string;
}

export interface PresupuestoSeguimientoEvento {
  tipo: 'envio' | 'visita' | 'descarga_pdf' | 'firmado' | 'rechazado';
  fecha: string;
  detalle?: string;
}

export interface PresupuestoSeguimiento {
  tokenAcceso?: string;
  enlaceUrl?: string;
  fechaEnvio?: string;
  destinatarioEmail?: string;
  enviadoPor?: string;
  primeraApertura?: string;
  ultimaApertura?: string;
  visitasCount?: number;
  descargasCount?: number;
  firmado?: {
    nombre: string;
    dni: string;
    fecha: string;
    firmaBase64?: string;
  };
  eventos?: PresupuestoSeguimientoEvento[];
}

export interface Presupuesto {
  id: string;
  titulo: string;
  numeroPresupuesto?: string;
  clienteId: string;
  nombreCliente?: string;
  centroId?: string;
  fechaCreacion: string;
  fechaValidez?: string;
  estado: 'Borrador' | 'Enviado' | 'Descargado y enviado fuera de Salamandra' | 'En espera' | 'Aprobado' | 'Rechazado';
  lineas: PresupuestoLinea[];
  subtotal: number;
  descuentoPorcentaje?: number;
  descuentoImporte?: number;
  iva: number;
  total: number;
  notas?: string;
  usuarioRealizado?: string;
  _docId?: string;
  seguimiento?: PresupuestoSeguimiento;
  pedidoId?: string;
  tipoTrabajo?: 'Reparación' | 'Instalación' | 'Prueba técnica' | string;
  anomaliasReporte?: any[];
  documentosAdjuntos?: any[];
}

const app = initializeApp(firebaseConfig);
let analytics;
try {
  analytics = getAnalytics(app);
} catch (e) {
  console.warn('Firebase Analytics not available in this environment:', e);
}
const storage = getStorage(app);
const db = initializeFirestore(app, {
  localCache: persistentLocalCache({
    tabManager: persistentMultipleTabManager()
  })
});

export async function addUserToFirestore(user: { nombre: string; apellidos: string; rol: string; password: string }) {
  try {
    const col = collection(db, 'usuarios');
    const docRef = await addDoc(col, {
      nombre: user.nombre,
      apellidos: user.apellidos,
      rol: user.rol,
      contraseña: user.password
    });
    console.info('addUserToFirestore: created', docRef.id, user.nombre);
    return { id: docRef.id, ...user };
  } catch (e) {
    console.error('addUserToFirestore error:', e);
    throw e;
  }
}

export function subscribeTecnicos(callback: (tecnicos: Tecnico[]) => void) {
  try {
    const col = collection(db, 'tecnicos');
    const unsub = onSnapshot(col, (snap) => {
      const items = snap.docs.map(d => {
        const data = d.data();
        return {
          _docId: d.id,
          id: data?.id?.trim() || d.id,
          nombre: data?.nombre ?? '',
          apellidos: data?.apellidos ?? '',
          ...data
        };
      }) as any[];
      callback(items);
    }, (err) => {
      console.error('subscribeTecnicos error:', err);
      callback([]);
    });
    return unsub;
  } catch (e) {
    console.error('subscribeTecnicos error:', e);
    return () => {};
  }
}

export async function saveTecnico(tecnico: Tecnico) {
  try {
    const cleanTecnico = {
      id: tecnico.id || '',
      nombre: tecnico.nombre,
      apellidos: tecnico.apellidos,
      habilitacion: tecnico.habilitacion || '',
      updatedAt: new Date().toISOString()
    };

    if (!tecnico._docId) {
      const ref = await addDoc(collection(db, 'tecnicos'), cleanTecnico);
      const savedTecnico = { ...cleanTecnico, id: cleanTecnico.id || ref.id };
      console.info('saveTecnico: created', ref.id, savedTecnico.nombre);
      return { _docId: ref.id, ...savedTecnico };
    }

    const ref = doc(db, 'tecnicos', tecnico._docId);
    await setDoc(ref, cleanTecnico, { merge: true });
    console.info('saveTecnico: updated', ref.id, cleanTecnico.nombre);
    return { _docId: ref.id, ...cleanTecnico };
  } catch (e) {
    console.error('saveTecnico error:', e);
    throw e;
  }
}

export async function deleteTecnico(id: string) {
  try {
    const ref = doc(db, 'tecnicos', id);
    await deleteDoc(ref);
    return true;
  } catch (e) {
    console.error('deleteTecnico error:', e);
    throw e;
  }
}

export async function verifyUser(username: string, password: string) {
  const cleanUsername = username.trim().toLowerCase();
  const cleanPassword = password.trim();

  if (!cleanUsername || !cleanPassword) return null;

  const checkUserMatch = (data: any, docId?: string) => {
    if (!data) return null;
    const uUsuario = (data['usuario'] ?? '').toString().trim().toLowerCase();
    const uNombre = (data['nombre'] ?? '').toString().trim().toLowerCase();
    const uApellidos = (data['apellidos'] ?? '').toString().trim().toLowerCase();
    const uFullName = `${uNombre} ${uApellidos}`.trim().toLowerCase();
    const uEmail = (data['email'] ?? '').toString().trim().toLowerCase();

    const storedPassword = (
      data['contraseña'] ??
      data['contrasena'] ??
      data['password'] ??
      data['clave'] ??
      ''
    ).toString().trim();

    // Solo coincide si el nombre/usuario introducido coincide exactamente con el usuario registrado
    const isUserMatch = (
      (uUsuario !== '' && uUsuario === cleanUsername) ||
      (uNombre !== '' && uNombre === cleanUsername) ||
      (uFullName !== '' && uFullName === cleanUsername) ||
      (uEmail !== '' && uEmail === cleanUsername)
    );

    // La contraseña debe coincidir estrictamente con la configurada en Firebase
    const isPassMatch = storedPassword !== '' && storedPassword === cleanPassword;

    if (isUserMatch && isPassMatch) {
      const nombre = data['nombre'] ?? data['usuario'] ?? username;
      const apellidos = data['apellidos'] ?? '';
      
      let rawRol = (data['rol'] ?? '').toString().trim().toLowerCase();
      if (!rawRol) {
        if (cleanUsername.includes('super')) rawRol = 'super-administrador';
        else if (cleanUsername.includes('admin')) rawRol = 'administrador';
        else rawRol = 'tecnico';
      }
      if (rawRol === 'administracion' || rawRol === 'administración' || rawRol === 'admin') {
        rawRol = 'administrador';
      } else if (rawRol === 'superadministrador' || rawRol === 'superusuario' || rawRol === 'super_administrador' || rawRol === 'super-usuario') {
        rawRol = 'super-administrador';
      }

      return {
        id: docId || data.id || data._docId || 'user_' + Date.now(),
        nombre,
        apellidos,
        rol: rawRol
      };
    }
    return null;
  };

  // 1. Consultar estrictamente en Firestore (colección 'usuarios')
  try {
    const col = collection(db, 'usuarios');
    console.info('verifyUser: buscando usuario en Firestore colección "usuarios":', username);

    const snap = await getDocs(col);
    if (!snap.empty) {
      const allUsers = snap.docs.map(doc => ({ _docId: doc.id, ...doc.data() }));
      try {
        localStorage.setItem('firecheck_db_usuarios', JSON.stringify(allUsers));
      } catch (err) {
        console.warn('No se pudo guardar la lista de usuarios en localStorage:', err);
      }

      for (const doc of snap.docs) {
        const match = checkUserMatch(doc.data(), doc.id);
        if (match) {
          console.info('verifyUser: login exitoso en Firestore para', match.nombre, 'rol:', match.rol);
          return match;
        }
      }
    }
  } catch (e) {
    console.warn('verifyUser: Firestore inaccesible o inestable (modo offline):', e);
  }

  // 2. Fallback offline estricto: Consultar en caché local de usuarios de Firestore (firecheck_db_usuarios)
  try {
    const stored = localStorage.getItem('firecheck_db_usuarios');
    if (stored) {
      const parsed = JSON.parse(stored);
      if (Array.isArray(parsed)) {
        for (const u of parsed) {
          const match = checkUserMatch(u, u._docId || u.id);
          if (match) {
            console.info('verifyUser (offline fallback): login exitoso desde memoria local para', match.nombre, 'rol:', match.rol);
            return match;
          }
        }
      }
    }
  } catch (e) {
    console.error('verifyUser fallback error:', e);
  }

  console.warn('verifyUser: credenciales incorrectas para el usuario:', username);
  return null;
}

export const subscribeIngeniero = (onUpdate: (data: any) => void) => {
  const q = query(collection(db, 'ingeniero'));
  return onSnapshot(q, (snapshot) => {
    const data = snapshot.docs.map(doc => ({ 
      _docId: doc.id, 
      ...doc.data() 
    }));
    onUpdate(data[0] || null);
  });
};

export const saveIngeniero = async (id: string | null, data: any) => {
  if (id) {
    const docRef = doc(db, 'ingeniero', id);
    await updateDoc(docRef, data);
  } else {
    await addDoc(collection(db, 'ingeniero'), data);
  }
};

export const subscribeEmpresa = (onUpdate: (data: any) => void) => {
  const q = query(collection(db, 'empresa'));
  return onSnapshot(q, (snapshot) => {
    const data = snapshot.docs.map(doc => ({ 
      _docId: doc.id, 
      ...doc.data() 
    }));
    onUpdate(data[0] || null);
  });
};

export const subscribeEmpresas = (onUpdate: (data: Empresa[]) => void) => {
  const q = query(collection(db, 'empresa'));
  return onSnapshot(q, (snapshot) => {
    const data = snapshot.docs.map(doc => ({ 
      _docId: doc.id, 
      ...doc.data() 
    })) as Empresa[];
    try {
      localStorage.setItem('firecheck_db_empresas', JSON.stringify(data));
    } catch {
      // ignore
    }
    onUpdate(data);
  });
};

/**
 * Devuelve el ID de la empresa mantenedora por defecto priorizando siempre 'ABANFOC'.
 */
export const obtenerEmpresaPorDefecto = (listaEmpresas?: Empresa[]): string => {
  let arr = listaEmpresas;
  if (!arr || arr.length === 0) {
    try {
      const local = JSON.parse(localStorage.getItem('firecheck_db_empresas') || localStorage.getItem('firecheck_db_empresa') || '[]');
      if (Array.isArray(local) && local.length > 0) {
        arr = local;
      }
    } catch {
      // ignore
    }
  }
  if (!arr || arr.length === 0) return '';
  const abanfoc = arr.find(e => e && e.nombre && typeof e.nombre === 'string' && /abanfoc/i.test(e.nombre));
  if (abanfoc) {
    return (abanfoc as any)._docId || abanfoc.id || '';
  }
  return (arr[0] as any)._docId || arr[0].id || '';
};

/**
 * Obtiene el objeto de Empresa correspondiente a Avanfoc / Abanfoc.
 */
export const obtenerEmpresaAvanfoc = (listaEmpresas?: Empresa[]): Empresa | undefined => {
  let arr = listaEmpresas;
  if (!arr || arr.length === 0) {
    try {
      const local = JSON.parse(localStorage.getItem('firecheck_db_empresas') || localStorage.getItem('firecheck_db_empresa') || '[]');
      if (Array.isArray(local) && local.length > 0) {
        arr = local;
      }
    } catch {
      // ignore
    }
  }
  if (!arr || arr.length === 0) return undefined;
  return arr.find(e => e && e.nombre && typeof e.nombre === 'string' && /(?:abanfoc|avanfoc)/i.test(e.nombre)) || arr[0];
};

/**
 * Comprueba si una empresa dada (por objeto o id) es Avanfoc / Abanfoc.
 */
export const esEmpresaAvanfoc = (empresa?: Empresa | Record<string, any> | string, listaEmpresas?: Empresa[]): boolean => {
  if (!empresa) return false;
  if (typeof empresa === 'string') {
    if (/(?:abanfoc|avanfoc)/i.test(empresa)) return true;
    let arr = listaEmpresas;
    if (!arr || arr.length === 0) {
      try {
        const local = JSON.parse(localStorage.getItem('firecheck_db_empresas') || localStorage.getItem('firecheck_db_empresa') || '[]');
        if (Array.isArray(local) && local.length > 0) arr = local;
      } catch { }
    }
    const found = arr?.find(e => e.id === empresa || (e as any)._docId === empresa);
    return found ? /(?:abanfoc|avanfoc)/i.test(found.nombre || '') : false;
  }
  return /(?:abanfoc|avanfoc)/i.test(empresa.nombre || '');
};

export const subscribeTrabajos = (onUpdate: (data: TrabajoConfig[]) => void) => {
  const q = query(collection(db, 'trabajos'));
  return onSnapshot(q, (snapshot) => {
    const data = snapshot.docs.map(doc => {
      const docData = doc.data();
      return {
        id: doc.id,
        opciones: Object.keys(docData).filter(k => k !== 'id' && k !== '_docId')
      };
    });
    // Sort by id for consistent display
    data.sort((a, b) => a.id.localeCompare(b.id));
    onUpdate(data);
  });
};

export const saveEmpresa = async (id: string | null, data: Empresa) => {
  if (id) {
    const docRef = doc(db, 'empresa', id);
    await updateDoc(docRef, data as Record<string, any>);
  } else {
    await addDoc(collection(db, 'empresa'), data);
  }
};

export const deleteEmpresa = async (id: string) => {
  const docRef = doc(db, 'empresa', id);
  await deleteDoc(docRef);
};

export const uploadFile = async (file: File, path: string) => {
  try {
    const storageRef = ref(storage, path);
    await uploadBytes(storageRef, file);
    return await getDownloadURL(storageRef);
  } catch (error) {
    console.error("Error al subir archivo a Firebase Storage:", error);
    throw error;
  }
};

export function subscribeClientes(callback: (clientes: Cliente[]) => void) {
  try {
    const col = collection(db, 'clientes');
    return onSnapshot(col, (snap) => {
      const items = snap.docs.map(d => ({ id: d.id, ...d.data() })) as Cliente[];
      callback(items);
    });
  } catch (e) {
    console.error('subscribeClientes error:', e);
    return () => {};
  }
}

export async function addCentro(centro: Centro) {
  try {
    const col = collection(db, 'centros');
    const ref = await addDoc(col, { ...centro, updatedAt: new Date().toISOString() });
    console.info('addCentro: added new document', ref.id, 'data:', centro);
    return { _docId: ref.id, ...centro };
  } catch (e) {
    console.error('addCentro error:', e);
    throw e;
  }
}

export async function updateCentro(id: string, centro: Centro) {
  try {
    const ref = doc(db, 'centros', id);
    await setDoc(ref, { ...centro, updatedAt: new Date().toISOString() }, { merge: true });
    const centroId = centro.id ?? id;
    return { _docId: id, ...centro, id: centroId };
  } catch (e) {
    console.error('updateCentro error:', e);
    throw e;
  }
}

export async function saveContrato(centroDocId: string, contratoData: any) {
  try {
    const ref = doc(db, 'contratos', centroDocId);
    await setDoc(ref, {
      ...contratoData,
      centroId: centroDocId,
      updatedAt: new Date().toISOString()
    }, { merge: true });
    return true;
  } catch (e) {
    console.error('saveContrato error:', e);
    throw e;
  }
}

export async function syncContratosExistentes(centros: Centro[]) {
  try {
    const contratosCol = collection(db, 'contratos');
    const snap = await getDocs(contratosCol);
    const existingContractDocIds = new Set(snap.docs.map(d => d.id));

    for (const centro of centros) {
      const docId = centro._docId || centro.id;
      if (centro.numeroContrato && !existingContractDocIds.has(docId)) {
        console.info('Sincronizando contrato para el centro:', centro.nombre);
        const ref = doc(db, 'contratos', docId);
        await setDoc(ref, {
          clienteId: centro.clienteId || '',
          numeroContrato: centro.numeroContrato,
          fechaInicioContrato: centro.fechaInicioContrato || '',
          fechaFinContrato: centro.fechaFinContrato || '',
          importeAnualContrato: centro.importeAnualContrato || '',
          observacionesContrato: centro.observacionesContrato || '',
          periodicidad: centro.periodicidad || [],
          sistemasContrato: (centro as any).sistemasContrato || (centro.observacionesContrato ? centro.observacionesContrato.split(', ').filter(Boolean) : []),
          precioAnualContrato: (centro as any).precioAnualContrato || '',
          precioTrimestralContrato: (centro as any).precioTrimestralContrato || '',
          precioMensualContrato: (centro as any).precioMensualContrato || '',
          centroId: docId,
          updatedAt: new Date().toISOString()
        }, { merge: true });
      }
    }
  } catch (e) {
    console.error('Error in syncContratosExistentes:', e);
  }
}

export async function deleteCentro(id: string) {
  try {
    const ref = doc(db, 'centros', id);
    await deleteDoc(ref);
    return true;
  } catch (e) {
    console.error('deleteCentro error:', e);
    throw e;
  }
}

export async function getCentros(): Promise<Centro[]> {
  try {
    const col = collection(db, 'centros');
    const snap = await getDocs(col);
    return snap.docs.map(d => {
      const data = d.data() as any;
      return { _docId: d.id, id: data?.id ?? d.id, ...data };
    });
  } catch (e) {
    console.error('getCentros error:', e);
    throw e;
  }
}

export function subscribeCentros(callback: (centros: Centro[]) => void) {
  try {
    const col = collection(db, 'centros');
    const unsub = onSnapshot(col, (snap) => {
      console.info('subscribeCentros: snapshot received, size=', snap.size);
      const rawItems = snap.docs.map(d => {
        const data = d.data() as any;
        return { _docId: d.id, id: data?.id ?? d.id, ...data } as Centro;
      });

      // Desduplicar centros por código id único
      const seenIds = new Set<string>();
      const items: Centro[] = [];
      for (const item of rawItems) {
        const uniqueKey = item.id || item._docId;
        if (uniqueKey && !seenIds.has(uniqueKey)) {
          seenIds.add(uniqueKey);
          items.push(item);
        }
      }

      console.info('subscribeCentros: items=', items);
      callback(items);
    }, (err) => {
      console.error('subscribeCentros error:', err);
      callback([]);
    });
    return unsub;
  } catch (e) {
    console.error('subscribeCentros error:', e);
    return () => {};
  }
}

export function getCollectionName(catNombre: string) {
  return catNombre
    .replace(/^sistema\s+/i, '')
    .toLowerCase()
    .trim()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, '_');
}

export async function addSistemaCategoria(categoria: SistemaCategoria) {
  try {
    const systemId = getCollectionName(categoria.nombre);
    const ref = doc(db, 'sistemas', systemId);
    const data: any = { 
      id: systemId, 
      nombre: categoria.nombre.toUpperCase(), 
      updatedAt: new Date().toISOString() 
    };
    if (categoria.imagenUrl) {
      data.imagenUrl = categoria.imagenUrl;
    }
    await setDoc(ref, data);
    return { id: systemId, nombre: categoria.nombre, imagenUrl: categoria.imagenUrl };
  } catch (e) {
    console.error('addSistemaCategoria error:', e);
    throw e;
  }
}

export async function updateSistemaCategoria(id: string, categoria: Partial<SistemaCategoria>) {
  try {
    const ref = doc(db, 'sistemas', id);
    const data: any = { ...categoria, updatedAt: new Date().toISOString() };
    // Permitir borrar imagenUrl explícitamente con null
    if (categoria.imagenUrl === null) {
      data.imagenUrl = null;
    }
    await setDoc(ref, data, { merge: true });
    return { _docId: id, ...categoria };
  } catch (e) {
    console.error('updateSistemaCategoria error:', e);
    throw e;
  }
}

export async function deleteSistemaCategoria(id: string) {
  try {
    const ref = doc(db, 'sistemas', id);
    await deleteDoc(ref);
    return true;
  } catch (e) {
    console.error('deleteSistemaCategoria error:', e);
    throw e;
  }
}

export async function getSistemasCategorias() {
  try {
    const col = collection(db, 'sistemas');
    const snap = await getDocs(col);
    return snap.docs.map(d => ({ id: d.id, ...d.data() })) as SistemaCategoria[];
  } catch (e) {
    console.error('getSistemasCategorias error:', e);
    throw e;
  }
}

export function subscribeSistemasCategorias(callback: (categorias: SistemaCategoria[]) => void) {
  try {
    const col = collection(db, 'sistemas');
    const unsub = onSnapshot(col, (snap) => {
      const items = snap.docs.map(d => ({ id: d.id, ...d.data() })) as SistemaCategoria[];
      callback(items);
    }, (err) => {
      console.error('subscribeSistemasCategorias error:', err);
      callback([]);
    });
    return unsub;
  } catch (e) {
    console.error('subscribeSistemasCategorias error:', e);
    return () => {};
  }
}

export function subscribeEquiposBySystem(catNombre: string, callback: (equipos: SistemaEquipo[]) => void) {
  try {
    const systemId = getCollectionName(catNombre);
    const col = collection(db, 'sistemas', systemId, 'equipos');
    const unsub = onSnapshot(col, (snap) => {
      const items = snap.docs.map(d => {
        const data = d.data() as any;
        return { ...data, id: d.id };
      }) as SistemaEquipo[];
      callback(items);
    }, (err) => {
      console.error(`Error en suscripción a equipos de ${systemId}:`, err);
    });
    return unsub;
  } catch (e) {
    return () => {};
  }
}

export async function saveEquipoToSystemCollection(catNombre: string, equipo: SistemaEquipo) {
  try {
    const systemId = getCollectionName(catNombre);
    const ref = doc(db, 'sistemas', systemId, 'equipos', equipo.id);
    await setDoc(ref, { 
      ...equipo, 
      updatedAt: new Date().toISOString() 
    });
    return true;
  } catch (e) {
    console.error('Error al guardar equipo en Firestore:', e);
    throw e;
  }
}

export async function deleteEquipoFromSystemCollection(catNombre: string, equipoId: string) {
  try {
    const systemId = getCollectionName(catNombre);
    const ref = doc(db, 'sistemas', systemId, 'equipos', equipoId);
    await deleteDoc(ref);
    return true;
  } catch (e) {
    console.error('Error al eliminar equipo de Firestore:', e);
    throw e;
  }
}

export async function getEquiposInstalados(centroId: string, sistemaId: string): Promise<any[]> {
  try {
    let col = collection(db, 'centros', centroId, 'inventario', sistemaId, 'equipos');
    let snap = await getDocs(col);
    if (snap.empty) {
      col = collection(db, 'centros', centroId, 'sistemas', sistemaId, 'equipos');
      snap = await getDocs(col);
    }
    return snap.docs.map(d => {
      const data = d.data() as any;
      return { id: d.id, _docId: d.id, centroId, sistemaId, ...data };
    });
  } catch (e) {
    console.error('getEquiposInstalados error:', e);
    return [];
  }
}

export async function syncSistemas(categorias: SistemaCategoria[], equipos: SistemaEquipo[]) {
  try {
    for (const cat of categorias) {
      const systemId = getCollectionName(cat.nombre);
      const catRef = doc(db, 'sistemas', systemId);
      
      await setDoc(catRef, { id: systemId, nombre: cat.nombre, updatedAt: new Date().toISOString() });

      const equiposDelSistema = equipos.filter(e => e.idCategoria === cat.id);
      for (const eq of equiposDelSistema) {
        const ref = doc(db, 'sistemas', systemId, 'equipos', eq.id);
        await setDoc(ref, { 
          ...eq, 
          updatedAt: new Date().toISOString() 
        });
      }
    }
    return true;
  } catch (e: any) {
    console.error('Error en syncSistemas:', e);
    throw e;
  }
}

export async function getArticulos() {
  try {
    const col = collection(db, 'articulos');
    const snap = await getDocs(col);
    return snap.docs.map(d => {
      const data = d.data() as any;
      return { id: d.id, ...data };
    }) as Articulo[];
  } catch (e) {
    console.error('getArticulos error:', e);
    throw e;
  }
}

export function subscribeArticulos(callback: (articulos: Articulo[]) => void) {
  try {
    const col = collection(db, 'articulos');
    const unsub = onSnapshot(col, (snap) => {
      const items = snap.docs.map(d => {
        const data = d.data() as any;
        return { id: d.id, ...data };
      }) as Articulo[];
      callback(items);
    }, (err) => {
      console.error('subscribeArticulos error:', err);
      callback([]);
    });
    return unsub;
  } catch (e) {
    console.error('subscribeArticulos error:', e);
    return () => {};
  }
}

export async function saveArticulo(articulo: Articulo) {
  try {
    const col = collection(db, 'articulos');
    const cleanArticulo = Object.fromEntries(
      Object.entries(articulo).filter(([, value]) => value !== undefined)
    ) as Articulo;
    if (cleanArticulo && cleanArticulo.id) {
      const ref = doc(db, 'articulos', cleanArticulo.id);
      await setDoc(ref, { 
        ...cleanArticulo, 
        updatedAt: new Date().toISOString() 
      });
      return { ...cleanArticulo, id: ref.id };
    } else {
      const ref = await addDoc(col, { 
        ...cleanArticulo, 
        updatedAt: new Date().toISOString() 
      });
      return { ...cleanArticulo, id: ref.id };
    }
  } catch (e) {
    console.error('saveArticulo error:', e);
    throw e;
  }
}

export async function deleteArticulo(id: string) {
  try {
    const ref = doc(db, 'articulos', id);
    await deleteDoc(ref);
    try {
      await eliminarAvisoStock(id);
    } catch { /* ignore */ }
    return true;
  } catch (e) {
    console.error('deleteArticulo error:', e);
    throw e;
  }
}

export interface AvisoStock {
  id: string;
  articuloId: string;
  codigo: string;
  nombre: string;
  familia?: string;
  tipo?: string;
  modelo?: string;
  fotoUrl?: string;
  observaciones?: string;
  fecha: string;
  timestamp: number;
  activo: boolean;
}

export function subscribeAvisosStock(callback: (avisos: AvisoStock[]) => void) {
  try {
    const col = collection(db, 'avisos_stock');
    const unsub = onSnapshot(col, (snap) => {
      const items = snap.docs.map(d => {
        const data = d.data() as any;
        return { id: d.id, ...data };
      }) as AvisoStock[];
      const activos = items.filter(a => a.activo);
      callback(activos);
    }, (err) => {
      console.error('subscribeAvisosStock error:', err);
      callback([]);
    });
    return unsub;
  } catch (e) {
    console.error('subscribeAvisosStock error:', e);
    return () => {};
  }
}

export async function registrarAvisoStock(aviso: AvisoStock) {
  try {
    const ref = doc(db, 'avisos_stock', aviso.articuloId || aviso.id);
    await setDoc(ref, {
      ...aviso,
      activo: true,
      updatedAt: new Date().toISOString()
    }, { merge: true });
    return true;
  } catch (e) {
    console.error('registrarAvisoStock error:', e);
    return false;
  }
}

export async function desactivarAvisoStock(articuloId: string) {
  try {
    const ref = doc(db, 'avisos_stock', articuloId);
    await setDoc(ref, {
      activo: false,
      desactivadoAt: new Date().toISOString()
    }, { merge: true });
    return true;
  } catch (e) {
    console.error('desactivarAvisoStock error:', e);
    return false;
  }
}

export async function eliminarAvisoStock(articuloId: string) {
  try {
    const ref = doc(db, 'avisos_stock', articuloId);
    await deleteDoc(ref);
    return true;
  } catch (e) {
    console.error('eliminarAvisoStock error:', e);
    return false;
  }
}

const mapFamiliaDoc = (docId: string, data: any): Familia | null => {
  const nombre = String(data?.nombre ?? data?.familia ?? data?.name ?? docId).trim();
  if (!nombre) return null;
  return { id: docId, nombre };
};

export async function getFamilias() {
  try {
    const col = collection(db, 'familias');
    const snap = await getDocs(col);
    return snap.docs
      .map(d => mapFamiliaDoc(d.id, d.data()))
      .filter((familia): familia is Familia => familia !== null)
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' }));
  } catch (e) {
    console.error('getFamilias error:', e);
    throw e;
  }
}

export function subscribeFamilias(callback: (familias: Familia[]) => void) {
  try {
    const col = collection(db, 'familias');
    const unsub = onSnapshot(col, (snap) => {
      const items = snap.docs
        .map(d => mapFamiliaDoc(d.id, d.data()))
        .filter((familia): familia is Familia => familia !== null)
        .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' }));
      callback(items);
    }, (err) => {
      console.error('subscribeFamilias error:', err);
      callback([]);
    });
    return unsub;
  } catch (e) {
    console.error('subscribeFamilias error:', e);
    return () => {};
  }
}

function isFirmaValida(firma: string | undefined): boolean {
  if (!firma || typeof firma !== 'string') return false;
  const trimmed = firma.trim();
  if (trimmed.length < 300) return false;
  if (trimmed.startsWith('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAlgAADICAYAAAA0n5+2')) return false;
  return true;
}

async function enviarCorreoAlbaran(albaran: Albaran) {
  try {
    // Solo enviar el albarán si ha sido firmado por el cliente (lo que indica que está finalizado y firmado)
    if (!isFirmaValida(albaran.firmaCliente)) {
      console.info(`enviarCorreoAlbaran: No se envía correo porque el albarán ${albaran.id || ''} no tiene una firma válida del cliente.`);
      return;
    }

    // 1. Obtener detalles del cliente para el correo
    let clienteName = 'Cliente desconocido';
    let clienteCif = '-';
    let clienteDireccion = '';
    let clientePoblacion = '';
    let clienteProvincia = '';
    let clienteCp = '';
    let clientData: Record<string, any> | null = null;
    if (albaran.clienteId) {
      try {
        const clientDocRef = doc(db, 'clientes', albaran.clienteId);
        const clientSnap = await getDoc(clientDocRef);
        if (clientSnap.exists()) {
          clientData = clientSnap.data();
        }
      } catch (err) {
        console.error("Error fetching client details for email:", err);
      }

      if (!clientData) {
        try {
          const localClients = JSON.parse(localStorage.getItem('firecheck_db_clientes') || '[]');
          const found = localClients.find((c: any) => c.id === albaran.clienteId || c._docId === albaran.clienteId);
          if (found) clientData = found;
        } catch {}
      }

      if (clientData) {
        clienteName = clientData.nombre || 'Cliente sin nombre';
        clienteCif = clientData.cif || '-';
        clienteDireccion = clientData.direccion || '';
        clientePoblacion = clientData.poblacion || '';
        clienteProvincia = clientData.provincia || '';
        clienteCp = clientData.cp || '';
      }
    }
    if (albaran.clienteNombreLibre && (clienteName === 'Cliente desconocido' || clienteName === 'Cliente sin nombre')) {
      clienteName = albaran.clienteNombreLibre;
    }

    // 2. Obtener detalles del centro para el correo
    let centroName = 'Centro desconocido';
    let centroDireccion = '';
    let centroPoblacion = '';
    let centroProvincia = '';
    let centroCp = '';
    let centroData: Record<string, any> | null = null;
    if (albaran.centroId) {
      try {
        const centroDocRef = doc(db, 'centros', albaran.centroId);
        const centroSnap = await getDoc(centroDocRef);
        if (centroSnap.exists()) {
          centroData = centroSnap.data();
        }
      } catch (err) {
        console.error("Error fetching centro details for email:", err);
      }

      if (!centroData) {
        try {
          const localCentros = JSON.parse(localStorage.getItem('firecheck_db_centros') || '[]');
          const found = localCentros.find((c: any) => c.id === albaran.centroId || c._docId === albaran.centroId);
          if (found) centroData = found;
        } catch {}
      }

      if (centroData) {
        centroName = centroData.nombre || 'Centro sin nombre';
        centroDireccion = centroData.direccion || '';
        centroPoblacion = centroData.poblacion || '';
        centroProvincia = centroData.provincia || '';
        centroCp = centroData.cp || '';
      }
    }
    if (albaran.centroNombreLibre && (centroName === 'Centro desconocido' || centroName === 'Centro sin nombre')) {
      centroName = albaran.centroNombreLibre;
    }

    // 3. Obtener nombre del técnico para el correo
    let tecnicoNombre = 'No asignado';
    if (albaran.tecnicoId) {
      try {
        const docRef = doc(db, 'tecnicos', albaran.tecnicoId);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          const data = docSnap.data();
          tecnicoNombre = `${data?.nombre || ''} ${data?.apellidos || ''}`.trim();
        } else {
          const q = query(collection(db, 'tecnicos'), where('id', '==', albaran.tecnicoId));
          const querySnap = await getDocs(q);
          if (!querySnap.empty) {
            const data = querySnap.docs[0].data();
            tecnicoNombre = `${data?.nombre || ''} ${data?.apellidos || ''}`.trim();
          }
        }
      } catch (err) {
        console.error("Error fetching tecnico for email:", err);
      }

      if (tecnicoNombre === 'No asignado' || !tecnicoNombre.trim()) {
        try {
          const localTecnicos = JSON.parse(localStorage.getItem('firecheck_db_tecnicos') || '[]');
          const found = localTecnicos.find((t: any) => t.id === albaran.tecnicoId || t._docId === albaran.tecnicoId);
          if (found) {
            tecnicoNombre = `${found.nombre || ''} ${found.apellidos || ''}`.trim();
          }
        } catch {}
      }
    }

    const docId = albaran.id || 'NUEVO';
    const collectionsToTrigger = ['mail', 'emails', 'mails', 'email'];
    
    // Formatear la fecha
    let fechaStr = '';
    try {
      if (albaran.fechaCreacion) {
        fechaStr = new Date(albaran.fechaCreacion).toLocaleDateString('es-ES');
      } else {
        fechaStr = new Date().toLocaleDateString('es-ES');
      }
    } catch {
      fechaStr = albaran.fechaCreacion || '';
    }

    // Formatear moneda
    const formatMoneda = (val: number) => {
      return new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(val || 0);
    };

    let itemsHtml = '';
    let subtotalTotal = 0;
    if (albaran.items && albaran.items.length > 0) {
      itemsHtml = albaran.items.map(item => {
        const sub = item.subtotal || (item.cantidad * item.precioUnidad) || 0;
        subtotalTotal += sub;
        return `
          <tr>
            <td style="padding: 8px; border-bottom: 1px solid #ddd; text-align: center;">${item.cantidad}</td>
            <td style="padding: 8px; border-bottom: 1px solid #ddd;"><b>${item.concepto || ''}</b></td>
            <td style="padding: 8px; border-bottom: 1px solid #ddd;">${item.descripcion || ''}</td>
            <td style="padding: 8px; border-bottom: 1px solid #ddd; text-align: right;">${formatMoneda(item.precioUnidad)}</td>
            <td style="padding: 8px; border-bottom: 1px solid #ddd; text-align: right;">${formatMoneda(sub)}</td>
          </tr>
        `;
      }).join('');
    }

    const ivaImporte = subtotalTotal * 0.21;
    const totalConIva = subtotalTotal + ivaImporte;

    // 4. Obtener datos de empresa para el PDF
    let empresaData: Record<string, any> | undefined = undefined;
    const empId = albaran.empresaId || centroData?.empresaId || clientData?.empresaId;
    if (empId) {
      try {
        const empDocRef = doc(db, 'empresa', empId);
        const empSnap = await getDoc(empDocRef);
        if (empSnap.exists()) {
          empresaData = { _docId: empSnap.id, ...(empSnap.data() as any) };
        }
      } catch (err) {
        console.error("Error fetching empresa for email PDF:", err);
      }

      if (!empresaData) {
        try {
          const localEmp = JSON.parse(localStorage.getItem('firecheck_db_empresas') || localStorage.getItem('firecheck_db_empresa') || '[]');
          const arr = Array.isArray(localEmp) ? localEmp : [localEmp];
          const found = arr.find((e: any) => e.id === empId || e._docId === empId);
          if (found) empresaData = found;
        } catch {}
      }
    }
    if (!empresaData) {
      try {
        const localEmp = JSON.parse(localStorage.getItem('firecheck_db_empresa') || 'null');
        if (localEmp && typeof localEmp === 'object') empresaData = localEmp;
      } catch {}
    }

    const titAlb = (albaran.titulo || '').toLowerCase();
    const tipoTrabajo = albaran.urgenciaId || titAlb.includes('urgenci') || titAlb.includes('aviso') || titAlb.includes('averí') || titAlb.includes('averi')
      ? 'Aviso / Urgencia'
      : albaran.instalacionId || titAlb.includes('instalaci') || titAlb.includes('obra')
      ? 'Instalación'
      : albaran.reparacionId || titAlb.includes('reparaci')
      ? 'Reparación'
      : albaran.parteId || albaran.tipoAlbaran === 'revision' || titAlb.includes('revisión') || titAlb.includes('revision') || titAlb.includes('mantenimiento')
      ? 'Revisión'
      : 'Trabajo';
    const empresaNombre = empresaData?.nombre || 'Empresa mantenedora';
    const subjectStr = `Ha finalizado un trabajo generando un albarán tipo: ${tipoTrabajo} del cliente: ${clienteName} de la empresa mantenedora: ${empresaNombre}`;

    // 5. Generar el PDF del albarán para adjuntarlo al correo
    let attachments: { filename: string; content: string; encoding: string; contentType: string }[] | undefined = undefined;
    try {
      const clienteParaPDF = clientData || (clienteName !== 'Cliente desconocido' ? {
        nombre: clienteName,
        cif: clienteCif,
        direccion: clienteDireccion,
        poblacion: clientePoblacion,
        provincia: clienteProvincia,
        cp: clienteCp
      } : { nombre: 'Cliente sin nombre' });

      const centroParaPDF = centroData || (centroName !== 'Centro desconocido' ? {
        nombre: centroName,
        direccion: centroDireccion,
        poblacion: centroPoblacion,
        provincia: centroProvincia,
        cp: centroCp,
        empresaId: empId
      } : { nombre: 'Centro sin nombre' });

      const esAlbaranSinValorar = Boolean(albaran.sinValorar || albaran.tipoAlbaran === 'trabajo' || albaran.tipoAlbaran === 'revision');
      const pdfDoc = await generarAlbaranPDF(
        clienteParaPDF as any,
        centroParaPDF as any,
        [],
        albaran.numeroMantenimiento || albaran.id,
        tecnicoNombre,
        albaran.firmaCliente,
        albaran.firmaTecnico,
        albaran.nombreFirmante,
        albaran.items,
        empresaData as any,
        true, // noSave: no descargar en navegador
        albaran.titulo,
        albaran.periodicidad,
        undefined,
        albaran.numeroPedido,
        albaran.fechaCreacion,
        esAlbaranSinValorar
      );

      const dataUri = pdfDoc.output('datauristring');
      const base64Pdf = dataUri.split(',')[1];
      if (base64Pdf) {
        const safeNumero = (albaran.numeroMantenimiento || albaran.id || 'albaran').replace(/[^a-zA-Z0-9_-]/g, '_');
        attachments = [
          {
            filename: `Albaran_${safeNumero}.pdf`,
            content: base64Pdf,
            encoding: 'base64',
            contentType: 'application/pdf'
          }
        ];
      }
    } catch (pdfErr) {
      console.error("Error generando PDF para adjuntar en correo de albarán:", pdfErr);
    }

    const emailPayload = {
      to: 'abanfoc@abanfoc.es',
      message: {
        subject: subjectStr,
        html: `
          <div style="font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; color: #333; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #eee; border-radius: 12px; background-color: #ffffff;">
            <h2 style="color: #800020; border-bottom: 2px solid #800020; padding-bottom: 10px; margin-top: 0;">Detalles del Albarán: ${docId}</h2>
            <p style="margin: 0 0 16px 0; padding: 12px 14px; background-color: #f8fafc; border-left: 4px solid #800020; border-radius: 6px; font-size: 14px; color: #1e293b;">
              Ha finalizado un trabajo generando un albarán tipo: <b>${tipoTrabajo}</b> del cliente: <b>${clienteName}</b> de la empresa mantenedora: <b>${empresaNombre}</b>.
            </p>
            
            <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
              <tr>
                <td style="width: 50%; vertical-align: top; padding-right: 10px;">
                  <h4 style="color: #666; margin: 10px 0 5px 0; text-transform: uppercase; font-size: 11px; letter-spacing: 0.5px;">Datos del Cliente</h4>
                  <p style="margin: 0; font-size: 14px;"><b>${clienteName}</b></p>
                  <p style="margin: 3px 0 0 0; font-size: 13px; color: #555;">CIF: ${clienteCif}</p>
                  <p style="margin: 3px 0 0 0; font-size: 13px; color: #555;">${clienteDireccion}</p>
                  <p style="margin: 3px 0 0 0; font-size: 13px; color: #555;">${[clienteCp, clientePoblacion, clienteProvincia].filter(Boolean).join(', ')}</p>
                </td>
                <td style="width: 50%; vertical-align: top; padding-left: 10px; border-left: 1px solid #eee;">
                  <h4 style="color: #666; margin: 10px 0 5px 0; text-transform: uppercase; font-size: 11px; letter-spacing: 0.5px;">Datos de la Instalación (Centro)</h4>
                  <p style="margin: 0; font-size: 14px;"><b>${centroName}</b></p>
                  <p style="margin: 3px 0 0 0; font-size: 13px; color: #555;">${centroDireccion}</p>
                  <p style="margin: 3px 0 0 0; font-size: 13px; color: #555;">${[centroCp, centroPoblacion, centroProvincia].filter(Boolean).join(', ')}</p>
                </td>
              </tr>
            </table>

            <div style="background-color: #f9f9f9; padding: 15px; border-radius: 8px; margin-bottom: 20px; border: 1px solid #f0f0f0;">
              <h4 style="color: #666; margin: 0 0 10px 0; text-transform: uppercase; font-size: 11px; letter-spacing: 0.5px;">Información del Albarán</h4>
              <table style="width: 100%; font-size: 13px; line-height: 1.5;">
                <tr>
                  <td style="width: 40%; color: #666;"><b>Título:</b></td>
                  <td>${albaran.titulo || '-'}</td>
                </tr>
                <tr>
                  <td style="color: #666;"><b>Fecha:</b></td>
                  <td>${fechaStr}</td>
                </tr>
                <tr>
                  <td style="color: #666;"><b>Nº Mantenimiento:</b></td>
                  <td>${albaran.numeroMantenimiento || '-'}</td>
                </tr>
                <tr>
                  <td style="color: #666;"><b>N. Pedido:</b></td>
                  <td>${albaran.numeroPedido || '-'}</td>
                </tr>
                <tr>
                  <td style="color: #666;"><b>Periodicidad:</b></td>
                  <td>${albaran.periodicidad || '-'}</td>
                </tr>
                <tr>
                  <td style="color: #666;"><b>Técnico:</b></td>
                  <td>${tecnicoNombre}</td>
                </tr>
                <tr>
                  <td style="color: #666;"><b>Firmado por Cliente:</b></td>
                  <td>${albaran.firmaCliente ? `Sí (Receptor: ${albaran.nombreFirmante || 'No especificado'})` : 'No'}</td>
                </tr>
              </table>
            </div>

            <h4 style="color: #666; margin: 15px 0 10px 0; text-transform: uppercase; font-size: 11px; letter-spacing: 0.5px;">Detalle de Líneas de Trabajo</h4>
            <table style="width: 100%; border-collapse: collapse; font-size: 13px; margin-bottom: 20px;">
              <thead>
                <tr style="background-color: #800020; color: #ffffff;">
                  <th style="padding: 10px 8px; text-align: center; border-radius: 6px 0 0 0;">Cant.</th>
                  <th style="padding: 10px 8px; text-align: left;">Concepto</th>
                  <th style="padding: 10px 8px; text-align: left;">Descripción</th>
                  <th style="padding: 10px 8px; text-align: right;">Precio ud.</th>
                  <th style="padding: 10px 8px; text-align: right; border-radius: 0 6px 0 0;">Subtotal</th>
                </tr>
              </thead>
              <tbody>
                ${itemsHtml || '<tr><td colspan="5" style="padding: 15px; text-align: center; color: #888;">No hay líneas de trabajo en este albarán.</td></tr>'}
              </tbody>
            </table>

            ${subtotalTotal > 0 ? `
              <table style="width: 40%; margin-left: auto; font-size: 13px; line-height: 1.6; border-collapse: collapse;">
                <tr>
                  <td style="padding: 4px 0; color: #666;">Subtotal:</td>
                  <td style="padding: 4px 0; text-align: right; font-weight: bold;">${formatMoneda(subtotalTotal)}</td>
                </tr>
                <tr>
                  <td style="padding: 4px 0; color: #666; border-bottom: 1px solid #eee;">IVA (21%):</td>
                  <td style="padding: 4px 0; text-align: right; font-weight: bold; border-bottom: 1px solid #eee;">${formatMoneda(ivaImporte)}</td>
                </tr>
                <tr>
                  <td style="padding: 8px 0 4px 0; font-size: 15px; color: #800020; font-weight: bold;">Total + IVA:</td>
                  <td style="padding: 8px 0 4px 0; text-align: right; font-size: 15px; color: #800020; font-weight: bold;">${formatMoneda(totalConIva)}</td>
                </tr>
              </table>
            ` : ''}
            
            <div style="margin-top: 30px; border-top: 1px solid #eee; padding-top: 15px; text-align: center; font-size: 11px; color: #999;">
              <p>Este es un correo automático generado por el sistema de gestión de Abanfoc.</p>
            </div>
          </div>
        `,
        ...(attachments ? { attachments } : {})
      }
    };

    for (const colName of collectionsToTrigger) {
      try {
        const mailCol = collection(db, colName);
        await addDoc(mailCol, emailPayload);
        console.info(`Correo de albarán registrado en la colección '${colName}' de Firestore`);
      } catch (mailErr) {
        console.error(`Error al registrar el correo de albarán en la colección '${colName}':`, mailErr);
      }
    }
  } catch (err) {
    console.error("Error global en enviarCorreoAlbaran:", err);
  }
}

/**
 * Extrae la base secuencial (ej: '26001') de cualquier código de documento
 * (PRE.26001, PDV.26001, ALB.26001, PDV 26001, ALB-26-001, 26.001, etc.)
 */
export function extraerSufijoSecuencia(codigo?: string): string {
  if (!codigo) return '';
  const clean = String(codigo).trim();

  // Formato tipo ALB-26-001 o PDV-26-001
  const matchHyphen = clean.match(/^[A-Z]+-(\d{2})-(\d+)$/i);
  if (matchHyphen) {
    const num = parseInt(matchHyphen[2], 10);
    return `${matchHyphen[1]}${String(num).padStart(3, '0')}`;
  }

  // Formato tipo PRE.26001, PDV.26001, ALB.26001, PDV 26001, PRE-26001
  const matchPrefixed = clean.match(/^[A-Z]+[.\-\s]+(\d{2})(\d+)$/i);
  if (matchPrefixed) {
    const num = parseInt(matchPrefixed[2], 10);
    return `${matchPrefixed[1]}${String(num).padStart(3, '0')}`;
  }

  // Formato año.numero ej: 26.001 o 26.3300
  const matchDot = clean.match(/^(\d{2})\.(\d+)$/);
  if (matchDot) {
    const num = parseInt(matchDot[2], 10);
    return `${matchDot[1]}${String(num).padStart(3, '0')}`;
  }

  // Dígitos directos como 26001 o 260001
  const matchDigits = clean.match(/^(\d{2})(\d{3,})$/);
  if (matchDigits) {
    const num = parseInt(matchDigits[2], 10);
    return `${matchDigits[1]}${String(num).padStart(3, '0')}`;
  }

  return '';
}

/**
 * Obtiene el siguiente número correlativo único para un Pedido (ej. PDV.26001)
 * Garantiza que NO SE PUEDA DUPLICAR:
 * 1. Inspecciona el contador central en Firestore (`contadores/pedidos_secuencia`).
 * 2. Compara con los números existentes en pedidos, albaranes, presupuestos, reparaciones, instalaciones y urgencias
 *    (tanto en Firebase como en localStorage).
 * 3. Asigna de forma atómica y reserva el nuevo número en Firestore y en caché local para evitar colisiones.
 */
export async function obtenerSiguienteNumeroPedido(prefijo: 'PDV' | 'PDR' | 'PDI' | 'PDA' = 'PDV'): Promise<string> {
  // Comprobar si existe reinicio de contadores activo
  try {
    const { obtenerSiguienteNumeroPedidoConfigurado } = await import('./services/contadoresService');
    const numConfig = await obtenerSiguienteNumeroPedidoConfigurado(prefijo);
    if (numConfig) {
      return numConfig;
    }
  } catch (errConfig) {
    console.warn('[obtenerSiguienteNumeroPedido] Error comprobando contadores configurados:', errConfig);
  }

  const currentYear = new Date().getFullYear();
  const yy = currentYear.toString().slice(-2);
  let maxCorrelativo = 0;

  // 1. Escanear cachés locales inmediatas para asegurar latencia cero y evitar colisiones offline
  try {
    const coleccionesLocales = [
      'firecheck_db_pedidos',
      'firecheck_db_reparaciones',
      'firecheck_db_instalaciones',
      'firecheck_db_urgencias',
      'firecheck_db_albaranes',
      'firecheck_db_presupuestos'
    ];
    coleccionesLocales.forEach(key => {
      try {
        const raw = localStorage.getItem(key);
        if (!raw) return;
        const list = JSON.parse(raw);
        if (!Array.isArray(list)) return;
        list.forEach((item: any) => {
          const codigos = [
            item.numeroPedido,
            item.pedidoId,
            item.numeroPresupuesto,
            item.id,
            item.numeroMantenimiento
          ];
          codigos.forEach(cod => {
            const suf = extraerSufijoSecuencia(cod);
            if (suf && suf.startsWith(yy)) {
              const num = parseInt(suf.slice(2), 10);
              if (!isNaN(num) && num > maxCorrelativo && num < 20000) {
                maxCorrelativo = num;
              }
            }
          });
        });
      } catch {}
    });

    const cachedLast = parseInt(localStorage.getItem('firecheck_ultimo_pedido_secuencia') || '0', 10);
    if (!isNaN(cachedLast) && cachedLast > maxCorrelativo && cachedLast < 20000) {
      maxCorrelativo = cachedLast;
    }
  } catch {}

  // 2. Transacción o consulta atómica en Firestore para sincronización multi-dispositivo
  try {
    const counterDocRef = doc(db, 'contadores', 'pedidos_secuencia');
    const { runTransaction } = await import('firebase/firestore');
    const nextNum = await runTransaction(db, async (transaction) => {
      const docSnap = await transaction.get(counterDocRef);
      let numToSet = maxCorrelativo + 1;
      if (docSnap.exists()) {
        const data = docSnap.data();
        const anoGuardado = data?.año || 0;
        const ultimoNumFirestore = Number(data?.ultimoNumero) || 0;
        if ((anoGuardado === currentYear || anoGuardado === Number(yy)) && ultimoNumFirestore < 20000) {
          if (ultimoNumFirestore >= numToSet) {
            numToSet = ultimoNumFirestore + 1;
          }
        }
        transaction.set(counterDocRef, { año: currentYear, ultimoNumero: numToSet, updatedAt: new Date().toISOString() }, { merge: true });
      } else {
        transaction.set(counterDocRef, { año: currentYear, ultimoNumero: numToSet, updatedAt: new Date().toISOString() });
      }
      return numToSet;
    });

    localStorage.setItem('firecheck_ultimo_pedido_secuencia', String(nextNum));
    const padded = String(nextNum).padStart(Math.max(3, String(nextNum).length), '0');
    return `${prefijo}.${yy}${padded}`;
  } catch (err) {
    console.warn('[obtenerSiguienteNumeroPedido] Fallback offline/local:', err);
    const nextNum = maxCorrelativo + 1;
    localStorage.setItem('firecheck_ultimo_pedido_secuencia', String(nextNum));
    const padded = String(nextNum).padStart(Math.max(3, String(nextNum).length), '0');
    return `${prefijo}.${yy}${padded}`;
  }
}

/**
 * Obtiene el siguiente código correlativo único para un albarán consultando directamente Firestore
 * Formato: ALB.YYXXX (ej. ALB.26001, ALB.26002...)
 */
export async function obtenerSiguienteNumeroAlbaran(): Promise<string> {
  // Comprobar si existe reinicio de contadores activo
  try {
    const { obtenerSiguienteNumeroAlbaranConfigurado } = await import('./services/contadoresService');
    const numConfig = await obtenerSiguienteNumeroAlbaranConfigurado();
    if (numConfig) {
      return numConfig;
    }
  } catch (errConfig) {
    console.warn('[obtenerSiguienteNumeroAlbaran] Error comprobando contadores configurados:', errConfig);
  }

  const currentYear = new Date().getFullYear();
  const yy = currentYear.toString().slice(-2);
  let maxCorrelativo = 0;

  // 1. Escanear colecciones locales
  try {
    const coleccionesLocales = [
      'firecheck_db_albaranes',
      'firecheck_db_pedidos',
      'firecheck_db_reparaciones',
      'firecheck_db_instalaciones',
      'firecheck_db_urgencias',
      'firecheck_db_presupuestos'
    ];
    coleccionesLocales.forEach(key => {
      try {
        const raw = localStorage.getItem(key);
        if (!raw) return;
        const list = JSON.parse(raw);
        if (!Array.isArray(list)) return;
        list.forEach((item: any) => {
          const codigos = [
            item.id,
            item.numeroMantenimiento,
            item.numeroPedido,
            item.pedidoId,
            item.numeroPresupuesto
          ];
          codigos.forEach(cod => {
            const suf = extraerSufijoSecuencia(cod);
            if (suf && suf.startsWith(yy)) {
              const num = parseInt(suf.slice(2), 10);
              if (!isNaN(num) && num > maxCorrelativo && num < 20000) {
                maxCorrelativo = num;
              }
            }
          });
        });
      } catch {}
    });

    const cachedLast = parseInt(localStorage.getItem('firecheck_ultimo_pedido_secuencia') || '0', 10);
    if (!isNaN(cachedLast) && cachedLast > maxCorrelativo && cachedLast < 20000) {
      maxCorrelativo = cachedLast;
    }
  } catch {}

  // 2. Transacción atómica en Firestore usando el contador compartido
  try {
    const counterDocRef = doc(db, 'contadores', 'pedidos_secuencia');
    const { runTransaction } = await import('firebase/firestore');
    const nextNum = await runTransaction(db, async (transaction) => {
      const docSnap = await transaction.get(counterDocRef);
      let numToSet = maxCorrelativo + 1;
      if (docSnap.exists()) {
        const data = docSnap.data();
        const anoGuardado = data?.año || 0;
        const ultimoNumFirestore = Number(data?.ultimoNumero) || 0;
        if ((anoGuardado === currentYear || anoGuardado === Number(yy)) && ultimoNumFirestore < 20000) {
          if (ultimoNumFirestore >= numToSet) {
            numToSet = ultimoNumFirestore + 1;
          }
        }
        transaction.set(counterDocRef, { año: currentYear, ultimoNumero: numToSet, updatedAt: new Date().toISOString() }, { merge: true });
      } else {
        transaction.set(counterDocRef, { año: currentYear, ultimoNumero: numToSet, updatedAt: new Date().toISOString() });
      }
      return numToSet;
    });

    localStorage.setItem('firecheck_ultimo_pedido_secuencia', String(nextNum));
    const padded = String(nextNum).padStart(Math.max(3, String(nextNum).length), '0');
    return `ALB.${yy}${padded}`;
  } catch (err) {
    console.warn('[obtenerSiguienteNumeroAlbaran] Fallback offline/local:', err);
    const nextNum = maxCorrelativo + 1;
    localStorage.setItem('firecheck_ultimo_pedido_secuencia', String(nextNum));
    const padded = String(nextNum).padStart(Math.max(3, String(nextNum).length), '0');
    return `ALB.${yy}${padded}`;
  }
}

export async function addAlbaran(albaran: Albaran) {
  try {
    let targetId = (albaran.id || '').trim();

    // 1. Si no tiene ID asignado, obtener el siguiente correlativo seguro desde Firestore
    if (!targetId) {
      targetId = await obtenerSiguienteNumeroAlbaran();
    } else {
      // 2. Salvaguarda anti-machaque: verificar si ya existe en Firestore
      try {
        const existingDocRef = doc(db, 'albaranes', targetId);
        const existingDocSnap = await getDoc(existingDocRef);
        if (existingDocSnap.exists()) {
          const existingData = existingDocSnap.data() as Albaran;
          // Si el documento existente NO es del mismo trabajo/origen (es una colisión de ID entre dispositivos)
          const esMismoDocumento = (
            (albaran.parteId && existingData.parteId === albaran.parteId) ||
            (albaran.reparacionId && existingData.reparacionId === albaran.reparacionId) ||
            (albaran.instalacionId && existingData.instalacionId === albaran.instalacionId) ||
            (albaran.urgenciaId && existingData.urgenciaId === albaran.urgenciaId)
          );

          if (!esMismoDocumento) {
            console.warn(`[addAlbaran] ALERTA: El ID ${targetId} ya existe en Firestore para otro trabajo. Asignando nuevo ID único para evitar sobrescritura...`);
            targetId = await obtenerSiguienteNumeroAlbaran();
            // Asegurar que el nuevo ID no colisione
            let recheck = await getDoc(doc(db, 'albaranes', targetId));
            while (recheck.exists()) {
              targetId = await obtenerSiguienteNumeroAlbaran();
              recheck = await getDoc(doc(db, 'albaranes', targetId));
            }
          }
        }
      } catch (checkErr) {
        console.warn('[addAlbaran] Advertencia al verificar existencia previa:', checkErr);
      }
    }

    const albaranToSave = {
      ...albaran,
      id: targetId,
      updatedAt: new Date().toISOString()
    };

    const docRef = doc(db, 'albaranes', targetId);
    await setDoc(docRef, albaranToSave);
    console.info('addAlbaran: guardado con ID único garantizado', targetId);
    const finalAlbaran: Albaran = { ...albaranToSave, _docId: targetId };

    // Actualizar inmediatamente la caché local para latencia cero
    try {
      const stored = JSON.parse(localStorage.getItem('firecheck_db_albaranes') || '[]');
      const filtered = stored.filter((a: any) => a.id !== targetId && (a._docId !== targetId));
      filtered.unshift(finalAlbaran);
      localStorage.setItem('firecheck_db_albaranes', JSON.stringify(filtered));
    } catch {}

    // Enviar resumen por correo al generar cualquier albarán
    try {
      await enviarCorreoAlbaran(finalAlbaran);
    } catch (emailErr) {
      console.error('Error in enviarCorreoAlbaran inside addAlbaran:', emailErr);
    }

    return finalAlbaran;
  } catch (e) {
    console.error('addAlbaran error:', e);
    throw e;
  }
}

export async function updateAlbaran(idOrAlbaran: string | Albaran, data?: Partial<Albaran>) {
  try {
    const albaranObj = typeof idOrAlbaran === 'string' ? (data || {}) : idOrAlbaran;
    const albaranId = typeof idOrAlbaran === 'string' ? idOrAlbaran : idOrAlbaran.id;
    if (!albaranId) {
      throw new Error("Albaran ID is required for update.");
    }
    const docRef = doc(db, 'albaranes', albaranId);

    // Verificar si ya estaba firmado en la base de datos
    let alreadySigned = false;
    try {
      const existingSnap = await getDoc(docRef);
      if (existingSnap.exists()) {
        const existingData = existingSnap.data() as Albaran;
        if (existingData && isFirmaValida(existingData.firmaCliente)) {
          alreadySigned = true;
        }
      }
    } catch (readErr) {
      console.warn("No se pudo leer la firma anterior del albarán:", readErr);
    }

    const albaranToUpdate = {
      ...albaranObj,
      id: albaranId,
      updatedAt: new Date().toISOString()
    };
    await setDoc(docRef, albaranToUpdate, { merge: true });
    console.info('updateAlbaran: updated', albaranId);

    // Solo enviar correo si antes NO estaba firmado, ahora SÍ está firmado y no es albarán de facturación
    const esAlbaranFacturacionUpdate = (albaranToUpdate as any).tipoAlbaran === 'facturacion';
    if (!alreadySigned && !esAlbaranFacturacionUpdate && isFirmaValida((albaranToUpdate as any).firmaCliente)) {
      try {
        await enviarCorreoAlbaran(albaranToUpdate as Albaran);
      } catch (emailErr) {
        console.error('Error in enviarCorreoAlbaran inside updateAlbaran:', emailErr);
      }
    } else {
      console.info(`enviarCorreoAlbaran omitido en actualización del albarán ${albaranId}: ya firmado (${alreadySigned}) o sin firma válida.`);
    }

    return { _docId: albaranId, ...albaranToUpdate };
  } catch (e) {
    console.error('updateAlbaran error:', e);
    throw e;
  }
}

export async function deleteAlbaran(id: string, usuario?: string) {
  try {
    const docRef = doc(db, 'albaranes', id);
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      const data = snap.data();
      await moverAPapelera({
        coleccion: 'albaranes',
        originalDocId: id,
        tipo: 'Albarán',
        titulo: data.numeroAlbaran || data.id || id,
        clienteNombre: data.clienteNombre || data.nombreCliente || '',
        centroNombre: data.centroNombre || data.nombreCentro || '',
        datos: data,
        usuario
      });
      return true;
    }
    await deleteDoc(docRef);
    console.info('deleteAlbaran: deleted', id);
    return true;
  } catch (e) {
    console.error('deleteAlbaran error:', e);
    throw e;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// PEDIDOS - Firestore CRUD
// ─────────────────────────────────────────────────────────────────────────────

export async function addPedido(pedido: Pedido) {
  try {
    const pedidoToSave = cleanFirestoreData({ ...pedido, updatedAt: new Date().toISOString() });
    const col = collection(db, 'pedidos');
    if (pedido.id) {
      const docRef = doc(db, 'pedidos', pedido.id);
      await setDoc(docRef, pedidoToSave);
      return { ...pedidoToSave, _docId: pedido.id };
    } else {
      const ref = await addDoc(col, pedidoToSave);
      return { ...pedidoToSave, _docId: ref.id, id: ref.id };
    }
  } catch (e) {
    console.error('addPedido error:', e);
    throw e;
  }
}

export async function updatePedido(id: string, pedido: Partial<Pedido>) {
  try {
    const ref = doc(db, 'pedidos', id);
    const dataToSave = cleanFirestoreData({ ...pedido, updatedAt: new Date().toISOString() });
    await setDoc(ref, dataToSave, { merge: true });
    return { _docId: id, ...pedido };
  } catch (e) {
    console.error('updatePedido error:', e);
    throw e;
  }
}

export async function deletePedido(id: string) {
  try {
    const ref = doc(db, 'pedidos', id);
    await deleteDoc(ref);
    return true;
  } catch (e) {
    console.error('deletePedido error:', e);
    throw e;
  }
}

export function subscribePedidos(callback: (pedidos: Pedido[]) => void) {
  try {
    const col = collection(db, 'pedidos');
    const unsub = onSnapshot(col, (snap) => {
      const items = snap.docs.map(d => {
        const data = d.data() as any;
        return {
          _docId: d.id,
          id: data?.id ?? d.id,
          empresaId: data?.empresaId || '',
          clienteId: data?.clienteId || '',
          centroId: data?.centroId || '',
          titulo: data?.titulo || '',
          fechaCreacion: data?.fechaCreacion || new Date().toISOString(),
          fechaPrevista: data?.fechaPrevista || '',
          tipoPedido: data?.tipoPedido || '',
          items: Array.isArray(data?.items) ? data.items : [],
          estado: data?.estado || 'Pendiente',
          presupuestoId: data?.presupuestoId || '',
          numeroPedido: data?.numeroPedido || data?.id || '',
          notas: data?.notas || '',
          tareaGeneradaId: data?.tareaGeneradaId || '',
        } as Pedido;
      });
      callback(items);
    }, (err) => {
      console.error('subscribePedidos error:', err);
      callback([]);
    });
    return unsub;
  } catch (e) {
    console.error('subscribePedidos error:', e);
    return () => {};
  }
}

export function subscribeAlbaranes(callback: (albaranes: Albaran[]) => void) {
  try {
    const col = collection(db, 'albaranes');
    const unsub = onSnapshot(col, (snap) => {
      const items = snap.docs.map(d => ({ id: d.id, ...d.data() })) as Albaran[];
      callback(items);
    }, (err) => {
      console.error('subscribeAlbaranes error:', err);
      callback([]);
    });
    return unsub;
  } catch (e) {
    console.error('subscribeAlbaranes error:', e);
    return () => {};
  }
}

export interface Certificado {
  id: string;
  _docId?: string;
  clienteId: string;
  centroId: string;
  centroNombreLibre?: string;
  empresaId: string;
  parteId: string;
  numeroMantenimiento: string;
  fechaCreacion: string;
  estado: string;
  tecnicoId?: string;
  tipoCertificado?: 'revision' | 'instalacion' | 'reparacion' | 'puesta_en_marcha' | 'obligacion_salarial' | 'generico' | string;
  tituloCertificado?: string;
  textoCertificado?: string;
  observaciones?: string;
  firmaTecnico?: string;
  esManual?: boolean;
}

export async function addCertificado(certificado: Certificado) {
  try {
    const col = collection(db, 'certificados');
    const certToSave = {
      ...certificado,
      updatedAt: new Date().toISOString()
    };
    if (certificado.id) {
      const docRef = doc(db, 'certificados', certificado.id);
      await setDoc(docRef, certToSave);
      console.info('addCertificado: created/updated with custom ID', certificado.id);
      return { ...certToSave, _docId: certificado.id };
    } else {
      const newDocRef = await addDoc(col, certToSave);
      console.info('addCertificado: created with generated ID', newDocRef.id);
      return { ...certToSave, _docId: newDocRef.id, id: newDocRef.id };
    }
  } catch (e) {
    console.error('addCertificado error:', e);
    throw e;
  }
}

export async function deleteCertificado(id: string, usuario?: string) {
  try {
    const docRef = doc(db, 'certificados', id);
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      const data = snap.data();
      await moverAPapelera({
        coleccion: 'certificados',
        originalDocId: id,
        tipo: 'Certificado',
        titulo: data.numeroCertificado || data.id || id,
        clienteNombre: data.clienteNombre || data.nombreCliente || '',
        centroNombre: data.centroNombre || data.nombreCentro || '',
        datos: data,
        usuario
      });
      return true;
    }
    await deleteDoc(docRef);
    console.info('deleteCertificado: deleted', id);
    return true;
  } catch (e) {
    console.error('deleteCertificado error:', e);
    throw e;
  }
}

export function subscribeCertificados(callback: (certificados: Certificado[]) => void) {
  try {
    const col = collection(db, 'certificados');
    const unsub = onSnapshot(col, (snap) => {
      const items = snap.docs.map(d => {
        const data = d.data();
        return {
          _docId: d.id,
          id: data.id || d.id,
          clienteId: data.clienteId || '',
          centroId: data.centroId || '',
          centroNombreLibre: data.centroNombreLibre || '',
          empresaId: data.empresaId || '',
          parteId: data.parteId || '',
          numeroMantenimiento: data.numeroMantenimiento || '',
          fechaCreacion: data.fechaCreacion || new Date().toISOString(),
          estado: data.estado || '',
          tecnicoId: data.tecnicoId || '',
          tipoCertificado: data.tipoCertificado || 'revision',
          tituloCertificado: data.tituloCertificado || '',
          textoCertificado: data.textoCertificado || '',
          observaciones: data.observaciones || '',
          firmaTecnico: data.firmaTecnico || '',
          esManual: data.esManual === true,
        } as Certificado;
      });
      callback(items);
    }, (err) => {
      console.error('subscribeCertificados error:', err);
      callback([]);
    });
    return unsub;
  } catch (e) {
    console.error('subscribeCertificados error:', e);
    return () => {};
  }
}

export interface ParteFirestore {
  id: string;
  centroId: string;
  nombreCentro?: string;
  clienteId: string;
  fechaCreacion: string;
  tecnicoId: string;
  empresaId?: string;
  periodicidad: string;
  mesesRevision: string;
  estado: 'Planificado' | 'Abierto' | 'En revisión' | 'Descargado (Offline)' | 'Finalizado' | 'Cerrado' | 'Pre-Cerrado' | 'Retimbrando';
  tipoTrabajo?: string;
  numeroMantenimiento?: string;
  fechaProgramada?: string;
  fechaFinProgramada?: string;
  _docId?: string;
  retirarExtintoresRetimbrado?: boolean;
  dejarExtintoresDeposito?: boolean;
  cantidadExtintoresDeposito?: number;
  retimbradoReiniciado?: boolean;
  observacionesTecnico?: string;
  cantidadRetimbrados?: number;
  comentariosPrivados?: string;
  equiposRetirados?: boolean;
  retimbrado?: boolean;
}

export async function generateNumeroMantenimiento(): Promise<string> {
  // Comprobar si existe reinicio de contadores activo
  try {
    const { obtenerSiguienteNumeroParteConfigurado } = await import('./services/contadoresService');
    const numConfig = await obtenerSiguienteNumeroParteConfigurado();
    if (numConfig) {
      return numConfig;
    }
  } catch (errConfig) {
    console.warn('[generateNumeroMantenimiento] Error comprobando contadores configurados:', errConfig);
  }

  const year = new Date().getFullYear();
  let maxCorr = 0;
  try {
    const partesSnap = await getDocs(collection(db, 'partes'));
    partesSnap.forEach(d => {
      const num = d.data().numeroMantenimiento;
      if (num && typeof num === 'string' && num.startsWith(`MANT-${year}-`)) {
        const corrStr = num.split('-')[2];
        const corr = parseInt(corrStr, 10);
        if (!isNaN(corr) && corr > maxCorr) {
          maxCorr = corr;
        }
      }
    });
  } catch (e) {
    console.error('Error calculando correlativo', e);
  }
  const nextCorr = (maxCorr + 1).toString().padStart(4, '0');
  return `MANT-${year}-${nextCorr}`;
}

export async function addParte(parte: ParteFirestore) {
  try {
    const parteToSave = { ...parte, updatedAt: new Date().toISOString() };
    
    // Generar numeroMantenimiento si no existe
    if (!parteToSave.numeroMantenimiento) {
      parteToSave.numeroMantenimiento = await generateNumeroMantenimiento();
    }

    if (parte.id) {
      const ref = doc(db, 'partes', parte.id);
      await setDoc(ref, parteToSave);
      return { ...parteToSave, _docId: parte.id };
    } else {
      const col = collection(db, 'partes');
      const ref = await addDoc(col, parteToSave);
      return { ...parteToSave, _docId: ref.id, id: ref.id };
    }
  } catch (e) {
    console.error('addParte error:', e);
    throw e;
  }
}

export async function updateParte(id: string, parte: Partial<ParteFirestore>) {
  try {
    const ref = doc(db, 'partes', id);
    await setDoc(ref, { ...parte, updatedAt: new Date().toISOString() }, { merge: true });
    return { _docId: id, ...parte };
  } catch (e) {
    console.error('updateParte error:', e);
    throw e;
  }
}

export async function deleteParte(id: string, usuario?: string, datosFallback?: any) {
  try {
    let targetDocId = id;
    let data: any = null;

    // 1. Intentar getDoc directo por id
    const ref = doc(db, 'partes', id);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      data = snap.data();
      targetDocId = snap.id;
    } else {
      // 2. Si no existe por docId directo, buscar por campo 'id'
      const q = query(collection(db, 'partes'), where('id', '==', id));
      const qSnap = await getDocs(q);
      if (!qSnap.empty) {
        targetDocId = qSnap.docs[0].id;
        data = qSnap.docs[0].data();
      }
    }

    // 3. Si no se encontró en Firestore pero tenemos datosFallback
    if (!data && datosFallback) {
      data = { ...datosFallback };
      if (datosFallback._docId) {
        targetDocId = datosFallback._docId;
      }
    }

    if (data) {
      const titulo = data.numeroMantenimiento || data.id || targetDocId || 'Parte de Trabajo';
      const clienteNombre = data.clienteNombre || data.nombreCliente || data.cliente || '';
      const centroNombre = data.centroNombre || data.nombreCentro || data.centro || '';

      await moverAPapelera({
        coleccion: 'partes',
        originalDocId: targetDocId,
        tipo: 'Parte de Trabajo',
        titulo,
        clienteNombre,
        centroNombre,
        datos: data,
        usuario
      });

      // Si había otros documentos duplicados con el mismo campo id, eliminarlos también
      try {
        const qDuplicados = query(collection(db, 'partes'), where('id', '==', id));
        const qDupSnap = await getDocs(qDuplicados);
        for (const d of qDupSnap.docs) {
          if (d.id !== targetDocId) {
            await deleteDoc(doc(db, 'partes', d.id));
          }
        }
      } catch (errDup) {
        console.warn('Error limpiando posibles duplicados del parte:', errDup);
      }

      return true;
    }

    await deleteDoc(ref);
    return true;
  } catch (e) {
    console.error('deleteParte error:', e);
    throw e;
  }
}

export function subscribePartes(callback: (partes: ParteFirestore[]) => void) {
  try {
    const col = collection(db, 'partes');
    const unsub = onSnapshot(col, (snap) => {
      const items = snap.docs.map(d => {
        const data = d.data() as any;
        return { _docId: d.id, id: data?.id ?? d.id, ...data };
      }) as ParteFirestore[];
      callback(items);
    }, (err) => {
      console.error('subscribePartes error:', err);
      callback([]);
    });
    return unsub;
  } catch (e) {
    console.error('subscribePartes error:', e);
    return () => {};
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// PRESUPUESTOS - Firestore CRUD
// ─────────────────────────────────────────────────────────────────────────────

/** Genera un número de presupuesto correlativo con formato PRE.YYXXX (ej: PRE.26001) */
async function getNextPresupuestoNumero(): Promise<string> {
  // Comprobar si existe reinicio de contadores activo
  try {
    const { obtenerSiguienteNumeroPresupuestoConfigurado } = await import('./services/contadoresService');
    const numConfig = await obtenerSiguienteNumeroPresupuestoConfigurado();
    if (numConfig) {
      return numConfig;
    }
  } catch (errConfig) {
    console.warn('[getNextPresupuestoNumero] Error comprobando contadores configurados:', errConfig);
  }

  const currentYear = new Date().getFullYear();
  const yy = currentYear.toString().slice(-2);
  let maxCorrelativo = 0;

  try {
    const raw = localStorage.getItem('firecheck_db_presupuestos');
    if (raw) {
      const list = JSON.parse(raw);
      if (Array.isArray(list)) {
        list.forEach((p: any) => {
          const suf = extraerSufijoSecuencia(p.numeroPresupuesto || p.id);
          if (suf && suf.startsWith(yy)) {
            const num = parseInt(suf.slice(2), 10);
            if (!isNaN(num) && num > maxCorrelativo && num < 20000) {
              maxCorrelativo = num;
            }
          }
        });
      }
    }
    const cachedLast = parseInt(localStorage.getItem('firecheck_ultimo_pedido_secuencia') || '0', 10);
    if (!isNaN(cachedLast) && cachedLast > maxCorrelativo && cachedLast < 20000) {
      maxCorrelativo = cachedLast;
    }
  } catch {}

  try {
    const counterDocRef = doc(db, 'contadores', 'pedidos_secuencia');
    const { runTransaction } = await import('firebase/firestore');
    const nextNum = await runTransaction(db, async (transaction) => {
      const docSnap = await transaction.get(counterDocRef);
      let numToSet = maxCorrelativo + 1;
      if (docSnap.exists()) {
        const data = docSnap.data();
        const anoGuardado = data?.año || 0;
        const ultimoNumFirestore = Number(data?.ultimoNumero) || 0;
        if ((anoGuardado === currentYear || anoGuardado === Number(yy)) && ultimoNumFirestore < 20000) {
          if (ultimoNumFirestore >= numToSet) {
            numToSet = ultimoNumFirestore + 1;
          }
        }
        transaction.set(counterDocRef, { año: currentYear, ultimoNumero: numToSet, updatedAt: new Date().toISOString() }, { merge: true });
      } else {
        transaction.set(counterDocRef, { año: currentYear, ultimoNumero: numToSet, updatedAt: new Date().toISOString() });
      }
      return numToSet;
    });

    localStorage.setItem('firecheck_ultimo_pedido_secuencia', String(nextNum));
    const padded = String(nextNum).padStart(Math.max(3, String(nextNum).length), '0');
    return `PRE.${yy}${padded}`;
  } catch (e) {
    console.error('Error generando número de presupuesto:', e);
    const nextNum = maxCorrelativo + 1;
    localStorage.setItem('firecheck_ultimo_pedido_secuencia', String(nextNum));
    const padded = String(nextNum).padStart(Math.max(3, String(nextNum).length), '0');
    return `PRE.${yy}${padded}`;
  }
}

/** Elimina de forma recursiva cualquier propiedad con valor `undefined` para evitar errores en Firestore */
function cleanFirestoreData<T>(obj: T): T {
  if (obj === null || obj === undefined) return obj;
  if (Array.isArray(obj)) {
    return obj.map(item => cleanFirestoreData(item)) as unknown as T;
  }
  if (typeof obj === 'object') {
    const cleaned: any = {};
    for (const [key, value] of Object.entries(obj as Record<string, any>)) {
      if (value !== undefined) {
        cleaned[key] = cleanFirestoreData(value);
      }
    }
    return cleaned as T;
  }
  return obj;
}

export async function addPresupuesto(presupuesto: Presupuesto) {
  try {
    const nuevoNumero = await getNextPresupuestoNumero();
    const rawToSave = {
      ...presupuesto,
      numeroPresupuesto: nuevoNumero,
      id: presupuesto.id || `PRE-${Date.now()}`,
      updatedAt: new Date().toISOString()
    };
    const presupuestoToSave = cleanFirestoreData(rawToSave);

    const col = collection(db, 'presupuestos');
    const ref = await addDoc(col, presupuestoToSave);
    return { ...presupuestoToSave, _docId: ref.id, id: ref.id };
  } catch (e) {
    console.error('addPresupuesto error:', e);
    throw e;
  }
}

export async function updatePresupuesto(id: string, presupuesto: Partial<Presupuesto>) {
  try {
    let docRef = doc(db, 'presupuestos', id);
    const snap = await getDoc(docRef);
    if (!snap.exists()) {
      const col = collection(db, 'presupuestos');
      const q = query(col, where('id', '==', id));
      const qSnap = await getDocs(q);
      if (!qSnap.empty) {
        docRef = qSnap.docs[0].ref;
      } else {
        const qNum = query(col, where('numeroPresupuesto', '==', id));
        const qNumSnap = await getDocs(qNum);
        if (!qNumSnap.empty) {
          docRef = qNumSnap.docs[0].ref;
        }
      }
    }
    const dataToSave = cleanFirestoreData({ ...presupuesto, updatedAt: new Date().toISOString() });
    await setDoc(docRef, dataToSave, { merge: true });
    return { _docId: docRef.id, ...presupuesto };
  } catch (e) {
    console.error('updatePresupuesto error:', e);
    throw e;
  }
}

export async function deletePresupuesto(id: string, usuario?: string) {
  try {
    const ref = doc(db, 'presupuestos', id);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      await moverAPapelera({
        coleccion: 'presupuestos',
        originalDocId: id,
        tipo: 'Presupuesto',
        titulo: data.numeroPresupuesto || data.titulo || data.id || id,
        clienteNombre: data.nombreCliente || '',
        centroNombre: data.centroNombre || '',
        datos: data,
        usuario
      });
      return true;
    }
    await deleteDoc(ref);
    return true;
  } catch (e) {
    console.error('deletePresupuesto error:', e);
    throw e;
  }
}

export function subscribePresupuestos(callback: (presupuestos: Presupuesto[]) => void) {
  try {
    const col = collection(db, 'presupuestos');
    const unsub = onSnapshot(col, (snap) => {
      const items = snap.docs.map(d => {
        const data = d.data() as any;
      return {
        _docId: d.id,
        id: data?.id ?? d.id,
        titulo: data?.titulo || '',
        numeroPresupuesto: data?.numeroPresupuesto || data?.id || '',
        clienteId: data?.clienteId || '',
        nombreCliente: data?.nombreCliente || '',
        centroId: data?.centroId || '',
        fechaCreacion: data?.fechaCreacion || new Date().toISOString(),
        fechaValidez: data?.fechaValidez || '',
        estado: data?.estado || 'Borrador',
        lineas: Array.isArray(data?.lineas) ? data.lineas : [],
        subtotal: typeof data?.subtotal === 'number' ? data.subtotal : 0,
        descuentoPorcentaje: typeof data?.descuentoPorcentaje === 'number' ? data.descuentoPorcentaje : (Number(data?.descuentoPorcentaje) || 0),
        descuentoImporte: typeof data?.descuentoImporte === 'number' ? data.descuentoImporte : (Number(data?.descuentoImporte) || 0),
        iva: typeof data?.iva === 'number' ? data.iva : 21,
        total: typeof data?.total === 'number' ? data.total : 0,
        notas: data?.notas || '',
        usuarioRealizado: data?.usuarioRealizado || '',
        seguimiento: data?.seguimiento || undefined,
        pedidoId: data?.pedidoId || undefined,
        tipoTrabajo: data?.tipoTrabajo || undefined,
      } as Presupuesto;
      });
      callback(items);
    }, (err) => {
      console.error('subscribePresupuestos error:', err);
      callback([]);
    });
    return unsub;
  } catch (e) {
    console.error('subscribePresupuestos error:', e);
    return () => {};
  }
}

export async function getPresupuestoByToken(token: string): Promise<Presupuesto | null> {
  try {
    if (!token) return null;
    const col = collection(db, 'presupuestos');
    // 1. Buscar por tokenAcceso de seguimiento
    const q = query(col, where('seguimiento.tokenAcceso', '==', token));
    const snap = await getDocs(q);
    if (!snap.empty) {
      const d = snap.docs[0];
      const data = d.data() as any;
      return { _docId: d.id, id: data?.id ?? d.id, ...data } as Presupuesto;
    }
    // 2. Fallback: buscar por ID directo del documento
    const docRef = doc(db, 'presupuestos', token);
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
      const data = docSnap.data() as any;
      return { _docId: docSnap.id, id: data?.id ?? docSnap.id, ...data } as Presupuesto;
    }
    return null;
  } catch (e) {
    console.error('getPresupuestoByToken error:', e);
    return null;
  }
}

export async function registrarVisitaPresupuesto(docId: string, seguimientoActual?: PresupuestoSeguimiento) {
  try {
    const ahora = new Date().toISOString();
    const prevVisitas = Number(seguimientoActual?.visitasCount) || 0;
    const nuevaVisitaCount = prevVisitas + 1;
    const primeraApertura = seguimientoActual?.primeraApertura || ahora;
    const eventos: PresupuestoSeguimientoEvento[] = Array.isArray(seguimientoActual?.eventos) ? [...seguimientoActual.eventos] : [];
    
    eventos.unshift({
      tipo: 'visita',
      fecha: ahora,
      detalle: prevVisitas === 0 ? 'Primera apertura del enlace por el cliente' : `Visita número ${nuevaVisitaCount}`
    });

    const updatedSeguimiento: PresupuestoSeguimiento = {
      ...(seguimientoActual || {}),
      primeraApertura,
      ultimaApertura: ahora,
      visitasCount: nuevaVisitaCount,
      eventos: eventos.slice(0, 50)
    };

    const docRef = doc(db, 'presupuestos', docId);
    await setDoc(docRef, { seguimiento: updatedSeguimiento, updatedAt: ahora }, { merge: true });
    return updatedSeguimiento;
  } catch (e) {
    console.error('registrarVisitaPresupuesto error:', e);
    return null;
  }
}

export async function registrarDescargaPresupuesto(docId: string, seguimientoActual?: PresupuestoSeguimiento) {
  try {
    const ahora = new Date().toISOString();
    const prevDescargas = Number(seguimientoActual?.descargasCount) || 0;
    const nuevaDescargasCount = prevDescargas + 1;
    const eventos: PresupuestoSeguimientoEvento[] = Array.isArray(seguimientoActual?.eventos) ? [...seguimientoActual.eventos] : [];

    eventos.unshift({
      tipo: 'descarga_pdf',
      fecha: ahora,
      detalle: `Documento PDF descargado (${nuevaDescargasCount}ª descarga)`
    });

    const updatedSeguimiento: PresupuestoSeguimiento = {
      ...(seguimientoActual || {}),
      descargasCount: nuevaDescargasCount,
      eventos: eventos.slice(0, 50)
    };

    const docRef = doc(db, 'presupuestos', docId);
    await setDoc(docRef, { seguimiento: updatedSeguimiento, updatedAt: ahora }, { merge: true });
    return updatedSeguimiento;
  } catch (e) {
    console.error('registrarDescargaPresupuesto error:', e);
    return null;
  }
}

export async function firmarPresupuestoPublico(
  docId: string, 
  datosFirma: { nombre: string; dni: string; firmaBase64: string },
  seguimientoActual?: PresupuestoSeguimiento,
  infoPresupuesto?: { numeroPresupuesto?: string; titulo?: string; nombreCliente?: string; total?: number }
) {
  try {
    const ahora = new Date().toISOString();
    const eventos: PresupuestoSeguimientoEvento[] = Array.isArray(seguimientoActual?.eventos) ? [...seguimientoActual.eventos] : [];

    eventos.unshift({
      tipo: 'firmado',
      fecha: ahora,
      detalle: `Presupuesto aceptado y firmado por ${datosFirma.nombre} (${datosFirma.dni})`
    });

    const updatedSeguimiento: PresupuestoSeguimiento = {
      ...(seguimientoActual || {}),
      firmado: {
        nombre: datosFirma.nombre,
        dni: datosFirma.dni,
        fecha: ahora,
        firmaBase64: datosFirma.firmaBase64
      },
      eventos: eventos.slice(0, 50)
    };

    const docRef = doc(db, 'presupuestos', docId);
    await setDoc(docRef, { 
      estado: 'Aprobado', 
      seguimiento: updatedSeguimiento, 
      updatedAt: ahora 
    }, { merge: true });

    // Notificación automática por correo a abanfoc@abanfoc.es
    try {
      const codigo = infoPresupuesto?.numeroPresupuesto || docId;
      const clienteNom = infoPresupuesto?.nombreCliente || 'Cliente';
      const tituloPres = infoPresupuesto?.titulo || 'Presupuesto';
      const totalStr = typeof infoPresupuesto?.total === 'number'
        ? `${infoPresupuesto.total.toFixed(2).replace('.', ',')} €`
        : '—';
      const fechaEs = new Date(ahora).toLocaleString('es-ES');

      await addDoc(collection(db, 'mail'), {
        to: 'abanfoc@abanfoc.es',
        message: {
          subject: `Presupuesto Aceptado y Firmado: ${codigo} - ${clienteNom}`,
          html: `
            <div style="font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; color: #1e293b; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #ffffff;">
              <h2 style="color: #881322; border-bottom: 2px solid #881322; padding-bottom: 10px; margin-top: 0;">
                Presupuesto Aceptado y Firmado
              </h2>
              <p style="font-size: 14px; margin: 12px 0;">
                El cliente <strong>${clienteNom}</strong> ha aceptado y firmado digitalmente el presupuesto <strong>${codigo}</strong> desde el portal.
              </p>
              <div style="background-color: #f8fafc; padding: 14px; border-radius: 8px; border: 1px solid #e2e8f0; font-size: 13px; line-height: 1.6;">
                <div><strong>Presupuesto:</strong> ${codigo} — ${tituloPres}</div>
                <div><strong>Cliente:</strong> ${clienteNom}</div>
                <div><strong>Importe Total:</strong> ${totalStr}</div>
                <div><strong>Firmado por:</strong> ${datosFirma.nombre} (DNI/NIF: ${datosFirma.dni})</div>
                <div><strong>Fecha y hora:</strong> ${fechaEs}</div>
              </div>
              <p style="margin-top: 16px; padding: 10px 14px; background-color: #fffbeb; border: 1px solid #fcd34d; border-radius: 8px; color: #92400e; font-size: 13px; font-weight: bold;">
                Pendiente de revisar y pasar a pedido desde el menú Presupuestos.
              </p>
            </div>
          `
        },
        createdAt: ahora
      });
    } catch (mailErr) {
      console.error('Error enviando aviso de presupuesto aceptado a abanfoc@abanfoc.es:', mailErr);
    }

    return true;
  } catch (e) {
    console.error('firmarPresupuestoPublico error:', e);
    throw e;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// CENTROS → SISTEMAS → EQUIPOS
// ─────────────────────────────────────────────────────────────────────────────

export function sistemaToSlug(nombre: string): string {
  return nombre
    .toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, '_')
    .replace(/[^a-z0-9_]/g, '')
    .trim();
}

export interface CentroSistemaFirestore {
  id: string;
  centroId: string;
  tipo: string;
  familia: string;
  descripcion: string;
  _docId?: string;
}

export async function addCentroSistema(sistema: CentroSistemaFirestore) {
  try {
    const slug = sistemaToSlug(sistema.tipo || sistema.familia || sistema.id);
    const ref = doc(db, 'centros', sistema.centroId, 'inventario', slug);
    await setDoc(ref, {
      id: slug,
      centroId: sistema.centroId,
      tipo: sistema.tipo,
      familia: sistema.familia,
      descripcion: sistema.descripcion || '',
      updatedAt: new Date().toISOString()
    });
    return { ...sistema, id: slug, _docId: slug };
  } catch (e) {
    console.error('addCentroSistema error:', e);
    throw e;
  }
}

export async function updateCentroSistema(centroId: string, sistemaId: string, sistema: Partial<CentroSistemaFirestore>) {
  try {
    const ref = doc(db, 'centros', centroId, 'inventario', sistemaId);
    await setDoc(ref, { ...sistema, updatedAt: new Date().toISOString() }, { merge: true });
    return { _docId: sistemaId, ...sistema };
  } catch (e) {
    console.error('updateCentroSistema error:', e);
    throw e;
  }
}

export async function deleteCentroSistema(centroId: string, sistemaId: string) {
  try {
    const ref = doc(db, 'centros', centroId, 'inventario', sistemaId);
    await deleteDoc(ref);
    return true;
  } catch (e) {
    console.error('deleteCentroSistema error:', e);
    throw e;
  }
}

export function subscribeCentroSistemas(centroId: string, callback: (sistemas: CentroSistemaFirestore[]) => void) {
  try {
    const colInventario = collection(db, 'centros', centroId, 'inventario');
    const unsub = onSnapshot(colInventario, (snap) => {
      const sistemas = snap.docs.map(d => {
        const data = d.data() as any;
        return {
          _docId: d.id,
          id: data?.id || d.id,
          centroId: data?.centroId || centroId,
          tipo: data?.tipo || d.id,
          familia: data?.familia || data?.tipo || d.id,
          descripcion: data?.descripcion || ''
        } as CentroSistemaFirestore;
      });
      callback(sistemas);
    }, (err) => {
      console.error('subscribeCentroSistemas error:', err);
      callback([]);
    });

    return unsub;
  } catch (e) {
    console.error('subscribeCentroSistemas error:', e);
    return () => {};
  }
}

export interface EquipoInstaladoFirestore {
  id: string;
  centroId: string;
  sistemaId: string;
  codigo: string;
  nombre: string;
  ubicacion: string;
  revisable?: boolean;
  revisado?: boolean;
  placa?: string;
  clase?: string;
  fabricante?: string;
  fechaFabricacion?: string;
  ultimoRetimbre?: string;
  pesoCapacidad?: string;
  anomalias?: string;
  longitud?: string;
  pruebaHidraulica?: string;
  foto?: string;
  checkAcceso?: boolean | null;
  checkAltura?: boolean | null;
  checkSoporte?: boolean | null;
  checkPuertaCristal?: boolean | null;
  item_1790629281657?: boolean | null;
  checkSenalizacion?: boolean | null;
  checkManguera?: boolean | null;
  checkPeso?: boolean | null;
  checkManometro?: boolean | null;
  checkMarcado?: boolean | null;
  checkEtiquetas?: boolean | null;
  checkRetimbre?: boolean | null;
  checkRiesgo?: boolean | null;
  checkDistancia?: boolean | null;
  checkPasador?: boolean | null;
  checkMovilidad?: boolean | null;
  [key: string]: any; // Allow for dynamic properties from templates
  _docId?: string;
}

/** Elimina campos con valor undefined de un objeto (Firestore no permite undefined en setDoc) */
function limpiarUndefined<T extends Record<string, any>>(obj: T): Record<string, any> {
  const limpio: Record<string, any> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined) {
      limpio[key] = value;
    }
  }
  return limpio;
}

export async function addEquipoInstalado(equipo: EquipoInstaladoFirestore) {
  try {
    console.log('addEquipoInstalado: centroId=', equipo.centroId, 'sistemaId=', equipo.sistemaId, 'equipoId=', equipo.id);
    // Guardar TODOS los campos del equipo (incluyendo campos dinámicos de plantilla)
    const equipoData = limpiarUndefined({ ...equipo, updatedAt: new Date().toISOString() });

    if (equipo.id) {
      const ref = doc(db, 'centros', equipo.centroId, 'inventario', equipo.sistemaId, 'equipos', equipo.id);
      await setDoc(ref, { ...equipoData, id: equipo.id });
      return { ...equipo, _docId: equipo.id };
    } else {
      const col = collection(db, 'centros', equipo.centroId, 'inventario', equipo.sistemaId, 'equipos');
      const ref = await addDoc(col, equipoData);
      return { ...equipo, id: ref.id, _docId: ref.id };
    }
  } catch (e) {
    console.error('addEquipoInstalado error:', e);
    throw e;
  }
}

export async function updateEquipoInstalado(id: string, equipo: Partial<EquipoInstaladoFirestore>, fallbackCentroId?: string, fallbackSistemaId?: string) {
  try {
    let cId = equipo.centroId || fallbackCentroId;
    let sId = equipo.sistemaId || fallbackSistemaId;
    if (!cId || !sId) {
      try {
        const stored = typeof window !== 'undefined' ? JSON.parse(localStorage.getItem('firecheck_db_equipos_instalados') || '[]') : [];
        const found = stored.find((e: any) => e.id === id);
        if (found) {
          if (!cId) cId = found.centroId;
          if (!sId) sId = found.sistemaId;
        }
      } catch (storageErr) {
        // ignore storage parse error
      }
    }
    if (!cId || !sId) {
      console.warn('updateEquipoInstalado: faltan centroId o sistemaId', { id, equipo, cId, sId });
      return { _docId: id, ...equipo };
    }
    const ref = doc(db, 'centros', cId, 'inventario', sId, 'equipos', id);
    const cleanData = limpiarUndefined({ ...equipo, centroId: cId, sistemaId: sId, updatedAt: new Date().toISOString() });
    await setDoc(ref, cleanData, { merge: true });
    return { _docId: id, ...equipo };
  } catch (e) {
    console.error('updateEquipoInstalado error:', e);
    throw e;
  }
}

export async function deleteEquipoInstalado(centroId: string, sistemaId: string, equipoId: string) {
  try {
    let cId = centroId;
    let sId = sistemaId;
    if (!cId || !sId) {
      try {
        const stored = typeof window !== 'undefined' ? JSON.parse(localStorage.getItem('firecheck_db_equipos_instalados') || '[]') : [];
        const found = stored.find((e: any) => e.id === equipoId);
        if (found) {
          if (!cId) cId = found.centroId;
          if (!sId) sId = found.sistemaId;
        }
      } catch (storageErr) {
        // ignore storage parse error
      }
    }
    if (!cId || !sId || !equipoId) {
      console.warn('deleteEquipoInstalado omitido: falta centroId, sistemaId o equipoId', { centroId: cId, sistemaId: sId, equipoId });
      return false;
    }
    const ref = doc(db, 'centros', cId, 'inventario', sId, 'equipos', equipoId);
    await deleteDoc(ref);
    return true;
  } catch (e) {
    console.error('deleteEquipoInstalado error:', e);
    throw e;
  }
}

export function subscribeEquiposInstalados(centroId: string, sistemaId: string, callback: (equipos: EquipoInstaladoFirestore[]) => void) {
  try {
    if (!centroId || !sistemaId) {
      callback([]);
      return () => {};
    }
    const col = collection(db, 'centros', centroId, 'inventario', sistemaId, 'equipos');
    const unsub = onSnapshot(col, (snap) => {
      const items = snap.docs.map(d => {
        const data = d.data() as any;
        return { _docId: d.id, id: d.id, centroId, sistemaId, ...data } as EquipoInstaladoFirestore;
      });
      callback(items);
    }, (err) => {
      console.error('subscribeEquiposInstalados error:', err);
      callback([]);
    });
    return unsub;
  } catch (e) {
    console.error('subscribeEquiposInstalados error:', e);
    return () => {};
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// IMPUESTOS - Firestore CRUD
// ─────────────────────────────────────────────────────────────────────────────

export function subscribeImpuestos(callback: (config: ImpuestoConfig | null) => void) {
  try {
    const col = collection(db, 'impuestos');
    const unsub = onSnapshot(col, (snap) => {
      if (snap.empty) {
        callback(null);
        return;
      }
      const doc = snap.docs[0];
      const data = doc.data() as any;
      callback({
        _docId: doc.id,
        id: data?.id || doc.id,
        iva: typeof data?.iva === 'number' ? data.iva : 21,
        exento: data?.exento === true,
      });
    }, (err) => {
      console.error('subscribeImpuestos error:', err);
      callback(null);
    });
    return unsub;
  } catch (e) {
    console.error('subscribeImpuestos error:', e);
    return () => {};
  }
}

export async function saveImpuestoConfig(config: { iva: number; exento: boolean }) {
  try {
    const col = collection(db, 'impuestos');
    const snap = await getDocs(col);
    const data = {
      iva: config.iva,
      exento: config.exento,
      updatedAt: new Date().toISOString()
    };
    if (snap.empty) {
      const ref = await addDoc(col, data);
      return { _docId: ref.id, ...data };
    } else {
      const ref = doc(db, 'impuestos', snap.docs[0].id);
      await setDoc(ref, data, { merge: true });
      return { _docId: snap.docs[0].id, ...data };
    }
  } catch (e) {
    console.error('saveImpuestoConfig error:', e);
    throw e;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// CONFIGURACION INICIO (LOADER) - Firestore
// ─────────────────────────────────────────────────────────────────────────────

export function subscribeLoaderConfig(callback: (config: { imagenUrl?: string; escala?: number; fondoLoginUrl?: string; fondoLoaderUrl?: string; loaderEnabled?: boolean; fondoLoginEnabled?: boolean; fondoLoaderEnabled?: boolean } | null) => void) {
  try {
    const col = collection(db, 'configuracion_inicio');
    const unsub = onSnapshot(col, (snap) => {
      if (snap.empty) {
        callback(null);
        return;
      }
      const d = snap.docs[0].data() as any;
      callback({ 
        imagenUrl: d?.imagenUrl || '', 
        escala: typeof d?.escala === 'number' ? d.escala : 100,
        fondoLoginUrl: d?.fondoLoginUrl || '',
        fondoLoaderUrl: d?.fondoLoaderUrl || '',
        loaderEnabled: d?.loaderEnabled !== false,
        fondoLoginEnabled: d?.fondoLoginEnabled !== false,
        fondoLoaderEnabled: d?.fondoLoaderEnabled !== false
      });
    }, (err) => {
      console.error('subscribeLoaderConfig error:', err);
      callback(null);
    });
    return unsub;
  } catch (e) {
    console.error('subscribeLoaderConfig error:', e);
    return () => {};
  }
}

export async function saveLoaderConfig(config: { imagenUrl?: string; escala?: number; fondoLoginUrl?: string; fondoLoaderUrl?: string; loaderEnabled?: boolean; fondoLoginEnabled?: boolean; fondoLoaderEnabled?: boolean }) {
  try {
    const col = collection(db, 'configuracion_inicio');
    const snap = await getDocs(col);
    const data: Record<string, any> = {
      updatedAt: new Date().toISOString()
    };
    if (config.imagenUrl !== undefined) data.imagenUrl = config.imagenUrl;
    if (typeof config.escala === 'number') data.escala = config.escala;
    if (config.fondoLoginUrl !== undefined) data.fondoLoginUrl = config.fondoLoginUrl;
    if (config.fondoLoaderUrl !== undefined) data.fondoLoaderUrl = config.fondoLoaderUrl;
    if (typeof config.loaderEnabled === 'boolean') data.loaderEnabled = config.loaderEnabled;
    if (typeof config.fondoLoginEnabled === 'boolean') data.fondoLoginEnabled = config.fondoLoginEnabled;
    if (typeof config.fondoLoaderEnabled === 'boolean') data.fondoLoaderEnabled = config.fondoLoaderEnabled;
    if (snap.empty) {
      const ref = await addDoc(col, data);
      return { _docId: ref.id, ...data };
    } else {
      const ref = doc(db, 'configuracion_inicio', snap.docs[0].id);
      await setDoc(ref, data, { merge: true });
      return { _docId: snap.docs[0].id, ...data };
    }
  } catch (e) {
    console.error('saveLoaderConfig error:', e);
    throw e;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// CONFIGURACIÓN DE FIRMAS DE USUARIOS - Firestore CRUD
// ─────────────────────────────────────────────────────────────────────────────

export interface FirmaConfig {
  id: string;
  _docId?: string;
  usuario: string;
  firmaUrl: string;
  createdAt?: string;
}

export function subscribeFirmasConfig(callback: (firmas: FirmaConfig[]) => void) {
  try {
    const col = collection(db, 'configuracion_firmas');
    return onSnapshot(col, (snap) => {
      const list = snap.docs.map(d => ({ _docId: d.id, id: d.id, ...(d.data() as any) })) as FirmaConfig[];
      list.sort((a, b) => (a.usuario || '').localeCompare(b.usuario || '', 'es', { sensitivity: 'base' }));
      callback(list);
    }, (err) => {
      console.error('subscribeFirmasConfig error:', err);
      callback([]);
    });
  } catch (e) {
    console.error('subscribeFirmasConfig error:', e);
    return () => {};
  }
}

export async function addFirmaConfig(firma: Omit<FirmaConfig, 'id'>) {
  try {
    const col = collection(db, 'configuracion_firmas');
    const data = {
      usuario: firma.usuario,
      firmaUrl: firma.firmaUrl,
      createdAt: firma.createdAt || new Date().toISOString()
    };
    const ref = await addDoc(col, data);
    return { _docId: ref.id, id: ref.id, ...data };
  } catch (e) {
    console.error('addFirmaConfig error:', e);
    throw e;
  }
}

export async function deleteFirmaConfig(docId: string) {
  try {
    await deleteDoc(doc(db, 'configuracion_firmas', docId));
  } catch (e) {
    console.error('deleteFirmaConfig error:', e);
    throw e;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// CHECKLIST - Firestore CRUD
// ─────────────────────────────────────────────────────────────────────────────

export type TipoRespuestaChecklist = 'check' | 'texto' | 'texto-largo' | 'numero' | 'fecha' | 'imagen' | 'desplegable' | 'seccion' | 'tabla' | 'seleccion' | 'grafico';

export interface ChecklistItem {
  id: string;
  sistemaId: string;       // ID del sistema al que pertenece (ej: id de SistemaCategoria)
  sistemaNombre: string;   // Nombre del sistema para referencia
  label: string;           // Texto de la pregunta/check
  key: string;             // Clave única para el check (ej: checkAcceso, checkAltura)
  orden: number;           // Orden de aparición
  tipoRespuesta: TipoRespuestaChecklist;  // Tipo de respuesta: 'check' | 'texto' | 'numero' | 'fecha'
  horizontal?: boolean;    // Si se muestra en disposición horizontal (pregunta a la izq, respuesta a la der)
  opciones?: string[];     // Opciones si es desplegable (y cabeceras horizontales para tablas)
  filasInicio?: number;    // Cantidad inicial de filas para tablas
  filasNombres?: string[];  // Nombres predefinidos de las filas (cabecera vertical para tablas)
  valorPredeterminado?: string; // Valor por defecto / predeterminado
}

// ─── CHECKLIST POR COLECCIÓN DINÁMICA (checklist_{sistemaNombre}) ────────

function getChecklistCollectionName(sistemaNombre: string): string {
  // Normalizar: minúsculas, sin espacios, sin caracteres especiales
  const nombre = sistemaNombre.toLowerCase().replace(/[^a-z0-9]/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '');
  return `checklist_${nombre}`;
}

export function subscribeChecklists(sistemaId: string, callback: (items: ChecklistItem[]) => void) {
  try {
    const col = collection(db, 'checklist');
    const q = query(col, where('sistemaId', '==', sistemaId), orderBy('orden', 'asc'));
    const unsub = onSnapshot(q, (snap) => {
      const items: ChecklistItem[] = [];
      snap.forEach((doc) => {
        const data = doc.data() as any;
        items.push({
          id: doc.id,
          sistemaId: data.sistemaId || '',
          sistemaNombre: data.sistemaNombre || '',
          label: data.label || '',
          key: data.key || '',
          orden: data.orden || 0,
          tipoRespuesta: data.tipoRespuesta || 'check',
          opciones: data.opciones || [],
          horizontal: data.horizontal === true,
          filasInicio: data.filasInicio,
        });
      });
      callback(items);
    }, (err) => {
      console.error('subscribeChecklists error:', err);
      callback([]);
    });
    return unsub;
  } catch (e) {
    console.error('subscribeChecklists error:', e);
    return () => {};
  }
}

export async function addChecklistItem(item: Omit<ChecklistItem, 'id'>) {
  try {
    const col = collection(db, 'checklist');
    const docRef = await addDoc(col, item);
    return { id: docRef.id, ...item };
  } catch (e) {
    console.error('addChecklistItem error:', e);
    throw e;
  }
}

export async function updateChecklistItem(id: string, data: Partial<ChecklistItem>) {
  try {
    const docRef = doc(db, 'checklist', id);
    await updateDoc(docRef, data);
  } catch (e) {
    console.error('updateChecklistItem error:', e);
    throw e;
  }
}

export async function deleteChecklistItem(id: string) {
  try {
    const docRef = doc(db, 'checklist', id);
    await deleteDoc(docRef);
  } catch (e) {
    console.error('deleteChecklistItem error:', e);
    throw e;
  }
}

export async function saveChecklistBatch(items: Omit<ChecklistItem, 'id'>[]) {
  try {
    const col = collection(db, 'checklist');
    const results = [];
    for (const item of items) {
      const docRef = await addDoc(col, item);
      results.push({ id: docRef.id, ...item });
    }
    return results;
  } catch (e) {
    console.error('saveChecklistBatch error:', e);
    throw e;
  }
}

// ─── CHECKLIST POR COLECCIÓN DINÁMICA (checklist_{sistemaNombre}) ────────

export function subscribeChecklistsPorSistema(sistemaNombre: string, callback: (items: ChecklistItem[]) => void) {
  try {
    const colName = getChecklistCollectionName(sistemaNombre);
    const col = collection(db, colName);
    const q = query(col, orderBy('orden', 'asc'));
    const unsub = onSnapshot(q, (snap) => {
      const items: ChecklistItem[] = [];
      snap.forEach((doc) => {
        const data = doc.data() as any;
        items.push({
          id: doc.id,
          sistemaId: data.sistemaId || '',
          sistemaNombre: data.sistemaNombre || sistemaNombre,
          label: data.label || '',
          key: data.key || '',
          orden: data.orden || 0,
          tipoRespuesta: data.tipoRespuesta || 'check',
        });
      });
      callback(items);
    }, (err) => {
      console.error(`subscribeChecklistsPorSistema(${colName}) error:`, err);
      callback([]);
    });
    return unsub;
  } catch (e) {
    console.error('subscribeChecklistsPorSistema error:', e);
    return () => {};
  }
}

export async function saveChecklistBatchPorSistema(sistemaNombre: string, items: Omit<ChecklistItem, 'id'>[]) {
  try {
    const colName = getChecklistCollectionName(sistemaNombre);
    const col = collection(db, colName);
    const results = [];
    for (const item of items) {
      const docRef = await addDoc(col, item);
      results.push({ id: docRef.id, ...item });
    }
    return results;
  } catch (e) {
    console.error(`saveChecklistBatchPorSistema(${sistemaNombre}) error:`, e);
    throw e;
  }
}

export async function deleteChecklistItemPorSistema(sistemaNombre: string, id: string) {
  try {
    const colName = getChecklistCollectionName(sistemaNombre);
    const docRef = doc(db, colName, id);
    await deleteDoc(docRef);
  } catch (e) {
    console.error(`deleteChecklistItemPorSistema(${sistemaNombre}) error:`, e);
    throw e;
  }
}

export async function updateChecklistItemPorSistema(sistemaNombre: string, id: string, data: Partial<ChecklistItem>) {
  try {
    const colName = getChecklistCollectionName(sistemaNombre);
    const docRef = doc(db, colName, id);
    await updateDoc(docRef, data);
  } catch (e) {
    console.error(`updateChecklistItemPorSistema(${sistemaNombre}) error:`, e);
    throw e;
  }
}

// ─── REPARACIONES Y AVERÍAS ──────────────────────────────────────────────────
export interface ReparacionItem {
  id: string;
  _docId?: string;
  titulo?: string;
  empresaId?: string;
  clienteId?: string;
  clienteNombre?: string;
  clienteNombreLibre?: string;
  centroId?: string;
  centroNombreLibre?: string;
  reparacion: string;
  lugar: string;
  tecnicoAsignado: string;
  comercial: string;
  estado: 'Pendiente' | 'En curso' | 'Parado' | 'Finalizado';
  fechaCreacion: string;
  fecha?: string;
  fechaFinProgramada?: string;
  mes?: string;
  observaciones?: string;
  nota?: string;
  facturado?: boolean;
  albaranId?: string;
  pedidoId?: string;
  numeroPedido?: string;
  presupuestoId?: string;
  resueltaManual?: boolean;
  fechaConfirmada?: boolean;
  items?: { cantidad: number; concepto: string; descripcion: string; precioUnidad: number; descuento?: number; subtotal: number; }[];
  total?: number;
}

export function subscribeReparaciones(callback: (items: ReparacionItem[]) => void) {
  try {
    const col = collection(db, 'reparaciones');
    const unsub = onSnapshot(col, (snap) => {
      const items = snap.docs.map(d => {
        const data = d.data() as any;
        return {
          _docId: d.id,
          id: data?.id ?? d.id,
          titulo: data?.titulo || '',
          empresaId: data?.empresaId || '',
          clienteId: data?.clienteId || '',
          clienteNombre: data?.clienteNombre || '',
          clienteNombreLibre: data?.clienteNombreLibre || '',
          centroId: data?.centroId || '',
          centroNombreLibre: data?.centroNombreLibre || '',
          reparacion: data?.reparacion || '',
          lugar: data?.lugar || '',
          tecnicoAsignado: data?.tecnicoAsignado || '',
          comercial: data?.comercial || '',
          estado: data?.estado || 'Pendiente',
          fechaCreacion: data?.fechaCreacion || new Date().toISOString(),
          fecha: data?.fecha || (data?.fechaCreacion ? data.fechaCreacion.slice(0, 10) : ''),
          fechaFinProgramada: data?.fechaFinProgramada || data?.fechaFin || '',
          mes: data?.mes || '',
          observaciones: data?.observaciones || '',
          nota: data?.nota || data?.observaciones || '',
          facturado: !!data?.facturado,
          albaranId: data?.albaranId || '',
          pedidoId: data?.pedidoId || '',
          numeroPedido: data?.numeroPedido || data?.pedidoId || '',
          presupuestoId: data?.presupuestoId || '',
          resueltaManual: !!data?.resueltaManual,
          fechaConfirmada: !!data?.fechaConfirmada,
          items: Array.isArray(data?.items) ? data.items : [],
          total: Number(data?.total) || 0,
        } as ReparacionItem;
      });
      callback(items);
    }, (err) => {
      console.error('subscribeReparaciones error:', err);
      callback([]);
    });
    return unsub;
  } catch (e) {
    console.error('subscribeReparaciones error:', e);
    return () => {};
  }
}

export async function addReparacion(data: ReparacionItem) {
  try {
    const col = collection(db, 'reparaciones');
    const dataToSave = cleanFirestoreData({ ...data, updatedAt: new Date().toISOString() });
    const docRef = await addDoc(col, dataToSave);
    return { ...dataToSave, _docId: docRef.id };
  } catch (e) {
    console.error('addReparacion error:', e);
    throw e;
  }
}

export async function updateReparacion(docId: string, data: Partial<ReparacionItem>) {
  try {
    const dataToSave = cleanFirestoreData({ ...data, updatedAt: new Date().toISOString() });
    const docRef = doc(db, 'reparaciones', docId);
    try {
      await updateDoc(docRef, dataToSave as any);
    } catch {
      const q = query(collection(db, 'reparaciones'), where('id', '==', docId));
      const snap = await getDocs(q);
      if (!snap.empty) {
        await updateDoc(snap.docs[0].ref, dataToSave as any);
      } else {
        await setDoc(docRef, dataToSave as any, { merge: true });
      }
    }
  } catch (e) {
    console.error('updateReparacion error:', e);
    throw e;
  }
}

export async function deleteReparacion(docId: string) {
  try {
    const docRef = doc(db, 'reparaciones', docId);
    await deleteDoc(docRef);
  } catch (e) {
    console.error('deleteReparacion error:', e);
    throw e;
  }
}

// ─── INSTALACIONES ───────────────────────────────────────────────────────────
export interface InstalacionItem {
  id: string;
  _docId?: string;
  titulo?: string;
  empresaId?: string;
  clienteId?: string;
  clienteNombre?: string;
  clienteNombreLibre?: string;
  centroId?: string;
  centroNombreLibre?: string;
  instalacion: string;
  lugar: string;
  tecnicoAsignado: string;
  comercial: string;
  estado: 'Pendiente' | 'En curso' | 'Parado' | 'Finalizado';
  fechaCreacion: string;
  fecha?: string;
  fechaFinProgramada?: string;
  mes?: string;
  observaciones?: string;
  nota?: string;
  facturado?: boolean;
  albaranId?: string;
  pedidoId?: string;
  numeroPedido?: string;
  presupuestoId?: string;
  resueltaManual?: boolean;
  fechaConfirmada?: boolean;
  items?: { cantidad: number; concepto: string; descripcion: string; precioUnidad: number; descuento?: number; subtotal: number; }[];
  total?: number;
}

export function subscribeInstalaciones(callback: (items: InstalacionItem[]) => void) {
  try {
    const col = collection(db, 'instalaciones');
    const unsub = onSnapshot(col, (snap) => {
      const items = snap.docs.map(d => {
        const data = d.data() as any;
        return {
          _docId: d.id,
          id: data?.id ?? d.id,
          titulo: data?.titulo || '',
          empresaId: data?.empresaId || '',
          clienteId: data?.clienteId || '',
          clienteNombre: data?.clienteNombre || '',
          clienteNombreLibre: data?.clienteNombreLibre || '',
          centroId: data?.centroId || '',
          centroNombreLibre: data?.centroNombreLibre || '',
          instalacion: data?.instalacion || '',
          lugar: data?.lugar || '',
          tecnicoAsignado: data?.tecnicoAsignado || '',
          comercial: data?.comercial || '',
          estado: data?.estado || 'Pendiente',
          fechaCreacion: data?.fechaCreacion || new Date().toISOString(),
          fecha: data?.fecha || (data?.fechaCreacion ? data.fechaCreacion.slice(0, 10) : ''),
          fechaFinProgramada: data?.fechaFinProgramada || data?.fechaFin || '',
          mes: data?.mes || '',
          observaciones: data?.observaciones || '',
          nota: data?.nota || data?.observaciones || '',
          facturado: !!data?.facturado,
          albaranId: data?.albaranId || '',
          pedidoId: data?.pedidoId || '',
          numeroPedido: data?.numeroPedido || data?.pedidoId || '',
          presupuestoId: data?.presupuestoId || '',
          resueltaManual: !!data?.resueltaManual,
          fechaConfirmada: !!data?.fechaConfirmada,
          items: Array.isArray(data?.items) ? data.items : [],
          total: Number(data?.total) || 0,
        } as InstalacionItem;
      });
      callback(items);
    }, (err) => {
      console.error('subscribeInstalaciones error:', err);
      callback([]);
    });
    return unsub;
  } catch (e) {
    console.error('subscribeInstalaciones error:', e);
    return () => {};
  }
}

export async function addInstalacion(data: InstalacionItem) {
  try {
    const col = collection(db, 'instalaciones');
    const dataToSave = cleanFirestoreData({ ...data, updatedAt: new Date().toISOString() });
    const docRef = await addDoc(col, dataToSave);
    return { ...dataToSave, _docId: docRef.id };
  } catch (e) {
    console.error('addInstalacion error:', e);
    throw e;
  }
}

export async function updateInstalacion(docId: string, data: Partial<InstalacionItem>) {
  try {
    const dataToSave = cleanFirestoreData({ ...data, updatedAt: new Date().toISOString() });
    const docRef = doc(db, 'instalaciones', docId);
    try {
      await updateDoc(docRef, dataToSave as any);
    } catch {
      const q = query(collection(db, 'instalaciones'), where('id', '==', docId));
      const snap = await getDocs(q);
      if (!snap.empty) {
        await updateDoc(snap.docs[0].ref, dataToSave as any);
      } else {
        await setDoc(docRef, dataToSave as any, { merge: true });
      }
    }
  } catch (e) {
    console.error('updateInstalacion error:', e);
    throw e;
  }
}

export async function deleteInstalacion(docId: string) {
  try {
    const docRef = doc(db, 'instalaciones', docId);
    await deleteDoc(docRef);
  } catch (e) {
    console.error('deleteInstalacion error:', e);
    throw e;
  }
}

// ─── URGENCIAS ──────────────────────────────────────────────────────────────
export interface UrgenciaItem {
  id: string;
  _docId?: string;
  titulo?: string;
  empresaId?: string;
  clienteId?: string;
  clienteNombre?: string;
  clienteNombreLibre?: string;
  centroId?: string;
  centroNombreLibre?: string;
  urgencia: string;
  lugar: string;
  tecnicoAsignado: string;
  comercial: string;
  prioridad: 'Baja' | 'Media' | 'Alta';
  estado: 'Pendiente' | 'En curso' | 'Parado' | 'Finalizado';
  fechaCreacion: string;
  fecha?: string;
  fechaFinProgramada?: string;
  mes?: string;
  observaciones?: string;
  nota?: string;
  facturado?: boolean;
  albaranId?: string;
  pedidoId?: string;
  numeroPedido?: string;
  resueltaManual?: boolean;
  fechaConfirmada?: boolean;
  items?: { cantidad: number; concepto: string; descripcion: string; precioUnidad: number; descuento?: number; subtotal: number; }[];
  total?: number;
}

export function subscribeUrgencias(callback: (items: UrgenciaItem[]) => void) {
  try {
    const col = collection(db, 'urgencias');
    const unsub = onSnapshot(col, (snap) => {
      const items = snap.docs.map(d => {
        const data = d.data() as any;
        return {
          _docId: d.id,
          id: data?.id ?? d.id,
          titulo: data?.titulo || '',
          empresaId: data?.empresaId || '',
          clienteId: data?.clienteId || '',
          clienteNombre: data?.clienteNombre || '',
          clienteNombreLibre: data?.clienteNombreLibre || '',
          centroId: data?.centroId || '',
          centroNombreLibre: data?.centroNombreLibre || '',
          urgencia: data?.urgencia || '',
          lugar: data?.lugar || '',
          tecnicoAsignado: data?.tecnicoAsignado || '',
          comercial: data?.comercial || '',
          prioridad: data?.prioridad || 'Media',
          estado: data?.estado || 'Pendiente',
          fechaCreacion: data?.fechaCreacion || new Date().toISOString(),
          fecha: data?.fecha || (data?.fechaCreacion ? data.fechaCreacion.slice(0, 10) : ''),
          fechaFinProgramada: data?.fechaFinProgramada || data?.fechaFin || '',
          mes: data?.mes || '',
          observaciones: data?.observaciones || '',
          nota: data?.nota || data?.observaciones || '',
          facturado: !!data?.facturado,
          albaranId: data?.albaranId || '',
          pedidoId: data?.pedidoId || '',
          numeroPedido: data?.numeroPedido || data?.pedidoId || '',
          resueltaManual: !!data?.resueltaManual,
          fechaConfirmada: !!data?.fechaConfirmada,
          items: Array.isArray(data?.items) ? data.items : [],
          total: Number(data?.total) || 0,
        } as UrgenciaItem;
      });
      callback(items);
    }, (err) => {
      console.error('subscribeUrgencias error:', err);
      callback([]);
    });
    return unsub;
  } catch (e) {
    console.error('subscribeUrgencias error:', e);
    return () => {};
  }
}

export async function addUrgencia(data: UrgenciaItem) {
  try {
    const col = collection(db, 'urgencias');
    const dataToSave = cleanFirestoreData({ ...data, updatedAt: new Date().toISOString() });
    const docRef = await addDoc(col, dataToSave);
    return { ...dataToSave, _docId: docRef.id };
  } catch (e) {
    console.error('addUrgencia error:', e);
    throw e;
  }
}

export async function updateUrgencia(docId: string, data: Partial<UrgenciaItem>) {
  try {
    const dataToSave = cleanFirestoreData({ ...data, updatedAt: new Date().toISOString() });
    const docRef = doc(db, 'urgencias', docId);
    try {
      await updateDoc(docRef, dataToSave as any);
    } catch {
      const q = query(collection(db, 'urgencias'), where('id', '==', docId));
      const snap = await getDocs(q);
      if (!snap.empty) {
        await updateDoc(snap.docs[0].ref, dataToSave as any);
      } else {
        await setDoc(docRef, dataToSave as any, { merge: true });
      }
    }
  } catch (e) {
    console.error('updateUrgencia error:', e);
    throw e;
  }
}

export async function deleteUrgencia(docId: string) {
  try {
    const docRef = doc(db, 'urgencias', docId);
    await deleteDoc(docRef);
  } catch (e) {
    console.error('deleteUrgencia error:', e);
    throw e;
  }
}

// ─── REVISIONES ANUALES PERIÓDICAS ───────────────────────────────────────────
export interface RevisionItem {
  id: string;
  _docId?: string;
  centroId?: string;
  centroNombre?: string;
  codigoCentro?: string;
  empresaMantenedora?: string;
  ubicacion?: string;
  mes?: string;
  tipoRevision?: string;
  estado: 'Planificado' | 'En curso' | 'Parado' | 'Finalizado';
  fechaCreacion?: string;
  observaciones?: string;
  nota?: string;
}

export function subscribeRevisiones(callback: (items: RevisionItem[]) => void) {
  try {
    const col = collection(db, 'revisiones');
    const unsub = onSnapshot(col, (snap) => {
      const items = snap.docs.map(d => {
        const data = d.data() as any;
        return {
          _docId: d.id,
          id: data?.id ?? d.id,
          centroId: data?.centroId || '',
          centroNombre: data?.centroNombre || '',
          codigoCentro: data?.codigoCentro || '',
          empresaMantenedora: data?.empresaMantenedora || '',
          ubicacion: data?.ubicacion || '',
          mes: data?.mes || '',
          tipoRevision: data?.tipoRevision || '',
          estado: data?.estado || 'Planificado',
          fechaCreacion: data?.fechaCreacion || new Date().toISOString(),
          observaciones: data?.observaciones || '',
          nota: data?.nota || data?.observaciones || '',
        } as RevisionItem;
      });
      callback(items);
    }, (err) => {
      console.error('subscribeRevisiones error:', err);
      callback([]);
    });
    return unsub;
  } catch (e) {
    console.error('subscribeRevisiones error:', e);
    return () => {};
  }
}

export async function addRevision(data: RevisionItem) {
  try {
    const col = collection(db, 'revisiones');
    const docRef = await addDoc(col, data);
    return { ...data, _docId: docRef.id };
  } catch (e) {
    console.error('addRevision error:', e);
    throw e;
  }
}

export async function updateRevision(docId: string, data: Partial<RevisionItem>) {
  try {
    const docRef = doc(db, 'revisiones', docId);
    await updateDoc(docRef, data as any);
  } catch (e) {
    console.error('updateRevision error:', e);
    throw e;
  }
}

export async function deleteRevision(docId: string) {
  try {
    const docRef = doc(db, 'revisiones', docId);
    await deleteDoc(docRef);
  } catch (e) {
    console.error('deleteRevision error:', e);
    throw e;
  }
}

export function subscribeUsuarios(callback: (usuarios: any[]) => void) {
  try {
    const col = collection(db, 'usuarios');
    const unsub = onSnapshot(col, (snap) => {
      const items = snap.docs.map(d => ({
        _docId: d.id,
        id: d.id,
        ...d.data()
      }));
      try {
        localStorage.setItem('firecheck_db_usuarios', JSON.stringify(items));
      } catch (err) {
        console.warn('Error guardando usuarios en localStorage:', err);
      }
      callback(items);
    }, (err) => {
      console.error('subscribeUsuarios error:', err);
      try {
        const stored = localStorage.getItem('firecheck_db_usuarios');
        if (stored) callback(JSON.parse(stored));
        else callback([]);
      } catch {
        callback([]);
      }
    });
    return unsub;
  } catch (e) {
    console.error('subscribeUsuarios error:', e);
    return () => {};
  }
}

export interface FichajeHorario {
  id?: string;
  _docId?: string;
  usuarioId: string;
  usuarioNombre: string;
  usuarioRol: string;
  tipo: 'entrada' | 'salida';
  fecha: string; // YYYY-MM-DD
  hora: string;  // HH:mm:ss
  timestamp: number;
  notas?: string;
  origen?: string;
}

export async function registrarFichaje(data: {
  usuarioId: string;
  usuarioNombre: string;
  usuarioRol: string;
  tipo: 'entrada' | 'salida';
  notas?: string;
}) {
  try {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const seconds = String(now.getSeconds()).padStart(2, '0');

    const fecha = `${year}-${month}-${day}`;
    const hora = `${hours}:${minutes}:${seconds}`;
    const timestamp = now.getTime();

    const record: FichajeHorario = {
      usuarioId: data.usuarioId,
      usuarioNombre: data.usuarioNombre,
      usuarioRol: data.usuarioRol || 'usuario',
      tipo: data.tipo,
      fecha,
      hora,
      timestamp,
      notas: data.notas || '',
      origen: 'web'
    };

    const col = collection(db, 'registro_horario');
    const docRef = await addDoc(col, record);
    return { ...record, _docId: docRef.id, id: docRef.id };
  } catch (e) {
    console.error('registrarFichaje error:', e);
    throw e;
  }
}

export function subscribeRegistroHorario(callback: (registros: FichajeHorario[]) => void) {
  try {
    const col = collection(db, 'registro_horario');
    const q = query(col, orderBy('timestamp', 'desc'));
    const unsub = onSnapshot(q, (snap) => {
      const items = snap.docs.map(d => ({
        _docId: d.id,
        id: d.id,
        ...d.data()
      })) as FichajeHorario[];
      callback(items);
    }, (err) => {
      console.error('subscribeRegistroHorario error:', err);
      callback([]);
    });
    return unsub;
  } catch (e) {
    console.error('subscribeRegistroHorario error:', e);
    return () => {};
  }
}

export async function deleteRegistroHorario(docId: string) {
  try {
    const docRef = doc(db, 'registro_horario', docId);
    await deleteDoc(docRef);
  } catch (e) {
    console.error('deleteRegistroHorario error:', e);
    throw e;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// PAPELERA DE RECICLAJE (Centralizada - Retención 100 Días)
// ─────────────────────────────────────────────────────────────────────────────

export interface PapeleraItem {
  id: string;
  originalDocId: string;
  coleccion: string;
  tipo: string;
  titulo: string;
  clienteNombre?: string;
  centroNombre?: string;
  datos: Record<string, any>;
  fechaEliminacion: string;
  fechaExpiracion: string;
  eliminadoPor?: string;
  _docId?: string;
}

function cleanUndefinedForFirestore(obj: any): any {
  if (obj === undefined) return null;
  if (obj === null) return null;
  if (typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) {
    return obj.map(cleanUndefinedForFirestore);
  }
  const clean: Record<string, any> = {};
  for (const [key, val] of Object.entries(obj)) {
    if (val !== undefined) {
      clean[key] = cleanUndefinedForFirestore(val);
    }
  }
  return clean;
}

export async function moverAPapelera(params: {
  coleccion: string;
  originalDocId: string;
  tipo: string;
  titulo: string;
  clienteNombre?: string;
  centroNombre?: string;
  datos: Record<string, any>;
  usuario?: string;
}) {
  try {
    const fechaEliminacion = new Date().toISOString();
    const expDate = new Date();
    expDate.setDate(expDate.getDate() + 100);
    const fechaExpiracion = expDate.toISOString();

    const sanitizedDatos = cleanUndefinedForFirestore(params.datos || {});

    const papeleraCol = collection(db, 'papelera');
    await addDoc(papeleraCol, {
      originalDocId: params.originalDocId,
      coleccion: params.coleccion,
      tipo: params.tipo,
      titulo: params.titulo || 'Sin título',
      clienteNombre: params.clienteNombre || '',
      centroNombre: params.centroNombre || '',
      datos: sanitizedDatos,
      fechaEliminacion,
      fechaExpiracion,
      eliminadoPor: params.usuario || 'Usuario'
    });

    // Eliminar de la colección de origen
    const originalRef = doc(db, params.coleccion, params.originalDocId);
    await deleteDoc(originalRef);

    console.info(`moverAPapelera: Documento ${params.originalDocId} de ${params.coleccion} movido a papelera`);
    return true;
  } catch (e) {
    console.error('moverAPapelera error:', e);
    throw e;
  }
}

export function subscribePapelera(callback: (items: PapeleraItem[]) => void) {
  try {
    const col = collection(db, 'papelera');
    const q = query(col, orderBy('fechaEliminacion', 'desc'));
    const unsub = onSnapshot(q, async (snap) => {
      const now = Date.now();
      const validItems: PapeleraItem[] = [];

      for (const d of snap.docs) {
        const data = d.data() as any;
        const expTime = data.fechaExpiracion ? new Date(data.fechaExpiracion).getTime() : 0;

        // Si han pasado más de 100 días, purgar automáticamente de Firestore
        if (expTime > 0 && expTime < now) {
          deleteDoc(doc(db, 'papelera', d.id)).catch(err =>
            console.error('Error purgando elemento caducado de papelera:', err)
          );
        } else {
          validItems.push({
            _docId: d.id,
            id: d.id,
            ...data
          });
        }
      }

      callback(validItems);
    }, (err) => {
      console.error('subscribePapelera error:', err);
      callback([]);
    });

    return unsub;
  } catch (e) {
    console.error('subscribePapelera error:', e);
    return () => {};
  }
}

export async function restaurarElementoPapelera(item: PapeleraItem) {
  try {
    if (!item.coleccion || !item.originalDocId || !item.datos) {
      throw new Error('Datos insuficientes para restaurar el elemento.');
    }

    // Reinsertar en la colección original
    const originalRef = doc(db, item.coleccion, item.originalDocId);
    await setDoc(originalRef, item.datos);

    // Eliminar de la papelera
    const papeleraRef = doc(db, 'papelera', item._docId || item.id);
    await deleteDoc(papeleraRef);

    // Si es un parte, sincronizar de inmediato en el almacenamiento local para reactividad inmediata
    if (item.coleccion === 'partes') {
      try {
        const stored = JSON.parse(localStorage.getItem('firecheck_db_partes') || '[]');
        const targetId = item.originalDocId;
        const index = stored.findIndex((p: any) => (p._docId || p.id) === targetId || p.id === item.datos.id);
        const restoredItem = { _docId: targetId, id: item.datos.id || targetId, ...item.datos };
        if (index >= 0) {
          stored[index] = restoredItem;
        } else {
          stored.unshift(restoredItem);
        }
        localStorage.setItem('firecheck_db_partes', JSON.stringify(stored));
      } catch (err) {
        console.warn('Error sincronizando localStorage al restaurar parte:', err);
      }
    }

    console.info(`restaurarElementoPapelera: ${item.originalDocId} restaurado en ${item.coleccion}`);
    return true;
  } catch (e) {
    console.error('restaurarElementoPapelera error:', e);
    throw e;
  }
}

export async function eliminarDefinitivoPapelera(docId: string) {
  try {
    const papeleraRef = doc(db, 'papelera', docId);
    await deleteDoc(papeleraRef);
    console.info(`eliminarDefinitivoPapelera: ${docId} eliminado físicamente`);
    return true;
  } catch (e) {
    console.error('eliminarDefinitivoPapelera error:', e);
    throw e;
  }
}

export async function vaciarPapeleraCompleta() {
  try {
    const snap = await getDocs(collection(db, 'papelera'));
    const promises = snap.docs.map(d => deleteDoc(doc(db, 'papelera', d.id)));
    await Promise.all(promises);
    console.info('vaciarPapeleraCompleta: Papelera vaciada');
    return true;
  } catch (e) {
    console.error('vaciarPapeleraCompleta error:', e);
    throw e;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// BLOC DE NOTAS (NOTAS COMPARTIDAS) - Firestore CRUD
// ─────────────────────────────────────────────────────────────────────────────

export interface NotaPlanoElemento {
  id: string;
  tipo:
    | 'pen'
    | 'eraser'
    | 'line'
    | 'dashed-line'
    | 'arrow'
    | 'rect'
    | 'circle'
    | 'polygon'
    | 'escalera'
    | 'door'
    | 'puerta-rf'
    | 'puerta-corredera'
    | 'detector'
    | 'extintor'
    | 'bie'
    | 'hidrante'
    | 'centralita'
    | 'pulsador'
    | 'sirena'
    | 'barrera'
    | 'barrera-espejo'
    | 'deposito'
    | 'grupo-presion'
    | 'sprinkler'
    | 'measure'
    | 'text';
  color: string;
  lineWidth: number;
  x1?: number;
  y1?: number;
  x2?: number;
  y2?: number;
  x?: number;
  y?: number;
  text?: string;
  ff?: string;
  ut?: string;
  ph?: string;
  numero?: number;
  estadoSenal?: string;
  labelPos?: 'bottom' | 'top' | 'left' | 'right';
  rotation?: number;
  closed?: boolean;
  points?: { x: number; y: number }[];
}

export interface NotaSeccionItem {
  id: string;
  titulo: string;
  contenidoHtml: string;
  dibujoDataUrl?: string;
  planoElementos?: NotaPlanoElemento[];
  planoSymbolSize?: 'pequeno' | 'mediano' | 'grande';
}

export interface NotaBlocItem {
  id?: string;
  _docId?: string;
  categoria: 'Compras' | 'Visitas' | 'Presupuestos' | 'Varias' | 'Completadas' | string;
  lugar: string;          // TÍTULO en mayúsculas y negrita (el lugar)
  motivo: string;         // Motivo o lo que hay que hacer (tono más suave)
  contenido?: string;     // Detalle completo sin límite
  usuarioNombre: string;  // Nombre del usuario que ha registrado la nota
  usuarioId?: string;     // ID del usuario que creó la nota
  prioridad: 'Baja' | 'Media' | 'Alta' | 'Urgente';
  fechaCreacion: string;  // ISO string
  fechaActualizacion?: string;
  completada?: boolean;
  completadaPor?: string;
  fechaCompletada?: string;
  categoriaAnterior?: string;
  alarmaActiva?: boolean;
  alarmaFecha?: string;
  alarmaNotificada?: boolean;
  secciones?: NotaSeccionItem[];
  empresaMantenedora?: string;
  clienteNombre?: string;
  centroNombre?: string;
}

export function subscribeNotasBloc(callback: (items: NotaBlocItem[]) => void) {
  try {
    const col = collection(db, 'notas_bloc');
    const unsub = onSnapshot(col, (snap) => {
      const items = snap.docs.map(d => {
        const data = d.data() as any;
        return {
          _docId: d.id,
          id: data?.id ?? d.id,
          categoria: data?.categoria || 'Varias',
          lugar: data?.lugar || '',
          motivo: data?.motivo || '',
          contenido: data?.contenido || '',
          usuarioNombre: data?.usuarioNombre || 'Usuario',
          usuarioId: data?.usuarioId || '',
          prioridad: data?.prioridad || 'Media',
          fechaCreacion: data?.fechaCreacion || new Date().toISOString(),
          fechaActualizacion: data?.fechaActualizacion || '',
          alarmaActiva: Boolean(data?.alarmaActiva),
          alarmaFecha: data?.alarmaFecha || '',
          alarmaNotificada: Boolean(data?.alarmaNotificada),
          secciones: Array.isArray(data?.secciones) ? data.secciones : [],
          empresaMantenedora: data?.empresaMantenedora || '',
          clienteNombre: data?.clienteNombre || '',
          centroNombre: data?.centroNombre || '',
        } as NotaBlocItem;
      });
      try {
        localStorage.setItem('firecheck_db_notas_bloc', JSON.stringify(items));
      } catch (e) {
        console.error('Error guardando notas_bloc en localStorage:', e);
      }
      callback(items);
    }, (err) => {
      console.error('subscribeNotasBloc error:', err);
      try {
        const cached = localStorage.getItem('firecheck_db_notas_bloc');
        if (cached) callback(JSON.parse(cached));
      } catch {
        callback([]);
      }
    });
    return unsub;
  } catch (e) {
    console.error('subscribeNotasBloc error:', e);
    return () => {};
  }
}

export async function addNotaBloc(data: NotaBlocItem) {
  try {
    const col = collection(db, 'notas_bloc');
    const dataToSave = cleanUndefinedForFirestore({
      ...data,
      fechaCreacion: data.fechaCreacion || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });
    const docRef = await addDoc(col, dataToSave);
    return { ...dataToSave, _docId: docRef.id, id: docRef.id };
  } catch (e) {
    console.error('addNotaBloc error:', e);
    throw e;
  }
}

export async function updateNotaBloc(docId: string, data: Partial<NotaBlocItem>) {
  try {
    const docRef = doc(db, 'notas_bloc', docId);
    const dataToSave = cleanUndefinedForFirestore({
      ...data,
      fechaActualizacion: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });
    await updateDoc(docRef, dataToSave as any);
  } catch (e) {
    console.error('updateNotaBloc error:', e);
    throw e;
  }
}

export async function deleteNotaBloc(docId: string) {
  try {
    const docRef = doc(db, 'notas_bloc', docId);
    await deleteDoc(docRef);
  } catch (e) {
    console.error('deleteNotaBloc error:', e);
    throw e;
  }
}

// ─── INVENTARIO DE TALLER ───────────────────────────────────────────────────
export interface InventarioItem {
  id?: string;
  _docId?: string;
  articulo: string;
  tipo: string;
  modelo: string;
  familia: string;
  estado: 'Disponible' | 'Bajo Stock' | 'En Taller' | 'Reservado' | 'Agotado' | string;
  cantidad: number;
  observaciones: string;
  fechaCreacion?: string;
  fechaActualizacion?: string;
  creadoPor?: string;
  updatedAt?: string;
}

export function subscribeInventario(callback: (items: InventarioItem[]) => void) {
  try {
    const col = collection(db, 'inventario');
    const unsub = onSnapshot(col, (snap) => {
      const items = snap.docs.map(d => {
        const data = d.data() as any;
        return {
          _docId: d.id,
          id: data?.id ?? d.id,
          articulo: data?.articulo || '',
          tipo: data?.tipo || 'Repuesto',
          modelo: data?.modelo || '',
          familia: data?.familia || 'General',
          estado: data?.estado || 'Disponible',
          cantidad: typeof data?.cantidad === 'number' ? data.cantidad : Number(data?.cantidad || 0),
          observaciones: data?.observaciones || '',
          fechaCreacion: data?.fechaCreacion || '',
          fechaActualizacion: data?.fechaActualizacion || '',
          creadoPor: data?.creadoPor || '',
          updatedAt: data?.updatedAt || ''
        } as InventarioItem;
      });
      try {
        localStorage.setItem('firecheck_db_inventario', JSON.stringify(items));
      } catch {}
      callback(items);
    }, (err) => {
      console.error('subscribeInventario error:', err);
      try {
        const cached = localStorage.getItem('firecheck_db_inventario');
        if (cached) callback(JSON.parse(cached));
      } catch {}
    });
    return unsub;
  } catch (e) {
    console.error('subscribeInventario error:', e);
    return () => {};
  }
}

export async function addInventarioItem(data: InventarioItem) {
  try {
    const col = collection(db, 'inventario');
    const dataToSave = cleanUndefinedForFirestore({
      ...data,
      cantidad: Number(data.cantidad || 0),
      fechaCreacion: data.fechaCreacion || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });
    const docRef = await addDoc(col, dataToSave);
    return { ...dataToSave, _docId: docRef.id, id: docRef.id };
  } catch (e) {
    console.error('addInventarioItem error:', e);
    throw e;
  }
}

export async function updateInventarioItem(docId: string, data: Partial<InventarioItem>) {
  try {
    const docRef = doc(db, 'inventario', docId);
    const dataToSave = cleanUndefinedForFirestore({
      ...data,
      ...(data.cantidad !== undefined ? { cantidad: Number(data.cantidad) } : {}),
      fechaActualizacion: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });
    await updateDoc(docRef, dataToSave as any);
  } catch (e) {
    console.error('updateInventarioItem error:', e);
    throw e;
  }
}

export async function deleteInventarioItem(docId: string) {
  try {
    const docRef = doc(db, 'inventario', docId);
    await deleteDoc(docRef);
  } catch (e) {
    console.error('deleteInventarioItem error:', e);
    throw e;
  }
}

// ─── FACTURAS ───────────────────────────────────────────────────────────────
export interface FacturaLinea {
  codigo?: string;
  familia?: string;
  concepto: string;
  descripcion: string;
  cantidad: number;
  precioUnidad: number;
  subtotal: number;
}

export interface Factura {
  id: string;
  _docId?: string;
  numeroFactura: string;
  empresaId: string;
  clienteId: string;
  centroId?: string;
  clienteNombreLibre?: string;
  centroNombreLibre?: string;
  nombreCliente?: string;
  cifCliente?: string;
  direccionCliente?: string;
  cpCliente?: string;
  poblacionCliente?: string;
  provinciaCliente?: string;
  albaranId?: string;
  albaranesIds?: string[];
  numeroPedido?: string;
  presupuestoId?: string;
  titulo: string;
  fechaCreacion: string;
  fechaVencimiento?: string;
  formaPago?: string;
  iban?: string;
  estado: 'Pendiente' | 'Cobrada' | 'Vencida' | 'Borrador';
  items: FacturaLinea[];
  descuentoPorcentaje?: number;
  descuentoImporte?: number;
  subtotal: number;
  iva: number;
  total: number;
  notas?: string;
}

export function subscribeFacturas(callback: (items: Factura[]) => void) {
  try {
    const col = collection(db, 'facturas');
    const unsub = onSnapshot(col, (snap) => {
      const items = snap.docs.map(d => {
        const data = d.data() as any;
        const esBorrador = data?.estado === 'Borrador' || data?.esBorrador === true;
        const numFacturaVal = esBorrador ? (data?.numeroFactura || '') : (data?.numeroFactura || data?.id || d.id);
        return {
          _docId: d.id,
          id: data?.id || d.id,
          numeroFactura: numFacturaVal,
          empresaId: data?.empresaId || '',
          clienteId: data?.clienteId || '',
          centroId: data?.centroId || '',
          clienteNombreLibre: data?.clienteNombreLibre || '',
          centroNombreLibre: data?.centroNombreLibre || '',
          nombreCliente: data?.nombreCliente || '',
          cifCliente: data?.cifCliente || '',
          direccionCliente: data?.direccionCliente || '',
          cpCliente: data?.cpCliente || '',
          poblacionCliente: data?.poblacionCliente || '',
          provinciaCliente: data?.provinciaCliente || '',
          albaranId: data?.albaranId || '',
          albaranesIds: Array.isArray(data?.albaranesIds) ? data.albaranesIds : [],
          numeroPedido: data?.numeroPedido || '',
          presupuestoId: data?.presupuestoId || '',
          titulo: data?.titulo || 'Factura',
          fechaCreacion: data?.fechaCreacion || new Date().toISOString(),
          fechaVencimiento: data?.fechaVencimiento || '',
          formaPago: data?.formaPago || 'Transferencia bancaria',
          iban: data?.iban || '',
          estado: data?.estado || 'Pendiente',
          items: Array.isArray(data?.items) ? data.items : [],
          descuentoPorcentaje: Number(data?.descuentoPorcentaje || 0),
          descuentoImporte: Number(data?.descuentoImporte || 0),
          subtotal: Number(data?.subtotal || 0),
          iva: data?.iva !== undefined ? Number(data.iva) : 21,
          total: Number(data?.total || 0),
          notas: data?.notas || '',
        } as Factura;
      });
      try {
        localStorage.setItem('firecheck_db_facturas', JSON.stringify(items));
      } catch {}
      callback(items);
    }, (err) => {
      console.error('subscribeFacturas error:', err);
      try {
        const cached = localStorage.getItem('firecheck_db_facturas');
        if (cached) callback(JSON.parse(cached));
      } catch {}
    });
    return unsub;
  } catch (e) {
    console.error('subscribeFacturas error:', e);
    return () => {};
  }
}

export async function addFactura(data: Factura) {
  try {
    const col = collection(db, 'facturas');
    const dataToSave = cleanUndefinedForFirestore({
      ...data,
      fechaCreacion: data.fechaCreacion || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });
    const docRef = await addDoc(col, dataToSave);
    return { ...dataToSave, _docId: docRef.id, id: data.id || docRef.id };
  } catch (e) {
    console.error('addFactura error:', e);
    throw e;
  }
}

export async function updateFactura(docId: string, data: Partial<Factura>) {
  try {
    const docRef = doc(db, 'facturas', docId);
    const dataToSave = cleanUndefinedForFirestore({
      ...data,
      updatedAt: new Date().toISOString()
    });
    await updateDoc(docRef, dataToSave as any);
  } catch (e) {
    console.error('updateFactura error:', e);
    throw e;
  }
}

export async function deleteFactura(docId: string) {
  try {
    const docRef = doc(db, 'facturas', docId);
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      const data = snap.data() as any;
      await moverAPapelera({
        coleccion: 'facturas',
        originalDocId: docId,
        tipo: 'Factura',
        titulo: `${data.numeroFactura || docId} - ${data.titulo || 'Factura'}`,
        clienteNombre: data.nombreCliente || data.clienteNombreLibre || 'Cliente',
        datos: data
      });
    }
    await deleteDoc(docRef);
  } catch (e) {
    console.error('deleteFactura error:', e);
    throw e;
  }
}

// ─── VEHÍCULOS ──────────────────────────────────────────────────────────────
export interface AlertaVehiculo {
  id: string;
  tipo: 'seguro' | 'itv' | 'mantenimiento' | 'otro';
  titulo: string; // ej: "Caducidad de Seguro", "Vencimiento ITV", "Cambio de Aceite"
  fecha: string; // YYYY-MM-DD
  diasAviso: number; // por defecto 15
  descripcion?: string; // ej: "Póliza Mapfre nº 987654"
  resuelta?: boolean;
}

export interface VehiculoItem {
  id: string;
  _docId?: string;
  matricula: string;
  marcaModelo: string;
  tipo?: string; // Furgoneta, Camión, Coche, etc.
  tecnicoAsignadoId?: string;
  tecnicoAsignadoNombre?: string;
  kilometraje?: number | string;
  imagenUrl?: string;
  observaciones?: string;
  alertas?: AlertaVehiculo[];
  // Respuestas del checklist de la plantilla (respuestas dinámicas indexadas por key o id)
  respuestasChecklist?: Record<string, any>;
  fechaUltimaRevision?: string;
  fechaCreacion?: string;
  updatedAt?: string;
}

export function subscribeVehiculos(callback: (items: VehiculoItem[]) => void) {
  try {
    const col = collection(db, 'vehiculos');
    const unsub = onSnapshot(col, (snap) => {
      const items = snap.docs.map(d => {
        const data = d.data() as any;
        return {
          _docId: d.id,
          id: data?.id ?? d.id,
          matricula: data?.matricula || '',
          marcaModelo: data?.marcaModelo || '',
          tipo: data?.tipo || 'Furgoneta',
          tecnicoAsignadoId: data?.tecnicoAsignadoId || '',
          tecnicoAsignadoNombre: data?.tecnicoAsignadoNombre || '',
          kilometraje: data?.kilometraje || '',
          imagenUrl: data?.imagenUrl || '',
          observaciones: data?.observaciones || '',
          alertas: Array.isArray(data?.alertas) ? data.alertas : [],
          respuestasChecklist: data?.respuestasChecklist || {},
          fechaUltimaRevision: data?.fechaUltimaRevision || '',
          fechaCreacion: data?.fechaCreacion || new Date().toISOString(),
          updatedAt: data?.updatedAt || ''
        } as VehiculoItem;
      });
      // Sincronizar localmente para latencia cero
      try {
        localStorage.setItem('firecheck_db_vehiculos', JSON.stringify(items));
      } catch (err) { /* ignore */ }
      callback(items);
    }, (err) => {
      console.error('subscribeVehiculos error:', err);
      // Fallback a localStorage
      try {
        const local = localStorage.getItem('firecheck_db_vehiculos');
        if (local) callback(JSON.parse(local));
      } catch { callback([]); }
    });
    return unsub;
  } catch (e) {
    console.error('subscribeVehiculos error:', e);
    try {
      const local = localStorage.getItem('firecheck_db_vehiculos');
      if (local) callback(JSON.parse(local));
    } catch { callback([]); }
    return () => {};
  }
}

export async function addVehiculo(data: VehiculoItem): Promise<VehiculoItem> {
  try {
    const col = collection(db, 'vehiculos');
    const dataToSave = cleanUndefinedForFirestore({
      ...data,
      fechaCreacion: data.fechaCreacion || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });
    const docRef = await addDoc(col, dataToSave);
    return { ...dataToSave, _docId: docRef.id, id: data.id || docRef.id };
  } catch (e) {
    console.error('addVehiculo error:', e);
    throw e;
  }
}

export async function updateVehiculo(docId: string, data: Partial<VehiculoItem>): Promise<void> {
  try {
    const docRef = doc(db, 'vehiculos', docId);
    const dataToSave = cleanUndefinedForFirestore({
      ...data,
      updatedAt: new Date().toISOString()
    });
    await updateDoc(docRef, dataToSave as any);
  } catch (e) {
    console.error('updateVehiculo error:', e);
    throw e;
  }
}

export async function deleteVehiculo(docId: string): Promise<void> {
  try {
    const docRef = doc(db, 'vehiculos', docId);
    await deleteDoc(docRef);
  } catch (e) {
    console.error('deleteVehiculo error:', e);
    throw e;
  }
}

/**
 * Normaliza una cadena para comparaciones semánticas en contratos de mantenimiento
 */
export function normalizarTextoContrato(str: string): string {
  return (str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Categorías semánticas de PCI para emparejar descripciones de equipos y nombres de sistemas
 */
export const CATEGORIAS_SEMANTICAS_PCI: { clave: string; keywords: string[] }[] = [
  { clave: 'puertas', keywords: ['puerta', 'puertas', 'cortafuego', 'cortafuegos', 'rf'] },
  { clave: 'extintores', keywords: ['extintor', 'extintores'] },
  { clave: 'bies', keywords: ['bie', 'bies', 'boca', 'bocas', 'manguera'] },
  { clave: 'monoxido', keywords: ['monoxido', 'co', 'aparcamiento', 'garaje'] },
  { clave: 'deteccion', keywords: ['deteccion', 'humo', 'incendio', 'optico', 'termico', 'pulsador', 'sirena', 'central'] },
  { clave: 'rociadores', keywords: ['rociador', 'rociadores', 'sprinkler', 'sprinklers', 'puesto de control', 'puestos de control'] },
  { clave: 'bombas', keywords: ['bomba', 'bombas', 'grupo de presion', 'aljibe', 'deposito'] },
  { clave: 'emergencia', keywords: ['emergencia', 'emergencias', 'alumbrado', 'luminaria', 'senalizacion', 'senal'] },
  { clave: 'hidrantes', keywords: ['hidrante', 'hidrantes', 'caseta', 'casetas'] },
  { clave: 'campana', keywords: ['campana', 'campanas', 'cocina', 'cocinas'] },
  { clave: 'gas', keywords: ['gas', 'inundacion', 'extincion automatica'] },
  { clave: 'columna_seca', keywords: ['columna seca', 'columnas secas', 'siamesa'] }
];

export function obtenerClaveSemantica(texto: string): string | null {
  const norm = normalizarTextoContrato(texto);
  for (const cat of CATEGORIAS_SEMANTICAS_PCI) {
    if (cat.keywords.some(kw => {
      if (kw.length <= 2) {
        return new RegExp(`\\b${kw}\\b`, 'i').test(norm);
      }
      return norm.includes(kw);
    })) {
      return cat.clave;
    }
  }
  return null;
}

export function resolverPrecioUnitarioContrato(centro: any, params: { periodicidad?: string; sistId?: string; desc?: string; nombre?: string; tipo?: string; familia?: string }): number {
  if (!centro) return 0;
  const periodicidad = params.periodicidad || '';
  const esTrimestral = periodicidad.toLowerCase().includes('trimestral');

  const dictTrimestral = centro.preciosSistemasTrimestralContrato || {};
  const dictAnual = centro.preciosSistemasAnualContrato || centro.preciosSistemasContrato || {};
  const dictLegacy = centro.preciosSistemasContrato || {};

  const dicts = esTrimestral 
    ? [dictTrimestral, dictAnual, dictLegacy]
    : [dictAnual, dictLegacy, dictTrimestral];

  const sistId = params.sistId || '';
  const desc = params.desc || params.nombre || '';
  const tipo = params.tipo || '';
  const familia = params.familia || '';

  const normDesc = normalizarTextoContrato(desc);
  const normTipo = normalizarTextoContrato(tipo);
  const normFamilia = normalizarTextoContrato(familia);

  const targetSemantic = obtenerClaveSemantica(desc) || obtenerClaveSemantica(tipo) || obtenerClaveSemantica(familia);

  for (const dict of dicts) {
    if (!dict || typeof dict !== 'object') continue;

    // 1. Coincidencia directa por ID de sistema
    if (sistId && dict[sistId] !== undefined && dict[sistId] !== '') {
      const p = parseFloat(dict[sistId]);
      if (!isNaN(p) && p > 0) return p;
    }

    // 2. Clave directa por string
    for (const keyCandidate of [desc, tipo, familia]) {
      if (keyCandidate && dict[keyCandidate] !== undefined && dict[keyCandidate] !== '') {
        const p = parseFloat(dict[keyCandidate]);
        if (!isNaN(p) && p > 0) return p;
      }
    }

    // 3. Coincidencia normalizada exacta
    const keys = Object.keys(dict);
    for (const k of keys) {
      const normK = normalizarTextoContrato(k);
      if (normK && (normK === normDesc || normK === normTipo || normK === normFamilia)) {
        const p = parseFloat(dict[k]);
        if (!isNaN(p) && p > 0) return p;
      }
    }

    // 4. Coincidencia por subcadena
    for (const k of keys) {
      const normK = normalizarTextoContrato(k);
      if (normK.length >= 3) {
        if ((normDesc && normK.includes(normDesc)) || (normDesc && normDesc.includes(normK)) ||
            (normTipo && normK.includes(normTipo)) || (normTipo && normTipo.includes(normK))) {
          const p = parseFloat(dict[k]);
          if (!isNaN(p) && p > 0) return p;
        }
      }
    }

    // 5. Coincidencia semántica de categoría PCI
    if (targetSemantic) {
      for (const k of keys) {
        const semK = obtenerClaveSemantica(k);
        if (semK === targetSemantic) {
          const p = parseFloat(dict[k]);
          if (!isNaN(p) && p > 0) return p;
        }
      }
    }
  }

  return 0;
}

export function parseImporteSeguro(val: any): number {
  if (val === undefined || val === null) return 0;
  if (typeof val === 'number') return isNaN(val) ? 0 : val;
  const str = String(val).trim().replace(',', '.');
  const num = parseFloat(str);
  return isNaN(num) ? 0 : num;
}

export function obtenerCuotaFijaContrato(centro: any, periodicidad?: string): number {
  if (!centro) return 0;
  const perLower = (periodicidad || '').toLowerCase();

  const pTrim = parseImporteSeguro(centro.precioTrimestralContrato || centro.precioTrimestral);
  const pAnual = parseImporteSeguro(centro.precioAnualContrato || centro.precioAnual || centro.importeAnualContrato);
  const pMensual = parseImporteSeguro(centro.precioMensualContrato || centro.precioMensual);

  if (perLower.includes('trimestral')) {
    if (pTrim > 0) return pTrim;
    if (pAnual > 0) return pAnual;
    if (pMensual > 0) return pMensual * 3;
    return parseImporteSeguro(centro.importeAnualContrato);
  }

  if (perLower.includes('mensual')) {
    if (pMensual > 0) return pMensual;
    if (pAnual > 0) return Math.round((pAnual / 12) * 100) / 100;
    if (pTrim > 0) return Math.round((pTrim / 3) * 100) / 100;
    return parseImporteSeguro(centro.importeAnualContrato);
  }

  if (pAnual > 0) return pAnual;
  if (pTrim > 0) return pTrim;
  if (pMensual > 0) return pMensual;
  return parseImporteSeguro(centro.importeAnualContrato);
}

// ==========================================
// PROVEEDORES Y COMPRAS (GASTOS)
// ==========================================

export interface Proveedor {
  _docId?: string;
  id?: string;
  referencia: string;
  proveedor: string;
  nombreComercial: string;
  tipoComercio: string;
  nif: string;
  telefono: string;
  email: string;
  contacto: string;
  notas?: string;
  fechaCreacion?: string;
  updatedAt?: string;
}

export interface CompraGasto {
  _docId?: string;
  id?: string;
  fecha: string;
  numeroFactura: string;
  proveedorId?: string;
  proveedorReferencia?: string;
  proveedorNombre: string;
  categoria: string;
  concepto: string;
  baseImponible: number;
  iva: number;
  total: number;
  formaPago: string;
  estado: 'Pagado' | 'Pendiente';
  notas?: string;
  fechaCreacion?: string;
  updatedAt?: string;
}

export function subscribeProveedores(callback: (items: Proveedor[]) => void) {
  try {
    const col = collection(db, 'proveedores');
    const unsub = onSnapshot(col, (snap) => {
      const items = snap.docs.map(d => {
        const data = d.data() as any;
        return {
          _docId: d.id,
          id: data?.id || d.id,
          referencia: data?.referencia || '',
          proveedor: data?.proveedor || '',
          nombreComercial: data?.nombreComercial || '',
          tipoComercio: data?.tipoComercio || '',
          nif: data?.nif || '',
          telefono: data?.telefono || '',
          email: data?.email || '',
          contacto: data?.contacto || '',
          notas: data?.notas || '',
          fechaCreacion: data?.fechaCreacion || '',
          updatedAt: data?.updatedAt || '',
        } as Proveedor;
      });
      items.sort((a, b) => (a.referencia || '').localeCompare(b.referencia || ''));
      try {
        localStorage.setItem('firecheck_db_proveedores', JSON.stringify(items));
      } catch {}
      callback(items);
    }, (err) => {
      console.error('subscribeProveedores error:', err);
      try {
        const cached = localStorage.getItem('firecheck_db_proveedores');
        if (cached) callback(JSON.parse(cached));
      } catch {}
    });
    return unsub;
  } catch (e) {
    console.error('subscribeProveedores error:', e);
    return () => {};
  }
}

export async function addProveedor(data: Proveedor) {
  try {
    const col = collection(db, 'proveedores');
    const dataToSave = cleanUndefinedForFirestore({
      ...data,
      fechaCreacion: data.fechaCreacion || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });
    const docRef = await addDoc(col, dataToSave);
    return { ...dataToSave, _docId: docRef.id, id: data.id || docRef.id };
  } catch (e) {
    console.error('addProveedor error:', e);
    throw e;
  }
}

export async function updateProveedor(docId: string, data: Partial<Proveedor>) {
  try {
    const docRef = doc(db, 'proveedores', docId);
    const dataToSave = cleanUndefinedForFirestore({
      ...data,
      updatedAt: new Date().toISOString()
    });
    await updateDoc(docRef, dataToSave as any);
  } catch (e) {
    console.error('updateProveedor error:', e);
    throw e;
  }
}

export async function deleteProveedor(docId: string) {
  try {
    const docRef = doc(db, 'proveedores', docId);
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      const data = snap.data() as any;
      await moverAPapelera({
        coleccion: 'proveedores',
        originalDocId: docId,
        tipo: 'Proveedor',
        titulo: `${data.referencia || docId} - ${data.proveedor || data.nombreComercial || 'Proveedor'}`,
        clienteNombre: data.nombreComercial || data.proveedor || 'Proveedor',
        datos: data
      });
    }
    await deleteDoc(docRef);
  } catch (e) {
    console.error('deleteProveedor error:', e);
    throw e;
  }
}

export function subscribeCompras(callback: (items: CompraGasto[]) => void) {
  try {
    const col = collection(db, 'compras');
    const unsub = onSnapshot(col, (snap) => {
      const items = snap.docs.map(d => {
        const data = d.data() as any;
        return {
          _docId: d.id,
          id: data?.id || d.id,
          fecha: data?.fecha || '',
          numeroFactura: data?.numeroFactura || '',
          proveedorId: data?.proveedorId || '',
          proveedorReferencia: data?.proveedorReferencia || '',
          proveedorNombre: data?.proveedorNombre || '',
          categoria: data?.categoria || 'Materiales',
          concepto: data?.concepto || '',
          baseImponible: Number(data?.baseImponible || 0),
          iva: data?.iva !== undefined ? Number(data.iva) : 21,
          total: Number(data?.total || 0),
          formaPago: data?.formaPago || 'Tarjeta empresa',
          estado: data?.estado === 'Pendiente' ? 'Pendiente' : 'Pagado',
          notas: data?.notas || '',
          fechaCreacion: data?.fechaCreacion || '',
          updatedAt: data?.updatedAt || '',
        } as CompraGasto;
      });
      items.sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''));
      try {
        localStorage.setItem('firecheck_db_compras', JSON.stringify(items));
      } catch {}
      callback(items);
    }, (err) => {
      console.error('subscribeCompras error:', err);
      try {
        const cached = localStorage.getItem('firecheck_db_compras');
        if (cached) callback(JSON.parse(cached));
      } catch {}
    });
    return unsub;
  } catch (e) {
    console.error('subscribeCompras error:', e);
    return () => {};
  }
}

export async function addCompra(data: CompraGasto) {
  try {
    const col = collection(db, 'compras');
    const dataToSave = cleanUndefinedForFirestore({
      ...data,
      fechaCreacion: data.fechaCreacion || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });
    const docRef = await addDoc(col, dataToSave);
    return { ...dataToSave, _docId: docRef.id, id: data.id || docRef.id };
  } catch (e) {
    console.error('addCompra error:', e);
    throw e;
  }
}

export async function updateCompra(docId: string, data: Partial<CompraGasto>) {
  try {
    const docRef = doc(db, 'compras', docId);
    const dataToSave = cleanUndefinedForFirestore({
      ...data,
      updatedAt: new Date().toISOString()
    });
    await updateDoc(docRef, dataToSave as any);
  } catch (e) {
    console.error('updateCompra error:', e);
    throw e;
  }
}

export async function deleteCompra(docId: string) {
  try {
    const docRef = doc(db, 'compras', docId);
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      const data = snap.data() as any;
      await moverAPapelera({
        coleccion: 'compras',
        originalDocId: docId,
        tipo: 'Compra / Gasto',
        titulo: `${data.numeroFactura || data.fecha || docId} - ${data.concepto || 'Gasto'}`,
        clienteNombre: data.proveedorNombre || 'Proveedor',
        datos: data
      });
    }
    await deleteDoc(docRef);
  } catch (e) {
    console.error('deleteCompra error:', e);
    throw e;
  }
}

export interface VacacionSolicitud {
  _docId?: string;
  id?: string;
  usuarioId?: string;
  usuarioNombre: string;
  tipo: 'vacaciones' | 'festivo' | 'puente';
  fechaInicio: string; // YYYY-MM-DD
  fechaFin: string;    // YYYY-MM-DD
  motivo?: string;
  estado: 'pendiente' | 'aprobada' | 'rechazada';
  aprobadoPor?: string;
  fechaResolucion?: string;
  fechaCreacion?: string;
}

export function subscribeVacacionesSolicitudes(callback: (items: VacacionSolicitud[]) => void) {
  try {
    const col = collection(db, 'vacaciones_solicitudes');
    const unsub = onSnapshot(col, (snap) => {
      const items = snap.docs.map((d) => {
        const data = d.data() as any;
        return {
          ...data,
          _docId: d.id,
          id: data?.id ?? d.id,
          usuarioNombre: data?.usuarioNombre || 'Usuario',
          usuarioId: data?.usuarioId || '',
          tipo: data?.tipo || 'vacaciones',
          fechaInicio: data?.fechaInicio || '',
          fechaFin: data?.fechaFin || data?.fechaInicio || '',
          motivo: data?.motivo || '',
          estado: data?.estado || 'pendiente',
          aprobadoPor: data?.aprobadoPor || '',
          fechaResolucion: data?.fechaResolucion || '',
          fechaCreacion: data?.fechaCreacion || new Date().toISOString()
        } as VacacionSolicitud;
      });
      try {
        localStorage.setItem('firecheck_db_vacaciones_solicitudes', JSON.stringify(items));
      } catch (e) {
        console.error('Error guardando vacaciones_solicitudes en localStorage:', e);
      }
      callback(items);
    }, (err) => {
      console.error('subscribeVacacionesSolicitudes error:', err);
      try {
        const cached = localStorage.getItem('firecheck_db_vacaciones_solicitudes');
        if (cached) callback(JSON.parse(cached));
      } catch {
        callback([]);
      }
    });
    return unsub;
  } catch (e) {
    console.error('subscribeVacacionesSolicitudes error:', e);
    return () => {};
  }
}

export async function addVacacionSolicitud(data: Omit<VacacionSolicitud, '_docId' | 'id'>) {
  try {
    const col = collection(db, 'vacaciones_solicitudes');
    const dataToSave = cleanUndefinedForFirestore({
      ...data,
      fechaCreacion: data.fechaCreacion || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });
    const docRef = await addDoc(col, dataToSave);
    return { ...dataToSave, _docId: docRef.id, id: docRef.id } as VacacionSolicitud;
  } catch (e) {
    console.error('addVacacionSolicitud error:', e);
    throw e;
  }
}

export async function updateVacacionSolicitud(docId: string, data: Partial<VacacionSolicitud>) {
  try {
    const docRef = doc(db, 'vacaciones_solicitudes', docId);
    const dataToSave = cleanUndefinedForFirestore({
      ...data,
      updatedAt: new Date().toISOString()
    });
    await updateDoc(docRef, dataToSave);
  } catch (e) {
    console.error('updateVacacionSolicitud error:', e);
    throw e;
  }
}

export async function deleteVacacionSolicitud(docId: string) {
  try {
    const docRef = doc(db, 'vacaciones_solicitudes', docId);
    await deleteDoc(docRef);
  } catch (e) {
    console.error('deleteVacacionSolicitud error:', e);
    throw e;
  }
}

export interface ClientePotencial extends Cliente {
  _docId?: string;
  formaPago?: string;
  vencimiento?: string;
  iban?: string;
  notas?: string;
  fechaCreacion?: string;
}

export function subscribeClientesPotenciales(callback: (items: ClientePotencial[]) => void) {
  try {
    const col = collection(db, 'clientes_potenciales');
    return onSnapshot(col, (snap) => {
      const items = snap.docs.map((d) => ({
        _docId: d.id,
        id: d.id,
        ...d.data()
      })) as ClientePotencial[];
      try {
        localStorage.setItem('firecheck_db_clientes_potenciales', JSON.stringify(items));
      } catch {}
      callback(items);
    }, (err) => {
      console.error('subscribeClientesPotenciales error:', err);
      try {
        const cached = localStorage.getItem('firecheck_db_clientes_potenciales');
        if (cached) callback(JSON.parse(cached));
      } catch {
        callback([]);
      }
    });
  } catch (e) {
    console.error('subscribeClientesPotenciales error:', e);
    return () => {};
  }
}

export async function addClientePotencial(data: Omit<ClientePotencial, '_docId'>) {
  try {
    const col = collection(db, 'clientes_potenciales');
    const docId = (data.id || `POT-${Date.now()}`).trim();
    const payload = cleanUndefinedForFirestore({
      ...data,
      id: docId,
      nombre: (data.nombre || '').toUpperCase(),
      fechaCreacion: data.fechaCreacion || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });
    await setDoc(doc(col, docId), payload);
    return { ...payload, _docId: docId, id: docId } as ClientePotencial;
  } catch (e) {
    console.error('addClientePotencial error:', e);
    throw e;
  }
}

export async function updateClientePotencial(docId: string, data: Partial<ClientePotencial>) {
  try {
    const ref = doc(db, 'clientes_potenciales', docId);
    const payload = cleanUndefinedForFirestore({
      ...data,
      ...(data.nombre ? { nombre: data.nombre.toUpperCase() } : {}),
      updatedAt: new Date().toISOString()
    });
    await setDoc(ref, payload, { merge: true });
  } catch (e) {
    console.error('updateClientePotencial error:', e);
    throw e;
  }
}

export async function deleteClientePotencial(docId: string) {
  try {
    await deleteDoc(doc(db, 'clientes_potenciales', docId));
  } catch (e) {
    console.error('deleteClientePotencial error:', e);
    throw e;
  }
}

export async function promoverClientePotencialACliente(potencial: ClientePotencial): Promise<{
  cliente: Cliente;
  centrosCreados: Centro[];
  centroIdMap: Record<string, string>;
}> {
  try {
    const clientesSnap = await getDocs(collection(db, 'clientes'));
    let maxNum = 0;
    clientesSnap.docs.forEach((d) => {
      const dataId = String((d.data() as any)?.id || d.id || '');
      if (dataId.startsWith('CLI') || /^\d+$/.test(dataId)) {
        const n = parseInt(dataId.replace(/\D/g, ''), 10);
        if (!isNaN(n) && n > maxNum) maxNum = n;
      }
    });
    const nextCliNumStr = String(maxNum + 1).padStart(4, '0');
    const newClienteId = `CLI ${nextCliNumStr}`;
    const { _docId, fechaCreacion, ...rest } = potencial;
    const nuevoCliente: any = cleanUndefinedForFirestore({
      ...rest,
      id: newClienteId,
      nombre: (potencial.nombre || '').toUpperCase(),
      updatedAt: new Date().toISOString()
    });
    await setDoc(doc(db, 'clientes', newClienteId), nuevoCliente);

    const potDocId = _docId || potencial.id;

    // Promover también los Centros Potenciales dependientes de este Cliente Potencial
    const centrosPotSnap = await getDocs(collection(db, 'centros_potenciales'));
    const centrosCreados: Centro[] = [];
    const centroIdMap: Record<string, string> = {};
    let centroIdx = 0;

    for (const cpDoc of centrosPotSnap.docs) {
      const cpData = cpDoc.data() as CentroPotencial;
      const pertenece =
        cpData.clientePotencialId === potDocId ||
        (potencial.id && cpData.clientePotencialId === potencial.id);
      if (!pertenece) continue;

      centroIdx += 1;
      const {
        _docId: _cpDocId,
        id: oldCpId,
        clientePotencialId: _oldCliPotId,
        fechaCreacion: _cpFecha,
        cp: _cpPostal,
        contacto: _cpContacto,
        ...cpRest
      } = cpData as any;

      const customPart = (cpData as any).customIdPart || 'XXXX';
      const centerNum = String(centroIdx).padStart(2, '0');
      const newCentroCodigo = `CEN ${nextCliNumStr}-${centerNum}-(${customPart})`;

      const newCentroRef = doc(collection(db, 'centros'));
      const nuevoCentroPayload = cleanUndefinedForFirestore({
        ...cpRest,
        id: newCentroCodigo,
        clienteId: newClienteId,
        customIdPart: customPart,
        planificacionActiva: (cpData as any).planificacionActiva ?? false,
        nombre: (cpData.nombre || '').toUpperCase(),
        updatedAt: new Date().toISOString()
      });
      await setDoc(newCentroRef, nuevoCentroPayload);
      await deleteDoc(doc(db, 'centros_potenciales', cpDoc.id));

      const centroFinal = {
        ...nuevoCentroPayload,
        _docId: newCentroRef.id,
        id: newCentroCodigo
      } as Centro;
      centrosCreados.push(centroFinal);
      centroIdMap[cpDoc.id] = newCentroRef.id;
      if (oldCpId) centroIdMap[oldCpId] = newCentroRef.id;
    }

    if (potDocId) {
      await deleteDoc(doc(db, 'clientes_potenciales', potDocId));
    }
    return {
      cliente: nuevoCliente as Cliente,
      centrosCreados,
      centroIdMap
    };
  } catch (e) {
    console.error('promoverClientePotencialACliente error:', e);
    throw e;
  }
}

export interface CentroPotencial {
  _docId?: string;
  id: string;
  clientePotencialId: string;
  nombre: string;
  direccion?: string;
  poblacion?: string;
  cp?: string;
  provincia?: string;
  telefono?: string;
  contacto?: string;
  correo?: string;
  correoGeneral?: string;
  correoAdministracion?: string;
  correoFacturacion?: string;
  correoMantenimiento?: string;
  correoCompras?: string;
  correoPedidos?: string;
  correoOtro?: string;
  notas?: string;
  fechaCreacion?: string;
  updatedAt?: string;
}

export function subscribeCentrosPotenciales(callback: (items: CentroPotencial[]) => void) {
  try {
    const col = collection(db, 'centros_potenciales');
    return onSnapshot(col, (snap) => {
      const items = snap.docs.map((d) => ({
        _docId: d.id,
        id: d.id,
        ...d.data()
      })) as CentroPotencial[];
      try {
        localStorage.setItem('firecheck_db_centros_potenciales', JSON.stringify(items));
      } catch {}
      callback(items);
    }, (err) => {
      console.error('subscribeCentrosPotenciales error:', err);
      try {
        const cached = localStorage.getItem('firecheck_db_centros_potenciales');
        if (cached) callback(JSON.parse(cached));
      } catch {
        callback([]);
      }
    });
  } catch (e) {
    console.error('subscribeCentrosPotenciales error:', e);
    return () => {};
  }
}

export async function addCentroPotencial(data: Omit<CentroPotencial, '_docId'>) {
  try {
    const col = collection(db, 'centros_potenciales');
    const docId = (data.id || `CPOT-${Date.now()}`).trim();
    const payload = cleanUndefinedForFirestore({
      ...data,
      id: docId,
      nombre: (data.nombre || '').toUpperCase(),
      fechaCreacion: data.fechaCreacion || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });
    await setDoc(doc(col, docId), payload);
    return { ...payload, _docId: docId, id: docId } as CentroPotencial;
  } catch (e) {
    console.error('addCentroPotencial error:', e);
    throw e;
  }
}

export async function updateCentroPotencial(docId: string, data: Partial<CentroPotencial>) {
  try {
    const ref = doc(db, 'centros_potenciales', docId);
    const payload = cleanUndefinedForFirestore({
      ...data,
      ...(data.nombre ? { nombre: data.nombre.toUpperCase() } : {}),
      updatedAt: new Date().toISOString()
    });
    await setDoc(ref, payload, { merge: true });
  } catch (e) {
    console.error('updateCentroPotencial error:', e);
    throw e;
  }
}

export async function deleteCentroPotencial(docId: string) {
  try {
    await deleteDoc(doc(db, 'centros_potenciales', docId));
  } catch (e) {
    console.error('deleteCentroPotencial error:', e);
    throw e;
  }
}

// ─── CONTRATOS DE MANTENIMIENTO (ALTAS Y FINALIZACIONES) ──────────────────
export interface ContratoMantenimientoSistema {
  nombre: string;
  mensual: boolean;
  trimestral: boolean;
  anual: boolean;
}

export interface ContratoMantenimiento {
  id: string;
  _docId?: string;
  numeroContrato: string;
  tipo: 'alta' | 'baja';
  estadoContrato?: 'activo' | 'finalizado';
  empresaContratante: string;
  fechaInicio: string;
  fechaFin?: string;
  indefinido?: boolean;
  centro: string;
  direccion?: string;
  sistemas: ContratoMantenimientoSistema[];
  mesesAnual?: string[];
  mesesTrimestral?: string[];
  personaSolicitante: string;
  firmaSolicitante?: string;
  motivoBaja?: string;
  fechaBaja?: string;
  personaBaja?: string;
  firmaBaja?: string;
  contratoAltaId?: string;
  fechaCreacion: string;
}

export function subscribeContratosMantenimiento(callback: (contratos: ContratoMantenimiento[]) => void) {
  try {
    const col = collection(db, 'contratos_mantenimiento');
    const unsub = onSnapshot(col, (snap) => {
      const items = snap.docs.map(d => {
        const data = d.data();
        return {
          _docId: d.id,
          id: data.id || d.id,
          numeroContrato: data.numeroContrato || '',
          tipo: data.tipo === 'baja' ? 'baja' : 'alta',
          estadoContrato: data.estadoContrato || (data.tipo === 'baja' || data.firmaBaja ? 'finalizado' : 'activo'),
          empresaContratante: data.empresaContratante || '',
          fechaInicio: data.fechaInicio || '',
          fechaFin: data.fechaFin || '',
          indefinido: Boolean(data.indefinido),
          centro: data.centro || '',
          direccion: data.direccion || '',
          sistemas: Array.isArray(data.sistemas) ? data.sistemas : [],
          mesesAnual: Array.isArray(data.mesesAnual) ? data.mesesAnual : [],
          mesesTrimestral: Array.isArray(data.mesesTrimestral) ? data.mesesTrimestral : [],
          personaSolicitante: data.personaSolicitante || '',
          firmaSolicitante: data.firmaSolicitante || '',
          motivoBaja: data.motivoBaja || '',
          fechaBaja: data.fechaBaja || '',
          personaBaja: data.personaBaja || '',
          firmaBaja: data.firmaBaja || '',
          contratoAltaId: data.contratoAltaId || '',
          fechaCreacion: data.fechaCreacion || new Date().toISOString()
        } as ContratoMantenimiento;
      });
      items.sort((a, b) => new Date(b.fechaCreacion).getTime() - new Date(a.fechaCreacion).getTime());
      callback(items);
    }, (err) => {
      console.error('subscribeContratosMantenimiento error:', err);
      callback([]);
    });
    return unsub;
  } catch (e) {
    console.error('subscribeContratosMantenimiento error:', e);
    return () => {};
  }
}

export async function addContratoMantenimiento(contrato: Omit<ContratoMantenimiento, '_docId'>) {
  try {
    const col = collection(db, 'contratos_mantenimiento');
    const docId = contrato.id || `CTR-${Date.now()}`;
    const payload = cleanUndefinedForFirestore({
      ...contrato,
      id: docId,
      fechaCreacion: contrato.fechaCreacion || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });
    await setDoc(doc(col, docId), payload);
    return { ...payload, _docId: docId } as ContratoMantenimiento;
  } catch (e) {
    console.error('addContratoMantenimiento error:', e);
    throw e;
  }
}

export async function updateContratoMantenimiento(docId: string, data: Partial<ContratoMantenimiento>) {
  try {
    const ref = doc(db, 'contratos_mantenimiento', docId);
    const payload = cleanUndefinedForFirestore({
      ...data,
      updatedAt: new Date().toISOString()
    });
    await setDoc(ref, payload, { merge: true });
  } catch (e) {
    console.error('updateContratoMantenimiento error:', e);
    throw e;
  }
}

export async function deleteContratoMantenimiento(docId: string) {
  try {
    await deleteDoc(doc(db, 'contratos_mantenimiento', docId));
  } catch (e) {
    console.error('deleteContratoMantenimiento error:', e);
    throw e;
  }
}

export interface EnlaceContratoPublico {
  token: string;
  tipo: 'alta' | 'baja';
  contratoId?: string;
  usado: boolean;
  createdAt: string;
}

export async function crearEnlaceContratoPublico(tipo: 'alta' | 'baja', contratoId?: string): Promise<string> {
  const token = `${tipo}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  const ref = doc(db, 'contratos_enlaces', token);
  await setDoc(ref, cleanUndefinedForFirestore({
    token,
    tipo,
    contratoId: contratoId || undefined,
    usado: false,
    createdAt: new Date().toISOString()
  }));
  return token;
}

export async function obtenerContratoMantenimiento(docId: string): Promise<ContratoMantenimiento | null> {
  try {
    const snap = await getDoc(doc(db, 'contratos_mantenimiento', docId));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      _docId: snap.id,
      id: data.id || snap.id,
      numeroContrato: data.numeroContrato || '',
      tipo: data.tipo === 'baja' ? 'baja' : 'alta',
      estadoContrato: data.estadoContrato || (data.firmaBaja ? 'finalizado' : 'activo'),
      empresaContratante: data.empresaContratante || '',
      fechaInicio: data.fechaInicio || '',
      fechaFin: data.fechaFin || '',
      indefinido: Boolean(data.indefinido),
      centro: data.centro || '',
      direccion: data.direccion || '',
      sistemas: Array.isArray(data.sistemas) ? data.sistemas : [],
      personaSolicitante: data.personaSolicitante || '',
      firmaSolicitante: data.firmaSolicitante || '',
      motivoBaja: data.motivoBaja || '',
      fechaBaja: data.fechaBaja || '',
      personaBaja: data.personaBaja || '',
      firmaBaja: data.firmaBaja || '',
      fechaCreacion: data.fechaCreacion || new Date().toISOString()
    } as ContratoMantenimiento;
  } catch (e) {
    console.error('obtenerContratoMantenimiento error:', e);
    return null;
  }
}

export async function obtenerEnlaceContratoPublico(token: string): Promise<EnlaceContratoPublico | null> {
  try {
    const snap = await getDoc(doc(db, 'contratos_enlaces', token));
    if (!snap.exists()) return null;
    return snap.data() as EnlaceContratoPublico;
  } catch (e) {
    console.error('obtenerEnlaceContratoPublico error:', e);
    return null;
  }
}

export async function marcarEnlaceContratoUsado(token: string, contratoId: string) {
  try {
    await setDoc(doc(db, 'contratos_enlaces', token), {
      usado: true,
      contratoId,
      usedAt: new Date().toISOString()
    }, { merge: true });
  } catch (e) {
    console.error('marcarEnlaceContratoUsado error:', e);
  }
}

export async function obtenerSiguienteNumeroContratoPublico(tipo: 'alta' | 'baja'): Promise<string> {
  const year = new Date().getFullYear();
  const prefijo = tipo === 'alta' ? `CTR-${year}-` : `BAJA-${year}-`;
  try {
    const snap = await getDocs(collection(db, 'contratos_mantenimiento'));
    let maxNum = 0;
    snap.docs.forEach(d => {
      const num = String(d.data()?.numeroContrato || '');
      if (num.startsWith(prefijo)) {
        const parsed = parseInt(num.replace(prefijo, ''), 10);
        if (!isNaN(parsed) && parsed > maxNum) maxNum = parsed;
      }
    });
    return `${prefijo}${String(maxNum + 1).padStart(3, '0')}`;
  } catch {
    return `${prefijo}${String(Date.now()).slice(-3)}`;
  }
}

export {app, storage, db, analytics};



