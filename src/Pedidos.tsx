import { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  Search, X, Plus, Clock, CheckCircle, FileText, Trash2, Edit, Save,
  ChevronDown, ArrowLeft, Wrench, HardHat, ReceiptText, Gauge,
  ArrowUp, ArrowDown, ArrowUpDown, Calendar, Building2, Package
} from 'lucide-react';
import { HandOptionsIcon } from './components/HandOptionsIcon';
import { 
  subscribePedidos, addPedido, updatePedido, deletePedido, 
  subscribeClientes, subscribeCentros, subscribePresupuestos,
  subscribeEmpresas, subscribeTecnicos, subscribeAlbaranes,
  subscribeArticulos, subscribeTrabajos,
  addReparacion, addInstalacion,
  obtenerSiguienteNumeroPedido, extraerSufijoSecuencia, obtenerEmpresaPorDefecto,
  type Pedido, type Presupuesto, type Cliente, type Centro,
  type Empresa, type Tecnico, type Albaran, type Articulo, type TrabajoConfig,
  type ReparacionItem, type InstalacionItem
} from './firebase';
import { generarPresupuestoPDF } from './pdfGenerator';

const ESTADOS = [
  { valor: 'Pendiente' as const, color: 'bg-amber-100 text-amber-700 border-amber-200', icono: Clock },
  { valor: 'En Proceso' as const, color: 'bg-sky-100 text-sky-700 border-sky-200', icono: Clock },
  { valor: 'Completado' as const, color: 'bg-emerald-100 text-emerald-700 border-emerald-200', icono: CheckCircle },
];

const MESES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
];

const getMonthFromDate = (dateStr?: string): string => {
  if (!dateStr) return MESES[new Date().getMonth()];
  const parts = dateStr.slice(0, 10).split('-');
  if (parts.length >= 2) {
    const mIdx = parseInt(parts[1], 10) - 1;
    if (mIdx >= 0 && mIdx < 12) return MESES[mIdx];
  }
  return MESES[new Date().getMonth()];
};

const formatMoneda = (valor: number) =>
  new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(valor || 0);

const formatFecha = (iso: string | undefined) => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' });
};

export default function Pedidos() {
  const navigate = useNavigate();
  const location = useLocation();
  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const [presupuestos, setPresupuestos] = useState<Presupuesto[]>([]);
  const [albaranes, setAlbaranes] = useState<Albaran[]>([]);
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [centros, setCentros] = useState<Centro[]>([]);
  const [empresas, setEmpresas] = useState<Empresa[]>([]);
  const [tecnicos, setTecnicos] = useState<Tecnico[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('Todos');
  const [view, setView] = useState<'list' | 'form'>('list');
  const [openStatusMenuId, setOpenStatusMenuId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [sortField, setSortField] = useState<'referencia' | 'fecha' | 'estado'>('fecha');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [limitePedidos, setLimitePedidos] = useState<number | 'todos'>(10);
  const [accionesModalItem, setAccionesModalItem] = useState<Pedido | null>(null);
  const [articulos, setArticulos] = useState<Articulo[]>([]);
  const [servicios, setServicios] = useState<Articulo[]>([]);
  const [trabajosConfig, setTrabajosConfig] = useState<TrabajoConfig[]>(() => {
    try { return JSON.parse(localStorage.getItem('firecheck_db_trabajos') || '[]'); } catch { return []; }
  });
  const [showCatalogo, setShowCatalogo] = useState<'articulo' | 'servicio' | null>(null);
  const [catalogoSearch, setCatalogoSearch] = useState('');

  const handleSort = (field: 'referencia' | 'fecha' | 'estado') => {
    if (sortField === field) {
      setSortOrder(prev => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortOrder(field === 'fecha' ? 'desc' : 'asc');
    }
  };

  const [form, setForm] = useState<Pedido>({
    id: '',
    empresaId: '',
    clienteId: '',
    centroId: '',
    fechaCreacion: new Date().toISOString(),
    fechaPrevista: '',
    tipoPedido: '',
    titulo: '',
    numeroPedido: '',
    items: [],
    estado: 'Pendiente',
    presupuestoId: ''
  });

  useEffect(() => {
    window.scrollTo(0, 0);
    const unsubPedidos = subscribePedidos(setPedidos);
    const unsubClientes = subscribeClientes(setClientes);
    const unsubCentros = subscribeCentros(setCentros);
    const unsubPresupuestos = subscribePresupuestos(setPresupuestos);
    const unsubEmpresas = subscribeEmpresas(setEmpresas);
    const unsubTecnicos = subscribeTecnicos(setTecnicos);
    const unsubAlbaranes = subscribeAlbaranes(setAlbaranes);
    const unsubArticulos = subscribeArticulos(items => {
      try {
        const arr = Array.isArray(items) ? items : [];
        setArticulos(arr.filter(a => a && (a as any).revisable !== false));
        setServicios(arr.filter(a => a && ((a as any).revisable === false || (a as any).revisable === undefined)));
      } catch {
        setArticulos([]);
        setServicios([]);
      }
    });
    const unsubTrabajos = subscribeTrabajos((firebaseTrabajos) => {
      setTrabajosConfig(firebaseTrabajos);
      try { localStorage.setItem('firecheck_db_trabajos', JSON.stringify(firebaseTrabajos)); } catch {}
    });
    return () => { 
      unsubPedidos(); 
      unsubClientes(); 
      unsubCentros(); 
      unsubPresupuestos(); 
      unsubEmpresas();
      unsubTecnicos();
      unsubAlbaranes();
      unsubArticulos();
      unsubTrabajos();
    };
  }, []);

  // Sincronizar automáticamente a "Completado" cualquier pedido que ya tenga un albarán asociado
  const syncedCompletadosRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (pedidos.length === 0 || albaranes.length === 0) return;
    const normPed = (v: string) => v.trim().toUpperCase().replace(/^(PDV|PRV|PRE|PED)[-\s.]*/i, '');
    pedidos.forEach(ped => {
      if (ped.estado === 'Completado') return;
      const docId = (ped as any)._docId || ped.id;
      if (!docId || syncedCompletadosRef.current.has(docId)) return;
      const codigoPDV = ped.numeroPedido || (ped.id ? `PDV ${ped.id.replace(/^(PDV|PRV|PRE|PED)[-\s]*/i, '')}` : '');
      const pedNorm = ped.numeroPedido ? normPed(ped.numeroPedido) : (codigoPDV ? normPed(codigoPDV) : '');
      const albMatch = albaranes.find(alb =>
        ((alb as any).pedidoId && ((alb as any).pedidoId === docId || (alb as any).pedidoId === ped.id)) ||
        (ped.numeroPedido && alb.numeroPedido === ped.numeroPedido) ||
        (codigoPDV && alb.numeroPedido === codigoPDV) ||
        (pedNorm && alb.numeroPedido && normPed(alb.numeroPedido) === pedNorm)
      );
      if (albMatch) {
        syncedCompletadosRef.current.add(docId);
        updatePedido(docId, { estado: 'Completado', albaranId: albMatch.id } as any).catch(e => {
          console.error('Error al sincronizar pedido completado:', e);
        });
      }
    });
  }, [pedidos, albaranes]);

  // Detectar si venimos de aprobar un presupuesto para abrir Nuevo Pedido de inmediato
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const fromPresupuestoId = params.get('fromPresupuesto');
    if (fromPresupuestoId && presupuestos.length > 0) {
      const pres = presupuestos.find(p => (p as any)._docId === fromPresupuestoId || p.id === fromPresupuestoId);
      if (pres) {
        handleCrearDesdePresupuesto(pres);
      }
    }
  }, [location.search, presupuestos]);

  const presupuestosAprobados = useMemo(() =>
    presupuestos.filter(p =>
      p.estado === 'Aprobado' &&
      !pedidos.some(ped =>
        ped.presupuestoId === p.id ||
        ped.presupuestoId === (p as any)._docId ||
        (p.pedidoId && ped.numeroPedido === p.pedidoId)
      )
    ),
    [presupuestos, pedidos]
  );

  const filteredPedidos = useMemo(() => {
    let result = [...pedidos];
    if (statusFilter !== 'Todos') {
      result = result.filter(p => p.estado === statusFilter);
    }
    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase();
      result = result.filter(p => {
        const cliNombre = clientes.find(c => c.id === p.clienteId || (c as any)._docId === p.clienteId)?.nombre || (p as any).nombreCliente || '';
        const cenNombre = centros.find(c => c.id === p.centroId || (c as any)._docId === p.centroId)?.nombre || (p as any).nombreCentro || '';
        return (
          (p.titulo || '').toLowerCase().includes(term) ||
          (p.numeroPedido || '').toLowerCase().includes(term) ||
          cliNombre.toLowerCase().includes(term) ||
          cenNombre.toLowerCase().includes(term)
        );
      });
    }

    result.sort((a, b) => {
      let cmp = 0;
      if (sortField === 'referencia') {
        const refA = (a.numeroPedido || a.id || '').toLowerCase();
        const refB = (b.numeroPedido || b.id || '').toLowerCase();
        cmp = refA.localeCompare(refB, 'es', { numeric: true });
      } else if (sortField === 'estado') {
        cmp = (a.estado || '').localeCompare(b.estado || '', 'es');
      } else {
        const dateA = new Date(a.fechaCreacion || 0).getTime();
        const dateB = new Date(b.fechaCreacion || 0).getTime();
        cmp = dateA - dateB;
      }
      return sortOrder === 'asc' ? cmp : -cmp;
    });

    return result;
  }, [pedidos, searchTerm, clientes, centros, statusFilter, sortField, sortOrder]);

  const pedidosAMostrar = limitePedidos === 'todos'
    ? filteredPedidos
    : filteredPedidos.slice(0, Number(limitePedidos));

  const getEstadoInfo = (estado: string) => ESTADOS.find(e => e.valor === estado) || ESTADOS[0];

  const handleNuevo = async () => {
    setEditingId(null);
    const nextPedido = await obtenerSiguienteNumeroPedido();
    const defaultEmpresaId = obtenerEmpresaPorDefecto(empresas);
    setForm({
      id: '',
      empresaId: defaultEmpresaId,
      clienteId: '',
      centroId: '',
      titulo: '',
      fechaCreacion: new Date().toISOString(),
      fechaPrevista: new Date().toISOString().slice(0, 10),
      tipoPedido: '',
      items: [{ cantidad: 1, concepto: 'Trabajo', descripcion: '', precioUnidad: 0, subtotal: 0 }],
      estado: 'Pendiente',
      presupuestoId: '',
      numeroPedido: nextPedido,
      notas: '',
    });
    setView('form');
  };

  const filteredCatalogoItems = useMemo(() => {
    const items = showCatalogo === 'articulo' ? articulos : servicios;
    const term = catalogoSearch.trim().toLowerCase();
    if (!term) return items;
    return items.filter(it =>
      (it.nombre || '').toLowerCase().includes(term) ||
      (it.codigo || '').toLowerCase().includes(term) ||
      (it.familia || '').toLowerCase().includes(term) ||
      ((it as any).descripcion || '').toLowerCase().includes(term)
    );
  }, [showCatalogo, articulos, servicios, catalogoSearch]);

  const handleAddFromCatalogo = (item: Articulo) => {
    const precio = Number(item.precioVenta || 0);
    setForm(prev => ({
      ...prev,
      items: [
        ...prev.items,
        {
          cantidad: 1,
          concepto: '',
          descripcion: item.nombre || '',
          precioUnidad: precio,
          subtotal: precio,
        }
      ]
    }));
    setShowCatalogo(null);
    setCatalogoSearch('');
  };

  const handleCrearDesdePresupuesto = (p: Presupuesto) => {
    setEditingId(null);
    const sufijo = extraerSufijoSecuencia(p.numeroPresupuesto || p.id);
    const codigoPDV = sufijo ? `PDV.${sufijo}` : `PDV.${new Date().getFullYear().toString().slice(-2)}${String(pedidos.length + 1).padStart(3, '0')}`;
    setForm({
      id: '',
      empresaId: (p as any).empresaId || '',
      clienteId: p.clienteId,
      centroId: (p as any).centroId || '',
      titulo: p.titulo,
      fechaCreacion: new Date().toISOString(),
      fechaPrevista: new Date().toISOString().slice(0, 10),
      tipoPedido: (p as any).tipoTrabajo || '',
      items: p.lineas ? p.lineas.filter(l => l.tipo !== 'capitulo').map(l => ({ cantidad: l.cantidad, concepto: l.concepto, descripcion: l.descripcion || '', precioUnidad: l.precioUnidad, subtotal: l.subtotal })) : [],
      estado: 'Pendiente',
      presupuestoId: p.id,
      numeroPedido: codigoPDV,
      notas: `Pedido creado desde presupuesto: ${p.numeroPresupuesto || p.id}`,
    });
    setView('form');
  };

  const handleEdit = (ped: Pedido) => {
    setEditingId(ped.id || null);
    setForm({ ...ped });
    setView('form');
  };

  // Guarda el pedido en Firebase (colección "pedidos") y genera tarea si corresponde
  const handleSave = async () => {
    if (!form.titulo.trim() || !form.clienteId) {
      alert('Rellena el título y selecciona un cliente.');
      return;
    }
    try {
      const finalPedido = form.numeroPedido?.trim() || (!editingId ? await obtenerSiguienteNumeroPedido() : '');
      let savedForm: Pedido = { ...form, numeroPedido: finalPedido };

      // Si se especificó un tipo de pedido y es un pedido nuevo (o no tenía tarea previa generada)
      if (form.tipoPedido && !form.tareaGeneradaId && !editingId) {
        const fechaUso = form.fechaPrevista || (form.fechaCreacion ? form.fechaCreacion.slice(0, 10) : new Date().toISOString().slice(0, 10));
        const mesUso = getMonthFromDate(fechaUso);

        const centroObj = centros.find(c => (c._docId || c.id) === form.centroId);
        const clienteObj = clientes.find(c => c.id === form.clienteId || (c as any)._docId === form.clienteId);
        let lugar = '';
        if (centroObj && clienteObj) {
          lugar = `${centroObj.nombre} (${clienteObj.nombre})`;
        } else if (centroObj) {
          lugar = centroObj.nombre;
        } else if (clienteObj) {
          lugar = clienteObj.nombre;
        }

        const notaInicial = form.notas ? form.notas.trim() : `Pedido: ${finalPedido || form.titulo}`;

        if (form.tipoPedido === 'Reparación') {
          const newRepId = `REP-${Date.now().toString().slice(-6)}`;
          const newRep: ReparacionItem = {
            id: newRepId,
            reparacion: form.titulo.trim(),
            clienteId: form.clienteId,
            clienteNombre: clienteObj?.nombre || '',
            centroId: form.centroId || '',
            lugar: lugar.trim(),
            tecnicoAsignado: '',
            comercial: '',
            estado: 'Pendiente',
            fechaCreacion: new Date().toISOString(),
            fecha: fechaUso,
            mes: mesUso,
            observaciones: notaInicial,
            nota: notaInicial,
            pedidoId: finalPedido,
            numeroPedido: finalPedido,
            presupuestoId: form.presupuestoId || ''
          };
          await addReparacion(newRep);
          savedForm.tareaGeneradaId = newRepId;

          try {
            const raw = localStorage.getItem('firecheck_db_reparaciones');
            const arr = raw ? JSON.parse(raw) : [];
            localStorage.setItem('firecheck_db_reparaciones', JSON.stringify([newRep, ...arr]));
          } catch {}
        } else if (form.tipoPedido === 'Instalación') {
          const newInsId = `INS-${Date.now().toString().slice(-6)}`;
          const newIns: InstalacionItem = {
            id: newInsId,
            instalacion: form.titulo.trim(),
            clienteId: form.clienteId,
            clienteNombre: clienteObj?.nombre || '',
            centroId: form.centroId || '',
            lugar: lugar.trim(),
            tecnicoAsignado: '',
            comercial: '',
            estado: 'Pendiente',
            fechaCreacion: new Date().toISOString(),
            fecha: fechaUso,
            mes: mesUso,
            observaciones: notaInicial,
            nota: notaInicial,
            pedidoId: finalPedido,
            numeroPedido: finalPedido,
            presupuestoId: form.presupuestoId || ''
          };
          await addInstalacion(newIns);
          savedForm.tareaGeneradaId = newInsId;

          try {
            const raw = localStorage.getItem('firecheck_db_instalaciones');
            const arr = raw ? JSON.parse(raw) : [];
            localStorage.setItem('firecheck_db_instalaciones', JSON.stringify([newIns, ...arr]));
          } catch {}
        }
      }

      if (editingId) {
        const docId = (savedForm as any)._docId || editingId;
        await updatePedido(docId, savedForm as Partial<Pedido>);
      } else {
        await addPedido(savedForm);
      }
      setView('list');
      setEditingId(null);
    } catch (e) {
      console.error('Error guardando pedido en Firebase:', e);
      alert('Error al guardar el pedido.');
    }
  };

  const handleDelete = async (ped: Pedido) => {
    if (!confirm(`¿Eliminar el pedido "${ped.titulo}"?`)) return;
    const docId = (ped as any)._docId || ped.id;
    try { await deletePedido(docId); } catch (e) { console.error(e); }
  };

  const handleCambiarEstado = async (ped: Pedido, estado: Pedido['estado']) => {
    const docId = (ped as any)._docId || ped.id;
    try { await updatePedido(docId, { estado } as Partial<Pedido>); } catch (e) { console.error(e); }
  };

  // Abrir Albaranes directamente con los datos precargados desde el pedido de ventas
  const handleOpenCrearAlbaran = (ped: Pedido) => {
    let numeroPedido = ped.numeroPedido || (ped.id ? `PDV ${ped.id.replace(/^(PDV|PRV|PRE|PED)[-\s]*/i, '')}` : '');
    let titulo = ped.titulo || 'Trabajo de Pedido';

    // Buscar si proviene de un presupuesto vinculado para heredar líneas con detalle y familia
    const matchPresupuesto = presupuestos.find(p => 
      (ped.presupuestoId && (p.id === ped.presupuestoId || (p as any)._docId === ped.presupuestoId)) ||
      (numeroPedido && (
        p.numeroPresupuesto === numeroPedido ||
        `PDV ${p.numeroPresupuesto?.replace(/^(PDV|PRV|PRE)[-\s]*/i, '')}` === numeroPedido
      ))
    );

    const matchCentro = centros.find(c => 
      (ped.centroId && (c.id === ped.centroId || (c as any)._docId === ped.centroId)) ||
      (matchPresupuesto?.centroId && (c.id === matchPresupuesto.centroId || (c as any)._docId === matchPresupuesto.centroId)) ||
      (ped.clienteId && c.clienteId === ped.clienteId)
    );

    const rawClienteId = ped.clienteId || matchPresupuesto?.clienteId || matchCentro?.clienteId || '';
    const rawClienteNombre = (ped as any).nombreCliente || matchPresupuesto?.nombreCliente || '';
    const matchCliente = clientes.find(c =>
      (rawClienteId && (c.id === rawClienteId || (c as any)._docId === rawClienteId)) ||
      (rawClienteNombre && c.nombre.trim().toLowerCase() === rawClienteNombre.trim().toLowerCase())
    );

    let clienteId = matchCliente?.id || rawClienteId || '';
    let clienteNombreLibre = !clienteId && rawClienteNombre ? rawClienteNombre : '';
    let centroId = ped.centroId || matchPresupuesto?.centroId || matchCentro?._docId || matchCentro?.id || '';
    let centroNombreLibre = !centroId && (ped as any).nombreCentro ? (ped as any).nombreCentro : '';
    let empresaId = ped.empresaId || (matchPresupuesto as any)?.empresaId || matchCentro?.empresaId || (empresas.length > 0 ? (empresas[0]._docId || empresas[0].id || '') : '');

    if (matchPresupuesto?.titulo) {
      titulo = matchPresupuesto.titulo;
    }

    // Cargar artículos de la caché local para obtener la familia
    let articulosList: any[] = [];
    try {
      articulosList = JSON.parse(localStorage.getItem('firecheck_db_articulos') || '[]');
    } catch {
      articulosList = [];
    }

    let items: { cantidad: number; concepto: string; descripcion: string; precioUnidad: number; subtotal: number }[] = [];

    if (matchPresupuesto?.lineas && matchPresupuesto.lineas.length > 0) {
      items = matchPresupuesto.lineas
        .filter(l => l.tipo !== 'capitulo')
        .map(l => {
          const art = articulosList.find(a => 
            (l.codigo && a.codigo && a.codigo === l.codigo) ||
            (a.nombre && l.concepto && a.nombre.toLowerCase().trim() === l.concepto.toLowerCase().trim())
          );
          const familia = l.familia || art?.familia || l.concepto || ped.tipoPedido || 'Trabajo';
          const descripcion = l.descripcion || l.concepto || '';
          const cantidad = Number(l.cantidad) || 1;
          const precioUnidad = Number(l.precioUnidad) || 0;
          return {
            cantidad,
            concepto: familia,
            descripcion,
            precioUnidad,
            subtotal: cantidad * precioUnidad
          };
        });
    } else if (ped.items && ped.items.length > 0) {
      items = ped.items.map(l => {
        const art = articulosList.find(a => 
          (a.nombre && l.concepto && a.nombre.toLowerCase().trim() === l.concepto.toLowerCase().trim())
        );
        const familia = (l as any).familia || art?.familia || l.concepto || ped.tipoPedido || 'Trabajo';
        const descripcion = l.descripcion || l.concepto || '';
        const cantidad = Number(l.cantidad) || 1;
        const precioUnidad = Number(l.precioUnidad) || 0;
        return {
          cantidad,
          concepto: familia,
          descripcion,
          precioUnidad,
          subtotal: cantidad * precioUnidad
        };
      });
    } else {
      items = [
        {
          cantidad: 1,
          concepto: ped.tipoPedido || 'Trabajo',
          descripcion: ped.titulo || '',
          precioUnidad: 0,
          subtotal: 0
        }
      ];
    }

    navigate('/albaranes', {
      state: {
        prefillAlbaran: {
          empresaId,
          clienteId,
          centroId,
          clienteNombreLibre,
          centroNombreLibre,
          tecnicoId: tecnicos.length > 0 ? tecnicos[0].id : '',
          numeroPedido,
          pedidoId: (ped as any)._docId || ped.id || '',
          titulo,
          fechaCreacion: ped.fechaCreacion || new Date().toISOString(),
          items
        }
      }
    });
  };

  // Descargar / Ver Pedido de Venta (PDV) en PDF (valorado o sin valorar)
  const handleDescargarPDV = async (ped: Pedido, sinValorar: boolean = false) => {
    // 1. Buscar presupuesto vinculado
    const matchPresupuesto = presupuestos.find(p => 
      (ped.presupuestoId && (p.id === ped.presupuestoId || (p as any)._docId === ped.presupuestoId)) ||
      (ped.numeroPedido && (
        p.numeroPresupuesto === ped.numeroPedido ||
        `PDV ${p.numeroPresupuesto?.replace(/^(PDV|PRV|PRE)[-\s]*/i, '')}` === ped.numeroPedido ||
        p.id === ped.numeroPedido
      ))
    );

    // Buscar centro y cliente
    const matchCentro = centros.find(c => 
      (ped.centroId && (c.id === ped.centroId || (c as any)._docId === ped.centroId)) ||
      (matchPresupuesto?.centroId && (c.id === matchPresupuesto.centroId || (c as any)._docId === matchPresupuesto.centroId)) ||
      (c.clienteId === ped.clienteId)
    );

    const clienteId = ped.clienteId || matchPresupuesto?.clienteId || matchCentro?.clienteId;
    const clienteObj = clientes.find(c => (c as any)._docId === clienteId || c.id === clienteId);
    const nombreCliente = clienteObj?.nombre || matchPresupuesto?.nombreCliente || (ped as any)?.nombreCliente || 'Cliente';

    // Empresa mantenedora
    const empresaId = ped.empresaId || (matchPresupuesto as any)?.empresaId || matchCentro?.empresaId;
    let empresaSeleccionada = empresas.find(e => (e as any)._docId === empresaId || (e as any).id === empresaId);
    if (!empresaSeleccionada && empresas.length > 0) {
      empresaSeleccionada = empresas[0];
    }

    // Código de pedido (ej: PDV XXXXXX)
    let codigoPDV = ped.numeroPedido || '';
    if (!codigoPDV && matchPresupuesto?.numeroPresupuesto) {
      codigoPDV = `PDV ${matchPresupuesto.numeroPresupuesto.replace(/^(PDV|PRV|PRE)[-\s]*/i, '')}`;
    }
    if (!codigoPDV) {
      codigoPDV = ped.id ? (ped.id.startsWith('PDV') ? ped.id : `PDV ${ped.id.replace(/^(PRV|PRE|PED)[-\s]*/i, '')}`) : `PDV-${Date.now().toString().slice(-6)}`;
    }

    // Líneas del pedido
    let lineasPDF: { tipo?: string; capitulo?: string; capituloId?: string; familia?: string; concepto: string; descripcion?: string; codigo?: string; fotoUrl?: string; cantidad: number; precioUnidad: number; subtotal: number }[] = [];

    if (matchPresupuesto?.lineas && matchPresupuesto.lineas.length > 0) {
      lineasPDF = matchPresupuesto.lineas.map(l => ({
        tipo: l.tipo,
        capitulo: l.capitulo,
        capituloId: l.capituloId,
        familia: l.familia,
        concepto: l.concepto,
        descripcion: l.descripcion,
        codigo: l.codigo,
        fotoUrl: l.fotoUrl,
        cantidad: Number(l.cantidad) || 1,
        precioUnidad: Number(l.precioUnidad) || 0,
        subtotal: Number(l.subtotal) || ((Number(l.cantidad) || 1) * (Number(l.precioUnidad) || 0))
      }));
    } else if (ped.items && ped.items.length > 0) {
      lineasPDF = ped.items.map(l => ({
        tipo: (l as any).tipo,
        capitulo: (l as any).capitulo,
        capituloId: (l as any).capituloId,
        familia: (l as any).familia,
        concepto: l.concepto,
        descripcion: l.descripcion,
        cantidad: Number(l.cantidad) || 1,
        precioUnidad: Number(l.precioUnidad) || 0,
        subtotal: Number(l.subtotal) || ((Number(l.cantidad) || 1) * (Number(l.precioUnidad) || 0))
      }));
    } else {
      lineasPDF = [{
        concepto: ped.tipoPedido || 'Trabajo',
        cantidad: 1,
        precioUnidad: 0,
        subtotal: 0
      }];
    }

    const subtotal = matchPresupuesto?.subtotal ?? lineasPDF.reduce((sum, l) => sum + l.subtotal, 0);
    const descuentoPorcentaje = (ped as any).descuentoPorcentaje ?? matchPresupuesto?.descuentoPorcentaje;
    const descuentoImporte = (ped as any).descuentoImporte ?? matchPresupuesto?.descuentoImporte;
    const iva = matchPresupuesto?.iva ?? (subtotal * 0.21);
    const total = matchPresupuesto?.total ?? (subtotal + iva);
    const notas = matchPresupuesto?.notas || ped.notas || '';
    const fechaCreacion = ped.fechaCreacion || matchPresupuesto?.fechaCreacion || new Date().toISOString();

    await generarPresupuestoPDF({
      titulo: matchPresupuesto?.titulo || ped.titulo || 'Pedido de Venta',
      numeroPresupuesto: codigoPDV,
      nombreCliente,
      cliente: clienteObj,
      fechaCreacion,
      estado: 'Aprobado',
      lineas: lineasPDF,
      subtotal,
      descuentoPorcentaje,
      descuentoImporte,
      iva,
      total,
      notas,
      esPedido: true,
      tituloDocumento: 'PEDIDO DE VENTA',
      sinValorar
    }, empresaSeleccionada);
  };

  const addItem = () => {
    setForm({ ...form, items: [...form.items, { cantidad: 1, concepto: 'Trabajo', descripcion: '', precioUnidad: 0, subtotal: 0 }] });
  };

  const removeItem = (index: number) => {
    setForm({ ...form, items: form.items.filter((_, i) => i !== index) });
  };

  const updateItem = (index: number, field: string, value: string | number) => {
    const items = form.items.map((item, i) => {
      if (i === index) {
        const updated = { ...item, [field]: value };
        if (field === 'cantidad' || field === 'precioUnidad') {
          updated.subtotal = (updated.cantidad || 0) * (updated.precioUnidad || 0);
        }
        return updated;
      }
      return item;
    });
    setForm({ ...form, items });
  };

  if (view === 'list') {
    return (
      <div className="min-h-screen bg-[#F8FAFC] px-3 sm:px-6 lg:px-8 py-4 sm:py-6">
        <div className="w-full">
          {/* Header */}
          <div className="mb-6 text-center sm:text-left flex flex-col items-center sm:items-start">
            <h1 className="text-2xl font-black text-zinc-950 tracking-tight">Pedidos de Venta</h1>
            <p className="text-xs font-semibold text-zinc-500 mt-1">Registro de presupuestos aceptados convertidos en pedido, listos para pasar a trabajo y albarán.</p>
          </div>

          {/* Pestañas + buscador y botón */}
          <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4 mb-6">
            {/* Pestañas */}
            <div className="flex flex-wrap items-center gap-1.5 bg-zinc-100 p-1.5 rounded-2xl w-fit border border-zinc-200/40">
              <button
                onClick={() => setStatusFilter('Todos')}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all duration-200 cursor-pointer ${
                  statusFilter === 'Todos'
                    ? 'bg-white text-zinc-950 shadow-sm border border-zinc-200/20 font-extrabold'
                    : 'text-zinc-500 hover:text-zinc-900 hover:bg-white/50'
                }`}
              >
                <FileText className={`w-3.5 h-3.5 ${statusFilter === 'Todos' ? 'text-red-600' : 'text-zinc-400'}`} />
                Todos
                <span className={`text-[10px] font-black font-sans px-1.5 py-0.5 rounded transition-colors ${
                  statusFilter === 'Todos' ? 'bg-red-50 text-red-600 border border-red-100' : 'bg-zinc-200 text-zinc-500'
                }`}>
                  {pedidos.length}
                </span>
              </button>
              <button
                onClick={() => setStatusFilter('Pendiente')}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all duration-200 cursor-pointer ${
                  statusFilter === 'Pendiente'
                    ? 'bg-white text-zinc-950 shadow-sm border border-zinc-200/20 font-extrabold'
                    : 'text-zinc-500 hover:text-zinc-900 hover:bg-white/50'
                }`}
              >
                <Clock className={`w-3.5 h-3.5 ${statusFilter === 'Pendiente' ? 'text-red-600' : 'text-zinc-400'}`} />
                Pendientes
                <span className={`text-[10px] font-black font-sans px-1.5 py-0.5 rounded transition-colors ${
                  statusFilter === 'Pendiente' ? 'bg-red-50 text-red-600 border border-red-100' : 'bg-zinc-200 text-zinc-500'
                }`}>
                  {pedidos.filter(p => p.estado === 'Pendiente').length}
                </span>
              </button>
              <button
                onClick={() => setStatusFilter('En Proceso')}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all duration-200 cursor-pointer ${
                  statusFilter === 'En Proceso'
                    ? 'bg-white text-zinc-950 shadow-sm border border-zinc-200/20 font-extrabold'
                    : 'text-zinc-500 hover:text-zinc-900 hover:bg-white/50'
                }`}
              >
                <Clock className={`w-3.5 h-3.5 ${statusFilter === 'En Proceso' ? 'text-red-600' : 'text-zinc-400'}`} />
                En Proceso
                <span className={`text-[10px] font-black font-sans px-1.5 py-0.5 rounded transition-colors ${
                  statusFilter === 'En Proceso' ? 'bg-red-50 text-red-600 border border-red-100' : 'bg-zinc-200 text-zinc-500'
                }`}>
                  {pedidos.filter(p => p.estado === 'En Proceso').length}
                </span>
              </button>
              <button
                onClick={() => setStatusFilter('Completado')}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all duration-200 cursor-pointer ${
                  statusFilter === 'Completado'
                    ? 'bg-white text-zinc-950 shadow-sm border border-zinc-200/20 font-extrabold'
                    : 'text-zinc-500 hover:text-zinc-900 hover:bg-white/50'
                }`}
              >
                <CheckCircle className={`w-3.5 h-3.5 ${statusFilter === 'Completado' ? 'text-red-600' : 'text-zinc-400'}`} />
                Completados
                <span className={`text-[10px] font-black font-sans px-1.5 py-0.5 rounded transition-colors ${
                  statusFilter === 'Completado' ? 'bg-red-50 text-red-600 border border-red-100' : 'bg-zinc-200 text-zinc-500'
                }`}>
                  {pedidos.filter(p => p.estado === 'Completado').length}
                </span>
              </button>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full xl:w-auto">
              <div className="relative flex-1 sm:flex-none sm:w-64">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
                <input
                  type="text"
                  className="w-full pl-10 pr-4 py-2.5 bg-white rounded-xl border border-zinc-200/80 focus:border-red-500 focus:ring-2 focus:ring-red-500/10 outline-none text-sm text-zinc-950 shadow-sm"
                  placeholder="Buscar pedidos..."
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value)}
                />
              </div>
              <button 
                onClick={handleNuevo} 
                className="flex items-center justify-center gap-1.5 bg-red-600 hover:bg-red-700 text-white px-4 py-2.5 rounded-xl font-bold shadow-md shadow-red-500/10 hover:shadow-lg hover:shadow-red-500/20 active:scale-95 transition-all text-xs cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Nuevo Pedido
              </button>
            </div>
          </div>

          {presupuestosAprobados.length > 0 && (
            <div className="mb-6 p-4 bg-emerald-50 rounded-xl border border-emerald-200">
              <p className="text-xs font-bold text-emerald-700 uppercase mb-3 flex items-center gap-2">
                <FileText className="w-3.5 h-3.5" /> Presupuestos aprobados pendientes de pedido
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {presupuestosAprobados.map(p => (
                  <button key={p.id} onClick={() => handleCrearDesdePresupuesto(p)} className="flex items-center justify-between p-3 bg-white rounded-xl border border-emerald-200 hover:border-emerald-400 hover:bg-emerald-50/50 transition-all text-left cursor-pointer">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-zinc-800 truncate">{p.titulo}</p>
                      <p className="text-[10px] text-zinc-500">{p.nombreCliente} — {formatMoneda(p.total)}</p>
                    </div>
                    <Plus className="w-4 h-4 text-emerald-600 shrink-0 ml-2" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* TABLA DE PEDIDOS */}
          {filteredPedidos.length === 0 ? (
            <div className="bg-white rounded-3xl border border-zinc-200 border-dashed p-16 text-center">
              <FileText className="w-16 h-16 text-zinc-200 mx-auto mb-4" />
              <h3 className="text-lg font-bold text-zinc-900 mb-2">{searchTerm ? 'Sin resultados' : 'No hay pedidos registrados'}</h3>
              <p className="text-zinc-500 text-sm">Cuando aceptes un presupuesto y lo marques como pedido, aparecerá registrado en esta tabla.</p>
            </div>
          ) : (
            <div className="bg-white rounded-xl border border-zinc-200 shadow-sm overflow-hidden">
              <div className="overflow-x-auto w-full">
                <table className="w-full text-sm min-w-[860px]">
                  <thead>
                    <tr className="bg-zinc-200/90 text-zinc-700 font-bold uppercase tracking-wider text-[11px] border-b border-zinc-300">
                      <th
                        onClick={() => handleSort('referencia')}
                        className="w-px whitespace-nowrap px-4 py-3 text-left cursor-pointer hover:bg-zinc-300/80 transition-colors select-none group"
                        title="Ordenar por número de pedido"
                      >
                        <div className="inline-flex items-center gap-1.5">
                          <span>Nº Pedido</span>
                          {sortField === 'referencia' ? (
                            sortOrder === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-red-600 stroke-[2.5]" /> : <ArrowDown className="w-3.5 h-3.5 text-red-600 stroke-[2.5]" />
                          ) : (
                            <ArrowUpDown className="w-3.5 h-3.5 text-zinc-400 group-hover:text-zinc-600 transition-colors" />
                          )}
                        </div>
                      </th>
                      <th
                        onClick={() => handleSort('fecha')}
                        className="w-px whitespace-nowrap px-4 py-3 text-left cursor-pointer hover:bg-zinc-300/80 transition-colors select-none group"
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
                      <th className="px-4 py-3 text-left">Cliente / Centro</th>
                      <th className="w-px whitespace-nowrap px-4 py-3 text-left">Tipo de pedido</th>
                      <th className="px-4 py-3 text-left">Título</th>
                      <th
                        onClick={() => handleSort('estado')}
                        className="w-px whitespace-nowrap px-4 py-3 text-left cursor-pointer hover:bg-zinc-300/80 transition-colors select-none group"
                        title="Ordenar por estado"
                      >
                        <div className="inline-flex items-center gap-1.5">
                          <span>Estado</span>
                          {sortField === 'estado' ? (
                            sortOrder === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-red-600 stroke-[2.5]" /> : <ArrowDown className="w-3.5 h-3.5 text-red-600 stroke-[2.5]" />
                          ) : (
                            <ArrowUpDown className="w-3.5 h-3.5 text-zinc-400 group-hover:text-zinc-600 transition-colors" />
                          )}
                        </div>
                      </th>
                      <th className="w-px whitespace-nowrap px-4 py-3 text-right">Importe</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {pedidosAMostrar.map((ped, index) => {
                      const estadoInfo = getEstadoInfo(ped.estado);
                      const EstadoIcono = estadoInfo.icono;
                      const matchPresupuesto = presupuestos.find(p =>
                        (ped.presupuestoId && (p.id === ped.presupuestoId || (p as any)._docId === ped.presupuestoId)) ||
                        (ped.numeroPedido && p.pedidoId === ped.numeroPedido)
                      );
                      const cliente = clientes.find(c => c.id === ped.clienteId || (c as any)._docId === ped.clienteId);
                      const centro = centros.find(c => c.id === ped.centroId || (c as any)._docId === ped.centroId);
                      const nombreCliente = cliente?.nombre || (ped as any).nombreCliente || matchPresupuesto?.nombreCliente || 'Cliente';
                      const nombreCentro = centro?.nombre || (ped as any).nombreCentro || '—';

                      const codigoPDV = ped.numeroPedido || (ped.id ? `PDV ${ped.id.replace(/^(PDV|PRV|PRE|PED)[-\s]*/i, '')}` : 'PDV');

                      const albaranAsociado = albaranes.find(alb =>
                        (ped.numeroPedido && alb.numeroPedido === ped.numeroPedido) ||
                        (codigoPDV && alb.numeroPedido === codigoPDV)
                      );

                      const importeTotal = (ped as any).total || matchPresupuesto?.total || ped.items.reduce((s, i) => s + (Number(i.subtotal) || 0), 0);
                      const rowKey = ped.id || (ped as any)._docId || codigoPDV;

                      return (
                        <tr 
                          key={rowKey} 
                          onClick={() => setAccionesModalItem(ped)}
                          title="Clic para ver acciones"
                          className={`transition-all duration-150 group cursor-pointer ${index % 2 === 0 ? 'bg-white' : 'bg-slate-100/80'} hover:bg-amber-100/90 hover:shadow-xs`}
                        >
                          {/* Nº Pedido */}
                          <td className="w-px whitespace-nowrap px-4 py-2.5">
                            <span className="text-xs font-mono font-medium text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-md border border-indigo-200/80">
                              {codigoPDV}
                            </span>
                          </td>

                          {/* Fecha */}
                          <td className="w-px whitespace-nowrap px-4 py-2.5 text-xs text-slate-600 font-medium">
                            <span className="inline-flex items-center gap-1.5">
                              <Calendar className="w-3.5 h-3.5 text-red-500" />
                              {formatFecha(ped.fechaCreacion)}
                            </span>
                          </td>

                          {/* Cliente / Centro */}
                          <td className="px-4 py-2.5 text-xs text-slate-700">
                            <div className="flex items-start gap-1.5">
                              <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                              <div className="min-w-0">
                                <p className="text-sm font-bold text-slate-800 truncate max-w-[220px]" title={nombreCliente}>{nombreCliente}</p>
                                <p className="text-xs font-normal text-slate-500 mt-0.5 truncate max-w-[220px]" title={nombreCentro}>{nombreCentro}</p>
                              </div>
                            </div>
                          </td>

                          {/* Tipo de pedido */}
                          <td className="w-px whitespace-nowrap px-4 py-2.5 text-xs">
                            {ped.tipoPedido ? (
                              <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full border inline-flex items-center gap-1 shrink-0 ${
                                ped.tipoPedido === 'Reparación'
                                  ? 'bg-amber-50 text-amber-800 border-amber-300'
                                  : ped.tipoPedido === 'Instalación'
                                  ? 'bg-indigo-50 text-indigo-800 border-indigo-300'
                                  : 'bg-sky-50 text-sky-800 border-sky-300'
                              }`}>
                                {ped.tipoPedido === 'Reparación' ? (
                                  <Wrench className="w-2.5 h-2.5 text-amber-600" />
                                ) : ped.tipoPedido === 'Instalación' ? (
                                  <HardHat className="w-2.5 h-2.5 text-indigo-600" />
                                ) : (
                                  <Gauge className="w-2.5 h-2.5 text-sky-600" />
                                )}
                                {ped.tipoPedido}
                              </span>
                            ) : (
                              <span className="text-slate-300">—</span>
                            )}
                          </td>

                          {/* Título */}
                          <td className="px-4 py-2.5 text-xs text-slate-800">
                            <span className="font-medium block truncate max-w-xs lg:max-w-md" title={ped.titulo}>
                              {ped.titulo}
                            </span>
                          </td>

                          {/* Estado + Albarán vinculado */}
                          <td className="w-px whitespace-nowrap px-4 py-2.5">
                            <div className="relative inline-flex items-center gap-1.5">
                              <span className={`text-[10px] font-semibold px-2.5 py-0.5 rounded-full border inline-flex items-center gap-1 uppercase tracking-wider ${estadoInfo.color}`}>
                                <EstadoIcono className="w-3 h-3" /> {estadoInfo.valor}
                              </span>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setOpenStatusMenuId(openStatusMenuId === rowKey ? null : rowKey);
                                }}
                                className="p-1 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                                title="Cambiar estado del pedido"
                              >
                                <ChevronDown className="w-3.5 h-3.5" />
                              </button>
                              {openStatusMenuId === rowKey && (
                                <>
                                  <div className="fixed inset-0 z-40" onClick={() => setOpenStatusMenuId(null)} />
                                  <div className="absolute left-0 top-full mt-1 bg-white rounded-xl shadow-xl border border-zinc-200 py-1 min-w-[140px] z-50 animate-in fade-in zoom-in-95 duration-100">
                                    {ESTADOS.filter(e => e.valor !== ped.estado).map(e => {
                                      const Icono = e.icono;
                                      return (
                                        <button
                                          key={e.valor}
                                          type="button"
                                          onClick={() => {
                                            handleCambiarEstado(ped, e.valor);
                                            setOpenStatusMenuId(null);
                                          }}
                                          className="w-full flex items-center gap-2 px-3 py-1.5 text-xs font-medium hover:bg-zinc-50 cursor-pointer"
                                        >
                                          <Icono className="w-3.5 h-3.5" /> {e.valor}
                                        </button>
                                      );
                                    })}
                                  </div>
                                </>
                              )}
                              {albaranAsociado && (
                                <span
                                  className="text-[10px] font-mono font-medium text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded-md border border-emerald-200 inline-flex items-center gap-1"
                                  title={`Albarán generado: ${albaranAsociado.id}`}
                                >
                                  <ReceiptText className="w-2.5 h-2.5" /> {albaranAsociado.id}
                                </span>
                              )}
                            </div>
                          </td>

                          {/* Importe */}
                          <td className="w-px whitespace-nowrap px-4 py-2.5 text-right">
                            <span className="font-semibold text-slate-900 text-sm">{formatMoneda(importeTotal)}</span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Modal flotante de Acciones */}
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
                      <HandOptionsIcon className="w-6 h-6" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-extrabold text-base truncate">
                        Acciones del Pedido de Venta
                      </h3>
                      <p className="text-xs text-slate-300 truncate">
                        {accionesModalItem.numeroPedido || accionesModalItem.id} — {accionesModalItem.titulo || 'Sin título'}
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
                <div className="px-6 py-3 bg-slate-50 border-b border-slate-100 flex items-center gap-2 flex-wrap sm:flex-nowrap text-xs">
                  {accionesModalItem.fechaCreacion && (
                    <span className="inline-flex items-center gap-1 font-medium text-slate-600 bg-white px-2.5 py-1 rounded-lg border border-slate-200 whitespace-nowrap shrink-0">
                      <Calendar className="w-3.5 h-3.5 text-red-500" />
                      {formatFecha(accionesModalItem.fechaCreacion)}
                    </span>
                  )}
                  {accionesModalItem.numeroPedido && (
                    <span className="font-mono font-medium text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-lg border border-indigo-200/80 whitespace-nowrap shrink-0">
                      {accionesModalItem.numeroPedido}
                    </span>
                  )}
                  {(() => {
                    const matchCli = clientes.find(c => c.id === accionesModalItem.clienteId || (c as any)._docId === accionesModalItem.clienteId);
                    const nomCli = matchCli?.nombre || (accionesModalItem as any).nombreCliente || '';
                    return nomCli ? (
                      <span className="inline-flex items-center gap-1 text-slate-600 bg-white px-2.5 py-1 rounded-lg border border-slate-200 min-w-0">
                        <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="truncate">{nomCli}</span>
                      </span>
                    ) : null;
                  })()}
                  {(() => {
                    const matchPresModal = presupuestos.find(p =>
                      (accionesModalItem.presupuestoId && (p.id === accionesModalItem.presupuestoId || (p as any)._docId === accionesModalItem.presupuestoId)) ||
                      (accionesModalItem.numeroPedido && p.pedidoId === accionesModalItem.numeroPedido)
                    );
                    const impBase = accionesModalItem.items.reduce((s, i) => s + (Number(i.subtotal) || 0), 0);
                    const descPorc = Number((accionesModalItem as any).descuentoPorcentaje ?? matchPresModal?.descuentoPorcentaje) || 0;
                    const descImp = Number((accionesModalItem as any).descuentoImporte ?? matchPresModal?.descuentoImporte) || (impBase * descPorc / 100);
                    const imp = (accionesModalItem as any).total || matchPresModal?.total || Math.max(0, impBase - descImp);
                    return (
                      <span className="font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200/80 ml-auto whitespace-nowrap shrink-0">
                        {formatMoneda(imp)}
                      </span>
                    );
                  })()}
                </div>

                {/* Listado de acciones */}
                <div className="p-6 flex flex-col gap-3">
                  {/* Acción 1: PDV Valorado */}
                  <button
                    type="button"
                    onClick={() => {
                      const ped = accionesModalItem;
                      setAccionesModalItem(null);
                      handleDescargarPDV(ped, false);
                    }}
                    className="w-full flex items-center gap-3.5 p-3 rounded-2xl border border-indigo-100 bg-indigo-50/40 hover:bg-indigo-50 text-indigo-950 transition-all text-left cursor-pointer group hover:shadow-xs"
                  >
                    <div className="w-10 h-10 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                      <Search className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-indigo-950">
                          Ver / Descargar Pedido de Venta (PDV)
                        </span>
                        <span className="text-[10px] font-bold uppercase tracking-wider bg-indigo-200/70 text-indigo-800 px-1.5 py-0.5 rounded-md">
                          Valorado
                        </span>
                      </div>
                      <div className="text-xs text-indigo-600/80 truncate">
                        Documento oficial con precios, desglose económico y totales
                      </div>
                    </div>
                  </button>

                  {/* Acción 2: PDV Sin Valorar */}
                  <button
                    type="button"
                    onClick={() => {
                      const ped = accionesModalItem;
                      setAccionesModalItem(null);
                      handleDescargarPDV(ped, true);
                    }}
                    className="w-full flex items-center gap-3.5 p-3 rounded-2xl border border-amber-200/80 bg-amber-50/50 hover:bg-amber-100/70 text-amber-950 transition-all text-left cursor-pointer group hover:shadow-xs"
                  >
                    <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                      <FileText className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-amber-950">
                          Descargar Pedido para Operario
                        </span>
                        <span className="text-[10px] font-bold uppercase tracking-wider bg-amber-200/80 text-amber-900 px-1.5 py-0.5 rounded-md">
                          Sin valorar
                        </span>
                      </div>
                      <div className="text-xs text-amber-700/80 truncate">
                        Para el técnico: tareas, descripciones y unidades sin importes
                      </div>
                    </div>
                  </button>

                  {/* Acción 3: Crear Albarán */}
                  {(() => {
                    const albAsoc = albaranes.find(alb =>
                      (accionesModalItem.numeroPedido && alb.numeroPedido === accionesModalItem.numeroPedido) ||
                      (accionesModalItem.id && alb.numeroPedido === accionesModalItem.id)
                    );
                    return (
                      <button
                        type="button"
                        onClick={() => {
                          const ped = accionesModalItem;
                          setAccionesModalItem(null);
                          handleOpenCrearAlbaran(ped);
                        }}
                        className={`w-full flex items-center gap-3.5 p-3 rounded-2xl border transition-all text-left cursor-pointer group hover:shadow-xs ${
                          albAsoc
                            ? 'border-emerald-200 bg-emerald-50/50 hover:bg-emerald-50 text-emerald-950'
                            : 'border-blue-200 bg-blue-50/40 hover:bg-blue-50 text-blue-950'
                        }`}
                      >
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform ${
                          albAsoc ? 'bg-emerald-100 text-emerald-700' : 'bg-blue-100 text-blue-700'
                        }`}>
                          <ReceiptText className="w-5 h-5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold">
                              Crear Albarán desde este Pedido
                            </span>
                            {albAsoc && (
                              <span className="text-[10px] font-bold font-mono bg-emerald-200 text-emerald-900 px-1.5 py-0.5 rounded-md">
                                {albAsoc.id}
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-500 truncate">
                            {albAsoc ? 'Albarán ya vinculado. Clic para generar otro.' : 'Pasa las partidas y datos de cliente directamente al albarán'}
                          </div>
                        </div>
                      </button>
                    );
                  })()}

                  {/* Acción 4: Editar Pedido */}
                  <button
                    type="button"
                    onClick={() => {
                      const ped = accionesModalItem;
                      setAccionesModalItem(null);
                      handleEdit(ped);
                    }}
                    className="w-full flex items-center gap-3.5 p-3 rounded-2xl border border-slate-200 hover:bg-slate-50 text-slate-800 transition-all text-left cursor-pointer group hover:shadow-xs"
                  >
                    <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                      <Edit className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <span className="text-sm font-semibold text-slate-800 block">
                        Editar Pedido
                      </span>
                      <span className="text-xs text-slate-500 truncate block">
                        Modificar líneas, cliente, centros o condiciones
                      </span>
                    </div>
                  </button>

                  {/* Acción 5: Eliminar Pedido */}
                  <button
                    type="button"
                    onClick={() => {
                      const ped = accionesModalItem;
                      setAccionesModalItem(null);
                      handleDelete(ped);
                    }}
                    className="w-full flex items-center gap-3.5 p-3 rounded-2xl border border-red-200/80 bg-red-50/40 hover:bg-red-50 text-red-700 transition-all text-left cursor-pointer group hover:shadow-xs"
                  >
                    <div className="w-10 h-10 rounded-xl bg-red-100 text-red-600 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                      <Trash2 className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <span className="text-sm font-semibold text-red-700 block">
                        Eliminar Pedido
                      </span>
                      <span className="text-xs text-red-500/80 truncate block">
                        Eliminar este pedido permanentemente
                      </span>
                    </div>
                  </button>
                </div>
              </div>
            </div>
          )}

          {filteredPedidos.length > 0 && (
            <div className="mt-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-zinc-600 bg-white px-5 py-3.5 rounded-2xl border border-zinc-200/80 shadow-xs">
              <div className="font-bold text-zinc-800 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-red-500 shrink-0"></span>
                {limitePedidos === 'todos' ? (
                  <span>Mostrando todos los pedidos ({filteredPedidos.length} en total)</span>
                ) : (
                  <span>
                    Mostrando los {Math.min(Number(limitePedidos), filteredPedidos.length)} últimos pedidos
                    {filteredPedidos.length > Number(limitePedidos) && (
                      <span className="text-zinc-400 font-normal ml-1">
                        (de {filteredPedidos.length} pedidos en total)
                      </span>
                    )}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2.5">
                <span className="text-zinc-500 font-semibold uppercase text-[11px] tracking-wider">Mostrar:</span>
                <select
                  value={limitePedidos}
                  onChange={(e) => setLimitePedidos(e.target.value === 'todos' ? 'todos' : Number(e.target.value))}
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
        </div>
      </div>
    );
  }

  const filteredCentros = centros.filter(c => c.clienteId === form.clienteId);

  return (
    <div className="min-h-screen bg-zinc-50 p-4 md:p-8">
      <div className="max-w-4xl mx-auto">
        <button onClick={() => { setView('list'); setEditingId(null); }} className="flex items-center gap-2 text-sm font-medium text-zinc-500 hover:text-black transition-colors mb-6">
          <ArrowLeft className="w-4 h-4" /> Volver
        </button>

        <div className="bg-white rounded-3xl shadow-sm border border-zinc-200 p-6 md:p-8">
          <h2 className="text-lg font-bold text-zinc-900 mb-6">{editingId ? 'Editar Pedido' : 'Nuevo Pedido'}</h2>
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-xs font-bold text-zinc-500 uppercase">Título *</label>
                <input type="text" value={form.titulo} onChange={e => setForm({ ...form, titulo: e.target.value })} className="w-full px-4 py-2.5 bg-white border border-zinc-200 rounded-xl text-sm focus:ring-2 focus:ring-red-500/10 focus:border-red-500 outline-none" />
              </div>
              <div className="space-y-2">
                <label className="text-xs font-bold text-zinc-500 uppercase">Nº Pedido</label>
                <input type="text" value={form.numeroPedido || ''} className="w-full px-4 py-2.5 bg-zinc-50 border border-zinc-200 rounded-xl text-sm font-mono font-bold outline-none" readOnly />
              </div>
              <div className="space-y-2">
                <label className="text-xs font-bold text-zinc-500 uppercase">Cliente *</label>
                <select value={form.clienteId} onChange={e => setForm({ ...form, clienteId: e.target.value, centroId: '' })} className="w-full px-4 py-2.5 bg-white border border-zinc-200 rounded-xl text-sm outline-none">
                  <option value="">Selecciona...</option>
                  {clientes.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}
                </select>
              </div>
              <div className="space-y-2">
                <label className="text-xs font-bold text-zinc-500 uppercase">Centro</label>
                <select value={form.centroId} onChange={e => setForm({ ...form, centroId: e.target.value })} className="w-full px-4 py-2.5 bg-white border border-zinc-200 rounded-xl text-sm outline-none" disabled={!form.clienteId}>
                  <option value="">Sin centro</option>
                  {filteredCentros.map(c => <option key={c._docId || c.id} value={c._docId || c.id}>{c.nombre}</option>)}
                </select>
              </div>
              <div className="space-y-2">
                <label className="text-xs font-bold text-zinc-500 uppercase">Fecha prevista</label>
                <input type="date" value={form.fechaPrevista || ''} onChange={e => setForm({ ...form, fechaPrevista: e.target.value })} className="w-full px-4 py-2.5 bg-white border border-zinc-200 rounded-xl text-sm outline-none" />
              </div>
              <div className="space-y-2">
                <label className="text-xs font-bold text-zinc-500 uppercase">Estado</label>
                <select value={form.estado} onChange={e => setForm({ ...form, estado: e.target.value as Pedido['estado'] })} className="w-full px-4 py-2.5 bg-white border border-zinc-200 rounded-xl text-sm outline-none">
                  {ESTADOS.map(e => <option key={e.valor} value={e.valor}>{e.valor}</option>)}
                </select>
              </div>
              <div className="space-y-2 md:col-span-2 bg-zinc-50/80 p-3.5 rounded-2xl border border-zinc-200/80">
                <label className="text-xs font-bold text-zinc-700 uppercase flex items-center gap-1.5 mb-1">
                  Tipo de pedido
                  <span className="text-[11px] text-zinc-500 font-normal lowercase">(al guardar, creará automáticamente una tarea en Reparaciones o Instalaciones)</span>
                </label>
                <select 
                  value={form.tipoPedido || ''} 
                  onChange={e => setForm({ ...form, tipoPedido: e.target.value as any })} 
                  className="w-full px-4 py-2.5 bg-white border border-zinc-200 rounded-xl text-sm font-bold text-zinc-900 outline-none focus:ring-2 focus:ring-red-500/10 focus:border-red-500 shadow-sm cursor-pointer"
                >
                  <option value="">Ninguno / Sin especificar</option>
                  <option value="Reparación">🔧 Reparación (Crea tarea en el menú Reparaciones)</option>
                  <option value="Instalación">⛑️ Instalación (Crea tarea en el menú Instalaciones)</option>
                </select>
              </div>
            </div>

            {form.presupuestoId && (
              <div className="p-3 bg-red-50 rounded-xl border border-blue-200 text-xs text-red-650">
                Creado desde presupuesto: {presupuestos.find(p => p.id === form.presupuestoId)?.numeroPresupuesto || form.presupuestoId}
              </div>
            )}

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <label className="text-xs font-bold text-zinc-500 uppercase">Líneas de trabajo</label>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => { setCatalogoSearch(''); setShowCatalogo('articulo'); }}
                    className="text-xs font-bold text-orange-600 bg-orange-50 hover:bg-orange-100 border border-orange-200 px-3 py-1.5 rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Package className="w-3.5 h-3.5" /> Artículo catálogo
                  </button>
                  <button
                    type="button"
                    onClick={() => { setCatalogoSearch(''); setShowCatalogo('servicio'); }}
                    className="text-xs font-bold text-red-600 bg-red-50 hover:bg-red-100 border border-red-200 px-3 py-1.5 rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Wrench className="w-3.5 h-3.5" /> Servicio
                  </button>
                  <button
                    type="button"
                    onClick={addItem}
                    className="text-xs font-bold text-zinc-700 bg-zinc-100 hover:bg-zinc-200 border border-zinc-200 px-3 py-1.5 rounded-xl flex items-center gap-1 transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Línea manual
                  </button>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-zinc-900 text-white uppercase font-bold">
                      <th className="px-3 py-2 text-left w-14">Cant.</th>
                      <th className="px-3 py-2 text-left w-48">Concepto</th>
                      <th className="px-3 py-2 text-left">Descripción</th>
                      <th className="px-3 py-2 text-right w-28">P. Unidad</th>
                      <th className="px-3 py-2 text-right w-28">Subtotal</th>
                      <th className="px-2 py-2 w-8"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {form.items.map((item, index) => (
                      <tr key={index} className="group">
                        <td className="p-1"><input type="number" min="1" value={item.cantidad} onChange={e => updateItem(index, 'cantidad', parseInt(e.target.value))} className="w-full bg-transparent border-b border-transparent group-hover:border-zinc-200 outline-none p-1 text-center" /></td>
                        <td className="p-1">
                          <select
                            value={item.concepto}
                            onChange={e => updateItem(index, 'concepto', e.target.value)}
                            className="w-full bg-transparent border-b border-transparent group-hover:border-zinc-200 outline-none p-1"
                          >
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
                              ['Nuevo', 'Revisión', 'Reparación', 'Instalación', 'Suministro', 'Visita técnica', '*Desplazamientos'].map(opt => (
                                <option key={opt} value={opt}>{opt}</option>
                              ))
                            )}
                          </select>
                        </td>
                        <td className="p-1"><input type="text" value={item.descripcion} onChange={e => updateItem(index, 'descripcion', e.target.value)} className="w-full bg-transparent border-b border-transparent group-hover:border-zinc-200 outline-none p-1" /></td>
                        <td className="p-1"><input type="number" step="0.01" min="0" value={item.precioUnidad} onChange={e => updateItem(index, 'precioUnidad', parseFloat(e.target.value))} className="w-full bg-transparent border-b border-transparent group-hover:border-zinc-200 outline-none p-1 text-right" /></td>
                        <td className="px-3 py-2 text-right font-bold text-zinc-800">{formatMoneda(item.subtotal)}</td>
                        <td className="p-1"><button type="button" onClick={() => removeItem(index)} className="p-1 text-zinc-300 hover:text-red-500"><X className="w-3.5 h-3.5" /></button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex justify-end mt-3 text-sm">
                <span className="font-bold text-zinc-800">Total: {formatMoneda(form.items.reduce((s, i) => s + i.subtotal, 0))}</span>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-bold text-zinc-500 uppercase">Notas</label>
              <textarea value={form.notas || ''} onChange={e => setForm({ ...form, notas: e.target.value })} rows={3} className="w-full px-4 py-2.5 bg-white border border-zinc-200 rounded-xl text-sm outline-none resize-none" />
            </div>

            <div className="flex justify-end pt-4 border-t border-zinc-100">
              <button onClick={handleSave} className="flex items-center gap-2 bg-black text-white px-8 py-3 rounded-xl font-bold hover:bg-zinc-800 transition-all shadow-lg active:scale-95">
                <Save className="w-4 h-4" /> {editingId ? 'Actualizar Pedido' : 'Crear Pedido'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* MODAL CATÁLOGO DE ARTÍCULOS Y SERVICIOS */}
      {showCatalogo && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[110] flex items-center justify-center p-3 sm:p-6">
          <div className="bg-white rounded-3xl w-full max-w-5xl shadow-2xl overflow-hidden flex flex-col max-h-[88vh] animate-in fade-in zoom-in-95 duration-200">
            <div className="px-6 py-4 border-b border-zinc-100 flex items-center justify-between bg-gradient-to-r from-orange-50/50 via-white to-white shrink-0">
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shadow-2xs ${showCatalogo === 'articulo' ? 'bg-orange-100 text-orange-600' : 'bg-red-100 text-red-600'}`}>
                  {showCatalogo === 'articulo' ? <Package className="w-5 h-5 text-orange-600" /> : <Wrench className="w-5 h-5 text-red-600" />}
                </div>
                <div>
                  <h2 className="text-lg font-black text-zinc-900 leading-tight">
                    {showCatalogo === 'articulo' ? 'Catálogo de Artículos' : 'Catálogo de Servicios'}
                  </h2>
                  <p className="text-xs text-zinc-500 font-medium mt-0.5">
                    {filteredCatalogoItems.length} {showCatalogo === 'articulo' ? 'artículos disponibles' : 'servicios disponibles'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => { setShowCatalogo(null); setCatalogoSearch(''); }}
                className="p-2 text-zinc-400 hover:text-black hover:bg-zinc-100 rounded-xl transition-colors cursor-pointer"
                title="Cerrar ventana"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="px-6 py-3 border-b border-zinc-100 bg-zinc-50/60 shrink-0">
              <div className="relative">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
                <input
                  type="text"
                  value={catalogoSearch}
                  onChange={(e) => setCatalogoSearch(e.target.value)}
                  placeholder="Buscar por nombre, código o familia..."
                  className="w-full pl-10 pr-9 py-2.5 bg-white border border-zinc-200 rounded-2xl text-sm text-zinc-800 placeholder-zinc-400 focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 outline-none transition-all shadow-2xs"
                  autoFocus
                />
                {catalogoSearch && (
                  <button type="button" onClick={() => setCatalogoSearch('')} className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-zinc-400 hover:text-zinc-600 cursor-pointer">
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="p-4 sm:p-6 overflow-y-auto space-y-3 flex-1 bg-zinc-50/30">
              {(showCatalogo === 'articulo' ? articulos : servicios).length === 0 ? (
                <div className="py-12 text-center">
                  <Package className="w-12 h-12 text-zinc-300 mx-auto mb-2" />
                  <p className="text-sm font-bold text-zinc-600">No hay {showCatalogo === 'articulo' ? 'artículos' : 'servicios'} disponibles en el catálogo</p>
                </div>
              ) : filteredCatalogoItems.length === 0 ? (
                <div className="py-12 text-center">
                  <Search className="w-12 h-12 text-zinc-300 mx-auto mb-2" />
                  <p className="text-sm font-bold text-zinc-600">No se encontraron resultados para "{catalogoSearch}"</p>
                </div>
              ) : (
                filteredCatalogoItems.map(item => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleAddFromCatalogo(item)}
                    className="w-full flex items-center gap-4 p-3.5 sm:p-4 bg-white border border-zinc-200/90 hover:border-orange-400 hover:bg-orange-50/20 rounded-2xl transition-all text-left shadow-2xs hover:shadow-md group cursor-pointer"
                  >
                    <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl bg-zinc-50 border border-zinc-200 flex items-center justify-center shrink-0 overflow-hidden p-1">
                      {item.fotoUrl ? (
                        <img
                          src={item.fotoUrl}
                          alt={item.nombre}
                          className="w-full h-full object-contain rounded-lg group-hover:scale-105 transition-transform"
                          loading="lazy"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-zinc-300">
                          {showCatalogo === 'articulo' ? <Package className="w-6 h-6" /> : <Wrench className="w-6 h-6" />}
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-sm text-zinc-900">{item.nombre}</span>
                        {item.codigo && <span className="text-[11px] font-mono bg-zinc-100 text-zinc-600 px-2 py-0.5 rounded-md">{item.codigo}</span>}
                        {item.familia && <span className="text-[11px] bg-orange-50 text-orange-700 px-2 py-0.5 rounded-md font-semibold">{item.familia}</span>}
                      </div>
                      {(item as any).descripcion && (
                        <p className="text-xs text-zinc-500 mt-1 line-clamp-2">{(item as any).descripcion}</p>
                      )}
                    </div>
                    <div className="text-right shrink-0">
                      <span className="text-sm font-black text-zinc-900">{formatMoneda(Number(item.precioVenta || 0))}</span>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
