import { useEffect, useState } from 'react';
import { Outlet, NavLink, Link, useLocation, useNavigate } from 'react-router-dom';
import AdminHeader from '../components/admin/AdminHeader';
import { useAuth } from '../context/AuthContext';
import { adminMenu, ICONS } from './adminMenu';
import styles from './AdminLayout.module.css';

const Icon = ({ d, size = 18 }: { d: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"
    className={styles.navIcon} aria-hidden="true">
    <path d={d} />
  </svg>
);

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const initials = user?.nombre
    ? user.nombre.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase()
    : 'A';

  return (
    <div className={styles.sidebarInner}>
      <Link to="/admin/dashboard" className={styles.brand} onClick={onNavigate}>
        <img src="/yunka_atoq_log.png" alt="" />
        <span className={styles.brandText}>
          <span className={styles.brandName}>Yunka Atoq</span>
          <span className={styles.brandSub}>Consola de administración</span>
        </span>
      </Link>

      <nav className={styles.nav} aria-label="Menú de administración">
        <NavLink to="/admin/dashboard" onClick={onNavigate}
          className={({ isActive }) => `${styles.navLink} ${isActive ? styles.navLinkActive : ''}`}>
          <Icon d={ICONS.grid} />
          <span>Tablero</span>
        </NavLink>

        {adminMenu.map(({ section, items }) => (
          <div key={section} className={styles.navGroup}>
            <div className={styles.navGroupTitle}>{section}</div>
            {items.map(({ label, to, icon, soon }) =>
              soon ? (
                <span key={to} className={`${styles.navLink} ${styles.navLinkDisabled}`} title="Próximamente">
                  <Icon d={icon} />
                  <span>{label}</span>
                  <span className={styles.soon}>Pronto</span>
                </span>
              ) : (
                <NavLink key={to} to={to} onClick={onNavigate}
                  className={({ isActive }) => `${styles.navLink} ${isActive ? styles.navLinkActive : ''}`}>
                  <Icon d={icon} />
                  <span>{label}</span>
                </NavLink>
              )
            )}
          </div>
        ))}
      </nav>

      <div className={styles.sidebarFooter}>
        <div className={styles.userCard}>
          <div className={styles.avatar}>{initials}</div>
          <div className={styles.userMeta}>
            <span className={styles.userName}>{user?.nombre}</span>
            <span className={styles.userRole}>{user?.role === 'admin' ? 'Super administrador' : user?.role}</span>
          </div>
          <button className={styles.logoutBtn} title="Cerrar sesión" aria-label="Cerrar sesión"
            onClick={() => { logout(); navigate('/'); }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4" /><polyline points="16 17 21 12 16 7" /><line x1="21" y1="12" x2="9" y2="12" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}

export default function AdminLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => { setMobileOpen(false); }, [pathname]);

  return (
    <div className={styles.shell}>
      <aside className={styles.sidebar}>
        <Sidebar />
      </aside>

      {mobileOpen && (
        <div className={styles.backdrop} onClick={() => setMobileOpen(false)}>
          <aside className={styles.mobileSidebar} onClick={e => e.stopPropagation()}>
            <Sidebar onNavigate={() => setMobileOpen(false)} />
          </aside>
        </div>
      )}

      <div className={styles.content}>
        <AdminHeader onMenu={() => setMobileOpen(true)} />
        <main className={styles.main}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
