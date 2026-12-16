import { useEffect, useState } from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import RoleSwitcher from './RoleSwitcher';

interface Props {
  allowedRoles: string[];
}

export default function ProtectedRoute({ allowedRoles }: Props) {
  const { user, loading, cambiarRol } = useAuth();
  const [cambioFallido, setCambioFallido] = useState(false);

  // Usuario con dos roles que entra a un portal de su otro rol: se activa ese rol.
  const permitido = !!user && allowedRoles.includes(user.role);
  const alterno = !permitido && user ? (user.roles ?? []).find(r => allowedRoles.includes(r)) : undefined;

  useEffect(() => {
    if (alterno && !cambioFallido) cambiarRol(alterno).catch(() => setCambioFallido(true));
  }, [alterno, cambioFallido, cambiarRol]);

  if (loading) return null;
  if (alterno && !cambioFallido) return null;
  if (!user || !permitido) return <Navigate to="/login" replace />;

  return (
    <>
      <Outlet />
      <RoleSwitcher />
    </>
  );
}
