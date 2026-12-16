import { exigir, hoyBolivia } from './gestion.js';

// Los periodos son meses 'YYYY-MM'; se comparan como texto.
export const esPeriodo = v => typeof v === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(v);
export function periodo(value, nombre = 'Mes') {
  exigir(esPeriodo(value), `${nombre} inválido (use AAAA-MM)`);
  return value;
}
export function sumarMeses(p, n) {
  const [a, m] = p.split('-').map(Number), t = a * 12 + (m - 1) + n;
  return `${Math.floor(t / 12)}-${String(t % 12 + 1).padStart(2, '0')}`;
}
const MESES = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
export const nombrePeriodo = p => `${MESES[Number(p.slice(5, 7)) - 1]} ${p.slice(0, 4)}`;
const mesDe = fecha => (fecha instanceof Date ? fecha.toISOString() : String(fecha)).slice(0, 7);
// Adelantos permitidos: hasta 11 meses después del actual.
export const MESES_ADELANTO = 11;

const redondear = n => Math.round(n * 100) / 100;

/**
 * Estado mensual de un voluntario. Cada mes desde su inicio queda como:
 * pagado · exento · sin_cobro (sin tarifa o tarifa 0) · vencido · pendiente (mes en curso aún no vencido) · adelanto.
 * Un mes puede pagarse en partes: mientras falte saldo conserva su estado (vencido, pendiente o adelanto)
 * y lleva `pagado` (lo abonado) y `saldo` (lo que falta). `monto` es la cuota del mes.
 */
export function calcularEstado({ voluntario, tarifas, pagos, exenciones, hoy = hoyBolivia() }) {
  const actual = hoy.slice(0, 7), dia = Number(hoy.slice(8, 10));
  const ordenadas = [...tarifas].sort((a, b) => a.desde.localeCompare(b.desde));
  const tarifaDe = p => ordenadas.filter(t => t.desde <= p).at(-1);
  // Varios pagos (parciales) pueden corresponder al mismo mes: se suman.
  const pagado = new Map();
  const cuando = p => new Date(p.created_at ?? 0).getTime() || 0;
  for (const p of [...pagos].sort((a, b) => cuando(a) - cuando(b) || (a.id ?? 0) - (b.id ?? 0))) {
    const prev = pagado.get(p.periodo) ?? { monto: 0, comprobantes: [], completo: false };
    prev.monto = redondear(prev.monto + Number(p.monto));
    if (p.comprobante && !prev.comprobantes.includes(p.comprobante)) prev.comprobantes.push(p.comprobante);
    prev.created_at = p.created_at; prev.comprobante = p.comprobante;
    if (p.completo === undefined || Number(p.completo) === 1) prev.completo = true;
    pagado.set(p.periodo, prev);
  }
  const exento = p => exenciones.find(e => e.desde <= p && (!e.hasta || p <= e.hasta));
  const primeraTarifa = ordenadas[0]?.desde;
  const inicio = voluntario.inicio ?? [mesDe(voluntario.created_at), primeraTarifa].filter(Boolean).sort().at(-1);
  const meses = [];
  if (inicio && primeraTarifa) {
    const ultimoPago = pagos.map(p => p.periodo).sort().at(-1);
    const fin = [actual, ultimoPago].filter(Boolean).sort().at(-1);
    for (let p = inicio; p <= sumarMeses(fin, MESES_ADELANTO); p = sumarMeses(p, 1)) {
      const t = tarifaDe(p), pago = pagado.get(p), ex = exento(p);
      const cuota = t ? Number(t.monto) : 0, abonado = pago?.monto ?? 0;
      const mes = { periodo: p, monto: cuota, vence: t ? `${p}-${String(t.dia_vencimiento).padStart(2, '0')}` : null };
      if (pago) Object.assign(mes, { comprobante: pago.comprobante, comprobantes: pago.comprobantes, pagado_at: pago.created_at });
      // Un mes saldado conserva el monto pagado aunque después cambie la tarifa.
      if (pago && (pago.completo || abonado >= cuota - 0.005)) Object.assign(mes, { estado: 'pagado', monto: abonado, pagado: abonado, saldo: 0 });
      else if (ex) Object.assign(mes, { estado: 'exento', motivo: ex.motivo });
      else if (!t || !cuota) mes.estado = 'sin_cobro';
      else {
        mes.estado = p < actual || (p === actual && dia > t.dia_vencimiento) ? 'vencido' : p === actual ? 'pendiente' : 'adelanto';
        Object.assign(mes, { pagado: abonado, saldo: redondear(cuota - abonado) });
        if (abonado > 0) mes.parcial = true;
      }
      // De los meses futuros solo interesan los pagados y los que pueden adelantarse.
      if (p <= actual || ['pagado', 'adelanto'].includes(mes.estado)) meses.push(mes);
    }
  }
  const vencidos = meses.filter(m => m.estado === 'vencido');
  const delMes = meses.find(m => m.periodo === actual);
  const ultimo = [...meses].reverse().find(m => m.comprobante);
  return {
    inicio, meses,
    // Orden obligatorio de cobro: primero lo más antiguo, luego el mes en curso y los adelantos.
    // `monto` es lo que falta pagar de ese mes (la cuota menos lo ya abonado).
    por_cobrar: meses.filter(m => ['vencido', 'pendiente', 'adelanto'].includes(m.estado))
      .map(m => ({ periodo: m.periodo, monto: m.saldo, cuota: m.monto, pagado: m.pagado, estado: m.estado })),
    meses_vencidos: vencidos.length,
    deuda: redondear(vencidos.reduce((s, m) => s + m.saldo, 0)),
    mes_actual: delMes ? { periodo: delMes.periodo, estado: delMes.estado, monto: delMes.monto, vence: delMes.vence,
      pagado: delMes.pagado ?? 0, saldo: delMes.saldo ?? 0 } : null,
    ultimo_pago: ultimo ? { periodo: ultimo.periodo, comprobante: ultimo.comprobante, parcial: !!ultimo.parcial } : null,
    estado: vencidos.length ? 'debe' : 'al_dia',
  };
}

/**
 * Reparte un monto entre los meses por cobrar, en orden (el más antiguo primero).
 * El último mes alcanzado puede quedar pagado en parte.
 */
export function repartirPago(porCobrar, monto) {
  let resto = Math.round(Number(monto) * 100);
  const aplicado = [];
  for (const m of porCobrar) {
    if (resto <= 0) break;
    const saldo = Math.round(m.monto * 100), parte = Math.min(saldo, resto);
    if (parte <= 0) continue;
    aplicado.push({ periodo: m.periodo, monto: parte / 100, completo: parte === saldo, saldo: (saldo - parte) / 100 });
    resto -= parte;
  }
  return { aplicado, sobrante: resto / 100 };
}

// Pagan mensualidad todos los miembros (cualquier rol, también jefes y directiva, y quien tenga
// un segundo rol), salvo la cuenta técnica de administración y los postulantes.
export const ROLES_SIN_MENSUALIDAD = ['admin', 'postulante'];
export const SQL_MIEMBRO = `(u.role NOT IN ('admin','postulante') OR COALESCE(u.role2,'') NOT IN ('','admin','postulante'))`;
// Solo pagan los miembros activos y pasivos; baja, cooperador y comisión quedan fuera.
export const ESTADOS_COBRABLES = ['activo', 'pasiva'];
export const SQL_COBRABLE = `u.activo=1 AND COALESCE(u.estado_personal,'activo') IN ('activo','pasiva')`;
// Orden por antigüedad: más años de antigüedad primero; a igual antigüedad, el registrado antes.
export const SQL_ORDEN_ANTIGUEDAD = `COALESCE(u.antiguedad_anios,0) DESC, u.created_at, u.id`;

export function crearMensualidades(pool) {
  const VOLUNTARIOS = `SELECT u.id,u.nombre,u.apellido_paterno,u.apellido_materno,u.carnet_identidad,u.grado,u.email,u.created_at,
    COALESCE(u.estado_personal,'activo') estado_personal,u.role,u.role2,COALESCE(u.antiguedad_anios,0) antiguedad_anios,c.inicio
    FROM users u LEFT JOIN fin_mensualidad_voluntarios c ON c.voluntario_id=u.id WHERE ${SQL_MIEMBRO}`;
  async function datos(db, ids) {
    const filtro = ids ? ` AND u.id IN (?)` : ` AND ${SQL_COBRABLE}`;
    const [voluntarios] = await db.query(`${VOLUNTARIOS}${filtro} ORDER BY ${SQL_ORDEN_ANTIGUEDAD}`, ids ? [ids] : []);
    if (!voluntarios.length) return { voluntarios, tarifas: [], pagos: [], exenciones: [] };
    const lista = voluntarios.map(v => v.id);
    const [[tarifas], [pagos], [exenciones]] = await Promise.all([
      db.query('SELECT desde,monto,dia_vencimiento FROM fin_mensualidad_tarifas'),
      db.query(`SELECT p.id,p.voluntario_id,p.periodo,p.monto,p.completo,p.created_at,m.comprobante FROM fin_mensualidad_pagos p
        JOIN fin_movimientos m ON m.id=p.movimiento_id WHERE p.voluntario_id IN (?)`, [lista]),
      db.query('SELECT id,voluntario_id,desde,hasta,motivo,created_at FROM fin_mensualidad_exenciones WHERE voluntario_id IN (?) ORDER BY desde', [lista]),
    ]);
    return { voluntarios, tarifas, pagos, exenciones };
  }
  const nombre = v => [v.nombre, v.apellido_paterno, v.apellido_materno].filter(Boolean).join(' ');
  async function estados(db, ids, hoy) {
    const d = await datos(db, ids);
    return d.voluntarios.map(v => {
      const pagos = d.pagos.filter(p => p.voluntario_id === v.id), exenciones = d.exenciones.filter(e => e.voluntario_id === v.id);
      return { voluntario: { id: v.id, nombre: nombre(v), ci: v.carnet_identidad, grado: v.grado, email: v.email,
          estado_personal: v.estado_personal, roles: [v.role, v.role2].filter(Boolean),
          antiguedad_anios: Number(v.antiguedad_anios), ingreso: v.created_at, cobrable: ESTADOS_COBRABLES.includes(v.estado_personal) },
        exenciones, configuracion: { inicio: v.inicio ?? null }, ...calcularEstado({ voluntario: v, tarifas: d.tarifas, pagos, exenciones, hoy }) };
    });
  }
  return {
    estados,
    async estado(db, id, hoy) {
      exigir(Number.isInteger(Number(id)) && Number(id) > 0, 'Voluntario no encontrado', 404);
      const [e] = await estados(db, [Number(id)], hoy);
      exigir(e, 'Voluntario no encontrado', 404); return e;
    },
  };
}
