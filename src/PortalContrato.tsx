import { useState, useEffect, useRef, useMemo } from 'react';
import {
  CheckCircle2, Eraser, Plus, Trash2, Download, Calendar, Building2, Check, AlertCircle, ShieldCheck, Lock
} from 'lucide-react';
import {
  obtenerEnlaceContratoPublico,
  marcarEnlaceContratoUsado,
  addContratoMantenimiento,
  updateContratoMantenimiento,
  obtenerContratoMantenimiento,
  obtenerSiguienteNumeroContratoPublico,
  subscribeSistemasCategorias,
  type EnlaceContratoPublico,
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

export default function PortalContrato({ token }: { token: string }) {
  const [loading, setLoading] = useState(true);
  const [enlace, setEnlace] = useState<EnlaceContratoPublico | null>(null);
  const [contratoExistente, setContratoExistente] = useState<ContratoMantenimiento | null>(null);
  const [sistemasCategorias, setSistemasCategorias] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [contratoGuardado, setContratoGuardado] = useState<ContratoMantenimiento | null>(null);

  // Campos Alta
  const [empresa, setEmpresa] = useState('');
  const [fechaInicio, setFechaInicio] = useState(() => new Date().toISOString().split('T')[0]);
  const [fechaFin, setFechaFin] = useState('');
  const [indefinido, setIndefinido] = useState(true);
  const [centro, setCentro] = useState('');
  const [direccion, setDireccion] = useState('');
  const [sistemaSel, setSistemaSel] = useState('');
  const [sistemas, setSistemas] = useState<ContratoMantenimientoSistema[]>([]);
  const [mesesAnual, setMesesAnual] = useState<string[]>([]);
  const [persona, setPersona] = useState('');

  // Campos Baja
  const [fechaBaja, setFechaBaja] = useState(() => new Date().toISOString().split('T')[0]);

  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let active = true;
    obtenerEnlaceContratoPublico(token).then(async data => {
      if (!active) return;
      setEnlace(data);
      if (data && data.tipo === 'baja' && data.contratoId) {
        const existing = await obtenerContratoMantenimiento(data.contratoId);
        if (active && existing) {
          setContratoExistente(existing);
          setEmpresa(existing.empresaContratante || '');
          setFechaInicio(existing.fechaInicio ? existing.fechaInicio.split('T')[0] : '');
          setFechaFin(existing.fechaFin ? existing.fechaFin.split('T')[0] : '');
          setIndefinido(Boolean(existing.indefinido));
          setCentro(existing.centro || '');
          setDireccion(existing.direccion || '');
          setSistemas(Array.isArray(existing.sistemas) ? existing.sistemas : []);
          setMesesAnual(Array.isArray(existing.mesesAnual) ? existing.mesesAnual : []);
          setPersona(existing.personaSolicitante || '');
        }
      }
      setLoading(false);
    });
    const unsubSist = subscribeSistemasCategorias((cats: any[]) => {
      const nombres = Array.isArray(cats) ? cats.map(c => c?.nombre).filter(Boolean) : [];
      setSistemasCategorias(nombres);
    });
    return () => {
      active = false;
      unsubSist();
    };
  }, [token]);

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

  useEffect(() => {
    if (loading || !enlace || enlace.usado || contratoGuardado) return;
    const timer = setTimeout(() => {
      const canvas = canvasRef.current;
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
    }, 80);
    return () => clearTimeout(timer);
  }, [loading, enlace, contratoGuardado]);

  const limpiarFirma = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
  };

  const handleAddSistema = (nombre: string) => {
    if (!nombre) return;
    if (sistemas.some(s => s.nombre === nombre)) {
      setSistemaSel('');
      return;
    }
    setSistemas(prev => [...prev, { nombre, mensual: false, trimestral: false, anual: true }]);
    setSistemaSel('');
  };

  const togglePeriodicidad = (idx: number, campo: 'mensual' | 'trimestral' | 'anual') => {
    setSistemas(prev => prev.map((s, i) => (i === idx ? { ...s, [campo]: !s[campo] } : s)));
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!enlace) return;
    const esBaja = enlace.tipo === 'baja' && Boolean(contratoExistente);

    if (esBaja && contratoExistente) {
      if (!fechaBaja) return alert('Selecciona la fecha de la baja.');
      const canvas = canvasRef.current;
      if (!canvas || isCanvasBlank(canvas)) {
        return alert('Por favor, firma en el recuadro de Firma de Baja antes de enviar.');
      }

      setSaving(true);
      try {
        const firmaBajaData = canvas.toDataURL('image/png');
        const actualizado: ContratoMantenimiento = {
          ...contratoExistente,
          estadoContrato: 'finalizado',
          fechaBaja,
          personaBaja: contratoExistente.personaSolicitante,
          firmaBaja: firmaBajaData,
        };
        await updateContratoMantenimiento(contratoExistente._docId || contratoExistente.id, {
          estadoContrato: 'finalizado',
          fechaBaja,
          personaBaja: contratoExistente.personaSolicitante,
          firmaBaja: firmaBajaData,
        });
        await marcarEnlaceContratoUsado(token, contratoExistente.id);
        setContratoGuardado(actualizado);
      } catch (err) {
        console.error('Error al enviar baja de contrato:', err);
        alert('No se pudo enviar la baja del contrato. Inténtalo de nuevo.');
      } finally {
        setSaving(false);
      }
      return;
    }

    // Alta nueva
    if (!empresa.trim()) return alert('Escribe el nombre de tu empresa.');
    if (!fechaInicio) return alert('Selecciona la fecha de inicio.');
    if (!indefinido && !fechaFin) return alert('Selecciona la fecha de finalización o marca Indefinido.');
    if (!centro.trim()) return alert('Escribe el centro de trabajo.');
    if (!direccion.trim()) return alert('Escribe la dirección completa del centro.');
    if (sistemas.length === 0) return alert('Añade al menos un sistema para el mantenimiento.');
    if (sistemas.some(s => !s.mensual && !s.trimestral && !s.anual)) {
      return alert('Marca al menos una periodicidad (Mensual, Trimestral o Anual) en cada sistema.');
    }
    if (!persona.trim()) return alert('Indica tu nombre y apellidos.');

    const canvas = canvasRef.current;
    if (!canvas || isCanvasBlank(canvas)) {
      return alert('Por favor, firma en el recuadro antes de enviar.');
    }

    setSaving(true);
    try {
      const numeroContrato = await obtenerSiguienteNumeroContratoPublico('alta');
      const firmaData = canvas.toDataURL('image/png');
      const nuevo: Omit<ContratoMantenimiento, '_docId'> = {
        id: `CTR-${Date.now()}`,
        numeroContrato,
        tipo: 'alta',
        estadoContrato: 'activo',
        empresaContratante: empresa.trim(),
        fechaInicio,
        fechaFin: indefinido ? '' : fechaFin,
        indefinido,
        centro: centro.trim(),
        direccion: direccion.trim(),
        sistemas,
        mesesAnual,
        mesesTrimestral: mesesTrimestralCalc,
        personaSolicitante: persona.trim(),
        firmaSolicitante: firmaData,
        fechaCreacion: new Date().toISOString()
      };

      const saved = await addContratoMantenimiento(nuevo);
      await marcarEnlaceContratoUsado(token, saved.id);
      setContratoGuardado(saved);
    } catch (err) {
      console.error('Error al enviar contrato público:', err);
      alert('No se pudo enviar el contrato. Inténtalo de nuevo.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-50 flex items-center justify-center p-6">
        <div className="text-center space-y-2">
          <div className="w-8 h-8 border-4 border-zinc-300 border-t-zinc-900 rounded-full animate-spin mx-auto" />
          <p className="text-xs font-bold text-zinc-500">Cargando formulario seguro...</p>
        </div>
      </div>
    );
  }

  if (!enlace) {
    return (
      <div className="min-h-screen bg-zinc-50 flex items-center justify-center p-6">
        <div className="bg-white rounded-3xl border border-zinc-200 p-8 max-w-md w-full text-center shadow-sm space-y-3">
          <AlertCircle className="w-12 h-12 text-red-500 mx-auto" />
          <h1 className="text-lg font-black text-zinc-900">Enlace no válido</h1>
          <p className="text-xs text-zinc-500">
            Este enlace no existe o ha caducado. Solicita un nuevo enlace a ABANFOC S.L.
          </p>
        </div>
      </div>
    );
  }

  if (enlace.usado && !contratoGuardado) {
    return (
      <div className="min-h-screen bg-zinc-50 flex items-center justify-center p-6">
        <div className="bg-white rounded-3xl border border-zinc-200 p-8 max-w-md w-full text-center shadow-sm space-y-3">
          <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto" />
          <h1 className="text-lg font-black text-zinc-900">Formulario ya completado</h1>
          <p className="text-xs text-zinc-500">
            Este documento ya fue firmado anteriormente. Si necesitas otra gestión, solicita un nuevo enlace a ABANFOC S.L.
          </p>
        </div>
      </div>
    );
  }

  if (contratoGuardado) {
    return (
      <div className="min-h-screen bg-zinc-50 flex items-center justify-center p-6">
        <div className="bg-white rounded-3xl border border-zinc-200 p-8 max-w-lg w-full text-center shadow-sm space-y-5">
          <img src="/logo.png" alt="ABANFOC S.L." className="h-12 object-contain mx-auto" />
          <CheckCircle2 className="w-14 h-14 text-emerald-500 mx-auto" />
          <div>
            <h1 className="text-xl font-black text-zinc-900">¡Documento firmado y enviado!</h1>
            <p className="text-xs text-zinc-500 mt-1">
              Referencia: <span className="font-mono font-bold text-zinc-800">{contratoGuardado.numeroContrato}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => generarContratoMantenimientoPDF(contratoGuardado)}
            className="inline-flex items-center gap-2 bg-zinc-900 hover:bg-zinc-800 text-white px-6 py-3 rounded-xl text-sm font-bold shadow-md cursor-pointer transition-all"
          >
            <Download className="w-4 h-4" /> Descargar copia en PDF
          </button>
        </div>
      </div>
    );
  }

  const esBaja = enlace.tipo === 'baja' && Boolean(contratoExistente);

  return (
    <div className="min-h-screen bg-zinc-50 py-8 px-4">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Cabecera pública aislada */}
        <div className="bg-white rounded-3xl border border-zinc-200 p-6 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-sm">
          <div className="flex items-center gap-4">
            <img src="/logo.png" alt="ABANFOC S.L." className="h-11 object-contain" />
            <div>
              <h1 className="text-lg font-black text-zinc-900">
                {esBaja ? `Finalización de Contrato (${contratoExistente?.numeroContrato})` : 'Alta de Contrato de Mantenimiento'}
              </h1>
              <p className="text-xs text-zinc-500 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" /> Formulario seguro · ABANFOC S.L.
              </p>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="bg-white rounded-3xl border border-zinc-200 p-6 sm:p-8 space-y-6 shadow-sm">
          <div className="p-4 rounded-2xl border bg-zinc-50 border-zinc-200 text-sm text-zinc-800 leading-relaxed space-y-2.5">
            <p className="font-black text-zinc-900 uppercase tracking-wide text-xs">
              OBJETO DEL CONTRATO
            </p>
            <p>
              La empresa <span className="font-black text-zinc-950 underline decoration-emerald-400">{empresa.trim() || '[Nombre de la empresa]'}</span> contrata los servicios de <span className="font-black">ABANFOC, S.L.</span>, empresa especializada en protección contra incendios, para la realización de trabajos de mantenimiento preventivo y correctivo de las instalaciones y sistemas de protección contra incendios existentes en el centro que se identifica a continuación, perteneciente a su cliente final.
            </p>
            <p>
              Los servicios se realizarán por encargo de la empresa contratante, de conformidad con la normativa vigente aplicable y con el alcance y las condiciones establecidos en el presente contrato en base al presupuesto previo enviado y aceptado.
            </p>
            <p>
              La empresa contratante será la responsable del cumplimiento de las obligaciones económicas derivadas de los servicios prestados por <span className="font-black">ABANFOC, S.L.</span>, a quien corresponderá emitir las facturas a nombre de dicha empresa, con independencia de la relación comercial existente entre esta y su cliente final, así como del cobro de los servicios por parte de aquella.
            </p>
          </div>

          {esBaja && (
            <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-800">
              <Lock className="w-4 h-4 shrink-0" />
              Los datos del alta y la firma original están protegidos y no pueden modificarse. Solo debes indicar la fecha de baja y firmar la baja abajo.
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-zinc-700 uppercase mb-1.5 flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-zinc-500" /> Empresa contratante *
              </label>
              <input
                type="text"
                required
                disabled={esBaja}
                value={empresa}
                onChange={e => setEmpresa(e.target.value)}
                placeholder="Escribe el nombre de tu empresa..."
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
                disabled={esBaja}
                value={fechaInicio}
                onChange={e => setFechaInicio(e.target.value)}
                className="w-full px-4 py-2.5 bg-white disabled:bg-zinc-100 disabled:text-zinc-600 border border-zinc-200 rounded-xl text-sm outline-none focus:border-zinc-900"
              />
            </div>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <label className="block text-xs font-bold text-zinc-700 uppercase whitespace-nowrap">Finalización de contrato</label>
                <label className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 cursor-pointer whitespace-nowrap">
                  <input
                    type="checkbox"
                    disabled={esBaja}
                    checked={indefinido}
                    onChange={e => setIndefinido(e.target.checked)}
                    className="rounded border-zinc-300 text-emerald-600"
                  />
                  Indefinido hasta nueva orden
                </label>
              </div>
              <input
                type="date"
                disabled={esBaja || indefinido}
                required={!indefinido}
                value={indefinido ? '' : fechaFin}
                onChange={e => setFechaFin(e.target.value)}
                className="w-full px-4 py-2.5 bg-white disabled:bg-zinc-100 disabled:text-zinc-400 border border-zinc-200 rounded-xl text-sm outline-none focus:border-zinc-900"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-700 uppercase mb-1.5">Centro de trabajo *</label>
              <input
                type="text"
                required
                disabled={esBaja}
                value={centro}
                onChange={e => setCentro(e.target.value)}
                placeholder="Nombre del centro..."
                className="w-full px-4 py-2.5 bg-white disabled:bg-zinc-100 disabled:text-zinc-600 border border-zinc-200 rounded-xl text-sm outline-none focus:border-zinc-900"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-700 uppercase mb-1.5">Dirección completa *</label>
              <input
                type="text"
                required
                disabled={esBaja}
                value={direccion}
                onChange={e => setDireccion(e.target.value)}
                placeholder="Calle, número, código postal, población..."
                className="w-full px-4 py-2.5 bg-white disabled:bg-zinc-100 disabled:text-zinc-600 border border-zinc-200 rounded-xl text-sm outline-none focus:border-zinc-900"
              />
            </div>
          </div>

          <div className="space-y-3 pt-2 border-t border-zinc-100">
            <label className="block text-xs font-bold text-zinc-700 uppercase">
              Sistemas a revisar y periodicidad *
            </label>
            {!esBaja && (
              <div className="flex flex-col sm:flex-row gap-2">
                <select
                  value={sistemaSel}
                  onChange={e => handleAddSistema(e.target.value)}
                  className="flex-1 px-4 py-2.5 bg-zinc-50 border border-zinc-200 rounded-xl text-sm outline-none focus:border-zinc-900"
                >
                  <option value="">-- Seleccionar sistema para añadir --</option>
                  {opcionesSistemas.map(s => (
                    <option key={s} value={s} disabled={sistemas.some(it => it.nombre === s)}>{s}</option>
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
                      {!esBaja && <th className="px-2 py-2.5 w-10"></th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {sistemas.map((s, idx) => (
                      <tr key={s.nombre}>
                        <td className="px-4 py-2.5 font-bold text-zinc-800">{s.nombre}</td>
                        {(['mensual', 'trimestral', 'anual'] as const).map(per => (
                          <td key={per} className="px-3 py-2.5 text-center">
                            <button
                              type="button"
                              disabled={esBaja}
                              onClick={() => togglePeriodicidad(idx, per)}
                              className={`w-7 h-7 rounded-lg border-2 font-black text-xs inline-flex items-center justify-center transition-all ${
                                s[per]
                                  ? 'bg-red-600 border-red-600 text-white'
                                  : 'bg-white border-zinc-300 text-transparent'
                              } ${esBaja ? 'opacity-80 cursor-not-allowed' : 'cursor-pointer hover:border-zinc-400'}`}
                            >
                              X
                            </button>
                          </td>
                        ))}
                        {!esBaja && (
                          <td className="px-2 py-2.5 text-center">
                            <button
                              type="button"
                              onClick={() => setSistemas(prev => prev.filter((_, i) => i !== idx))}
                              className="p-1 text-zinc-400 hover:text-red-600 cursor-pointer"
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
                      disabled={esBaja}
                      onClick={() => toggleMesAnual(mes)}
                      title={esAnual ? `${mes} (Anual)` : esTrim ? `${mes} (Trimestral automático)` : `Seleccionar ${mes} como anual`}
                      className={`px-1.5 py-2 rounded-lg text-[11px] font-bold border transition-all text-center ${
                        esAnual
                          ? 'bg-emerald-600 border-emerald-600 text-white shadow-xs'
                          : esTrim
                          ? 'bg-amber-500 border-amber-500 text-white shadow-xs'
                          : 'bg-white border-zinc-200 text-zinc-600 hover:border-zinc-400'
                      } ${esBaja ? 'opacity-80 cursor-not-allowed' : 'cursor-pointer'}`}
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
                disabled={esBaja}
                value={persona}
                onChange={e => setPersona(e.target.value)}
                placeholder="Nombre y apellidos..."
                className="w-full px-4 py-2.5 bg-white disabled:bg-zinc-100 disabled:text-zinc-600 border border-zinc-200 rounded-xl text-sm outline-none focus:border-zinc-900"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-bold text-zinc-700 uppercase">Firma de Alta *</label>
                {!esBaja && (
                  <button
                    type="button"
                    onClick={limpiarFirma}
                    className="text-[11px] font-bold text-zinc-500 hover:text-red-600 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Eraser className="w-3.5 h-3.5" /> Limpiar firma
                  </button>
                )}
              </div>
              {esBaja ? (
                <div className="w-full h-36 bg-zinc-100 border border-zinc-200 rounded-2xl flex items-center justify-center p-2">
                  {contratoExistente?.firmaSolicitante ? (
                    <img src={contratoExistente.firmaSolicitante} alt="Firma de alta" className="max-h-full max-w-full object-contain" />
                  ) : (
                    <span className="text-xs text-zinc-400">Sin firma</span>
                  )}
                </div>
              ) : (
                <canvas
                  ref={canvasRef}
                  width={420}
                  height={150}
                  className="w-full h-36 bg-white border-2 border-dashed border-emerald-300 rounded-2xl touch-none cursor-crosshair"
                />
              )}
            </div>
            </div>
          </div>

          {/* SECCIÓN DE BAJA CUANDO EL ENLACE ES PARA FINALIZAR EL CONTRATO */}
          {esBaja && (
            <div className="p-5 rounded-2xl bg-red-50/50 border-2 border-red-200 space-y-4">
              <div>
                <h3 className="text-sm font-black text-red-900 uppercase">Firmar la Baja del Contrato</h3>
                <p className="text-xs text-red-700">Indica la fecha de baja y firma abajo para confirmar la finalización del servicio.</p>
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
                      onClick={limpiarFirma}
                      className="text-[11px] font-bold text-zinc-500 hover:text-red-600 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Eraser className="w-3.5 h-3.5" /> Limpiar firma
                    </button>
                  </div>
                  <canvas
                    ref={canvasRef}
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
              className={`inline-flex items-center gap-2 text-white px-7 py-3 rounded-xl text-sm font-bold shadow-lg cursor-pointer transition-all disabled:opacity-50 ${
                esBaja ? 'bg-red-600 hover:bg-red-700' : 'bg-zinc-900 hover:bg-zinc-800'
              }`}
            >
              <Check className="w-4 h-4" /> {saving ? 'Enviando...' : esBaja ? 'Firmar Baja y Enviar' : 'Firmar y Enviar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
