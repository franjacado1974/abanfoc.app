import { useState, useEffect, useRef, useMemo } from 'react';
import {
  ArrowLeft, FilePlus2, XCircle, FileText, Trash2, Download, Eye,
  Plus, Search, Eraser, Check, Calendar, Building2, Link2, Copy, Mail, Edit, Lock
} from 'lucide-react';
import {
  subscribeContratosMantenimiento,
  addContratoMantenimiento,
  updateContratoMantenimiento,
  deleteContratoMantenimiento,
  subscribeSistemasCategorias,
  crearEnlaceContratoPublico,
  type ContratoMantenimiento,
  type ContratoMantenimientoSistema
} from './firebase';
import { generarContratoMantenimientoPDF } from './pdfGenerator';

const SISTEMAS_ESTANDAR = [
  'Extintores',
  'Bocas de incendios (BIEs)',
  'Hidrantes',
  'Casetas con dotación hidrante',
  'Abastecimiento y sala de bombas',
  'Bomba jockey',
  'Bomba eléctrica',
  'Bomba diésel',
  'Red de rociadores y puestos de control',
  'Detección y alarma de incendios',
  'Detección por aspiración',
  'Detección de monóxido (CO)',
  'Fuente de alimentación auxiliar',
  'Extinción automática en campanas de cocina',
  'Extinción automática por gas',
  'Extinción por agua pulverizada / espuma',
  'Exutorios y control de humos',
  'Alumbrado de emergencia',
  'Señalización',
  'Puertas RF',
];

const formatFecha = (iso?: string) => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' });
};

const isCanvasBlank = (canvas: HTMLCanvasElement) => {
  const ctx = canvas.getContext('2d');
  if (!ctx) return true;
  const pixelBuffer = new Uint32Array(
    ctx.getImageData(0, 0, canvas.width, canvas.height).data.buffer
  );
  return !pixelBuffer.some(color => color !== 0);
};

const MESES_CONTRATO = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
];

function construirTextoEnlaceSeguro(tipo: 'alta' | 'baja', url: string): string {
  const accion = tipo === 'alta' ? 'el alta' : 'la baja';
  return `Apreciado cliente, le envío el enlace seguro generado para ${accion} de los servicios contratados con ABANFOC S.L. para los mantenimientos contra incendios en su centro:\n\n${url}`;
}

export default function Contratos() {
  const [view, setView] = useState<'menu' | 'form'>('menu');
  const [contratos, setContratos] = useState<ContratoMantenimiento[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('firecheck_db_contratos') || '[]');
    } catch {
      return [];
    }
  });
  const [sistemasCategorias, setSistemasCategorias] = useState<string[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [limiteContratos, setLimiteContratos] = useState<number | 'todos'>(10);
  const [saving, setSaving] = useState(false);
  const [contratoConfirmModal, setContratoConfirmModal] = useState<ContratoMantenimiento | null>(null);
  const [editingContrato, setEditingContrato] = useState<ContratoMantenimiento | null>(null);
  const [firmaAltaGuardada, setFirmaAltaGuardada] = useState<string>('');
  const [firmaBajaGuardada, setFirmaBajaGuardada] = useState<string>('');
  const [mostrarBajaEnContrato, setMostrarBajaEnContrato] = useState(false);
  const [enlaceGenerado, setEnlaceGenerado] = useState<{ tipo: 'alta' | 'baja'; label: string; url: string; texto: string } | null>(null);
  const [copiadoOk, setCopiadoOk] = useState(false);
  const [generandoEnlace, setGenerandoEnlace] = useState<string | null>(null);

  // Campos del contrato
  const [empresa, setEmpresa] = useState('');
  const [fechaInicio, setFechaInicio] = useState(() => new Date().toISOString().split('T')[0]);
  const [fechaFin, setFechaFin] = useState('');
  const [indefinido, setIndefinido] = useState(true);
  const [centro, setCentro] = useState('');
  const [direccion, setDireccion] = useState('');
  const [sistemaSel, setSistemaSel] = useState('');
  const [sistemas, setSistemas] = useState<ContratoMantenimientoSistema[]>([]);
  const [mesesAnual, setMesesAnual] = useState<string[]>([]);
  const [personaAlta, setPersonaAlta] = useState('');

  // Campos de Baja dentro del mismo contrato
  const [fechaBaja, setFechaBaja] = useState(() => new Date().toISOString().split('T')[0]);

  const canvasAltaRef = useRef<HTMLCanvasElement>(null);
  const canvasBajaRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const unsubContratos = subscribeContratosMantenimiento((list) => {
      setContratos(list);
      try {
        localStorage.setItem('firecheck_db_contratos', JSON.stringify(list));
      } catch {}
    });
    const unsubSist = subscribeSistemasCategorias((cats: any[]) => {
      const nombres = Array.isArray(cats) ? cats.map(c => c?.nombre).filter(Boolean) : [];
      setSistemasCategorias(nombres);
    });
    return () => {
      unsubContratos();
      unsubSist();
    };
  }, []);

  const opcionesSistemas = useMemo(() => {
    const base = sistemasCategorias.length > 0 ? sistemasCategorias : SISTEMAS_ESTANDAR;
    const seen = new Set<string>();
    const result: string[] = [];
    base.forEach(raw => {
      const upper = String(raw || '').trim().toUpperCase();
      if (upper && !seen.has(upper)) {
        seen.add(upper);
        result.push(upper);
      }
    });
    return result.sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }));
  }, [sistemasCategorias]);

  const initCanvasDraw = (canvas: HTMLCanvasElement | null) => {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    let drawing = false;

    const getPos = (e: MouseEvent | TouchEvent) => {
      const rect = canvas.getBoundingClientRect();
      const clientX = 'touches' in e ? e.touches[0].clientX : (e as MouseEvent).clientX;
      const clientY = 'touches' in e ? e.touches[0].clientY : (e as MouseEvent).clientY;
      return {
        x: (clientX - rect.left) * (canvas.width / rect.width),
        y: (clientY - rect.top) * (canvas.height / rect.height)
      };
    };

    const startDraw = (e: MouseEvent | TouchEvent) => {
      drawing = true;
      const pos = getPos(e);
      ctx.beginPath();
      ctx.moveTo(pos.x, pos.y);
    };

    const moveDraw = (e: MouseEvent | TouchEvent) => {
      if (!drawing) return;
      if (e.cancelable) e.preventDefault();
      const pos = getPos(e);
      ctx.lineTo(pos.x, pos.y);
      ctx.stroke();
    };

    const endDraw = () => {
      drawing = false;
    };

    canvas.onmousedown = startDraw;
    canvas.onmousemove = moveDraw;
    canvas.onmouseup = endDraw;
    canvas.onmouseleave = endDraw;

    canvas.ontouchstart = startDraw;
    canvas.ontouchmove = moveDraw;
    canvas.ontouchend = endDraw;
  };

  useEffect(() => {
    if (view !== 'form') return;
    const timer = setTimeout(() => {
      if (!mostrarBajaEnContrato && canvasAltaRef.current) {
        initCanvasDraw(canvasAltaRef.current);
        if (firmaAltaGuardada) {
          const ctx = canvasAltaRef.current.getContext('2d');
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.onload = () => ctx?.drawImage(img, 0, 0, canvasAltaRef.current!.width, canvasAltaRef.current!.height);
          img.src = firmaAltaGuardada;
        }
      }
      if (mostrarBajaEnContrato && canvasBajaRef.current) {
        initCanvasDraw(canvasBajaRef.current);
        if (firmaBajaGuardada) {
          const ctx = canvasBajaRef.current.getContext('2d');
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.onload = () => ctx?.drawImage(img, 0, 0, canvasBajaRef.current!.width, canvasBajaRef.current!.height);
          img.src = firmaBajaGuardada;
        }
      }
    }, 70);
    return () => clearTimeout(timer);
  }, [view, mostrarBajaEnContrato, firmaAltaGuardada, firmaBajaGuardada]);

  const limpiarCanvas = (canvas: HTMLCanvasElement | null, tipo: 'alta' | 'baja') => {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (tipo === 'alta') setFirmaAltaGuardada('');
    else setFirmaBajaGuardada('');
  };

  const generarSiguienteNumero = () => {
    const year = new Date().getFullYear();
    const prefijo = `CTR-${year}-`;
    const existentes = contratos.filter(c => (c.numeroContrato || '').startsWith(prefijo));
    let maxNum = 0;
    existentes.forEach(c => {
      const numStr = (c.numeroContrato || '').replace(prefijo, '');
      const parsed = parseInt(numStr, 10);
      if (!isNaN(parsed) && parsed > maxNum) maxNum = parsed;
    });
    return `${prefijo}${String(maxNum + 1).padStart(3, '0')}`;
  };

  const handleOpenNuevoContrato = () => {
    setEditingContrato(null);
    setFirmaAltaGuardada('');
    setFirmaBajaGuardada('');
    setMostrarBajaEnContrato(false);
    setEmpresa('');
    setFechaInicio(new Date().toISOString().split('T')[0]);
    setFechaFin('');
    setIndefinido(true);
    setCentro('');
    setDireccion('');
    setSistemaSel('');
    setSistemas([]);
    setMesesAnual([]);
    setPersonaAlta('');
    setFechaBaja(new Date().toISOString().split('T')[0]);
    setView('form');
  };

  const handleEditarContrato = (c: ContratoMantenimiento, abrirEnBaja = false) => {
    const yaFinalizado = c.estadoContrato === 'finalizado' || Boolean(c.firmaBaja);
    setEditingContrato(c);
    setFirmaAltaGuardada(c.firmaSolicitante || '');
    setFirmaBajaGuardada(c.firmaBaja || '');
    setMostrarBajaEnContrato(abrirEnBaja || yaFinalizado);
    setEmpresa(c.empresaContratante || '');
    setFechaInicio(c.fechaInicio ? c.fechaInicio.split('T')[0] : new Date().toISOString().split('T')[0]);
    setFechaFin(c.fechaFin ? c.fechaFin.split('T')[0] : '');
    setIndefinido(Boolean(c.indefinido));
    setCentro(c.centro || '');
    setDireccion(c.direccion || '');
    setSistemaSel('');
    setSistemas(Array.isArray(c.sistemas) ? c.sistemas : []);
    setMesesAnual(Array.isArray(c.mesesAnual) ? c.mesesAnual : []);
    setPersonaAlta(c.personaSolicitante || '');
    setFechaBaja(c.fechaBaja ? c.fechaBaja.split('T')[0] : new Date().toISOString().split('T')[0]);
    setView('form');
  };

  const handleAddSistema = (nombre: string) => {
    if (!nombre) return;
    if (sistemas.some(s => s.nombre === nombre)) {
      setSistemaSel('');
      return;
    }
    setSistemas(prev => [
      ...prev,
      { nombre, mensual: false, trimestral: false, anual: true }
    ]);
    setSistemaSel('');
  };

  const togglePeriodicidad = (idx: number, campo: 'mensual' | 'trimestral' | 'anual') => {
    setSistemas(prev =>
      prev.map((s, i) => (i === idx ? { ...s, [campo]: !s[campo] } : s))
    );
  };

  const handleRemoveSistema = (idx: number) => {
    setSistemas(prev => prev.filter((_, i) => i !== idx));
  };

  const toggleMesAnual = (mes: string) => {
    setMesesAnual(prev => (prev[0] === mes ? [] : [mes]));
  };

  const tieneTrimestral = useMemo(() => sistemas.some(s => s.trimestral), [sistemas]);
  const mesesTrimestralCalc = useMemo(() => {
    const mesAnualSel = mesesAnual[0];
    if (!tieneTrimestral || !mesAnualSel) return [];
    const idx = MESES_CONTRATO.indexOf(mesAnualSel);
    if (idx === -1) return [];
    return [
      MESES_CONTRATO[(idx + 3) % 12],
      MESES_CONTRATO[(idx + 6) % 12],
      MESES_CONTRATO[(idx + 9) % 12],
    ];
  }, [tieneTrimestral, mesesAnual]);

  const handleSubmitContrato = async (e: React.FormEvent) => {
    e.preventDefault();

    if (mostrarBajaEnContrato && editingContrato) {
      // Finalizar este contrato manteniendo intactos los datos del alta
      if (!fechaBaja) return alert('Selecciona la fecha de la baja.');
      const canvasBaja = canvasBajaRef.current;
      const bajaVacia = !canvasBaja || isCanvasBlank(canvasBaja);
      if (bajaVacia && !firmaBajaGuardada) {
        return alert('Por favor, firma en el recuadro de Firma de Baja.');
      }

      setSaving(true);
      try {
        const firmaBajaFinal = !bajaVacia && canvasBaja ? canvasBaja.toDataURL('image/png') : firmaBajaGuardada;
        const actualizado: ContratoMantenimiento = {
          ...editingContrato,
          estadoContrato: 'finalizado',
          fechaBaja,
          personaBaja: editingContrato.personaSolicitante,
          firmaBaja: firmaBajaFinal,
        };
        await updateContratoMantenimiento(editingContrato._docId || editingContrato.id, {
          estadoContrato: 'finalizado',
          fechaBaja,
          personaBaja: editingContrato.personaSolicitante,
          firmaBaja: firmaBajaFinal,
        });
        setEditingContrato(null);
        setView('menu');
        setContratoConfirmModal(actualizado);
      } catch (err) {
        console.error('Error al finalizar contrato:', err);
        alert('Error al guardar la finalización del contrato.');
      } finally {
        setSaving(false);
      }
      return;
    }

    // Alta o edición de datos de contrato
    if (!empresa.trim()) return alert('Escribe el nombre de la empresa contratante.');
    if (!fechaInicio) return alert('Selecciona la fecha de inicio del contrato.');
    if (!indefinido && !fechaFin) return alert('Selecciona la fecha de finalización o marca Indefinido.');
    if (!centro.trim()) return alert('Escribe el centro donde se realizará el contrato.');
    if (!direccion.trim()) return alert('Escribe la dirección completa del centro.');
    if (sistemas.length === 0) return alert('Añade al menos un sistema para el mantenimiento.');
    if (sistemas.some(s => !s.mensual && !s.trimestral && !s.anual)) {
      return alert('Marca al menos una periodicidad (Mensual, Trimestral o Anual) en cada sistema añadido.');
    }
    if (!personaAlta.trim()) return alert('Indica la persona que solicita el contrato.');

    const canvasAlta = canvasAltaRef.current;
    const altaVacia = !canvasAlta || isCanvasBlank(canvasAlta);
    if (altaVacia && !firmaAltaGuardada) {
      return alert('Por favor, firma en el recuadro de firma antes de guardar.');
    }

    setSaving(true);
    try {
      const numeroContrato = editingContrato ? editingContrato.numeroContrato : generarSiguienteNumero();
      const firmaAltaFinal = !altaVacia && canvasAlta ? canvasAlta.toDataURL('image/png') : firmaAltaGuardada;
      const payload: Omit<ContratoMantenimiento, '_docId'> = {
        id: editingContrato ? editingContrato.id : `CTR-${Date.now()}`,
        numeroContrato,
        tipo: 'alta',
        estadoContrato: editingContrato?.estadoContrato || 'activo',
        empresaContratante: empresa.trim(),
        fechaInicio,
        fechaFin: indefinido ? '' : fechaFin,
        indefinido,
        centro: centro.trim(),
        direccion: direccion.trim(),
        sistemas,
        mesesAnual,
        mesesTrimestral: mesesTrimestralCalc,
        personaSolicitante: personaAlta.trim(),
        firmaSolicitante: firmaAltaFinal,
        fechaBaja: editingContrato?.fechaBaja,
        personaBaja: editingContrato?.personaBaja,
        firmaBaja: editingContrato?.firmaBaja,
        fechaCreacion: editingContrato ? editingContrato.fechaCreacion : new Date().toISOString()
      };

      let savedContrato: ContratoMantenimiento = { ...payload };
      if (editingContrato) {
        await updateContratoMantenimiento(editingContrato._docId || editingContrato.id, payload);
      } else {
        savedContrato = await addContratoMantenimiento(payload);
      }
      setEditingContrato(null);
      setFirmaAltaGuardada('');
      setView('menu');
      setContratoConfirmModal(savedContrato);
    } catch (err) {
      console.error('Error al guardar contrato:', err);
      alert('Error al guardar el contrato.');
    } finally {
      setSaving(false);
    }
  };

  const handleVerPDF = async (c: ContratoMantenimiento) => {
    const url = await generarContratoMantenimientoPDF(c, true);
    if (typeof url === 'string') window.open(url, '_blank');
  };

  const handleEliminar = async (c: ContratoMantenimiento) => {
    if (!confirm(`¿Eliminar el documento "${c.numeroContrato}"?`)) return;
    try {
      await deleteContratoMantenimiento(c._docId || c.id);
    } catch (err) {
      console.error('Error eliminando contrato:', err);
    }
  };

  const handleGenerarEnlaceSeguro = async (tipo: 'alta' | 'baja', contrato?: ContratoMantenimiento) => {
    const key = contrato ? contrato.id : 'alta-nueva';
    setGenerandoEnlace(key);
    try {
      const token = await crearEnlaceContratoPublico(tipo, contrato ? (contrato._docId || contrato.id) : undefined);
      const url = `${window.location.origin}/contrato-publico/${token}`;
      const texto = construirTextoEnlaceSeguro(tipo, url);
      const label = contrato
        ? `Baja de Contrato ${contrato.numeroContrato} (${contrato.empresaContratante})`
        : 'Alta de Nuevo Contrato';
      setEnlaceGenerado({ tipo, label, url, texto });
      setCopiadoOk(false);
      try {
        await navigator.clipboard.writeText(texto);
        setCopiadoOk(true);
        setTimeout(() => setCopiadoOk(false), 3000);
      } catch {}
    } catch (err) {
      console.error('Error generando enlace seguro:', err);
      alert('No se pudo generar el enlace seguro.');
    } finally {
      setGenerandoEnlace(null);
    }
  };

  const contratosFiltrados = useMemo(() => {
    const t = searchTerm.trim().toLowerCase();
    if (!t) return contratos;
    return contratos.filter(c =>
      (c.numeroContrato || '').toLowerCase().includes(t) ||
      (c.empresaContratante || '').toLowerCase().includes(t) ||
      (c.centro || '').toLowerCase().includes(t) ||
      (c.personaSolicitante || '').toLowerCase().includes(t)
    );
  }, [contratos, searchTerm]);

  const contratosAMostrar = useMemo(() => {
    if (limiteContratos === 'todos') return contratosFiltrados;
    return contratosFiltrados.slice(0, Number(limiteContratos));
  }, [contratosFiltrados, limiteContratos]);

  const datosBloqueadosPorBaja = Boolean(editingContrato && mostrarBajaEnContrato);

  return (
    <div className="p-4 sm:p-6 lg:p-8 w-full space-y-6">
      {/* Cabecera */}
      <div>
        {view !== 'menu' && (
          <button
            type="button"
            onClick={() => { setEditingContrato(null); setMostrarBajaEnContrato(false); setView('menu'); }}
            className="flex items-center gap-1.5 text-xs font-bold text-zinc-500 hover:text-zinc-900 mb-3 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Volver a Contratos
          </button>
        )}
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-zinc-900 text-white flex items-center justify-center shadow-sm">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-2xl font-black text-zinc-950 tracking-tight">
              {view === 'menu'
                ? 'Contratos'
                : editingContrato
                ? `Contrato ${editingContrato.numeroContrato}`
                : 'Alta de Contrato de Mantenimiento'}
            </h1>
            <p className="text-xs font-semibold text-zinc-500 mt-0.5">
              {view === 'menu'
                ? 'Gestión unificada de altas, bajas y archivo de contratos firmados con ABANFOC S.L.'
                : editingContrato
                ? (datosBloqueadosPorBaja ? 'Finalización / Baja del contrato (datos de alta bloqueados)' : `Editando contrato ${editingContrato.numeroContrato}`)
                : `N.º automático asignado: ${generarSiguienteNumero()}`}
            </p>
          </div>
        </div>
      </div>

      {/* VISTA PRINCIPAL: TARJETA ÚNICA + LISTA INFERIOR */}
      {view === 'menu' && (
        <>
          <div className="max-w-md">
            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={handleOpenNuevoContrato}
                className="w-full flex flex-col items-center justify-center text-center p-8 min-h-[200px] rounded-3xl border border-zinc-200 bg-white hover:border-emerald-300 hover:bg-emerald-50/30 transition-all group cursor-pointer shadow-sm hover:shadow-md active:scale-95"
              >
                <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-2xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform shadow-sm">
                  <FilePlus2 className="w-8 h-8" />
                </div>
                <div>
                  <p className="font-extrabold text-zinc-900 text-lg">Alta y Baja de Contratos</p>
                  <p className="text-xs text-zinc-500 mt-1.5 max-w-[260px] leading-relaxed">
                    Crear nuevo contrato de mantenimiento con firma digital y PDF.
                  </p>
                </div>
              </button>
              <button
                type="button"
                disabled={generandoEnlace === 'alta-nueva'}
                onClick={() => handleGenerarEnlaceSeguro('alta')}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-2xl border border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100 text-emerald-800 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
              >
                <Link2 className="w-4 h-4" />
                {generandoEnlace === 'alta-nueva' ? 'Generando enlace...' : 'Generar enlace seguro de alta para enviar al cliente'}
              </button>
            </div>
          </div>

          {enlaceGenerado && (
            <div className="bg-white rounded-2xl border border-zinc-200 p-4 space-y-3 shadow-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-extrabold text-zinc-900">
                    Enlace seguro generado · {enlaceGenerado.label}
                  </p>
                  <p className="text-xs font-mono text-zinc-500 truncate mt-0.5">{enlaceGenerado.url}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(enlaceGenerado.texto);
                      setCopiadoOk(true);
                      setTimeout(() => setCopiadoOk(false), 3000);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-bold cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" /> {copiadoOk ? '¡Copiado!' : 'Copiar texto y enlace'}
                  </button>
                  <a
                    href={`mailto:?subject=${encodeURIComponent(enlaceGenerado.tipo === 'alta' ? 'Formulario de Alta de Contrato - ABANFOC S.L.' : 'Formulario de Finalización de Contrato - ABANFOC S.L.')}&body=${encodeURIComponent(enlaceGenerado.texto)}`}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer"
                  >
                    <Mail className="w-3.5 h-3.5" /> Enviar por correo
                  </a>
                </div>
              </div>
              <pre className="text-xs text-zinc-700 bg-zinc-50 border border-zinc-200 rounded-xl p-3 whitespace-pre-wrap font-sans leading-relaxed">
                {enlaceGenerado.texto}
              </pre>
            </div>
          )}

          {/* LISTA DE CONTRATOS FIRMADOS */}
          <div className="bg-white rounded-3xl border border-zinc-200 shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-zinc-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-zinc-50/50">
              <div>
                <h2 className="text-base font-extrabold text-zinc-900">
                  Contratos Firmados ({contratosFiltrados.length})
                </h2>
                <p className="text-xs text-zinc-500">
                  Pulsa en cualquier fila o en Editar para modificar o finalizar el contrato.
                </p>
              </div>
              <div className="relative w-full sm:w-72">
                <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value)}
                  placeholder="Buscar contrato, empresa o centro..."
                  className="w-full pl-9 pr-3 py-2 bg-white border border-zinc-200 rounded-xl text-xs outline-none focus:border-zinc-900"
                />
              </div>
            </div>

            {contratosFiltrados.length === 0 ? (
              <div className="p-10 text-center text-xs text-zinc-400 font-medium">
                No hay contratos firmados registrados todavía.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-zinc-200/90 border-b border-zinc-300 text-zinc-700 uppercase font-extrabold text-[11px] tracking-wider">
                      <th className="px-4 py-3 text-left">N.º Contrato</th>
                      <th className="px-4 py-3 text-left">Estado</th>
                      <th className="px-4 py-3 text-left">Empresa</th>
                      <th className="px-4 py-3 text-left">Centro</th>
                      <th className="px-4 py-3 text-left">Vigencia</th>
                      <th className="px-4 py-3 text-left">Solicitante</th>
                      <th className="px-4 py-3 text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200">
                    {contratosAMostrar.map((c, index) => {
                      const finalizado = c.estadoContrato === 'finalizado' || Boolean(c.firmaBaja) || c.tipo === 'baja';
                      return (
                        <tr
                          key={c.id}
                          onClick={() => handleEditarContrato(c)}
                          className={`${index % 2 === 0 ? 'bg-white' : 'bg-slate-100/80'} hover:bg-amber-100/90 transition-colors cursor-pointer`}
                        >
                          <td className="px-4 py-3 font-mono font-bold text-zinc-900 whitespace-nowrap">
                            {c.numeroContrato}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                                finalizado
                                  ? 'bg-red-50 text-red-700 border-red-200'
                                  : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              }`}
                            >
                              {finalizado ? 'Finalizado' : 'Activo'}
                            </span>
                          </td>
                          <td className="px-4 py-3 font-semibold text-zinc-800">{c.empresaContratante}</td>
                          <td className="px-4 py-3 text-zinc-600">{c.centro}</td>
                          <td className="px-4 py-3 text-zinc-600 whitespace-nowrap">
                            {finalizado
                              ? `Alta: ${formatFecha(c.fechaInicio)} · Baja: ${formatFecha(c.fechaBaja || c.fechaFin)}`
                              : c.indefinido
                              ? `Desde ${formatFecha(c.fechaInicio)} · Indefinido`
                              : `${formatFecha(c.fechaInicio)} → ${formatFecha(c.fechaFin)}`}
                          </td>
                          <td className="px-4 py-3 text-zinc-700">{c.personaSolicitante}</td>
                          <td className="px-4 py-3 text-right whitespace-nowrap" onClick={e => e.stopPropagation()}>
                            <div className="inline-flex items-center gap-1">
                              {!finalizado && (
                                <button
                                  type="button"
                                  disabled={generandoEnlace === c.id}
                                  onClick={() => handleGenerarEnlaceSeguro('baja', c)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                                  title="Generar enlace seguro de baja para enviar al cliente"
                                >
                                  <Link2 className="w-3.5 h-3.5" />
                                  {generandoEnlace === c.id ? 'Generando...' : 'Enlace de baja'}
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleEditarContrato(c)}
                                className="p-1.5 text-amber-600 hover:text-amber-800 hover:bg-amber-50 rounded-lg transition-colors cursor-pointer"
                                title="Editar / Finalizar contrato"
                              >
                                <Edit className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleVerPDF(c)}
                                className="p-1.5 text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100 rounded-lg transition-colors cursor-pointer"
                                title="Ver PDF"
                              >
                                <Eye className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => generarContratoMantenimientoPDF(c)}
                                className="p-1.5 text-blue-600 hover:text-blue-800 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                                title="Descargar PDF"
                              >
                                <Download className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleEliminar(c)}
                                className="p-1.5 text-zinc-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                                title="Eliminar"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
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

          {contratosFiltrados.length > 0 && (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-zinc-600 bg-white px-5 py-3.5 rounded-2xl border border-zinc-200/80 shadow-xs">
              <div className="font-bold text-zinc-800 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-blue-500 shrink-0"></span>
                {limiteContratos === 'todos' ? (
                  <span>Mostrando todos los contratos ({contratosFiltrados.length} en total)</span>
                ) : (
                  <span>
                    Mostrando los {Math.min(Number(limiteContratos), contratosFiltrados.length)} primeros contratos
                    {contratosFiltrados.length > Number(limiteContratos) && (
                      <span className="text-zinc-400 font-normal ml-1">
                        (de {contratosFiltrados.length} en total)
                      </span>
                    )}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2.5">
                <span className="text-zinc-500 font-semibold uppercase text-[11px] tracking-wider">Mostrar:</span>
                <select
                  value={limiteContratos}
                  onChange={(e) => setLimiteContratos(e.target.value === 'todos' ? 'todos' : Number(e.target.value))}
                  className="bg-zinc-50 hover:bg-zinc-100 border border-zinc-200 text-zinc-800 text-xs font-bold rounded-xl px-3.5 py-1.5 outline-none focus:border-blue-500 focus:bg-white cursor-pointer transition-colors shadow-2xs"
                >
                  <option value={10}>10</option>
                  <option value={20}>20</option>
                  <option value={50}>50</option>
                  <option value={100}>100</option>
                  <option value={200}>200</option>
                  <option value="todos">Mostrar todos</option>
                </select>
              </div>
            </div>
          )}
        </>
      )}

      {/* FORMULARIO UNIFICADO DE CONTRATO (ALTA Y BAJA) */}
      {view === 'form' && (
        <form onSubmit={handleSubmitContrato} className="max-w-4xl mx-auto bg-white rounded-3xl border border-zinc-200 p-6 sm:p-8 space-y-6 shadow-sm">
          {/* Texto formal */}
          <div className="p-4 sm:p-5 rounded-2xl bg-zinc-50 border border-zinc-200 text-sm text-zinc-800 leading-relaxed space-y-2.5">
            <p className="font-black text-zinc-900 uppercase tracking-wide text-xs">
              OBJETO DEL CONTRATO
            </p>
            <p>
              La empresa{' '}
              <span className="font-black text-zinc-950 underline decoration-emerald-400">
                {empresa.trim() || '[Nombre de la empresa]'}
              </span>{' '}
              contrata los servicios de <span className="font-black">ABANFOC, S.L.</span>, empresa especializada en protección contra incendios, para la realización de trabajos de mantenimiento preventivo y correctivo de las instalaciones y sistemas de protección contra incendios existentes en el centro que se identifica a continuación, perteneciente a su cliente final.
            </p>
            <p>
              Los servicios se realizarán por encargo de la empresa contratante, de conformidad con la normativa vigente aplicable y con el alcance y las condiciones establecidos en el presente contrato en base al presupuesto previo enviado y aceptado.
            </p>
            <p>
              La empresa contratante será la responsable del cumplimiento de las obligaciones económicas derivadas de los servicios prestados por <span className="font-black">ABANFOC, S.L.</span>, a quien corresponderá emitir las facturas a nombre de dicha empresa, con independencia de la relación comercial existente entre esta y su cliente final, así como del cobro de los servicios por parte de aquella.
            </p>
          </div>

          {datosBloqueadosPorBaja && (
            <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-800">
              <Lock className="w-4 h-4 shrink-0" />
              Los datos y la firma de alta permanecen bloqueados e inalterables durante la finalización del contrato.
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-zinc-700 uppercase mb-1.5">N.º de Contrato (Automático)</label>
              <input
                type="text"
                readOnly
                value={editingContrato ? editingContrato.numeroContrato : generarSiguienteNumero()}
                className="w-full px-4 py-2.5 bg-zinc-100 border border-zinc-200 rounded-xl text-sm font-mono font-bold text-zinc-700 outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-700 uppercase mb-1.5 flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-zinc-500" /> Empresa contratante *
              </label>
              <input
                type="text"
                required
                disabled={datosBloqueadosPorBaja}
                value={empresa}
                onChange={e => setEmpresa(e.target.value)}
                placeholder="Escribe el nombre de la empresa..."
                className="w-full px-4 py-2.5 bg-white disabled:bg-zinc-100 disabled:text-zinc-600 border border-zinc-200 rounded-xl text-sm outline-none focus:border-zinc-900"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-700 uppercase mb-1.5 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-zinc-500" /> Fecha inicio contrato *
              </label>
              <input
                type="date"
                required
                disabled={datosBloqueadosPorBaja}
                value={fechaInicio}
                onChange={e => setFechaInicio(e.target.value)}
                className="w-full px-4 py-2.5 bg-white disabled:bg-zinc-100 disabled:text-zinc-600 border border-zinc-200 rounded-xl text-sm outline-none focus:border-zinc-900"
              />
            </div>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <label className="block text-xs font-bold text-zinc-700 uppercase flex items-center gap-1.5 whitespace-nowrap">
                  <Calendar className="w-3.5 h-3.5 text-zinc-500" /> Finalización de contrato
                </label>
                <label className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 cursor-pointer whitespace-nowrap">
                  <input
                    type="checkbox"
                    disabled={datosBloqueadosPorBaja}
                    checked={indefinido}
                    onChange={e => setIndefinido(e.target.checked)}
                    className="rounded border-zinc-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  Indefinido hasta nueva orden
                </label>
              </div>
              <input
                type="date"
                disabled={datosBloqueadosPorBaja || indefinido}
                required={!indefinido}
                value={indefinido ? '' : fechaFin}
                onChange={e => setFechaFin(e.target.value)}
                className="w-full px-4 py-2.5 bg-white disabled:bg-zinc-100 disabled:text-zinc-400 border border-zinc-200 rounded-xl text-sm outline-none focus:border-zinc-900"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-700 uppercase mb-1.5">Centro donde se realizará el contrato *</label>
              <input
                type="text"
                required
                disabled={datosBloqueadosPorBaja}
                value={centro}
                onChange={e => setCentro(e.target.value)}
                placeholder="Nombre del centro de trabajo..."
                className="w-full px-4 py-2.5 bg-white disabled:bg-zinc-100 disabled:text-zinc-600 border border-zinc-200 rounded-xl text-sm outline-none focus:border-zinc-900"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-700 uppercase mb-1.5">Dirección completa *</label>
              <input
                type="text"
                required
                disabled={datosBloqueadosPorBaja}
                value={direccion}
                onChange={e => setDireccion(e.target.value)}
                placeholder="Calle, número, código postal, población..."
                className="w-full px-4 py-2.5 bg-white disabled:bg-zinc-100 disabled:text-zinc-600 border border-zinc-200 rounded-xl text-sm outline-none focus:border-zinc-900"
              />
            </div>
          </div>

          {/* Sistemas y periodicidad */}
          <div className="space-y-3 pt-2 border-t border-zinc-100">
            <label className="block text-xs font-bold text-zinc-700 uppercase">
              Sistemas a revisar y periodicidad del mantenimiento *
            </label>
            {!datosBloqueadosPorBaja && (
              <div className="flex flex-col sm:flex-row gap-2">
                <select
                  value={sistemaSel}
                  onChange={e => handleAddSistema(e.target.value)}
                  className="flex-1 px-4 py-2.5 bg-zinc-50 border border-zinc-200 rounded-xl text-sm outline-none focus:border-zinc-900"
                >
                  <option value="">-- Seleccionar sistema para añadir --</option>
                  {opcionesSistemas.map(s => (
                    <option key={s} value={s} disabled={sistemas.some(as => as.nombre === s)}>
                      {s}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => handleAddSistema(sistemaSel)}
                  disabled={!sistemaSel}
                  className="px-4 py-2.5 bg-zinc-900 text-white rounded-xl text-xs font-bold hover:bg-zinc-800 disabled:opacity-40 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" /> Añadir sistema
                </button>
              </div>
            )}

            {sistemas.length > 0 && (
              <div className="overflow-x-auto rounded-2xl border border-zinc-200">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-zinc-900 text-white uppercase font-bold">
                      <th className="px-4 py-2.5 text-left">Sistema</th>
                      <th className="px-3 py-2.5 text-center w-24">Mensual</th>
                      <th className="px-3 py-2.5 text-center w-24">Trimestral</th>
                      <th className="px-3 py-2.5 text-center w-24">Anual</th>
                      {!datosBloqueadosPorBaja && <th className="px-2 py-2.5 w-10"></th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {sistemas.map((s, idx) => (
                      <tr key={s.nombre} className="hover:bg-zinc-50/70">
                        <td className="px-4 py-2.5 font-bold text-zinc-800">{s.nombre}</td>
                        {(['mensual', 'trimestral', 'anual'] as const).map(per => (
                          <td key={per} className="px-3 py-2.5 text-center">
                            <button
                              type="button"
                              disabled={datosBloqueadosPorBaja}
                              onClick={() => togglePeriodicidad(idx, per)}
                              className={`w-7 h-7 rounded-lg border-2 font-black text-xs inline-flex items-center justify-center transition-all ${
                                s[per]
                                  ? 'bg-red-600 border-red-600 text-white shadow-xs'
                                  : 'bg-white border-zinc-300 text-transparent'
                              } ${datosBloqueadosPorBaja ? 'opacity-80 cursor-not-allowed' : 'cursor-pointer hover:border-zinc-400'}`}
                              title={`Marcar ${per}`}
                            >
                              X
                            </button>
                          </td>
                        ))}
                        {!datosBloqueadosPorBaja && (
                          <td className="px-2 py-2.5 text-center">
                            <button
                              type="button"
                              onClick={() => handleRemoveSistema(idx)}
                              className="p-1 text-zinc-400 hover:text-red-600 cursor-pointer"
                              title="Quitar sistema"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {/* Selector único horizontal de mes revisión anual (y trimestral automático) */}
            <div className="p-3.5 rounded-2xl bg-zinc-50 border border-zinc-200 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-extrabold text-zinc-800 uppercase">
                  Mes revisión anual
                </span>
                <div className="flex items-center gap-3 text-[10px] font-bold text-zinc-500">
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 inline-block" /> Anual
                  </span>
                  {tieneTrimestral && (
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block" /> Trimestral (automático)
                    </span>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-6 sm:grid-cols-12 gap-1.5">
                {MESES_CONTRATO.map(mes => {
                  const esAnual = mesesAnual[0] === mes;
                  const esTrim = !esAnual && mesesTrimestralCalc.includes(mes);
                  return (
                    <button
                      key={`mes-${mes}`}
                      type="button"
                      disabled={datosBloqueadosPorBaja}
                      onClick={() => toggleMesAnual(mes)}
                      title={esAnual ? `${mes} (Anual)` : esTrim ? `${mes} (Trimestral automático)` : `Seleccionar ${mes} como anual`}
                      className={`px-1.5 py-2 rounded-lg text-[11px] font-bold border transition-all text-center ${
                        esAnual
                          ? 'bg-emerald-600 border-emerald-600 text-white shadow-xs'
                          : esTrim
                          ? 'bg-amber-500 border-amber-500 text-white shadow-xs'
                          : 'bg-white border-zinc-200 text-zinc-600 hover:border-zinc-400'
                      } ${datosBloqueadosPorBaja ? 'opacity-80 cursor-not-allowed' : 'cursor-pointer'}`}
                    >
                      {mes.slice(0, 3)}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Solicitante y Firma de Alta (encapsulado en tarjeta verde) */}
          <div className="p-5 rounded-2xl bg-emerald-50/50 border-2 border-emerald-200 space-y-4">
            <div className="flex items-center gap-2 text-emerald-900 font-black text-sm uppercase">
              <Check className="w-4 h-4 text-emerald-600" /> Alta del contrato
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
            <div>
              <label className="block text-xs font-bold text-zinc-700 uppercase mb-1.5">
                Persona que solicita este contrato *
              </label>
              <input
                type="text"
                required
                disabled={datosBloqueadosPorBaja}
                value={personaAlta}
                onChange={e => setPersonaAlta(e.target.value)}
                placeholder="Nombre y apellidos del solicitante..."
                className="w-full px-4 py-2.5 bg-white disabled:bg-zinc-100 disabled:text-zinc-600 border border-zinc-200 rounded-xl text-sm outline-none focus:border-zinc-900"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-bold text-zinc-700 uppercase">Firma de Alta *</label>
                {!datosBloqueadosPorBaja && (
                  <button
                    type="button"
                    onClick={() => limpiarCanvas(canvasAltaRef.current, 'alta')}
                    className="text-[11px] font-bold text-zinc-500 hover:text-red-600 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Eraser className="w-3.5 h-3.5" /> Limpiar firma
                  </button>
                )}
              </div>
              {datosBloqueadosPorBaja ? (
                <div className="w-full h-36 bg-zinc-100 border border-zinc-200 rounded-2xl flex items-center justify-center p-2">
                  {firmaAltaGuardada ? (
                    <img src={firmaAltaGuardada} alt="Firma de alta" className="max-h-full max-w-full object-contain" />
                  ) : (
                    <span className="text-xs text-zinc-400">Sin firma</span>
                  )}
                </div>
              ) : (
                <canvas
                  ref={canvasAltaRef}
                  width={420}
                  height={150}
                  className="w-full h-36 bg-white border-2 border-dashed border-emerald-300 rounded-2xl touch-none cursor-crosshair"
                />
              )}
            </div>
            </div>
          </div>

          {/* SECCIÓN DE FINALIZACIÓN / BAJA DENTRO DEL MISMO CONTRATO */}
          {editingContrato && !mostrarBajaEnContrato && (
            <div className="p-4 rounded-2xl bg-red-50/70 border border-red-200 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-extrabold text-red-900">Finalización del contrato</p>
                  <p className="text-xs text-red-700 mt-0.5">Pulsar aquí si se quiere finalizar el trabajo o enviar el enlace al cliente para que firme la baja.</p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={generandoEnlace === editingContrato.id}
                    onClick={() => handleGenerarEnlaceSeguro('baja', editingContrato)}
                    className="inline-flex items-center justify-center gap-2 bg-white hover:bg-red-100 text-red-700 border border-red-300 px-4 py-2.5 rounded-xl text-xs font-bold cursor-pointer transition-all disabled:opacity-50"
                  >
                    <Link2 className="w-4 h-4" />
                    {generandoEnlace === editingContrato.id ? 'Generando...' : 'Generar enlace seguro de baja'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setMostrarBajaEnContrato(true)}
                    className="inline-flex items-center justify-center gap-2 bg-red-600 hover:bg-red-700 text-white px-5 py-2.5 rounded-xl text-xs font-bold cursor-pointer transition-all"
                  >
                    <XCircle className="w-4 h-4" /> Finalizar este contrato
                  </button>
                </div>
              </div>
              {enlaceGenerado && enlaceGenerado.tipo === 'baja' && (
                <div className="bg-white rounded-xl border border-emerald-200 p-3 space-y-2">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <p className="text-xs font-mono text-zinc-700 truncate flex-1">{enlaceGenerado.url}</p>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(enlaceGenerado.texto);
                          setCopiadoOk(true);
                          setTimeout(() => setCopiadoOk(false), 3000);
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-zinc-900 text-white text-xs font-bold cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" /> {copiadoOk ? '¡Copiado!' : 'Copiar texto y enlace'}
                      </button>
                      <a
                        href={`mailto:?subject=${encodeURIComponent(`Finalización de Contrato ${editingContrato.numeroContrato} - ABANFOC S.L.`)}&body=${encodeURIComponent(enlaceGenerado.texto)}`}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-bold cursor-pointer"
                      >
                        <Mail className="w-3.5 h-3.5" /> Enviar por correo
                      </a>
                    </div>
                  </div>
                  <pre className="text-xs text-zinc-700 bg-zinc-50 border border-zinc-200 rounded-lg p-2.5 whitespace-pre-wrap font-sans leading-relaxed">
                    {enlaceGenerado.texto}
                  </pre>
                </div>
              )}
            </div>
          )}

          {mostrarBajaEnContrato && (
            <div className="p-5 rounded-2xl bg-red-50/50 border-2 border-red-200 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-black text-red-900 uppercase">Finalización / Baja del Contrato</h3>
                  <p className="text-xs text-red-700">Indica la fecha de baja y firma para dar por finalizado el servicio.</p>
                </div>
                {editingContrato && editingContrato.estadoContrato !== 'finalizado' && (
                  <button
                    type="button"
                    onClick={() => setMostrarBajaEnContrato(false)}
                    className="text-xs font-bold text-zinc-500 hover:text-zinc-900 underline cursor-pointer"
                  >
                    Cancelar baja
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
                <div>
                  <label className="block text-xs font-bold text-zinc-700 uppercase mb-1.5 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-red-600" /> Fecha de la baja *
                  </label>
                  <input
                    type="date"
                    required
                    value={fechaBaja}
                    onChange={e => setFechaBaja(e.target.value)}
                    className="w-full px-4 py-2.5 bg-white border border-red-200 rounded-xl text-sm outline-none focus:border-red-600"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-bold text-red-900 uppercase">Firmar la baja *</label>
                    <button
                      type="button"
                      onClick={() => limpiarCanvas(canvasBajaRef.current, 'baja')}
                      className="text-[11px] font-bold text-zinc-500 hover:text-red-600 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Eraser className="w-3.5 h-3.5" /> Limpiar firma
                    </button>
                  </div>
                  <canvas
                    ref={canvasBajaRef}
                    width={420}
                    height={150}
                    className="w-full h-36 bg-white border-2 border-dashed border-red-300 rounded-2xl touch-none cursor-crosshair"
                  />
                </div>
              </div>
            </div>
          )}

          <div className="flex justify-end pt-4 border-t border-zinc-100">
            <button
              type="submit"
              disabled={saving}
              className={`inline-flex items-center gap-2 disabled:opacity-50 text-white px-7 py-3 rounded-xl text-sm font-bold shadow-lg cursor-pointer transition-all ${
                mostrarBajaEnContrato ? 'bg-red-600 hover:bg-red-700' : 'bg-zinc-900 hover:bg-zinc-800'
              }`}
            >
              <Check className="w-4 h-4" />{' '}
              {saving
                ? 'Guardando y generando PDF...'
                : mostrarBajaEnContrato
                ? 'Confirmar Baja, Guardar y Generar PDF'
                : editingContrato
                ? 'Guardar cambios y generar PDF'
                : 'Firmar, Guardar y Generar PDF'}
            </button>
          </div>
        </form>
      )}

      {/* MODAL DE CONFIRMACIÓN TRAS FIRMAR Y GUARDAR */}
      {contratoConfirmModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-zinc-200 p-8 max-w-md w-full text-center shadow-2xl space-y-5 animate-in fade-in zoom-in-95 duration-200">
            <img src="/logo.png" alt="ABANFOC S.L." className="h-11 object-contain mx-auto" />
            <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
              <Check className="w-8 h-8" />
            </div>
            <div>
              <h3 className="text-xl font-black text-zinc-900">¡Documento firmado y enviado!</h3>
              <p className="text-xs text-zinc-500 mt-1">
                Los datos se han guardado correctamente. Referencia:{' '}
                <span className="font-mono font-bold text-zinc-800">{contratoConfirmModal.numeroContrato}</span>
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => generarContratoMantenimientoPDF(contratoConfirmModal)}
                className="flex-1 inline-flex items-center justify-center gap-2 bg-zinc-900 hover:bg-zinc-800 text-white px-5 py-3 rounded-xl text-xs font-bold shadow-md cursor-pointer transition-all"
              >
                <Download className="w-4 h-4" /> Descargar copia en PDF
              </button>
              <button
                type="button"
                onClick={() => setContratoConfirmModal(null)}
                className="px-5 py-3 rounded-xl border border-zinc-200 bg-zinc-50 hover:bg-zinc-100 text-zinc-700 text-xs font-bold cursor-pointer transition-all"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
