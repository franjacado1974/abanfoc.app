import { useEffect, useState } from 'react';
import { subscribeLoaderConfig } from '../firebase';

export default function Loader() {
  const [progreso, setProgreso] = useState(0);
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
  const [loaderBg, setLoaderBg] = useState<string>(() => {
    try {
      return localStorage.getItem('firecheck_loader_bg') || '/real_smoke_bg.png';
    } catch {
      return '/real_smoke_bg.png';
    }
  });
  const [loaderEnabled, setLoaderEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem('firecheck_loader_enabled') !== 'false';
    } catch {
      return true;
    }
  });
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
      if (config?.fondoLoaderUrl) {
        setLoaderBg(config.fondoLoaderUrl);
        localStorage.setItem('firecheck_loader_bg', config.fondoLoaderUrl);
      }
      if (typeof config?.loaderEnabled === 'boolean') {
        setLoaderEnabled(config.loaderEnabled);
        localStorage.setItem('firecheck_loader_enabled', String(config.loaderEnabled));
      }
      if (typeof config?.fondoLoaderEnabled === 'boolean') {
        setLoaderBgEnabled(config.fondoLoaderEnabled);
        localStorage.setItem('firecheck_loader_bg_enabled', String(config.fondoLoaderEnabled));
      }
    });
    return () => unsub();
  }, []);

  const totalSegmentos = 18;
  useEffect(() => {
    const start = Date.now();
    const duration = 3000;
    const interval = setInterval(() => {
      const elapsed = Date.now() - start;
      const pct = Math.min(100, Math.round((elapsed / duration) * 100));
      setProgreso(pct);
      if (pct >= 100) {
        clearInterval(interval);
      }
    }, 30);
    return () => clearInterval(interval);
  }, []);

  const segmentoActivo = Math.round((progreso / 100) * totalSegmentos);

  const tieneFondoPersonalizado = loaderBgEnabled && loaderBg && loaderBg !== '/real_smoke_bg.png';

  return (
    <div
      className="fixed inset-0 z-[9999] flex flex-col items-center justify-center overflow-hidden select-none px-6"
      style={{
        background: 'radial-gradient(circle at 50% 45%, #2b73c9 0%, #1d57a6 55%, #133c78 100%)'
      }}
    >
      {tieneFondoPersonalizado && (
        <div
          className="absolute inset-0 bg-cover bg-center opacity-25 select-none pointer-events-none"
          style={{ backgroundImage: `url('${loaderBg}')` }}
        />
      )}

      <div className="relative z-10 flex flex-col items-center justify-center w-full max-w-md text-center">
        {/* Logotipo discreto superior (mantiene configuración de imagen de inicio) */}
        {loaderEnabled && (
          <div className="w-16 h-16 mb-6 flex items-center justify-center">
            <img
              src={loaderImage}
              alt="Salamandra"
              style={{ transform: `scale(${loaderEscala / 100})` }}
              className="w-full h-full object-contain select-none pointer-events-none drop-shadow-[0_2px_10px_rgba(0,0,0,0.35)]"
              onError={(e) => { (e.target as HTMLImageElement).src = '/loader-racor.png'; }}
            />
          </div>
        )}

        {/* Barra de carga segmentada */}
        <div className="w-full max-w-sm rounded-full border-2 border-white p-1.5 bg-blue-950/20 shadow-[0_6px_25px_rgba(0,0,0,0.25)]">
          <div className="grid grid-cols-18 gap-1 items-center">
            {Array.from({ length: totalSegmentos }).map((_, idx) => {
              const activo = idx < segmentoActivo;
              return (
                <div
                  key={idx}
                  className={`h-7 sm:h-8 rounded-[3px] transition-colors duration-100 ${
                    activo ? 'bg-white shadow-[0_0_8px_rgba(255,255,255,0.45)]' : 'bg-blue-900/50'
                  }`}
                />
              );
            })}
          </div>
        </div>

        <div className="mt-4 flex flex-col items-center gap-1">
          <span className="text-white font-black text-lg sm:text-xl tabular-nums tracking-wider drop-shadow-sm">
            {progreso}%
          </span>
          <p className="text-white/95 font-semibold text-xs sm:text-sm tracking-wide drop-shadow-sm">
            Cargando información y entorno de Salamandra
          </p>
        </div>
      </div>
    </div>
  );
}
