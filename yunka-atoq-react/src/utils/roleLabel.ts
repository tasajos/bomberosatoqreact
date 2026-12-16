const LABELS: Record<string, string> = {
  admin: 'Administrador', presidente: 'Presidente', coordinador: 'Coordinador', fundador: 'Fundador',
  jefe_operaciones: 'Jefe de Operaciones', jefe_personal: 'Jefe de Personal', jefe_logistica: 'Jefe de Logística',
  jefe_marketing: 'Jefe de Marketing', jefe_enlaces: 'Jefe de Enlaces', jefe_finanzas: 'Jefe de Finanzas',
  voluntario: 'Voluntario', postulante: 'Postulante',
};

export function roleLabel(role: string) {
  return LABELS[role] ?? role.replaceAll('_', ' ');
}
