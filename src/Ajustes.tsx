import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Building2, Users, ShieldCheck, FireExtinguisher, Plus, Trash2, ArrowLeft, Image as ImageIcon, X, Loader, Edit, Percent, ClipboardList, ChevronDown, ChevronUp, Sparkles, Upload, RotateCw, RotateCcw, FileCheck, PenTool
} from 'lucide-react';
import { addUserToFirestore, subscribeSistemasCategorias, addSistemaCategoria, deleteSistemaCategoria, updateSistemaCategoria, uploadFile, subscribeImpuestos, saveImpuestoConfig, subscribeTecnicos, saveTecnico, deleteTecnico, subscribeLoaderConfig, saveLoaderConfig, subscribeFirmasConfig, addFirmaConfig, deleteFirmaConfig, type FirmaConfig } from './firebase';
import FormBuilderPlantillas from './FormBuilderPlantillas';
import ReinicioContadores from './ReinicioContadores';
import ConfirmationModal from './ConfirmationModal';

const generateId = () => {
  try {
    return crypto.randomUUID();
  } catch (e) {
    return 'id-' + Math.random().toString(36).substr(2, 9);
  }
};

interface Usuario {
  id: string;
  nombre: string;
  apellidos: string;
  rol: string;
  password?: string;
}

interface SistemaTipo {
  id: string;
  nombre: string;
}

interface SistemaItem {
  id: string;
  nombre: string;
  imagenUrl?: string;
  tipos?: SistemaTipo[];
}

export default function Ajustes() {
  const navigate = useNavigate();
  const [view, setView] = useState<'menu' | 'tecnicos' | 'usuarios' | 'sistemas' | 'impuestos' | 'plantillas' | 'otras_plantillas' | 'loader_image' | 'contadores' | 'firmas'>('menu');

  const [tecnicos, setTecnicos] = useState<{ id: string; nombre: string; apellidos: string; habilitacion?: string; _docId?: string }[]>(() => {
    try {
      const stored = localStorage.getItem('firecheck_db_tecnicos');
      return stored ? JSON.parse(stored) : [];
    } catch { return []; }
  });

  const [nuevoTecnico, setNuevoTecnico] = useState({ nombre: '', apellidos: '', habilitacion: '' });
  const [editTecnicoId, setEditTecnicoId] = useState<string | null>(null);

  const [usuarios, setUsuarios] = useState<Usuario[]>(() => {
    try {
      const stored = localStorage.getItem('firecheck_db_usuarios');
      if (!stored && !localStorage.getItem('firecheck_migration_done')) {
        const initialAdmin: Usuario[] = [{
          id: 'USR-' + generateId().slice(0, 8).toUpperCase(),
          nombre: 'Super',
          apellidos: 'Admin',
          rol: 'super-administrador',
          password: 'admin'
        }];
        localStorage.setItem('firecheck_db_usuarios', JSON.stringify(initialAdmin));
        localStorage.setItem('firecheck_migration_done', 'true');
        return initialAdmin;
      }
      return stored ? JSON.parse(stored) : [];
    } catch { return []; }
  });

  const [nuevoUsuario, setNuevoUsuario] = useState({ nombre: '', apellidos: '', rol: 'visualizador', password: '' });

  // ─── GESTION DE SISTEMAS ──────────────────────────────────────────────
  const [sistemas, setSistemas] = useState<SistemaItem[]>(() => {
    try {
      const stored = localStorage.getItem('firecheck_db_sistemas_categorias');
      if (stored) { // Assuming 'cats' from Firestore now includes imagenUrl
        return JSON.parse(stored).map((s: any) => ({
          ...s, // The s object from localStorage should already contain imagenUrl if saved from Firestore
          imagenUrl: s.imagenUrl || undefined
        }));
      }
      return [];
    } catch { return []; }
  });

  const [isSistemaModalOpen, setIsSistemaModalOpen] = useState(false);
  const [editSistemaId, setEditSistemaId] = useState<string | null>(null);
  const [sistemaNombre, setSistemaNombre] = useState('');
  const [sistemaImagen, setSistemaImagen] = useState<File | null>(null);
  const [sistemaImagenPreview, setSistemaImagenPreview] = useState<string | null>(null);

  // Estados para acordeón y tipos de equipos
  const [expandedSistemaId, setExpandedSistemaId] = useState<string | null>(null);
  const [isTipoModalOpen, setIsTipoModalOpen] = useState(false);
  const [editTipoId, setEditTipoId] = useState<string | null>(null);
  const [tipoNombre, setTipoNombre] = useState('');
  const [activeSistemaForTipo, setActiveSistemaForTipo] = useState<string | null>(null);

  // ─── GESTION DE IMPUESTOS ──────────────────────────────────────────────
  const [impuestosConfig, setImpuestosConfig] = useState({ iva: 21, exento: false });
  const [impuestosStatus, setImpuestosStatus] = useState<'idle' | 'saving' | 'success' | 'error'>('idle');

  // Cargar configuración de impuestos desde Firestore
  useEffect(() => {
    const unsub = subscribeImpuestos((config) => {
      if (config) {
        setImpuestosConfig({ iva: config.iva, exento: config.exento });
        localStorage.setItem('firecheck_impuestos_config', JSON.stringify({ iva: config.iva, exento: config.exento }));
      } else {
        // Si no hay datos en Firestore, usar valores por defecto
        const local = localStorage.getItem('firecheck_impuestos_config');
        if (local) {
          try {
            const parsed = JSON.parse(local);
            setImpuestosConfig({ iva: parsed.iva || 21, exento: parsed.exento || false });
          } catch { /* usar defaults */ }
        }
      }
    });
    return () => unsub();
  }, []);

  const handleIvaChange = async (val: number) => {
    const iva = Math.max(0, Math.min(100, val || 0));
    const newConfig = { iva, exento: false };
    setImpuestosConfig(newConfig);
    setImpuestosStatus('saving');
    try {
      await saveImpuestoConfig(newConfig);
      localStorage.setItem('firecheck_impuestos_config', JSON.stringify(newConfig));
      setImpuestosStatus('success');
      setTimeout(() => setImpuestosStatus('idle'), 2000);
    } catch (e) {
      console.error('Error guardando configuración de IVA:', e);
      setImpuestosStatus('error');
      setTimeout(() => setImpuestosStatus('idle'), 3000);
    }
  };

  // ─── GESTION DE IMAGEN INICIO (LOADER) ──────────────────────────────────
  const [loaderImage, setLoaderImage] = useState<string>(() => {
    try {
      return localStorage.getItem('firecheck_loader_image') || '/loader-racor.png';
    } catch {
      return '/loader-racor.png';
    }
  });
  const [loaderEscala, setLoaderEscala] = useState<number>(() => {
    try {
      const stored = localStorage.getItem('firecheck_loader_escala');
      return stored ? parseInt(stored, 10) : 100;
    } catch {
      return 100;
    }
  });
  const [loaderFile, setLoaderFile] = useState<File | null>(null);
  const [loaderPreview, setLoaderPreview] = useState<string | null>(null);
  const [loaderStatus, setLoaderStatus] = useState<'idle' | 'saving' | 'success' | 'error'>('idle');

  // ─── GESTION DE FIRMAS ──────────────────────────────────────────────────
  const [firmasConfig, setFirmasConfig] = useState<FirmaConfig[]>(() => {
    try {
      const stored = localStorage.getItem('firecheck_db_firmas');
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });
  const [firmaUsuario, setFirmaUsuario] = useState('');
  const [firmaFile, setFirmaFile] = useState<File | null>(null);
  const [firmaPreview, setFirmaPreview] = useState<string | null>(null);
  const [firmaStatus, setFirmaStatus] = useState<'idle' | 'saving' | 'success' | 'error'>('idle');

  useEffect(() => {
    const unsub = subscribeFirmasConfig((list) => {
      setFirmasConfig(list);
      try {
        localStorage.setItem('firecheck_db_firmas', JSON.stringify(list));
      } catch { /* ignore */ }
    });
    return () => unsub();
  }, []);

  const handleFirmaFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFirmaFile(file);
    const reader = new FileReader();
    reader.onloadend = () => {
      setFirmaPreview(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleSaveFirma = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firmaUsuario.trim() || !firmaFile) return;
    setFirmaStatus('saving');
    try {
      const url = await uploadFile(firmaFile, `firmas/${Date.now()}_${firmaFile.name}`);
      await addFirmaConfig({
        usuario: firmaUsuario.trim(),
        firmaUrl: url,
        createdAt: new Date().toISOString()
      });
      setFirmaUsuario('');
      setFirmaFile(null);
      setFirmaPreview(null);
      setFirmaStatus('success');
      setTimeout(() => setFirmaStatus('idle'), 2500);
    } catch (err) {
      console.error('Error al guardar firma:', err);
      setFirmaStatus('error');
      setTimeout(() => setFirmaStatus('idle'), 3000);
    }
  };

  const handleDeleteFirma = async (firma: FirmaConfig) => {
    try {
      await deleteFirmaConfig(firma._docId || firma.id);
    } catch (err) {
      console.error('Error al eliminar firma:', err);
    }
  };
  const [loaderEnabled, setLoaderEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem('firecheck_loader_enabled') !== 'false';
    } catch {
      return true;
    }
  });

  // Fondo pantalla de acceso (Control Horario / Entrar al Sistema / Login)
  const [loginBgImage, setLoginBgImage] = useState<string>(() => {
    try {
      return localStorage.getItem('firecheck_login_bg') || '/bg-login.jpg';
    } catch {
      return '/bg-login.jpg';
    }
  });
  const [loginBgFile, setLoginBgFile] = useState<File | null>(null);
  const [loginBgPreview, setLoginBgPreview] = useState<string | null>(null);
  const [loginBgStatus, setLoginBgStatus] = useState<'idle' | 'saving' | 'success' | 'error'>('idle');
  const [loginBgEnabled, setLoginBgEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem('firecheck_login_bg_enabled') !== 'false';
    } catch {
      return true;
    }
  });

  // Fondo animado de entrada al sistema (Loader)
  const [loaderBgImage, setLoaderBgImage] = useState<string>(() => {
    try {
      return localStorage.getItem('firecheck_loader_bg') || '/real_smoke_bg.png';
    } catch {
      return '/real_smoke_bg.png';
    }
  });
  const [loaderBgFile, setLoaderBgFile] = useState<File | null>(null);
  const [loaderBgPreview, setLoaderBgPreview] = useState<string | null>(null);
  const [loaderBgStatus, setLoaderBgStatus] = useState<'idle' | 'saving' | 'success' | 'error'>('idle');
  const [loaderBgEnabled, setLoaderBgEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem('firecheck_loader_bg_enabled') !== 'false';
    } catch {
      return true;
    }
  });

  useEffect(() => {
    const unsub = subscribeLoaderConfig((config) => {
      if (config?.imagenUrl) {
        setLoaderImage(config.imagenUrl);
        localStorage.setItem('firecheck_loader_image', config.imagenUrl);
      }
      if (typeof config?.escala === 'number') {
        setLoaderEscala(config.escala);
        localStorage.setItem('firecheck_loader_escala', String(config.escala));
      }
      if (config?.fondoLoginUrl) {
        setLoginBgImage(config.fondoLoginUrl);
        localStorage.setItem('firecheck_login_bg', config.fondoLoginUrl);
      }
      if (config?.fondoLoaderUrl) {
        setLoaderBgImage(config.fondoLoaderUrl);
        localStorage.setItem('firecheck_loader_bg', config.fondoLoaderUrl);
      }
      if (typeof config?.loaderEnabled === 'boolean') {
        setLoaderEnabled(config.loaderEnabled);
        localStorage.setItem('firecheck_loader_enabled', String(config.loaderEnabled));
      }
      if (typeof config?.fondoLoginEnabled === 'boolean') {
        setLoginBgEnabled(config.fondoLoginEnabled);
        localStorage.setItem('firecheck_login_bg_enabled', String(config.fondoLoginEnabled));
      }
      if (typeof config?.fondoLoaderEnabled === 'boolean') {
        setLoaderBgEnabled(config.fondoLoaderEnabled);
        localStorage.setItem('firecheck_loader_bg_enabled', String(config.fondoLoaderEnabled));
      }
    });
    return () => unsub();
  }, []);

  const handleToggleInicioActivo = async (tipo: 'logo' | 'login' | 'loader') => {
    const nextVal = tipo === 'logo' ? !loaderEnabled : tipo === 'login' ? !loginBgEnabled : !loaderBgEnabled;
    if (tipo === 'logo') {
      setLoaderEnabled(nextVal);
      localStorage.setItem('firecheck_loader_enabled', String(nextVal));
      await saveLoaderConfig({ loaderEnabled: nextVal }).catch(() => {});
    } else if (tipo === 'login') {
      setLoginBgEnabled(nextVal);
      localStorage.setItem('firecheck_login_bg_enabled', String(nextVal));
      await saveLoaderConfig({ fondoLoginEnabled: nextVal }).catch(() => {});
    } else {
      setLoaderBgEnabled(nextVal);
      localStorage.setItem('firecheck_loader_bg_enabled', String(nextVal));
      await saveLoaderConfig({ fondoLoaderEnabled: nextVal }).catch(() => {});
    }
  };

  const handleLoaderFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoaderFile(file);
    const reader = new FileReader();
    reader.onloadend = () => {
      setLoaderPreview(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleSaveLoaderImage = async () => {
    setLoaderStatus('saving');
    try {
      let finalUrl = loaderPreview || loaderImage;
      if (loaderFile) {
        const path = `configuracion_inicio/loader_${Date.now()}`;
        finalUrl = await uploadFile(loaderFile, path);
      }
      await saveLoaderConfig({ imagenUrl: finalUrl, escala: loaderEscala });
      setLoaderImage(finalUrl);
      localStorage.setItem('firecheck_loader_image', finalUrl);
      localStorage.setItem('firecheck_loader_escala', String(loaderEscala));
      setLoaderFile(null);
      setLoaderPreview(null);
      setLoaderStatus('success');
      setTimeout(() => setLoaderStatus('idle'), 2500);
    } catch (err) {
      console.error('Error al guardar imagen de inicio:', err);
      setLoaderStatus('error');
      setTimeout(() => setLoaderStatus('idle'), 3000);
    }
  };

  const handleResetLoaderImage = async () => {
    setLoaderStatus('saving');
    try {
      const defaultUrl = '/loader-racor.png';
      await saveLoaderConfig({ imagenUrl: defaultUrl, escala: 100 });
      setLoaderImage(defaultUrl);
      setLoaderEscala(100);
      localStorage.setItem('firecheck_loader_image', defaultUrl);
      localStorage.setItem('firecheck_loader_escala', '100');
      setLoaderFile(null);
      setLoaderPreview(null);
      setLoaderStatus('success');
      setTimeout(() => setLoaderStatus('idle'), 2500);
    } catch (err) {
      console.error('Error al restablecer imagen:', err);
      setLoaderStatus('error');
      setTimeout(() => setLoaderStatus('idle'), 3000);
    }
  };

  const handleBgFileChange = (
    e: React.ChangeEvent<HTMLInputElement>,
    setFile: (f: File | null) => void,
    setPreview: (p: string | null) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFile(file);
    const reader = new FileReader();
    reader.onloadend = () => {
      setPreview(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleSaveFondoInicio = async (tipo: 'login' | 'loader') => {
    const isLogin = tipo === 'login';
    const setStatus = isLogin ? setLoginBgStatus : setLoaderBgStatus;
    const file = isLogin ? loginBgFile : loaderBgFile;
    const preview = isLogin ? loginBgPreview : loaderBgPreview;
    const current = isLogin ? loginBgImage : loaderBgImage;
    const storageKey = isLogin ? 'firecheck_login_bg' : 'firecheck_loader_bg';

    setStatus('saving');
    try {
      let finalUrl = preview || current;
      if (file) {
        const path = `configuracion_inicio/bg_${tipo}_${Date.now()}`;
        finalUrl = await uploadFile(file, path);
      }
      await saveLoaderConfig(isLogin ? { fondoLoginUrl: finalUrl } : { fondoLoaderUrl: finalUrl });
      if (isLogin) {
        setLoginBgImage(finalUrl);
        setLoginBgFile(null);
        setLoginBgPreview(null);
      } else {
        setLoaderBgImage(finalUrl);
        setLoaderBgFile(null);
        setLoaderBgPreview(null);
      }
      localStorage.setItem(storageKey, finalUrl);
      setStatus('success');
      setTimeout(() => setStatus('idle'), 2500);
    } catch (err) {
      console.error(`Error al guardar fondo ${tipo}:`, err);
      setStatus('error');
      setTimeout(() => setStatus('idle'), 3000);
    }
  };

  const handleResetFondoInicio = async (tipo: 'login' | 'loader') => {
    const isLogin = tipo === 'login';
    const setStatus = isLogin ? setLoginBgStatus : setLoaderBgStatus;
    const defaultUrl = isLogin ? '/bg-login.jpg' : '/real_smoke_bg.png';
    const storageKey = isLogin ? 'firecheck_login_bg' : 'firecheck_loader_bg';

    setStatus('saving');
    try {
      await saveLoaderConfig(isLogin ? { fondoLoginUrl: defaultUrl } : { fondoLoaderUrl: defaultUrl });
      if (isLogin) {
        setLoginBgImage(defaultUrl);
        setLoginBgFile(null);
        setLoginBgPreview(null);
      } else {
        setLoaderBgImage(defaultUrl);
        setLoaderBgFile(null);
        setLoaderBgPreview(null);
      }
      localStorage.setItem(storageKey, defaultUrl);
      setStatus('success');
      setTimeout(() => setStatus('idle'), 2500);
    } catch (err) {
      console.error(`Error al restablecer fondo ${tipo}:`, err);
      setStatus('error');
      setTimeout(() => setStatus('idle'), 3000);
    }
  };
  useEffect(() => {
    const unsub = subscribeSistemasCategorias((cats) => {
      if (cats.length > 0) { // Assuming 'cats' from Firestore now includes imagenUrl
        // No need to merge with a separate imagenesMap, as imagenUrl should be directly in cats
        setSistemas(cats); 
        localStorage.setItem('firecheck_db_sistemas_categorias', JSON.stringify(cats));
      }
    });
    return () => unsub();
  }, []);

  // Cargar técnicos desde Firestore en tiempo real
  useEffect(() => {
    const unsub = subscribeTecnicos((items) => {
      setTecnicos(items);
      localStorage.setItem('firecheck_db_tecnicos', JSON.stringify(items));
    });
    return () => unsub();
  }, []);

  const handleAddSistema = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sistemaNombre.trim()) return;

    const newCatId = editSistemaId || crypto.randomUUID();
    const newCatNombre = sistemaNombre.toUpperCase();

    try {
      // Subir imagen si se ha seleccionado (primero, para obtener la URL)
      let imagenUrl: string | undefined = undefined;
      if (sistemaImagen) {
        try {
          const path = `sistemas_imagenes/${newCatId}_${Date.now()}`;
          imagenUrl = await uploadFile(sistemaImagen, path);
        } catch (err) {
          console.warn('Error al subir imagen:', err);
        }
      }

      // Guardar en Firestore con la imagenUrl (se sincronizará en tiempo real)
      await addSistemaCategoria({ 
        id: newCatId, 
        nombre: newCatNombre,
        imagenUrl: imagenUrl
      });

      setIsSistemaModalOpen(false);
      setSistemaNombre('');
      setSistemaImagen(null);
      setSistemaImagenPreview(null);
      setEditSistemaId(null);
    } catch (error) {
      alert('Error al guardar el sistema en Firebase.');
    }
  };

  const handleEditSistema = (sist: SistemaItem) => {
    setEditSistemaId(sist.id);
    setSistemaNombre(sist.nombre);
    setSistemaImagenPreview(sist.imagenUrl || null);
    setSistemaImagen(null);
    setIsSistemaModalOpen(true);
  };

  const handleDeleteSistema = (id: string) => {
    setItemToDelete({ type: 'sistema', id });
    setIsConfirmModalOpen(true);
  };

  const confirmDeleteSistema = async () => {
    if (!itemToDelete || itemToDelete.type !== 'sistema') return;
    setIsConfirmModalOpen(false);
    try {
      await deleteSistemaCategoria(itemToDelete.id);
      const updated = sistemas.filter(s => s.id !== itemToDelete.id);
      setSistemas(updated);
      // The updated 'sistemas' (which are SistemaItem) contain imagenUrl.
      // When saving to localStorage, we save the 'cats' from Firestore, which should also contain imagenUrl.
      localStorage.setItem('firecheck_db_sistemas_categorias', JSON.stringify(updated)); 
    } catch (error) {
      alert('Error al eliminar el sistema de Firebase.');
    }
    setItemToDelete(null);
  };

  const handleSistemaImagenChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSistemaImagen(file);
    const reader = new FileReader();
    reader.onloadend = () => {
      setSistemaImagenPreview(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  // --- LOGICA PARA TIPOS DE EQUIPOS ---
  const toggleExpandedSistema = (id: string) => {
    setExpandedSistemaId(prev => (prev === id ? null : id));
  };

  const handleSaveTipo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tipoNombre.trim() || !activeSistemaForTipo) return;

    const sistemaActual = sistemas.find(s => s.id === activeSistemaForTipo);
    if (!sistemaActual) return;

    let updatedTipos = sistemaActual.tipos ? [...sistemaActual.tipos] : [];
    
    if (editTipoId) {
      updatedTipos = updatedTipos.map(t => t.id === editTipoId ? { ...t, nombre: tipoNombre.trim() } : t);
    } else {
      updatedTipos.push({ id: generateId(), nombre: tipoNombre.trim() });
    }

    try {
      await updateSistemaCategoria(activeSistemaForTipo, { tipos: updatedTipos } as any);
      setSistemas(sistemas.map(s => s.id === activeSistemaForTipo ? { ...s, tipos: updatedTipos } : s));
      setIsTipoModalOpen(false);
      setTipoNombre('');
      setEditTipoId(null);
    } catch (err) {
      console.error('Error guardando tipo:', err);
      alert('Error guardando el tipo de equipo.');
    }
  };

  const handleEditTipo = (sistId: string, tipo: SistemaTipo) => {
    setActiveSistemaForTipo(sistId);
    setEditTipoId(tipo.id);
    setTipoNombre(tipo.nombre);
    setIsTipoModalOpen(true);
  };

  const handleDeleteTipo = async (sistId: string, tipoId: string) => {
    if (!window.confirm('¿Seguro que quieres eliminar este tipo de equipo?')) return;
    const sistemaActual = sistemas.find(s => s.id === sistId);
    if (!sistemaActual) return;

    const updatedTipos = (sistemaActual.tipos || []).filter(t => t.id !== tipoId);
    try {
      await updateSistemaCategoria(sistId, { tipos: updatedTipos } as any);
      setSistemas(sistemas.map(s => s.id === sistId ? { ...s, tipos: updatedTipos } : s));
    } catch (err) {
      console.error('Error borrando tipo:', err);
      alert('Error eliminando el tipo de equipo.');
    }
  };
  // ------------------------------------

  // ─── GESTION DE PLANTILLAS ────────────────────────────────────────────
  // (gestionada por el componente FormBuilderPlantillas)

  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<{ type: 'tecnico' | 'usuario' | 'sistema'; id: string } | null>(null);

  const handleAddTecnico = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nuevoTecnico.nombre.trim() || !nuevoTecnico.apellidos.trim()) return;
    try {
      const tecExistente = editTecnicoId ? tecnicos.find(t => t.id === editTecnicoId) : null;
      const newTec = {
        id: editTecnicoId || generateId(),
        _docId: tecExistente?._docId,
        nombre: nuevoTecnico.nombre.trim(),
        apellidos: nuevoTecnico.apellidos.trim(),
        habilitacion: nuevoTecnico.habilitacion.trim()
      };
      await saveTecnico(newTec as any);
      setNuevoTecnico({ nombre: '', apellidos: '', habilitacion: '' });
      setEditTecnicoId(null);
    } catch (err) {
      console.error('Error guardando técnico:', err);
      alert('Error al guardar el técnico.');
    }
  };

  const handleEditTecnico = (tec: any) => {
    setEditTecnicoId(tec.id);
    setNuevoTecnico({
      nombre: tec.nombre,
      apellidos: tec.apellidos,
      habilitacion: tec.habilitacion || ''
    });
  };

  const handleCancelEditTecnico = () => {
    setEditTecnicoId(null);
    setNuevoTecnico({ nombre: '', apellidos: '', habilitacion: '' });
  };

  const handleDeleteTecnico = (id: string) => {
    setItemToDelete({ type: 'tecnico', id });
    setIsConfirmModalOpen(true);
  };

  const confirmDeleteTecnico = async () => {
    if (!itemToDelete || itemToDelete.type !== 'tecnico') return;
    setIsConfirmModalOpen(false);
    const tec = tecnicos.find(t => t.id === itemToDelete.id);
    const docId = tec?._docId || itemToDelete.id;
    try {
      await deleteTecnico(docId);
    } catch (err) {
      console.error('Error eliminando técnico:', err);
      alert('Error al eliminar el técnico.');
    }
    setItemToDelete(null);
  };

  const handleResetUsuarios = () => {
    if (!confirm('Estas seguro de que quieres eliminar TODOS los usuarios?')) return;
    setUsuarios([]);
    localStorage.setItem('firecheck_db_usuarios', JSON.stringify([]));
  };

  const handleSyncTecnicos = () => {
    const updated = [...usuarios];
    let hasChanges = false;
    tecnicos.forEach(t => {
      if (!updated.some(u => u.nombre === t.nombre && u.apellidos === t.apellidos)) {
        updated.push({ ...t, rol: 'visualizador', password: '' });
        hasChanges = true;
      }
    });
    if (hasChanges) {
      setUsuarios(updated);
      localStorage.setItem('firecheck_db_usuarios', JSON.stringify(updated));
    }
  };

  const handleAddUsuario = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nuevoUsuario.nombre.trim() || !nuevoUsuario.apellidos.trim()) return;
    const userData = {
      nombre: nuevoUsuario.nombre.trim(),
      apellidos: nuevoUsuario.apellidos.trim(),
      rol: nuevoUsuario.rol,
      password: nuevoUsuario.password.trim()
    };
    try {
      const savedUser = await addUserToFirestore(userData);
      const localUser: Usuario = {
        id: savedUser.id,
        nombre: savedUser.nombre,
        apellidos: savedUser.apellidos,
        rol: savedUser.rol,
        password: userData.password
      };
      const updated = [...usuarios, localUser];
      setUsuarios(updated);
      localStorage.setItem('firecheck_db_usuarios', JSON.stringify(updated));
      alert(`Usuario "${userData.nombre}" creado correctamente en Firestore`);
    } catch (err) {
      console.error('Error guardando usuario en Firestore:', err);
      alert('Error al crear el usuario en Firestore. Comprueba tu conexion.');
      return;
    }
    setNuevoUsuario({ nombre: '', apellidos: '', rol: 'visualizador', password: '' });
  };

  const handleDeleteUsuario = (id: string) => {
    setItemToDelete({ type: 'usuario', id });
    setIsConfirmModalOpen(true);
  };

  const confirmDeleteUsuario = () => {
    if (!itemToDelete || itemToDelete.type !== 'usuario') return;
    setIsConfirmModalOpen(false);
    const updated = usuarios.filter(u => u.id !== itemToDelete.id);
    setUsuarios(updated);
    localStorage.setItem('firecheck_db_usuarios', JSON.stringify(updated));
    setItemToDelete(null);
  };

  const handleUpdateRol = (id: string, newRol: string) => {
    const updated = usuarios.map(u => u.id === id ? { ...u, rol: newRol } : u);
    setUsuarios(updated);
    localStorage.setItem('firecheck_db_usuarios', JSON.stringify(updated));
  };
  return (
    <div className="min-h-screen bg-[#F8FAFC] px-8 py-6">
      {/* Header */}
      <div className="mb-6 text-center sm:text-left flex flex-col items-center sm:items-start">
        {view !== 'menu' ? (
          <button 
            onClick={() => setView('menu')} 
            className="flex items-center gap-1.5 text-xs font-semibold text-zinc-500 hover:text-zinc-900 mb-3 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Volver al menú
          </button>
        ) : (
          <button 
            onClick={() => navigate('/')} 
            className="flex items-center gap-1.5 text-xs font-semibold text-zinc-500 hover:text-zinc-900 mb-3 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Volver al panel
          </button>
        )}
        <h1 className="text-2xl font-black text-zinc-950 tracking-tight">
          {view === 'menu' ? 'Configuración de Salamandra' : view === 'tecnicos' ? 'Gestión de Técnicos' : view === 'usuarios' ? 'Gestión de Usuarios' : view === 'sistemas' ? 'Gestión de Sistemas' : view === 'plantillas' ? 'Plantillas de sistemas' : view === 'otras_plantillas' ? 'Otras plantillas' : view === 'loader_image' ? 'Cambio de imagen inicio' : view === 'contadores' ? 'Reinicio de Contadores' : view === 'firmas' ? 'Configuración de firmas' : 'Tipos de Impuestos'}
        </h1>
        <p className="text-xs font-semibold text-zinc-500 mt-1">
          {view === 'menu' 
            ? 'Administración de técnicos, usuarios, sistemas, plantillas de sistemas, otras plantillas, imagen de inicio, contadores e impuestos de Salamandra.' 
            : view === 'tecnicos' 
            ? 'Listado, edición y alta de operarios técnicos asignables.' 
            : view === 'usuarios' 
            ? 'Gestión de credenciales, roles y permisos de acceso al sistema.' 
            : view === 'sistemas' 
            ? 'Configuración de familias, sistemas contra incendios y checklist asociados.' 
            : view === 'plantillas' 
            ? 'Configuración avanzada de las plantillas de sistemas y checklist de equipos.' 
            : view === 'otras_plantillas'
            ? 'Gestión de plantillas para vehículos, taller y otras áreas operativas.' 
            : view === 'loader_image'
            ? 'Personaliza la imagen o logo que gira durante la pantalla de carga inicial.'
            : view === 'contadores'
            ? 'Configura fechas de corte, prefijos y numeración anual para facturas, albaranes, pedidos, certificados y otros documentos.'
            : view === 'firmas'
            ? 'Asocia imágenes de firma a usuarios para reutilizarlas en certificados y documentos.'
            : 'Gestión de los tipos de IVA e impuestos vigentes.'}
        </p>
      </div>

      <div className={view === 'plantillas' || view === 'otras_plantillas' || view === 'contadores' ? 'w-full' : view === 'menu' ? 'max-w-5xl' : 'max-w-2xl'}>
        {view === 'menu' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            <button
              onClick={() => navigate('/configuracion-datos')}
              className="w-full flex flex-col items-center justify-center text-center p-6 min-h-[220px] rounded-3xl border border-zinc-200 bg-white hover:border-red-250 hover:bg-red-50/30 transition-all group cursor-pointer shadow-sm hover:shadow-md active:scale-95"
            >
              <div className="w-16 h-16 bg-red-100 text-red-650 rounded-2xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform shadow-sm">
                <Building2 className="w-7 h-7" />
              </div>
              <div>
                <p className="font-extrabold text-zinc-900 text-base">Gestion de empresa</p>
                <p className="text-xs text-zinc-500 mt-1.5 max-w-[200px] leading-relaxed">Datos fiscales, RASIC, logo y firmas.</p>
              </div>
            </button>

            <button
              onClick={() => setView('tecnicos')}
              className="w-full flex flex-col items-center justify-center text-center p-6 min-h-[220px] rounded-3xl border border-zinc-200 bg-white hover:border-emerald-250 hover:bg-emerald-50/30 transition-all group cursor-pointer shadow-sm hover:shadow-md active:scale-95"
            >
              <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-2xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform shadow-sm">
                <Users className="w-7 h-7" />
              </div>
              <div>
                <p className="font-extrabold text-zinc-900 text-base">Gestion tecnicos</p>
                <p className="text-xs text-zinc-500 mt-1.5 max-w-[200px] leading-relaxed">Alta de operarios y tecnicos.</p>
              </div>
            </button>

            <button
              onClick={() => setView('usuarios')}
              className="w-full flex flex-col items-center justify-center text-center p-6 min-h-[220px] rounded-3xl border border-zinc-200 bg-white hover:border-indigo-250 hover:bg-indigo-50/30 transition-all group cursor-pointer shadow-sm hover:shadow-md active:scale-95"
            >
              <div className="w-16 h-16 bg-indigo-100 text-indigo-600 rounded-2xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform shadow-sm">
                <ShieldCheck className="w-7 h-7" />
              </div>
              <div>
                <p className="font-extrabold text-zinc-900 text-base">Gestion de usuarios</p>
                <p className="text-xs text-zinc-500 mt-1.5 max-w-[200px] leading-relaxed">Asignar roles y permisos del sistema.</p>
              </div>
            </button>

            <button
              onClick={() => setView('sistemas')}
              className="w-full flex flex-col items-center justify-center text-center p-6 min-h-[220px] rounded-3xl border border-zinc-200 bg-white hover:border-fuchsia-250 hover:bg-fuchsia-50/30 transition-all group cursor-pointer shadow-sm hover:shadow-md active:scale-95"
            >
              <div className="w-16 h-16 bg-fuchsia-100 text-fuchsia-600 rounded-2xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform shadow-sm">
                <FireExtinguisher className="w-7 h-7" />
              </div>
              <div>
                <p className="font-extrabold text-zinc-900 text-base">Gestion de sistemas</p>
                <p className="text-xs text-zinc-500 mt-1.5 max-w-[200px] leading-relaxed">Gestion de sistemas contra incendios.</p>
              </div>
            </button>

            <button
              onClick={() => setView('impuestos')}
              className="w-full flex flex-col items-center justify-center text-center p-6 min-h-[220px] rounded-3xl border border-zinc-200 bg-white hover:border-amber-250 hover:bg-amber-50/30 transition-all group cursor-pointer shadow-sm hover:shadow-md active:scale-95"
            >
              <div className="w-16 h-16 bg-amber-100 text-amber-600 rounded-2xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform shadow-sm">
                <Percent className="w-7 h-7" />
              </div>
              <div>
                <p className="font-extrabold text-zinc-900 text-base">Impuestos</p>
                <p className="text-xs text-zinc-500 mt-1.5 max-w-[200px] leading-relaxed">Configuración del IVA y tipos impositivos.</p>
              </div>
            </button>

            <button
              onClick={() => setView('plantillas')}
              className="w-full flex flex-col items-center justify-center text-center p-6 min-h-[220px] rounded-3xl border border-zinc-200 bg-white hover:border-teal-250 hover:bg-teal-50/30 transition-all group cursor-pointer shadow-sm hover:shadow-md active:scale-95"
            >
              <div className="w-16 h-16 bg-teal-100 text-teal-600 rounded-2xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform shadow-sm">
                <ClipboardList className="w-7 h-7" />
              </div>
              <div>
                <p className="font-extrabold text-zinc-900 text-base">Plantillas de sistemas</p>
                <p className="text-xs text-zinc-500 mt-1.5 max-w-[200px] leading-relaxed">Gestión de plantillas de sistemas y checklists.</p>
              </div>
            </button>

            <button
              onClick={() => setView('otras_plantillas')}
              className="w-full flex flex-col items-center justify-center text-center p-6 min-h-[220px] rounded-3xl border border-zinc-200 bg-white hover:border-cyan-250 hover:bg-cyan-50/30 transition-all group cursor-pointer shadow-sm hover:shadow-md active:scale-95"
            >
              <div className="w-16 h-16 bg-cyan-100 text-cyan-600 rounded-2xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform shadow-sm">
                <FileCheck className="w-7 h-7" />
              </div>
              <div>
                <p className="font-extrabold text-zinc-900 text-base">Otras plantillas</p>
                <p className="text-xs text-zinc-500 mt-1.5 max-w-[200px] leading-relaxed">Plantillas para vehículos y otros temas.</p>
              </div>
            </button>

            <button
              onClick={() => setView('loader_image')}
              className="w-full flex flex-col items-center justify-center text-center p-6 min-h-[220px] rounded-3xl border border-zinc-200 bg-white hover:border-rose-250 hover:bg-rose-50/30 transition-all group cursor-pointer shadow-sm hover:shadow-md active:scale-95"
            >
              <div className="w-16 h-16 bg-rose-100 text-rose-600 rounded-2xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform shadow-sm">
                <RotateCw className="w-7 h-7" />
              </div>
              <div>
                <p className="font-extrabold text-zinc-900 text-base">Cambio de imagen inicio</p>
                <p className="text-xs text-zinc-500 mt-1.5 max-w-[200px] leading-relaxed">Cargar imagen giratoria para la pantalla de inicio.</p>
              </div>
            </button>

            <button
              onClick={() => setView('contadores')}
              className="w-full flex flex-col items-center justify-center text-center p-6 min-h-[220px] rounded-3xl border border-zinc-200 bg-white hover:border-violet-250 hover:bg-violet-50/30 transition-all group cursor-pointer shadow-sm hover:shadow-md active:scale-95"
            >
              <div className="w-16 h-16 bg-violet-100 text-violet-600 rounded-2xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform shadow-sm">
                <RotateCcw className="w-7 h-7" />
              </div>
              <div>
                <p className="font-extrabold text-zinc-900 text-base">Reinicio de contadores</p>
                <p className="text-xs text-zinc-500 mt-1.5 max-w-[200px] leading-relaxed">Reiniciar numeración de facturas, albaranes, pedidos y certificados.</p>
              </div>
            </button>

            <button
              onClick={() => setView('firmas')}
              className="w-full flex flex-col items-center justify-center text-center p-6 min-h-[220px] rounded-3xl border border-zinc-200 bg-white hover:border-sky-250 hover:bg-sky-50/30 transition-all group cursor-pointer shadow-sm hover:shadow-md active:scale-95"
            >
              <div className="w-16 h-16 bg-sky-100 text-sky-600 rounded-2xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform shadow-sm">
                <PenTool className="w-7 h-7" />
              </div>
              <div>
                <p className="font-extrabold text-zinc-900 text-base">Configuración de firmas</p>
                <p className="text-xs text-zinc-500 mt-1.5 max-w-[200px] leading-relaxed">Guardar imágenes de firma asociadas a usuarios para certificados.</p>
              </div>
            </button>
          </div>
        )}

        {view === 'tecnicos' && (
          <section className="space-y-6">
            <form onSubmit={handleAddTecnico} className="bg-white rounded-3xl border border-zinc-200 p-4 flex flex-col gap-3">
              <p className="text-xs font-bold text-zinc-400 uppercase tracking-wider">
                {editTecnicoId ? 'Editar Técnico' : 'Nuevo Tecnico'}
              </p>
              <input
                type="text" required placeholder="Nombre"
                value={nuevoTecnico.nombre}
                onChange={e => setNuevoTecnico({ ...nuevoTecnico, nombre: e.target.value })}
                className="w-full px-4 py-2.5 border border-zinc-200 rounded-xl text-sm outline-none focus:border-red-500 focus:ring-2 focus:ring-red-500/10"
              />
              <input
                type="text" required placeholder="Apellidos"
                value={nuevoTecnico.apellidos}
                onChange={e => setNuevoTecnico({ ...nuevoTecnico, apellidos: e.target.value })}
                className="w-full px-4 py-2.5 border border-zinc-200 rounded-xl text-sm outline-none focus:border-red-500 focus:ring-2 focus:ring-red-500/10"
              />
              <input
                type="text" placeholder="Nº Habilitación (opcional)"
                value={nuevoTecnico.habilitacion}
                onChange={e => setNuevoTecnico({ ...nuevoTecnico, habilitacion: e.target.value })}
                className="w-full px-4 py-2.5 border border-zinc-200 rounded-xl text-sm outline-none focus:border-red-500 focus:ring-2 focus:ring-red-500/10"
              />
              <div className="flex gap-2">
                <button type="submit" className="bg-red-600 hover:bg-red-700 text-white px-4 py-2.5 rounded-xl flex items-center justify-center gap-2 transition-all font-bold shadow-md shadow-red-500/10 hover:shadow-lg hover:shadow-red-500/20 active:scale-95 cursor-pointer flex-1">
                  {editTecnicoId ? (
                    <>
                      <Edit className="w-4 h-4" /> Guardar Cambios
                    </>
                  ) : (
                    <>
                      <Plus className="w-4 h-4" /> Anadir Tecnico
                    </>
                  )}
                </button>
                {editTecnicoId && (
                  <button 
                    type="button" 
                    onClick={handleCancelEditTecnico} 
                    className="border border-zinc-200 hover:bg-zinc-50 text-zinc-700 px-4 py-2.5 rounded-xl flex items-center justify-center gap-2 transition-colors font-medium"
                  >
                    Cancelar
                  </button>
                )}
              </div>
            </form>

            <div className="bg-white border border-zinc-200 rounded-3xl overflow-hidden">
              <p className="px-4 py-3 text-xs font-bold text-zinc-400 uppercase tracking-wider border-b border-zinc-100">
                Tecnicos registrados ({tecnicos.length})
              </p>
              {tecnicos.length === 0 ? (
                <div className="p-8 text-center text-zinc-400 text-sm">No hay tecnicos registrados.</div>
              ) : (
                <ul className="divide-y divide-zinc-100">
                  {tecnicos.map(t => (
                    <li key={t.id} className="p-4 flex items-center justify-between hover:bg-zinc-50 transition-colors">
                      <div className="flex flex-col">
                        <span className="font-medium text-zinc-900 text-sm">{t.nombre} {t.apellidos}</span>
                        {t.habilitacion && (
                          <span className="text-xs text-zinc-400 font-semibold mt-0.5">Habilitación nº: {t.habilitacion}</span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <button onClick={() => handleEditTecnico(t)} className="p-1.5 text-red-650 hover:text-blue-800 hover:bg-red-50 rounded-xl">
                          <Edit className="w-4 h-4" />
                        </button>
                        <button onClick={() => handleDeleteTecnico(t.id)} className="p-1.5 text-red-600 hover:text-red-800 hover:bg-red-50 rounded-xl">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        )}

        {view === 'usuarios' && (
          <section className="space-y-6">
            <form onSubmit={handleAddUsuario} className="bg-white rounded-3xl border border-zinc-200 p-4 flex flex-col gap-3">
              <div className="flex justify-between items-center">
                <p className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Nuevo Usuario</p>
                <div className="flex gap-3">
                  <button type="button" onClick={handleSyncTecnicos} className="text-[10px] text-indigo-600 hover:underline font-bold uppercase">Vincular Tecnicos</button>
                  <button type="button" onClick={handleResetUsuarios} className="text-[10px] text-red-500 hover:underline font-bold uppercase">Borrar Todo</button>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text" required placeholder="Nombre"
                  value={nuevoUsuario.nombre}
                  onChange={e => setNuevoUsuario({ ...nuevoUsuario, nombre: e.target.value })}
                  className="w-full px-4 py-2.5 border border-zinc-200 rounded-xl text-sm outline-none focus:border-red-500 focus:ring-2 focus:ring-red-500/10"
                />
                <input
                  type="text" required placeholder="Apellidos"
                  value={nuevoUsuario.apellidos}
                  onChange={e => setNuevoUsuario({ ...nuevoUsuario, apellidos: e.target.value })}
                  className="w-full px-4 py-2.5 border border-zinc-200 rounded-xl text-sm outline-none focus:border-red-500 focus:ring-2 focus:ring-red-500/10"
                />
              </div>
              <input
                type="text" required placeholder="Contrasena"
                value={nuevoUsuario.password}
                onChange={e => setNuevoUsuario({ ...nuevoUsuario, password: e.target.value })}
                className="w-full px-4 py-2.5 border border-zinc-200 rounded-xl text-sm outline-none focus:border-red-500 focus:ring-2 focus:ring-red-500/10"
              />
              <select
                value={nuevoUsuario.rol}
                onChange={e => setNuevoUsuario({ ...nuevoUsuario, rol: e.target.value })}
                className="w-full px-4 py-2.5 border border-zinc-200 rounded-xl text-sm outline-none focus:border-red-500 focus:ring-2 focus:ring-red-500/10 bg-white"
              >
                <option value="super-administrador">Super Administrador</option>
                <option value="administrador">Administrador</option>
                <option value="editor">Editor</option>
                <option value="visualizador">Visualizador</option>
                <option value="tecnico">Técnico</option>
              </select>
              <button type="submit" className="bg-red-600 hover:bg-red-700 text-white px-4 py-2.5 rounded-xl flex items-center justify-center gap-2 transition-all font-bold shadow-md shadow-red-500/10 hover:shadow-lg hover:shadow-red-500/20 active:scale-95 cursor-pointer">
                <Plus className="w-4 h-4" /> Anadir Usuario
              </button>
            </form>

            <div className="bg-white border border-zinc-200 rounded-3xl overflow-hidden">
              <p className="px-4 py-3 text-xs font-bold text-zinc-400 uppercase tracking-wider border-b border-zinc-100">
                Usuarios registrados ({usuarios.length})
              </p>
              {usuarios.length === 0 ? (
                <div className="p-8 text-center text-zinc-400 text-sm">No hay usuarios.</div>
              ) : (
                <ul className="divide-y divide-zinc-100">
                  {usuarios.map(u => (
                    <li key={u.id} className="p-4 flex flex-col gap-2 hover:bg-zinc-50 transition-colors">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-zinc-900 text-sm">{u.nombre} {u.apellidos}</span>
                        <button onClick={() => handleDeleteUsuario(u.id)} className="p-1.5 text-red-600 hover:text-red-800 hover:bg-red-50 rounded-xl">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] text-zinc-400 uppercase font-bold tracking-wider">Rol:</span>
                        <select
                          value={u.rol}
                          onChange={(e) => handleUpdateRol(u.id, e.target.value)}
                          className="text-xs bg-zinc-100 border border-zinc-200 rounded px-2 py-1 outline-none"
                        >
                          <option value="super-administrador">Super Administrador</option>
                          <option value="administrador">Administrador</option>
                          <option value="editor">Editor</option>
                          <option value="visualizador">Visualizador</option>
                          <option value="tecnico">Técnico</option>
                        </select>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        )}

        {view === 'sistemas' && (
          <section className="space-y-6">
            {/* Header con acciones */}
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-zinc-400 uppercase tracking-wider">
                Sistemas registrados ({sistemas.length})
              </p>
              <div className="flex gap-2">
                <button
                  onClick={() => { setEditSistemaId(null); setSistemaNombre(''); setSistemaImagen(null); setSistemaImagenPreview(null); setIsSistemaModalOpen(true); }}
                  className="flex items-center justify-center gap-1.5 bg-fuchsia-600 hover:bg-fuchsia-700 text-white px-3 py-1.5 rounded-xl text-xs font-bold transition-all"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Añadir
                </button>
              </div>
            </div>

            {/* Lista de sistemas */}
            <div className="bg-white border border-zinc-200 rounded-3xl overflow-hidden">
              {sistemas.length === 0 ? (
                <div className="p-8 text-center text-zinc-400 text-sm">No hay sistemas registrados.</div>
              ) : (
                <ul className="divide-y divide-zinc-100">
                  {sistemas.map(sist => {
                    const isExpanded = expandedSistemaId === sist.id;
                    return (
                    <li key={sist.id} className="flex flex-col border-b border-zinc-100 last:border-b-0">
                      {/* Cabecera del sistema */}
                      <div 
                        className="p-4 flex items-center justify-between hover:bg-zinc-50 transition-colors cursor-pointer"
                        onClick={() => toggleExpandedSistema(sist.id)}
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          {/* Imagen del sistema */}
                          <div className="w-12 h-12 flex items-center justify-center shrink-0">
                            {sist.imagenUrl ? (
                              <img src={sist.imagenUrl} alt={sist.nombre} className="w-10 h-10 object-contain" />
                            ) : (
                              <div className="w-12 h-12 rounded-xl bg-fuchsia-50 flex items-center justify-center border border-fuchsia-100">
                                <ImageIcon className="w-5 h-5 text-fuchsia-400" />
                              </div>
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="font-bold text-zinc-900 text-sm truncate">{sist.nombre}</p>
                            <p className="text-[10px] text-zinc-500 mt-0.5">
                              {sist.tipos?.length || 0} tipos registrados
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0 ml-2">
                          <button
                            onClick={(e) => { e.stopPropagation(); handleEditSistema(sist); }}
                            className="p-1.5 text-zinc-500 hover:text-zinc-800 hover:bg-zinc-100 rounded-xl transition-colors"
                            title="Editar"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                          <button
                            onClick={(e) => { e.stopPropagation(); handleDeleteSistema(sist.id); }}
                            className="p-1.5 text-red-600 hover:text-red-800 hover:bg-red-50 rounded-xl transition-colors"
                            title="Eliminar"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                          {isExpanded ? <ChevronUp className="w-5 h-5 text-zinc-400" /> : <ChevronDown className="w-5 h-5 text-zinc-400" />}
                        </div>
                      </div>

                      {/* Contenido desplegable: Tipos de equipos */}
                      {isExpanded && (
                        <div className="bg-zinc-50 border-t border-zinc-100 px-6 py-4 pl-20">
                          <div className="flex items-center justify-between mb-3">
                            <h5 className="text-xs font-bold text-zinc-600 uppercase tracking-wider">Tipos de Equipos</h5>
                            <button
                              onClick={() => { setActiveSistemaForTipo(sist.id); setEditTipoId(null); setTipoNombre(''); setIsTipoModalOpen(true); }}
                              className="inline-flex items-center gap-1.5 px-3 py-2 bg-red-650 hover:bg-red-750 text-white rounded-xl text-[11px] font-bold transition-all shadow-sm cursor-pointer"
                            >
                              <Plus className="w-3 h-3" /> Añadir tipo
                            </button>
                          </div>

                          {!sist.tipos || sist.tipos.length === 0 ? (
                            <p className="text-xs text-zinc-400 italic py-3 text-center bg-white rounded-xl border border-dashed border-zinc-200">No hay tipos registrados en este sistema.</p>
                          ) : (
                            <div className="space-y-1.5">
                              {sist.tipos.map(tipo => (
                                <div key={tipo.id} className="flex items-center justify-between px-3 py-2 bg-white border border-zinc-200 rounded-xl hover:border-zinc-300 transition-colors">
                                  <span className="text-sm font-semibold text-zinc-700">{tipo.nombre}</span>
                                  <div className="flex items-center gap-1">
                                    <button 
                                      onClick={() => handleEditTipo(sist.id, tipo)} 
                                      className="p-1.5 text-zinc-400 hover:text-amber-600 hover:bg-amber-50 rounded transition-colors" 
                                      title="Editar tipo"
                                    >
                                      <Edit className="w-3.5 h-3.5" />
                                    </button>
                                    <button 
                                      onClick={() => handleDeleteTipo(sist.id, tipo.id)} 
                                      className="p-1.5 text-zinc-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors" 
                                      title="Eliminar tipo"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </li>
                  );
                  })}
                </ul>
              )}
            </div>
          </section>
        )}

        {view === 'impuestos' && (
          <section className="space-y-6">
            <div className="bg-white rounded-3xl border border-zinc-200 p-6">
              <h2 className="text-lg font-bold text-zinc-900 mb-4">Configuración del IVA</h2>
              <p className="text-sm text-zinc-500 mb-6">Define el porcentaje de IVA que se aplicará por defecto en presupuestos, albaranes y facturas.</p>
              
              <div className="space-y-6">
                {/* IVA General */}
                <div className="bg-amber-50/50 rounded-xl p-5 border border-amber-100">
                  <label className="text-sm font-bold text-zinc-800 block mb-3">IVA General</label>
                  <div className="flex items-center gap-3">
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="0.01"
                      value={impuestosConfig.iva}
                      onChange={(e) => {
                        const val = Math.max(0, Math.min(100, parseFloat(e.target.value) || 0));
                        handleIvaChange(val);
                      }}
                      className="w-24 px-4 py-2.5 bg-white border border-amber-200 rounded-xl text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 text-center"
                    />
                    <span className="text-sm font-bold text-zinc-600">%</span>
                    {impuestosStatus === 'saving' && <Loader className="w-4 h-4 text-amber-500 animate-spin" />}
                    {impuestosStatus === 'success' && <span className="text-xs text-emerald-600 font-bold">✓ Guardado</span>}
                    {impuestosStatus === 'error' && <span className="text-xs text-red-600 font-bold">Error</span>}
                  </div>
                  <p className="text-xs text-zinc-500 mt-2">Este porcentaje se usará como valor por defecto al crear nuevos presupuestos, albaranes y facturas.</p>
                </div>

                {/* Exento de IVA */}
                <div className="bg-zinc-50 rounded-xl p-5 border border-zinc-200">
                  <div className="flex items-start gap-3">
                    <div className="flex-1">
                      <label className="text-sm font-bold text-zinc-800 block mb-1">Exento de IVA (0%)</label>
                      <p className="text-xs text-zinc-500">Cuando se seleccione esta opción en un presupuesto, albarán o factura, se mostrará el texto de exención de IVA por inversión del sujeto pasivo.</p>
                    </div>
                  </div>
                  <div className="mt-3 p-3 bg-zinc-100 rounded-xl border border-zinc-200">
                    <p className="text-xs text-zinc-600 italic">
                      "Factura exenta de IVA por inversión del sujeto pasivo de acuerdo con el artículo 84 letra f-Uno. 2º - Ley 37/1992 - art. 5 Ley 7/2012"
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {view === 'plantillas' && (
          <FormBuilderPlantillas coleccion="plantillas" titulo="Plantillas de sistemas" isOtrasPlantillas={false} />
        )}

        {view === 'otras_plantillas' && (
          <FormBuilderPlantillas coleccion="otras_plantillas" titulo="Otras plantillas (Vehículos y otros temas)" isOtrasPlantillas={true} />
        )}

        {view === 'loader_image' && (
          <section className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
            {/* Tarjeta 1: Logotipo animado de carga */}
            <div className="bg-white rounded-2xl border border-zinc-200 p-4 sm:p-5 shadow-sm flex flex-col justify-between">
              <div className="w-full flex flex-col items-center text-center">
                <div className="w-full flex items-center justify-between gap-2 mb-1">
                  <p className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider text-left">
                    Logotipo animado de carga
                  </p>
                  <button
                    type="button"
                    onClick={() => handleToggleInicioActivo('logo')}
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border transition-colors cursor-pointer shrink-0 ${
                      loaderEnabled
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-300 hover:bg-emerald-100'
                        : 'bg-zinc-100 text-zinc-500 border-zinc-300 hover:bg-zinc-200'
                    }`}
                  >
                    {loaderEnabled ? 'ON' : 'OFF'}
                  </button>
                </div>
                <p className="text-[11px] text-zinc-500 mb-3 w-full text-left">
                  {loaderEnabled ? 'Vista previa en tiempo real' : 'Deshabilitado (no se mostrará)'}
                </p>

                <div className={`relative w-28 h-28 mb-3 bg-zinc-950 rounded-full flex items-center justify-center border border-zinc-900 shadow-[inset_0_2px_4px_rgba(0,0,0,0.5),0_10px_25px_-5px_rgba(239,68,68,0.25)] overflow-hidden transition-opacity ${loaderEnabled ? 'opacity-100' : 'opacity-35 grayscale'}`}>
                  <div className="absolute inset-1.5 border-2 border-dashed border-red-500/40 rounded-full animate-spin-slow origin-center"></div>
                  <div className="w-16 h-16 flex items-center justify-center animate-spin-slow origin-center">
                    <img 
                      src={loaderPreview || loaderImage} 
                      alt="Vista previa" 
                      style={{ transform: `scale(${loaderEscala / 100})` }}
                      className="w-full h-full aspect-square object-contain select-none pointer-events-none filter drop-shadow-[0_0_12px_rgba(255,255,255,0.25)] transition-transform duration-100"
                      onError={(e) => { (e.target as HTMLImageElement).src = '/loader-racor.png'; }}
                    />
                  </div>
                </div>

                <p className="text-xs font-semibold text-zinc-700 mb-0.5">
                  {loaderFile ? 'Nueva imagen (pendiente)' : 'Imagen de carga activa'}
                </p>
                <p className="text-[11px] text-zinc-400 mb-3">
                  PNG transparente o JPG centrado
                </p>

                <div className="w-full bg-zinc-50 border border-zinc-200/80 rounded-xl p-2.5 mb-3 text-left">
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[10px] font-bold text-zinc-700 uppercase tracking-wider">
                      Tamaño / Ajuste
                    </label>
                    <span className="text-[10px] font-black text-rose-600 bg-rose-50 px-1.5 py-0.5 rounded border border-rose-200">
                      {loaderEscala}%
                    </span>
                  </div>
                  <input 
                    type="range"
                    min="30"
                    max="180"
                    step="2"
                    value={loaderEscala}
                    onChange={(e) => setLoaderEscala(parseInt(e.target.value, 10))}
                    className="w-full accent-rose-600 h-1.5 bg-zinc-200 rounded-lg appearance-none cursor-pointer"
                  />
                  <div className="flex justify-between text-[9px] font-semibold text-zinc-400 mt-0.5">
                    <span>30%</span>
                    <span>100%</span>
                    <span>180%</span>
                  </div>
                </div>
              </div>

              <div className="w-full flex flex-col gap-2">
                <label className="w-full flex items-center justify-center gap-1.5 px-3 py-2 text-xs bg-rose-50 border border-rose-200 text-rose-700 font-bold rounded-xl hover:bg-rose-100 transition-colors cursor-pointer shadow-sm active:scale-95">
                  <Upload className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                  <span>{loaderFile ? 'Cambiar imagen...' : 'Seleccionar imagen...'}</span>
                  <input 
                    type="file" 
                    accept="image/png,image/jpeg,image/webp,image/svg+xml" 
                    onChange={handleLoaderFileChange} 
                    className="hidden" 
                  />
                </label>

                <button
                  type="button"
                  disabled={loaderStatus === 'saving'}
                  onClick={handleSaveLoaderImage}
                  className="w-full flex items-center justify-center gap-1.5 px-3 py-2 text-xs bg-red-600 text-white font-bold rounded-xl hover:bg-red-700 transition-all shadow-sm active:scale-95 disabled:opacity-50 cursor-pointer"
                >
                  {loaderStatus === 'saving' ? (
                    <>
                      <Loader className="w-3.5 h-3.5 animate-spin shrink-0" />
                      <span>Guardando...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5 shrink-0" />
                      <span>Guardar y Aplicar</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  disabled={loaderStatus === 'saving'}
                  onClick={handleResetLoaderImage}
                  className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 text-[11px] text-zinc-500 hover:text-zinc-800 hover:bg-zinc-100 rounded-xl transition-colors cursor-pointer"
                >
                  <RotateCw className="w-3 h-3 shrink-0" />
                  <span>Restablecer original</span>
                </button>

                {loaderStatus === 'success' && (
                  <div className="p-2 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg text-[11px] font-bold animate-in fade-in text-center">
                    ✓ Imagen actualizada.
                  </div>
                )}
                {loaderStatus === 'error' && (
                  <div className="p-2 bg-red-50 border border-red-200 text-red-800 rounded-lg text-[11px] font-bold animate-in fade-in text-center">
                    Error al guardar la imagen.
                  </div>
                )}
              </div>
            </div>

            {/* Tarjeta 2: Fondo de Pantalla Principal (Control Horario / Entrar al Sistema / Login) */}
            <div className="bg-white rounded-2xl border border-zinc-200 p-4 sm:p-5 shadow-sm flex flex-col justify-between">
              <div className="flex flex-col items-center text-center">
                <div className="w-full flex items-center justify-between gap-2 mb-1">
                  <p className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider text-left">
                    Fondo pantalla de acceso
                  </p>
                  <button
                    type="button"
                    onClick={() => handleToggleInicioActivo('login')}
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border transition-colors cursor-pointer shrink-0 ${
                      loginBgEnabled
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-300 hover:bg-emerald-100'
                        : 'bg-zinc-100 text-zinc-500 border-zinc-300 hover:bg-zinc-200'
                    }`}
                  >
                    {loginBgEnabled ? 'ON' : 'OFF'}
                  </button>
                </div>
                <p className="text-[11px] text-zinc-500 mb-3 w-full text-left">
                  {loginBgEnabled ? 'Control Horario, Entrar al Sistema y Login' : 'Deshabilitado (fondo limpio sin imagen)'}
                </p>

                <div
                  className={`w-full h-32 mb-3 rounded-xl border border-zinc-200 bg-zinc-200 bg-cover bg-center shadow-inner overflow-hidden flex items-center justify-center relative transition-opacity ${loginBgEnabled ? 'opacity-100' : 'opacity-40 grayscale'}`}
                  style={{ backgroundImage: `url('${loginBgPreview || loginBgImage}')` }}
                >
                  <div className="bg-white/85 backdrop-blur-sm px-3 py-1.5 rounded-lg border border-white/40 shadow-sm">
                    <span className="text-[10px] font-bold text-zinc-800">Vista previa de acceso</span>
                  </div>
                </div>

                <p className="text-xs font-semibold text-zinc-700 mb-0.5">
                  {loginBgFile ? 'Nuevo fondo (pendiente)' : 'Fondo de acceso activo'}
                </p>
                <p className="text-[11px] text-zinc-400 mb-3">
                  Formato horizontal JPG, PNG o WEBP
                </p>
              </div>

              <div className="w-full flex flex-col gap-2">
                <label className="w-full flex items-center justify-center gap-1.5 px-3 py-2 text-xs bg-rose-50 border border-rose-200 text-rose-700 font-bold rounded-xl hover:bg-rose-100 transition-colors cursor-pointer shadow-sm active:scale-95">
                  <Upload className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                  <span>{loginBgFile ? 'Cambiar fondo...' : 'Seleccionar fondo...'}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => handleBgFileChange(e, setLoginBgFile, setLoginBgPreview)}
                    className="hidden"
                  />
                </label>

                <button
                  type="button"
                  disabled={loginBgStatus === 'saving'}
                  onClick={() => handleSaveFondoInicio('login')}
                  className="w-full flex items-center justify-center gap-1.5 px-3 py-2 text-xs bg-red-600 text-white font-bold rounded-xl hover:bg-red-700 transition-all shadow-sm active:scale-95 disabled:opacity-50 cursor-pointer"
                >
                  {loginBgStatus === 'saving' ? (
                    <>
                      <Loader className="w-3.5 h-3.5 animate-spin shrink-0" />
                      <span>Guardando...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5 shrink-0" />
                      <span>Guardar y Aplicar</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  disabled={loginBgStatus === 'saving'}
                  onClick={() => handleResetFondoInicio('login')}
                  className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 text-[11px] text-zinc-500 hover:text-zinc-800 hover:bg-zinc-100 rounded-xl transition-colors cursor-pointer"
                >
                  <RotateCw className="w-3 h-3 shrink-0" />
                  <span>Restablecer original</span>
                </button>

                {loginBgStatus === 'success' && (
                  <div className="p-2 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg text-[11px] font-bold animate-in fade-in text-center">
                    ✓ Fondo de acceso actualizado.
                  </div>
                )}
                {loginBgStatus === 'error' && (
                  <div className="p-2 bg-red-50 border border-red-200 text-red-800 rounded-lg text-[11px] font-bold animate-in fade-in text-center">
                    Error al guardar el fondo.
                  </div>
                )}
              </div>
            </div>

            {/* Tarjeta 3: Fondo Animado al Entrar en el Sistema (Loader) */}
            <div className="bg-white rounded-2xl border border-zinc-200 p-4 sm:p-5 shadow-sm flex flex-col justify-between">
              <div className="flex flex-col items-center text-center">
                <div className="w-full flex items-center justify-between gap-2 mb-1">
                  <p className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider text-left">
                    Fondo animado al entrar
                  </p>
                  <button
                    type="button"
                    onClick={() => handleToggleInicioActivo('loader')}
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border transition-colors cursor-pointer shrink-0 ${
                      loaderBgEnabled
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-300 hover:bg-emerald-100'
                        : 'bg-zinc-100 text-zinc-500 border-zinc-300 hover:bg-zinc-200'
                    }`}
                  >
                    {loaderBgEnabled ? 'ON' : 'OFF'}
                  </button>
                </div>
                <p className="text-[11px] text-zinc-500 mb-3 w-full text-left">
                  {loaderBgEnabled ? 'Pantalla de carga al iniciar sesión' : 'Deshabilitado (solo degradado azul)'}
                </p>

                <div className={`relative w-full h-32 mb-3 rounded-xl border border-zinc-900 bg-black overflow-hidden shadow-inner flex items-center justify-center transition-opacity ${loaderBgEnabled ? 'opacity-100' : 'opacity-35 grayscale'}`}>
                  <div
                    className="absolute inset-0 bg-cover bg-center mix-blend-screen animate-smoke-1"
                    style={{ backgroundImage: `url('${loaderBgPreview || loaderBgImage}')` }}
                  />
                  <div
                    className="absolute inset-0 bg-cover bg-center mix-blend-screen animate-smoke-2"
                    style={{ backgroundImage: `url('${loaderBgPreview || loaderBgImage}')` }}
                  />
                  <div className="relative z-10 bg-zinc-950/75 backdrop-blur-md px-3 py-1.5 rounded-lg border border-zinc-800">
                    <span className="text-[10px] font-bold text-zinc-200">Vista previa animada</span>
                  </div>
                </div>

                <p className="text-xs font-semibold text-zinc-700 mb-0.5">
                  {loaderBgFile ? 'Nuevo fondo (pendiente)' : 'Fondo animado activo'}
                </p>
                <p className="text-[11px] text-zinc-400 mb-3">
                  Formato horizontal JPG, PNG o WEBP
                </p>
              </div>

              <div className="w-full flex flex-col gap-2">
                <label className="w-full flex items-center justify-center gap-1.5 px-3 py-2 text-xs bg-rose-50 border border-rose-200 text-rose-700 font-bold rounded-xl hover:bg-rose-100 transition-colors cursor-pointer shadow-sm active:scale-95">
                  <Upload className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                  <span>{loaderBgFile ? 'Cambiar fondo...' : 'Seleccionar fondo...'}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => handleBgFileChange(e, setLoaderBgFile, setLoaderBgPreview)}
                    className="hidden"
                  />
                </label>

                <button
                  type="button"
                  disabled={loaderBgStatus === 'saving'}
                  onClick={() => handleSaveFondoInicio('loader')}
                  className="w-full flex items-center justify-center gap-1.5 px-3 py-2 text-xs bg-red-600 text-white font-bold rounded-xl hover:bg-red-700 transition-all shadow-sm active:scale-95 disabled:opacity-50 cursor-pointer"
                >
                  {loaderBgStatus === 'saving' ? (
                    <>
                      <Loader className="w-3.5 h-3.5 animate-spin shrink-0" />
                      <span>Guardando...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5 shrink-0" />
                      <span>Guardar y Aplicar</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  disabled={loaderBgStatus === 'saving'}
                  onClick={() => handleResetFondoInicio('loader')}
                  className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 text-[11px] text-zinc-500 hover:text-zinc-800 hover:bg-zinc-100 rounded-xl transition-colors cursor-pointer"
                >
                  <RotateCw className="w-3 h-3 shrink-0" />
                  <span>Restablecer original</span>
                </button>

                {loaderBgStatus === 'success' && (
                  <div className="p-2 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg text-[11px] font-bold animate-in fade-in text-center">
                    ✓ Fondo animado actualizado.
                  </div>
                )}
                {loaderBgStatus === 'error' && (
                  <div className="p-2 bg-red-50 border border-red-200 text-red-800 rounded-lg text-[11px] font-bold animate-in fade-in text-center">
                    Error al guardar el fondo.
                  </div>
                )}
              </div>
            </div>
          </section>
        )}

        {view === 'contadores' && (
          <ReinicioContadores onBack={() => setView('menu')} />
        )}

        {view === 'firmas' && (
          <section className="space-y-6">
            <form onSubmit={handleSaveFirma} className="bg-white rounded-3xl border border-zinc-200 p-5 space-y-4">
              <p className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Nueva Firma de Usuario</p>
              <div>
                <label className="block text-xs font-bold text-zinc-700 mb-1.5">Nombre de usuario *</label>
                <input
                  type="text"
                  value={firmaUsuario}
                  onChange={(e) => setFirmaUsuario(e.target.value)}
                  placeholder="Ej: David"
                  className="w-full px-3.5 py-2.5 text-sm bg-zinc-50 border border-zinc-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-700 mb-1.5">Imagen de la firma *</label>
                <label className="flex flex-col items-center justify-center w-full p-5 border-2 border-dashed border-zinc-200 rounded-2xl bg-zinc-50/50 hover:bg-sky-50/30 hover:border-sky-300 transition-colors cursor-pointer">
                  {firmaPreview ? (
                    <img src={firmaPreview} alt="Vista previa firma" className="max-h-28 object-contain rounded-lg" />
                  ) : (
                    <div className="flex flex-col items-center text-zinc-400">
                      <Upload className="w-6 h-6 mb-1.5" />
                      <span className="text-xs font-semibold">Haz clic para seleccionar imagen (PNG, JPG)</span>
                    </div>
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleFirmaFileChange}
                    className="hidden"
                  />
                </label>
              </div>

              <div className="flex items-center justify-between pt-1">
                <div>
                  {firmaStatus === 'success' && <span className="text-xs font-bold text-emerald-600">Firma guardada correctamente.</span>}
                  {firmaStatus === 'error' && <span className="text-xs font-bold text-red-600">Error al guardar la firma.</span>}
                </div>
                <button
                  type="submit"
                  disabled={firmaStatus === 'saving' || !firmaUsuario.trim() || !firmaFile}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 disabled:opacity-50 text-white text-xs font-bold transition-colors cursor-pointer"
                >
                  {firmaStatus === 'saving' ? <Loader className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                  Guardar firma
                </button>
              </div>
            </form>

            <div className="bg-white rounded-3xl border border-zinc-200 p-5 space-y-3">
              <p className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Firmas guardadas ({firmasConfig.length})</p>
              {firmasConfig.length === 0 ? (
                <p className="text-xs text-zinc-500 py-4 text-center">No hay firmas registradas todavía.</p>
              ) : (
                <div className="divide-y divide-zinc-100">
                  {firmasConfig.map((f) => (
                    <div key={f.id} className="py-3 flex items-center justify-between gap-4">
                      <div className="flex items-center gap-4 min-w-0">
                        <div className="w-28 h-14 rounded-xl border border-zinc-200 bg-zinc-50 flex items-center justify-center p-1.5 shrink-0">
                          <img src={f.firmaUrl} alt={`Firma de ${f.usuario}`} className="max-h-full max-w-full object-contain" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-zinc-900 truncate">{f.usuario}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteFirma(f)}
                        className="p-2 text-zinc-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition-colors cursor-pointer"
                        title="Eliminar firma"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}

      </div>

      {isConfirmModalOpen && itemToDelete && (
        <ConfirmationModal
          isOpen={isConfirmModalOpen}
          onClose={() => setIsConfirmModalOpen(false)}
          onConfirm={itemToDelete.type === 'tecnico' ? confirmDeleteTecnico : itemToDelete.type === 'sistema' ? confirmDeleteSistema : confirmDeleteUsuario}
          title="Confirmar Eliminacion"
          message="ATENCION SE PROCEDE A BORRAR EL ELEMENTO Y SUS REGISTROS CONFIRMA SU PETICION?"
          confirmText="Si, eliminar"
          cancelText="No, cancelar"
        />
      )}

      {/* MODAL SISTEMA */}
      {isSistemaModalOpen && (
        <div className="fixed inset-0 bg-black/20 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl w-full max-w-md shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <div className="px-6 py-4 border-b border-zinc-100 flex items-center justify-between bg-zinc-50/30">
              <h2 className="text-lg font-bold text-zinc-900">
                {editSistemaId ? 'Editar Sistema' : 'Nuevo Sistema'}
              </h2>
              <button onClick={() => setIsSistemaModalOpen(false)} className="p-2 text-zinc-400 hover:text-zinc-700 hover:bg-white rounded-xl transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAddSistema} className="p-6">
              <div className="space-y-4 mb-6">
                <div className="space-y-1.5">
                  <label className="text-sm font-semibold text-zinc-900">Nombre del Sistema</label>
                  <input
                    required autoFocus type="text" value={sistemaNombre} onChange={e => setSistemaNombre(e.target.value)}
                    className="w-full px-4 py-2.5 bg-white border border-zinc-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-fuchsia-500/20 focus:border-fuchsia-500 transition-all text-zinc-900 uppercase"
                    placeholder="Ej: SISTEMA ROCIADORES"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-semibold text-zinc-900">Imagen del Sistema</label>
                  <div className="flex items-center gap-4">
                    <label className="flex items-center gap-2 px-4 py-2.5 bg-fuchsia-50 border border-fuchsia-200 rounded-xl cursor-pointer hover:bg-fuchsia-100 transition-colors text-sm font-medium text-fuchsia-700">
                      <ImageIcon className="w-4 h-4" />
                      {sistemaImagenPreview ? 'Cambiar imagen' : 'Seleccionar imagen'}
                      <input type="file" accept="image/*" onChange={handleSistemaImagenChange} className="hidden" />
                    </label>
                    {sistemaImagenPreview && (
                      <div className="relative w-16 h-16 rounded-xl overflow-hidden border border-zinc-200">
                        <img src={sistemaImagenPreview} alt="Preview" className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() => { setSistemaImagen(null); setSistemaImagenPreview(null); }}
                          className="absolute top-0.5 right-0.5 p-0.5 bg-red-500 text-white rounded-full"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
              <div className="flex gap-3">
                <button type="button" onClick={() => setIsSistemaModalOpen(false)} className="flex-1 px-4 py-2.5 text-zinc-700 bg-zinc-50 hover:bg-zinc-100 rounded-xl font-medium transition-colors">Cancelar</button>
                <button type="submit" className="flex-1 px-4 py-2.5 text-white bg-fuchsia-600 hover:bg-fuchsia-700 rounded-xl font-medium transition-colors shadow-sm">Guardar</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL TIPO EQUIPO */}
      {isTipoModalOpen && (
        <div className="fixed inset-0 bg-black/20 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl w-full max-w-md shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <div className="px-6 py-4 border-b border-zinc-100 flex items-center justify-between bg-zinc-50/30">
              <h2 className="text-lg font-bold text-zinc-900">
                {editTipoId ? 'Editar Tipo de Equipo' : 'Nuevo Tipo de Equipo'}
              </h2>
              <button onClick={() => setIsTipoModalOpen(false)} className="p-2 text-zinc-400 hover:text-zinc-700 hover:bg-white rounded-xl transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveTipo} className="p-6">
              <div className="space-y-4 mb-6">
                <div className="space-y-1.5">
                  <label className="text-sm font-semibold text-zinc-900">Nombre del Tipo</label>
                  <input
                    required autoFocus type="text" value={tipoNombre} onChange={e => setTipoNombre(e.target.value)}
                    className="w-full px-4 py-2.5 bg-white border border-zinc-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-500/10 focus:border-red-500 focus:ring-2 focus:ring-red-500/10 transition-all text-zinc-900"
                    placeholder="Ej: Polvo ABC 6Kg"
                  />
                </div>
              </div>
              <div className="flex gap-3">
                <button type="button" onClick={() => setIsTipoModalOpen(false)} className="flex-1 px-4 py-2.5 text-zinc-700 bg-zinc-50 hover:bg-zinc-100 rounded-xl font-medium transition-colors">Cancelar</button>
                <button type="submit" className="flex-1 px-4 py-2.5 text-white bg-red-600 hover:bg-red-700 rounded-xl font-bold transition-all shadow-md shadow-red-500/10 hover:shadow-lg hover:shadow-red-500/20 active:scale-95 cursor-pointer">Guardar</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
