// Configuración única del menú del panel de administración.
// La usan el sidebar (AdminLayout) y el tablero (DashboardPage).

export type AdminMenuItem = {
  label: string;
  desc: string;
  to: string;
  icon: string;
  /** Módulo aún sin página: se muestra como "Próximamente" */
  soon?: boolean;
};

export type AdminMenuSection = {
  section: string;
  short: string;
  accent: 'red' | 'navy' | 'amber' | 'green' | 'violet';
  icon: string;
  items: AdminMenuItem[];
};

export const ICONS = {
  users: 'M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75M9 3a4 4 0 100 8 4 4 0 000-8z',
  home: 'M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2zM9 22V12h6v10',
  bolt: 'M13 2L3 14h9l-1 8 10-12h-9l1-8z',
  book: 'M2 3h6a4 4 0 014 4v14a3 3 0 00-3-3H2zM22 3h-6a4 4 0 00-4 4v14a3 3 0 013-3h7z',
  shield: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z',
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7zM3 14h7v7H3z',
};

export const adminMenu: AdminMenuSection[] = [
  {
    section: 'Gestión de Usuarios',
    short: 'Usuarios',
    accent: 'red',
    icon: ICONS.users,
    items: [
      { label: 'Usuarios y roles', desc: 'Ver, editar y asignar roles', to: '/admin/usuarios', icon: ICONS.users },
    ],
  },
  {
    section: 'Gestión del Sitio',
    short: 'Sitio web',
    accent: 'navy',
    icon: ICONS.home,
    items: [
      { label: 'Slider / Imágenes', desc: 'Subir y ordenar fotos del slider', to: '/admin/slider', icon: 'M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1zM4 22v-7' },
      { label: 'Campañas', desc: 'Crear y actualizar campañas de donación', to: '/admin/campanias', icon: 'M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5' },
      { label: 'Reconocimientos', desc: 'Agregar certificados oficiales', to: '/admin/reconocimientos', icon: 'M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z' },
      { label: 'Servicios', desc: 'Editar las líneas de servicio', to: '/admin/servicios', icon: 'M9 3H5a2 2 0 00-2 2v4m6-6h10a2 2 0 012 2v4M9 3v18m0 0h10a2 2 0 002-2V9M9 21H5a2 2 0 01-2-2V9m0 0h18' },
      { label: 'Galería', desc: 'Administrar fotos por categoría', to: '/admin/galeria', icon: 'M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z' },
      { label: 'Noticias', desc: 'Publicar y editar noticias', to: '/admin/noticias', icon: 'M19 20H5a2 2 0 01-2-2V6a2 2 0 012-2h10l4 4v12a2 2 0 01-2 2zM7 8h3m-3 4h8m-8 4h6' },
      { label: 'Suscriptores', desc: 'Lista de suscriptores del boletín', to: '/admin/suscriptores', icon: 'M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z' },
      { label: 'Solicitudes contacto', desc: 'Mensajes recibidos desde el sitio', to: '/admin/contactos', icon: 'M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z' },
      { label: 'Hitos / Historia', desc: 'Línea de tiempo institucional', to: '/admin/milestones', icon: 'M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z' },
      { label: 'Ubicación cuartel', desc: 'Dirección y mapa del cuartel', to: '/admin/configuracion', icon: 'M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0zM15 11a3 3 0 11-6 0 3 3 0 016 0z' },
    ],
  },
  {
    section: 'Gestión Operativa',
    short: 'Operaciones',
    accent: 'amber',
    icon: ICONS.bolt,
    items: [
      { label: 'Órdenes de Emergencia', desc: 'Despacho y seguimiento de órdenes', to: '/ordenes-emergencia', icon: 'M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z' },
      { label: 'Operativos', desc: 'Registrar y revisar emergencias', to: '/admin/operativos', icon: ICONS.bolt, soon: true },
      { label: 'Estadísticas', desc: 'Datos y métricas operativas', to: '/admin/estadisticas', icon: 'M18 20V10M12 20V4M6 20v-6', soon: true },
    ],
  },
  {
    section: 'Capacitaciones',
    short: 'Formación',
    accent: 'violet',
    icon: ICONS.book,
    items: [
      { label: 'Mis Capacitaciones', desc: 'Cursos y certificados propios', to: '/admin/mis-capacitaciones', icon: ICONS.book },
    ],
  },
  {
    section: 'Gestión de Voluntarios',
    short: 'Voluntarios',
    accent: 'green',
    icon: ICONS.shield,
    items: [
      { label: 'Postulaciones', desc: 'Revisar y gestionar postulantes', to: '/admin/postulaciones', icon: 'M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5l5 5v14a2 2 0 01-2 2z' },
      { label: 'Voluntarios activos', desc: 'Perfil, cargo y unidad de cada uno', to: '/admin/voluntarios', icon: 'M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2M9 7a4 4 0 100 8 4 4 0 000-8z', soon: true },
      { label: 'Guardias', desc: 'Registro semanal de guardias', to: '/admin/guardias', icon: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01', soon: true },
    ],
  },
];

export function findMenuItem(pathname: string) {
  for (const s of adminMenu) {
    const item = s.items.find(i => pathname === i.to || pathname.startsWith(i.to + '/'));
    if (item) return { section: s, item };
  }
  return null;
}
