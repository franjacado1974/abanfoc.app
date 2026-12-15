import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileText, FileCheck, FileDigit, Receipt, ScrollText, AlertTriangle, Calculator, Building2, MapPin, CalendarDays, Search, Trash2, Download, Eye, X, Check, Filter, ChevronDown, ArrowUp, ArrowDown, ArrowUpDown, Loader2, CheckCircle2, RotateCcw } from 'lucide-react';
import { HandOptionsIcon } from './components/HandOptionsIcon';
import { subscribePartes, subscribeCentros, subscribeClientes, subscribeTecnicos, deleteParte, db, updateParte, getEquiposInstalados, updateEquipoInstalado, obtenerEmpresaAvanfoc } from './firebase';
import { collection, getDocs, doc, getDoc, query, where } from 'firebase/firestore';
import { generarActaExtintoresPDF, generarAlbaranPDF, generarCertificadoPDF } from './pdfGenerator';
import { generarContratoPDF } from './pdfContratoGenerator';
import { generarReporteAnomaliasPDF } from './pdfReporteAnomaliasGenerator';
import { calcularAlertasExtintores, calcularAlertasBies, esEquipoExtintor, esEquipoBie, esSistemaExtintores, esSistemaBies, type ExtintorAlertas, type BieAlertas } from './recursos-compartidos/services/sistemasUtils';
import { evaluarObservacionesPorFecha, evaluarAnomaliasPorFecha } from './RevisionChecklist';

interface ParteItem {
  id: string;
  centroId: string;
  nombreCentro?: string;
  clienteId: string;
  fechaCreacion: string;
  tecnicoId: string;
  empresaId?: string;
  periodicidad: string;
  mesesRevision: string;
  estado: string;
  fechaProgramada?: string;
  _docId?: string;
  retirarExtintoresRetimbrado?: boolean;
  retimbradoReiniciado?: boolean;
  observacionesTecnico?: string;
  cantidadRetimbrados?: number;
}

interface Cliente {
  id: string;
  nombre: string;
  cif?: string;
  direccion?: string;
  poblacion?: string;
}

interface Centro {
  _docId?: string;
  id: string;
  clienteId: string;
  nombre: string;
  direccion?: string;
  poblacion?: string;
  provincia?: string;
  empresaId?: string;
  numeroContrato?: string;
  fechaInicioContrato?: string;
  fechaFinContrato?: string;
  importeAnualContrato?: string;
  observacionesContrato?: string;
}

export default function Partes() {
  const navigate = useNavigate();
  const [partes, setPartes] = useState<ParteItem[]>(() => {
    try { return JSON.parse(localStorage.getItem('firecheck_db_partes') || '[]'); } catch { return []; }
  });
  const [centros, setCentros] = useState<Centro[]>(() => {
    try { return JSON.parse(localStorage.getItem('firecheck_db_centros') || '[]'); } catch { return []; }
  });
  const [clientes, setClientes] = useState<Cliente[]>(() => {
    try { return JSON.parse(localStorage.getItem('firecheck_db_clientes') || '[]'); } catch { return []; }
  });
  const [tecnicos, setTecnicos] = useState<any[]>(() => {
    try { return JSON.parse(localStorage.getItem('firecheck_db_tecnicos') || '[]'); } catch { return []; }
  });
  const [search, setSearch] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [estadoFilter, setEstadoFilter] = useState('Abierto');
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const filterRef = useRef<HTMLDivElement>(null);
  const [sortField, setSortField] = useState<'fecha' | 'cliente' | 'centro' | 'poblacion' | 'tipo'>('fecha');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [limitePartes, setLimitePartes] = useState<number | 'todos'>(10);

  const handleSort = (field: 'fecha' | 'cliente' | 'centro' | 'poblacion' | 'tipo') => {
    if (sortField === field) {
      setSortOrder(prev => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortOrder(field === 'fecha' ? 'desc' : 'asc');
    }
  };
  const [alertasExtintoresPorCentro, setAlertasExtintoresPorCentro] = useState<Record<string, ExtintorAlertas>>(() => {
    try {
      const allEquipos: any[] = JSON.parse(localStorage.getItem('firecheck_db_equipos_instalados') || '[]');
      const storedCentros: any[] = JSON.parse(localStorage.getItem('firecheck_db_centros') || '[]');
      const map: Record<string, ExtintorAlertas> = {};
      const equiposPorCentro: Record<string, any[]> = {};
      for (const eq of allEquipos) {
        if (eq.centroId && esEquipoExtintor(eq)) {
          if (!equiposPorCentro[eq.centroId]) equiposPorCentro[eq.centroId] = [];
          equiposPorCentro[eq.centroId].push(eq);
        }
      }
      for (const cId of Object.keys(equiposPorCentro)) {
        const alertRes = calcularAlertasExtintores(equiposPorCentro[cId]);
        map[cId] = alertRes;
        const cObj = storedCentros.find((c: any) => c._docId === cId || c.id === cId);
        if (cObj?._docId) map[cObj._docId] = alertRes;
        if (cObj?.id) map[cObj.id] = alertRes;
      }
      return map;
    } catch {
      return {};
    }
  });

  const [alertasBiesPorCentro, setAlertasBiesPorCentro] = useState<Record<string, BieAlertas>>(() => {
    try {
      const allEquipos: any[] = JSON.parse(localStorage.getItem('firecheck_db_equipos_instalados') || '[]');
      const storedCentros: any[] = JSON.parse(localStorage.getItem('firecheck_db_centros') || '[]');
      const map: Record<string, BieAlertas> = {};
      const equiposPorCentro: Record<string, any[]> = {};
      for (const eq of allEquipos) {
        if (eq.centroId && esEquipoBie(eq)) {
          if (!equiposPorCentro[eq.centroId]) equiposPorCentro[eq.centroId] = [];
          equiposPorCentro[eq.centroId].push(eq);
        }
      }
      for (const cId of Object.keys(equiposPorCentro)) {
        const alertRes = calcularAlertasBies(equiposPorCentro[cId]);
        map[cId] = alertRes;
        const cObj = storedCentros.find((c: any) => c._docId === cId || c.id === cId);
        if (cObj?._docId) map[cObj._docId] = alertRes;
        if (cObj?.id) map[cObj.id] = alertRes;
      }
      return map;
    } catch {
      return {};
    }
  });

  const [showDownloadModal, setShowDownloadModal] = useState(false);
  const [selectedParteToDownload, setSelectedParteToDownload] = useState<ParteItem | null>(null);
  const [parteAEliminar, setParteAEliminar] = useState<ParteItem | null>(null);
  const [isDeletingParte, setIsDeletingParte] = useState(false);
  const [parteDevolucionRetimbre, setParteDevolucionRetimbre] = useState<ParteItem | null>(null);
  const [pasoConfirmacionRetimbre, setPasoConfirmacionRetimbre] = useState<1 | 2>(1);
  const [accionesModalItem, setAccionesModalItem] = useState<ParteItem | null>(null);
  const [isUpdatingRetimbre, setIsUpdatingRetimbre] = useState(false);
  const [downloadOptions, setDownloadOptions] = useState({
    acta: true,
    certificado: true,
    albaranSinValorar: true,
    albaranValorado: false,
    contrato: false,
    reporteAnomalias: false,
    generarPresupuesto: false
  });
  const [isGeneratingPDFs, setIsGeneratingPDFs] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [downloadStepText, setDownloadStepText] = useState('');
  const [downloadCompleted, setDownloadCompleted] = useState(false);

  const [isSignatureModalOpen, setIsSignatureModalOpen] = useState(false);
  const [isViewSignaturesModalOpen, setIsViewSignaturesModalOpen] = useState(false);
  const [parteIdToFinalize, setParteIdToFinalize] = useState<string | null>(null);
  const [parteVerFirmas, setParteVerFirmas] = useState<any | null>(null);
  const [albaranAsociado, setAlbaranAsociado] = useState<any | null>(null);
  const [nombreFirmanteEdit, setNombreFirmanteEdit] = useState('');
  const [firmaClienteRedrawOk, setFirmaClienteRedrawOk] = useState(false);
  const [firmaTecnicoRedrawOk, setFirmaTecnicoRedrawOk] = useState(false);
  const [drawingCliente, setDrawingCliente] = useState(false);
  const [drawingTecnico, setDrawingTecnico] = useState(false);
  const canvasFirmaClienteRef = useRef<HTMLCanvasElement>(null);
  const canvasFirmaTecnicoRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    window.scrollTo(0, 0);
    const unsubPartes = subscribePartes((items) => {
      const mappedItems = items.map((d: any) => ({ ...d })) as ParteItem[];
      setPartes(mappedItems);
      // Mantener sincronizado el localStorage con Firestore para toda la app
      try {
        localStorage.setItem('firecheck_db_partes', JSON.stringify(mappedItems));
      } catch (e) {
        console.warn("[StorageQuota] Error guardando firecheck_db_partes en localStorage:", e);
      }
    });
    const unsubCentros = subscribeCentros((items) => {
      setCentros(items);
    });
    const unsubClientes = subscribeClientes((items) => {
      setClientes(items);
    });
    const unsubTecnicos = subscribeTecnicos((items) => {
      setTecnicos(items);
      try {
        localStorage.setItem('firecheck_db_tecnicos', JSON.stringify(items));
      } catch (e) {
        console.warn("[StorageQuota] Error guardando firecheck_db_tecnicos en localStorage:", e);
      }
    });
    return () => {
      unsubPartes();
      unsubCentros();
      unsubClientes();
      unsubTecnicos();
    };
  }, []);

  useEffect(() => {
    const handleClickOutside = (_e: MouseEvent) => {
      // Menú ya no se usa
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Cargar equipos de extintores para alertas preventivas (+20 años y RT 5 años)
  useEffect(() => {
    const centroIds = [...new Set(partes.map(p => p.centroId).filter(Boolean))];
    if (centroIds.length === 0) return;

    let isMounted = true;

    const cargarAlertasCentros = async () => {
      const nuevosMapExt: Record<string, any[]> = {};
      const nuevosMapBie: Record<string, any[]> = {};

      try {
        const stored = JSON.parse(localStorage.getItem('firecheck_db_equipos_instalados') || '[]');
        let modifiedLocal = false;
        const actualizadosLocal = stored.map((eq: any) => {
          const anoAct = evaluarAnomaliasPorFecha(eq);
          const obsAct = evaluarObservacionesPorFecha(eq);
          let res = eq;
          if (anoAct !== eq.anomalias) { res = { ...res, anomalias: anoAct }; modifiedLocal = true; }
          if (obsAct !== eq.observaciones) { res = { ...res, observaciones: obsAct }; modifiedLocal = true; }
          return res;
        });
        if (modifiedLocal) {
          localStorage.setItem('firecheck_db_equipos_instalados', JSON.stringify(actualizadosLocal));
        }

        for (const eq of actualizadosLocal) {
          if (eq.centroId) {
            if (esEquipoExtintor(eq)) {
              if (!nuevosMapExt[eq.centroId]) nuevosMapExt[eq.centroId] = [];
              nuevosMapExt[eq.centroId].push(eq);
            }
            if (esEquipoBie(eq)) {
              if (!nuevosMapBie[eq.centroId]) nuevosMapBie[eq.centroId] = [];
              nuevosMapBie[eq.centroId].push(eq);
            }
          }
        }
      } catch { /* ignore */ }

      await Promise.all(centroIds.map(async (cId) => {
        try {
          const centro = centros.find(c => c._docId === cId || c.id === cId);
          const targetDocId = centro?._docId || centro?.id || cId;

          let snapInv = await getDocs(collection(db, 'centros', targetDocId, 'inventario'));
          if (snapInv.empty && centro?.id && targetDocId !== centro.id) {
            snapInv = await getDocs(collection(db, 'centros', centro.id, 'inventario'));
          }
          let snapSis = await getDocs(collection(db, 'centros', targetDocId, 'sistemas'));
          if (snapSis.empty && centro?.id && targetDocId !== centro.id) {
            snapSis = await getDocs(collection(db, 'centros', centro.id, 'sistemas'));
          }

          const seenSist = new Set<string>();
          const allDocs = [...snapInv.docs, ...snapSis.docs].filter(d => {
            if (seenSist.has(d.id)) return false;
            seenSist.add(d.id);
            return true;
          });

          const sistemasInteres = allDocs.filter(d => {
            const data = d.data();
            const nombre = ((data.tipo || '') + ' ' + (data.familia || '') + ' ' + (data.nombre || '') + ' ' + d.id).toLowerCase();
            return nombre.includes('extintor') || nombre.includes('bie') || nombre.includes('boca');
          });

          await Promise.all(sistemasInteres.map(async (sDoc) => {
            let list = await getEquiposInstalados(targetDocId, sDoc.id);
            if ((!list || list.length === 0) && centro?.id && targetDocId !== centro.id) {
              list = await getEquiposInstalados(centro.id, sDoc.id);
            }
            if (list && list.length > 0) {
              const sData = sDoc.data() || {};
              const sNombre = sData.tipo || sData.familia || sData.nombre || sDoc.id || '';
              const sTipo = sData.tipo || sDoc.id || '';
              const isExtSist = esSistemaExtintores(sDoc.id) || esSistemaExtintores(sNombre);
              const isBieSist = esSistemaBies(sDoc.id) || esSistemaBies(sNombre);
              const taggedList = list.map(e => {
                const sistObj = { id: sDoc.id, nombre: sNombre, tipo: sTipo };
                const anoAct = evaluarAnomaliasPorFecha(e, sistObj);
                const obsAct = evaluarObservacionesPorFecha(e, sistObj);
                if (anoAct !== e.anomalias || obsAct !== e.observaciones) {
                  updateEquipoInstalado(e.id, { anomalias: anoAct, observaciones: obsAct } as any, targetDocId, sDoc.id).catch(() => {});
                  if (centro?.id && targetDocId !== centro.id) {
                    updateEquipoInstalado(e.id, { anomalias: anoAct, observaciones: obsAct } as any, centro.id, sDoc.id).catch(() => {});
                  }
                }
                return {
                  ...e,
                  anomalias: anoAct,
                  observaciones: obsAct,
                  sistemaNombre: e.sistemaNombre || sNombre,
                  sistemaTipo: e.sistemaTipo || sTipo,
                  sistemaId: e.sistemaId || sDoc.id
                };
              });
              const keys = [cId, targetDocId, centro?._docId, centro?.id].filter(Boolean) as string[];
              for (const k of keys) {
                if (isExtSist) {
                  if (!nuevosMapExt[k]) nuevosMapExt[k] = [];
                  const otros = (nuevosMapExt[k] || []).filter(e => e.sistemaId !== sDoc.id);
                  nuevosMapExt[k] = [...otros, ...taggedList];
                }
                if (isBieSist) {
                  if (!nuevosMapBie[k]) nuevosMapBie[k] = [];
                  const otros = (nuevosMapBie[k] || []).filter(e => e.sistemaId !== sDoc.id);
                  nuevosMapBie[k] = [...otros, ...taggedList];
                }
              }
            }
          }));
        } catch { /* ignore */ }
      }));

      if (!isMounted) return;

      const resultMapExt: Record<string, ExtintorAlertas> = {};
      const resultMapBie: Record<string, BieAlertas> = {};
      const allTargetKeys = new Set([...Object.keys(nuevosMapExt), ...Object.keys(nuevosMapBie), ...centroIds]);
      for (const k of allTargetKeys) {
        const centro = centros.find(c => c._docId === k || c.id === k);
        const alertExt = calcularAlertasExtintores(nuevosMapExt[k] || []);
        const alertBie = calcularAlertasBies(nuevosMapBie[k] || []);
        resultMapExt[k] = alertExt;
        resultMapBie[k] = alertBie;
        if (centro?._docId) {
          resultMapExt[centro._docId] = alertExt;
          resultMapBie[centro._docId] = alertBie;
        }
        if (centro?.id) {
          resultMapExt[centro.id] = alertExt;
          resultMapBie[centro.id] = alertBie;
        }
      }
      setAlertasExtintoresPorCentro(resultMapExt);
      setAlertasBiesPorCentro(resultMapBie);
      try {
        localStorage.setItem('firecheck_db_alertas_ext', JSON.stringify(resultMapExt));
        localStorage.setItem('firecheck_db_alertas_bie', JSON.stringify(resultMapBie));
      } catch { /* ignore quota */ }
    };

    cargarAlertasCentros();

    return () => {
      isMounted = false;
    };
  }, [partes, centros]);

  const getCliente = (clienteId: string) => clientes.find(c => c.id === clienteId);
  const getCentro = (centroId: string) => centros.find(c => c._docId === centroId || c.id === centroId);

  const getTipoRevision = (periodicidad?: string): string => {
    if (!periodicidad || typeof periodicidad !== 'string') return 'Revisión General';
    const lower = periodicidad.toLowerCase();
    if (lower.includes('trimestral')) return 'Revisión Trimestral';
    if (lower.includes('anual')) return 'Revisión Anual';
    if (lower.includes('mensual')) return 'Revisión Mensual';
    return periodicidad;
  };

  const getRevisionColor = (periodicidad?: string): string => {
    if (!periodicidad || typeof periodicidad !== 'string') return 'bg-zinc-100 text-zinc-600 border-zinc-200';
    const lower = periodicidad.toLowerCase();
    if (lower.includes('trimestral')) return 'bg-sky-100 text-sky-800 border-zinc-300';
    if (lower.includes('anual')) return 'bg-amber-100 text-amber-800 border-amber-200';
    if (lower.includes('mensual')) return 'bg-emerald-100 text-emerald-800 border-emerald-200';
    return 'bg-zinc-100 text-zinc-600 border-zinc-200';
  };

  const formatFecha = (fecha?: any) => {
    if (!fecha) return '—';
    if (typeof fecha !== 'string') return String(fecha);
    try {
      const parts = fecha.split('-');
      if (parts.length === 3) {
        const [dia, mes, anio] = parts;
        return `${dia}/${mes}/${anio}`;
      }
      return fecha;
    } catch {
      return fecha;
    }
  };

  const irARevision = (parte: ParteItem) => {
    navigate('/revision-checklist', {
      state: {
        parteId: parte.id,
        centroId: parte.centroId,
        clienteId: parte.clienteId,
        periodicidad: parte.periodicidad,
        fechaProgramada: parte.fechaProgramada,
      }
    });
  };

  const eliminarParte = (parte: ParteItem) => {
    setParteAEliminar(parte);
  };

  const confirmarEliminarParte = async () => {
    if (!parteAEliminar) return;
    setIsDeletingParte(true);
    try {
      const docId = (parteAEliminar as any)._docId || parteAEliminar.id;
      const centro = getCentro(parteAEliminar.centroId);
      const cliente = getCliente(parteAEliminar.clienteId);

      let usuarioNombre = 'Usuario';
      try {
        const saved = localStorage.getItem('firecheck_logged_user') || sessionStorage.getItem('firecheck_logged_user');
        if (saved) {
          const u = JSON.parse(saved);
          if (u?.nombre) usuarioNombre = `${u.nombre} ${u.apellidos || ''}`.trim();
          else if (u?.usuario) usuarioNombre = u.usuario;
        }
      } catch { /* ignore */ }

      const fallbackData = {
        ...parteAEliminar,
        clienteNombre: cliente?.nombre || (parteAEliminar as any).clienteNombre || (parteAEliminar as any).nombreCliente || '',
        centroNombre: centro?.nombre || parteAEliminar.nombreCentro || (parteAEliminar as any).centroNombre || '',
        numeroMantenimiento: (parteAEliminar as any).numeroMantenimiento || parteAEliminar.id
      };

      await deleteParte(docId, usuarioNombre, fallbackData);

      // Actualizar estado local inmediatamente
      setPartes(prev => {
        const filtrados = prev.filter(p => (p._docId || p.id) !== docId && p.id !== parteAEliminar.id);
        try {
          localStorage.setItem('firecheck_db_partes', JSON.stringify(filtrados));
        } catch (e) {
          console.warn("[StorageQuota] Error guardando firecheck_db_partes tras eliminar:", e);
        }
        return filtrados;
      });

      setParteAEliminar(null);
    } catch (err) {
      console.error('Error eliminando parte a la papelera:', err);
      alert('Ocurrió un error al mover el parte a la papelera. Por favor, inténtalo de nuevo.');
    } finally {
      setIsDeletingParte(false);
    }
  };

  const tieneRetimbrePendiente = (p: ParteItem) => {
    return Boolean((p as any).equiposRetirados || (p as any).retimbrado || (p.retirarExtintoresRetimbrado && !p.retimbradoReiniciado));
  };

  const confirmarDevolucionRetimbre = async () => {
    if (!parteDevolucionRetimbre) return;
    setIsUpdatingRetimbre(true);
    try {
      const docId = (parteDevolucionRetimbre as any)._docId || parteDevolucionRetimbre.id;
      const updates = {
        equiposRetirados: false,
        retimbrado: false,
        retirarExtintoresRetimbrado: false,
        retimbradoReiniciado: true,
      };
      await updateParte(docId, updates as any);
      setPartes(prev => {
        const actualizados = prev.map(p =>
          ((p._docId || p.id) === docId || p.id === parteDevolucionRetimbre.id)
            ? { ...p, ...updates }
            : p
        );
        try {
          localStorage.setItem('firecheck_db_partes', JSON.stringify(actualizados));
        } catch (e) {
          console.warn("[StorageQuota] Error guardando firecheck_db_partes tras devolver extintores:", e);
        }
        return actualizados;
      });
      setParteDevolucionRetimbre(null);
      setPasoConfirmacionRetimbre(1);
    } catch (err) {
      console.error('Error al confirmar devolución de extintores:', err);
      alert('Hubo un error al actualizar el estado de devolución de los extintores.');
    } finally {
      setIsUpdatingRetimbre(false);
    }
  };

  // Helper de IDs aleatorios para certificados
  const generateId = () => {
    return crypto.randomUUID();
  };

  // Dibujo de firmas
  const getPosFirma = (canvas: HTMLCanvasElement, e: React.MouseEvent | React.TouchEvent) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    if ('touches' in e) {
      return {
        x: (e.touches[0].clientX - rect.left) * scaleX,
        y: (e.touches[0].clientY - rect.top) * scaleY,
      };
    }
    return {
      x: ((e as React.MouseEvent).clientX - rect.left) * scaleX,
      y: ((e as React.MouseEvent).clientY - rect.top) * scaleY,
    };
  };

  const startFirmaDraw = (canvasRef: React.RefObject<HTMLCanvasElement | null>, setDrawing: (v: boolean) => void, e: React.MouseEvent | React.TouchEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setDrawing(true);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const pos = getPosFirma(canvas, e);
    ctx.beginPath();
    ctx.moveTo(pos.x, pos.y);
  };

  const drawFirma = (canvasRef: React.RefObject<HTMLCanvasElement | null>, drawing: boolean, e: React.MouseEvent | React.TouchEvent) => {
    if (!drawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const pos = getPosFirma(canvas, e);
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#1e293b';
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();
  };

  const stopFirmaDraw = (setDrawing: (v: boolean) => void, setFirmaOk: (v: boolean) => void, canvasRef: React.RefObject<HTMLCanvasElement | null>) => {
    setDrawing(false);
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    const hasContent = Array.from(data).some((v, i) => i % 4 === 3 && v > 0);
    setFirmaOk(hasContent);
  };

  const clearFirmaCanvas = (canvasRef: React.RefObject<HTMLCanvasElement | null>, setFirmaOk: (v: boolean) => void) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    setFirmaOk(false);
  };



  // Abrir modal de finalización (con firmas editables)
  const handleFinalizarParte = (id: string) => {
    const currentParte = partes.find(p => p.id === id);
    if (!currentParte) return;

    if (currentParte.estado !== 'Pre-Cerrado') {
      alert('Este parte debe estar en estado Pre-Cerrado para poder finalizarlo.');
      return;
    }

    let firmaCliente = (currentParte as any).firmaCliente || '';
    let firmaTecnico = (currentParte as any).firmaTecnico || '';
    let nombreFirmante = (currentParte as any).nombreFirmante || '';

    if (!firmaCliente || !firmaTecnico) {
      const albaranes: any[] = JSON.parse(localStorage.getItem('firecheck_db_albaranes') || '[]');
      const alb = albaranes.find(a => a.parteId === id);
      if (alb) {
        firmaCliente = alb.firmaCliente || '';
        firmaTecnico = alb.firmaTecnico || '';
        nombreFirmante = alb.nombreFirmante || '';
      }
    }

    setAlbaranAsociado({ parteId: id, firmaCliente, firmaTecnico, nombreFirmante } as any);
    setNombreFirmanteEdit(nombreFirmante);
    setParteIdToFinalize(id);
    setIsSignatureModalOpen(true);
  };

  void handleFinalizarParte;



  // Ejecutar finalización del parte
  const executeFinalizarParte = async (id: string) => {
    const parteAFinalizar = partes.find(p => p.id === id);
    if (!parteAFinalizar) return;

    const getFirmaFromCanvas = (canvasRef: React.RefObject<HTMLCanvasElement | null>, originalFirma: string): string => {
      const canvas = canvasRef.current;
      if (!canvas) return originalFirma;
      const ctx = canvas.getContext('2d');
      if (!ctx) return originalFirma;
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      const hasContent = Array.from(data).some((v, i) => i % 4 === 3 && v > 0);
      if (!hasContent) return originalFirma;
      return canvas.toDataURL('image/png');
    };

    const firmaCliente = getFirmaFromCanvas(canvasFirmaClienteRef, albaranAsociado?.firmaCliente || '');
    const firmaTecnico = getFirmaFromCanvas(canvasFirmaTecnicoRef, albaranAsociado?.firmaTecnico || '');

    const docId = (parteAFinalizar as any)._docId || id;
    try {
      await updateParte(docId, {
        estado: 'Finalizado',
        firmaCliente,
        firmaTecnico,
        nombreFirmante: nombreFirmanteEdit || albaranAsociado?.nombreFirmante || ''
      } as any);
    } catch (e) {
      console.error(e);
    }

    // Generar Certificado Automático
    try {
      const storedEquipos: any[] = JSON.parse(localStorage.getItem('firecheck_db_equipos_instalados') || '[]');
      const eqDelCentro = storedEquipos.filter((e) => e.centroId === parteAFinalizar.centroId);

      const hasAnomalies = eqDelCentro.some((eq) =>
        Object.keys(eq).some(k => k.startsWith('check') && (eq as Record<string, any>)[k] === false)
      );

      const nuevoCertificado = {
        id: `CERT-${generateId().slice(0, 8).toUpperCase()}`,
        centroId: parteAFinalizar.centroId,
        clienteId: parteAFinalizar.clienteId,
        parteId: parteAFinalizar.id,
        fechaCreacion: new Date().toISOString(),
        estado: hasAnomalies ? 'NO favorable' : 'Favorable',
        numeroMantenimiento: (parteAFinalizar as any).numeroMantenimiento || 'Sin Número',
        tecnicoId: parteAFinalizar.tecnicoId
      };

      const certificadosExistentes = JSON.parse(localStorage.getItem('firecheck_db_certificados') || '[]');
      localStorage.setItem('firecheck_db_certificados', JSON.stringify([...certificadosExistentes, nuevoCertificado]));
    } catch (e) {
      console.error("Error generando certificado automático", e);
    }
  };

  // Confirmar finalización definitiva
  const confirmFinalizarDefinitivo = async () => {
    if (!parteIdToFinalize || !albaranAsociado) return;

    const getFirmaFromCanvas = (canvasRef: React.RefObject<HTMLCanvasElement | null>, originalFirma: string): string => {
      const canvas = canvasRef.current;
      if (!canvas) return originalFirma;
      const ctx = canvas.getContext('2d');
      if (!ctx) return originalFirma;
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      const hasContent = Array.from(data).some((v, i) => i % 4 === 3 && v > 0);
      if (!hasContent) return originalFirma;
      return canvas.toDataURL('image/png');
    };

    const firmaCliente = getFirmaFromCanvas(canvasFirmaClienteRef, albaranAsociado.firmaCliente || '');
    const firmaTecnico = getFirmaFromCanvas(canvasFirmaTecnicoRef, albaranAsociado.firmaTecnico || '');

    try {
      const { addAlbaran } = await import('./firebase');
      await addAlbaran({
        ...albaranAsociado,
        firmaCliente,
        firmaTecnico,
        nombreFirmante: nombreFirmanteEdit || albaranAsociado.nombreFirmante
      });
    } catch (e) {
      console.error('Error actualizando firmas:', e);
    }

    await executeFinalizarParte(parteIdToFinalize);
    setIsSignatureModalOpen(false);
    setParteIdToFinalize(null);
    setAlbaranAsociado(null);
  };

  const openDownloadModal = (parte: ParteItem) => {
    setSelectedParteToDownload(parte);
    setDownloadOptions({
      acta: true,
      certificado: true,
      albaranSinValorar: true,
      albaranValorado: false,
      contrato: false,
      reporteAnomalias: false,
      generarPresupuesto: false
    });
    setShowDownloadModal(true);
  };

  const confirmDownloadPDFs = async () => {
    if (!selectedParteToDownload) return;
    const parte = selectedParteToDownload;
    setShowDownloadModal(false);

    const centro = getCentro(parte.centroId);
    const cliente = getCliente(parte.clienteId);
    if (!centro || !cliente) {
      alert('Falta información de centro o cliente.');
      return;
    }

    // Liberar memoria de localStorage para garantizar que Firebase no falle por QuotaExceededError
    try {
      ['firecheck_db_albaranes', 'firecheck_db_certificados', 'firecheck_db_presupuestos'].forEach(k => {
        const item = localStorage.getItem(k);
        if (item && item.length > 300000) {
          localStorage.removeItem(k);
        }
      });
    } catch { /* ignore */ }
    
    setIsGeneratingPDFs(true);
    setDownloadCompleted(false);
    setDownloadProgress(10);
    setDownloadStepText('Preparando sistemas y equipos del centro...');

    try {
      // 1. Obtener Sistemas del centro
      const sistemasCol = collection(db, 'centros', centro._docId || centro.id, 'inventario');
      const sistemasSnap = await getDocs(sistemasCol);
      const sistemasDelCentro = sistemasSnap.docs.map(d => ({ id: d.id, ...d.data() }));

      // 2. Obtener Equipos instalados
      let equiposTodos: any[] = [];
      for (const sist of sistemasDelCentro) {
          const equiposCol = collection(db, 'centros', centro._docId || centro.id, 'inventario', sist.id, 'equipos');
          const equiposSnap = await getDocs(equiposCol);
          equiposTodos = equiposTodos.concat(equiposSnap.docs.map(d => ({ id: d.id, sistemaId: sist.id, ...d.data() })));
      }

      // Ordenar equiposTodos
      equiposTodos.sort((a, b) => (a.codigo || '').localeCompare(b.codigo || '', undefined, { numeric: true }));

      // Tecnico nombre
      const storedTecnicos = tecnicos.length ? tecnicos : JSON.parse(localStorage.getItem('firecheck_db_tecnicos') || '[]');
      const tecnico = storedTecnicos.find((t: any) => t.id === parte.tecnicoId);
      const tecnicoNombre = tecnico ? `${tecnico.nombre} ${tecnico.apellidos}` : 'Técnico';

      const firmaCliente = (parte as any).firmaCliente || '';
      const firmaTecnico = (parte as any).firmaTecnico || '';
      const nombreFirmante = (parte as any).nombreFirmante || '';
      const numeroMantenimiento = (parte as any).numeroMantenimiento || parte.id;

      setDownloadProgress(25);
      setDownloadStepText('Cargando listas de verificación y empresas...');

      let checklistItemsPorSistema: Record<string, any[]> = {};
      try {
        const categoriasSistema = JSON.parse(localStorage.getItem('firecheck_db_sistemas_categorias') || '[]');
        const plantillasSnap = await getDocs(collection(db, 'plantillas'));
        const plantillas = plantillasSnap.docs.map(d => ({ id: d.id, ...d.data() }));

        const normalizarNombre = (nombre: string) =>
            nombre
                .toLowerCase()
                .trim()
                .replace(/^sistema\s+/i, '')
                .replace(/^check\s*list\s+/i, '')
                .replace(/^checklist\s+/i, '')
                .replace(/\s+/g, ' ')
                .replace(/[áàäâ]/g, 'a')
                .replace(/[éèëê]/g, 'e')
                .replace(/[íìïî]/g, 'i')
                .replace(/[óòöô]/g, 'o')
                .replace(/[úùüû]/g, 'u');

        const cleanNorm = (str: string) => (str || '').toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();

        for (const sist of sistemasDelCentro) {
            const rawSistNombre = ((sist as any).tipo || (sist as any).familia || (sist as any).descripcion || (sist as any).nombre || '').toLowerCase();
            const esAspiracion = rawSistNombre.includes('aspiraci') || rawSistNombre.includes('aspirac') || rawSistNombre.includes('asd');

            const sistemaCat = categoriasSistema.find((c: any) => {
                const nombreSist = cleanNorm((sist as any).tipo || (sist as any).familia || (sist as any).descripcion || (sist as any).id || '');
                const nombreCat = cleanNorm(c.nombre || c.id || '');
                if (nombreCat && nombreSist && nombreCat === nombreSist) return true;
                const isAspA = nombreSist.includes('aspiraci') || nombreSist.includes('aspirac') || nombreSist.includes('asd');
                const isAspB = nombreCat.includes('aspiraci') || nombreCat.includes('aspirac') || nombreCat.includes('asd');
                if (isAspA || isAspB) return isAspA && isAspB;
                const isMonoxA = nombreSist.includes('monoxido') || nombreSist.includes('monox');
                const isMonoxB = nombreCat.includes('monoxido') || nombreCat.includes('monox');
                if (isMonoxA || isMonoxB) return isMonoxA && isMonoxB;
                const isCocinaA = nombreSist.includes('cocina') || nombreSist.includes('campana');
                const isCocinaB = nombreCat.includes('cocina') || nombreCat.includes('campana');
                if (isCocinaA || isCocinaB) return isCocinaA && isCocinaB;
                const isCanonMonitorA = (nombreSist.includes('canon') || nombreSist.includes('cañon') || nombreSist.includes('cañón') || nombreSist.includes('monitor')) && (nombreSist.includes('monitor') || nombreSist.includes('espuma'));
                const isCanonMonitorB = (nombreCat.includes('canon') || nombreCat.includes('cañon') || nombreCat.includes('cañón') || nombreCat.includes('monitor')) && (nombreCat.includes('monitor') || nombreCat.includes('espuma'));
                if (isCanonMonitorA || isCanonMonitorB) return isCanonMonitorA && isCanonMonitorB;
                const isManualAguaA = nombreSist.includes('manual') && nombreSist.includes('agua');
                const isManualAguaB = nombreCat.includes('manual') && nombreCat.includes('agua');
                if (isManualAguaA || isManualAguaB) return isManualAguaA && isManualAguaB;
                const isEspumaA = nombreSist.includes('espuma') && !isCanonMonitorA;
                const isEspumaB = nombreCat.includes('espuma') && !isCanonMonitorB;
                if (isEspumaA || isEspumaB) return isEspumaA && isEspumaB;
                const isAguaA = nombreSist.includes('agua') && !isEspumaA && !isManualAguaA && !isCanonMonitorA;
                const isAguaB = nombreCat.includes('agua') && !isEspumaB && !isManualAguaB && !isCanonMonitorB;
                if (isAguaA || isAguaB) return isAguaA && isAguaB;
                const isGasA = (nombreSist.includes('gas') || (nombreSist.includes('extinci') && !nombreSist.includes('extintor'))) && !isCocinaA && !isEspumaA && !isAguaA && !isManualAguaA && !isCanonMonitorA;
                const isGasB = (nombreCat.includes('gas') || (nombreCat.includes('extinci') && !nombreCat.includes('extintor'))) && !isCocinaB && !isEspumaB && !isAguaB && !isManualAguaB && !isCanonMonitorB;
                if (isGasA || isGasB) return isGasA && isGasB;
                return nombreCat.includes(nombreSist) || nombreSist.includes(nombreCat);
            });
            const sistemaNombre = sistemaCat?.nombre || (sist as any).tipo || (sist as any).familia || '';
            if (!sistemaNombre) continue;

            const nombreSistemaNorm = normalizarNombre(sistemaNombre);
            const isManualAguaSist = nombreSistemaNorm.includes('manual') && nombreSistemaNorm.includes('agua');
            const isCanonMonitorSist = (nombreSistemaNorm.includes('canon') || nombreSistemaNorm.includes('cañon') || nombreSistemaNorm.includes('cañón') || nombreSistemaNorm.includes('monitor')) && (nombreSistemaNorm.includes('monitor') || nombreSistemaNorm.includes('espuma'));
            const isArquetaAcometidaSist = nombreSistemaNorm.includes('arqueta') || nombreSistemaNorm.includes('acometida');

            // Buscar la plantilla que coincida con el nombre del sistema con orden de prioridad
            let plantilla: any = null;

            // Prioridad absoluta para Arqueta y Acometida
            if (isArquetaAcometidaSist) {
                plantilla = plantillas.find((p: any) => {
                    const np = normalizarNombre(p.nombre || '');
                    return np.includes('arqueta') || np.includes('acometida');
                });
            }

            // Prioridad absoluta para Cañón Monitor con Espuma
            if (!plantilla && isCanonMonitorSist) {
                const candidatos = plantillas.filter((p: any) => {
                    const np = normalizarNombre(p.nombre || '');
                    return (np.includes('canon') || np.includes('cañon') || np.includes('cañón') || np.includes('monitor')) && (np.includes('monitor') || np.includes('espuma'));
                });
                candidatos.sort((a: any, b: any) => {
                    const actA = (a.activa !== false) ? 1 : 0;
                    const actB = (b.activa !== false) ? 1 : 0;
                    if (actA !== actB) return actB - actA;
                    const dateA = a.updatedAt || a.createdAt || '';
                    const dateB = b.updatedAt || b.createdAt || '';
                    return dateB.localeCompare(dateA);
                });
                if (candidatos.length > 0) {
                    plantilla = candidatos[0];
                }
            }

            // Prioridad absoluta para Extinción Manual con Agua
            if (!plantilla && isManualAguaSist) {
                plantilla = plantillas.find((p: any) => {
                    const np = normalizarNombre(p.nombre || '');
                    return np.includes('manual') && np.includes('agua');
                });
            }

            // Prioridad para Detección por Aspiración (ASD)
            if (!plantilla && (esAspiracion || nombreSistemaNorm.includes('aspirac') || nombreSistemaNorm.includes('asd'))) {
                plantilla = plantillas.find((p: any) => {
                    const np = normalizarNombre(p.nombre || '');
                    return np.includes('aspirac') || np.includes('asd');
                });
            }

            // 1. Coincidencia exacta
            if (!plantilla) {
                plantilla = plantillas.find((p: any) => {
                    const nombrePlantillaNorm = normalizarNombre(p.nombre || '');
                    return nombrePlantillaNorm === nombreSistemaNorm;
                });
            }

            // 2. Coincidencia por inclusión (si una contiene a la otra)
            if (!plantilla) {
                plantilla = plantillas.find((p: any) => {
                    const nombrePlantillaNorm = normalizarNombre(p.nombre || '');
                    if (nombrePlantillaNorm.includes('aspirac') || nombrePlantillaNorm.includes('asd') || nombrePlantillaNorm.includes('monox')) return false;
                    const isManualP = nombrePlantillaNorm.includes('manual') && nombrePlantillaNorm.includes('agua');
                    if (isManualP !== isManualAguaSist) return false;
                    const isCanonP = (nombrePlantillaNorm.includes('canon') || nombrePlantillaNorm.includes('cañon') || nombrePlantillaNorm.includes('cañón') || nombrePlantillaNorm.includes('monitor')) && (nombrePlantillaNorm.includes('monitor') || nombrePlantillaNorm.includes('espuma'));
                    if (isCanonP !== isCanonMonitorSist) return false;
                    const isArquetaP = nombrePlantillaNorm.includes('arqueta') || nombrePlantillaNorm.includes('acometida');
                    if (isArquetaP !== isArquetaAcometidaSist) return false;
                    return nombrePlantillaNorm.includes(nombreSistemaNorm) || nombreSistemaNorm.includes(nombrePlantillaNorm);
                });
            }

            // 3. Coincidencia por palabras compartidas
            if (!plantilla) {
                plantilla = plantillas.find((p: any) => {
                    const nombrePlantillaNorm = normalizarNombre(p.nombre || '');
                    if (nombrePlantillaNorm.includes('aspirac') || nombrePlantillaNorm.includes('asd') || nombrePlantillaNorm.includes('monox')) return false;
                    const isManualP = nombrePlantillaNorm.includes('manual') && nombrePlantillaNorm.includes('agua');
                    if (isManualP !== isManualAguaSist) return false;
                    const isCanonP = (nombrePlantillaNorm.includes('canon') || nombrePlantillaNorm.includes('cañon') || nombrePlantillaNorm.includes('cañón') || nombrePlantillaNorm.includes('monitor')) && (nombrePlantillaNorm.includes('monitor') || nombrePlantillaNorm.includes('espuma'));
                    if (isCanonP !== isCanonMonitorSist) return false;
                    const isArquetaP = nombrePlantillaNorm.includes('arqueta') || nombrePlantillaNorm.includes('acometida');
                    if (isArquetaP !== isArquetaAcometidaSist) return false;
                    const palabrasSistema = nombreSistemaNorm.split(' ').filter((w: string) => w.length > 3);
                    const palabrasPlantilla = nombrePlantillaNorm.split(' ').filter((w: string) => w.length > 3);
                    return palabrasSistema.some((ps: string) => palabrasPlantilla.some((pp: string) => ps === pp || pp.includes(ps) || ps.includes(pp)));
                });
            }

          if (plantilla) {
            const itemsCol = collection(db, 'plantillas', plantilla.id, 'items');
            const itemsSnap = await getDocs(itemsCol);
            let items = itemsSnap.docs.map(d => ({ id: d.id, key: d.data().key || d.id, ...d.data() }));
            items.sort((a: any, b: any) => (a.orden || a.order || 0) - (b.orden || b.order || 0));
            checklistItemsPorSistema[sist.id] = items;
          }
        }
      } catch (e) {
        console.error('Checklist fetch error', e);
      }

      // Obtener empresa
      let empresaSeleccionada: any = undefined;
      const empId = parte.empresaId || centro?.empresaId;
      if (empId) {
        const empresas = JSON.parse(localStorage.getItem('firecheck_db_empresas') || '[]');
        empresaSeleccionada = empresas.find((e: any) => e._docId === empId || e.id === empId || (e.nombre && typeof e.nombre === 'string' && e.nombre.trim().toLowerCase() === empId.trim().toLowerCase()));
        if (!empresaSeleccionada) {
            try {
                const docRef = doc(db, 'empresa', empId);
                const docSnap = await getDoc(docRef);
                if (docSnap.exists()) {
                    empresaSeleccionada = { _docId: docSnap.id, ...docSnap.data() };
                }
            } catch (e) {
                console.error("Error fetching empresa from Firestore", e);
            }
        }
      }

      // 1. Acta
      if (downloadOptions.acta) {
        setDownloadProgress(45);
        setDownloadStepText('Generando Acta de Mantenimiento...');
        // Pequeño retardo para permitir que el navegador pinte el estado
        await new Promise(r => setTimeout(r, 60));
        await generarActaExtintoresPDF(
          cliente, centro, sistemasDelCentro, equiposTodos, numeroMantenimiento,
          tecnicoNombre, undefined, firmaCliente, firmaTecnico, nombreFirmante, checklistItemsPorSistema, empresaSeleccionada,
          false, parte.observacionesTecnico
        );
      }

      // 2. Certificado
      if (downloadOptions.certificado) {
        setDownloadProgress(70);
        setDownloadStepText('Generando Certificado Oficial...');
        await new Promise(r => setTimeout(r, 60));
        let parteCert = parte as any;
        if (!parteCert?.fechaFirmaCliente && !parteCert?.fechaFinalizacion) {
          let fechaFirmaRespaldo: string | undefined;
          try {
            const localAlbs = JSON.parse(localStorage.getItem('firecheck_db_albaranes') || '[]');
            const albLocal = localAlbs.find((a: any) =>
              a.parteId === parte.id ||
              (parteCert._docId && a.parteId === parteCert._docId) ||
              (parteCert.albaranId && a.id === parteCert.albaranId)
            );
            fechaFirmaRespaldo = albLocal?.fechaCreacion;
            if (!fechaFirmaRespaldo) {
              const snapAlb = await getDocs(query(collection(db, 'albaranes'), where('parteId', '==', parte.id)));
              if (!snapAlb.empty) {
                fechaFirmaRespaldo = (snapAlb.docs[0].data() as any)?.fechaCreacion;
              }
            }
          } catch { /* fallback silencioso */ }
          if (fechaFirmaRespaldo) {
            parteCert = { ...parteCert, fechaFirmaCliente: fechaFirmaRespaldo };
          }
        }
        await generarCertificadoPDF(
          cliente, centro, parteCert, tecnicoNombre, (parte as any).estadoCertificado || undefined, sistemasDelCentro, equiposTodos,
          firmaCliente, firmaTecnico, nombreFirmante, false, empresaSeleccionada
        );
      }

      // 3. Albarán (Sin Valorar y/o Valorado según selección)
      if (downloadOptions.albaranSinValorar || downloadOptions.albaranValorado) {
        setDownloadProgress(88);
        setDownloadStepText('Generando Albarán...');
        await new Promise(r => setTimeout(r, 60));
        let numeroPedido = (parte as any).numeroPedido || '';
        let itemsAlbaranGuardado: any[] | undefined = undefined;
        let firmaClienteAlb = firmaCliente;
        let firmaTecnicoAlb = firmaTecnico;
        let nombreFirmanteAlb = nombreFirmante;
        let numMantAlb = numeroMantenimiento;
        let fechaAlb = parte.fechaCreacion;

        try {
          const albaranesCol = collection(db, 'albaranes');
          let q = query(albaranesCol, where('parteId', '==', parte.id));
          let snap = await getDocs(q);
          if (snap.empty && (parte as any)._docId && (parte as any)._docId !== parte.id) {
            q = query(albaranesCol, where('parteId', '==', (parte as any)._docId));
            snap = await getDocs(q);
          }
          let albData: any = null;
          if (!snap.empty) {
            // Priorizar el registro más reciente/completo con firmas e items
            const docsData = snap.docs.map(d => d.data());
            albData = docsData.find(a => Array.isArray(a.items) && a.items.length > 0 && a.firmaCliente) ||
              docsData.find(a => Array.isArray(a.items) && a.items.length > 0) ||
              docsData[0];
          } else {
            const localAlbs = JSON.parse(localStorage.getItem('firecheck_db_albaranes') || '[]');
            albData = localAlbs.find((a: any) =>
              a.parteId === parte.id ||
              ((parte as any)._docId && a.parteId === (parte as any)._docId) ||
              ((parte as any).albaranId && a.id === (parte as any).albaranId)
            );
          }

          if (albData) {
            if (albData.numeroPedido && !numeroPedido) numeroPedido = albData.numeroPedido;
            if (Array.isArray(albData.items) && albData.items.length > 0) {
              itemsAlbaranGuardado = albData.items;
            }
            if (albData.firmaCliente) firmaClienteAlb = albData.firmaCliente;
            if (albData.firmaTecnico) firmaTecnicoAlb = albData.firmaTecnico;
            if (albData.nombreFirmante) nombreFirmanteAlb = albData.nombreFirmante;
            if (albData.numeroMantenimiento) numMantAlb = albData.numeroMantenimiento;
            if (albData.fechaCreacion) fechaAlb = albData.fechaCreacion;
          }
        } catch (err) {
          console.error("Error fetching albaran for numeroPedido/items:", err);
        }

        if (downloadOptions.albaranSinValorar) {
          setDownloadStepText('Generando Albarán Sin Valorar...');
          const itemsSinValorar = itemsAlbaranGuardado
            ? itemsAlbaranGuardado.map((it: any) => ({ ...it, precioUnidad: 0, descuento: 0, subtotal: 0 }))
            : undefined;
          await generarAlbaranPDF(
            cliente, centro, equiposTodos, numMantAlb, tecnicoNombre,
            firmaClienteAlb, firmaTecnicoAlb, nombreFirmanteAlb, itemsSinValorar, empresaSeleccionada, false, 'ALBARÁN DE REVISIÓN', parte.periodicidad, sistemasDelCentro, numeroPedido, fechaAlb, true
          );
        }
        if (downloadOptions.albaranValorado) {
          setDownloadStepText('Generando Albarán Valorado...');
          let empresaAbanfoc: any = undefined;
          try {
            const empresasLocal = JSON.parse(localStorage.getItem('firecheck_db_empresas') || '[]');
            empresaAbanfoc = obtenerEmpresaAvanfoc(empresasLocal);
            if (!empresaAbanfoc) {
              const empSnap = await getDocs(collection(db, 'empresa'));
              const empList = empSnap.docs.map(d => ({ _docId: d.id, id: d.id, ...(d.data() as any) }));
              empresaAbanfoc = obtenerEmpresaAvanfoc(empList);
            }
          } catch (err) {
            console.error("Error resolviendo empresa ABANFOC para Albarán Valorado:", err);
          }
          await generarAlbaranPDF(
            cliente, centro, equiposTodos, numMantAlb, tecnicoNombre,
            firmaClienteAlb, firmaTecnicoAlb, nombreFirmanteAlb, itemsAlbaranGuardado, empresaAbanfoc || empresaSeleccionada, false, 'ALBARÁN DE REVISIÓN', parte.periodicidad, sistemasDelCentro, numeroPedido, fechaAlb, false
          );
        }
      }

      // 4. Contrato de Mantenimiento
      if (downloadOptions.contrato) {
        setDownloadProgress(95);
        setDownloadStepText('Generando Contrato de Mantenimiento...');
        await new Promise(r => setTimeout(r, 60));
        const systemsWithCounts = sistemasDelCentro.map(s => {
          const count = equiposTodos.filter(eq => eq.sistemaId === s.id).length;
          return {
            ...s,
            cantidadEquipos: count
          };
        });

        await generarContratoPDF(
          cliente,
          centro,
          systemsWithCounts,
          {
            numeroContrato: centro.numeroContrato || '',
            fechaInicio: centro.fechaInicioContrato || '',
            fechaFin: centro.fechaFinContrato || '',
            importeAnual: centro.importeAnualContrato || '',
            observaciones: centro.observacionesContrato || '',
            formaPago: (centro as any).formaPagoContrato || ''
          },
          empresaSeleccionada
        );
      }

      // 5. Reporte de Anomalías
      if (downloadOptions.reporteAnomalias) {
        setDownloadProgress(96);
        setDownloadStepText('Generando Reporte de Anomalías...');
        await new Promise(r => setTimeout(r, 60));
        await generarReporteAnomaliasPDF(
          cliente,
          centro,
          sistemasDelCentro,
          equiposTodos,
          numeroMantenimiento,
          parte.fechaCreacion || new Date().toISOString().slice(0, 10),
          tecnicoNombre,
          empresaSeleccionada,
          checklistItemsPorSistema
        );
      }

      // 6. Abrir formulario de Presupuesto solo con datos del mantenimiento y cliente (sin anomalías precargadas)
      let datosPresupuestoDesdeParte: {
        clienteId: string;
        nombreCliente: string;
        centroId: string;
        nombreCentro: string;
        numeroMantenimiento: string;
        titulo: string;
      } | null = null;
      if (downloadOptions.generarPresupuesto) {
        setDownloadProgress(98);
        setDownloadStepText('Preparando presupuesto con datos del mantenimiento y cliente...');
        await new Promise(r => setTimeout(r, 60));
        datosPresupuestoDesdeParte = {
          clienteId: cliente?.id || (cliente as any)?._docId || '',
          nombreCliente: cliente?.nombre || '',
          centroId: centro?.id || (centro as any)?._docId || '',
          nombreCentro: centro?.nombre || '',
          numeroMantenimiento: numeroMantenimiento || '',
          titulo: `Presupuesto mantenimiento ${numeroMantenimiento || ''} - ${centro?.nombre || cliente?.nombre || ''}`.trim()
        };
      }

      setDownloadProgress(100);
      const textoFinal = datosPresupuestoDesdeParte
        ? '¡Listo! Abriendo presupuesto con los datos del mantenimiento y cliente...'
        : '¡Documentos generados y descargados con éxito!';
      setDownloadStepText(textoFinal);
      setDownloadCompleted(true);

      setTimeout(() => {
        setIsGeneratingPDFs(false);
        setDownloadCompleted(false);
        setDownloadProgress(0);
        setDownloadStepText('');
        if (datosPresupuestoDesdeParte) {
          navigate('/presupuestos', {
            state: {
              nuevoPresupuestoDesdeParte: datosPresupuestoDesdeParte
            }
          });
        }
      }, datosPresupuestoDesdeParte ? 900 : 1400);

    } catch (error) {
      console.error('Error generando PDFs:', error);
      setIsGeneratingPDFs(false);
      alert('Hubo un error al generar los documentos. Ver consola.');
    }
  };

  const partesBaseConteo = partes.filter(p => {
    if (search) {
      const centro = getCentro(p.centroId);
      const cliente = getCliente(p.clienteId);
      const text = `${centro?.nombre || ''} ${cliente?.nombre || ''} ${centro?.poblacion || ''} ${getTipoRevision(p.periodicidad)}`.toLowerCase();
      if (!text.includes(search.toLowerCase())) return false;
    }
    if (!startDate && !endDate) return true;
    if (!p.fechaProgramada || typeof p.fechaProgramada !== 'string' || p.fechaProgramada.trim() === '') return false;
    const [d, m, y] = p.fechaProgramada.split('-').map(Number);
    const dateNum = y * 10000 + m * 100 + d;
    if (startDate) {
      const [sy, sm, sd] = startDate.split('-').map(Number);
      if (dateNum < sy * 10000 + sm * 100 + sd) return false;
    }
    if (endDate) {
      const [ey, em, ed] = endDate.split('-').map(Number);
      if (dateNum > ey * 10000 + em * 100 + ed) return false;
    }
    return true;
  });

  const countsPorEstado = {
    TODOS: partesBaseConteo.length,
    Abierto: partesBaseConteo.filter(p => {
      const st = (p.estado || '').trim();
      return st === 'Abierto' || st === 'Planificado' || st === '';
    }).length,
    'En revisión': partesBaseConteo.filter(p => {
      const st = (p.estado || '').trim();
      return st === 'En revisión' || st === 'En curso';
    }).length,
    Finalizado: partesBaseConteo.filter(p => (p.estado || '').trim() === 'Finalizado').length,
    Retimbrando: partesBaseConteo.filter(p => Boolean(tieneRetimbrePendiente(p) || (p.estado || '').trim() === 'Retimbrando')).length,
    'Pre-Cerrado': partesBaseConteo.filter(p => (p.estado || '').trim() === 'Pre-Cerrado').length,
    Cerrado: partesBaseConteo.filter(p => (p.estado || '').trim() === 'Cerrado').length,
  };

  const partesFiltrados = partes.filter(p => {
    // 1. Filtro por tipo de estado
    if (estadoFilter !== 'TODOS') {
      const st = (p.estado || '').trim();
      const esRetimbrando = Boolean(tieneRetimbrePendiente(p) || st === 'Retimbrando');
      if (estadoFilter === 'Retimbrando') {
        if (!esRetimbrando) return false;
      } else if (estadoFilter === 'Abierto') {
        if (st !== 'Abierto' && st !== 'Planificado' && st !== '') return false;
      } else if (estadoFilter === 'En revisión') {
        if (st !== 'En revisión' && st !== 'En curso') return false;
      } else if (estadoFilter === 'Finalizado') {
        if (st !== 'Finalizado') return false;
      } else if (estadoFilter === 'Pre-Cerrado') {
        if (st !== 'Pre-Cerrado') return false;
      } else if (estadoFilter === 'Cerrado') {
        if (st !== 'Cerrado') return false;
      }
    }

    // 2. Búsqueda por texto
    if (search) {
      const centro = getCentro(p.centroId);
      const cliente = getCliente(p.clienteId);
      const text = `${centro?.nombre || ''} ${cliente?.nombre || ''} ${centro?.poblacion || ''} ${getTipoRevision(p.periodicidad)}`.toLowerCase();
      if (!text.includes(search.toLowerCase())) return false;
    }

    return true;
  });

  // Show all parts, including those without a fechaProgramada
  const partesPlanificados = partesFiltrados.filter(p => {
    if (!startDate && !endDate) return true;
    if (!p.fechaProgramada || typeof p.fechaProgramada !== 'string' || p.fechaProgramada.trim() === '') return false;
    
    const [d, m, y] = p.fechaProgramada.split('-').map(Number);
    const dateNum = y * 10000 + m * 100 + d;
    
    let pass = true;
    if (startDate) {
      const [sy, sm, sd] = startDate.split('-').map(Number);
      const startNum = sy * 10000 + sm * 100 + sd;
      if (dateNum < startNum) pass = false;
    }
    if (endDate) {
      const [ey, em, ed] = endDate.split('-').map(Number);
      const endNum = ey * 10000 + em * 100 + ed;
      if (dateNum > endNum) pass = false;
    }
    return pass;
  }).sort((a, b) => {
    let comparison = 0;
    if (sortField === 'fecha') {
      const hasA = a.fechaProgramada && typeof a.fechaProgramada === 'string' && a.fechaProgramada.trim() !== '';
      const hasB = b.fechaProgramada && typeof b.fechaProgramada === 'string' && b.fechaProgramada.trim() !== '';
      if (!hasA && !hasB) {
        comparison = (a.fechaCreacion || '').localeCompare(b.fechaCreacion || '');
      } else if (!hasA) {
        comparison = 1;
      } else if (!hasB) {
        comparison = -1;
      } else {
        const [da, ma, ya] = (typeof a.fechaProgramada === 'string' ? a.fechaProgramada : '').split('-').map(Number);
        const [db, mb, yb] = (typeof b.fechaProgramada === 'string' ? b.fechaProgramada : '').split('-').map(Number);
        const numA = (ya || 0) * 10000 + (ma || 0) * 100 + (da || 0);
        const numB = (yb || 0) * 10000 + (mb || 0) * 100 + (db || 0);
        comparison = numA - numB;
      }
    } else if (sortField === 'cliente') {
      const clienteA = getCliente(a.clienteId)?.nombre || '';
      const clienteB = getCliente(b.clienteId)?.nombre || '';
      comparison = clienteA.localeCompare(clienteB, 'es', { sensitivity: 'base' });
    } else if (sortField === 'centro') {
      const centroA = getCentro(a.centroId)?.nombre || a.nombreCentro || '';
      const centroB = getCentro(b.centroId)?.nombre || b.nombreCentro || '';
      comparison = centroA.localeCompare(centroB, 'es', { sensitivity: 'base' });
    } else if (sortField === 'poblacion') {
      const pobA = getCentro(a.centroId)?.poblacion || '';
      const pobB = getCentro(b.centroId)?.poblacion || '';
      comparison = pobA.localeCompare(pobB, 'es', { sensitivity: 'base' });
    } else if (sortField === 'tipo') {
      const tipoA = getTipoRevision(a.periodicidad);
      const tipoB = getTipoRevision(b.periodicidad);
      comparison = tipoA.localeCompare(tipoB, 'es', { sensitivity: 'base' });
    }

    return sortOrder === 'asc' ? comparison : -comparison;
  });

  const partesAMostrar = limitePartes === 'todos'
    ? partesPlanificados
    : partesPlanificados.slice(0, Number(limitePartes));

  return (
    <div className="min-h-screen bg-[#F8FAFC] px-3 sm:px-6 lg:px-8 py-4 sm:py-6">
        {/* Header */}
        <div className="mb-5 sm:mb-6">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 w-full text-center lg:text-left">
            <div className="px-12 lg:px-0">
              <h1 className="text-xl sm:text-2xl font-black text-zinc-950 tracking-tight flex items-center justify-center lg:justify-start gap-2">
                Partes de Revisión
              </h1>
              <p className="text-xs font-semibold text-zinc-500 mt-1">Gestión, seguimiento y precierre de partes de revisión en los clientes.</p>
            </div>
            
            <div className="flex flex-col xl:flex-row xl:items-center gap-2.5 w-full xl:w-auto min-w-0">
              <div className="flex items-center justify-between xl:justify-start gap-1.5 bg-white px-2.5 rounded-xl border border-zinc-200/80 shadow-sm w-full xl:w-auto shrink-0 h-10 min-w-0">
                <CalendarDays className="w-4 h-4 text-zinc-400 shrink-0" />
                <input 
                  type="date" 
                  value={startDate} 
                  onChange={e => setStartDate(e.target.value)} 
                  className="text-xs outline-none text-zinc-600 bg-transparent border-0 flex-1 min-w-0 xl:w-[110px] xl:flex-none"
                  title="Fecha inicial"
                />
                <span className="text-zinc-400 text-sm shrink-0">a</span>
                <input 
                  type="date" 
                  value={endDate} 
                  onChange={e => setEndDate(e.target.value)} 
                  className="text-xs outline-none text-zinc-650 bg-transparent border-0 flex-1 min-w-0 xl:w-[110px] xl:flex-none"
                  title="Fecha final"
                />
                {(startDate || endDate) && (
                  <button 
                    onClick={() => { setStartDate(''); setEndDate(''); }}
                    className="ml-1 p-1 text-zinc-400 hover:text-red-500 hover:bg-red-50 rounded-md transition-colors shrink-0"
                    title="Limpiar fechas"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 xl:flex xl:items-center gap-2 w-full xl:w-auto min-w-0">
                {/* Buscador */}
                <div className="relative w-full xl:w-64 min-w-0 h-10">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400 z-10" />
                  <input
                    type="text"
                    placeholder="Buscar partes..."
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                    className="w-full h-full pl-9 pr-3 bg-white border border-zinc-200/80 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-red-500/10 focus:border-red-500 transition-all text-zinc-955 shadow-sm"
                  />
                </div>

                {/* Filtro por Estado con Indicador de Color (A la derecha) */}
                {(() => {
                  const opcionesEstado = [
                    { value: 'TODOS', label: 'Todos los estados', count: countsPorEstado.TODOS, colorClass: '' },
                    { value: 'Abierto', label: 'Planificado', count: countsPorEstado.Abierto, colorClass: 'bg-zinc-400 shadow-[0_0_8px_rgba(161,161,170,0.8)]' },
                    { value: 'En revisión', label: 'En curso', count: countsPorEstado['En revisión'], colorClass: 'bg-yellow-500 shadow-[0_0_8px_rgba(234,179,8,0.8)]' },
                    { value: 'Finalizado', label: 'Finalizado (Firmado)', count: countsPorEstado.Finalizado, colorClass: 'bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.8)]' },
                    { value: 'Retimbrando', label: 'Retimbrando', count: countsPorEstado.Retimbrando, colorClass: 'bg-red-600 shadow-[0_0_12px_rgba(220,38,38,0.9)] animate-pulse' },
                    { value: 'Pre-Cerrado', label: 'Pre-cerrado', count: countsPorEstado['Pre-Cerrado'], colorClass: 'bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.8)]' },
                    { value: 'Cerrado', label: 'Cerrado', count: countsPorEstado.Cerrado, colorClass: 'bg-black shadow-[0_0_8px_rgba(0,0,0,0.6)]' },
                  ];
                  const selectedOption = opcionesEstado.find(o => o.value === estadoFilter) || opcionesEstado[0];

                  return (
                    <div className="relative w-full xl:w-auto shrink-0 min-w-0 h-10" ref={filterRef}>
                      <button
                        type="button"
                        onClick={() => setIsFilterOpen(!isFilterOpen)}
                        className="w-full xl:w-auto h-full px-2.5 sm:px-3.5 bg-white border border-zinc-200/80 rounded-xl text-xs flex items-center justify-between gap-2 text-zinc-900 shadow-sm font-medium hover:border-zinc-300 transition-all min-w-0 xl:min-w-[235px]"
                        title="Filtrar partes por estado"
                      >
                        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                          <Filter className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-zinc-400 shrink-0" />
                          {selectedOption.colorClass && (
                            <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${selectedOption.colorClass}`} />
                          )}
                          <span className="truncate font-semibold text-zinc-900">{selectedOption.label}</span>
                          <span className="hidden sm:inline-flex px-2 py-0.5 rounded-md text-xs font-black bg-zinc-100 text-zinc-800 border border-zinc-200/90 shrink-0 shadow-2xs">
                            ( {selectedOption.count} )
                          </span>
                        </div>
                        <ChevronDown className={`w-4 h-4 text-zinc-400 shrink-0 transition-transform duration-200 ${isFilterOpen ? 'rotate-180' : ''}`} />
                      </button>

                      {isFilterOpen && (
                        <div className="absolute right-0 top-full mt-1 bg-white border border-zinc-200 rounded-xl shadow-xl z-50 py-1.5 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-150 min-w-[235px] sm:min-w-[250px]">
                          {opcionesEstado.map((op) => (
                            <button
                              key={op.value}
                              type="button"
                              onClick={() => {
                                setEstadoFilter(op.value);
                                setIsFilterOpen(false);
                              }}
                              className={`w-full px-3.5 py-2.5 text-left text-xs font-semibold flex items-center gap-2.5 transition-colors ${
                                estadoFilter === op.value
                                  ? 'bg-red-50 text-red-700 font-bold'
                                  : 'text-zinc-700 hover:bg-zinc-50'
                              }`}
                            >
                              {op.colorClass ? (
                                <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${op.colorClass}`} />
                              ) : (
                                <span className="w-2.5 h-2.5 rounded-full border border-zinc-300 shrink-0" />
                              )}
                              <span className="flex-1">{op.label}</span>
                              <span className={`text-[11px] px-1.5 py-0.5 rounded-md font-extrabold shrink-0 ${
                                estadoFilter === op.value
                                  ? 'bg-red-100 text-red-800'
                                  : 'bg-zinc-100 text-zinc-700'
                              }`}>
                                ( {op.count} )
                              </span>
                              {estadoFilter === op.value && <Check className="w-3.5 h-3.5 text-red-600 shrink-0" />}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-3xl shadow-xl border border-zinc-200/85 overflow-hidden">
          {partesPlanificados.length === 0 ? (
            <div className="text-center py-16">
              <FileText className="w-12 h-12 text-zinc-300 mx-auto mb-4" />
              <p className="text-zinc-500 font-medium">No hay partes de trabajo planificados</p>
              <p className="text-zinc-400 text-sm mt-1">
                Los partes aparecerán aquí cuando se programen trabajos en el calendario de Planificación
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="bg-zinc-200/90 border-b border-zinc-300 text-[11px] font-extrabold uppercase tracking-wider text-zinc-700">
                    <th 
                      onClick={() => handleSort('cliente')} 
                      className="px-6 py-3.5 text-left whitespace-nowrap cursor-pointer hover:text-zinc-950 transition-colors select-none group"
                      title="Ordenar por cliente"
                    >
                      <div className="inline-flex items-center gap-1.5">
                        <Building2 className="w-3.5 h-3.5 text-zinc-500" />
                        <span>Cliente / Centro</span>
                        {sortField === 'cliente' ? (
                          sortOrder === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-red-600 stroke-[2.5]" /> : <ArrowDown className="w-3.5 h-3.5 text-red-600 stroke-[2.5]" />
                        ) : (
                          <ArrowUpDown className="w-3.5 h-3.5 text-zinc-400 group-hover:text-zinc-600 transition-colors" />
                        )}
                      </div>
                    </th>
                    <th 
                      onClick={() => handleSort('centro')} 
                      className="px-6 py-3.5 text-left whitespace-nowrap cursor-pointer hover:text-zinc-950 transition-colors select-none group"
                      title="Ordenar por centro"
                    >
                      <div className="inline-flex items-center gap-1.5">
                        <Building2 className="w-3.5 h-3.5 text-zinc-500" />
                        <span>Información del parte</span>
                        {sortField === 'centro' ? (
                          sortOrder === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-red-600 stroke-[2.5]" /> : <ArrowDown className="w-3.5 h-3.5 text-red-600 stroke-[2.5]" />
                        ) : (
                          <ArrowUpDown className="w-3.5 h-3.5 text-zinc-400 group-hover:text-zinc-600 transition-colors" />
                        )}
                      </div>
                    </th>
                    <th 
                      onClick={() => handleSort('poblacion')} 
                      className="px-6 py-3.5 text-left whitespace-nowrap cursor-pointer hover:text-zinc-950 transition-colors select-none group"
                      title="Ordenar por población"
                    >
                      <div className="inline-flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-zinc-500" />
                        <span>Población</span>
                        {sortField === 'poblacion' ? (
                          sortOrder === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-red-600 stroke-[2.5]" /> : <ArrowDown className="w-3.5 h-3.5 text-red-600 stroke-[2.5]" />
                        ) : (
                          <ArrowUpDown className="w-3.5 h-3.5 text-zinc-400 group-hover:text-zinc-600 transition-colors" />
                        )}
                      </div>
                    </th>
                    <th 
                      onClick={() => handleSort('fecha')} 
                      className="px-6 py-3.5 text-left whitespace-nowrap cursor-pointer hover:text-zinc-950 transition-colors select-none group"
                      title="Ordenar por fecha planificada"
                    >
                      <div className="inline-flex items-center gap-1.5">
                        <CalendarDays className="w-3.5 h-3.5 text-zinc-500" />
                        <span>Fecha Planificada</span>
                        {sortField === 'fecha' ? (
                          sortOrder === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-red-600 stroke-[2.5]" /> : <ArrowDown className="w-3.5 h-3.5 text-red-600 stroke-[2.5]" />
                        ) : (
                          <ArrowUpDown className="w-3.5 h-3.5 text-zinc-400 group-hover:text-zinc-600 transition-colors" />
                        )}
                      </div>
                    </th>
                    <th 
                      onClick={() => handleSort('tipo')} 
                      className="px-6 py-3.5 text-left whitespace-nowrap cursor-pointer hover:text-zinc-950 transition-colors select-none group"
                      title="Ordenar por tipo de revisión"
                    >
                      <div className="inline-flex items-center gap-1.5">
                        <FileText className="w-3.5 h-3.5 text-zinc-500" />
                        <span>Tipo Revisión</span>
                        {sortField === 'tipo' ? (
                          sortOrder === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-red-600 stroke-[2.5]" /> : <ArrowDown className="w-3.5 h-3.5 text-red-600 stroke-[2.5]" />
                        ) : (
                          <ArrowUpDown className="w-3.5 h-3.5 text-zinc-400 group-hover:text-zinc-600 transition-colors" />
                        )}
                      </div>
                    </th>
                    <th className="px-6 py-3.5 text-left text-[11px] font-extrabold uppercase tracking-wider text-zinc-700 whitespace-nowrap">
                      Estado
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200">
                  {partesAMostrar.map((parte, index) => {
                    const centro = getCentro(parte.centroId);
                    const cliente = getCliente(parte.clienteId);
                    return (
                      <tr 
                        key={parte.id} 
                        onClick={() => setAccionesModalItem(parte)}
                        className={`transition-all duration-150 group cursor-pointer ${index % 2 === 0 ? 'bg-white' : 'bg-slate-100/80'} hover:bg-amber-100/90 hover:shadow-xs`}
                      >
                        <td className="px-6 py-2.5">
                          <div>
                            <p className="font-medium text-zinc-800 text-sm">
                              {cliente?.nombre || '—'}
                            </p>
                            <p className="text-xs font-normal text-zinc-500 mt-0.5">
                              {centro?.nombre || parte.nombreCentro || '—'}
                            </p>
                          </div>
                        </td>
                        <td className="px-6 py-2.5">
                          <p className="text-xs font-mono font-medium text-zinc-700">
                            {centro?.id || '—'}
                          </p>
                          <p className="text-[11px] font-mono text-blue-600 font-bold mt-0.5">
                            {(parte as any).numeroMantenimiento || parte.id}
                          </p>
                        </td>
                        <td className="px-6 py-2.5">
                          <p className="text-sm text-zinc-600">
                            {centro?.poblacion || '—'}
                          </p>
                        </td>
                        <td className="px-6 py-2.5">
                          <p className="text-sm font-medium text-zinc-800">
                            {formatFecha(parte.fechaProgramada)}
                          </p>
                        </td>
                        <td className="px-6 py-2.5">
                          <div className="flex flex-col items-start gap-1">
                            <span className={`inline-block px-3 py-1 text-[11px] font-bold rounded-full border ${getRevisionColor(parte.periodicidad)}`}>
                              {getTipoRevision(parte.periodicidad)}
                            </span>
                            {(() => {
                              const alertasExt = alertasExtintoresPorCentro[parte.centroId] ||
                                                 (centro?._docId ? alertasExtintoresPorCentro[centro._docId] : undefined) ||
                                                 (centro?.id ? alertasExtintoresPorCentro[centro.id] : undefined);
                              const alertasBie = alertasBiesPorCentro[parte.centroId] ||
                                                 (centro?._docId ? alertasBiesPorCentro[centro._docId] : undefined) ||
                                                 (centro?.id ? alertasBiesPorCentro[centro.id] : undefined);

                              const hasExtAlerts = alertasExt && (alertasExt.caducados20 > 0 || alertasExt.retimbres5 > 0);
                              const hasBieAlerts = alertasBie && (alertasBie.caducados20 > 0 || alertasBie.pruebasHidraulicas5 > 0);

                              if (!hasExtAlerts && !hasBieAlerts) return null;

                              return (
                                <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                                  {alertasExt && alertasExt.caducados20 > 0 && (
                                    <span 
                                      className="inline-flex items-center text-[11px] font-extrabold text-red-600 bg-red-50 px-2 py-0.5 rounded-md border border-red-200 shadow-xs"
                                      title={`${alertasExt.caducados20} extintores caducados de más de 20 años`}
                                    >
                                      Ext+20 años: {alertasExt.caducados20} und.
                                    </span>
                                  )}
                                  {alertasExt && alertasExt.retimbres5 > 0 && (
                                    <span 
                                      className="inline-flex items-center text-[11px] font-extrabold text-red-600 bg-red-50 px-2 py-0.5 rounded-md border border-red-200 shadow-xs"
                                      title={`${alertasExt.retimbres5} extintores para retimbrar (más de 5 años)`}
                                    >
                                      RT: {alertasExt.retimbres5} und.
                                    </span>
                                  )}
                                  {alertasBie && alertasBie.caducados20 > 0 && (
                                    <span 
                                      className="inline-flex items-center text-[11px] font-extrabold text-red-600 bg-red-50 px-2 py-0.5 rounded-md border border-red-200 shadow-xs"
                                      title={`${alertasBie.caducados20} BIEs caducados de más de 20 años`}
                                    >
                                      Bie+20 años: {alertasBie.caducados20} und.
                                    </span>
                                  )}
                                  {alertasBie && alertasBie.pruebasHidraulicas5 > 0 && (
                                    <span 
                                      className="inline-flex items-center text-[11px] font-extrabold text-red-600 bg-red-50 px-2 py-0.5 rounded-md border border-red-200 shadow-xs"
                                      title={`${alertasBie.pruebasHidraulicas5} BIEs para prueba hidráulica (más de 5 años)`}
                                    >
                                      PH: {alertasBie.pruebasHidraulicas5} und.
                                    </span>
                                  )}
                                </div>
                              );
                            })()}
                          </div>
                        </td>
                        <td className="px-6 py-2.5 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            {tieneRetimbrePendiente(parte) && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setParteDevolucionRetimbre(parte);
                                  setPasoConfirmacionRetimbre(1);
                                }}
                                className="w-2.5 h-2.5 rounded-full shrink-0 bg-red-600 shadow-[0_0_12px_rgba(220,38,38,0.9)] animate-pulse cursor-pointer hover:scale-125 transition-transform"
                                title="Extintores retirados para retimbrar pendientes de devolver (Haz clic aquí cuando se hayan devuelto)"
                              />
                            )}
                            <div 
                              className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                                parte.estado === 'Cerrado'
                                  ? 'bg-black shadow-[0_0_8px_rgba(0,0,0,0.6)]'
                                  : parte.estado === 'Pre-Cerrado'
                                    ? 'bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.8)]'
                                    : parte.estado === 'Finalizado'
                                      ? 'bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.8)]'
                                      : parte.estado === 'En revisión' 
                                        ? 'bg-yellow-500 shadow-[0_0_8px_rgba(234,179,8,0.8)]' 
                                        : 'bg-zinc-400 shadow-[0_0_8px_rgba(161,161,170,0.8)]'
                              }`} 
                              title={
                                parte.estado === 'Cerrado'
                                  ? "Revisión Cerrada"
                                  : parte.estado === 'Finalizado'
                                    ? "Revisión Finalizada"
                                    : parte.estado === 'Pre-Cerrado'
                                      ? "Revisión Pre-Cerrada (Firmada)" 
                                      : parte.estado === 'En revisión' 
                                        ? "Revisión Empezada" 
                                        : "Planificado"
                              }
                            />
                            <span className="text-xs font-semibold text-zinc-700">
                              {parte.estado === 'Cerrado'
                                ? 'Cerrado'
                                : parte.estado === 'Pre-Cerrado'
                                  ? 'Pre-Cerrado'
                                  : parte.estado === 'Finalizado'
                                    ? 'Finalizado'
                                    : parte.estado === 'En revisión'
                                      ? 'En revisión'
                                      : 'Planificado'}
                            </span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="mt-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-zinc-600 bg-white px-5 py-3.5 rounded-2xl border border-zinc-200/80 shadow-xs">
          <div className="font-bold text-zinc-800 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-red-500 shrink-0"></span>
            {limitePartes === 'todos' ? (
              <span>Mostrando todos los partes ({partesPlanificados.length} en total)</span>
            ) : (
              <span>
                Mostrando los {Math.min(Number(limitePartes), partesPlanificados.length)} últimos partes
                {partesPlanificados.length > Number(limitePartes) && (
                  <span className="text-zinc-400 font-normal ml-1">
                    (de {partesPlanificados.length} partes en total)
                  </span>
                )}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <span className="text-zinc-500 font-semibold uppercase text-[11px] tracking-wider">Mostrar:</span>
            <select
              value={limitePartes}
              onChange={(e) => setLimitePartes(e.target.value === 'todos' ? 'todos' : Number(e.target.value))}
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

      {/* Modal de Devolución de Extintores Retirados para Retimbrar (2 pasos) */}
      {parteDevolucionRetimbre && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-200 border border-zinc-100">
            {/* Cabecera */}
            <div className="flex items-center justify-between p-5 border-b border-zinc-100 bg-red-50/60">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-red-100 flex items-center justify-center text-red-600 shadow-sm shrink-0">
                  <span className="w-3.5 h-3.5 rounded-full bg-red-600 shadow-[0_0_12px_rgba(220,38,38,0.9)] animate-pulse" />
                </div>
                <div>
                  <h3 className="font-bold text-zinc-900 text-lg leading-tight">
                    {pasoConfirmacionRetimbre === 1 ? 'Devolución de Extintores' : 'Confirmar Devolución'}
                  </h3>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    Parte: {(parteDevolucionRetimbre as any).numeroMantenimiento || parteDevolucionRetimbre.id}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (!isUpdatingRetimbre) {
                    setParteDevolucionRetimbre(null);
                    setPasoConfirmacionRetimbre(1);
                  }
                }}
                disabled={isUpdatingRetimbre}
                className="p-2 -mr-2 text-zinc-400 hover:text-zinc-600 hover:bg-zinc-100 rounded-full transition-colors disabled:opacity-50"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Cuerpo */}
            <div className="p-6 space-y-4">
              {(() => {
                const cCentro = getCentro(parteDevolucionRetimbre.centroId);
                const cCliente = getCliente(parteDevolucionRetimbre.clienteId);
                return (
                  <div className="bg-zinc-50 rounded-2xl p-4 border border-zinc-200/80 space-y-2 text-xs">
                    <div>
                      <span className="text-zinc-400 font-medium block">Cliente:</span>
                      <span className="font-bold text-zinc-800 text-sm">{cCliente?.nombre || '—'}</span>
                    </div>
                    <div>
                      <span className="text-zinc-400 font-medium block">Centro / Lugar:</span>
                      <span className="font-semibold text-zinc-800">{cCentro?.nombre || parteDevolucionRetimbre.nombreCentro || '—'}</span>
                    </div>
                  </div>
                );
              })()}

              {pasoConfirmacionRetimbre === 1 ? (
                <div className="bg-red-50/70 border border-red-200 rounded-2xl p-4 text-center space-y-1.5">
                  <p className="text-sm font-bold text-zinc-900">
                    ¿Ya se han devuelto los extintores que se retiraron para retimbrar?
                  </p>
                  <p className="text-xs text-zinc-600">
                    Si respondes <strong>Sí</strong>, se te pedirá confirmación antes de quitar el aviso rojo.
                  </p>
                </div>
              ) : (
                <div className="bg-amber-50 border border-amber-300 rounded-2xl p-4 text-center space-y-1.5">
                  <p className="text-sm font-bold text-amber-950">
                    ¿Confirmas que los extintores retimbrados ya han sido entregados al cliente?
                  </p>
                  <p className="text-xs text-amber-800">
                    Al confirmar, se eliminará definitivamente la bola roja de aviso en este parte.
                  </p>
                </div>
              )}
            </div>

            {/* Botones */}
            <div className="flex items-center justify-end gap-3 p-5 border-t border-zinc-100 bg-zinc-50/60">
              {pasoConfirmacionRetimbre === 1 ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setParteDevolucionRetimbre(null);
                      setPasoConfirmacionRetimbre(1);
                    }}
                    className="flex-1 px-5 py-2.5 rounded-xl border border-zinc-300 text-zinc-700 font-bold text-sm hover:bg-zinc-100 transition-colors cursor-pointer"
                  >
                    No
                  </button>
                  <button
                    type="button"
                    onClick={() => setPasoConfirmacionRetimbre(2)}
                    className="flex-1 px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-sm transition-all shadow-md shadow-red-600/20 cursor-pointer"
                  >
                    Sí
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setPasoConfirmacionRetimbre(1)}
                    disabled={isUpdatingRetimbre}
                    className="flex-1 px-5 py-2.5 rounded-xl border border-zinc-300 text-zinc-700 font-bold text-sm hover:bg-zinc-100 transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={confirmarDevolucionRetimbre}
                    disabled={isUpdatingRetimbre}
                    className="flex-1 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm transition-all shadow-md shadow-emerald-600/20 flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                  >
                    {isUpdatingRetimbre ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Confirmando...</span>
                      </>
                    ) : (
                      <>
                        <Check className="w-4 h-4" />
                        <span>Confirmar</span>
                      </>
                    )}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal de Confirmación para Mover Parte a Papelera */}
      {parteAEliminar && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-200 border border-zinc-100">
            {/* Cabecera */}
            <div className="flex items-center justify-between p-5 border-b border-zinc-100 bg-red-50/50">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-red-100 flex items-center justify-center text-red-600 shadow-sm shrink-0">
                  <Trash2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-zinc-900 text-lg leading-tight">
                    ¿Eliminar parte de trabajo?
                  </h3>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    Se moverá a la papelera con opción de recuperarlo
                  </p>
                </div>
              </div>
              <button 
                onClick={() => !isDeletingParte && setParteAEliminar(null)}
                disabled={isDeletingParte}
                className="p-2 -mr-2 text-zinc-400 hover:text-zinc-600 hover:bg-zinc-100 rounded-full transition-colors disabled:opacity-50"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Cuerpo con detalles del parte */}
            <div className="p-6 space-y-4">
              {(() => {
                const cCentro = getCentro(parteAEliminar.centroId);
                const cCliente = getCliente(parteAEliminar.clienteId);
                const numMantenimiento = (parteAEliminar as any).numeroMantenimiento || parteAEliminar.id;
                return (
                  <div className="bg-zinc-50 rounded-2xl p-4 border border-zinc-200/80 space-y-2.5 text-sm">
                    <div className="flex items-start justify-between gap-2 pb-2 border-b border-zinc-200/60">
                      <div>
                        <span className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider block">Parte / Mantenimiento</span>
                        <span className="font-bold text-zinc-900 font-mono text-base">{numMantenimiento}</span>
                      </div>
                      <span className={`px-2.5 py-1 text-[11px] font-extrabold rounded-full border ${
                        parteAEliminar.estado === 'Pre-Cerrado'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : parteAEliminar.estado === 'Cerrado'
                            ? 'bg-zinc-900 text-white border-zinc-900'
                            : parteAEliminar.estado === 'Finalizado'
                              ? 'bg-blue-50 text-blue-700 border-blue-200'
                              : 'bg-amber-50 text-amber-700 border-amber-200'
                      }`}>
                        {parteAEliminar.estado}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 gap-2 pt-1 text-xs">
                      <div>
                        <span className="text-zinc-400 font-medium block">Cliente:</span>
                        <span className="font-semibold text-zinc-800">{cCliente?.nombre || '—'}</span>
                      </div>
                      <div>
                        <span className="text-zinc-400 font-medium block">Centro / Lugar:</span>
                        <span className="font-semibold text-zinc-800">{cCentro?.nombre || parteAEliminar.nombreCentro || '—'}</span>
                      </div>
                      <div className="flex items-center justify-between pt-1 text-[11px] text-zinc-500">
                        <span>Tipo: <strong className="text-zinc-700">{getTipoRevision(parteAEliminar.periodicidad)}</strong></span>
                        <span>Fecha: <strong className="text-zinc-700">{formatFecha(parteAEliminar.fechaProgramada)}</strong></span>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Mensaje informativo de recuperación */}
              <div className="bg-amber-50/80 border border-amber-200 rounded-2xl p-3.5 flex items-start gap-3 text-xs text-amber-900">
                <RotateCcw className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <p className="leading-relaxed">
                  Este parte se trasladará a la <strong>Papelera de reciclaje</strong>. Podrás restaurarlo íntegramente con todos sus datos y revisiones en cualquier momento durante los próximos <strong>100 días</strong>.
                </p>
              </div>
            </div>

            {/* Acciones */}
            <div className="flex items-center justify-end gap-3 p-5 border-t border-zinc-100 bg-zinc-50/60">
              <button
                type="button"
                onClick={() => setParteAEliminar(null)}
                disabled={isDeletingParte}
                className="px-5 py-2.5 rounded-xl border border-zinc-300 text-zinc-700 font-bold text-sm hover:bg-zinc-100 transition-colors disabled:opacity-50 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={confirmarEliminarParte}
                disabled={isDeletingParte}
                className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-sm transition-all shadow-md shadow-red-600/20 flex items-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                {isDeletingParte ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Moviendo...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-4 h-4" />
                    <span>Sí, mover a papelera</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL FLOTANTE DE ACCIONES RÁPIDAS DEL PARTE DE TRABAJO */}
      {accionesModalItem && (() => {
        const centroModal = getCentro(accionesModalItem.centroId);
        const clienteModal = getCliente(accionesModalItem.clienteId);
        const clienteNombre = clienteModal?.nombre || '—';
        const centroNombre = centroModal?.nombre || accionesModalItem.nombreCentro || '—';
        const numParte = (accionesModalItem as any).numeroMantenimiento || accionesModalItem.id;

        return (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-[9999] animate-in fade-in duration-200">
            <div className="bg-white rounded-3xl w-full max-w-lg shadow-2xl flex flex-col overflow-hidden animate-in zoom-in-95 duration-200 border border-slate-100">
              {/* Cabecera */}
              <div className="px-6 py-5 bg-slate-900 text-white flex items-center justify-between">
                <div className="flex items-center gap-3 min-w-0 pr-2">
                  <div className="w-10 h-10 rounded-2xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
                    <HandOptionsIcon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-extrabold text-base truncate">
                      Acciones del Parte de Trabajo
                    </h3>
                    <p className="text-xs text-slate-300 truncate">
                      {clienteNombre} • {centroNombre}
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

              {/* Resumen */}
              <div className="p-6 space-y-4">
                <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4 flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-mono font-bold text-blue-700 bg-blue-50 border border-blue-200 px-2.5 py-1 rounded-lg">
                      Parte: {numParte}
                    </span>
                    <span className={`inline-block px-3 py-1 text-[11px] font-bold rounded-full border ${getRevisionColor(accionesModalItem.periodicidad)}`}>
                      {getTipoRevision(accionesModalItem.periodicidad)}
                    </span>
                  </div>

                  <div>
                    <p className="text-sm font-bold text-slate-900">{clienteNombre}</p>
                    <p className="text-xs font-medium text-slate-600 mt-0.5">{centroNombre}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 pt-1 border-t border-slate-200/60">
                    {centroModal?.poblacion && (
                      <div className="flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>{centroModal.poblacion}</span>
                      </div>
                    )}
                    <div className="flex items-center gap-1">
                      <CalendarDays className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>{formatFecha(accionesModalItem.fechaProgramada)}</span>
                    </div>
                    <div className="flex items-center gap-1.5 ml-auto">
                      <span className={`w-2 h-2 rounded-full ${
                        accionesModalItem.estado === 'Cerrado'
                          ? 'bg-black shadow-[0_0_8px_rgba(0,0,0,0.6)]'
                          : accionesModalItem.estado === 'Pre-Cerrado'
                            ? 'bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.8)]'
                            : accionesModalItem.estado === 'Finalizado'
                              ? 'bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.8)]'
                              : accionesModalItem.estado === 'En revisión' 
                                ? 'bg-yellow-500 shadow-[0_0_8px_rgba(234,179,8,0.8)]' 
                                : 'bg-zinc-400 shadow-[0_0_8px_rgba(161,161,170,0.8)]'
                      }`} />
                      <span className="font-semibold text-slate-700">
                        {accionesModalItem.estado === 'Cerrado'
                          ? 'Cerrado'
                          : accionesModalItem.estado === 'Pre-Cerrado'
                            ? 'Pre-Cerrado'
                            : accionesModalItem.estado === 'Finalizado'
                              ? 'Finalizado'
                              : accionesModalItem.estado === 'En revisión'
                                ? 'En revisión'
                                : 'Planificado'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Botones de acción */}
                <div className="grid grid-cols-1 gap-2.5 pt-1">
                  {/* Ver / Revisar Parte */}
                  <button
                    type="button"
                    onClick={() => {
                      const item = accionesModalItem;
                      setAccionesModalItem(null);
                      irARevision(item);
                    }}
                    className="w-full flex items-center gap-3 p-3.5 rounded-2xl border border-slate-200 hover:border-blue-300 bg-white hover:bg-blue-50/50 text-slate-700 hover:text-blue-900 transition-all font-semibold text-xs cursor-pointer group shadow-2xs"
                  >
                    <div className="w-9 h-9 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                      {(accionesModalItem.estado === 'Pre-Cerrado' || accionesModalItem.estado === 'Finalizado' || accionesModalItem.estado === 'Cerrado') ? (
                        <Eye className="w-4 h-4" />
                      ) : (
                        <Search className="w-4 h-4" />
                      )}
                    </div>
                    <div className="text-left flex-1 min-w-0">
                      <div className="font-bold text-slate-800 group-hover:text-blue-900">
                        {(accionesModalItem.estado === 'Pre-Cerrado' || accionesModalItem.estado === 'Finalizado' || accionesModalItem.estado === 'Cerrado') ? "Ver / Revisar Parte Finalizado" : "Abrir / Continuar Revisión"}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        Acceder al checklist y datos del parte de trabajo
                      </div>
                    </div>
                  </button>

                  {/* Descarga de Documentos */}
                  <button
                    type="button"
                    onClick={() => {
                      const item = accionesModalItem;
                      setAccionesModalItem(null);
                      openDownloadModal(item);
                    }}
                    className="w-full flex items-center gap-3 p-3.5 rounded-2xl border border-slate-200 hover:border-amber-300 bg-white hover:bg-amber-50/50 text-slate-700 hover:text-amber-900 transition-all font-semibold text-xs cursor-pointer group shadow-2xs"
                  >
                    <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                      <Download className="w-4 h-4" />
                    </div>
                    <div className="text-left flex-1 min-w-0">
                      <div className="font-bold text-slate-800 group-hover:text-amber-900">
                        Descargar Documentos Oficiales
                      </div>
                      <div className="text-[11px] text-slate-400">
                        Generar Acta de Revisión, Certificado y Albarán PDF
                      </div>
                    </div>
                  </button>

                  {/* Confirmar Devolución de Retimbre si aplica */}
                  {tieneRetimbrePendiente(accionesModalItem) && (
                    <button
                      type="button"
                      onClick={() => {
                        const item = accionesModalItem;
                        setAccionesModalItem(null);
                        setParteDevolucionRetimbre(item);
                        setPasoConfirmacionRetimbre(1);
                      }}
                      className="w-full flex items-center gap-3 p-3.5 rounded-2xl border border-red-200 hover:border-red-300 bg-red-50/40 hover:bg-red-50 text-red-700 transition-all font-semibold text-xs cursor-pointer group shadow-2xs"
                    >
                      <div className="w-9 h-9 rounded-xl bg-red-600 text-white flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform animate-pulse">
                        <RotateCcw className="w-4 h-4" />
                      </div>
                      <div className="text-left flex-1 min-w-0">
                        <div className="font-bold text-red-900">
                          Confirmar Devolución de Extintores
                        </div>
                        <div className="text-[11px] text-red-600">
                          Finalizar estado retimbrando tras devolver los equipos al cliente
                        </div>
                      </div>
                    </button>
                  )}

                  {/* Eliminar Parte */}
                  <button
                    type="button"
                    onClick={() => {
                      const item = accionesModalItem;
                      setAccionesModalItem(null);
                      eliminarParte(item);
                    }}
                    className="w-full flex items-center gap-3 p-3.5 rounded-2xl border border-slate-200 hover:border-red-300 bg-white hover:bg-red-50/40 text-slate-700 hover:text-red-700 transition-all font-semibold text-xs cursor-pointer group shadow-2xs"
                  >
                    <div className="w-9 h-9 rounded-xl bg-red-100 text-red-700 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                      <Trash2 className="w-4 h-4" />
                    </div>
                    <div className="text-left flex-1 min-w-0">
                      <div className="font-bold text-red-900">
                        Eliminar Parte de Trabajo
                      </div>
                      <div className="text-[11px] text-red-500">
                        Mover este parte a la papelera
                      </div>
                    </div>
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Modal de Opciones de Descarga PDF */}
      {showDownloadModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-200 max-h-[92vh] flex flex-col">
            <div className="flex items-center justify-between p-5 border-b border-zinc-100 bg-white shrink-0">
              <h3 className="font-bold text-zinc-800 text-lg flex items-center gap-2">
                <FileText className="w-5 h-5 text-red-500" />
                Descargar Documentos
              </h3>
              <button 
                onClick={() => setShowDownloadModal(false)}
                className="p-2 -mr-2 text-zinc-400 hover:text-zinc-600 hover:bg-zinc-100 rounded-full transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="p-6 overflow-y-auto flex-1">
              <p className="text-sm text-zinc-600 mb-5">Selecciona los documentos que deseas generar y descargar:</p>
              
              <div className="space-y-3">
                <label className="flex items-center p-3 rounded-xl border border-zinc-200 hover:bg-zinc-50 cursor-pointer transition-colors">
                  <div className={`w-5 h-5 rounded flex items-center justify-center mr-3 transition-colors shrink-0 ${downloadOptions.acta ? 'bg-red-600 border-red-600' : 'border-2 border-zinc-300'}`}>
                    {downloadOptions.acta && <Check className="w-3.5 h-3.5 text-white" />}
                  </div>
                  <input 
                    type="checkbox" 
                    className="hidden"
                    checked={downloadOptions.acta}
                    onChange={(e) => setDownloadOptions(prev => ({ ...prev, acta: e.target.checked }))}
                  />
                  <div className="w-8 h-8 rounded-lg bg-zinc-100 text-zinc-700 flex items-center justify-center mr-3 shrink-0">
                    <FileText className="w-4 h-4" />
                  </div>
                  <span className="font-medium text-zinc-700">Acta de Revisión</span>
                </label>
                
                <label className="flex items-center p-3 rounded-xl border border-zinc-200 hover:bg-zinc-50 cursor-pointer transition-colors">
                  <div className={`w-5 h-5 rounded flex items-center justify-center mr-3 transition-colors shrink-0 ${downloadOptions.certificado ? 'bg-red-600 border-red-600' : 'border-2 border-zinc-300'}`}>
                    {downloadOptions.certificado && <Check className="w-3.5 h-3.5 text-white" />}
                  </div>
                  <input 
                    type="checkbox" 
                    className="hidden"
                    checked={downloadOptions.certificado}
                    onChange={(e) => setDownloadOptions(prev => ({ ...prev, certificado: e.target.checked }))}
                  />
                  <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center mr-3 shrink-0">
                    <FileCheck className="w-4 h-4" />
                  </div>
                  <span className="font-medium text-zinc-700">Certificado</span>
                </label>
                
                <label className="flex items-center p-3 rounded-xl border border-zinc-200 hover:bg-zinc-50 cursor-pointer transition-colors">
                  <div className={`w-5 h-5 rounded flex items-center justify-center mr-3 transition-colors shrink-0 ${downloadOptions.albaranSinValorar ? 'bg-red-600 border-red-600' : 'border-2 border-zinc-300'}`}>
                    {downloadOptions.albaranSinValorar && <Check className="w-3.5 h-3.5 text-white" />}
                  </div>
                  <input 
                    type="checkbox" 
                    className="hidden"
                    checked={downloadOptions.albaranSinValorar}
                    onChange={(e) => setDownloadOptions(prev => ({ ...prev, albaranSinValorar: e.target.checked }))}
                  />
                  <div className="w-8 h-8 rounded-lg bg-sky-50 text-sky-600 flex items-center justify-center mr-3 shrink-0">
                    <FileDigit className="w-4 h-4" />
                  </div>
                  <span className="font-medium text-zinc-700">Albarán Sin Valorar</span>
                </label>

                <label className="flex items-center p-3 rounded-xl border border-zinc-200 hover:bg-zinc-50 cursor-pointer transition-colors">
                  <div className={`w-5 h-5 rounded flex items-center justify-center mr-3 transition-colors shrink-0 ${downloadOptions.albaranValorado ? 'bg-red-600 border-red-600' : 'border-2 border-zinc-300'}`}>
                    {downloadOptions.albaranValorado && <Check className="w-3.5 h-3.5 text-white" />}
                  </div>
                  <input 
                    type="checkbox" 
                    className="hidden"
                    checked={downloadOptions.albaranValorado}
                    onChange={(e) => setDownloadOptions(prev => ({ ...prev, albaranValorado: e.target.checked }))}
                  />
                  <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center mr-3 shrink-0">
                    <Receipt className="w-4 h-4" />
                  </div>
                  <span className="font-medium text-zinc-700">Albarán Valorado</span>
                </label>
 
                <label className="flex items-center p-3 rounded-xl border border-zinc-200 hover:bg-zinc-50 cursor-pointer transition-colors">
                  <div className={`w-5 h-5 rounded flex items-center justify-center mr-3 transition-colors shrink-0 ${downloadOptions.contrato ? 'bg-red-600 border-red-600' : 'border-2 border-zinc-300'}`}>
                    {downloadOptions.contrato && <Check className="w-3.5 h-3.5 text-white" />}
                  </div>
                  <input 
                    type="checkbox" 
                    className="hidden"
                    checked={downloadOptions.contrato}
                    onChange={(e) => setDownloadOptions(prev => ({ ...prev, contrato: e.target.checked }))}
                  />
                  <div className="w-8 h-8 rounded-lg bg-violet-50 text-violet-600 flex items-center justify-center mr-3 shrink-0">
                    <ScrollText className="w-4 h-4" />
                  </div>
                  <span className="font-medium text-zinc-700">Contrato de Mantenimiento</span>
                </label>

                {/* 5. Reporte de Anomalías */}
                <label className="flex items-center p-3 rounded-xl border border-zinc-200 hover:bg-zinc-50 cursor-pointer transition-colors">
                  <div className={`w-5 h-5 rounded flex items-center justify-center mr-3 transition-colors shrink-0 ${downloadOptions.reporteAnomalias ? 'bg-red-600 border-red-600' : 'border-2 border-zinc-300'}`}>
                    {downloadOptions.reporteAnomalias && <Check className="w-3.5 h-3.5 text-white" />}
                  </div>
                  <input 
                    type="checkbox" 
                    className="hidden"
                    checked={downloadOptions.reporteAnomalias}
                    onChange={(e) => setDownloadOptions(prev => ({ ...prev, reporteAnomalias: e.target.checked }))}
                  />
                  <div className="w-8 h-8 rounded-lg bg-red-50 text-red-600 flex items-center justify-center mr-3 shrink-0">
                    <AlertTriangle className="w-4 h-4" />
                  </div>
                  <div className="flex-1">
                    <span className="font-medium text-zinc-700">Reporte de anomalías (PDF)</span>
                    <p className="text-[11px] text-zinc-400">Listado agrupado por sistemas con equipo, ubicación y defecto.</p>
                  </div>
                </label>

                {/* 6. Generar Presupuesto Borrador */}
                <label className="flex items-center p-3 rounded-xl border border-amber-200/90 bg-amber-50/40 hover:bg-amber-50/80 cursor-pointer transition-colors">
                  <div className={`w-5 h-5 rounded flex items-center justify-center mr-3 transition-colors shrink-0 ${downloadOptions.generarPresupuesto ? 'bg-amber-600 border-amber-600' : 'border-2 border-amber-300 bg-white'}`}>
                    {downloadOptions.generarPresupuesto && <Check className="w-3.5 h-3.5 text-white" />}
                  </div>
                  <input 
                    type="checkbox" 
                    className="hidden"
                    checked={downloadOptions.generarPresupuesto}
                    onChange={(e) => setDownloadOptions(prev => ({ ...prev, generarPresupuesto: e.target.checked }))}
                  />
                  <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center mr-3 shrink-0">
                    <Calculator className="w-4 h-4" />
                  </div>
                  <div className="flex-1">
                    <span className="font-semibold text-amber-950">Generar presupuesto</span>
                    <p className="text-[11px] text-amber-700/90">Abre el formulario de presupuesto con los datos del mantenimiento y cliente.</p>
                  </div>
                </label>
              </div>
 
              <div className="mt-6 pt-5 border-t border-zinc-100 flex gap-3">
                <button
                  onClick={() => setShowDownloadModal(false)}
                  className="flex-1 py-2.5 px-4 rounded-xl font-medium text-zinc-600 hover:bg-zinc-100 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  onClick={confirmDownloadPDFs}
                  disabled={!downloadOptions.acta && !downloadOptions.certificado && !downloadOptions.albaranSinValorar && !downloadOptions.albaranValorado && !downloadOptions.contrato && !downloadOptions.reporteAnomalias && !downloadOptions.generarPresupuesto}
                  className="flex-1 py-2.5 px-4 rounded-xl font-medium bg-red-600 text-white hover:bg-red-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  <Download className="w-4 h-4" />
                  Descargar / Generar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Indicador de Progreso de Generación y Descarga de PDFs (esquina inferior derecha) */}
      {isGeneratingPDFs && (
        <div className="fixed bottom-6 right-6 z-[200] w-80 sm:w-96 bg-white rounded-2xl shadow-2xl border border-teal-200 p-4 animate-in fade-in slide-in-from-bottom-4 duration-200">
          <div className="flex items-center justify-between gap-3 mb-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                downloadCompleted
                  ? 'bg-emerald-100 text-emerald-600'
                  : 'bg-teal-100 text-teal-700'
              }`}>
                {downloadCompleted ? (
                  <CheckCircle2 className="w-5 h-5" />
                ) : (
                  <Loader2 className="w-5 h-5 animate-spin" />
                )}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-zinc-900 truncate">
                  {downloadCompleted ? 'Descarga completada' : 'Generando documentos PDF'}
                </p>
                <p className="text-[11px] font-mono font-semibold text-zinc-500 truncate">
                  {downloadCompleted ? 'Completado' : 'Procesando...'}
                </p>
              </div>
            </div>
            <span className={`text-base font-black tabular-nums shrink-0 ${
              downloadCompleted ? 'text-emerald-600' : 'text-teal-700'
            }`}>
              {downloadProgress}%
            </span>
          </div>
          <div className="w-full h-2.5 bg-zinc-100 rounded-full overflow-hidden border border-zinc-200/70">
            <div
              className={`h-full rounded-full transition-all duration-200 ease-out ${
                downloadCompleted ? 'bg-emerald-500' : 'bg-teal-600'
              }`}
              style={{ width: `${downloadProgress}%` }}
            />
          </div>
          <p className="text-[11px] font-medium text-zinc-600 mt-2 truncate">
            {downloadStepText}
          </p>
        </div>
      )}

      {/* Modal de Visualización de Firmas */}
      {isViewSignaturesModalOpen && parteVerFirmas && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col max-h-[95vh] animate-in fade-in zoom-in-95 duration-200">
            <div className="px-6 py-4 border-b border-zinc-100 flex items-center justify-between bg-zinc-50/50 shrink-0">
              <h2 className="text-lg font-bold text-zinc-900">Firmas del Parte</h2>
              <button onClick={() => { setIsViewSignaturesModalOpen(false); setParteVerFirmas(null); }} className="p-2 text-zinc-400 hover:text-black hover:bg-white rounded-xl transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-6 overflow-y-auto">
              <div className="space-y-1">
                <label className="text-xs font-bold text-zinc-400 uppercase">Firmante del Cliente</label>
                <p className="text-sm font-bold text-zinc-800">{parteVerFirmas.nombreFirmante || 'No especificado'}</p>
              </div>

              <div>
                <label className="text-xs font-bold text-zinc-400 uppercase block mb-2">Firma del Cliente</label>
                <div className="border border-zinc-200 rounded-2xl bg-zinc-50 p-2 h-32 flex items-center justify-center">
                  {parteVerFirmas.firmaCliente ? (
                    <img src={parteVerFirmas.firmaCliente} alt="Firma Cliente" className="max-h-full object-contain" />
                  ) : (
                    <p className="text-sm text-zinc-400 italic">No disponible</p>
                  )}
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-zinc-400 uppercase block mb-2">Firma del Técnico</label>
                <div className="border border-zinc-200 rounded-2xl bg-zinc-50 p-2 h-32 flex items-center justify-center">
                  {parteVerFirmas.firmaTecnico ? (
                    <img src={parteVerFirmas.firmaTecnico} alt="Firma Técnico" className="max-h-full object-contain" />
                  ) : (
                    <p className="text-sm text-zinc-400 italic">No disponible</p>
                  )}
                </div>
              </div>
            </div>
            <div className="px-6 py-4 bg-zinc-50/50 border-t border-zinc-100 flex justify-end shrink-0">
              <button
                onClick={() => { setIsViewSignaturesModalOpen(false); setParteVerFirmas(null); }}
                className="px-6 py-3 rounded-xl font-bold text-zinc-500 hover:bg-zinc-100 transition-colors"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Firma y Finalización */}
      {isSignatureModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col max-h-[95vh] animate-in fade-in zoom-in-95 duration-200">
            <div className="px-6 py-4 border-b border-zinc-100 flex items-center justify-between bg-zinc-50/50 shrink-0">
              <h2 className="text-lg font-bold text-zinc-900">Revisión de Firmas y Finalización</h2>
              <button onClick={() => setIsSignatureModalOpen(false)} className="p-2 text-zinc-400 hover:text-black hover:bg-white rounded-xl transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-6 overflow-y-auto">
              {albaranAsociado ? (
                <>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-zinc-400 uppercase">Firmante del Cliente</label>
                    <input
                      type="text"
                      value={nombreFirmanteEdit}
                      onChange={e => setNombreFirmanteEdit(e.target.value)}
                      className="w-full px-4 py-2.5 bg-white border border-zinc-200 rounded-xl text-sm font-bold text-zinc-800 focus:ring-2 focus:ring-red-500/20 focus:border-red-500 outline-none transition-all"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-xs font-bold text-zinc-400 uppercase flex items-center gap-2">
                        Firma del Cliente
                        {firmaClienteRedrawOk && <span className="w-2 h-2 bg-green-500 rounded-full" />}
                      </label>
                      <button
                        onClick={() => clearFirmaCanvas(canvasFirmaClienteRef, setFirmaClienteRedrawOk)}
                        className="flex items-center gap-1 text-xs text-zinc-500 hover:text-red-650 transition-colors px-2 py-1 rounded-lg hover:bg-red-50"
                      >
                        Borrar dibujo
                      </button>
                    </div>
                    <div className="mb-2 border border-zinc-200 rounded-2xl bg-zinc-50 p-2 h-24 flex items-center justify-center">
                      <img src={albaranAsociado.firmaCliente || ''} alt="Firma Cliente original" className="max-h-full object-contain opacity-70" />
                    </div>
                    <div className={`rounded-xl border-2 overflow-hidden transition-colors ${firmaClienteRedrawOk ? 'border-green-400' : 'border-zinc-200'}`}>
                      <canvas
                        ref={canvasFirmaClienteRef}
                        width={600}
                        height={180}
                        className="w-full touch-none bg-slate-50 cursor-crosshair"
                        style={{ display: 'block' }}
                        onMouseDown={e => startFirmaDraw(canvasFirmaClienteRef, setDrawingCliente, e)}
                        onMouseMove={e => drawFirma(canvasFirmaClienteRef, drawingCliente, e)}
                        onMouseUp={() => stopFirmaDraw(setDrawingCliente, setFirmaClienteRedrawOk, canvasFirmaClienteRef)}
                        onMouseLeave={() => stopFirmaDraw(setDrawingCliente, setFirmaClienteRedrawOk, canvasFirmaClienteRef)}
                        onTouchStart={e => { e.preventDefault(); startFirmaDraw(canvasFirmaClienteRef, setDrawingCliente, e); }}
                        onTouchMove={e => { e.preventDefault(); drawFirma(canvasFirmaClienteRef, drawingCliente, e); }}
                        onTouchEnd={() => stopFirmaDraw(setDrawingCliente, setFirmaClienteRedrawOk, canvasFirmaClienteRef)}
                      />
                    </div>
                    <p className="text-xs text-zinc-400 mt-1 text-center">Dibuje encima si desea modificar la firma</p>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-xs font-bold text-zinc-400 uppercase flex items-center gap-2">
                        Firma del Técnico
                        {firmaTecnicoRedrawOk && <span className="w-2 h-2 bg-green-500 rounded-full" />}
                      </label>
                      <button
                        onClick={() => clearFirmaCanvas(canvasFirmaTecnicoRef, setFirmaTecnicoRedrawOk)}
                        className="flex items-center gap-1 text-xs text-zinc-500 hover:text-red-650 transition-colors px-2 py-1 rounded-lg hover:bg-red-50"
                      >
                        Borrar dibujo
                      </button>
                    </div>
                    <div className="mb-2 border border-zinc-200 rounded-2xl bg-zinc-50 p-2 h-24 flex items-center justify-center">
                      <img src={albaranAsociado.firmaTecnico || ''} alt="Firma Técnico original" className="max-h-full object-contain opacity-70" />
                    </div>
                    <div className={`rounded-xl border-2 overflow-hidden transition-colors ${firmaTecnicoRedrawOk ? 'border-green-400' : 'border-zinc-200'}`}>
                      <canvas
                        ref={canvasFirmaTecnicoRef}
                        width={600}
                        height={180}
                        className="w-full touch-none bg-slate-50 cursor-crosshair"
                        style={{ display: 'block' }}
                        onMouseDown={e => startFirmaDraw(canvasFirmaTecnicoRef, setDrawingTecnico, e)}
                        onMouseMove={e => drawFirma(canvasFirmaTecnicoRef, drawingTecnico, e)}
                        onMouseUp={() => stopFirmaDraw(setDrawingTecnico, setFirmaTecnicoRedrawOk, canvasFirmaTecnicoRef)}
                        onMouseLeave={() => stopFirmaDraw(setDrawingTecnico, setFirmaTecnicoRedrawOk, canvasFirmaTecnicoRef)}
                        onTouchStart={e => { e.preventDefault(); startFirmaDraw(canvasFirmaTecnicoRef, setDrawingTecnico, e); }}
                        onTouchMove={e => { e.preventDefault(); drawFirma(canvasFirmaTecnicoRef, drawingTecnico, e); }}
                        onTouchEnd={() => stopFirmaDraw(setDrawingTecnico, setFirmaTecnicoRedrawOk, canvasFirmaTecnicoRef)}
                      />
                    </div>
                    <p className="text-xs text-zinc-400 mt-1 text-center">Dibuje encima si desea modificar la firma</p>
                  </div>
                </>
              ) : (
                <p className="text-center text-sm text-zinc-500">Cargando datos de firma...</p>
              )}
            </div>
            <div className="px-6 py-4 bg-zinc-50/50 border-t border-zinc-100 flex gap-3 shrink-0">
              <button onClick={() => setIsSignatureModalOpen(false)} className="flex-1 px-4 py-3 rounded-xl font-bold text-zinc-500 hover:bg-zinc-100 transition-colors">
                Cancelar
              </button>
              <button onClick={confirmFinalizarDefinitivo} className="flex-1 bg-red-600 hover:bg-red-700 text-white px-4 py-3 rounded-xl font-bold shadow-lg shadow-red-200 transition-all">
                Finalizar y Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}