import { useState, useEffect, useMemo } from 'react';
import {
  ArrowLeft,
  Save,
  Building2,
  Plus,
  Search,
  Edit,
  Trash2,
  Phone,
  Mail,
  MapPin,
  Eye,
  X
} from 'lucide-react';
import {
  subscribeCentrosPotenciales,
  subscribeClientesPotenciales,
  addCentroPotencial,
  updateCentroPotencial,
  deleteCentroPotencial,
  type CentroPotencial,
  type ClientePotencial
} from './firebase';
import ConfirmationModal from './ConfirmationModal';
import DetailModal from './components/DetailModal';
import { HandOptionsIcon } from './components/HandOptionsIcon';

const emptyCentroPotencial: CentroPotencial = {
  id: '',
  clientePotencialId: '',
  nombre: '',
  direccion: '',
  poblacion: '',
  cp: '',
  provincia: '',
  telefono: '',
  contacto: '',
  correo: '',
  correoGeneral: '',
  correoAdministracion: '',
  correoFacturacion: '',
  correoMantenimiento: '',
  correoCompras: '',
  correoPedidos: '',
  correoOtro: '',
  notas: ''
};

export default function CentrosPotenciales() {
  const [view, setView] = useState<'list' | 'form'>('list');
  const [centrosPot, setCentrosPot] = useState<CentroPotencial[]>([]);
  const [clientesPot, setClientesPot] = useState<ClientePotencial[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [filtroClientePotId, setFiltroClientePotId] = useState('');
  const [limite, setLimite] = useState<number | 'todos'>(15);
  const [editingDocId, setEditingDocId] = useState<string | null>(null);
  const [form, setForm] = useState<CentroPotencial>(emptyCentroPotencial);
  const [isLoading, setIsLoading] = useState(false);

  const [accionesModalItem, setAccionesModalItem] = useState<CentroPotencial | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [selectedDetalle, setSelectedDetalle] = useState<CentroPotencial | null>(null);
  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<CentroPotencial | null>(null);

  useEffect(() => {
    const unsub1 = subscribeCentrosPotenciales((items) => setCentrosPot(items));
    const unsub2 = subscribeClientesPotenciales((items) => setClientesPot(items));
    return () => {
      unsub1();
      unsub2();
    };
  }, []);

  const getNombreClientePot = (clientePotId?: string) => {
    if (!clientePotId) return 'Sin cliente potencial';
    const match = clientesPot.find(
      (c) => (c._docId && c._docId === clientePotId) || c.id === clientePotId
    );
    return match?.nombre || 'Cliente potencial no encontrado';
  };

  const filtered = useMemo(() => {
    const term = searchTerm.toLowerCase().trim();
    return centrosPot.filter((c) => {
      if (filtroClientePotId && c.clientePotencialId !== filtroClientePotId) return false;
      if (!term) return true;
      const cliNombre = getNombreClientePot(c.clientePotencialId).toLowerCase();
      return (
        (c.nombre || '').toLowerCase().includes(term) ||
        (c.id || '').toLowerCase().includes(term) ||
        (c.direccion || '').toLowerCase().includes(term) ||
        (c.poblacion || '').toLowerCase().includes(term) ||
        (c.telefono || '').toLowerCase().includes(term) ||
        cliNombre.includes(term)
      );
    });
  }, [centrosPot, clientesPot, searchTerm, filtroClientePotId]);

  const aMostrar = useMemo(() => {
    if (limite === 'todos') return filtered;
    return filtered.slice(0, limite);
  }, [filtered, limite]);

  const handleOpenNewForm = () => {
    setEditingDocId(null);
    setForm({
      ...emptyCentroPotencial,
      id: `CPOT-${Date.now().toString().slice(-6)}`,
      clientePotencialId: filtroClientePotId || ''
    });
    setView('form');
  };

  const handleEdit = (c: CentroPotencial) => {
    setEditingDocId(c._docId || c.id);
    setForm({ ...emptyCentroPotencial, ...c });
    setView('form');
  };

  const handleViewDetail = (c: CentroPotencial) => {
    setSelectedDetalle(c);
    setIsDetailOpen(true);
  };

  const handleDelete = (c: CentroPotencial) => {
    setItemToDelete(c);
    setIsConfirmModalOpen(true);
  };

  const confirmDelete = async () => {
    if (!itemToDelete) return;
    try {
      await deleteCentroPotencial(itemToDelete._docId || itemToDelete.id);
    } catch (err) {
      console.error('Error eliminando centro potencial:', err);
    } finally {
      setIsConfirmModalOpen(false);
      setItemToDelete(null);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.clientePotencialId.trim()) {
      return alert('Debes seleccionar un Cliente potencial asociado.');
    }
    if (!form.id.trim()) return alert('El código del centro potencial es obligatorio.');
    if (!form.nombre.trim()) return alert('El nombre del centro potencial es obligatorio.');

    setIsLoading(true);
    try {
      const payload: CentroPotencial = {
        ...form,
        id: form.id.trim(),
        clientePotencialId: form.clientePotencialId.trim(),
        nombre: (form.nombre || '').toUpperCase()
      };
      if (editingDocId) {
        await updateCentroPotencial(editingDocId, payload);
      } else {
        await addCentroPotencial(payload);
      }
      setView('list');
      setForm(emptyCentroPotencial);
      setEditingDocId(null);
    } catch (err) {
      console.error('Error al guardar centro potencial en Firestore:', err);
      alert('Error al conectar con la base de datos.');
    } finally {
      setIsLoading(false);
    }
  };

  if (view === 'list') {
    return (
      <>
        <div className="px-4 md:px-8 py-6">
          {/* Header */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
            <div className="text-center md:text-left flex flex-col items-center md:items-start">
              <h1 className="text-2xl font-bold text-zinc-900 tracking-tight">
                Directorio de Centros Potenciales
              </h1>
              <p className="text-sm text-zinc-500 mt-1">
                {centrosPot.length} registrados asociados a clientes potenciales (pasan automáticamente a Centros al aceptar un presupuesto).
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={filtroClientePotId}
                onChange={(e) => setFiltroClientePotId(e.target.value)}
                className="px-3 py-2 bg-white rounded-xl border border-zinc-200 focus:border-red-500 focus:ring-2 focus:ring-red-500/10 outline-none text-xs text-zinc-800 max-w-[220px]"
              >
                <option value="">Todos los clientes potenciales</option>
                {clientesPot.map((cp) => (
                  <option key={cp._docId || cp.id} value={cp._docId || cp.id}>
                    {cp.nombre}
                  </option>
                ))}
              </select>
              <div className="relative w-48 sm:w-60 lg:w-72">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Search className="w-3.5 h-3.5 text-zinc-400" />
                </div>
                <input
                  type="text"
                  className="w-full pl-9 pr-3 py-2 bg-white rounded-xl border border-zinc-200 focus:border-red-500 focus:ring-2 focus:ring-red-500/10 outline-none transition-all shadow-xs text-xs text-zinc-900 placeholder-zinc-400"
                  placeholder="Buscar centro, cliente potencial, población..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
              <button
                onClick={handleOpenNewForm}
                className="flex items-center gap-1.5 bg-black text-white px-4 py-2 rounded-xl font-medium hover:bg-zinc-800 transition-all text-xs shadow-md shadow-black/10 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />{' '}
                <span className="hidden sm:inline">Nuevo Centro Potencial</span>
                <span className="sm:hidden">Nuevo</span>
              </button>
            </div>
          </div>

          {centrosPot.length === 0 ? (
            <div className="bg-white rounded-3xl border border-zinc-200 p-16 text-center shadow-sm">
              <div className="w-16 h-16 bg-zinc-100 rounded-3xl flex items-center justify-center mx-auto mb-6">
                <Building2 className="w-8 h-8 text-zinc-400" />
              </div>
              <h3 className="text-xl font-bold text-zinc-900 mb-2">Aún no hay centros potenciales</h3>
              <p className="text-zinc-500 mb-8 max-w-md mx-auto">
                Crea centros dependientes de un cliente potencial para vincularlos a sus presupuestos antes de que sea cliente final.
              </p>
              <button
                onClick={handleOpenNewForm}
                className="inline-flex items-center gap-2 bg-black text-white px-6 py-3 rounded-xl font-medium hover:bg-zinc-800 transition-all shadow-md cursor-pointer"
              >
                <Plus className="w-5 h-5" /> Crear el primer centro potencial
              </button>
            </div>
          ) : filtered.length === 0 ? (
            <div className="bg-white rounded-3xl border border-zinc-200 p-12 text-center shadow-sm">
              <Search className="w-8 h-8 text-zinc-400 mx-auto mb-4" />
              <h3 className="text-lg font-bold text-zinc-900 mb-1">No hay resultados</h3>
              <p className="text-zinc-500">
                No se ha encontrado ningún centro potencial con los filtros actuales.
              </p>
            </div>
          ) : (
            <div className="bg-white rounded-3xl border border-zinc-200 shadow-sm overflow-hidden overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-zinc-200/90 border-b border-zinc-300 text-[11px] font-extrabold uppercase tracking-wider text-zinc-700">
                    <th className="py-3 px-4">Código</th>
                    <th className="py-3 px-4">Centro Potencial</th>
                    <th className="py-3 px-4">Cliente Potencial</th>
                    <th className="py-3 px-4 hidden md:table-cell">Dirección</th>
                    <th className="py-3 px-4 hidden sm:table-cell">Población</th>
                    <th className="py-3 px-4 hidden lg:table-cell">Teléfono</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 text-sm">
                  {aMostrar.map((c, index) => (
                    <tr
                      key={c._docId || c.id}
                      onClick={() => setAccionesModalItem(c)}
                      className={`${
                        index % 2 === 0 ? 'bg-white' : 'bg-slate-100/80'
                      } hover:bg-amber-100/90 transition-colors cursor-pointer`}
                    >
                      <td className="py-2.5 px-4 font-mono text-xs font-semibold text-amber-700 whitespace-nowrap">
                        {c.id}
                      </td>
                      <td className="py-2.5 px-4 font-medium text-slate-800">
                        {c.nombre}
                      </td>
                      <td className="py-2.5 px-4 text-slate-700">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-xs font-medium">
                          {getNombreClientePot(c.clientePotencialId)}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-slate-600 hidden md:table-cell">
                        {c.direccion || '—'}
                      </td>
                      <td className="py-2.5 px-4 text-slate-600 hidden sm:table-cell whitespace-nowrap">
                        {c.poblacion || '—'}
                      </td>
                      <td className="py-2.5 px-4 text-slate-600 hidden lg:table-cell whitespace-nowrap">
                        {c.telefono || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="px-4 py-3 bg-zinc-50 border-t border-zinc-200 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-600">
                <span>
                  Mostrando {aMostrar.length} de {filtered.length} centros potenciales
                </span>
                <div className="flex items-center gap-2">
                  <span>Mostrar:</span>
                  <select
                    value={limite}
                    onChange={(e) =>
                      setLimite(e.target.value === 'todos' ? 'todos' : Number(e.target.value))
                    }
                    className="px-2 py-1 bg-white border border-zinc-300 rounded-lg text-xs"
                  >
                    <option value={15}>15</option>
                    <option value={50}>50</option>
                    <option value={100}>100</option>
                    <option value="todos">Todos</option>
                  </select>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal de Acciones */}
        {accionesModalItem && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
            <div className="bg-white rounded-3xl max-w-md w-full overflow-hidden shadow-2xl border border-zinc-200 animate-in fade-in zoom-in-95 duration-200">
              <div className="bg-slate-900 px-6 py-4 flex items-center justify-between text-white">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-400/20 border border-amber-400/40 flex items-center justify-center text-amber-300">
                    <HandOptionsIcon className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="font-bold text-base">Acciones Centro Potencial</h3>
                    <p className="text-xs text-slate-300 truncate max-w-[230px]">
                      {accionesModalItem.nombre}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setAccionesModalItem(null)}
                  className="p-1.5 rounded-full bg-red-600 hover:bg-red-700 text-white transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-5 space-y-2.5">
                <button
                  onClick={() => {
                    const item = accionesModalItem;
                    setAccionesModalItem(null);
                    handleViewDetail(item);
                  }}
                  className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl bg-slate-50 hover:bg-slate-100 text-slate-800 font-semibold text-sm transition-colors cursor-pointer"
                >
                  <Eye className="w-4 h-4 text-blue-600" /> Ver detalle
                </button>
                <button
                  onClick={() => {
                    const item = accionesModalItem;
                    setAccionesModalItem(null);
                    handleEdit(item);
                  }}
                  className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl bg-amber-50 hover:bg-amber-100 text-amber-900 font-semibold text-sm transition-colors cursor-pointer"
                >
                  <Edit className="w-4 h-4 text-amber-600" /> Editar centro potencial
                </button>
                <button
                  onClick={() => {
                    const item = accionesModalItem;
                    setAccionesModalItem(null);
                    handleDelete(item);
                  }}
                  className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl bg-red-50 hover:bg-red-100 text-red-700 font-semibold text-sm transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4 text-red-600" /> Eliminar centro potencial
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal de Detalle */}
        <DetailModal
          isOpen={isDetailOpen}
          onClose={() => setIsDetailOpen(false)}
          title={selectedDetalle?.nombre || 'Centro Potencial'}
        >
          {selectedDetalle && (
            <div className="max-w-3xl mx-auto space-y-6 p-4 sm:p-6">
              <div className="bg-white rounded-3xl border border-zinc-200 p-6 shadow-sm space-y-4">
                <div className="flex items-center gap-3 pb-4 border-b border-zinc-100">
                  <div className="w-11 h-11 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700">
                    <Building2 className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-xs font-mono font-semibold text-amber-700">{selectedDetalle.id}</p>
                    <h2 className="text-lg font-bold text-zinc-900">{selectedDetalle.nombre}</h2>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="text-xs font-bold text-zinc-400 uppercase">Cliente Potencial</p>
                    <p className="font-semibold text-zinc-800 mt-0.5">{getNombreClientePot(selectedDetalle.clientePotencialId)}</p>
                  </div>
                  <div>
                    <p className="text-xs font-bold text-zinc-400 uppercase">Teléfono</p>
                    <p className="text-zinc-800 mt-0.5 flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5 text-zinc-400" />
                      {selectedDetalle.telefono || 'No indicado'}
                    </p>
                  </div>
                  <div className="sm:col-span-2">
                    <p className="text-xs font-bold text-zinc-400 uppercase">Dirección</p>
                    <p className="text-zinc-800 mt-0.5 flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-zinc-400" />
                      {selectedDetalle.direccion || 'No indicada'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-bold text-zinc-400 uppercase">Población</p>
                    <p className="text-zinc-800 mt-0.5">{selectedDetalle.poblacion || 'No indicada'}</p>
                  </div>
                  <div>
                    <p className="text-xs font-bold text-zinc-400 uppercase">CP / Provincia</p>
                    <p className="text-zinc-800 mt-0.5">
                      {selectedDetalle.cp || '—'} {selectedDetalle.provincia ? `(${selectedDetalle.provincia})` : ''}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-bold text-zinc-400 uppercase">Persona de Contacto</p>
                    <p className="text-zinc-800 mt-0.5">{selectedDetalle.contacto || 'No indicada'}</p>
                  </div>
                  <div>
                    <p className="text-xs font-bold text-zinc-400 uppercase">Correo</p>
                    <p className="text-zinc-800 mt-0.5 flex items-center gap-1.5">
                      <Mail className="w-3.5 h-3.5 text-zinc-400" />
                      {selectedDetalle.correo || selectedDetalle.correoGeneral || 'No indicado'}
                    </p>
                  </div>
                </div>
                {selectedDetalle.notas && (
                  <div className="pt-4 border-t border-zinc-100">
                    <p className="text-xs font-bold text-zinc-400 uppercase mb-1">Notas</p>
                    <p className="text-sm text-zinc-700 whitespace-pre-wrap">{selectedDetalle.notas}</p>
                  </div>
                )}
              </div>
            </div>
          )}
        </DetailModal>

        <ConfirmationModal
          isOpen={isConfirmModalOpen}
          onClose={() => setIsConfirmModalOpen(false)}
          onConfirm={confirmDelete}
          title="Eliminar centro potencial"
          message={`¿Seguro que quieres eliminar el centro potencial "${itemToDelete?.nombre}"?`}
          confirmText="Eliminar"
        />
      </>
    );
  }

  // Vista Formulario (Nuevo / Editar)
  return (
    <div className="px-4 md:px-8 py-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between gap-4 mb-6">
        <button
          type="button"
          onClick={() => {
            setView('list');
            setEditingDocId(null);
          }}
          className="flex items-center gap-2 text-sm font-semibold text-zinc-600 hover:text-zinc-900 cursor-pointer"
        >
          <span className="w-8 h-8 rounded-full bg-blue-600 text-white flex items-center justify-center shadow-sm">
            <ArrowLeft className="w-4 h-4 stroke-[2.75]" />
          </span>
          Volver al listado
        </button>
        <h1 className="text-xl font-bold text-zinc-900">
          {editingDocId ? 'Editar Centro Potencial' : 'Nuevo Centro Potencial'}
        </h1>
      </div>

      <form onSubmit={handleSave} className="bg-white rounded-3xl border border-zinc-200 shadow-sm p-6 space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <label className="block text-xs font-bold text-zinc-600 uppercase mb-1.5">
              Cliente Potencial Asociado *
            </label>
            <select
              value={form.clientePotencialId}
              onChange={(e) => setForm({ ...form, clientePotencialId: e.target.value })}
              required
              className="w-full px-4 py-2.5 bg-zinc-50 border border-zinc-200 rounded-xl text-sm focus:border-black outline-none"
            >
              <option value="">Selecciona un cliente potencial...</option>
              {clientesPot.map((cp) => (
                <option key={cp._docId || cp.id} value={cp._docId || cp.id}>
                  {cp.nombre} ({cp.id})
                </option>
              ))}
            </select>
            {clientesPot.length === 0 && (
              <p className="text-xs text-amber-700 mt-1">
                No hay clientes potenciales registrados todavía. Crea primero un cliente potencial para poder asociarle centros.
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold text-zinc-600 uppercase mb-1.5">
              Código *
            </label>
            <input
              type="text"
              value={form.id}
              onChange={(e) => setForm({ ...form, id: e.target.value })}
              required
              className="w-full px-4 py-2.5 bg-zinc-50 border border-zinc-200 rounded-xl text-sm font-mono focus:border-black outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-zinc-600 uppercase mb-1.5">
              Nombre del Centro Potencial *
            </label>
            <input
              type="text"
              value={form.nombre}
              onChange={(e) => setForm({ ...form, nombre: e.target.value.toUpperCase() })}
              required
              placeholder="Ej: NAVE POLÍGONO SUR"
              className="w-full px-4 py-2.5 bg-zinc-50 border border-zinc-200 rounded-xl text-sm uppercase focus:border-black outline-none"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-bold text-zinc-600 uppercase mb-1.5">
              Dirección
            </label>
            <input
              type="text"
              value={form.direccion || ''}
              onChange={(e) => setForm({ ...form, direccion: e.target.value })}
              className="w-full px-4 py-2.5 bg-zinc-50 border border-zinc-200 rounded-xl text-sm focus:border-black outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-zinc-600 uppercase mb-1.5">
              Población
            </label>
            <input
              type="text"
              value={form.poblacion || ''}
              onChange={(e) => setForm({ ...form, poblacion: e.target.value })}
              className="w-full px-4 py-2.5 bg-zinc-50 border border-zinc-200 rounded-xl text-sm focus:border-black outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-zinc-600 uppercase mb-1.5">
                Código Postal
              </label>
              <input
                type="text"
                value={form.cp || ''}
                onChange={(e) => setForm({ ...form, cp: e.target.value })}
                className="w-full px-4 py-2.5 bg-zinc-50 border border-zinc-200 rounded-xl text-sm focus:border-black outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-zinc-600 uppercase mb-1.5">
                Provincia
              </label>
              <input
                type="text"
                value={form.provincia || ''}
                onChange={(e) => setForm({ ...form, provincia: e.target.value })}
                className="w-full px-4 py-2.5 bg-zinc-50 border border-zinc-200 rounded-xl text-sm focus:border-black outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-zinc-600 uppercase mb-1.5">
              Teléfono
            </label>
            <input
              type="text"
              value={form.telefono || ''}
              onChange={(e) => setForm({ ...form, telefono: e.target.value })}
              className="w-full px-4 py-2.5 bg-zinc-50 border border-zinc-200 rounded-xl text-sm focus:border-black outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-zinc-600 uppercase mb-1.5">
              Persona de Contacto
            </label>
            <input
              type="text"
              value={form.contacto || ''}
              onChange={(e) => setForm({ ...form, contacto: e.target.value })}
              className="w-full px-4 py-2.5 bg-zinc-50 border border-zinc-200 rounded-xl text-sm focus:border-black outline-none"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-bold text-zinc-600 uppercase mb-1.5">
              Correo Electrónico
            </label>
            <input
              type="email"
              value={form.correo || ''}
              onChange={(e) => setForm({ ...form, correo: e.target.value })}
              className="w-full px-4 py-2.5 bg-zinc-50 border border-zinc-200 rounded-xl text-sm focus:border-black outline-none"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-bold text-zinc-600 uppercase mb-1.5">
              Notas / Observaciones
            </label>
            <textarea
              rows={3}
              value={form.notas || ''}
              onChange={(e) => setForm({ ...form, notas: e.target.value })}
              className="w-full px-4 py-2.5 bg-zinc-50 border border-zinc-200 rounded-xl text-sm focus:border-black outline-none resize-y"
            />
          </div>
        </div>

        <div className="flex justify-end gap-3 pt-4 border-t border-zinc-100">
          <button
            type="button"
            onClick={() => {
              setView('list');
              setEditingDocId(null);
            }}
            className="px-5 py-2.5 rounded-xl border border-zinc-200 text-sm font-semibold text-zinc-700 hover:bg-zinc-50 cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={isLoading}
            className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-black hover:bg-zinc-800 text-white text-sm font-bold shadow-md disabled:opacity-50 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {isLoading ? 'Guardando...' : 'Guardar Centro Potencial'}
          </button>
        </div>
      </form>
    </div>
  );
}
