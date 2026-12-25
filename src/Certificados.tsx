import { useState, useEffect, useMemo, useRef } from 'react';
import { 
  FileCheck, Download, Search, CheckCircle2, CircleX, Clock, Trash2, Eye, 
  Building2, MapPin, User, CalendarDays, AlertTriangle, Plus, 
  Wrench, PlayCircle, FileText, X, Pencil
} from 'lucide-react';
import { HandOptionsIcon } from './components/HandOptionsIcon';
import ConfirmationModal from './ConfirmationModal';
import { generarCertificadoPDF, generarCertificadoPDFView } from './pdfGenerator';
import { subscribeCertificados, deleteCertificado, addCertificado, subscribeFirmasConfig, type FirmaConfig } from './firebase';
import {
  obtenerSiguienteNumeroCertificadoConfigurado,
  registrarNumeroGenerado,
  extraerNumeroDeCodigo,
  getConfiguracionContadores
} from './services/contadoresService';
import DetailModal from './components/DetailModal';
import SearchableSelect from './components/SearchableSelect';

const isCanvasBlank = (canvas: HTMLCanvasElement | null): boolean => {
  if (!canvas) return true;
  const ctx = canvas.getContext('2d');
  if (!ctx) return true;
  const pixelBuffer = new Uint32Array(
    ctx.getImageData(0, 0, canvas.width, canvas.height).data.buffer
  );
  return !pixelBuffer.some(color => color !== 0);
};

export const CATEGORIAS_CERTIFICADO = [
  {
    id: 'revision',
    nombre: 'Certificado de Revisión',
    descripcion: 'Revisión periódica de mantenimiento PCI',
    icono: CheckCircle2,
    colorBadge: 'bg-amber-50 text-amber-800 border-amber-200',
    colorBtn: 'bg-amber-500 hover:bg-amber-600',
    colorIconBg: 'bg-amber-100 text-amber-800',
    plantillaTexto: 'CERTIFICA que se ha efectuado la revisión periódica de los equipos y sistemas de protección contra incendios según la normativa vigente (R.D. 513/2017).'
  },
  {
    id: 'instalacion',
    nombre: 'Certificado de Instalación',
    descripcion: 'Nuevas instalaciones de sistemas y equipos PCI',
    icono: Wrench,
    colorBadge: 'bg-red-50 text-red-700 border-red-200',
    colorBtn: 'bg-red-600 hover:bg-red-700',
    colorIconBg: 'bg-red-100 text-red-700',
    plantillaTexto: 'ABANFOC S.L. CERTIFICA: que se ha realizado la instalación completa de los sistemas de protección contra incendios indicados, habiendo sido ejecutados según proyecto técnico y normativa R.D. 513/2017.'
  },
  {
    id: 'reparacion',
    nombre: 'Certificado de Reparación',
    descripcion: 'Corrección de deficiencias y sustitución de elementos',
    icono: AlertTriangle,
    colorBadge: 'bg-blue-50 text-blue-700 border-blue-200',
    colorBtn: 'bg-blue-600 hover:bg-blue-700',
    colorIconBg: 'bg-blue-100 text-blue-700',
    plantillaTexto: 'CERTIFICA que se han reparado y subsanado satisfactoriamente las deficiencias detectadas en los equipos y sistemas de protección contra incendios.'
  },
  {
    id: 'puesta_en_marcha',
    nombre: 'Certificado de Puesta en Marcha',
    descripcion: 'Pruebas funcionales de servicio e inspección',
    icono: PlayCircle,
    colorBadge: 'bg-purple-50 text-purple-700 border-purple-200',
    colorBtn: 'bg-purple-600 hover:bg-purple-700',
    colorIconBg: 'bg-purple-100 text-purple-700',
    plantillaTexto: 'CERTIFICA que se han realizado con resultado favorable las pruebas de puesta en marcha, presión y funcionamiento en carga de los sistemas instalados.'
  },
  {
    id: 'obligacion_salarial',
    nombre: 'Certificado de Obligación Salarial',
    descripcion: 'Cumplimiento laboral y salarial del personal',
    icono: FileCheck,
    colorBadge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    colorBtn: 'bg-emerald-600 hover:bg-emerald-700',
    colorIconBg: 'bg-emerald-100 text-emerald-700',
    plantillaTexto: 'Que dicha empresa cumple con todas las obligaciones legales de naturaleza salarial, con los trabajadores asignados al expediente, mediante el abono de sus correspondientes nóminas, encontrándose al corriente en el pago de los salarios de los mismos.\n\nLos trabajadores y/o el/los Representantes de los mismos abajo firmantes, declaran encontrarse al corriente de todas sus obligaciones de carácter salarial.'
  },
  {
    id: 'generico',
    nombre: 'Certificado Genérico',
    descripcion: 'Certificaciones especiales con título libre',
    icono: FileText,
    colorBadge: 'bg-orange-50 text-orange-700 border-orange-200',
    colorBtn: 'bg-orange-500 hover:bg-orange-600',
    colorIconBg: 'bg-orange-100 text-orange-700',
    plantillaTexto: 'CERTIFICA que se han realizado los trabajos y verificaciones técnicas descritas a continuación en las instalaciones del centro de trabajo.'
  }
];

const FILTER_STYLES: Record<string, { inactive: string; active: string; countInactive: string; countActive: string }> = {
  todos: {
    inactive: 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200 border border-zinc-200/80',
    active: 'bg-zinc-900 text-white shadow-xs border border-zinc-900',
    countInactive: 'bg-zinc-200 text-zinc-700',
    countActive: 'bg-white/20 text-white',
  },
  instalacion: {
    inactive: 'bg-red-50 text-red-700 hover:bg-red-100 border border-red-200',
    active: 'bg-red-600 text-white shadow-xs border border-red-600',
    countInactive: 'bg-red-100 text-red-800',
    countActive: 'bg-white/20 text-white',
  },
  reparacion: {
    inactive: 'bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200',
    active: 'bg-blue-600 text-white shadow-xs border border-blue-600',
    countInactive: 'bg-blue-100 text-blue-800',
    countActive: 'bg-white/20 text-white',
  },
  revision: {
    inactive: 'bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-200',
    active: 'bg-amber-500 text-white shadow-xs border border-amber-500',
    countInactive: 'bg-amber-100 text-amber-900',
    countActive: 'bg-white/20 text-white',
  },
  puesta_en_marcha: {
    inactive: 'bg-purple-50 text-purple-700 hover:bg-purple-100 border border-purple-200',
    active: 'bg-purple-600 text-white shadow-xs border border-purple-600',
    countInactive: 'bg-purple-100 text-purple-800',
    countActive: 'bg-white/20 text-white',
  },
  obligacion_salarial: {
    inactive: 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200',
    active: 'bg-emerald-600 text-white shadow-xs border border-emerald-600',
    countInactive: 'bg-emerald-100 text-emerald-800',
    countActive: 'bg-white/20 text-white',
  },
  generico: {
    inactive: 'bg-orange-50 text-orange-700 hover:bg-orange-100 border border-orange-200',
    active: 'bg-orange-500 text-white shadow-xs border border-orange-500',
    countInactive: 'bg-orange-100 text-orange-800',
    countActive: 'bg-white/20 text-white',
  },
};

export default function Certificados() {
  const [certificados, setCertificados] = useState<any[]>([]);
  const [clientes] = useState<any[]>(() => JSON.parse(localStorage.getItem('firecheck_db_clientes') || '[]'));
  const [centros] = useState<any[]>(() => JSON.parse(localStorage.getItem('firecheck_db_centros') || '[]'));
  const [sistemas] = useState<any[]>(() => JSON.parse(localStorage.getItem('firecheck_db_centro_sistemas') || '[]'));
  const [equipos, setEquipos] = useState<any[]>([]);
  const [tecnicos] = useState<any[]>(() => JSON.parse(localStorage.getItem('firecheck_db_tecnicos') || '[]'));
  
  const [searchTerm, setSearchTerm] = useState('');
  const [activeCategoryFilter, setActiveCategoryFilter] = useState<string>('todos');
  const [limiteCertificados, setLimiteCertificados] = useState<number | 'todos'>(10);
  const [accionesModalItem, setAccionesModalItem] = useState<any | null>(null);
  
  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);
  const [certificadoIdToDelete, setCertificadoIdToDelete] = useState<string | null>(null);
  
  // Detail modal state
  const [selectedCert, setSelectedCert] = useState<any | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);

  // Modal de creación y edición manual
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingCert, setEditingCert] = useState<any | null>(null);
  const [firmaTecnicoData, setFirmaTecnicoData] = useState<string>('');
  const canvasTecnicoRef = useRef<HTMLCanvasElement>(null);
  const [firmasConfig, setFirmasConfig] = useState<FirmaConfig[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('firecheck_db_firmas') || '[]');
    } catch { return []; }
  });
  const [firmaGuardadaId, setFirmaGuardadaId] = useState<string>('');
  const [modoCentroManual, setModoCentroManual] = useState(false);
  const [formManualCert, setFormManualCert] = useState({
    clienteId: '',
    centroId: '',
    centroNombreLibre: '',
    tecnicoId: '',
    tipoCertificado: 'revision',
    tituloCertificado: '',
    numeroMantenimiento: '',
    fechaCreacion: new Date().toISOString().split('T')[0],
    estado: 'Favorable',
    textoCertificado: '',
    observaciones: ''
  });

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
    if (isCreateModalOpen) {
      const timer = setTimeout(() => {
        if (canvasTecnicoRef.current) {
          initCanvasDraw(canvasTecnicoRef.current);
          const ctx = canvasTecnicoRef.current.getContext('2d');
          if (ctx) {
            ctx.clearRect(0, 0, canvasTecnicoRef.current.width, canvasTecnicoRef.current.height);
            if (firmaTecnicoData) {
              const img = new Image();
              img.crossOrigin = 'anonymous';
              img.onload = () => {
                ctx.drawImage(img, 0, 0, canvasTecnicoRef.current!.width, canvasTecnicoRef.current!.height);
              };
              img.src = firmaTecnicoData;
            }
          }
        }
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [isCreateModalOpen, firmaTecnicoData]);

  useEffect(() => {
    const unsubCertificados = subscribeCertificados((firebaseCertificados) => {
      setCertificados(firebaseCertificados);
      localStorage.setItem('firecheck_db_certificados', JSON.stringify(firebaseCertificados));
    });
    const unsubFirmas = subscribeFirmasConfig((list) => {
      setFirmasConfig(list);
      try {
        localStorage.setItem('firecheck_db_firmas', JSON.stringify(list));
      } catch { /* ignore */ }
    });
    const storedEquipos = JSON.parse(localStorage.getItem('firecheck_db_equipos_instalados') || '[]');
    setEquipos(storedEquipos);

    return () => {
      unsubCertificados();
      unsubFirmas();
    };
  }, []);

  const handleDeleteCertificado = (id: string) => {
    setCertificadoIdToDelete(id);
    setIsConfirmModalOpen(true);
  };

  const confirmDeleteCertificado = async () => {
    if (!certificadoIdToDelete) return;
    setIsConfirmModalOpen(false);
    try {
      await deleteCertificado(certificadoIdToDelete);
    } catch (e) {
      console.error("Error al eliminar certificado:", e);
      alert("Error al eliminar el certificado de la base de datos.");
    }
    setCertificadoIdToDelete(null);
  };

  const handleOpenCreateModal = (tipoId?: string) => {
    setEditingCert(null);
    setFirmaTecnicoData('');
    setFirmaGuardadaId('');
    const catId = tipoId || 'revision';
    const cat = CATEGORIAS_CERTIFICADO.find(c => c.id === catId) || CATEGORIAS_CERTIFICADO[0];
    const year = new Date().getFullYear();
    const numConfig = obtenerSiguienteNumeroCertificadoConfigurado(certificados);
    const randomCorr = Math.floor(1000 + Math.random() * 9000);
    const numSugerido = numConfig || `CERT-${year}-${randomCorr}`;

    setModoCentroManual(false);
    setFormManualCert({
      clienteId: '',
      centroId: '',
      centroNombreLibre: '',
      tecnicoId: tecnicos[0]?.id || '',
      tipoCertificado: cat.id,
      tituloCertificado: cat.id === 'generico' ? 'CERTIFICADO DE GARANTÍA Y CONFORMIDAD' : '',
      numeroMantenimiento: numSugerido,
      fechaCreacion: new Date().toISOString().split('T')[0],
      estado: 'Favorable',
      textoCertificado: cat.plantillaTexto,
      observaciones: ''
    });
    setIsCreateModalOpen(true);
  };

  const handleOpenEditModal = (cert: any) => {
    setEditingCert(cert);
    setFirmaTecnicoData(cert.firmaTecnico || '');
    setFirmaGuardadaId('');
    setModoCentroManual(Boolean(cert.centroNombreLibre && !cert.centroId));
    setFormManualCert({
      clienteId: cert.clienteId || '',
      centroId: cert.centroId || '',
      centroNombreLibre: cert.centroNombreLibre || '',
      tecnicoId: cert.tecnicoId || '',
      tipoCertificado: cert.tipoCertificado || 'revision',
      tituloCertificado: cert.tituloCertificado || '',
      numeroMantenimiento: cert.numeroMantenimiento || '',
      fechaCreacion: cert.fechaCreacion ? cert.fechaCreacion.split('T')[0] : new Date().toISOString().split('T')[0],
      estado: cert.estado || 'Favorable',
      textoCertificado: cert.textoCertificado || '',
      observaciones: cert.observaciones || ''
    });
    setIsCreateModalOpen(true);
  };

  const handleCategoryChangeInForm = (newTipo: string) => {
    const cat = CATEGORIAS_CERTIFICADO.find(c => c.id === newTipo) || CATEGORIAS_CERTIFICADO[0];
    setFormManualCert(prev => ({
      ...prev,
      tipoCertificado: newTipo,
      tituloCertificado: newTipo === 'generico' ? (prev.tituloCertificado || 'CERTIFICADO OFICIAL') : '',
      textoCertificado: cat.plantillaTexto
    }));
  };

  const handleSaveManualCert = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formManualCert.clienteId) return alert('Por favor, selecciona un cliente.');
    const centroManualLimpio = (formManualCert.centroNombreLibre || '').trim();
    if (!formManualCert.centroId && !centroManualLimpio) {
      return alert('Por favor, selecciona o escribe un centro de trabajo.');
    }

    const centroObj = formManualCert.centroId
      ? centros.find(c => c._docId === formManualCert.centroId || c.id === formManualCert.centroId)
      : null;
    const empId = centroObj?.empresaId || '';

    const catInfo = CATEGORIAS_CERTIFICADO.find(c => c.id === formManualCert.tipoCertificado);

    // Capturar firma del técnico del canvas
    const rawFirma = canvasTecnicoRef.current ? canvasTecnicoRef.current.toDataURL('image/png') : '';
    const firmaFinal = (canvasTecnicoRef.current && !isCanvasBlank(canvasTecnicoRef.current)) ? rawFirma : firmaTecnicoData;

    const certToSave: any = editingCert ? {
      ...editingCert,
      clienteId: formManualCert.clienteId,
      centroId: modoCentroManual ? '' : formManualCert.centroId,
      centroNombreLibre: modoCentroManual ? centroManualLimpio : '',
      empresaId: empId || editingCert.empresaId || '',
      numeroMantenimiento: formManualCert.numeroMantenimiento.trim() || editingCert.numeroMantenimiento,
      fechaCreacion: formManualCert.fechaCreacion ? new Date(formManualCert.fechaCreacion).toISOString() : editingCert.fechaCreacion,
      estado: formManualCert.estado,
      tecnicoId: formManualCert.tecnicoId,
      tipoCertificado: formManualCert.tipoCertificado,
      tituloCertificado: formManualCert.tipoCertificado === 'generico' ? (formManualCert.tituloCertificado || 'CERTIFICADO OFICIAL') : (catInfo?.nombre || 'CERTIFICADO'),
      textoCertificado: formManualCert.textoCertificado,
      observaciones: formManualCert.observaciones,
      firmaTecnico: firmaFinal,
      updatedAt: new Date().toISOString()
    } : {
      id: `cert-man-${Date.now()}`,
      clienteId: formManualCert.clienteId,
      centroId: modoCentroManual ? '' : formManualCert.centroId,
      centroNombreLibre: modoCentroManual ? centroManualLimpio : '',
      empresaId: empId,
      parteId: `parte-man-${Date.now()}`,
      numeroMantenimiento: formManualCert.numeroMantenimiento.trim() || `CERT-${new Date().getFullYear()}-001`,
      fechaCreacion: formManualCert.fechaCreacion ? new Date(formManualCert.fechaCreacion).toISOString() : new Date().toISOString(),
      estado: formManualCert.estado,
      tecnicoId: formManualCert.tecnicoId,
      tipoCertificado: formManualCert.tipoCertificado,
      tituloCertificado: formManualCert.tipoCertificado === 'generico' ? (formManualCert.tituloCertificado || 'CERTIFICADO OFICIAL') : (catInfo?.nombre || 'CERTIFICADO'),
      textoCertificado: formManualCert.textoCertificado,
      observaciones: formManualCert.observaciones,
      firmaTecnico: firmaFinal,
      esManual: true
    };

    try {
      await addCertificado(certToSave);
      if (!editingCert) {
        try {
          const confCert = getConfiguracionContadores().certificados;
          const numExtraido = extraerNumeroDeCodigo(certToSave.numeroMantenimiento, confCert.prefijo);
          if (numExtraido !== null) {
            registrarNumeroGenerado('certificados', numExtraido, certToSave.numeroMantenimiento);
          }
        } catch {}
      }
      setIsCreateModalOpen(false);
      setEditingCert(null);
      setFirmaTecnicoData('');
    } catch (err) {
      console.error("Error guardando certificado:", err);
      alert("Error al guardar el certificado en la base de datos.");
    }
  };

  const sortedAndFilteredCertificados = useMemo(() => {
    const filtered = certificados.filter(cert => {
      const cliente = clientes.find(c => c.id === cert.clienteId);
      const centro = centros.find(c => c._docId === cert.centroId || c.id === cert.centroId);
      const term = searchTerm.toLowerCase();

      // Filtro de categoría activa
      const certTipo = cert.tipoCertificado || 'revision';
      if (activeCategoryFilter !== 'todos' && certTipo !== activeCategoryFilter) {
        return false;
      }

      const certNum = cert.numeroMantenimiento || cert.id || '';
      const tituloCert = cert.tituloCertificado || '';

      const centroNombreCert = centro?.nombre || cert.centroNombreLibre || '';

      return (
        certNum.toLowerCase().includes(term) ||
        tituloCert.toLowerCase().includes(term) ||
        (cliente && cliente.nombre.toLowerCase().includes(term)) ||
        (centroNombreCert && centroNombreCert.toLowerCase().includes(term))
      );
    });

    return filtered.sort((a, b) => new Date(b.fechaCreacion).getTime() - new Date(a.fechaCreacion).getTime());
  }, [certificados, clientes, centros, searchTerm, activeCategoryFilter]);

  const certificadosAMostrar = useMemo(() => {
    if (limiteCertificados === 'todos') return sortedAndFilteredCertificados;
    return sortedAndFilteredCertificados.slice(0, Number(limiteCertificados));
  }, [sortedAndFilteredCertificados, limiteCertificados]);

  const clienteOptions = useMemo(() => {
    return [...clientes]
      .sort((a, b) => (a.nombre || '').localeCompare(b.nombre || '', 'es', { sensitivity: 'base' }))
      .map(c => ({
        value: c.id,
        label: c.nombre || '',
        sublabel: c.cif ? `CIF: ${c.cif}` : undefined
      }));
  }, [clientes]);

  const centrosFiltradosPorCliente = useMemo(() => {
    if (!formManualCert.clienteId) return [];
    return centros.filter(c => c.clienteId === formManualCert.clienteId);
  }, [centros, formManualCert.clienteId]);

  const centroOptions = useMemo(() => {
    return [...centrosFiltradosPorCliente]
      .sort((a, b) => (a.nombre || '').localeCompare(b.nombre || '', 'es', { sensitivity: 'base' }))
      .map(c => ({
        value: c._docId || c.id,
        label: c.nombre || '',
        sublabel: c.poblacion ? `Población: ${c.poblacion}` : undefined
      }));
  }, [centrosFiltradosPorCliente]);

  const handleGenerarPDF = async (cert: any) => {
    try {
      const cliente = clientes.find(cl => cl.id === cert.clienteId);
      const centroEncontrado = centros.find(c => c._docId === cert.centroId || c.id === cert.centroId);
      const centro = centroEncontrado || (cert.centroNombreLibre ? {
        id: 'manual',
        nombre: cert.centroNombreLibre,
        direccion: cliente?.direccion || '',
        poblacion: cliente?.poblacion || '',
        provincia: cliente?.provincia || ''
      } : null);
      const tecnico = tecnicos.find(t => t.id === cert.tecnicoId);
      
      if (!centro || !cliente) {
        alert("No se encontró el centro o cliente asociado al certificado.");
        return;
      }
      
      const sistemasDelCentro = centroEncontrado ? sistemas.filter((s: any) => s.centroId === centroEncontrado._docId || s.centroId === centroEncontrado.id) : [];
      const equiposDelCentro = centroEncontrado ? equipos.filter((e: any) => e.centroId === centroEncontrado._docId || e.centroId === centroEncontrado.id) : [];
      
      const albaranes = JSON.parse(localStorage.getItem('firecheck_db_albaranes') || '[]');
      const albaranData = albaranes.find((a: any) => a.parteId === cert.parteId);
      
      const empresas = JSON.parse(localStorage.getItem('firecheck_db_empresas') || '[]');
      const abanfocEmp = empresas.find((e: any) => e.nombre && typeof e.nombre === 'string' && e.nombre.toUpperCase().includes('ABANFOC')) || empresas[0];
      const empresaSeleccionada = abanfocEmp || { nombre: 'ABANFOC S.L.', cif: 'B16794679', rasic: '106001687', logoUrl: '/logo.png' };

      const nombreTecnico = tecnico ? `${tecnico.nombre} ${tecnico.apellidos}` : 'No asignado';
      await generarCertificadoPDF(
        cliente, 
        centro, 
        cert, 
        nombreTecnico, 
        cert.estado, 
        sistemasDelCentro, 
        equiposDelCentro,
        undefined,
        cert.firmaTecnico || albaranData?.firmaTecnico,
        undefined,
        false,
        empresaSeleccionada
      );
    } catch (e) {
      console.error(e);
      alert("Hubo un error al generar el PDF.");
    }
  };

  const handleViewPDF = async (cert: any) => {
    try {
      const cliente = clientes.find(cl => cl.id === cert.clienteId);
      const centroEncontrado = centros.find(c => c._docId === cert.centroId || c.id === cert.centroId);
      const centro = centroEncontrado || (cert.centroNombreLibre ? {
        id: 'manual',
        nombre: cert.centroNombreLibre,
        direccion: cliente?.direccion || '',
        poblacion: cliente?.poblacion || '',
        provincia: cliente?.provincia || ''
      } : null);
      const tecnico = tecnicos.find(t => t.id === cert.tecnicoId);
      if (!centro || !cliente) return;
      const sistemasDelCentro = centroEncontrado ? sistemas.filter((s: any) => s.centroId === centroEncontrado._docId || s.centroId === centroEncontrado.id) : [];
      const equiposDelCentro = centroEncontrado ? equipos.filter((e: any) => e.centroId === centroEncontrado._docId || e.centroId === centroEncontrado.id) : [];
      const albaranes = JSON.parse(localStorage.getItem('firecheck_db_albaranes') || '[]');
      const albaranData = albaranes.find((a: any) => a.parteId === cert.parteId);
      
      const empresas = JSON.parse(localStorage.getItem('firecheck_db_empresas') || '[]');
      const abanfocEmp = empresas.find((e: any) => e.nombre && typeof e.nombre === 'string' && e.nombre.toUpperCase().includes('ABANFOC')) || empresas[0];
      const empresaSeleccionada = abanfocEmp || { nombre: 'ABANFOC S.L.', cif: 'B16794679', rasic: '106001687', logoUrl: '/logo.png' };
      
      const nombreTecnico = tecnico ? `${tecnico.nombre} ${tecnico.apellidos}` : 'No asignado';
      
      const pdfBlobUrl = await generarCertificadoPDFView(
        cliente, 
        centro, 
        cert, 
        nombreTecnico, 
        cert.estado, 
        sistemasDelCentro, 
        equiposDelCentro,
        undefined,
        cert.firmaTecnico || albaranData?.firmaTecnico,
        undefined,
        false,
        empresaSeleccionada
      );
      window.open(pdfBlobUrl, '_blank');
    } catch (e) {
      console.error(e);
    }
  };

  const handleViewDetail = (cert: any) => {
    setSelectedCert(cert);
    setIsDetailOpen(true);
  };

  return (
    <>
      <div className="min-h-screen bg-[#F8FAFC] px-4 md:px-8 py-6">
        {/* Header en una sola línea integrada con filtros, buscador y botón de crear */}
        <div className="flex flex-col 2xl:flex-row 2xl:items-center justify-between gap-3 mb-4">
          <div className="shrink-0">
            <h1 className="text-xl sm:text-2xl font-black text-zinc-950 tracking-tight">
              Certificados Oficiales
            </h1>
            <p className="text-xs font-semibold text-zinc-500">
              Gestión y edición de certificados
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap 2xl:justify-end flex-1 2xl:ml-4">
            {/* Pestañas de filtrado compactas con colores suaves */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-none text-xs">
              <button
                type="button"
                onClick={() => setActiveCategoryFilter('todos')}
                className={`px-2.5 py-1.5 rounded-xl font-bold whitespace-nowrap transition-all cursor-pointer ${
                  activeCategoryFilter === 'todos' 
                    ? FILTER_STYLES.todos.active 
                    : FILTER_STYLES.todos.inactive
                }`}
              >
                Todos ({certificados.length})
              </button>
              {CATEGORIAS_CERTIFICADO.map(cat => {
                const cCount = certificados.filter(c => (c.tipoCertificado || 'revision') === cat.id).length;
                const active = activeCategoryFilter === cat.id;
                const Icono = cat.icono;
                const style = FILTER_STYLES[cat.id] || FILTER_STYLES.todos;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setActiveCategoryFilter(cat.id)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl font-bold whitespace-nowrap transition-all cursor-pointer ${
                      active ? style.active : style.inactive
                    }`}
                  >
                    <Icono className="w-3 h-3" />
                    <span>{cat.nombre.replace('Certificado de ', '').replace('Certificado ', '')}</span>
                    <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${active ? style.countActive : style.countInactive}`}>
                      {cCount}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Campo buscador compacto */}
            <div className="relative w-44 sm:w-56 lg:w-64 shrink-0">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-zinc-400" />
              <input 
                type="text"
                placeholder="Buscar certificado..."
                className="w-full pl-9 pr-7 py-1.5 bg-white border border-zinc-200 rounded-xl focus:border-black focus:ring-1 focus:ring-black outline-none transition-all text-xs text-zinc-900 placeholder-zinc-400 font-medium shadow-2xs"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Botón único a la derecha del buscador */}
            <button
              type="button"
              onClick={() => handleOpenCreateModal()}
              className="flex items-center justify-center gap-1.5 bg-black hover:bg-zinc-800 text-white px-3.5 py-2 rounded-xl text-xs font-bold transition-all shadow-2xs active:scale-95 cursor-pointer shrink-0 whitespace-nowrap"
              title="Crear nuevo certificado"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Crear nuevo certificado</span>
            </button>
          </div>
        </div>

        {/* ── TABLA DE CERTIFICADOS ── */}
        {sortedAndFilteredCertificados.length === 0 ? (
          <div className="bg-white rounded-3xl border border-zinc-200 p-16 text-center shadow-sm">
            <FileCheck className="w-12 h-12 text-zinc-300 mx-auto mb-4" />
            <h3 className="text-lg font-bold text-zinc-900 mb-2">No hay certificados encontrados</h3>
            <p className="text-zinc-500 mb-6 text-sm">No hay certificados registrados para el filtro o término seleccionado.</p>
            <button
              onClick={() => handleOpenCreateModal(activeCategoryFilter !== 'todos' ? activeCategoryFilter : 'revision')}
              className="inline-flex items-center gap-2 bg-black text-white px-5 py-2.5 rounded-2xl text-xs font-bold hover:bg-zinc-800 transition-all shadow-md cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Crear Certificado Manual
            </button>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-zinc-200 shadow-xs overflow-hidden overflow-x-auto">
            {/* Cabecera con color */}
            <div className="hidden md:flex items-center bg-zinc-200/90 border-b border-zinc-300 px-4 py-3 text-[11px] font-extrabold uppercase tracking-wider text-zinc-700 min-w-[780px]">
              <div className="w-52 shrink-0 pr-2">Nº Certificado</div>
              <div className="w-40 shrink-0 pr-2">Tipo de Certificado</div>
              <div className="w-28 shrink-0">Fecha</div>
              <div className="flex-1 min-w-0 pr-4">Cliente / Centro</div>
              <div className="w-28 shrink-0">Estado</div>
              <div className="w-36 shrink-0 text-right">Acciones</div>
            </div>

            <div className="divide-y divide-zinc-200 min-w-[780px] md:min-w-0">
              {certificadosAMostrar.map((cert, index) => {
                const cliente = clientes.find(c => c.id === cert.clienteId);
                const centro = centros.find(c => c._docId === cert.centroId || c.id === cert.centroId);
                const isPositivo = cert.estado === 'Favorable' || cert.estado === 'Positivo (Favorable)';
                const catInfo = CATEGORIAS_CERTIFICADO.find(c => c.id === (cert.tipoCertificado || 'revision')) || CATEGORIAS_CERTIFICADO[0];

                return (
                  <div
                    key={cert.id}
                    className={`flex flex-col md:flex-row md:items-center px-4 py-2.5 ${
                      index % 2 === 0 ? 'bg-white' : 'bg-slate-100/80'
                    } hover:bg-amber-100/90 hover:shadow-2xs transition-colors cursor-pointer group`}
                    onClick={() => setAccionesModalItem(cert)}
                  >
                    {/* Mobile */}
                    <div className="flex md:hidden items-center justify-between mb-1">
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-mono font-medium text-slate-700 bg-white border border-zinc-200 px-2 py-0.5 rounded-lg shadow-2xs">{cert.numeroMantenimiento}</span>
                        {cert.esManual && <span className="text-[9px] font-bold text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded uppercase">Manual</span>}
                      </div>
                      <div className="flex items-center gap-1">
                        <button 
                          onClick={(e) => { e.stopPropagation(); handleOpenEditModal(cert); }} 
                          className="p-1 text-zinc-400 hover:text-blue-600 rounded-xl"
                          title="Editar Certificado"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button 
                          onClick={(e) => { e.stopPropagation(); handleViewDetail(cert); }} 
                          className="p-1 text-zinc-400 hover:text-black rounded-xl"
                          title="Ver detalle"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    <div className="flex md:hidden items-center gap-2 mb-1">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold ${catInfo.colorBadge}`}>
                        {catInfo.nombre}
                      </span>
                      <span className="text-xs text-zinc-400">·</span>
                      <span className="text-xs text-zinc-500">{new Date(cert.fechaCreacion).toLocaleDateString()}</span>
                    </div>
                    <div className="flex md:hidden mb-1">
                      <div>
                        <p className="text-sm font-medium text-zinc-800">{cliente?.nombre || 'Desconocido'}</p>
                        <p className="text-xs text-zinc-500">{centro?.nombre || cert.centroNombreLibre || 'Sin centro'}</p>
                      </div>
                    </div>
                    <div className="flex md:hidden items-center justify-between mt-1">
                      <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-xl text-[10px] font-bold uppercase ${
                        isPositivo 
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' 
                          : 'bg-red-50 text-red-700 border border-red-200'
                      }`}>
                        {isPositivo ? <CheckCircle2 className="w-3 h-3" /> : <CircleX className="w-3 h-3" />}
                        {isPositivo ? 'Favorable' : 'Anomalías / Obs'}
                      </span>
                      <div className="flex gap-1">
                        <button
                          onClick={(e) => { e.stopPropagation(); handleOpenEditModal(cert); }}
                          className="p-1.5 text-zinc-400 hover:text-blue-600 hover:bg-blue-50 rounded-xl transition-all"
                          title="Editar Certificado"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={(e) => { e.stopPropagation(); handleGenerarPDF(cert); }}
                          className="p-1.5 text-zinc-400 hover:text-zinc-900 hover:bg-zinc-100 rounded-xl transition-all"
                          title="Descargar PDF"
                        >
                          <Download className="w-4 h-4" />
                        </button>
                        <button
                          onClick={(e) => { e.stopPropagation(); handleViewPDF(cert); }}
                          className="p-1.5 text-zinc-400 hover:text-red-650 hover:bg-red-50 rounded-xl transition-all"
                          title="Ver PDF"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          onClick={(e) => { e.stopPropagation(); handleDeleteCertificado(cert.id); }}
                          className="p-1.5 text-red-400 hover:text-red-700 hover:bg-red-50 rounded-xl transition-colors"
                          title="Eliminar"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Desktop cells */}
                    <div className="hidden md:flex items-center w-full">
                      <div className="w-52 shrink-0 flex items-center gap-1.5 whitespace-nowrap pr-2">
                        <span className="text-[11px] font-mono font-medium text-slate-700 bg-white border border-zinc-200/80 px-2 py-0.5 rounded shadow-2xs whitespace-nowrap">{cert.numeroMantenimiento}</span>
                        {cert.esManual && <span className="text-[9px] font-bold text-blue-600 bg-blue-50 border border-blue-200 px-1.5 py-0.5 rounded uppercase whitespace-nowrap">Manual</span>}
                      </div>
                      <div className="w-40 shrink-0 pr-2">
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold truncate max-w-full ${catInfo.colorBadge}`}>
                          {catInfo.nombre.replace('Certificado de ', '').replace('Certificado ', '')}
                        </span>
                      </div>
                      <div className="w-28 shrink-0 text-xs text-zinc-500 flex items-center gap-1">
                        <Clock className="w-3 h-3 text-zinc-400" />
                        {new Date(cert.fechaCreacion).toLocaleDateString()}
                      </div>
                      <div className="flex-1 min-w-0 pr-4">
                        <p className="text-sm font-bold text-zinc-800 truncate group-hover:text-blue-900 transition-colors">
                          {cliente?.nombre || 'Desconocido'}
                        </p>
                        <p className="text-xs font-normal text-zinc-500 truncate mt-0.5">
                          {centro?.nombre || cert.centroNombreLibre || 'Sin centro'}
                        </p>
                      </div>
                      <div className="w-28 shrink-0">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[10px] font-bold uppercase ${
                          isPositivo 
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' 
                            : 'bg-red-50 text-red-700 border border-red-200'
                        }`}>
                          {isPositivo ? <CheckCircle2 className="w-3 h-3" /> : <CircleX className="w-3 h-3" />}
                          {isPositivo ? 'Favorable' : 'Observaciones'}
                        </span>
                      </div>
                      <div className="w-36 shrink-0 flex items-center justify-end gap-1">
                        <button
                          onClick={(e) => { e.stopPropagation(); handleOpenEditModal(cert); }}
                          className="p-1.5 text-zinc-400 hover:text-blue-600 hover:bg-blue-50 rounded-xl transition-colors cursor-pointer"
                          title="Editar Certificado"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={(e) => { e.stopPropagation(); handleViewDetail(cert); }}
                          className="p-1.5 text-zinc-400 hover:text-black hover:bg-zinc-100 rounded-xl transition-colors cursor-pointer"
                          title="Ver detalle"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          onClick={(e) => { e.stopPropagation(); handleGenerarPDF(cert); }}
                          className="p-1.5 text-zinc-400 hover:text-black hover:bg-zinc-100 rounded-xl transition-all cursor-pointer"
                          title="Descargar PDF"
                        >
                          <Download className="w-4 h-4" />
                        </button>
                        <button
                          onClick={(e) => { e.stopPropagation(); handleDeleteCertificado(cert.id); }}
                          className="p-1.5 text-zinc-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition-colors cursor-pointer"
                          title="Eliminar"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ── SELECTOR DE PAGINACIÓN / LÍMITE (10 INICIAL) ── */}
        {sortedAndFilteredCertificados.length > 0 && (
          <div className="mt-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-zinc-600 bg-white px-5 py-3.5 rounded-2xl border border-zinc-200/80 shadow-xs">
            <div className="font-bold text-zinc-800 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0"></span>
              {limiteCertificados === 'todos' ? (
                <span>Mostrando todos los certificados ({sortedAndFilteredCertificados.length} en total)</span>
              ) : (
                <span>
                  Mostrando los {Math.min(Number(limiteCertificados), sortedAndFilteredCertificados.length)} últimos certificados
                  {sortedAndFilteredCertificados.length > Number(limiteCertificados) && (
                    <span className="text-zinc-400 font-normal ml-1">
                      (de {sortedAndFilteredCertificados.length} certificados en total)
                    </span>
                  )}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2.5">
              <span className="text-zinc-500 font-medium">Mostrar por página:</span>
              <div className="inline-flex rounded-xl p-1 bg-zinc-100 border border-zinc-200/80 text-xs font-bold">
                {[10, 20, 50, 100, 200, 'todos'].map((lim) => (
                  <button
                    key={lim}
                    type="button"
                    onClick={() => setLimiteCertificados(lim as any)}
                    className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                      limiteCertificados === lim
                        ? 'bg-white text-zinc-950 shadow-xs'
                        : 'text-zinc-500 hover:text-zinc-800'
                    }`}
                  >
                    {lim === 'todos' ? 'Todos' : lim}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ── MODAL FLOTANTE DE ACCIONES RÁPIDAS DEL CERTIFICADO ── */}
      {accionesModalItem && (() => {
        const cliente = clientes.find(c => c.id === accionesModalItem.clienteId);
        const centro = centros.find(c => c._docId === accionesModalItem.centroId || c.id === accionesModalItem.centroId);
        const isPositivo = accionesModalItem.estado === 'Favorable' || accionesModalItem.estado === 'Positivo (Favorable)';
        const catInfo = CATEGORIAS_CERTIFICADO.find(c => c.id === (accionesModalItem.tipoCertificado || 'revision')) || CATEGORIAS_CERTIFICADO[0];
        const numCert = accionesModalItem.numeroMantenimiento || accionesModalItem.id;
        const tituloCert = accionesModalItem.tituloCertificado || cliente?.nombre || 'Certificado Oficial';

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
                      Acciones del Certificado
                    </h3>
                    <p className="text-xs text-slate-300 truncate">
                      {numCert} • {cliente?.nombre || 'Cliente'}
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
                    <span className="text-xs font-mono font-bold text-slate-700 bg-white border border-slate-200 px-2.5 py-1 rounded-lg">
                      {numCert}
                      {accionesModalItem.esManual && <span className="ml-1 text-[9px] font-bold text-blue-600 bg-blue-50 px-1 py-0.2 rounded uppercase">Manual</span>}
                    </span>
                    <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold ${catInfo.colorBadge}`}>
                      {catInfo.nombre}
                    </span>
                  </div>

                  <div>
                    <p className="text-sm font-bold text-slate-900">{tituloCert}</p>
                    <p className="text-xs font-medium text-slate-600 mt-0.5">{cliente?.nombre} · {centro?.nombre || accionesModalItem.centroNombreLibre || 'Sin centro'}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 pt-1 border-t border-slate-200/60">
                    <div className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>{new Date(accionesModalItem.fechaCreacion).toLocaleDateString()}</span>
                    </div>
                    <div className="flex items-center gap-1.5 ml-auto">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold uppercase ${
                        isPositivo 
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' 
                          : 'bg-red-50 text-red-700 border border-red-200'
                      }`}>
                        {isPositivo ? <CheckCircle2 className="w-3 h-3" /> : <CircleX className="w-3 h-3" />}
                        {isPositivo ? 'Favorable' : 'Observaciones'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Botones de acción */}
                <div className="grid grid-cols-1 gap-2.5 pt-1">
                  {/* Ver Detalle Oficial */}
                  <button
                    type="button"
                    onClick={() => {
                      const cert = accionesModalItem;
                      setAccionesModalItem(null);
                      handleViewDetail(cert);
                    }}
                    className="w-full flex items-center gap-3 p-3.5 rounded-2xl border border-slate-200 hover:border-blue-300 bg-white hover:bg-blue-50/50 text-slate-700 hover:text-blue-900 transition-all font-semibold text-xs cursor-pointer group shadow-2xs"
                  >
                    <div className="w-9 h-9 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                      <Eye className="w-4 h-4" />
                    </div>
                    <div className="text-left flex-1 min-w-0">
                      <div className="font-bold text-slate-800 group-hover:text-blue-900">
                        Ver Detalle Completo
                      </div>
                      <div className="text-[11px] text-slate-400">
                        Inspeccionar ficha, datos técnicos y firmas del certificado
                      </div>
                    </div>
                  </button>

                  {/* Ver PDF en Nueva Pestaña */}
                  <button
                    type="button"
                    onClick={() => {
                      const cert = accionesModalItem;
                      setAccionesModalItem(null);
                      handleViewPDF(cert);
                    }}
                    className="w-full flex items-center gap-3 p-3.5 rounded-2xl border border-slate-200 hover:border-emerald-300 bg-white hover:bg-emerald-50/50 text-slate-700 hover:text-emerald-900 transition-all font-semibold text-xs cursor-pointer group shadow-2xs"
                  >
                    <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                      <FileText className="w-4 h-4" />
                    </div>
                    <div className="text-left flex-1 min-w-0">
                      <div className="font-bold text-slate-800 group-hover:text-emerald-900">
                        Ver Documento PDF Oficial
                      </div>
                      <div className="text-[11px] text-slate-400">
                        Abrir visor de certificado en una nueva pestaña
                      </div>
                    </div>
                  </button>

                  {/* Descargar PDF */}
                  <button
                    type="button"
                    onClick={() => {
                      const cert = accionesModalItem;
                      setAccionesModalItem(null);
                      handleGenerarPDF(cert);
                    }}
                    className="w-full flex items-center gap-3 p-3.5 rounded-2xl border border-slate-200 hover:border-amber-300 bg-white hover:bg-amber-50/50 text-slate-700 hover:text-amber-900 transition-all font-semibold text-xs cursor-pointer group shadow-2xs"
                  >
                    <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                      <Download className="w-4 h-4" />
                    </div>
                    <div className="text-left flex-1 min-w-0">
                      <div className="font-bold text-slate-800 group-hover:text-amber-900">
                        Descargar Certificado PDF
                      </div>
                      <div className="text-[11px] text-slate-400">
                        Guardar el documento oficial firmado en tu equipo
                      </div>
                    </div>
                  </button>

                  {/* Editar Certificado */}
                  <button
                    type="button"
                    onClick={() => {
                      const cert = accionesModalItem;
                      setAccionesModalItem(null);
                      handleOpenEditModal(cert);
                    }}
                    className="w-full flex items-center gap-3 p-3.5 rounded-2xl border border-slate-200 hover:border-purple-300 bg-white hover:bg-purple-50/50 text-slate-700 hover:text-purple-900 transition-all font-semibold text-xs cursor-pointer group shadow-2xs"
                  >
                    <div className="w-9 h-9 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                      <Pencil className="w-4 h-4" />
                    </div>
                    <div className="text-left flex-1 min-w-0">
                      <div className="font-bold text-slate-800 group-hover:text-purple-900">
                        Editar Certificado
                      </div>
                      <div className="text-[11px] text-slate-400">
                        Modificar textos, fecha, estado o firma técnica
                      </div>
                    </div>
                  </button>

                  {/* Eliminar Certificado */}
                  <button
                    type="button"
                    onClick={() => {
                      const cert = accionesModalItem;
                      setAccionesModalItem(null);
                      handleDeleteCertificado(cert.id);
                    }}
                    className="w-full flex items-center gap-3 p-3.5 rounded-2xl border border-slate-200 hover:border-red-300 bg-white hover:bg-red-50/40 text-slate-700 hover:text-red-700 transition-all font-semibold text-xs cursor-pointer group shadow-2xs"
                  >
                    <div className="w-9 h-9 rounded-xl bg-red-100 text-red-700 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                      <Trash2 className="w-4 h-4" />
                    </div>
                    <div className="text-left flex-1 min-w-0">
                      <div className="font-bold text-red-900">
                        Eliminar Certificado
                      </div>
                      <div className="text-[11px] text-red-500">
                        Eliminar este certificado de los registros oficiales
                      </div>
                    </div>
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ── MODAL PARA CREAR CERTIFICADO MANUAL ── */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-[100]">
          <div className="bg-white rounded-3xl w-full max-w-2xl shadow-2xl flex flex-col animate-in fade-in zoom-in-95 duration-200 overflow-hidden border border-zinc-200">
            <div className="px-6 py-4 border-b border-zinc-100 flex items-center justify-between bg-zinc-50/80">
              <div>
                <h2 className="text-lg font-bold text-zinc-900 flex items-center gap-2">
                  {editingCert ? <Pencil className="w-5 h-5 text-blue-600" /> : <Plus className="w-5 h-5 text-black" />}
                  {editingCert ? 'Editar Certificado' : 'Crear Certificado Manual'}
                </h2>
                <p className="text-xs text-zinc-500">
                  {editingCert ? 'Modificar datos del certificado oficial registrado.' : 'Emitir certificado oficial de forma manual.'}
                </p>
              </div>
              <button 
                onClick={() => { setIsCreateModalOpen(false); setEditingCert(null); }} 
                className="p-2 text-zinc-400 hover:text-black hover:bg-white rounded-xl transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveManualCert} className="p-6 space-y-4 overflow-y-auto max-h-[75vh]">
              {/* Tipo de Certificado */}
              <div>
                <label className="block text-xs font-bold text-zinc-700 uppercase mb-1.5">Tipo de Certificado *</label>
                <select
                  value={formManualCert.tipoCertificado}
                  onChange={e => handleCategoryChangeInForm(e.target.value)}
                  className="w-full px-4 py-2.5 bg-zinc-50 border border-zinc-200 rounded-xl text-sm font-semibold outline-none focus:bg-white focus:border-black focus:ring-1 focus:ring-black transition-all text-zinc-900"
                >
                  {CATEGORIAS_CERTIFICADO.map(cat => (
                    <option key={cat.id} value={cat.id}>{cat.nombre}</option>
                  ))}
                </select>
              </div>

              {/* Título Personalizado si es Genérico */}
              {formManualCert.tipoCertificado === 'generico' && (
                <div>
                  <label className="block text-xs font-bold text-zinc-700 uppercase mb-1.5">Título Personalizado del Certificado *</label>
                  <input
                    required
                    type="text"
                    value={formManualCert.tituloCertificado}
                    onChange={e => setFormManualCert({ ...formManualCert, tituloCertificado: e.target.value })}
                    placeholder="Ej. CERTIFICADO DE GARANTÍA Y CONFORMIDAD TÉCNICA"
                    className="w-full px-4 py-2.5 bg-amber-50/70 border border-amber-300 rounded-xl text-sm font-bold text-amber-950 placeholder-amber-700/40 outline-none focus:bg-amber-100 focus:border-amber-500 transition-all"
                  />
                </div>
              )}

              {/* Cliente y Centro */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-zinc-700 uppercase mb-1.5">Seleccionar Cliente *</label>
                  <SearchableSelect
                    options={clienteOptions}
                    value={formManualCert.clienteId}
                    onChange={(val) => {
                      const tieneCentrosCli = centros.some(c => c.clienteId === val);
                      setModoCentroManual(Boolean(val && !tieneCentrosCli));
                      setFormManualCert(prev => ({ ...prev, clienteId: val, centroId: '', centroNombreLibre: '' }));
                    }}
                    placeholder="-- Buscar o seleccionar cliente --"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <label className="block text-xs font-bold text-zinc-700 uppercase">Centro de Trabajo *</label>
                    {formManualCert.clienteId && centrosFiltradosPorCliente.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          const nextManual = !modoCentroManual;
                          setModoCentroManual(nextManual);
                          setFormManualCert(prev => ({
                            ...prev,
                            centroId: nextManual ? '' : prev.centroId,
                            centroNombreLibre: nextManual ? prev.centroNombreLibre : ''
                          }));
                        }}
                        className="text-[11px] font-bold text-blue-600 hover:text-blue-800 underline cursor-pointer"
                      >
                        {modoCentroManual ? 'Elegir de la lista' : 'Escribir manualmente'}
                      </button>
                    )}
                  </div>
                  {modoCentroManual ? (
                    <input
                      type="text"
                      value={formManualCert.centroNombreLibre}
                      onChange={(e) => setFormManualCert(prev => ({ ...prev, centroNombreLibre: e.target.value, centroId: '' }))}
                      placeholder="Escribe el nombre del centro de trabajo..."
                      className="w-full px-3 py-2.5 bg-zinc-50 border border-zinc-200 rounded-xl text-sm outline-none focus:bg-white focus:border-black transition-all text-zinc-900"
                    />
                  ) : (
                    <SearchableSelect
                      options={centroOptions}
                      value={formManualCert.centroId}
                      disabled={!formManualCert.clienteId}
                      onChange={(val) => {
                        setFormManualCert(prev => ({ ...prev, centroId: val, centroNombreLibre: '' }));
                      }}
                      placeholder={!formManualCert.clienteId ? '-- Selecciona primero un cliente --' : '-- Buscar o seleccionar centro --'}
                    />
                  )}
                </div>
              </div>

              {/* Ref, Fecha, Técnico y Estado */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-zinc-700 uppercase mb-1">Nº Referencia</label>
                  <input
                    type="text"
                    value={formManualCert.numeroMantenimiento}
                    onChange={e => setFormManualCert({ ...formManualCert, numeroMantenimiento: e.target.value })}
                    placeholder="CERT-2026-0001"
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-mono font-bold outline-none focus:bg-white focus:border-black transition-all text-zinc-900"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-zinc-700 uppercase mb-1">Fecha Emisión</label>
                  <input
                    type="date"
                    value={formManualCert.fechaCreacion}
                    onChange={e => setFormManualCert({ ...formManualCert, fechaCreacion: e.target.value })}
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-medium outline-none focus:bg-white focus:border-black transition-all text-zinc-900"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-zinc-700 uppercase mb-1">Técnico</label>
                  <select
                    value={formManualCert.tecnicoId}
                    onChange={e => setFormManualCert({ ...formManualCert, tecnicoId: e.target.value })}
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-medium outline-none focus:bg-white focus:border-black transition-all text-zinc-900"
                  >
                    <option value="">-- Sin asignar --</option>
                    {tecnicos.map(t => (
                      <option key={t.id} value={t.id}>{t.nombre} {t.apellidos}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-zinc-700 uppercase mb-1">Resultado</label>
                  <select
                    value={formManualCert.estado}
                    onChange={e => setFormManualCert({ ...formManualCert, estado: e.target.value })}
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-bold outline-none focus:bg-white focus:border-black transition-all text-zinc-900"
                  >
                    <option value="Favorable">Favorable</option>
                    <option value="Con Observaciones">Con Observaciones</option>
                    <option value="No Favorable">No Favorable</option>
                  </select>
                </div>
              </div>

              {/* Texto del Certificado */}
              <div>
                <label className="block text-xs font-bold text-zinc-700 uppercase mb-1.5">Texto / Declaración del Certificado</label>
                <textarea
                  rows={6}
                  value={formManualCert.textoCertificado}
                  onChange={e => setFormManualCert({ ...formManualCert, textoCertificado: e.target.value })}
                  placeholder="Redacta la declaración oficial de certificación..."
                  className="w-full px-4 py-3 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-medium outline-none focus:bg-white focus:border-black transition-all text-zinc-900 resize-y min-h-[120px] leading-relaxed"
                />
              </div>

              {/* Firma del Técnico Mantenedor */}
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5 flex-wrap">
                  <label className="block text-xs font-bold text-zinc-700 uppercase flex items-center gap-1.5">
                    <Pencil className="w-3.5 h-3.5 text-black" />
                    Firma del Técnico Mantenedor
                  </label>
                  <div className="flex items-center gap-3">
                    {firmasConfig.length > 0 && (
                      <select
                        value={firmaGuardadaId}
                        onChange={(e) => {
                          const idSel = e.target.value;
                          setFirmaGuardadaId(idSel);
                          const fObj = firmasConfig.find(f => (f._docId || f.id) === idSel);
                          if (fObj) {
                            if (canvasTecnicoRef.current) {
                              const ctx = canvasTecnicoRef.current.getContext('2d');
                              ctx?.clearRect(0, 0, canvasTecnicoRef.current.width, canvasTecnicoRef.current.height);
                            }
                            setFirmaTecnicoData(fObj.firmaUrl);
                          }
                        }}
                        className="px-2.5 py-1 bg-white border border-zinc-300 rounded-lg text-[11px] font-bold text-zinc-800 outline-none focus:border-black cursor-pointer"
                      >
                        <option value="">-- Elegir firma guardada --</option>
                        {firmasConfig.map(f => (
                          <option key={f._docId || f.id} value={f._docId || f.id}>
                            Firma: {f.usuario}
                          </option>
                        ))}
                      </select>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        if (canvasTecnicoRef.current) {
                          const ctx = canvasTecnicoRef.current.getContext('2d');
                          ctx?.clearRect(0, 0, canvasTecnicoRef.current.width, canvasTecnicoRef.current.height);
                        }
                        setFirmaTecnicoData('');
                        setFirmaGuardadaId('');
                      }}
                      className="text-[11px] font-bold text-red-600 hover:text-red-700 hover:underline cursor-pointer"
                    >
                      Limpiar firma
                    </button>
                  </div>
                </div>
                <div className="bg-zinc-50 border border-zinc-200 rounded-2xl p-2.5">
                  {firmaGuardadaId && firmaTecnicoData ? (
                    <div className="w-full h-32 bg-white border border-zinc-300/80 rounded-xl flex items-center justify-center p-2 shadow-inner">
                      <img src={firmaTecnicoData} alt="Firma seleccionada" className="max-w-full max-h-full object-contain" />
                    </div>
                  ) : (
                    <canvas
                      ref={canvasTecnicoRef}
                      width={600}
                      height={160}
                      className="w-full h-32 bg-white border border-zinc-300/80 rounded-xl touch-none shadow-inner cursor-crosshair"
                    />
                  )}
                  <p className="text-[10px] text-zinc-400 text-center mt-1.5">
                    {firmaGuardadaId ? 'Firma cargada desde Configuración de Firmas (pulsa "Limpiar firma" para dibujar manualmente)' : 'Dibuja la firma del técnico mantenedor directamente sobre el recuadro blanco o elige una guardada'}
                  </p>
                </div>
              </div>

              <div className="pt-3 border-t border-zinc-100 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => { setIsCreateModalOpen(false); setEditingCert(null); }}
                  className="px-4 py-2.5 rounded-xl font-bold text-xs text-zinc-500 hover:bg-zinc-100 transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="bg-black text-white px-6 py-2.5 rounded-xl text-xs font-bold hover:bg-zinc-800 transition-all shadow-md active:scale-95 cursor-pointer flex items-center gap-2"
                >
                  <FileCheck className="w-4 h-4" /> {editingCert ? 'Guardar Cambios' : 'Guardar y Emitir Certificado'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirmation Modal */}
      {isConfirmModalOpen && certificadoIdToDelete && (
        <ConfirmationModal
          isOpen={isConfirmModalOpen}
          onClose={() => setIsConfirmModalOpen(false)}
          onConfirm={confirmDeleteCertificado}
          title="Confirmar Eliminación"
          message="ATENCIÓN SE PROCEDE A BORRAR EL ELEMENTO Y SUS REGISTROS ¿ CONFIRMA SU PETICIÓN ?"
          confirmText="Sí, eliminar"
          cancelText="No, cancelar"
        />
      )}

      {/* Detail Modal */}
      <DetailModal
        isOpen={isDetailOpen}
        onClose={() => setIsDetailOpen(false)}
        title="Detalle del Certificado"
        size="lg"
      >
        {selectedCert && (() => {
          const cliente = clientes.find(c => c.id === selectedCert.clienteId);
          const centro = centros.find(c => c._docId === selectedCert.centroId || c.id === selectedCert.centroId);
          const tecnico = tecnicos.find(t => t.id === selectedCert.tecnicoId);
          const isPositivo = selectedCert.estado === 'Favorable' || selectedCert.estado === 'Positivo (Favorable)';
          const sistemasDelCentro = sistemas.filter((s: any) => s.centroId === selectedCert.centroId || (centro && s.centroId === centro.id));
          const catInfo = CATEGORIAS_CERTIFICADO.find(c => c.id === (selectedCert.tipoCertificado || 'revision')) || CATEGORIAS_CERTIFICADO[0];

          return (
            <div className="space-y-6">
              {/* Header */}
              <div className="flex items-center gap-3 pb-4 border-b border-zinc-200">
                <div className={`w-12 h-12 rounded-xl flex items-center justify-center text-white ${isPositivo ? 'bg-emerald-600' : 'bg-amber-600'}`}>
                  {isPositivo ? <CheckCircle2 className="w-6 h-6" /> : <AlertTriangle className="w-6 h-6" />}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md uppercase ${catInfo.colorBadge}`}>
                      {catInfo.nombre}
                    </span>
                    {selectedCert.esManual && <span className="text-[9px] font-bold text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded uppercase">Manual</span>}
                  </div>
                  <h3 className="text-xl font-bold text-zinc-900 mt-0.5">{selectedCert.tituloCertificado || selectedCert.numeroMantenimiento}</h3>
                  <p className="text-xs text-zinc-500 font-mono">{selectedCert.numeroMantenimiento}</p>
                </div>
                <div className="ml-auto">
                  <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold uppercase ${
                    isPositivo 
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' 
                      : 'bg-amber-50 text-amber-700 border border-amber-200'
                  }`}>
                    {isPositivo ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertTriangle className="w-3.5 h-3.5" />}
                    {selectedCert.estado}
                  </span>
                </div>
              </div>

              {/* Info Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-500">Cliente y Centro</h4>
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 bg-zinc-100 rounded-xl flex items-center justify-center text-zinc-500 shrink-0">
                      <Building2 className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-xs text-zinc-400 font-medium">Cliente</p>
                      <p className="text-sm font-bold text-zinc-900">{cliente?.nombre || 'Desconocido'}</p>
                      {cliente && <p className="text-xs text-zinc-500">{cliente.cif}</p>}
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 bg-zinc-100 rounded-xl flex items-center justify-center text-zinc-500 shrink-0">
                      <MapPin className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-xs text-zinc-400 font-medium">Centro de Trabajo</p>
                      <p className="text-sm font-bold text-zinc-900">{centro?.nombre || selectedCert.centroNombreLibre || 'Sin centro'}</p>
                      {centro && <p className="text-xs text-zinc-500">{centro.direccion}, {centro.poblacion}</p>}
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-500">Información General</h4>
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 bg-zinc-100 rounded-xl flex items-center justify-center text-zinc-500 shrink-0">
                      <User className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-xs text-zinc-400 font-medium">Técnico Actuante</p>
                      <p className="text-sm font-semibold text-zinc-900">{tecnico ? `${tecnico.nombre} ${tecnico.apellidos}` : 'No asignado'}</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 bg-zinc-100 rounded-xl flex items-center justify-center text-zinc-500 shrink-0">
                      <CalendarDays className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-xs text-zinc-400 font-medium">Fecha de Emisión</p>
                      <p className="text-sm font-semibold text-zinc-900">{new Date(selectedCert.fechaCreacion).toLocaleDateString()}</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Declaración de certificación */}
              {selectedCert.textoCertificado && (
                <div className="pt-4 border-t border-zinc-200">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-500 mb-2">Declaración Oficial</h4>
                  <div className="bg-zinc-50 border border-zinc-200 rounded-2xl p-4 text-xs font-medium text-zinc-800 leading-relaxed">
                    {selectedCert.textoCertificado}
                  </div>
                </div>
              )}

              {/* Observaciones destacadas en amarillo */}
              {selectedCert.observaciones && (
                <div className="pt-4 border-t border-zinc-200">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-amber-800 mb-2 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse"></span>
                    Observaciones Adicionales
                  </h4>
                  <p className="text-xs font-semibold text-amber-950 bg-amber-100/90 border-2 border-amber-300 rounded-xl p-3.5 whitespace-pre-wrap shadow-xs">
                    {selectedCert.observaciones}
                  </p>
                </div>
              )}

              {/* Sistemas del centro */}
              {sistemasDelCentro.length > 0 && (
                <div className="pt-4 border-t border-zinc-200">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-500 mb-3">Sistemas Vinculados al Centro</h4>
                  <div className="flex flex-wrap gap-2">
                    {sistemasDelCentro.map((s: any) => (
                      <span key={s.id} className="bg-zinc-50 border border-zinc-200 px-3 py-1.5 rounded-xl text-xs font-medium text-zinc-700">
                        {s.nombre || s.categoria || 'Sistema'}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Firma del Técnico Mantenedor */}
              {selectedCert.firmaTecnico && (
                <div className="pt-4 border-t border-zinc-200">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-500 mb-2">Firma del Técnico Mantenedor</h4>
                  <div className="bg-zinc-50 border border-zinc-200 rounded-2xl p-3 inline-block">
                    <img src={selectedCert.firmaTecnico} alt="Firma del Técnico" className="h-20 object-contain bg-white rounded-xl border border-zinc-200 px-4 py-1" />
                  </div>
                </div>
              )}

              {/* Actions */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-zinc-200">
                <button
                  onClick={() => { const c = selectedCert; setIsDetailOpen(false); handleOpenEditModal(c); }}
                  className="flex items-center gap-1.5 bg-blue-50 text-blue-700 border border-blue-200 px-4 py-2 rounded-xl text-xs font-bold hover:bg-blue-100 transition-colors cursor-pointer"
                >
                  <Pencil className="w-4 h-4" /> Editar Certificado
                </button>
                <button
                  onClick={() => { setIsDetailOpen(false); handleViewPDF(selectedCert); }}
                  className="flex items-center gap-1.5 bg-zinc-100 text-zinc-800 border border-zinc-300 px-4 py-2 rounded-xl text-xs font-bold hover:bg-zinc-200 transition-colors cursor-pointer"
                >
                  <Eye className="w-4 h-4" /> Ver PDF
                </button>
                <button
                  onClick={() => { setIsDetailOpen(false); handleGenerarPDF(selectedCert); }}
                  className="flex items-center gap-1.5 bg-black text-white px-4 py-2 rounded-xl text-xs font-bold hover:bg-zinc-800 transition-colors cursor-pointer"
                >
                  <Download className="w-4 h-4" /> Descargar PDF
                </button>
              </div>
            </div>
          );
        })()}
      </DetailModal>
    </>
  );
}