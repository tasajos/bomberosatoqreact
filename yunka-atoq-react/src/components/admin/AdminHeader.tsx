import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { findMenuItem } from '../../layouts/adminMenu';
import styles from './AdminHeader.module.css';

export default function AdminHeader({ onMenu }: { onMenu?: () => void }) {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const match = findMenuItem(pathname);

  const section = match ? match.section.section : 'Administración';
  const title = match ? match.item.label : 'Tablero';

  const initials = user?.nombre
    ? user.nombre.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase()
    : 'A';

  return (
    <header className={styles.header}>
      <div className={styles.left}>
        <button className={styles.menuBtn} onClick={onMenu} aria-label="Abrir menú">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <line x1="3" y1="6" x2="21" y2="6" /><line x1="3" y1="12" x2="21" y2="12" /><line x1="3" y1="18" x2="21" y2="18" />
          </svg>
        </button>
        <div className={styles.crumbs}>
          <span className={styles.crumbSection}>{section}</span>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={styles.crumbSep}>
            <polyline points="9 18 15 12 9 6" />
          </svg>
          <span className={styles.crumbTitle}>{title}</span>
        </div>
      </div>

      <div className={styles.right}>
        <Link to="/" className={styles.siteBtn} target="_blank" rel="noopener">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M18 13v6a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2h6" /><polyline points="15 3 21 3 21 9" /><line x1="10" y1="14" x2="21" y2="3" />
          </svg>
          <span>Ver sitio</span>
        </Link>
        <span className={styles.divider} />
        <div className={styles.user}>
          <div className={styles.avatar}>{initials}</div>
          <div className={styles.userMeta}>
            <span className={styles.userName}>{user?.nombre}</span>
            <span className={styles.userRole}>{user?.role === 'admin' ? 'Super admin' : user?.role}</span>
          </div>
        </div>
      </div>
    </header>
  );
}
