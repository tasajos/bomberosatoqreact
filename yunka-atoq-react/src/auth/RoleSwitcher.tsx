import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { roleHome } from '../utils/roleHome';
import { roleLabel } from '../utils/roleLabel';
import styles from './RoleSwitcher.module.css';

/** Botón flotante para usuarios con dos roles: muestra el rol activo y permite cambiar al otro. */
export default function RoleSwitcher() {
  const { user, cambiarRol } = useAuth();
  const navigate = useNavigate();
  const [cambiando, setCambiando] = useState(false);
  const [error, setError] = useState('');

  const otros = (user?.roles ?? []).filter(r => r !== user?.role);
  if (!user || otros.length === 0) return null;

  async function cambiar(role: string) {
    setCambiando(true); setError('');
    try {
      const u = await cambiarRol(role);
      navigate(roleHome(u.role));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo cambiar de rol');
    } finally { setCambiando(false); }
  }

  return (
    <div className={styles.switcher} role="group" aria-label="Cambiar de rol">
      <span className={styles.actual}>
        Rol activo<strong>{roleLabel(user.role)}</strong>
      </span>
      {otros.map(r => (
        <button key={r} type="button" className={styles.boton} disabled={cambiando} onClick={() => cambiar(r)}>
          {cambiando ? 'Cambiando…' : `Cambiar a ${roleLabel(r)}`}
        </button>
      ))}
      {error && <span className={styles.error}>{error}</span>}
    </div>
  );
}
