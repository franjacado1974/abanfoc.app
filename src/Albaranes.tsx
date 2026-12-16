import { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { ArrowLeft, FileDigit, Download, Eye, Search, CheckCircle2, Circle, Clock, Trash2, Plus, Building2, MapPin, Save, Trash, Edit, Copy, Maximize2, X, Signature, ArrowUp, ArrowDown, ArrowUpDown, GripVertical, ChevronUp, ChevronDown, Wand2, Calendar } from 'lucide-react';
import { addAlbaran, updateAlbaran, deleteAlbaran, subscribeAlbaranes, subscribeEmpresas, subscribeTecnicos, subscribeCentros, subscribeClientes, subscribeTrabajos, db, resolverPrecioUnitarioContrato, obtenerEmpresaAvanfoc, type Albaran, type Cliente, type Centro, type Equipo, type Tecnico, type Empresa, type TrabajoConfig, updateParte, updateReparacion, updateInstalacion, updateUrgencia, updatePedido, obtenerSiguienteNumeroAlbaran, extraerSufijoSecuencia, obtenerEmpresaPorDefecto } from './firebase';
import { doc, getDoc } from 'firebase/firestore';
import { generarAlbaranPDF, generarAlbaranPDFView } from './pdfGenerator';
import ConfirmationModal from './ConfirmationModal';

const formatMoneda = (valor: any) => {
  const num = typeof valor === 'string' ? parseFloat(valor.replace(',', '.')) : Number(valor);
  if (isNaN(num)) return '0,00 €';
  const parts = num.toFixed(2).split('.');
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${parts.join(',')} €`;
};

const isFirmaValida = (firma: string | undefined): boolean => {
  if (!firma) return false;
  if (firma.length <= 4400) return false;
  if (firma.startsWith('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAlgAADICAYAAAA0n5+2')) return false;
  return true;
};

const isCanvasBlank = (canvas: HTMLCanvasElement | null): boolean => {
  if (!canvas) return true;
  const ctx = canvas.getContext('2d');
  if (!ctx) return true;
  try {
    const buffer = new Uint32Array(
      ctx.getImageData(0, 0, canvas.width, canvas.height).data.buffer
    );
    return !buffer.some(color => color !== 0);
  } catch {
    return true;
  }
};

const getFormattedDate = (isoString: string | undefined): string => {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (isNaN(date.getTime())) return '';
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};

interface AlbaranesProps {
  isTecnicoMode?: boolean;
  tipoAlbaranFiltro?: 'todos' | 'revision' | 'trabajo' | 'facturacion';
  embeddedInitialForm?: Partial<Albaran> | null;
  onEmbeddedSubmitFinal?: (formActualizado: Albaran) => Promise<void> | void;
  onEmbeddedCancel?: () => void;
}

export default function Albaranes({ isTecnicoMode = false, tipoAlbaranFiltro, embeddedInitialForm, onEmbeddedSubmitFinal, onEmbeddedCancel }: AlbaranesProps) {
  const navigate = useNavigate();
  const location = useLocation();

  const modoActivo: 'todos' | 'revision' | 'trabajo' | 'facturacion' = useMemo(() => {
    if (tipoAlbaranFiltro) return tipoAlbaranFiltro;
    if (location.pathname.includes('revision')) return 'revision';
    if (location.pathname.includes('trabajo')) return 'trabajo';
    return 'todos';
  }, [tipoAlbaranFiltro, location.pathname]);

  const [filtroTipoTrabajo, setFiltroTipoTrabajo] = useState<'todos' | 'revision' | 'instalacion' | 'reparacion' | 'aviso' | 'otro'>('todos');

  const esDeRevision = (alb: Albaran): boolean => {
    const tit = (alb.titulo || '').toLowerCase();
    const per = (alb.periodicidad || '').toLowerCase();

    // Si explícitamente tiene origen en reparación o instalación, no es de revisión
    if (alb.reparacionId || alb.instalacionId) return false;
    if (tit.includes('reparaci') || tit.includes('instalaci') || tit.includes('averí') || tit.includes('averi')) {
      return false;
    }

    // Si el título o periodicidad indican revisión o mantenimiento, es SIEMPRE de revisión
    if (
      tit.includes('revisión') ||
      tit.includes('revision') ||
      tit.includes('mantenimiento') ||
      per.includes('anual') ||
      per.includes('trimestral') ||
      per.includes('semestral') ||
      per.includes('mensual') ||
      alb.parteId
    ) {
      return true;
    }

    // Por defecto si tiene numeroMantenimiento o parteId
    if (alb.numeroMantenimiento || alb.parteId) return true;

    return false;
  };

  const esDeOperaciones = (alb: Albaran): boolean => {
    // Si es de revisión, nunca es de operaciones
    if (esDeRevision(alb)) return false;

    const tit = (alb.titulo || '').toLowerCase();
    return Boolean(
      alb.reparacionId ||
      alb.instalacionId ||
      alb.urgenciaId ||
      tit.includes('reparaci') ||
      tit.includes('instalaci') ||
      tit.includes('averí') ||
      tit.includes('averi') ||
      tit.includes('urgenci') ||
      tit.includes('obra') ||
      (alb.numeroPedido && alb.numeroPedido.trim() !== '')
    );
  };

  const obtenerTipoTrabajoAlbaran = (alb: Albaran): { key: 'revision' | 'instalacion' | 'reparacion' | 'aviso' | 'otro'; label: string; badgeClass: string } => {
    const tit = (alb.titulo || '').toLowerCase();
    if (alb.urgenciaId || tit.includes('urgenci') || tit.includes('aviso') || tit.includes('averí') || tit.includes('averi')) {
      return { key: 'aviso', label: 'Aviso / Urgencia', badgeClass: 'bg-red-50 text-red-700 border-red-200' };
    }
    if (alb.instalacionId || tit.includes('instalaci') || tit.includes('obra')) {
      return { key: 'instalacion', label: 'Instalación', badgeClass: 'bg-purple-50 text-purple-700 border-purple-200' };
    }
    if (alb.reparacionId || tit.includes('reparaci')) {
      return { key: 'reparacion', label: 'Reparación', badgeClass: 'bg-amber-50 text-amber-800 border-amber-200' };
    }
    if (esDeRevision(alb)) {
      return { key: 'revision', label: 'Revisión', badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
    }
    if (esDeOperaciones(alb)) {
      return { key: 'otro', label: 'Trabajo', badgeClass: 'bg-sky-50 text-sky-700 border-sky-200' };
    }
    return { key: 'otro', label: 'Otro trabajo', badgeClass: 'bg-zinc-100 text-zinc-700 border-zinc-200' };
  };

  // Obtener rol del usuario logueado
  const loggedUser = useMemo(() => {
    try {
      const session = sessionStorage.getItem('firecheck_logged_user');
      return session ? JSON.parse(session) : null;
    } catch { return null; }
  }, []);
  const isVisualizador = loggedUser?.rol === 'visualizador';

  // Cargar desde localStorage en el estado inicial para evitar setState dentro de useEffect
  const [albaranes, setAlbaranes] = useState<Albaran[]>(() => { try { return JSON.parse(localStorage.getItem('firecheck_db_albaranes') || '[]'); } catch { return []; } });
  const [clientes, setClientes] = useState<Cliente[]>(() => { try { return JSON.parse(localStorage.getItem('firecheck_db_clientes') || '[]'); } catch { return []; } });
  const [centros, setCentros] = useState<Centro[]>(() => { try { return JSON.parse(localStorage.getItem('firecheck_db_centros') || '[]'); } catch { return []; } });
  const [equipos] = useState<Equipo[]>(() => { try { return JSON.parse(localStorage.getItem('firecheck_db_equipos_instalados') || '[]'); } catch { return []; } });
  const [tecnicos, setTecnicos] = useState<Tecnico[]>(() => { try { return JSON.parse(localStorage.getItem('firecheck_db_tecnicos') || '[]'); } catch { return []; } });
  const [empresas, setEmpresas] = useState<Empresa[]>(() => { try { return JSON.parse(localStorage.getItem('firecheck_db_empresas') || '[]'); } catch { return []; } });
  const [trabajosConfig, setTrabajosConfig] = useState<TrabajoConfig[]>(() => { try { return JSON.parse(localStorage.getItem('firecheck_db_trabajos') || '[]'); } catch { return []; } });
  const [searchTerm, setSearchTerm] = useState('');
  const [showOnlyPending, setShowOnlyPending] = useState(false);
  const [view, setView] = useState<'list' | 'form'>(embeddedInitialForm ? 'form' : 'list');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingDescriptionIndex, setEditingDescriptionIndex] = useState<number | null>(null);
  const [editingLineIndex, setEditingLineIndex] = useState<number | null>(null);
  const [precioUnidadInput, setPrecioUnidadInput] = useState<string>('');
  const [draggedLineIndex, setDraggedLineIndex] = useState<number | null>(null);
  const [dragOverLineIndex, setDragOverLineIndex] = useState<number | null>(null);

  useEffect(() => {
    if (editingLineIndex !== null && form.items[editingLineIndex]) {
      const val = form.items[editingLineIndex].precioUnidad;
      setPrecioUnidadInput(val === 0 ? '' : val.toString().replace('.', ','));
    } else {
      setPrecioUnidadInput('');
    }
  }, [editingLineIndex]);

  const [form, setForm] = useState<Albaran>({
    id: '',
    empresaId: '',
    clienteId: '',
    centroId: '',
    fechaCreacion: new Date().toISOString(),
    items: [{ cantidad: 1, concepto: '', descripcion: '', precioUnidad: 0, subtotal: 0 }],
    nombreFirmante: '',
    tecnicoId: '',
    facturado: false,
    numeroPedido: '',
    reparacionId: '',
    instalacionId: '',
    urgenciaId: ''
  });

  const canvasClienteRef = useRef<HTMLCanvasElement>(null);
  const canvasTecnicoRef = useRef<HTMLCanvasElement>(null);
  const hasAutoValuedAlbaranesRef = useRef(false);

  // Sorting state
  const [sortField, setSortField] = useState<'albaran' | 'fecha' | 'pedido' | 'centro' | 'titulo' | 'estado'>('fecha');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  const handleSort = (field: 'albaran' | 'fecha' | 'pedido' | 'centro' | 'titulo' | 'estado') => {
    if (sortField === field) {
      setSortOrder(prev => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortOrder(field === 'fecha' ? 'desc' : 'asc');
    }
  };

  // State for confirmation modal
  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);
  const [albaranIdToDelete, setAlbaranIdToDelete] = useState<string | null>(null);
  const [clienteSearchTerm, setClienteSearchTerm] = useState('');
  const [showClienteDropdown, setShowClienteDropdown] = useState(false);
  const [signingRole, setSigningRole] = useState<'cliente' | 'tecnico' | null>(null);
  const modalCanvasRef = useRef<HTMLCanvasElement>(null);

  // Estados para modal de progreso de guardado y registro en Firebase
  const [isSending, setIsSending] = useState(false);
  const [sendProgress, setSendProgress] = useState(0);
  const [sendCompleted, setSendCompleted] = useState(false);
  const [limiteAlbaranes, setLimiteAlbaranes] = useState<number | 'todos'>(10);
  const [accionesModalItem, setAccionesModalItem] = useState<Albaran | null>(null);
  const [previewPdfModal, setPreviewPdfModal] = useState<{
    albaran: Albaran;
    url: string;
    empresa?: Empresa;
    clienteNombre?: string;
    centroNombre?: string;
    tecnicoNombre?: string;
    esSinVal?: boolean;
  } | null>(null);
  const [loadingPreviewPdf, setLoadingPreviewPdf] = useState(false);

  const albaranesUnificados = useMemo(() => {
    if (modoActivo !== 'todos') return albaranes;
    const noFactIds = new Set(albaranes.filter(a => a.tipoAlbaran !== 'facturacion').map(a => a.id));
    const parteIdsNoFact = new Set(albaranes.filter(a => a.tipoAlbaran !== 'facturacion' && a.parteId).map(a => a.parteId));
    const repIdsNoFact = new Set(albaranes.filter(a => a.tipoAlbaran !== 'facturacion' && a.reparacionId).map(a => a.reparacionId));
    const instIdsNoFact = new Set(albaranes.filter(a => a.tipoAlbaran !== 'facturacion' && a.instalacionId).map(a => a.instalacionId));
    const urgIdsNoFact = new Set(albaranes.filter(a => a.tipoAlbaran !== 'facturacion' && a.urgenciaId).map(a => a.urgenciaId));

    const sinParesFact = albaranes.filter(alb => {
      if (alb.tipoAlbaran === 'facturacion') {
        if (alb.albaranRelacionadoId && noFactIds.has(alb.albaranRelacionadoId)) return false;
        if (alb.parteId && parteIdsNoFact.has(alb.parteId)) return false;
        if (alb.reparacionId && repIdsNoFact.has(alb.reparacionId)) return false;
        if (alb.instalacionId && instIdsNoFact.has(alb.instalacionId)) return false;
        if (alb.urgenciaId && urgIdsNoFact.has(alb.urgenciaId)) return false;
      }
      return true;
    });

    // Deduplicar por origen (parteId / reparacionId / instalacionId / urgenciaId) conservando siempre el más completo/reciente
    const scoreAlb = (a: Albaran) => {
      let sc = 0;
      if (a.firmaCliente && a.firmaCliente.length > 50) sc += 1000;
      if (a.firmaTecnico && a.firmaTecnico.length > 50) sc += 500;
      sc += (a.items?.length || 0) * 10;
      const ts = new Date((a as any).updatedAt || a.fechaCreacion || 0).getTime() || 0;
      return sc * 1e13 + ts;
    };
    const porOrigen = new Map<string, Albaran>();
    const resultado: Albaran[] = [];
    for (const alb of sinParesFact) {
      const originKey = alb.parteId
        ? `parte:${alb.parteId}`
        : alb.reparacionId
        ? `rep:${alb.reparacionId}`
        : alb.instalacionId
        ? `inst:${alb.instalacionId}`
        : alb.urgenciaId
        ? `urg:${alb.urgenciaId}`
        : '';
      if (!originKey) {
        resultado.push(alb);
        continue;
      }
      const prev = porOrigen.get(originKey);
      if (!prev || scoreAlb(alb) > scoreAlb(prev)) {
        porOrigen.set(originKey, alb);
      }
    }
    porOrigen.forEach(alb => resultado.push(alb));
    return resultado;
  }, [albaranes, modoActivo]);

  useEffect(() => {
    if (!embeddedInitialForm) return;
    let cancelled = false;
    (async () => {
      const nextId = embeddedInitialForm.id || await obtenerSiguienteNumeroAlbaran();
      if (cancelled) return;
      const suf = extraerSufijoSecuencia(nextId);
      setForm({
        id: nextId,
        empresaId: embeddedInitialForm.empresaId || obtenerEmpresaPorDefecto(empresas) || '',
        clienteId: embeddedInitialForm.clienteId || '',
        centroId: embeddedInitialForm.centroId || '',
        parteId: embeddedInitialForm.parteId,
        numeroMantenimiento: embeddedInitialForm.numeroMantenimiento,
        numeroPedido: embeddedInitialForm.numeroPedido || (suf ? `PDV.${suf}` : ''),
        titulo: embeddedInitialForm.titulo || '',
        periodicidad: embeddedInitialForm.periodicidad || '',
        tipoAlbaran: embeddedInitialForm.tipoAlbaran || 'revision',
        sinValorar: embeddedInitialForm.sinValorar ?? false,
        fechaCreacion: embeddedInitialForm.fechaCreacion || new Date().toISOString(),
        items: embeddedInitialForm.items && embeddedInitialForm.items.length > 0
          ? embeddedInitialForm.items
          : [{ cantidad: 1, concepto: '', descripcion: '', precioUnidad: 0, subtotal: 0 }],
        nombreFirmante: embeddedInitialForm.nombreFirmante || '',
        tecnicoId: embeddedInitialForm.tecnicoId || '',
        facturado: embeddedInitialForm.facturado ?? false,
        firmaCliente: embeddedInitialForm.firmaCliente,
        firmaTecnico: embeddedInitialForm.firmaTecnico
      });
      setView('form');
    })();
    return () => { cancelled = true; };
  }, [embeddedInitialForm]);

  const pendingCount = useMemo(() => {
    const sourceList = modoActivo === 'todos' ? albaranesUnificados : albaranes;
    return sourceList.filter(alb => {
      if (modoActivo === 'todos') {
        return !alb.facturado;
      }
      if (modoActivo === 'revision') {
        return esDeRevision(alb) && alb.tipoAlbaran !== 'facturacion' && !alb.facturado;
      }
      if (modoActivo === 'trabajo') {
        return esDeOperaciones(alb) && alb.tipoAlbaran !== 'facturacion' && alb.tipoAlbaran !== 'revision' && !alb.facturado;
      }
      return alb.tipoAlbaran !== 'trabajo' && alb.tipoAlbaran !== 'revision' && !alb.sinValorar && !alb.facturado;
    }).length;
  }, [albaranes, albaranesUnificados, modoActivo]);

  useEffect(() => {
    window.scrollTo(0, 0);
    const unsubAlbaranes = subscribeAlbaranes((firebaseAlbaranes) => {
      setAlbaranes(firebaseAlbaranes);
      try {
        localStorage.setItem('firecheck_db_albaranes', JSON.stringify(firebaseAlbaranes));
      } catch {
        // Ignorar si excede cuota para no bloquear la app
      }
    });

    const unsubEmpresas = subscribeEmpresas((firebaseEmpresas) => {
      setEmpresas(firebaseEmpresas);
      localStorage.setItem('firecheck_db_empresas', JSON.stringify(firebaseEmpresas));
    });

    const unsubTecnicos = subscribeTecnicos((firebaseTecnicos) => {
      setTecnicos(firebaseTecnicos);
      localStorage.setItem('firecheck_db_tecnicos', JSON.stringify(firebaseTecnicos));
    });

    const unsubCentros = subscribeCentros((firebaseCentros) => {
      setCentros(firebaseCentros);
      localStorage.setItem('firecheck_db_centros', JSON.stringify(firebaseCentros));
    });

    const unsubClientes = subscribeClientes((firebaseClientes) => {
      setClientes(firebaseClientes);
      localStorage.setItem('firecheck_db_clientes', JSON.stringify(firebaseClientes));
    });

    const unsubTrabajos = subscribeTrabajos((firebaseTrabajos) => {
      setTrabajosConfig(firebaseTrabajos);
      localStorage.setItem('firecheck_db_trabajos', JSON.stringify(firebaseTrabajos));
    });

    return () => {
      unsubAlbaranes();
      unsubEmpresas();
      unsubTecnicos();
      unsubCentros();
      unsubClientes();
      unsubTrabajos();
    };
  }, []);

  // Autovaloración de albaranes de revisión pendientes si tienen líneas con precio 0 y el centro tiene contrato
  useEffect(() => {
    if (centros.length > 0 && albaranes.length > 0 && !hasAutoValuedAlbaranesRef.current) {
      hasAutoValuedAlbaranesRef.current = true;
      albaranes.forEach(alb => {
        if (!alb.facturado && alb.items && alb.items.some(i => Number(i.precioUnidad) === 0)) {
          const { albaran: albVal, modificado } = revalorarAlbaranSiProcede(alb, centros);
          if (modificado) {
            const docId = (albVal as any)._docId || albVal.id;
            updateAlbaran(docId, albVal).catch(() => {});
          }
        }
      });
    }
  }, [centros, albaranes]);

  // Precargar Albarán si venimos navegados desde Reparaciones, Instalaciones o Calendario
  useEffect(() => {
    const state = location.state as any;
    const editAlbaranId = state?.editAlbaranId;
    if (editAlbaranId && albaranes.length > 0) {
      const existing = albaranes.find(
        (alb) => alb.id === editAlbaranId || (alb as any)._docId === editAlbaranId
      );
      if (existing) {
        handleEditAlbaran(existing);
        window.history.replaceState({}, document.title);
        return;
      }
    }

    const prefill = state?.prefillAlbaran;
    if (prefill) {
      (async () => {
        let generatedId = prefill.id;
        if (!generatedId && prefill.numeroPedido) {
          const sufijo = extraerSufijoSecuencia(prefill.numeroPedido);
          if (sufijo) {
            generatedId = `ALB.${sufijo}`;
          }
        }
        if (!generatedId) {
          generatedId = await obtenerSiguienteNumeroAlbaran();
        }
        setForm({
          id: generatedId,
          empresaId: prefill.empresaId || '',
          clienteId: prefill.clienteId || '',
          centroId: prefill.centroId || '',
          clienteNombreLibre: prefill.clienteNombreLibre || '',
          centroNombreLibre: prefill.centroNombreLibre || '',
          tecnicoId: prefill.tecnicoId || '',
          fechaCreacion: prefill.fechaCreacion || new Date().toISOString(),
          items: prefill.items && prefill.items.length > 0
            ? prefill.items
            : [{ cantidad: 1, concepto: '', descripcion: '', precioUnidad: 0, subtotal: 0 }],
          nombreFirmante: '',
          facturado: false,
          numeroPedido: prefill.numeroPedido || '',
          titulo: prefill.titulo || '',
          reparacionId: prefill.reparacionId || '',
          instalacionId: prefill.instalacionId || '',
          urgenciaId: prefill.urgenciaId || '',
          parteId: prefill.parteId || '',
          pedidoId: prefill.pedidoId || '',
        } as any);
        setEditingId(null);
        setView('form');

        // Limpiar el estado en el historial del navegador para evitar que al refrescar se reinicie
        window.history.replaceState({}, document.title);
      })();
    }
  }, [location.state, albaranes]);

  const toggleFacturado = async (id: Albaran['id']) => {
    const albaranToUpdate = albaranes.find(alb => alb.id === id);
    if (albaranToUpdate) {
      const nextFacturado = !albaranToUpdate.facturado;
      await updateAlbaran({ ...albaranToUpdate, facturado: nextFacturado });
      
      // Si el albarán tiene un parteId asociado y se marca como Facturado,
      // actualizamos el estado del parte a 'Cerrado'
      if (albaranToUpdate.parteId && nextFacturado) {
        try {
          await updateParte(albaranToUpdate.parteId, { estado: 'Cerrado' } as any);
          
          // Actualizar el localStorage para que el cambio se refleje localmente de inmediato
          const storedPartes = JSON.parse(localStorage.getItem('firecheck_db_partes') || '[]');
          const updatedPartes = storedPartes.map((p: any) =>
            (p.id === albaranToUpdate.parteId || p._docId === albaranToUpdate.parteId)
              ? { ...p, estado: 'Cerrado' }
              : p
          );
          localStorage.setItem('firecheck_db_partes', JSON.stringify(updatedPartes));
        } catch (error) {
          console.error("Error al cerrar el parte de trabajo asociado:", error);
        }
      }

      // Si el albarán tiene un reparacionId asociado, actualizar facturado en la reparación
      if (albaranToUpdate.reparacionId) {
        try {
          await updateReparacion(albaranToUpdate.reparacionId, { facturado: nextFacturado });
          const storedReps = JSON.parse(localStorage.getItem('firecheck_db_reparaciones') || '[]');
          const updatedReps = storedReps.map((r: any) =>
            (r.id === albaranToUpdate.reparacionId || r._docId === albaranToUpdate.reparacionId)
              ? { ...r, facturado: nextFacturado }
              : r
          );
          localStorage.setItem('firecheck_db_reparaciones', JSON.stringify(updatedReps));
        } catch (error) {
          console.error("Error al actualizar estado facturado en la reparación asociada:", error);
        }
      }

      // Si el albarán tiene un instalacionId asociado, actualizar facturado en la instalación
      if (albaranToUpdate.instalacionId) {
        try {
          await updateInstalacion(albaranToUpdate.instalacionId, { facturado: nextFacturado });
          const storedInsts = JSON.parse(localStorage.getItem('firecheck_db_instalaciones') || '[]');
          const updatedInsts = storedInsts.map((i: any) =>
            (i.id === albaranToUpdate.instalacionId || i._docId === albaranToUpdate.instalacionId)
              ? { ...i, facturado: nextFacturado }
              : i
          );
          localStorage.setItem('firecheck_db_instalaciones', JSON.stringify(updatedInsts));
        } catch (error) {
          console.error("Error al actualizar estado facturado en la instalación asociada:", error);
        }
      }

      // Si el albarán tiene un urgenciaId asociado, actualizar facturado en la urgencia
      if (albaranToUpdate.urgenciaId) {
        try {
          await updateUrgencia(albaranToUpdate.urgenciaId, { facturado: nextFacturado });
          const storedUrgs = JSON.parse(localStorage.getItem('firecheck_db_urgencias') || '[]');
          const updatedUrgs = storedUrgs.map((u: any) =>
            (u.id === albaranToUpdate.urgenciaId || u._docId === albaranToUpdate.urgenciaId)
              ? { ...u, facturado: nextFacturado }
              : u
          );
          localStorage.setItem('firecheck_db_urgencias', JSON.stringify(updatedUrgs));
        } catch (error) {
          console.error("Error al actualizar estado facturado en la urgencia asociada:", error);
        }
      }
    }
  };

  const prepararDatosAlbaranPDF = async (alb: Albaran) => {
    const eqsDelCentro = equipos.filter(e => e.centroId === alb.centroId);
    
    // Usar siempre la empresa mantenedora elegida en el trabajo/centro
    const empId = alb.empresaId || centros.find(c => c._docId === alb.centroId || c.id === alb.centroId)?.empresaId;
    let empresa: Empresa | undefined = empresas.find(
      e => e._docId === empId || e.id === empId || (e.nombre && typeof e.nombre === 'string' && e.nombre.trim().toLowerCase() === empId?.trim().toLowerCase())
    );
    if (!empresa && empId) {
      try {
        const docSnap = await getDoc(doc(db, 'empresa', empId));
        if (docSnap.exists()) empresa = { _docId: docSnap.id, ...(docSnap.data() as any) };
      } catch(e){}
    }
    if (!empresa) {
      empresa = obtenerEmpresaAvanfoc(empresas) || empresas[0];
    }

    const tecnico = tecnicos.find(t => t.id === alb.tecnicoId);
    const tecnicoNombre = tecnico ? `${tecnico.nombre} ${tecnico.apellidos}` : '';
    const cliente = clientes.find(c => c.id === alb.clienteId);
    const centro = centros.find(c => c._docId === alb.centroId || c.id === alb.centroId);
    const clienteParaPDF = cliente || (alb.clienteNombreLibre ? { nombre: alb.clienteNombreLibre } : null);
    const centroParaPDF = centro || (alb.centroNombreLibre ? { nombre: alb.centroNombreLibre } : null);
    const tieneImporte = (alb.items || []).some(it => Number(it.precioUnidad) > 0 || Number(it.subtotal) > 0);
    const esSinVal = Boolean(alb.sinValorar) && !tieneImporte;
    return { eqsDelCentro, empresa, tecnicoNombre, clienteParaPDF, centroParaPDF, esSinVal };
  };

  const handleDescargarAlbaranPDF = async (alb: Albaran) => {
    const { eqsDelCentro, empresa, tecnicoNombre, clienteParaPDF, centroParaPDF, esSinVal } = await prepararDatosAlbaranPDF(alb);
    await generarAlbaranPDF(clienteParaPDF as any, centroParaPDF as any, eqsDelCentro as any[], alb.numeroMantenimiento || alb.id, tecnicoNombre, alb.firmaCliente, alb.firmaTecnico, alb.nombreFirmante, alb.items, empresa as any, false, alb.titulo, alb.periodicidad, undefined, alb.numeroPedido, alb.fechaCreacion, esSinVal);
  };

  const cerrarPreviewPdf = () => {
    if (previewPdfModal?.url?.startsWith('blob:')) {
      try { URL.revokeObjectURL(previewPdfModal.url); } catch { /* ignore */ }
    }
    setPreviewPdfModal(null);
  };

  const handleVistaPreviaAlbaranPDF = async (alb: Albaran) => {
    setLoadingPreviewPdf(true);
    try {
      const { eqsDelCentro, empresa, tecnicoNombre, clienteParaPDF, centroParaPDF, esSinVal } = await prepararDatosAlbaranPDF(alb);
      const blobUrl = await generarAlbaranPDFView(clienteParaPDF as any, centroParaPDF as any, eqsDelCentro as any[], alb.numeroMantenimiento || alb.id, tecnicoNombre, alb.firmaCliente, alb.firmaTecnico, alb.nombreFirmante, alb.items, empresa as any, alb.titulo, alb.periodicidad, alb.numeroPedido, alb.fechaCreacion, esSinVal);
      if (previewPdfModal?.url?.startsWith('blob:')) {
        try { URL.revokeObjectURL(previewPdfModal.url); } catch { /* ignore */ }
      }
      setPreviewPdfModal({
        albaran: alb,
        url: blobUrl,
        empresa,
        clienteNombre: (clienteParaPDF as any)?.nombre || 'Cliente',
        centroNombre: (centroParaPDF as any)?.nombre || '',
        tecnicoNombre,
        esSinVal
      });
    } catch (err) {
      console.error('Error al generar vista previa del albarán:', err);
      alert('No se pudo generar la vista previa del PDF. Puedes intentar descargarlo directamente.');
    } finally {
      setLoadingPreviewPdf(false);
    }
  };

  const handleOpenCrearFactura = (alb: Albaran) => {
    navigate('/facturas', {
      state: {
        prefillFactura: {
          albaranId: alb.id,
          empresaId: alb.empresaId || '',
          clienteId: alb.clienteId || '',
          centroId: alb.centroId || '',
          clienteNombreLibre: alb.clienteNombreLibre || '',
          centroNombreLibre: alb.centroNombreLibre || '',
          numeroPedido: alb.numeroPedido || '',
          titulo: alb.titulo || `Factura de Albarán ${alb.id}`,
          fechaCreacion: new Date().toISOString(),
          items: alb.items || []
        }
      }
    });
  };

  const revalorarAlbaranSiProcede = (alb: Albaran, listaCentros: Centro[] = centros): { albaran: Albaran; modificado: boolean } => {
    if (!alb || !alb.items) return { albaran: alb, modificado: false };
    if (alb.tipoAlbaran === 'trabajo' || alb.tipoAlbaran === 'revision' || alb.sinValorar) return { albaran: alb, modificado: false };

    let cen = listaCentros.find(c => c._docId === alb.centroId || c.id === alb.centroId);
    if (!cen && alb.clienteId) {
      cen = listaCentros.find(c => c.clienteId === alb.clienteId || (c as any)._docId === alb.clienteId);
    }
    if (!cen) return { albaran: alb, modificado: false };

    const esCuotaFija = (cen as any)?.tipoModalidadContrato === 'cuota_fija' || !(cen as any)?.tipoModalidadContrato;
    const per = alb.periodicidad || alb.titulo || '';

    if (esCuotaFija) {
      return { albaran: alb, modificado: false };
    } else {
      // Modalidad por sistemas / equipos
      const tieneItemsSinPrecio = alb.items.some(it => Number(it.precioUnidad) === 0);
      if (!tieneItemsSinPrecio) return { albaran: alb, modificado: false };

      let huboCambio = false;
      const newItems = alb.items.map(it => {
        const cant = Number(it.cantidad) || 1;
        let precio = Number(it.precioUnidad) || 0;
        if (precio === 0) {
          const pRes = resolverPrecioUnitarioContrato(cen, {
            periodicidad: per,
            desc: it.descripcion || it.concepto,
            nombre: it.descripcion,
            tipo: (it as any).familia || (it as any).tipo
          });
          if (pRes > 0) {
            precio = pRes;
            huboCambio = true;
          }
        }
        const dto = Number(it.descuento) || 0;
        const subtotalCalc = Math.round(cant * precio * (1 - dto / 100) * 100) / 100;
        return {
          ...it,
          precioUnidad: precio,
          subtotal: (precio > 0 && (!it.subtotal || Number(it.subtotal) === 0)) ? subtotalCalc : (Number(it.subtotal) || subtotalCalc)
        };
      });

      if (!huboCambio) return { albaran: alb, modificado: false };

      return {
        albaran: {
          ...alb,
          centroId: cen._docId || cen.id || alb.centroId,
          items: newItems
        },
        modificado: true
      };
    }
  };

  const handleEditAlbaran = (alb: any) => {
    const { albaran: albValorado, modificado } = revalorarAlbaranSiProcede(alb, centros);
    if (modificado) {
      const docId = (albValorado as any)._docId || albValorado.id;
      updateAlbaran(docId, albValorado).catch(() => {});
    }
    setForm({ ...albValorado as Albaran });
    setEditingId(albValorado.id);
    setView('form');
  };

  const handleDeleteAlbaran = (id: Albaran['id']) => {
    setAlbaranIdToDelete(id); // Removed type assertion as id is already string
    setIsConfirmModalOpen(true);
  };

  const confirmDeleteAlbaran = async () => {
    if (!albaranIdToDelete) return;
    const targetId = albaranIdToDelete;
    setIsConfirmModalOpen(false);
    setAlbaranIdToDelete(null);
    try {
      await deleteAlbaran(targetId);
    } catch (error) {
      console.error('Error al enviar el albarán a la papelera:', error);
      alert('No se pudo eliminar el albarán. Inténtalo de nuevo.');
    }
  };

  const handleDuplicateAlbaran = async (alb: Albaran) => {
    // Usar el generador seguro de IDs consultando Firestore
    const newId = await obtenerSiguienteNumeroAlbaran();

    // Copiar albarán con nuevo ID y limpiar firmas
    const duplicatedAlbaran: Albaran = {
      ...alb,
      id: newId,
      firmaCliente: undefined,
      firmaTecnico: undefined,
      nombreFirmante: '',
      fechaCreacion: new Date().toISOString(),
    };

    setForm(duplicatedAlbaran);
    setEditingId(null);
    setView('form');
  };

  const filtered = useMemo(() => {
    const sourceList = modoActivo === 'todos' ? albaranesUnificados : albaranes;
    return sourceList.filter(alb => {
      // Filtrar según el modo activo:
      if (modoActivo === 'todos') {
        if (filtroTipoTrabajo !== 'todos') {
          const tipo = obtenerTipoTrabajoAlbaran(alb);
          if (tipo.key !== filtroTipoTrabajo) return false;
        }
      } else if (modoActivo === 'revision') {
        if (!esDeRevision(alb)) return false;
        if (alb.tipoAlbaran === 'facturacion') return false;
      } else if (modoActivo === 'trabajo') {
        if (!esDeOperaciones(alb)) return false;
        if (alb.tipoAlbaran === 'facturacion' || alb.tipoAlbaran === 'revision') return false;
      } else {
        // modoActivo === 'facturacion': Agrupa TODOS los albaranes para facturación (valorados)
        if (alb.tipoAlbaran === 'trabajo' || alb.tipoAlbaran === 'revision' || alb.sinValorar) return false;
      }

      if (isTecnicoMode && alb.facturado) return false;
      
      const cliente = clientes.find(c => c.id === alb.clienteId);
      const centro = centros.find(c => c._docId === alb.centroId || c.id === alb.centroId);
      const term = searchTerm.toLowerCase();
      
      const matchesSearch = 
        alb.id.toLowerCase().includes(term) ||
        (alb.titulo && alb.titulo.toLowerCase().includes(term)) ||
        (alb.numeroMantenimiento && String(alb.numeroMantenimiento).toLowerCase().includes(term)) ||
        (alb.numeroPedido && String(alb.numeroPedido).toLowerCase().includes(term)) ||
        (cliente && cliente.nombre.toLowerCase().includes(term)) ||
        (centro && centro.nombre.toLowerCase().includes(term)) ||
        (alb.clienteNombreLibre && alb.clienteNombreLibre.toLowerCase().includes(term)) ||
        (alb.centroNombreLibre && alb.centroNombreLibre.toLowerCase().includes(term));
        
      const matchesFilter = (modoActivo === 'revision' || modoActivo === 'trabajo') ? true : (!showOnlyPending || !alb.facturado);
      
      return matchesSearch && matchesFilter;
    }).sort((a, b) => {
      let comparison = 0;
      if (sortField === 'fecha') {
        const dateA = a.fechaCreacion ? new Date(a.fechaCreacion).getTime() : 0;
        const dateB = b.fechaCreacion ? new Date(b.fechaCreacion).getTime() : 0;
        comparison = dateA - dateB;
      } else if (sortField === 'albaran') {
        const idA = a.numeroMantenimiento || a.id || '';
        const idB = b.numeroMantenimiento || b.id || '';
        comparison = idA.localeCompare(idB, undefined, { numeric: true, sensitivity: 'base' });
      } else if (sortField === 'pedido') {
        const pedA = a.numeroPedido || '';
        const pedB = b.numeroPedido || '';
        comparison = pedA.localeCompare(pedB, undefined, { numeric: true, sensitivity: 'base' });
      } else if (sortField === 'centro') {
        const centroA = centros.find(c => c._docId === a.centroId || c.id === a.centroId)?.nombre || a.centroNombreLibre || clientes.find(c => c.id === a.clienteId)?.nombre || a.clienteNombreLibre || '';
        const centroB = centros.find(c => c._docId === b.centroId || c.id === b.centroId)?.nombre || b.centroNombreLibre || clientes.find(c => c.id === b.clienteId)?.nombre || b.clienteNombreLibre || '';
        comparison = centroA.localeCompare(centroB, undefined, { sensitivity: 'base' });
      } else if (sortField === 'titulo') {
        const titA = a.titulo || '';
        const titB = b.titulo || '';
        comparison = titA.localeCompare(titB, undefined, { sensitivity: 'base' });
      } else if (sortField === 'estado') {
        const estA = a.facturado ? 'Facturado' : 'Pendiente';
        const estB = b.facturado ? 'Facturado' : 'Pendiente';
        comparison = estA.localeCompare(estB, undefined, { sensitivity: 'base' });
      }
      return sortOrder === 'asc' ? comparison : -comparison;
    });
  }, [albaranes, isTecnicoMode, clientes, centros, searchTerm, showOnlyPending, sortField, sortOrder]);

  const albaranesAMostrar = useMemo(() => {
    if (limiteAlbaranes === 'todos') return filtered;
    return filtered.slice(0, Number(limiteAlbaranes));
  }, [filtered, limiteAlbaranes]);

  const addItem = () => {
    setForm({
      ...form,
      items: [...form.items, { cantidad: 1, concepto: '', descripcion: '', precioUnidad: 0, descuento: 0, subtotal: 0 }]
    });
  };

  const removeItem = (index: number) => {
    const newItems = form.items.filter((_, i) => i !== index);
    setForm({ ...form, items: newItems });
  };

  const updateItem = (index: number, field: keyof Albaran['items'][0], value: string | number) => {
    const newItems = form.items.map((item, i) => {
      if (i === index) {
        const updatedItem = { ...item, [field]: value } as Albaran['items'][0];
        if (field === 'cantidad' || field === 'precioUnidad' || field === 'descuento') {
          const cant = Number(updatedItem.cantidad) || 0;
          const precio = Number(updatedItem.precioUnidad) || 0;
          const dto = Number(updatedItem.descuento) || 0;
          updatedItem.subtotal = cant * precio * (1 - dto / 100);
        }
        return updatedItem;
      }
      return item;
    });
    setForm({ ...form, items: newItems });
  };

  // Reordenar líneas de artículos (arrastrar y soltar)
  const handleDragStart = (index: number) => {
    setDraggedLineIndex(index);
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    if (draggedLineIndex === null || draggedLineIndex === index) return;
    setDragOverLineIndex(index);
  };

  const handleDrop = (index: number) => {
    if (draggedLineIndex === null || draggedLineIndex === index) {
      setDraggedLineIndex(null);
      setDragOverLineIndex(null);
      return;
    }
    const updated = [...form.items];
    const [movedItem] = updated.splice(draggedLineIndex, 1);
    updated.splice(index, 0, movedItem);
    setForm(prev => ({ ...prev, items: updated }));
    setDraggedLineIndex(null);
    setDragOverLineIndex(null);
  };

  const handleDragEnd = () => {
    setDraggedLineIndex(null);
    setDragOverLineIndex(null);
  };

  // Mover línea hacia arriba o hacia abajo
  const handleMoverLinea = (index: number, direccion: 'up' | 'down') => {
    const targetIndex = direccion === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= form.items.length) return;
    const updated = [...form.items];
    const temp = updated[index];
    updated[index] = updated[targetIndex];
    updated[targetIndex] = temp;
    setForm(prev => ({ ...prev, items: updated }));
    if (editingDescriptionIndex === index) setEditingDescriptionIndex(targetIndex);
    else if (editingDescriptionIndex === targetIndex) setEditingDescriptionIndex(index);
    if (editingLineIndex === index) setEditingLineIndex(targetIndex);
    else if (editingLineIndex === targetIndex) setEditingLineIndex(index);
  };

  const initDraw = (canvas: HTMLCanvasElement | null) => { // Removed type assertion
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#000';
    let drawing = false;
    const getPos = (e: MouseEvent | TouchEvent) => {
      const rect = canvas.getBoundingClientRect();
      let clientX: number;
      let clientY: number;
      
      if ('clientX' in e) {
        clientX = e.clientX;
        clientY = e.clientY;
      } else if (e.touches && e.touches.length > 0) {
        clientX = e.touches[0].clientX;
        clientY = e.touches[0].clientY;
      } else {
        clientX = 0;
        clientY = 0;
      }
      
      return { x: (clientX - rect.left) * (canvas.width / rect.width), y: (clientY - rect.top) * (canvas.height / rect.height) };
    };
    canvas.onmousedown = (e) => { drawing = true; const pos = getPos(e); ctx.beginPath(); ctx.moveTo(pos.x, pos.y); };
    canvas.onmousemove = (e) => { if (!drawing) return; e.preventDefault(); const pos = getPos(e); ctx.lineTo(pos.x, pos.y); ctx.stroke(); };
    window.addEventListener('mouseup', () => { drawing = false; });
    canvas.ontouchstart = (e) => { drawing = true; const pos = getPos(e); ctx.beginPath(); ctx.moveTo(pos.x, pos.y); };
    canvas.ontouchmove = (e) => { if (!drawing) return; e.preventDefault(); const pos = getPos(e); ctx.lineTo(pos.x, pos.y); ctx.stroke(); };
    canvas.ontouchend = () => { drawing = false; };
  };

  useEffect(() => {
    if (view === 'form') {
      setTimeout(() => {
        initDraw(canvasClienteRef.current);
        initDraw(canvasTecnicoRef.current);

        if (editingId) {
          const alb = albaranes.find(a => a.id === editingId);
          if (alb?.firmaCliente) {
            const imgC = new Image();
            imgC.onload = () => {
              const ctx = canvasClienteRef.current?.getContext('2d');
              ctx?.drawImage(imgC, 0, 0);
            };
            imgC.src = alb.firmaCliente; // Removed type assertion
          }
          if (alb?.firmaTecnico) {
            const imgT = new Image();
            imgT.onload = () => {
              const ctx = canvasTecnicoRef.current?.getContext('2d');
              ctx?.drawImage(imgT, 0, 0);
            };
            imgT.src = alb.firmaTecnico; // Removed type assertion
          }
        }
      }, 100);
    }
  }, [view, editingId, albaranes]);

  useEffect(() => {
    if (signingRole !== null) {
      setTimeout(() => {
        initDraw(modalCanvasRef.current);
      }, 50);
    }
  }, [signingRole]);

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault(); // Prevent default form submission
    if (!form.id || !form.empresaId || (!form.clienteId && !form.clienteNombreLibre)) {
      alert('Por favor, rellena los campos obligatorios.');
      return;
    }

    const rawFirmaCliente = canvasClienteRef.current?.toDataURL('image/png') || '';
    const rawFirmaTecnico = canvasTecnicoRef.current?.toDataURL('image/png') || '';

    const firmaCliente = isCanvasBlank(canvasClienteRef.current) ? (form.firmaCliente || '') : rawFirmaCliente;
    const firmaTecnico = isCanvasBlank(canvasTecnicoRef.current) ? (form.firmaTecnico || '') : rawFirmaTecnico;

    const albaranToSave: Albaran = { // Removed type assertion
      ...form,
      firmaCliente,
      firmaTecnico,
      fechaCreacion: form.fechaCreacion || new Date().toISOString()
    };

    if (onEmbeddedSubmitFinal) {
      await onEmbeddedSubmitFinal(albaranToSave);
      return;
    }

    setIsSending(true);
    setSendProgress(20);
    setSendCompleted(false);

    try {
      setSendProgress(45);
      if (editingId) {
        await updateAlbaran(albaranToSave);
      } else {
        const savedAlbaran = await addAlbaran(albaranToSave);
        const finalId = savedAlbaran.id || albaranToSave.id;

        setSendProgress(75);

        // Si proviene de una reparación, vincular el albaranId a la tarea y pasar estado a Finalizado
        if (albaranToSave.reparacionId) {
          try {
            await updateReparacion(albaranToSave.reparacionId, { albaranId: finalId, estado: 'Finalizado' });
            const storedReps = JSON.parse(localStorage.getItem('firecheck_db_reparaciones') || '[]');
            const updatedReps = storedReps.map((r: any) =>
              (r.id === albaranToSave.reparacionId || r._docId === albaranToSave.reparacionId)
                ? { ...r, albaranId: finalId, estado: 'Finalizado' }
                : r
            );
            localStorage.setItem('firecheck_db_reparaciones', JSON.stringify(updatedReps));
          } catch (error) {
            console.error("Error al vincular albarán a la reparación:", error);
          }
        }

        // Si proviene de una instalación, vincular el albaranId a la tarea y pasar estado a Finalizado
        if (albaranToSave.instalacionId) {
          try {
            await updateInstalacion(albaranToSave.instalacionId, { albaranId: finalId, estado: 'Finalizado' });
            const storedInsts = JSON.parse(localStorage.getItem('firecheck_db_instalaciones') || '[]');
            const updatedInsts = storedInsts.map((i: any) =>
              (i.id === albaranToSave.instalacionId || i._docId === albaranToSave.instalacionId)
                ? { ...i, albaranId: finalId, estado: 'Finalizado' }
                : i
            );
            localStorage.setItem('firecheck_db_instalaciones', JSON.stringify(updatedInsts));
          } catch (error) {
            console.error("Error al vincular albarán a la instalación:", error);
          }
        }

        // Si proviene de un pedido de venta (por pedidoId o numeroPedido), marcarlo automáticamente como Completado
        const pedidoIdVinc = (albaranToSave as any).pedidoId;
        const numPedidoVinc = (albaranToSave.numeroPedido || '').trim();
        if (pedidoIdVinc || numPedidoVinc) {
          try {
            const normPed = (v: string) => v.trim().toUpperCase().replace(/^(PDV|PRV|PRE|PED)[-\s.]*/i, '');
            const numPedNorm = numPedidoVinc ? normPed(numPedidoVinc) : '';
            const storedPedidos = JSON.parse(localStorage.getItem('firecheck_db_pedidos') || '[]');
            let targetDocIds: string[] = [];
            const matchedLocal = storedPedidos.filter((p: any) =>
              (pedidoIdVinc && (p._docId === pedidoIdVinc || p.id === pedidoIdVinc)) ||
              (numPedidoVinc && p.numeroPedido && (p.numeroPedido === numPedidoVinc || normPed(p.numeroPedido) === numPedNorm))
            );
            if (matchedLocal.length > 0) {
              targetDocIds = matchedLocal.map((p: any) => p._docId || p.id).filter(Boolean);
            } else {
              const { collection, getDocs } = await import('firebase/firestore');
              const snapPed = await getDocs(collection(db, 'pedidos'));
              snapPed.docs.forEach(d => {
                const pData = d.data() as any;
                if (
                  (pedidoIdVinc && (d.id === pedidoIdVinc || pData.id === pedidoIdVinc)) ||
                  (numPedidoVinc && pData.numeroPedido && (pData.numeroPedido === numPedidoVinc || normPed(pData.numeroPedido) === numPedNorm))
                ) {
                  targetDocIds.push(d.id);
                }
              });
            }
            for (const pedDocId of targetDocIds) {
              await updatePedido(pedDocId, { estado: 'Completado', albaranId: finalId } as any);
            }
            if (storedPedidos.length > 0) {
              const updatedPedidos = storedPedidos.map((p: any) => {
                const pDoc = p._docId || p.id;
                return targetDocIds.includes(pDoc)
                  ? { ...p, estado: 'Completado', albaranId: finalId }
                  : p;
              });
              localStorage.setItem('firecheck_db_pedidos', JSON.stringify(updatedPedidos));
            }
          } catch (error) {
            console.error("Error al marcar pedido como Completado:", error);
          }
        }

        // Si proviene de un aviso o urgencia, vincular el albaranId a la tarea y pasar estado a Finalizado
        if (albaranToSave.urgenciaId) {
          try {
            await updateUrgencia(albaranToSave.urgenciaId, { albaranId: finalId, estado: 'Finalizado' });
            const storedUrgs = JSON.parse(localStorage.getItem('firecheck_db_urgencias') || '[]');
            const updatedUrgs = storedUrgs.map((u: any) =>
              (u.id === albaranToSave.urgenciaId || u._docId === albaranToSave.urgenciaId)
                ? { ...u, albaranId: finalId, estado: 'Finalizado' }
                : u
            );
            localStorage.setItem('firecheck_db_urgencias', JSON.stringify(updatedUrgs));
          } catch (error) {
            console.error("Error al vincular albarán a la urgencia:", error);
          }
        }
      }

      setSendProgress(100);
      setSendCompleted(true);

      setTimeout(() => {
        setIsSending(false);
        setSendCompleted(false);
        setView('list');
        setEditingId(null);
        setForm({
          id: '',
          empresaId: '',
          clienteId: '',
          centroId: '',
          fechaCreacion: new Date().toISOString(),
          items: [{ cantidad: 1, concepto: 'Revisión', descripcion: '', precioUnidad: 0, subtotal: 0 }],
          nombreFirmante: '',
          tecnicoId: '',
          facturado: false,
          numeroPedido: '',
          reparacionId: '',
          instalacionId: '',
          urgenciaId: ''
        });
      }, 2000);
    } catch (error) {
      console.error("Error saving albaran to Firebase:", error);
      setIsSending(false);
      alert("Error al guardar el albarán. Por favor, inténtalo de nuevo.");
      return;
    }
  };

  if (view === 'list') {
    return (
      <div className={`min-h-screen bg-[#F8FAFC] px-3 sm:px-6 lg:px-8 py-4 sm:py-6 ${isTecnicoMode ? 'max-w-4xl mx-auto' : ''}`}>
        {/* Header */}
        <div className="mb-6 text-center sm:text-left flex flex-col items-center sm:items-start">
          <h1 className="text-2xl font-black text-zinc-950 tracking-tight">
            {modoActivo === 'revision'
              ? 'Albarán de Revisión'
              : modoActivo === 'trabajo'
              ? 'Albarán de Trabajo'
              : modoActivo === 'facturacion'
              ? 'Albarán para Facturar'
              : 'Albaranes'}
          </h1>
          <p className="text-xs font-semibold text-zinc-500 mt-1">
            {modoActivo === 'revision'
              ? 'Historial de albaranes de revisión y mantenimientos periódicos (sin valoración económica).'
              : modoActivo === 'trabajo'
              ? 'Albaranes de pedidos de venta, reparaciones e instalaciones (operaciones de campo sin valorar).'
              : modoActivo === 'facturacion'
              ? 'Todos los albaranes valorados listos para emitir facturas bajo el logotipo de Avanfoc.'
              : 'Lista unificada de albaranes de revisiones, instalaciones, reparaciones, avisos y trabajos con el logotipo de su empresa mantenedora.'}
          </p>
        </div>

        {/* BARRA DE ACCIONES Y FILTROS */}
        <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4 mb-4">
          {/* Pestañas */}
          {!isTecnicoMode && (
            <div className="flex items-center gap-1.5 bg-zinc-100 p-1.5 rounded-2xl w-fit border border-zinc-200/40 overflow-x-auto">
              <button
                onClick={() => setShowOnlyPending(false)}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all duration-200 cursor-pointer ${
                  !showOnlyPending
                    ? 'bg-white text-zinc-950 shadow-sm border border-zinc-200/20 font-extrabold'
                    : 'text-zinc-500 hover:text-zinc-900 hover:bg-white/50'
                }`}
              >
                <FileDigit className={`w-3.5 h-3.5 ${!showOnlyPending ? 'text-red-600' : 'text-zinc-400'}`} />
                Todos
                <span className={`text-[10px] font-black font-sans px-2 py-0.5 rounded-md transition-colors ${
                  !showOnlyPending ? 'bg-red-50 text-red-600 border border-red-100' : 'bg-zinc-200 text-zinc-500'
                }`}>
                  {filtered.length}
                </span>
              </button>
              <button
                onClick={() => setShowOnlyPending(true)}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all duration-200 cursor-pointer ${
                  showOnlyPending
                    ? 'bg-white text-zinc-950 shadow-sm border border-zinc-200/20 font-extrabold'
                    : 'text-zinc-500 hover:text-zinc-900 hover:bg-white/50'
                }`}
              >
                <Clock className={`w-3.5 h-3.5 ${showOnlyPending ? 'text-red-600' : 'text-zinc-400'}`} />
                Pendientes
                <span className={`text-[10px] font-black font-sans px-2 py-0.5 rounded-md transition-colors ${
                  showOnlyPending ? 'bg-red-50 text-red-600 border border-red-100' : 'bg-zinc-250 text-zinc-500'
                }`}>
                  {pendingCount}
                </span>
              </button>
            </div>
          )}

          {/* Búsqueda compacta y botón de acción */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full xl:w-auto">
            <div className="relative flex-1 sm:flex-none sm:w-64">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
              <input 
                type="text" 
                className="w-full pl-10 pr-4 py-2.5 bg-white rounded-xl border border-zinc-200/80 focus:border-red-500 focus:ring-2 focus:ring-red-500/10 outline-none transition-all shadow-sm text-sm text-zinc-900 placeholder-zinc-400" 
                placeholder="Buscar albaranes..." 
                value={searchTerm} 
                onChange={(e) => setSearchTerm(e.target.value)} 
              />
            </div>

            {!isVisualizador && (
              <button
                onClick={async () => {
                  setEditingId(null);
                  const nextId = await obtenerSiguienteNumeroAlbaran();
                  const suf = extraerSufijoSecuencia(nextId);
                  const defaultPedido = suf ? `PDV.${suf}` : '';
                  const defaultEmpresaId = obtenerEmpresaPorDefecto(empresas);
                  setForm({ id: nextId, empresaId: defaultEmpresaId, clienteId: '', centroId: '', fechaCreacion: new Date().toISOString(), items: [{ cantidad: 1, concepto: '', descripcion: '', precioUnidad: 0, subtotal: 0 }], nombreFirmante: '', tecnicoId: '', facturado: false, numeroPedido: defaultPedido });
                  setView('form');
                }}
                className="flex items-center justify-center gap-1.5 bg-red-600 hover:bg-red-700 text-white px-4 py-2.5 rounded-xl font-bold shadow-md shadow-red-500/10 hover:shadow-lg hover:shadow-red-500/20 active:scale-95 transition-all text-xs cursor-pointer w-full sm:w-auto shrink-0"
              >
                <Plus className="w-3.5 h-3.5" /> Nuevo Albarán
              </button>
            )}
          </div>
        </div>

        {modoActivo === 'todos' && (
          <div className="flex flex-wrap items-center gap-2 mb-6">
            {(
              [
                { key: 'todos', label: 'Todos los tipos' },
                { key: 'revision', label: 'Revisión' },
                { key: 'instalacion', label: 'Instalación' },
                { key: 'reparacion', label: 'Reparación' },
                { key: 'aviso', label: 'Aviso / Urgencia' },
                { key: 'otro', label: 'Otros trabajos' },
              ] as const
            ).map(opt => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setFiltroTipoTrabajo(opt.key)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                  filtroTipoTrabajo === opt.key
                    ? 'bg-zinc-900 text-white border-zinc-900 shadow-xs'
                    : 'bg-white text-zinc-600 border-zinc-200 hover:bg-zinc-50 hover:text-zinc-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}

        {filtered.length === 0 ? (
          <div className="bg-white rounded-3xl border border-zinc-200 p-16 text-center shadow-sm">
            <div className="w-16 h-16 bg-zinc-100 rounded-3xl flex items-center justify-center mx-auto mb-6"><FileDigit className="w-8 h-8 text-zinc-400" /></div>
            <h3 className="text-xl font-bold text-zinc-900 mb-2">No hay albaranes</h3>
            <p className="text-zinc-500 mb-8 max-w-md mx-auto">No se han encontrado albaranes{searchTerm ? ` que coincidan con "${searchTerm}"` : ' generados'}.</p>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-zinc-200 shadow-sm overflow-hidden">
            {/* VISTA MÓVIL (TARJETAS) */}
            <div className="md:hidden divide-y divide-zinc-100 w-full">
              {albaranesAMostrar.map((alb) => {
                const cliente = clientes.find(c => c.id === alb.clienteId);
                const centro = centros.find(c => c._docId === alb.centroId || c.id === alb.centroId);
                const openAcciones = () => {
                  const { albaran: albVal, modificado } = revalorarAlbaranSiProcede(alb, centros);
                  if (modificado) {
                    const docId = (albVal as any)._docId || albVal.id;
                    updateAlbaran(docId, albVal).catch(() => {});
                  }
                  setAccionesModalItem(albVal);
                };
                return (
                  <div
                    key={alb.id}
                    onClick={openAcciones}
                    className="p-4 hover:bg-amber-50/70 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-mono font-bold text-zinc-400 bg-zinc-100 px-1.5 py-0.5 rounded">{alb.id}</span>
                        {(() => {
                          const tipo = obtenerTipoTrabajoAlbaran(alb);
                          return (
                            <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-md border ${tipo.badgeClass}`}>
                              {tipo.label}
                            </span>
                          );
                        })()}
                        {(modoActivo === 'revision' || modoActivo === 'trabajo') ? (
                          <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-md border flex items-center gap-0.5 ${
                            isFirmaValida(alb.firmaCliente)
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                              : 'bg-zinc-100 border-zinc-200 text-zinc-500'
                          }`}>
                            <CheckCircle2 className="w-2.5 h-2.5 text-emerald-600" />
                            {isFirmaValida(alb.firmaCliente) ? 'Firmado' : 'Revisado'}
                          </span>
                        ) : (
                          <button 
                            onClick={(e) => {
                              e.stopPropagation();
                              if (!isVisualizador) toggleFacturado(alb.id);
                            }}
                            disabled={isVisualizador}
                            className={`text-[9px] font-bold px-1.5 py-0.5 rounded-md border flex items-center gap-0.5 ${
                              alb.facturado ? 'bg-blue-600 border-blue-700 text-white' : 'bg-zinc-100 border-zinc-200 text-zinc-500'
                            } ${isVisualizador ? 'cursor-not-allowed opacity-70' : ''}`}
                          >
                            {alb.facturado ? <CheckCircle2 className="w-2.5 h-2.5" /> : <Circle className="w-2.5 h-2.5" />}
                            {alb.facturado ? 'Facturado' : 'Pendiente'}
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-500 truncate">
                        <Building2 className="w-3.5 h-3.5 shrink-0 text-zinc-400" />
                        <span>{cliente?.nombre || alb.clienteNombreLibre || 'Cliente Desconocido'}</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-sm font-bold text-zinc-900 truncate uppercase">
                        <MapPin className="w-3.5 h-3.5 shrink-0 text-zinc-400" />
                        <span>{centro?.nombre || alb.centroNombreLibre || cliente?.nombre || alb.clienteNombreLibre || 'Centro Desconocido'}</span>
                      </div>
                      {alb.titulo && (
                        <p className="text-xs text-zinc-600 font-medium truncate">{alb.titulo}</p>
                      )}
                      <div className="text-[10px] text-zinc-400 pl-5">
                        {new Date(alb.fechaCreacion).toLocaleDateString()}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* VISTA ESCRITORIO (TABLA AUTO-ADAPTABLE AL CONTENIDO) */}
            <div className="hidden md:block overflow-x-auto w-full">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-zinc-200/90 border-b border-zinc-300 text-[11px] font-bold uppercase tracking-wider text-zinc-700">
                    <th 
                      onClick={() => handleSort('albaran')} 
                      className="w-px whitespace-nowrap px-4 py-3 text-left cursor-pointer hover:text-zinc-950 transition-colors select-none group"
                      title="Ordenar por número de albarán"
                    >
                      <div className="inline-flex items-center gap-1.5">
                        <span>Nº Albarán</span>
                        {sortField === 'albaran' ? (
                          sortOrder === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-red-600 stroke-[2.5]" /> : <ArrowDown className="w-3.5 h-3.5 text-red-600 stroke-[2.5]" />
                        ) : (
                          <ArrowUpDown className="w-3.5 h-3.5 text-zinc-400 group-hover:text-zinc-600 transition-colors" />
                        )}
                      </div>
                    </th>
                    <th 
                      onClick={() => handleSort('fecha')} 
                      className="w-px whitespace-nowrap px-4 py-3 text-left cursor-pointer hover:text-zinc-950 transition-colors select-none group"
                      title="Ordenar por fecha"
                    >
                      <div className="inline-flex items-center gap-1.5">
                        <span>Fecha</span>
                        {sortField === 'fecha' ? (
                          sortOrder === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-red-600 stroke-[2.5]" /> : <ArrowDown className="w-3.5 h-3.5 text-red-600 stroke-[2.5]" />
                        ) : (
                          <ArrowUpDown className="w-3.5 h-3.5 text-zinc-400 group-hover:text-zinc-600 transition-colors" />
                        )}
                      </div>
                    </th>
                    <th 
                      onClick={() => handleSort('pedido')} 
                      className="w-px whitespace-nowrap px-4 py-3 text-left cursor-pointer hover:text-zinc-950 transition-colors select-none group"
                      title="Ordenar por número de pedido"
                    >
                      <div className="inline-flex items-center gap-1.5">
                        <span>Nº Pedido</span>
                        {sortField === 'pedido' ? (
                          sortOrder === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-red-600 stroke-[2.5]" /> : <ArrowDown className="w-3.5 h-3.5 text-red-600 stroke-[2.5]" />
                        ) : (
                          <ArrowUpDown className="w-3.5 h-3.5 text-zinc-400 group-hover:text-zinc-600 transition-colors" />
                        )}
                      </div>
                    </th>
                    <th className="w-px whitespace-nowrap px-4 py-3 text-left">
                      <span>Tipo</span>
                    </th>
                    <th className="w-px whitespace-nowrap px-4 py-3 text-left">
                      <span>Empresa mantenedora</span>
                    </th>
                    <th 
                      onClick={() => handleSort('centro')} 
                      className="px-4 py-3 text-left cursor-pointer hover:text-zinc-950 transition-colors select-none group"
                      title="Ordenar por centro/cliente"
                    >
                      <div className="inline-flex items-center gap-1.5">
                        <span>Cliente / Centro</span>
                        {sortField === 'centro' ? (
                          sortOrder === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-red-600 stroke-[2.5]" /> : <ArrowDown className="w-3.5 h-3.5 text-red-600 stroke-[2.5]" />
                        ) : (
                          <ArrowUpDown className="w-3.5 h-3.5 text-zinc-400 group-hover:text-zinc-600 transition-colors" />
                        )}
                      </div>
                    </th>
                    <th 
                      onClick={() => handleSort('titulo')} 
                      className="px-4 py-3 text-left cursor-pointer hover:text-zinc-950 transition-colors select-none group"
                      title="Ordenar por título"
                    >
                      <div className="inline-flex items-center gap-1.5">
                        <span>Título</span>
                        {sortField === 'titulo' ? (
                          sortOrder === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-red-600 stroke-[2.5]" /> : <ArrowDown className="w-3.5 h-3.5 text-red-600 stroke-[2.5]" />
                        ) : (
                          <ArrowUpDown className="w-3.5 h-3.5 text-zinc-400 group-hover:text-zinc-600 transition-colors" />
                        )}
                      </div>
                    </th>
                    <th 
                      onClick={() => handleSort('estado')} 
                      className="w-px whitespace-nowrap px-4 py-3 text-center cursor-pointer hover:text-zinc-950 transition-colors select-none group"
                      title="Ordenar por estado"
                    >
                      <div className="inline-flex items-center justify-center gap-1.5">
                        <span>Estado</span>
                        {sortField === 'estado' ? (
                          sortOrder === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-red-600 stroke-[2.5]" /> : <ArrowDown className="w-3.5 h-3.5 text-red-600 stroke-[2.5]" />
                        ) : (
                          <ArrowUpDown className="w-3.5 h-3.5 text-zinc-400 group-hover:text-zinc-600 transition-colors" />
                        )}
                      </div>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {albaranesAMostrar.map((alb, index) => {
                    const cliente = clientes.find(c => c.id === alb.clienteId);
                    const centro = centros.find(c => c._docId === alb.centroId || c.id === alb.centroId);
                    return (
                      <tr 
                        key={alb.id} 
                        onClick={() => {
                          const { albaran: albVal, modificado } = revalorarAlbaranSiProcede(alb, centros);
                          if (modificado) {
                            const docId = (albVal as any)._docId || albVal.id;
                            updateAlbaran(docId, albVal).catch(() => {});
                          }
                          setAccionesModalItem(albVal);
                        }}
                        className={`transition-all duration-150 group cursor-pointer ${index % 2 === 0 ? 'bg-white' : 'bg-slate-100/80'} hover:bg-amber-100/90 hover:shadow-xs`}
                        title="Clic en cualquier parte de la línea para abrir acciones"
                      >
                        <td className="w-px whitespace-nowrap px-4 py-4">
                          <span className="text-xs font-mono font-medium text-zinc-700 bg-zinc-100 px-2 py-0.5 rounded border border-zinc-200/80">
                            {alb.id}
                          </span>
                        </td>
                        <td className="w-px whitespace-nowrap px-4 py-4 text-xs text-slate-600 font-medium">
                          <span className="inline-flex items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5 text-red-500" />
                            {new Date(alb.fechaCreacion).toLocaleDateString()}
                          </span>
                        </td>
                        <td className="w-px whitespace-nowrap px-4 py-4 text-xs text-slate-600 font-mono">
                          {alb.numeroPedido ? (
                            <span className="text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200/80 font-medium">
                              {alb.numeroPedido}
                            </span>
                          ) : (
                            <span className="text-slate-300">—</span>
                          )}
                        </td>
                        <td className="w-px whitespace-nowrap px-4 py-4">
                          {(() => {
                            const tipo = obtenerTipoTrabajoAlbaran(alb);
                            return (
                              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border inline-flex items-center ${tipo.badgeClass}`}>
                                {tipo.label}
                              </span>
                            );
                          })()}
                        </td>
                        <td className="w-px whitespace-nowrap px-4 py-4">
                          {(() => {
                            const empId = alb.empresaId || centro?.empresaId;
                            const emp = empresas.find(e => e._docId === empId || e.id === empId || (e.nombre && empId && e.nombre.trim().toLowerCase() === empId.trim().toLowerCase()));
                            return emp ? (
                              <span className="text-[11px] font-semibold text-zinc-700 truncate block max-w-[160px]" title={emp.nombre}>
                                {emp.nombre}
                              </span>
                            ) : (
                              <span className="text-xs text-slate-300">—</span>
                            );
                          })()}
                        </td>
                        <td className="px-4 py-4 text-xs text-slate-600">
                          {(() => {
                            const nomCli = cliente?.nombre || alb.clienteNombreLibre || centro?.nombre || alb.centroNombreLibre || 'Desconocido';
                            const nomCen = centro?.nombre || alb.centroNombreLibre || '—';
                            return (
                              <div className="flex items-start gap-1.5">
                                <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                                <div className="min-w-0">
                                  <p className="text-sm font-bold text-slate-800 truncate max-w-[220px]" title={nomCli}>{nomCli}</p>
                                  <p className="text-xs font-normal text-slate-500 mt-0.5 truncate max-w-[220px]" title={nomCen}>{nomCen}</p>
                                </div>
                              </div>
                            );
                          })()}
                        </td>
                        <td className="px-4 py-4 text-xs text-slate-800">
                          <span className="font-medium truncate block max-w-xs lg:max-w-md" title={alb.titulo || '—'}>
                            {alb.titulo || '—'}
                          </span>
                        </td>
                        <td className="w-px whitespace-nowrap px-4 py-4 text-center">
                          {(modoActivo === 'revision' || modoActivo === 'trabajo') ? (
                            <span 
                              className={`text-[10px] font-semibold px-2.5 py-0.5 rounded-full border inline-flex items-center gap-1 ${
                                isFirmaValida(alb.firmaCliente) 
                                  ? 'bg-emerald-50 border-emerald-200 text-emerald-700' 
                                  : 'bg-zinc-100 border-zinc-200 text-zinc-500'
                              }`}
                            >
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                              {isFirmaValida(alb.firmaCliente) ? 'Firmado' : 'Revisado'}
                            </span>
                          ) : (
                            <button 
                              onClick={(e) => {
                                e.stopPropagation();
                                if (!isVisualizador) toggleFacturado(alb.id);
                              }} 
                              disabled={isVisualizador}
                              className={`text-[10px] font-semibold px-2.5 py-0.5 rounded-full border inline-flex items-center gap-1 cursor-pointer ${
                                alb.facturado ? 'bg-blue-600 border-blue-700 text-white' : 'bg-zinc-100 border-zinc-200 text-zinc-500'
                              } ${isVisualizador ? 'cursor-not-allowed opacity-70' : ''}`}
                              title={alb.facturado ? 'Facturado - Clic para cambiar' : 'Pendiente - Clic para marcar facturado'}
                            >
                              {alb.facturado ? <CheckCircle2 className="w-3 h-3" /> : <Circle className="w-3 h-3" />}
                              {alb.facturado ? 'Facturado' : 'Pendiente'}
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Modal flotante de Acciones de Albarán */}
        {accionesModalItem && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 animate-in fade-in duration-150">
            <div 
              className="bg-white rounded-3xl shadow-2xl border border-slate-200/80 w-full max-w-2xl overflow-hidden animate-in zoom-in-95 duration-150"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Cabecera oscura moderna */}
              <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between">
                <div className="flex items-center gap-3 min-w-0 pr-2">
                  <div className="w-10 h-10 rounded-2xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
                    <Wand2 className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-extrabold text-base truncate">
                      Acciones del Albarán
                    </h3>
                    <p className="text-xs text-slate-300 truncate">
                      {accionesModalItem.id} — {accionesModalItem.titulo || 'Sin título'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setAccionesModalItem(null)}
                  className="p-2 text-slate-400 hover:text-white rounded-xl transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Subcabecera con información resumida */}
              <div className="px-6 py-3 bg-slate-50 border-b border-slate-100 flex items-center gap-2 flex-wrap text-xs">
                {accionesModalItem.fechaCreacion && (
                  <span className="inline-flex items-center gap-1 font-medium text-slate-600 bg-white px-2.5 py-1 rounded-lg border border-slate-200">
                    <Calendar className="w-3.5 h-3.5 text-red-500" />
                    {new Date(accionesModalItem.fechaCreacion).toLocaleDateString()}
                  </span>
                )}
                <span className="font-mono font-medium text-zinc-700 bg-zinc-100 px-2.5 py-1 rounded-lg border border-zinc-200">
                  {accionesModalItem.id}
                </span>
                {accionesModalItem.numeroPedido && (
                  <span className="font-mono font-medium text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-lg border border-indigo-200/80">
                    {accionesModalItem.numeroPedido}
                  </span>
                )}
                <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-medium ${
                  isFirmaValida(accionesModalItem.firmaCliente)
                    ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
                    : 'text-zinc-500 bg-zinc-100 border-zinc-200'
                }`}>
                  <Signature className="w-3.5 h-3.5" />
                  {isFirmaValida(accionesModalItem.firmaCliente) ? 'Firmado' : 'Sin firma'}
                </span>
                {(modoActivo === 'todos' || modoActivo === 'facturacion') && (() => {
                  const total = (accionesModalItem.items || []).reduce((s, i) => s + (Number(i.subtotal) || ((Number(i.cantidad) || 0) * (Number(i.precioUnidad) || 0))), 0);
                  return (
                    <span className="font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200/80 ml-auto">
                      {formatMoneda(total)}
                    </span>
                  );
                })()}
              </div>

              {/* Listado de acciones */}
              <div className="p-6 flex flex-col gap-3">
                {/* Acción 0: Vista Previa PDF */}
                <button
                  type="button"
                  disabled={loadingPreviewPdf}
                  onClick={() => {
                    const alb = accionesModalItem;
                    setAccionesModalItem(null);
                    handleVistaPreviaAlbaranPDF(alb);
                  }}
                  className="w-full flex items-center gap-3.5 p-3 rounded-2xl border border-indigo-200 bg-indigo-50/50 hover:bg-indigo-50 text-indigo-950 transition-all text-left cursor-pointer group hover:shadow-xs disabled:opacity-60"
                >
                  <div className="w-10 h-10 rounded-xl bg-indigo-100 text-indigo-600 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                    <Eye className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="text-sm font-semibold text-indigo-950 block">
                      {loadingPreviewPdf ? 'Generando vista previa...' : 'Vista Previa del Albarán (PDF)'}
                    </span>
                    <span className="text-xs text-indigo-600/80 truncate block">
                      Revisar los datos del albarán en pantalla sin descargarlo
                    </span>
                  </div>
                </button>

                {/* Acción 1: Descargar PDF */}
                <button
                  type="button"
                  onClick={() => {
                    const alb = accionesModalItem;
                    setAccionesModalItem(null);
                    handleDescargarAlbaranPDF(alb);
                  }}
                  className="w-full flex items-center gap-3.5 p-3 rounded-2xl border border-red-100 bg-red-50/40 hover:bg-red-50 text-red-950 transition-all text-left cursor-pointer group hover:shadow-xs"
                >
                  <div className="w-10 h-10 rounded-xl bg-red-100 text-red-600 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                    <Download className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="text-sm font-semibold text-red-950 block">
                      Descargar PDF Oficial del Albarán
                    </span>
                    <span className="text-xs text-red-600/80 truncate block">
                      Documento oficial firmado con detalle de equipos y partidas
                    </span>
                  </div>
                </button>

                {/* Acción 2: Facturación / Conexión directa */}
                {!isVisualizador && !isTecnicoMode && (modoActivo === 'todos' || modoActivo === 'facturacion') && (
                  <button
                    type="button"
                    onClick={() => {
                      const alb = accionesModalItem;
                      setAccionesModalItem(null);
                      handleOpenCrearFactura(alb);
                    }}
                    className={`w-full flex items-center gap-3.5 p-3 rounded-2xl border transition-all text-left cursor-pointer group hover:shadow-xs ${
                      accionesModalItem.facturado
                        ? 'border-emerald-200 bg-emerald-50/50 hover:bg-emerald-50 text-emerald-950'
                        : 'border-blue-200 bg-blue-50/40 hover:bg-blue-50 text-blue-950'
                    }`}
                  >
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform font-bold ${
                      accionesModalItem.facturado ? 'bg-emerald-100 text-emerald-700' : 'bg-blue-100 text-blue-700'
                    }`}>
                      <svg className="w-5 h-5 inline-block" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                        <polyline points="14 2 14 8 20 8" />
                        <text x="12" y="19" textAnchor="middle" fill="currentColor" stroke="none" fontSize="11.5" fontWeight="900" fontFamily="system-ui, -apple-system, sans-serif">F</text>
                      </svg>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold">
                          {accionesModalItem.facturado ? 'Ver / Gestionar Factura' : 'Crear Factura desde este Albarán'}
                        </span>
                        <span className={`text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-md ${
                          accionesModalItem.facturado ? 'bg-emerald-200 text-emerald-900' : 'bg-blue-200 text-blue-900'
                        }`}>
                          {accionesModalItem.facturado ? 'Facturado' : 'Pendiente'}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 truncate">
                        {accionesModalItem.facturado ? 'Albarán ya facturado. Clic para ver o emitir factura.' : 'Emite la factura oficial precargando datos y partidas del albarán'}
                      </div>
                    </div>
                  </button>
                )}

                {/* Acción 3: Editar Albarán */}
                {!isVisualizador && (
                  <button
                    type="button"
                    onClick={() => {
                      const alb = accionesModalItem;
                      setAccionesModalItem(null);
                      handleEditAlbaran(alb);
                    }}
                    className="w-full flex items-center gap-3.5 p-3 rounded-2xl border border-slate-200 hover:bg-slate-50 text-slate-800 transition-all text-left cursor-pointer group hover:shadow-xs"
                  >
                    <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                      <Edit className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <span className="text-sm font-semibold text-slate-800 block">
                        Editar Albarán
                      </span>
                      <span className="text-xs text-slate-500 truncate block">
                        Modificar partidas, conceptos, cliente o firmas
                      </span>
                    </div>
                  </button>
                )}

                {/* Acción 4: Duplicar Albarán */}
                {!isVisualizador && !isTecnicoMode && (
                  <button
                    type="button"
                    onClick={() => {
                      const alb = accionesModalItem;
                      setAccionesModalItem(null);
                      handleDuplicateAlbaran(alb);
                    }}
                    className="w-full flex items-center gap-3.5 p-3 rounded-2xl border border-violet-200/80 bg-violet-50/40 hover:bg-violet-50 text-violet-950 transition-all text-left cursor-pointer group hover:shadow-xs"
                  >
                    <div className="w-10 h-10 rounded-xl bg-violet-100 text-violet-700 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                      <Copy className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <span className="text-sm font-semibold text-violet-950 block">
                        Duplicar Albarán
                      </span>
                      <span className="text-xs text-violet-600/80 truncate block">
                        Crear una copia con un nuevo número correlativo
                      </span>
                    </div>
                  </button>
                )}

                {/* Acción 5: Eliminar Albarán */}
                {!isVisualizador && !isTecnicoMode && (
                  <button
                    type="button"
                    onClick={() => {
                      const alb = accionesModalItem;
                      setAccionesModalItem(null);
                      handleDeleteAlbaran((alb as any)._docId || alb.id);
                    }}
                    className="w-full flex items-center gap-3.5 p-3 rounded-2xl border border-red-200/80 bg-red-50/40 hover:bg-red-50 text-red-700 transition-all text-left cursor-pointer group hover:shadow-xs"
                  >
                    <div className="w-10 h-10 rounded-xl bg-red-100 text-red-600 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                      <Trash2 className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <span className="text-sm font-semibold text-red-700 block">
                        Eliminar Albarán
                      </span>
                      <span className="text-xs text-red-500/80 truncate block">
                        Mover a la papelera y borrar registros
                      </span>
                    </div>
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Modal de Vista Previa del PDF del Albarán */}
        {previewPdfModal && (
          <div
            onClick={cerrarPreviewPdf}
            className="fixed inset-0 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 z-[310] animate-in fade-in duration-150"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-2xl w-full max-w-5xl h-[90vh] shadow-2xl border border-slate-200 flex flex-col overflow-hidden animate-in zoom-in-95 duration-150"
            >
              <div className="px-4 sm:px-6 py-3.5 bg-slate-900 text-white flex items-center justify-between gap-3 shrink-0">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Eye className="w-4 h-4 text-indigo-400 shrink-0" />
                    <h3 className="text-sm sm:text-base font-bold truncate">
                      Vista Previa — Albarán {previewPdfModal.albaran.id}
                    </h3>
                  </div>
                  <p className="text-[11px] text-slate-300 truncate mt-0.5">
                    {clientes.find(c => c.id === previewPdfModal.albaran.clienteId)?.nombre || previewPdfModal.albaran.clienteNombreLibre || 'Cliente'}
                    {(centros.find(c => c._docId === previewPdfModal.albaran.centroId || c.id === previewPdfModal.albaran.centroId)?.nombre || previewPdfModal.albaran.centroNombreLibre)
                      ? ` · ${centros.find(c => c._docId === previewPdfModal.albaran.centroId || c.id === previewPdfModal.albaran.centroId)?.nombre || previewPdfModal.albaran.centroNombreLibre}`
                      : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <a
                    href={previewPdfModal.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="lg:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-colors"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Abrir PDF</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => handleDescargarAlbaranPDF(previewPdfModal.albaran)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition-colors cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Descargar PDF</span>
                    <span className="sm:hidden">PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={cerrarPreviewPdf}
                    className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                    title="Cerrar vista previa"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>
              {/* Escritorio: visor PDF nativo en iframe */}
              <iframe
                src={previewPdfModal.url}
                title={`Vista previa albarán ${previewPdfModal.albaran.id}`}
                className="hidden lg:block w-full flex-1 border-0 bg-slate-100"
              />
              {/* Móvil y Tablet: vista previa HTML completa del documento (Android/iOS no renderizan blob PDF en iframe) */}
              <div className="lg:hidden flex-1 overflow-y-auto bg-slate-100 p-3 sm:p-5">
                {(() => {
                  const albPrev = previewPdfModal.albaran;
                  const empPrev = previewPdfModal.empresa;
                  const itemsPrev = albPrev.items || [];
                  const baseImp = itemsPrev.reduce((acc, it) => acc + (Number(it.subtotal) || ((Number(it.cantidad) || 0) * (Number(it.precioUnidad) || 0) * (1 - (Number(it.descuento) || 0) / 100))), 0);
                  const ivaImp = baseImp * 0.21;
                  const totalImp = baseImp + ivaImp;
                  return (
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-6 space-y-5 max-w-2xl mx-auto">
                      {/* Cabecera Empresa + Albarán */}
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-slate-100 pb-4">
                        <div className="flex items-start gap-3">
                          {empPrev?.logoUrl && (
                            <img src={empPrev.logoUrl} alt={empPrev.nombre} className="h-12 w-auto max-w-[110px] object-contain rounded border border-slate-100 p-1 bg-white shrink-0" />
                          )}
                          <div className="text-xs text-slate-600 space-y-0.5">
                            <p className="font-black text-sm text-slate-900">{empPrev?.nombre || 'Empresa mantenedora'}</p>
                            {empPrev?.cif && <p>CIF: {empPrev.cif}</p>}
                            {empPrev?.direccion && <p>{empPrev.direccion}</p>}
                            {empPrev?.telefono && <p>Tel: {empPrev.telefono}</p>}
                          </div>
                        </div>
                        <div className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs space-y-0.5">
                          <p className="font-black text-slate-900 text-sm">ALBARÁN {albPrev.numeroMantenimiento || albPrev.id}</p>
                          <p className="text-slate-600">Fecha: <span className="font-semibold text-slate-800">{new Date(albPrev.fechaCreacion).toLocaleDateString()}</span></p>
                          {albPrev.numeroPedido && (
                            <p className="text-slate-600">Nº Pedido: <span className="font-semibold text-slate-800">{albPrev.numeroPedido}</span></p>
                          )}
                          {albPrev.titulo && (
                            <p className="text-slate-600">Trabajo: <span className="font-semibold text-slate-800">{albPrev.titulo}</span></p>
                          )}
                        </div>
                      </div>

                      {/* Cliente y Centro */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-slate-50/70 rounded-xl p-3 border border-slate-200/70">
                        <div>
                          <span className="text-[10px] font-bold uppercase text-slate-400 block">Cliente</span>
                          <span className="font-bold text-slate-900">{previewPdfModal.clienteNombre || 'Cliente'}</span>
                        </div>
                        <div>
                          <span className="text-[10px] font-bold uppercase text-slate-400 block">Centro / Instalación</span>
                          <span className="font-bold text-slate-900">{previewPdfModal.centroNombre || '—'}</span>
                        </div>
                        {previewPdfModal.tecnicoNombre && (
                          <div className="sm:col-span-2">
                            <span className="text-[10px] font-bold uppercase text-slate-400 block">Técnico</span>
                            <span className="font-semibold text-slate-800">{previewPdfModal.tecnicoNombre}</span>
                          </div>
                        )}
                      </div>

                      {/* Líneas */}
                      <div className="overflow-x-auto border border-slate-200 rounded-xl">
                        <table className="w-full text-xs">
                          <thead className="bg-slate-100 text-[10px] uppercase font-bold text-slate-600">
                            <tr>
                              <th className="px-2.5 py-2 text-center">Cant.</th>
                              <th className="px-2.5 py-2 text-left">Concepto / Descripción</th>
                              {!previewPdfModal.esSinVal && <th className="px-2.5 py-2 text-right">Importe</th>}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {itemsPrev.length === 0 ? (
                              <tr>
                                <td colSpan={previewPdfModal.esSinVal ? 2 : 3} className="px-3 py-4 text-center text-slate-400">
                                  Sin líneas registradas
                                </td>
                              </tr>
                            ) : (
                              itemsPrev.map((it, idx) => {
                                const cant = Number(it.cantidad) || 0;
                                const precio = Number(it.precioUnidad) || 0;
                                const dto = Number(it.descuento) || 0;
                                const sub = Number(it.subtotal) || (cant * precio * (1 - dto / 100));
                                return (
                                  <tr key={idx}>
                                    <td className="px-2.5 py-2 text-center font-bold text-slate-800 align-top">{cant}</td>
                                    <td className="px-2.5 py-2 text-slate-800">
                                      <p className="font-bold">{it.concepto || '—'}</p>
                                      {it.descripcion && <p className="text-slate-500 text-[11px] mt-0.5">{it.descripcion}</p>}
                                      {!previewPdfModal.esSinVal && (precio > 0 || dto > 0) && (
                                        <p className="text-[10px] text-slate-400 mt-0.5">
                                          P.Unit: {formatMoneda(precio)}{dto > 0 ? ` · Dto: ${dto}%` : ''}
                                        </p>
                                      )}
                                    </td>
                                    {!previewPdfModal.esSinVal && (
                                      <td className="px-2.5 py-2 text-right font-bold text-slate-900 align-top whitespace-nowrap">
                                        {formatMoneda(sub)}
                                      </td>
                                    )}
                                  </tr>
                                );
                              })
                            )}
                          </tbody>
                        </table>
                      </div>

                      {/* Totales */}
                      {!previewPdfModal.esSinVal && (
                        <div className="flex justify-end">
                          <div className="w-full sm:w-64 bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs space-y-1">
                            <div className="flex justify-between text-slate-600">
                              <span>Base Imponible:</span>
                              <span className="font-semibold">{formatMoneda(baseImp)}</span>
                            </div>
                            <div className="flex justify-between text-slate-600">
                              <span>IVA (21%):</span>
                              <span className="font-semibold">{formatMoneda(ivaImp)}</span>
                            </div>
                            <div className="flex justify-between text-slate-950 font-black text-sm border-t border-slate-200 pt-1.5">
                              <span>TOTAL:</span>
                              <span>{formatMoneda(totalImp)}</span>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Firmas */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100">
                        <div className="border border-slate-200 rounded-xl p-2.5 text-center bg-slate-50/40">
                          <span className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
                            Firma Cliente{albPrev.nombreFirmante ? ` (${albPrev.nombreFirmante})` : ''}
                          </span>
                          {isFirmaValida(albPrev.firmaCliente) ? (
                            <img src={albPrev.firmaCliente} alt="Firma Cliente" className="h-20 mx-auto object-contain" />
                          ) : (
                            <p className="text-[11px] text-slate-400 py-6">Sin firma</p>
                          )}
                        </div>
                        <div className="border border-slate-200 rounded-xl p-2.5 text-center bg-slate-50/40">
                          <span className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Firma Técnico</span>
                          {isFirmaValida(albPrev.firmaTecnico) ? (
                            <img src={albPrev.firmaTecnico} alt="Firma Técnico" className="h-20 mx-auto object-contain" />
                          ) : (
                            <p className="text-[11px] text-slate-400 py-6">Sin firma</p>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>
          </div>
        )}

        {filtered.length > 0 && (
          <div className="mt-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-zinc-600 bg-white px-5 py-3.5 rounded-2xl border border-zinc-200/80 shadow-xs">
            <div className="font-bold text-zinc-800 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-red-500 shrink-0"></span>
              {limiteAlbaranes === 'todos' ? (
                <span>Mostrando todos los albaranes ({filtered.length} en total)</span>
              ) : (
                <span>
                  Mostrando los {Math.min(Number(limiteAlbaranes), filtered.length)} últimos albaranes
                  {filtered.length > Number(limiteAlbaranes) && (
                    <span className="text-zinc-400 font-normal ml-1">
                      (de {filtered.length} albaranes en total)
                    </span>
                  )}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2.5">
              <span className="text-zinc-500 font-semibold uppercase text-[11px] tracking-wider">Mostrar:</span>
              <select
                value={limiteAlbaranes}
                onChange={(e) => setLimiteAlbaranes(e.target.value === 'todos' ? 'todos' : Number(e.target.value))}
                className="bg-zinc-50 hover:bg-zinc-100 border border-zinc-200 text-zinc-800 text-xs font-bold rounded-xl px-3.5 py-1.5 outline-none focus:border-red-500 focus:bg-white cursor-pointer transition-colors shadow-2xs"
              >
                <option value={10}>10</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
                <option value={200}>200</option>
                <option value={500}>500</option>
                <option value="todos">Mostrar todos</option>
              </select>
            </div>
          </div>
        )}

        {isConfirmModalOpen && albaranIdToDelete && (
          <ConfirmationModal isOpen={isConfirmModalOpen} onClose={() => setIsConfirmModalOpen(false)} onConfirm={confirmDeleteAlbaran} title="Confirmar Eliminación" message="ATENCIÓN SE PROCEDE A BORRAR EL ELEMENTO Y SUS REGISTROS ¿ CONFIRMA SU PETICIÓN ?" confirmText="Sí, eliminar" cancelText="No, cancelar" />
        )}
      </div>
    );
  }

  const selectedEmpresa = empresas.find(e => e._docId === form.empresaId || e.id === form.empresaId); // Removed type assertion
  const selectedCliente = clientes.find(c => c.id === form.clienteId || (c as any)._docId === form.clienteId); // Removed type assertion
  const selectedCentro = centros.find(c => c._docId === form.centroId || c.id === form.centroId); // Removed type assertion
  const filteredCentros = centros.filter(c => c.clienteId === form.clienteId || (selectedCliente && (c.clienteId === selectedCliente.id || c.clienteId === (selectedCliente as any)._docId)));

  return (
    <div className="min-h-screen bg-zinc-50 p-4 md:p-8">
      <div className="max-w-5xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <button
            type="button"
            onClick={() => {
              if (onEmbeddedCancel) {
                onEmbeddedCancel();
              } else {
                setView('list');
                setEditingId(null);
              }
            }}
            className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700 hover:text-black transition-colors cursor-pointer"
          >
            <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-blue-600 text-white flex items-center justify-center shadow-xs shrink-0">
              <ArrowLeft className="w-4 h-4 stroke-[2.75]" />
            </span>
            <span>{onEmbeddedCancel ? 'Volver al parte' : 'Volver al registro'}</span>
          </button>
        </div>

        <div className="bg-white rounded-[2.5rem] shadow-xl border border-zinc-200 overflow-hidden">
          <div className="p-8 md:p-12">
            <form onSubmit={handleSaveForm} className="space-y-10">
              
              {/* Header con Empresa y Logo */}
              <div className="flex flex-col md:flex-row gap-8 items-start justify-between border-b border-zinc-100 pb-10">
                <div className="flex-1 space-y-4 w-full">
                  <label className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Empresa Mantenedora *</label>
                  <select 
                    required
                    value={form.empresaId}
                    onChange={e => setForm({...form, empresaId: e.target.value})}
                    className="w-full px-5 py-4 bg-zinc-50 border border-zinc-200 rounded-3xl outline-none focus:ring-2 focus:ring-violet-500/20"
                  >
                    <option value="">Selecciona Empresa...</option>
                    {empresas.map(emp => <option key={emp._docId} value={emp._docId}>{emp.nombre}</option>)}
                  </select>
                  {selectedEmpresa && (
                    <div className="p-4 bg-violet-50/50 rounded-3xl border border-violet-100 text-sm text-zinc-600 animate-in fade-in slide-in-from-top-2">
                      <p className="font-bold text-violet-900">{selectedEmpresa.nombre}</p>
                      <p>{selectedEmpresa.direccion}, {selectedEmpresa.localidad}</p>
                      <p>CIF: {selectedEmpresa.cif}</p>
                    </div>
                  )}
                </div>
                <div className="w-full md:w-48 h-32 bg-zinc-50 rounded-3xl border-2 border-dashed border-zinc-200 flex items-center justify-center overflow-hidden p-4">
                  {selectedEmpresa?.logoUrl ? (
                    <img src={selectedEmpresa.logoUrl} alt="Logo" className="max-w-full max-h-full object-contain" />
                  ) : (
                    <Building2 className="w-10 h-10 text-zinc-300" />
                  )}
                </div>
              </div>

              {/* Vinculación y Datos */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="space-y-6">
                  <div className="space-y-2 relative">
                    <label className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Cliente *</label>
                    <div className="relative">
                      <input
                        type="text"
                        placeholder="Escribe para buscar o añade uno nuevo..."
                        value={showClienteDropdown ? clienteSearchTerm : (form.clienteNombreLibre || selectedCliente?.nombre || clientes.find(c => c.id === form.clienteId)?.nombre || '')}
                        onFocus={() => {
                          setShowClienteDropdown(true);
                          setClienteSearchTerm(form.clienteNombreLibre || selectedCliente?.nombre || clientes.find(c => c.id === form.clienteId)?.nombre || '');
                        }}
                        onChange={(e) => {
                          setClienteSearchTerm(e.target.value);
                          setShowClienteDropdown(true);
                        }}
                        onBlur={() => {
                          // Cuando pierde foco sin haber seleccionado de la lista,
                          // guardar el texto escrito como clienteNombreLibre (texto libre)
                          setTimeout(() => {
                            if (showClienteDropdown) {
                              const match = clientes.find(c => c.nombre.toLowerCase() === clienteSearchTerm.trim().toLowerCase());
                              if (match) {
                                setForm({ ...form, clienteId: match.id, centroId: '', clienteNombreLibre: '', centroNombreLibre: '' });
                              } else if (clienteSearchTerm.trim()) {
                                setForm({ ...form, clienteId: '', centroId: '', clienteNombreLibre: clienteSearchTerm.trim() });
                              }
                              setShowClienteDropdown(false);
                            }
                          }, 150);
                        }}
                        className="w-full px-5 py-3.5 bg-zinc-50 border border-zinc-200 rounded-3xl outline-none focus:ring-2 focus:ring-violet-500/20"
                      />
                      {showClienteDropdown && clienteSearchTerm && (
                        <div className="absolute z-50 w-full mt-1 bg-white border border-zinc-200 rounded-xl shadow-xl max-h-60 overflow-y-auto">
                          {clientes.filter(c => c.nombre.toLowerCase().includes(clienteSearchTerm.toLowerCase())).map(cli => (
                            <div 
                              key={cli.id} 
                              className="px-4 py-3 hover:bg-zinc-50 cursor-pointer text-sm font-medium border-b border-zinc-50 last:border-0"
                              onMouseDown={() => {
                                setForm({ ...form, clienteId: cli.id, centroId: '', clienteNombreLibre: '', centroNombreLibre: '' });
                                setShowClienteDropdown(false);
                              }}
                            >
                              {cli.nombre}
                            </div>
                          ))}
                          {clientes.filter(c => c.nombre.toLowerCase().includes(clienteSearchTerm.toLowerCase())).length === 0 && (
                            <div
                              className="px-4 py-3 text-sm text-violet-600 font-medium cursor-pointer hover:bg-violet-50 border-b border-zinc-50"
                              onMouseDown={() => {
                                setForm({ ...form, clienteId: '', centroId: '', clienteNombreLibre: clienteSearchTerm.trim(), centroNombreLibre: '' });
                                setShowClienteDropdown(false);
                              }}
                            >
                              ✎ Usar "<span className="font-bold">{clienteSearchTerm.trim()}</span>" como cliente puntual
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                    {showClienteDropdown && (
                      <div className="fixed inset-0 z-40" onClick={() => setShowClienteDropdown(false)} />
                    )}
                    {form.clienteNombreLibre && (
                      <p className="text-[11px] text-amber-600 font-semibold ml-1">⚠ Cliente puntual — no guardado en la base de datos</p>
                    )}
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Centro de Trabajo</label>
                    {form.clienteId ? (
                      // Cliente de BD: mostrar select filtrado por clienteId
                      <select 
                        value={selectedCentro ? (selectedCentro._docId || selectedCentro.id) : (form.centroId || '')}
                        onChange={e => setForm({...form, centroId: e.target.value})}
                        className="w-full px-5 py-3.5 bg-zinc-50 border border-zinc-200 rounded-3xl outline-none"
                      >
                        <option value="">Sin centro (Usar datos cliente)</option>
                        {filteredCentros.map(cen => <option key={cen._docId || cen.id} value={cen._docId || cen.id}>{cen.nombre}</option>)}
                      </select>
                    ) : (
                      // Cliente libre: campo de texto libre para el centro
                      <input
                        type="text"
                        placeholder="Escribe el centro de trabajo (opcional)..."
                        value={form.centroNombreLibre || ''}
                        onChange={e => setForm({ ...form, centroNombreLibre: e.target.value })}
                        className="w-full px-5 py-3.5 bg-zinc-50 border border-zinc-200 rounded-3xl outline-none focus:ring-2 focus:ring-violet-500/20"
                      />
                    )}
                  </div>
                </div>

                <div className="p-6 bg-zinc-50 rounded-[2rem] border border-zinc-100 space-y-3">
                  <div className="flex items-center gap-2 text-violet-600 mb-2">
                    <MapPin className="w-4 h-4" />
                    <span className="text-xs font-bold uppercase">Datos de Ubicación</span>
                  </div>
                  {form.clienteId ? (
                    <div className="text-sm space-y-1">
                      <p className="font-bold text-zinc-900">{selectedCentro?.nombre || selectedCliente?.nombre}</p>
                      <p>{selectedCentro?.direccion || selectedCliente?.direccion}</p>
                      <p>{selectedCentro?.poblacion || selectedCliente?.poblacion} ({selectedCentro?.provincia || selectedCliente?.provincia})</p>
                      <p>Tel: {selectedCentro?.telefono || selectedCliente?.telefono}</p>
                    </div>
                  ) : form.clienteNombreLibre ? (
                    <div className="text-sm space-y-1">
                      <p className="font-bold text-zinc-900">{form.centroNombreLibre || form.clienteNombreLibre}</p>
                      {form.centroNombreLibre && <p className="text-zinc-500">{form.clienteNombreLibre}</p>}
                      <p className="text-amber-600 text-[11px] font-semibold">Cliente puntual (no guardado en BD)</p>
                    </div>
                  ) : (
                    <p className="text-sm text-zinc-400 italic">Selecciona un cliente o escribe uno nuevo.</p>
                  )}

                </div>
              </div>

              {/* Número Documento, Fecha y Título */}
              <div className="flex flex-col md:flex-row gap-6">
                <div className="flex-1 max-w-xs space-y-2">
                  <label className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Número de Albarán *</label>
                  <input 
                    required
                    type="text"
                    value={form.id}
                    readOnly
                    className="w-full px-5 py-3.5 bg-black text-white font-mono font-bold rounded-3xl outline-none border border-zinc-800"
                  />
                </div>

                <div className="flex-1 max-w-xs space-y-2">
                  <label className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Fecha *</label>
                  <input 
                    required
                    type="date"
                    value={getFormattedDate(form.fechaCreacion)}
                    onChange={e => {
                      const selectedDate = e.target.value;
                      if (selectedDate) {
                        const [year, month, day] = selectedDate.split('-').map(Number);
                        const newDate = form.fechaCreacion ? new Date(form.fechaCreacion) : new Date();
                        newDate.setFullYear(year);
                        newDate.setMonth(month - 1);
                        newDate.setDate(day);
                        setForm({...form, fechaCreacion: newDate.toISOString()});
                      }
                    }}
                    className="w-full px-5 py-3.5 bg-zinc-50 border border-zinc-200 rounded-3xl outline-none focus:ring-2 focus:ring-violet-500/20 transition-all font-bold text-sm text-zinc-900"
                  />
                </div>
                
                <div className="flex-1 max-w-xs space-y-2">
                  <label className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Número de Pedido</label>
                  <input 
                    type="text"
                    value={form.numeroPedido || ''}
                    onChange={e => setForm({...form, numeroPedido: e.target.value.toUpperCase()})}
                    placeholder="OPCIONAL"
                    className="w-full px-5 py-3.5 bg-zinc-50 border border-zinc-200 rounded-3xl outline-none focus:ring-2 focus:ring-violet-500/20 transition-all font-bold text-sm"
                  />
                </div>

                <div className="flex-1 max-w-xs space-y-2">
                  <label className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Título</label>
                  <input 
                    type="text"
                    value={form.titulo || ''}
                    onChange={e => setForm({...form, titulo: e.target.value})}
                    placeholder="Ej: Revisión anual centro comercial"
                    className="w-full px-5 py-3.5 bg-zinc-50 border border-zinc-200 rounded-3xl outline-none focus:ring-2 focus:ring-violet-500/20 transition-all font-bold text-sm"
                  />
                </div>
              </div>

              {/* Tabla de Items */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Líneas del Albarán</label>
                  <button type="button" onClick={addItem} className="hidden md:flex text-xs font-bold text-violet-600 hover:underline items-center gap-1">
                    <Plus className="w-3 h-3" /> Añadir línea
                  </button>
                </div>
                
                {/* Vista Escritorio */}
                <div className="overflow-x-auto hidden md:block">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-zinc-900 text-white text-[10px] uppercase font-bold">
                        <th className="px-2 py-3 text-center rounded-l-xl w-14" title="Posición y orden">Orden</th>
                        <th className="px-4 py-3 text-left w-20">Cant.</th>
                        <th className="px-4 py-3 text-left w-48">Concepto</th>
                        <th className="px-4 py-3 text-left">Descripción</th>
                        <th className="px-4 py-3 text-right w-28">P. Unidad</th>
                        <th className="px-3 py-3 text-right w-20">Dto. %</th>
                        <th className="px-4 py-3 text-right w-28">Subtotal</th>
                        <th className="px-2 py-3 rounded-r-xl w-10"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100">
                      {form.items.map((item, index) => (
                        <tr
                          key={index}
                          draggable
                          onDragStart={() => handleDragStart(index)}
                          onDragOver={(e) => handleDragOver(e, index)}
                          onDrop={() => handleDrop(index)}
                          onDragEnd={handleDragEnd}
                          className={`group transition-colors ${
                            draggedLineIndex === index
                              ? 'opacity-40 bg-violet-100'
                              : dragOverLineIndex === index
                              ? 'border-t-2 border-violet-500 bg-violet-50'
                              : 'hover:bg-zinc-50'
                          }`}
                        >
                          <td className="p-2 text-center">
                            <div className="flex items-center justify-center gap-0.5">
                              <div
                                className="cursor-grab active:cursor-grabbing p-1 text-zinc-400 hover:text-zinc-700 rounded transition-colors"
                                title="Arrastra para mover la línea hacia arriba o hacia abajo"
                              >
                                <GripVertical className="w-3.5 h-3.5" />
                              </div>
                              <div className="flex flex-col items-center">
                                <button
                                  type="button"
                                  disabled={index === 0}
                                  onClick={() => handleMoverLinea(index, 'up')}
                                  className="p-0.5 text-zinc-400 hover:text-violet-700 disabled:opacity-20 transition-colors cursor-pointer disabled:cursor-not-allowed"
                                  title="Subir línea"
                                >
                                  <ChevronUp className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  disabled={index === form.items.length - 1}
                                  onClick={() => handleMoverLinea(index, 'down')}
                                  className="p-0.5 text-zinc-400 hover:text-violet-700 disabled:opacity-20 transition-colors cursor-pointer disabled:cursor-not-allowed"
                                  title="Bajar línea"
                                >
                                  <ChevronDown className="w-3 h-3" />
                                </button>
                              </div>
                            </div>
                          </td>
                          <td className="p-2"><input type="number" min="1" value={item.cantidad} onChange={e => updateItem(index, 'cantidad', parseInt(e.target.value))} className="w-full bg-transparent border-b border-transparent group-hover:border-zinc-200 outline-none p-1" /></td>
                          <td className="p-2">
                            <select value={item.concepto} onChange={e => updateItem(index, 'concepto', e.target.value)} className="w-full bg-transparent border-b border-transparent group-hover:border-zinc-200 outline-none p-1">
                              <option value="">Seleccionar concepto...</option>
                              {item.concepto && !trabajosConfig.some(tc => tc.opciones.includes(item.concepto)) && !['Nuevo', 'Revisión', 'Reparación', 'Instalación', 'Suministro', 'Visita técnica', '*Desplazamientos'].includes(item.concepto) && (
                                <option value={item.concepto}>{item.concepto}</option>
                              )}
                              {trabajosConfig.length > 0 ? (
                                trabajosConfig.map(tc => (
                                  <optgroup key={tc.id} label={tc.id}>
                                    {tc.opciones.map(opt => <option key={`${tc.id}-${opt}`} value={opt}>{opt}</option>)}
                                  </optgroup>
                                ))
                              ) : (
                                ['Nuevo', 'Revisión', 'Reparación', 'Instalación', 'Suministro', 'Visita técnica', '*Desplazamientos'].map(opt => <option key={opt} value={opt}>{opt}</option>)
                              )}
                            </select>
                          </td>
                          <td className="p-2 relative">
                            <div className="flex items-center gap-1">
                              <input type="text" value={item.descripcion} onChange={e => updateItem(index, 'descripcion', e.target.value)} className="w-full bg-transparent border-b border-transparent group-hover:border-zinc-200 outline-none p-1" placeholder="Detalle del trabajo..." />
                              <button type="button" onClick={() => setEditingDescriptionIndex(index)} className="p-1.5 text-zinc-400 hover:text-violet-600 hover:bg-violet-50 rounded-xl transition-colors" title="Ampliar descripción">
                                <Maximize2 className="w-3 h-3" />
                              </button>
                            </div>
                          </td>
                          <td className="p-2"><input type="number" step="0.01" value={item.precioUnidad} onChange={e => updateItem(index, 'precioUnidad', parseFloat(e.target.value))} className="w-full text-right bg-transparent border-b border-transparent group-hover:border-zinc-200 outline-none p-1" /></td>
                          <td className="p-2">
                            <input
                              type="number"
                              step="0.5"
                              min="0"
                              max="100"
                              value={item.descuento === 0 ? '' : (item.descuento ?? '')}
                              onChange={e => updateItem(index, 'descuento', parseFloat(e.target.value) || 0)}
                              placeholder="0"
                              className="w-full text-right bg-transparent border-b border-transparent group-hover:border-zinc-200 outline-none p-1 font-semibold"
                            />
                          </td>
                          <td className="px-4 py-2 text-right font-bold text-zinc-900">{formatMoneda(item.subtotal)}</td>
                          <td className="p-2"><button type="button" onClick={() => removeItem(index)} className="p-1 text-zinc-300 hover:text-red-500 transition-colors"><Trash className="w-4 h-4" /></button></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Vista Móvil */}
                <div className="grid grid-cols-1 gap-3 md:hidden">
                  {form.items.map((item, index) => (
                    <div
                      key={index}
                      draggable
                      onDragStart={() => handleDragStart(index)}
                      onDragOver={(e) => handleDragOver(e, index)}
                      onDrop={() => handleDrop(index)}
                      onDragEnd={handleDragEnd}
                      className={`bg-white p-4 rounded-xl border border-zinc-200 shadow-sm flex flex-col gap-2 relative transition-colors ${
                        draggedLineIndex === index
                          ? 'opacity-40 bg-violet-100'
                          : dragOverLineIndex === index
                          ? 'border-t-2 border-violet-500 bg-violet-50'
                          : ''
                      }`}
                    >
                      <div className="flex justify-between items-start">
                        <div className="flex items-start gap-2.5 pr-2">
                          {/* Controles de orden / arrastre en móvil */}
                          <div className="flex items-center gap-0.5 pt-0.5 shrink-0 bg-zinc-50 px-1 py-0.5 rounded-lg border border-zinc-200/60">
                            <div
                              className="cursor-grab active:cursor-grabbing p-1 text-zinc-400 hover:text-zinc-700 rounded"
                              title="Arrastra para mover"
                            >
                              <GripVertical className="w-4 h-4" />
                            </div>
                            <div className="flex flex-col items-center">
                              <button
                                type="button"
                                disabled={index === 0}
                                onClick={() => handleMoverLinea(index, 'up')}
                                className="p-0.5 text-zinc-400 hover:text-violet-700 disabled:opacity-20 transition-colors cursor-pointer disabled:cursor-not-allowed"
                                title="Subir línea"
                              >
                                <ChevronUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={index === form.items.length - 1}
                                onClick={() => handleMoverLinea(index, 'down')}
                                className="p-0.5 text-zinc-400 hover:text-violet-700 disabled:opacity-20 transition-colors cursor-pointer disabled:cursor-not-allowed"
                                title="Bajar línea"
                              >
                                <ChevronDown className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                          <div>
                            <span className="text-[10px] font-bold text-white bg-violet-600 px-2 py-0.5 rounded-md uppercase tracking-wider">{item.concepto || 'Sin concepto'}</span>
                            <p className="text-sm font-bold text-zinc-900 mt-1.5 leading-snug">{item.descripcion || <span className="text-zinc-400 font-normal italic">Sin descripción</span>}</p>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-sm font-bold text-zinc-900">{formatMoneda(item.subtotal)}</p>
                          <p className="text-[11px] font-medium text-zinc-500 mt-0.5">
                            {item.cantidad} x {formatMoneda(item.precioUnidad)}
                            {Number(item.descuento) > 0 ? ` (Dto. ${item.descuento}%)` : ''}
                          </p>
                        </div>
                      </div>
                      <div className="flex justify-end gap-2 mt-2 pt-3 border-t border-zinc-100">
                        <button type="button" onClick={() => setEditingLineIndex(index)} className="px-3 py-1.5 text-zinc-600 hover:text-violet-700 bg-zinc-100 hover:bg-violet-100 rounded-xl transition-colors flex items-center gap-1.5 text-xs font-bold">
                          <Edit className="w-3.5 h-3.5" /> Editar
                        </button>
                        <button type="button" onClick={() => removeItem(index)} className="px-3 py-1.5 text-zinc-600 hover:text-red-600 bg-zinc-100 hover:bg-red-50 rounded-xl transition-colors flex items-center gap-1.5 text-xs font-bold">
                          <Trash className="w-3.5 h-3.5" /> Borrar
                        </button>
                      </div>
                    </div>
                  ))}
                  <button type="button" onClick={() => {
                    const nextIndex = form.items.length;
                    addItem();
                    setTimeout(() => setEditingLineIndex(nextIndex), 0);
                  }} className="w-full py-3.5 border-2 border-dashed border-zinc-300 text-zinc-500 rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-zinc-50 hover:text-violet-600 hover:border-violet-300 transition-colors mt-2">
                    <Plus className="w-4 h-4" /> Añadir Nueva Línea
                  </button>
                </div>
              </div>

              {/* Firmas */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-6 border-t border-zinc-100">
                <div className="space-y-3">
                  <label className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Firma del Cliente</label>
                  <div className="space-y-2">
                    <input type="text" value={form.nombreFirmante} onChange={e => setForm({...form, nombreFirmante: e.target.value})} placeholder="Nombre del receptor" className="w-full px-4 py-3 text-sm bg-zinc-50 border border-zinc-200 rounded-xl outline-none" />
                    <canvas ref={canvasClienteRef} width={600} height={200} className="w-full h-48 bg-zinc-50 border border-zinc-200 rounded-3xl touch-none shadow-inner" />
                    <div className="flex justify-between items-center px-1">
                      <button type="button" onClick={() => canvasClienteRef.current?.getContext('2d')?.clearRect(0,0,2000,2000)} className="text-[10px] text-zinc-400 underline p-1">Limpiar firma</button>
                      <button type="button" onClick={() => setSigningRole('cliente')} className="text-xs font-bold text-violet-600 bg-violet-50 hover:bg-violet-100 px-3 py-1.5 rounded-xl flex items-center gap-1 transition-colors"><Maximize2 className="w-3 h-3"/> Pantalla completa</button>
                    </div>
                  </div>
                </div>
                <div className="space-y-3">
                  <label className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Firma del Técnico</label>
                  <div className="space-y-2">
                    <select value={form.tecnicoId} onChange={e => setForm({...form, tecnicoId: e.target.value})} className="w-full px-4 py-3 text-sm bg-zinc-50 border border-zinc-200 rounded-xl outline-none">
                      <option value="">Selecciona Técnico...</option>
                      {tecnicos.map(t => <option key={t.id} value={t.id}>{t.nombre} {t.apellidos}</option>)}
                    </select>
                    <canvas ref={canvasTecnicoRef} width={600} height={200} className="w-full h-48 bg-zinc-50 border border-zinc-200 rounded-3xl touch-none shadow-inner" />
                    <div className="flex justify-between items-center px-1">
                      <button type="button" onClick={() => canvasTecnicoRef.current?.getContext('2d')?.clearRect(0,0,2000,2000)} className="text-[10px] text-zinc-400 underline p-1">Limpiar firma</button>
                      <button type="button" onClick={() => setSigningRole('tecnico')} className="text-xs font-bold text-violet-600 bg-violet-50 hover:bg-violet-100 px-3 py-1.5 rounded-xl flex items-center gap-1 transition-colors"><Maximize2 className="w-3 h-3"/> Pantalla completa</button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex justify-end pt-8">
                <button type="submit" className="flex items-center gap-2 bg-black text-white px-10 py-4 rounded-3xl font-bold hover:bg-zinc-800 transition-all shadow-lg active:scale-95 cursor-pointer">
                  <Save className="w-5 h-5" /> {onEmbeddedSubmitFinal ? 'Finalizar Revisión y Guardar Albarán' : (editingId ? 'Actualizar Albarán' : 'Generar y Guardar Albarán')}
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* Modal de Descripción Ampliada */}
        {editingDescriptionIndex !== null && (
          <div className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
             <div className="bg-white rounded-3xl w-full max-w-lg shadow-2xl flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
                <div className="px-5 py-4 border-b border-zinc-100 flex justify-between items-center bg-zinc-50">
                   <h3 className="font-bold text-zinc-800">Descripción del trabajo</h3>
                   <button onClick={() => setEditingDescriptionIndex(null)} className="p-1.5 hover:bg-zinc-200 rounded-xl transition-colors"><X className="w-5 h-5 text-zinc-500"/></button>
                </div>
                <div className="p-5">
                   <textarea
                     autoFocus
                     className="w-full h-48 p-4 bg-zinc-50 border border-zinc-200 rounded-xl resize-none outline-none focus:ring-2 focus:ring-violet-500/20 text-sm"
                     value={form.items[editingDescriptionIndex].descripcion}
                     onChange={e => updateItem(editingDescriptionIndex, 'descripcion', e.target.value)}
                     placeholder="Escribe la descripción detallada del trabajo realizado..."
                   />
                </div>
                <div className="px-5 py-4 border-t border-zinc-100 flex justify-end bg-zinc-50">
                   <button type="button" onClick={() => setEditingDescriptionIndex(null)} className="px-6 py-2.5 bg-black text-white rounded-xl font-bold text-sm hover:bg-zinc-800 transition-colors shadow-lg active:scale-95">Aceptar</button>
                </div>
             </div>
          </div>
        )}
      </div>

        {/* Modal de Firma en Pantalla Completa */}
        {signingRole !== null && (
          <div className="fixed inset-0 z-[110] bg-black/60 backdrop-blur-sm flex flex-col items-center justify-center p-2 sm:p-6">
            <div className="bg-white rounded-3xl w-full max-w-3xl shadow-2xl flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
              <div className="px-6 py-4 border-b border-zinc-100 flex justify-between items-center bg-zinc-50">
                <h3 className="font-bold text-zinc-800 text-lg">
                  {signingRole === 'cliente' ? 'Firma del Cliente' : 'Firma del Técnico'}
                </h3>
                <button type="button" onClick={() => setSigningRole(null)} className="p-2 hover:bg-zinc-200 rounded-xl transition-colors">
                  <X className="w-6 h-6 text-zinc-500" />
                </button>
              </div>
              
              <div className="p-4 sm:p-8 bg-zinc-100/50 flex-1 flex flex-col items-center justify-center min-h-[50vh]">
                <div className="w-full bg-white p-2 rounded-3xl shadow-sm border border-zinc-200">
                  <canvas 
                    ref={modalCanvasRef} 
                    width={800} 
                    height={400} 
                    className="w-full h-[40vh] sm:h-80 bg-white rounded-xl touch-none" 
                  />
                </div>
              </div>

              <div className="px-6 py-5 border-t border-zinc-100 flex justify-between items-center bg-white">
                <button 
                  type="button" 
                  onClick={() => modalCanvasRef.current?.getContext('2d')?.clearRect(0,0,2000,2000)} 
                  className="px-6 py-3 text-sm font-bold text-zinc-500 hover:text-zinc-800 hover:bg-zinc-100 rounded-xl transition-colors"
                >
                  Limpiar
                </button>
                <div className="flex gap-3">
                  <button 
                    type="button" 
                    onClick={() => setSigningRole(null)} 
                    className="px-6 py-3 text-sm font-bold text-zinc-600 bg-zinc-100 hover:bg-zinc-200 rounded-xl transition-colors"
                  >
                    Cancelar
                  </button>
                  <button 
                    type="button" 
                    onClick={() => {
                      const dataUrl = modalCanvasRef.current?.toDataURL('image/png');
                      const targetCanvas = signingRole === 'cliente' ? canvasClienteRef.current : canvasTecnicoRef.current;
                      if (dataUrl && targetCanvas) {
                        const img = new Image();
                        img.onload = () => {
                          const ctx = targetCanvas.getContext('2d');
                          ctx?.clearRect(0, 0, targetCanvas.width, targetCanvas.height);
                          ctx?.drawImage(img, 0, 0, targetCanvas.width, targetCanvas.height);
                        };
                        img.src = dataUrl;
                      }
                      setSigningRole(null);
                    }} 
                    className="px-8 py-3 text-sm font-bold text-white bg-black hover:bg-zinc-800 rounded-xl transition-all shadow-md active:scale-95"
                  >
                    Guardar Firma
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Modal de Edición de Línea */}
        {editingLineIndex !== null && form.items[editingLineIndex] && (
          <div className="fixed inset-0 z-[120] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
             <div className="bg-white rounded-3xl w-full max-w-lg shadow-2xl flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
                <div className="px-5 py-4 border-b border-zinc-100 flex justify-between items-center bg-zinc-50">
                   <h3 className="font-bold text-zinc-800">Detalles de la línea</h3>
                   <button onClick={() => setEditingLineIndex(null)} className="p-1.5 hover:bg-zinc-200 rounded-xl transition-colors"><X className="w-5 h-5 text-zinc-500"/></button>
                </div>
                <div className="p-5 space-y-4">
                   <div className="grid grid-cols-2 gap-4">
                     <div className="space-y-1.5">
                       <label className="text-xs font-bold text-zinc-500 uppercase">Cantidad</label>
                       <input type="number" min="1" value={form.items[editingLineIndex].cantidad} onChange={e => updateItem(editingLineIndex, 'cantidad', parseInt(e.target.value))} className="w-full px-3 py-2.5 bg-zinc-50 border border-zinc-200 rounded-xl outline-none focus:ring-2 focus:ring-violet-500/20" />
                     </div>
                     <div className="space-y-1.5">
                       <label className="text-xs font-bold text-zinc-500 uppercase">Concepto</label>
                       <select value={form.items[editingLineIndex].concepto} onChange={e => updateItem(editingLineIndex, 'concepto', e.target.value)} className="w-full px-3 py-2.5 bg-zinc-50 border border-zinc-200 rounded-xl outline-none focus:ring-2 focus:ring-violet-500/20 text-sm">
                          <option value="">Seleccionar...</option>
                          {form.items[editingLineIndex].concepto && !trabajosConfig.some(tc => tc.opciones.includes(form.items[editingLineIndex].concepto)) && !['Nuevo', 'Revisión', 'Reparación', 'Instalación', 'Suministro', 'Visita técnica', '*Desplazamientos'].includes(form.items[editingLineIndex].concepto) && (
                            <option value={form.items[editingLineIndex].concepto}>{form.items[editingLineIndex].concepto}</option>
                          )}
                          {trabajosConfig.length > 0 ? (
                            trabajosConfig.map(tc => (
                              <optgroup key={tc.id} label={tc.id}>
                                {tc.opciones.map(opt => <option key={`${tc.id}-${opt}`} value={opt}>{opt}</option>)}
                              </optgroup>
                            ))
                          ) : (
                            ['Nuevo', 'Revisión', 'Reparación', 'Instalación', 'Suministro', 'Visita técnica', '*Desplazamientos'].map(opt => <option key={opt} value={opt}>{opt}</option>)
                          )}
                        </select>
                     </div>
                   </div>
                   
                   <div className="space-y-1.5">
                     <label className="text-xs font-bold text-zinc-500 uppercase">Descripción</label>
                     <textarea
                       className="w-full h-28 p-3 bg-zinc-50 border border-zinc-200 rounded-xl resize-none outline-none focus:ring-2 focus:ring-violet-500/20 text-sm"
                       value={form.items[editingLineIndex].descripcion}
                       onChange={e => updateItem(editingLineIndex, 'descripcion', e.target.value)}
                       placeholder="Detalle del trabajo o materiales..."
                     />
                   </div>

                   <div className="grid grid-cols-3 gap-3">
                     <div className="space-y-1.5">
                       <label className="text-xs font-bold text-zinc-500 uppercase">P. Unidad</label>
                       <input
                          type="text"
                          inputMode="decimal"
                          value={precioUnidadInput}
                          onChange={e => {
                            let val = e.target.value;
                            val = val.replace(/[^0-9.,-]/g, '');
                            setPrecioUnidadInput(val);
                            
                            const parsedVal = parseFloat(val.replace(',', '.'));
                            if (!isNaN(parsedVal)) {
                              updateItem(editingLineIndex, 'precioUnidad', parsedVal);
                            } else {
                              updateItem(editingLineIndex, 'precioUnidad', 0);
                            }
                          }}
                          onBlur={() => {
                            const parsedVal = parseFloat(precioUnidadInput.replace(',', '.'));
                            if (!isNaN(parsedVal)) {
                              setPrecioUnidadInput(parsedVal.toString().replace('.', ','));
                            } else {
                              setPrecioUnidadInput('0');
                            }
                          }}
                          className="w-full px-3 py-2.5 bg-zinc-50 border border-zinc-200 rounded-xl outline-none focus:ring-2 focus:ring-violet-500/20 text-right font-bold text-xs"
                        />
                     </div>
                     <div className="space-y-1.5">
                       <label className="text-xs font-bold text-zinc-500 uppercase">Dto. %</label>
                       <input
                          type="number"
                          step="0.5"
                          min="0"
                          max="100"
                          value={form.items[editingLineIndex].descuento ?? 0}
                          onChange={e => updateItem(editingLineIndex, 'descuento', parseFloat(e.target.value) || 0)}
                          placeholder="0"
                          className="w-full px-3 py-2.5 bg-zinc-50 border border-zinc-200 rounded-xl outline-none focus:ring-2 focus:ring-violet-500/20 text-right font-bold text-xs"
                        />
                     </div>
                     <div className="space-y-1.5">
                       <label className="text-xs font-bold text-zinc-500 uppercase">Subtotal</label>
                       <div className="w-full px-3 py-2.5 bg-zinc-100 border border-zinc-200 rounded-xl text-right font-bold text-zinc-700 text-xs truncate">
                         {formatMoneda(form.items[editingLineIndex].subtotal)}
                       </div>
                     </div>
                   </div>
                </div>
                <div className="px-5 py-4 border-t border-zinc-100 flex justify-end bg-white">
                   <button type="button" onClick={() => setEditingLineIndex(null)} className="px-6 py-2.5 bg-black text-white rounded-xl font-bold text-sm hover:bg-zinc-800 transition-colors shadow-md active:scale-95">Guardar Línea</button>
                </div>
             </div>
          </div>
        )}

        {/* OVERLAY DE ENVÍO Y REGISTRO EN FIREBASE */}
        {isSending && (
          <div className="fixed inset-0 bg-black/75 backdrop-blur-md flex items-center justify-center p-4 z-[300] animate-in fade-in duration-200">
            <div className="bg-white rounded-3xl w-full max-w-sm p-6 shadow-2xl flex flex-col items-center text-center animate-in zoom-in-95 duration-200">
              {!sendCompleted ? (
                <>
                  <div className="w-16 h-16 bg-red-50 rounded-2xl flex items-center justify-center mb-4 relative overflow-hidden">
                    <div className="w-8 h-8 border-4 border-red-600 border-t-transparent rounded-full animate-spin"></div>
                  </div>
                  <h3 className="text-lg font-bold text-slate-800">Registrando albarán...</h3>
                  <p className="text-xs text-slate-500 mt-1 mb-5">Guardando firmas y registrando datos en Firebase</p>
                  
                  {/* Barra de progreso */}
                  <div className="w-full bg-slate-100 h-3 rounded-full overflow-hidden mb-2 p-0.5 border border-slate-200">
                    <div 
                      className="bg-gradient-to-r from-red-500 to-red-600 h-full rounded-full transition-all duration-300 shadow-sm"
                      style={{ width: `${sendProgress}%` }}
                    ></div>
                  </div>
                  <span className="text-[11px] font-bold text-red-600 font-mono">{sendProgress}%</span>
                </>
              ) : (
                <div className="animate-in zoom-in-95 duration-300 py-2">
                  <div className="w-16 h-16 bg-emerald-100 rounded-2xl flex items-center justify-center mx-auto mb-4 text-emerald-600 shadow-md">
                    <CheckCircle2 className="w-10 h-10 stroke-[2.5]" />
                  </div>
                  <h3 className="text-lg font-bold text-slate-800">Albarán registrado en Firebase</h3>
                  <p className="text-xs text-slate-500 mt-2">El albarán ha sido guardado y sincronizado correctamente.</p>
                </div>
              )}
            </div>
          </div>
        )}
    </div>
  );
}