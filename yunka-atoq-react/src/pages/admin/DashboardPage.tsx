import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { adminMenu, ICONS } from '../../layouts/adminMenu';
import styles from './DashboardPage.module.css';

const Icon = ({ d, size = 20 }: { d: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);

const accentClass: Record<string, string> = {
  red: styles.accentRed,
  navy: styles.accentNavy,
  amber: styles.accentAmber,
  green: styles.accentGreen,
  violet: styles.accentViolet,
};

export default function DashboardPage() {
  const { user } = useAuth();
  const hora = new Date().getHours();
  const saludo = hora < 12 ? 'Buenos días' : hora < 19 ? 'Buenas tardes' : 'Buenas noches';
  const fecha = new Intl.DateTimeFormat('es-BO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());

  const fechaFmt = fecha.charAt(0).toUpperCase() + fecha.slice(1);
  // Orden del tablero: el área más grande a todo el ancho, luego pares
  const order = ['Gestión del Sitio', 'Gestión Operativa', 'Gestión de Voluntarios', 'Gestión de Usuarios', 'Capacitaciones'];
  const areas = [...adminMenu].sort((a, b) => order.indexOf(a.section) - order.indexOf(b.section));

  const allItems = adminMenu.flatMap(s => s.items);
  const activos = allItems.filter(i => !i.soon).length;
  const pronto = allItems.length - activos;

  const stats = [
    { label: 'Áreas de gestión', value: adminMenu.length, icon: ICONS.grid, accent: 'navy' },
    { label: 'Módulos disponibles', value: activos, icon: 'M9 11l3 3L22 4M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11', accent: 'green' },
    { label: 'En desarrollo', value: pronto, icon: 'M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z', accent: 'amber' },
    { label: 'Nivel de acceso', value: user?.role === 'admin' ? 'Total' : 'Parcial', icon: ICONS.shield, accent: 'red' },
  ];

  return (
    <div className={styles.page}>
      <section className={styles.hero}>
        <div>
          <p className={styles.eyebrow}>Panel de administración</p>
          <h1 className={styles.title}>{saludo}, {user?.nombre?.split(' ')[0]}</h1>
          <p className={styles.subtitle}>
            <span className={styles.date}>{fechaFmt}</span>
            <span className={styles.dot} />
            Gestiona el sitio, los usuarios y la operación del cuerpo de bomberos desde un solo lugar.
          </p>
        </div>
        <div className={styles.heroActions}>
          <Link to="/admin/noticias" className={styles.btnGhost}>
            <Icon d="M12 5v14M5 12h14" size={16} /> Nueva noticia
          </Link>
          <Link to="/admin/usuarios" className={styles.btnPrimary}>
            <Icon d={ICONS.users} size={16} /> Gestionar usuarios
          </Link>
        </div>
      </section>

      <section className={styles.stats}>
        {stats.map(s => (
          <div key={s.label} className={styles.stat}>
            <div className={`${styles.statIcon} ${accentClass[s.accent]}`}><Icon d={s.icon} /></div>
            <div>
              <div className={styles.statValue}>{s.value}</div>
              <div className={styles.statLabel}>{s.label}</div>
            </div>
          </div>
        ))}
      </section>

      <div className={styles.sections}>
        {areas.map(({ section, accent, icon, items }) => (
          <section key={section} className={styles.card}>
            <header className={styles.cardHeader}>
              <div className={`${styles.cardIcon} ${accentClass[accent]}`}><Icon d={icon} /></div>
              <h2 className={styles.cardTitle}>{section}</h2>
              <span className={styles.cardCount}>{items.length} {items.length === 1 ? 'módulo' : 'módulos'}</span>
            </header>
            <div className={styles.tiles}>
              {items.map(({ label, desc, to, icon: itemIcon, soon }) =>
                soon ? (
                  <div key={to} className={`${styles.tile} ${styles.tileDisabled}`}>
                    <div className={styles.tileIcon}><Icon d={itemIcon} size={18} /></div>
                    <div className={styles.tileText}>
                      <span className={styles.tileLabel}>{label}</span>
                      <span className={styles.tileDesc}>{desc}</span>
                    </div>
                    <span className={styles.badgeSoon}>Pronto</span>
                  </div>
                ) : (
                  <Link key={to} to={to} className={styles.tile}>
                    <div className={styles.tileIcon}><Icon d={itemIcon} size={18} /></div>
                    <div className={styles.tileText}>
                      <span className={styles.tileLabel}>{label}</span>
                      <span className={styles.tileDesc}>{desc}</span>
                    </div>
                    <svg className={styles.tileArrow} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="5" y1="12" x2="19" y2="12" /><polyline points="12 5 19 12 12 19" />
                    </svg>
                  </Link>
                )
              )}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
