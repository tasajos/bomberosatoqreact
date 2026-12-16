import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { fixture } from './gestionFixture.js';
import { monto, fecha, hoyBolivia } from '../services/gestion.js';
import { calcularEstado, sumarMeses, nombrePeriodo, repartirPago } from '../services/mensualidades.js';
import { crearProcesadorCorreos } from '../services/gestionCorreos.js';

test('validación monetaria exacta y fechas reales',()=>{
  for(const n of [0,-1,'NaN','1e3','0.001',true,null,'10000000000','Infinity',''])assert.throws(()=>monto(n));
  assert.equal(monto('123.45'),'123.45');assert.equal(monto(1),'1.00');
  for(const d of ['2026-02-30','2026-13-01','hoy'])assert.throws(()=>fecha(d));
  assert.equal(fecha('2028-02-29'),'2028-02-29');
});

test('mensualidades: meses vencidos, exentos, pagados, tarifas y adelantos',()=>{
  assert.equal(sumarMeses('2026-11',3),'2027-02');assert.equal(sumarMeses('2026-01',-1),'2025-12');
  assert.equal(nombrePeriodo('2026-09'),'septiembre 2026');
  const tarifas=[{desde:'2026-06',monto:'20.00',dia_vencimiento:10},{desde:'2026-09',monto:'25.00',dia_vencimiento:10}];
  const base={voluntario:{created_at:new Date('2026-01-15T12:00:00Z'),inicio:null},tarifas,hoy:'2026-10-21'};
  const e=calcularEstado({...base,pagos:[{periodo:'2026-06',monto:'20.00',comprobante:'FIN009'}],exenciones:[{desde:'2026-07',hasta:'2026-07',motivo:'Licencia'}]});
  assert.equal(e.inicio,'2026-06');
  assert.deepEqual(e.meses.filter(m=>m.periodo<='2026-10').map(m=>m.estado),['pagado','exento','vencido','vencido','vencido']);
  assert.equal(e.deuda,70);assert.equal(e.meses_vencidos,3);assert.equal(e.estado,'debe');
  assert.deepEqual(e.por_cobrar.slice(0,3).map(m=>m.periodo),['2026-08','2026-09','2026-10']);
  assert.equal(e.por_cobrar.length,3+11);assert.equal(e.por_cobrar.at(-1).estado,'adelanto');
  // Antes del día de vencimiento, el mes en curso está pendiente pero el voluntario sigue al día.
  const alDia=calcularEstado({...base,voluntario:{...base.voluntario,inicio:'2026-10'},pagos:[],exenciones:[],hoy:'2026-10-05'});
  assert.equal(alDia.estado,'al_dia');assert.equal(alDia.mes_actual.estado,'pendiente');
  assert.equal(calcularEstado({...base,tarifas:[],pagos:[],exenciones:[]}).meses.length,0);
});

test('mensualidades: pagos parciales y adelantos a cuenta',()=>{
  const tarifas=[{desde:'2026-06',monto:'20.00',dia_vencimiento:10}];
  const base={voluntario:{created_at:new Date('2026-01-15T12:00:00Z'),inicio:'2026-09'},tarifas,exenciones:[],hoy:'2026-10-21'};
  // Septiembre pagado en dos partes, octubre con 5 a cuenta y diciembre adelantado en parte.
  const e=calcularEstado({...base,pagos:[
    {id:1,periodo:'2026-09',monto:'8.00',completo:0,comprobante:'FIN001',created_at:new Date('2026-09-01')},
    {id:2,periodo:'2026-09',monto:'12.00',completo:1,comprobante:'FIN002',created_at:new Date('2026-09-20')},
    {id:3,periodo:'2026-10',monto:'5.00',completo:0,comprobante:'FIN003',created_at:new Date('2026-10-02')},
    {id:4,periodo:'2026-12',monto:'7.50',completo:0,comprobante:'FIN004',created_at:new Date('2026-10-03')}]});
  const sep=e.meses.find(m=>m.periodo==='2026-09'),oct=e.meses.find(m=>m.periodo==='2026-10'),dic=e.meses.find(m=>m.periodo==='2026-12');
  assert.equal(sep.estado,'pagado');assert.deepEqual(sep.comprobantes,['FIN001','FIN002']);
  assert.equal(oct.estado,'vencido');assert.equal(oct.pagado,5);assert.equal(oct.saldo,15);assert.equal(oct.parcial,true);
  assert.equal(e.deuda,15);assert.equal(e.mes_actual.saldo,15);
  assert.equal(dic.estado,'adelanto');assert.equal(dic.saldo,12.5);
  assert.deepEqual(e.por_cobrar.slice(0,3).map(m=>[m.periodo,m.monto]),[['2026-10',15],['2026-11',20],['2026-12',12.5]]);
  // Un mes saldado no se reabre si después sube la tarifa.
  const sube=calcularEstado({...base,tarifas:[...tarifas,{desde:'2026-11',monto:'30.00',dia_vencimiento:10}],
    pagos:[{periodo:'2026-11',monto:'20.00',completo:1,comprobante:'FIN005'}]});
  assert.equal(sube.meses.find(m=>m.periodo==='2026-11').estado,'pagado');
  const r=repartirPago(e.por_cobrar,'40');
  assert.deepEqual(r.aplicado.map(m=>[m.periodo,m.monto,m.completo]),[['2026-10',15,true],['2026-11',20,true],['2026-12',5,false]]);
  assert.equal(r.aplicado.at(-1).saldo,7.5);assert.equal(r.sobrante,0);
  assert.equal(repartirPago([{periodo:'2026-10',monto:10}],'12.5').sobrante,2.5);
});

test('flujos completos, roles, concurrencia y correos persistentes', {skip:process.env.GESTION_TEST_LOCAL!=='1'},async t=>{
  const f=await fixture();t.after(f.close);
  async function api(role,path,body,expected=200,key=randomUUID(),method=body===undefined?'GET':'POST'){
    const res=await fetch(`${f.url}${path}`,{method,headers:{Authorization:`Bearer ${f.tokens[role]}`,'Content-Type':'application/json','Idempotency-Key':key},body:body===undefined?undefined:JSON.stringify(body)});
    const data=await res.json();assert.equal(res.status,expected,`${role} ${path}: ${JSON.stringify(data)}`);return data;
  }
  await t.test('permisos y validación',async()=>{
    await api('voluntario','/gestion/finanzas',undefined,403);
    await api('logistica','/gestion/movimientos',{tipo:'ingreso',monto:100,detalle:'No permitido'},403);
    await api('finanzas','/gestion/movimientos',{tipo:'ingreso',monto:-1,detalle:'Inválido'},400);
    await api('admin','/gestion/equipos',{codigo:'X'},403);
  });
  await t.test('caja, reservas y concurrencia',async()=>{
    const key=randomUUID();const body={tipo:'ingreso',monto:'1000.00',detalle:'Saldo inicial'};
    const results=await Promise.all(Array.from({length:4},()=>api('finanzas','/gestion/movimientos',body,200,key)));
    assert.equal(new Set(results.map(r=>r.id)).size,1);assert.equal(results[0].comprobante,'FIN001');
    await api('finanzas','/gestion/movimientos',{...body,monto:5},409,key);
    const [c]=await f.pool.query("INSERT INTO campanias (nombre,estado) VALUES ('Campaña de pruebas','activa')");
    await api('finanzas','/gestion/reservas',{destino:'campania',campania_id:c.insertId,monto:200,detalle:'Campaña'});
    const reserva=await api('finanzas','/gestion/reservas',{destino:'vehiculo',monto:300,detalle:'Vehículo'});assert.equal(reserva.comprobante,'FIN003');
    await api('finanzas','/gestion/movimientos',{tipo:'egreso',monto:501,detalle:'Excede disponible'},409);
    const responses=await Promise.all([1,2].map(()=>fetch(`${f.url}/gestion/movimientos`,{method:'POST',headers:{Authorization:`Bearer ${f.tokens.finanzas}`,'Content-Type':'application/json','Idempotency-Key':randomUUID()},body:JSON.stringify({tipo:'egreso',monto:400,detalle:'Egreso concurrente'})})));
    assert.deepEqual(responses.map(r=>r.status).sort(),[200,409]);
    const resumen=(await api('finanzas','/gestion/finanzas')).resumen;
    assert.equal(resumen.saldo,600);assert.equal(resumen.reservado,500);assert.equal(resumen.disponible,100);
    await api('finanzas',`/gestion/reservas/${reserva.id}/liberar`,{motivo:'Reprogramación'});
    await api('finanzas',`/gestion/reservas/${reserva.id}/liberar`,{motivo:'Duplicado'},409);
    const vr=await api('presidente','/gestion/vouchers/FIN003');
    assert.equal(vr.clase,'reserva');assert.equal(vr.estado,'liberada');assert.equal(vr.liberada_motivo,'Reprogramación');
    await api('voluntario','/gestion/vouchers/FIN003',undefined,404);
    // El egreso concurrente rechazado no consume número: la secuencia queda sin huecos.
    const [cods]=await f.pool.query('SELECT comprobante c FROM fin_movimientos UNION ALL SELECT comprobante FROM fin_reservas ORDER BY c');
    assert.deepEqual(cods.map(r=>r.c),['FIN001','FIN002','FIN003','FIN004']);
  });
  let solicitudId,movimientoId;
  await t.test('doble autorización, desembolso único y voucher privado',async()=>{
    const s=await api('voluntario','/gestion/solicitudes',{tipo:'egreso',concepto:'viaje',monto:150,detalle:'Viaje a capacitación'});solicitudId=s.id;
    await api('presidente',`/gestion/solicitudes/${s.id}/presidencia`,{accion:'aprobar'},409);
    await api('voluntario',`/gestion/solicitudes/${s.id}/finanzas`,{accion:'aprobar'},403);
    await api('finanzas',`/gestion/solicitudes/${s.id}/ejecutar`,{referencia:'Sin autorizar'},409);
    await api('finanzas',`/gestion/solicitudes/${s.id}/finanzas`,{accion:'aprobar'});
    assert.equal((await api('finanzas','/gestion/finanzas')).resumen.comprometido,150);
    await api('presidente',`/gestion/solicitudes/${s.id}/presidencia`,{accion:'aprobar'});
    const m=await api('finanzas',`/gestion/solicitudes/${s.id}/ejecutar`,{referencia:'Transferencia 001'});movimientoId=m.id;
    await api('finanzas',`/gestion/solicitudes/${s.id}/ejecutar`,{referencia:'Duplicado'},409);
    assert.equal(m.comprobante,'FIN005');
    const voucher=await api('voluntario',`/gestion/vouchers/${m.comprobante}`);
    assert.equal(voucher.monto,'150.00');assert.equal(voucher.clase,'egreso');assert.equal(voucher.beneficiario,'Prueba voluntario Test');
    assert.ok(voucher.finanzas_nombre&&voucher.finanzas_fecha&&voucher.presidencia_nombre&&voucher.presidencia_fecha);
    assert.equal(voucher.detalle,'Viaje a capacitación');assert.equal(voucher.solicitante_id,undefined);
    await api('otro',`/gestion/vouchers/${m.comprobante}`,undefined,404);
    await api('voluntario','/gestion/vouchers/FIN001',undefined,404);
    assert.equal((await api('finanzas','/gestion/vouchers/fin001')).clase,'ingreso');
    assert.equal((await api('otro','/gestion/solicitudes')).length,0);
    assert.equal((await api('finanzas','/gestion/finanzas')).resumen.comprometido,0);
    const [[count]]=await f.pool.query('SELECT COUNT(*) n FROM fin_movimientos WHERE solicitud_id=?',[s.id]);assert.equal(count.n,1);
  });
  await t.test('rechazo libera fondos, apoyo de ingreso espera recepción real',async()=>{
    const s=await api('voluntario','/gestion/solicitudes',{concepto:'apoyo',monto:50,detalle:'Apoyo de prueba'});
    await api('finanzas',`/gestion/solicitudes/${s.id}/finanzas`,{accion:'aprobar'});
    await api('presidente',`/gestion/solicitudes/${s.id}/presidencia`,{accion:'rechazar',motivo:'Actividad cancelada'});
    assert.equal((await api('finanzas','/gestion/finanzas')).resumen.comprometido,0);
    const ingreso=await api('finanzas','/gestion/solicitudes',{tipo:'ingreso',concepto:'apoyo',monto:200,detalle:'Apoyo de institución'});
    await api('finanzas',`/gestion/solicitudes/${ingreso.id}/finanzas`,{accion:'aprobar'});
    const antes=(await api('finanzas','/gestion/finanzas')).resumen.saldo;
    await api('presidente',`/gestion/solicitudes/${ingreso.id}/presidencia`,{accion:'aprobar'});
    assert.equal((await api('finanzas','/gestion/finanzas')).resumen.saldo,antes);
    await api('finanzas',`/gestion/solicitudes/${ingreso.id}/ejecutar`,{referencia:'Ingreso 002'});
    assert.equal((await api('finanzas','/gestion/finanzas')).resumen.saldo,antes+200);
  });
  let prestamoId;
  await t.test('inventario, exclusividad, autorización y devolución',async()=>{
    const e=await api('logistica','/gestion/equipos',{codigo:'RAD-001',nombre:'Radio portátil',tipo:'Comunicaciones',estado:'bueno'});
    const p=await api('logistica','/gestion/prestamos',{equipo_id:e.id,voluntario_id:f.ids.voluntario,fecha_devolucion:'2099-12-31',motivo:'Guardia'});prestamoId=p.id;
    await api('logistica','/gestion/prestamos',{equipo_id:e.id,voluntario_id:f.ids.otro,fecha_devolucion:'2099-12-31',motivo:'Duplicado'},409);
    await api('logistica',`/gestion/equipos/${e.id}/estado`,{estado:'baja',motivo:'No puede retirarse'},409);
    await api('logistica',`/gestion/prestamos/${p.id}/presidencia`,{accion:'aprobar'},403);
    await api('presidente',`/gestion/prestamos/${p.id}/presidencia`,{accion:'aprobar'});
    assert.equal((await api('voluntario','/gestion/prestamos'))[0].estado,'autorizado');
    assert.equal((await api('otro','/gestion/prestamos')).length,0);
    assert.equal(Number((await api('logistica','/gestion/logistica')).resumen[0].prestados),1);
    // Vencimiento controlado para probar el recordatorio sin esperar días.
    await f.pool.query('UPDATE log_prestamos SET fecha_devolucion=CURDATE() WHERE id=?',[p.id]);
    const enviados=[];const worker=crearProcesadorCorreos(f.pool,f.gestion,async c=>{enviados.push(c);});
    await worker();await worker();
    assert.equal(enviados.filter(c=>c.evento===`prestamo:${p.id}:aviso-proximo`).length,3);
    await api('logistica',`/gestion/prestamos/${p.id}/devolver`,{estado:'regular',motivo:'Recibido con desgaste'});
    await api('logistica',`/gestion/prestamos/${p.id}/devolver`,{estado:'regular',motivo:'Duplicado'},409);
    await api('logistica',`/gestion/equipos/${e.id}/estado`,{estado:'baja',motivo:'Fin de vida útil'});
    await api('logistica','/gestion/prestamos',{equipo_id:e.id,voluntario_id:f.ids.otro,fecha_devolucion:'2099-12-31',motivo:'No disponible'},409);
    assert.equal(Number((await api('logistica','/gestion/logistica')).resumen[0].bajas),1);
  });
  await t.test('cola con tres destinatarios, fallo SMTP y reintento sin duplicar el registro',async()=>{
    const [correos]=await f.pool.query('SELECT * FROM gestion_correos WHERE evento=?',[`solicitud:${solicitudId}:registrada`]);
    assert.deepEqual(correos.map(c=>c.destinatario).sort(),['finanzas@example.invalid','presidente@example.invalid','voluntario@example.invalid']);
    const s=await api('voluntario','/gestion/solicitudes',{concepto:'instruccion',monto:20,detalle:'Instrucción semanal'});
    // Conceptos ampliados y «Otro» con detalle obligatorio.
    await api('voluntario','/gestion/solicitudes',{concepto:'otro',monto:15,detalle:'Sin especificar'},400);
    await api('voluntario','/gestion/solicitudes',{concepto:'inventado',monto:15,detalle:'X'},400);
    const otra=await api('voluntario','/gestion/solicitudes',{concepto:'otro',concepto_otro:'Impresión de manuales',monto:15,detalle:'Material para curso'});
    await api('voluntario','/gestion/solicitudes',{concepto:'combustible',monto:15,detalle:'Traslado a la operación'});
    assert.equal((await api('voluntario','/gestion/solicitudes')).find(x=>x.id===otra.id).concepto_otro,'Impresión de manuales');
    const fail=crearProcesadorCorreos(f.pool,f.gestion,async()=>{throw new Error('SMTP fuera de servicio');});await fail();
    const [[fallo]]=await f.pool.query('SELECT * FROM gestion_correos WHERE evento=? LIMIT 1',[`solicitud:${s.id}:registrada`]);assert.equal(fallo.intentos,1);assert.equal(fallo.enviado_at,null);
    await f.pool.query('UPDATE gestion_correos SET proximo_intento=NOW() WHERE enviado_at IS NULL');
    await crearProcesadorCorreos(f.pool,f.gestion,async()=>{})();
    const [[ok]]=await f.pool.query('SELECT * FROM gestion_correos WHERE id=?',[fallo.id]);assert.ok(ok.enviado_at);assert.equal(ok.intentos,2);
    const [[audit]]=await f.pool.query("SELECT COUNT(*) n FROM gestion_eventos WHERE entidad IN ('solicitud','prestamo')");assert.ok(audit.n>=10);
    assert.ok(movimientoId&&prestamoId);
  });
  await t.test('destinos de reserva configurables',async()=>{
    const d=await api('finanzas','/gestion/destinos',{nombre:'Equipos de Rescate Acuático'});assert.equal(d.clave,'equipos-de-rescate-acuatico');
    await api('finanzas','/gestion/destinos',{nombre:'Equipos de rescate acuático'},409);
    await api('presidente','/gestion/destinos',{nombre:'Sin permiso'},403);
    await api('finanzas','/gestion/finanzas').then(async()=>{await api('finanzas','/gestion/movimientos',{tipo:'ingreso',monto:100,detalle:'Fondos para destinos'});});
    const r=await api('finanzas','/gestion/reservas',{destino:d.clave,monto:10,detalle:'Chalecos'});
    assert.equal((await api('finanzas',`/gestion/vouchers/${r.comprobante}`)).destino_nombre,'Equipos de Rescate Acuático');
    await api('finanzas',`/gestion/destinos/${d.clave}/estado`,{activo:false});
    await api('finanzas','/gestion/reservas',{destino:d.clave,monto:10,detalle:'Inactivo'},400);
    await api('finanzas','/gestion/reservas',{destino:'campania',monto:10,detalle:'Sin campaña'},400);
  });
  await t.test('mensualidades: configuración, deuda, cobro ordenado y voucher compartido',async()=>{
    const actual=hoyBolivia().slice(0,7),m=n=>sumarMeses(actual,n);
    await api('voluntario','/gestion/mensualidades',undefined,403);
    await api('finanzas','/gestion/mensualidades/tarifas',{desde:m(-3),monto:'15',dia_vencimiento:28});
    await api('finanzas','/gestion/mensualidades/tarifas',{desde:m(-3),monto:'20',dia_vencimiento:29},400);
    await api('finanzas',`/gestion/mensualidades/voluntarios/${f.ids.voluntario}/inicio`,{inicio:m(-3)});
    await api('finanzas',`/gestion/mensualidades/voluntarios/${f.ids.otro}/exenciones`,{desde:m(-12),motivo:'Beca institucional'});
    const general=await api('presidente','/gestion/mensualidades');
    const v=general.voluntarios.find(x=>x.voluntario.id===f.ids.voluntario),o=general.voluntarios.find(x=>x.voluntario.id===f.ids.otro);
    assert.equal(v.estado,'debe');assert.equal(v.meses_vencidos,3);assert.equal(v.deuda,45);assert.equal(o.estado,'al_dia');
    await api('finanzas','/gestion/mensualidades/cobros',{voluntario_id:f.ids.voluntario,periodos:[m(-2)]},409);
    await api('finanzas','/gestion/mensualidades/cobros',{voluntario_id:f.ids.otro,periodos:[m(-1)]},409);
    const c=await api('finanzas','/gestion/mensualidades/cobros',{voluntario_id:f.ids.voluntario,periodos:[m(-3),m(-2)],referencia:'Efectivo'});
    await api('finanzas','/gestion/mensualidades/cobros',{voluntario_id:f.ids.voluntario,periodos:[m(-3)]},409);
    const mio=await api('voluntario','/gestion/mi-mensualidad');
    assert.equal(mio.meses_vencidos,1);assert.equal(mio.deuda,15);
    assert.deepEqual(mio.meses.filter(x=>x.estado==='pagado').map(x=>x.comprobante),[c.comprobante,c.comprobante]);
    const voucher=await api('voluntario',`/gestion/vouchers/${c.comprobante}`);
    assert.equal(voucher.clase,'ingreso');assert.equal(voucher.monto,'30.00');assert.equal(voucher.beneficiario,'Prueba voluntario Test');
    assert.deepEqual(voucher.periodos.map(x=>x.periodo),[m(-3),m(-2)]);
    await api('otro',`/gestion/vouchers/${c.comprobante}`,undefined,404);
    await api('finanzas','/gestion/mensualidades/tarifas',{desde:m(-2),monto:'30',dia_vencimiento:10},409);
    await api('finanzas',`/gestion/mensualidades/voluntarios/${f.ids.voluntario}/inicio`,{inicio:m(-1)},409);
    const [[correo]]=await f.pool.query('SELECT COUNT(*) n FROM gestion_correos WHERE evento=?',[`mensualidad:${c.id}:pagada`]);assert.ok(correo.n>=2);
    const pagado=await api('finanzas','/gestion/mensualidades/cobros',{voluntario_id:f.ids.voluntario,periodos:[m(-1),m(0),m(1)]});
    const al=await api('voluntario','/gestion/mi-mensualidad');assert.equal(al.estado,'al_dia');assert.equal(al.ultimo_pago.periodo,m(1));
    assert.ok(pagado.comprobante);
    // Pagos a cuenta: 25 Bs cubren el mes 2 (15) y dejan 10 a cuenta del mes 3; luego se salda con 5.
    const parcial=await api('finanzas','/gestion/mensualidades/cobros',{voluntario_id:f.ids.voluntario,monto:'25'});
    let mm=await api('voluntario','/gestion/mi-mensualidad');
    const m3=mm.meses.find(x=>x.periodo===m(3));
    assert.equal(mm.meses.find(x=>x.periodo===m(2)).estado,'pagado');assert.equal(m3.estado,'adelanto');assert.equal(m3.pagado,10);assert.equal(m3.saldo,5);
    assert.equal(mm.por_cobrar[0].periodo,m(3));assert.equal(mm.por_cobrar[0].monto,5);
    assert.deepEqual((await api('finanzas',`/gestion/vouchers/${parcial.comprobante}`)).periodos.map(x=>[x.periodo,x.monto]),[[m(2),'15.00'],[m(3),'10.00']]);
    await api('finanzas','/gestion/mensualidades/cobros',{voluntario_id:f.ids.voluntario,monto:'0'},400);
    await api('finanzas','/gestion/mensualidades/cobros',{voluntario_id:f.ids.voluntario,monto:'100000'},409);
    await api('finanzas','/gestion/mensualidades/cobros',{voluntario_id:f.ids.voluntario,periodos:[m(3)]});
    mm=await api('voluntario','/gestion/mi-mensualidad');assert.equal(mm.meses.find(x=>x.periodo===m(3)).estado,'pagado');assert.equal(mm.meses.find(x=>x.periodo===m(3)).monto,15);
    // Todos los miembros pagan (jefes incluidos, no admin) y la lista va por antigüedad.
    await f.pool.query('UPDATE users SET antiguedad_anios=5 WHERE id=?',[f.ids.finanzas]);
    const lista=(await api('finanzas','/gestion/mensualidades')).voluntarios.map(x=>x.voluntario.id);
    assert.equal(lista[0],f.ids.finanzas);assert.ok(lista.includes(f.ids.logistica));assert.ok(!lista.includes(f.ids.admin));
    assert.equal((await api('finanzas','/gestion/mi-mensualidad')).voluntario.id,f.ids.finanzas);
    await api('admin','/gestion/mi-mensualidad',undefined,403);
    // Solo activos y pasivos: la baja desaparece de la lista y no admite cobros.
    await f.pool.query("UPDATE users SET estado_personal='pasiva' WHERE id=?",[f.ids.voluntario]);
    await f.pool.query("UPDATE users SET estado_personal='baja' WHERE id=?",[f.ids.otro]);
    const ids=(await api('finanzas','/gestion/mensualidades')).voluntarios.map(x=>x.voluntario.id);
    assert.ok(ids.includes(f.ids.voluntario));assert.ok(!ids.includes(f.ids.otro));
    await api('finanzas','/gestion/mensualidades/cobros',{voluntario_id:f.ids.otro,periodos:[m(0)]},409);
    assert.equal((await api('otro','/gestion/mi-mensualidad')).voluntario.cobrable,false);
    await f.pool.query("UPDATE users SET estado_personal='activo' WHERE id IN (?,?)",[f.ids.voluntario,f.ids.otro]);
  });
  await t.test('deudas: préstamo a caja, pagos parciales con saldo y conceptos',async()=>{
    const saldoAntes=(await api('finanzas','/gestion/finanzas')).resumen.saldo;
    const prov=await api('finanzas','/gestion/deudas',{tipo:'proveedor',acreedor:'Taller Mecánico Sur',detalle:'Reparación de cisterna',monto:'300',fecha:'2026-10-01'});
    assert.equal(prov.comprobante,undefined);
    const prestamo=await api('finanzas','/gestion/deudas',{tipo:'prestamo',acreedor:'Cooperativa',detalle:'Préstamo para equipos',monto:'500',fecha:'2026-10-02',vencimiento:'2027-10-02',ingresa_caja:'1'});
    assert.match(prestamo.comprobante,/^FIN\d{3}$/);
    assert.equal((await api('finanzas','/gestion/finanzas')).resumen.saldo,saldoAntes+500);
    await api('finanzas','/gestion/deudas',{tipo:'otro',acreedor:'X',detalle:'Fechas',monto:'10',fecha:'2026-10-02',vencimiento:'2026-09-01'},400);
    await api('presidente','/gestion/deudas',{tipo:'otro',acreedor:'X',detalle:'Sin permiso',monto:'10',fecha:'2026-10-02'},403);
    const pago=await api('finanzas','/gestion/movimientos',{tipo:'egreso',monto:'200',detalle:'Primer pago',deuda_id:prov.id,concepto:'combustible'});
    assert.equal(pago.saldo_deuda,100);
    const v=await api('finanzas',`/gestion/vouchers/${pago.comprobante}`);
    assert.equal(v.deuda_acreedor,'Taller Mecánico Sur');assert.equal(Number(v.deuda_pagado_antes),0);assert.equal(v.concepto_nombre,'Pago de deuda');
    await api('finanzas','/gestion/movimientos',{tipo:'egreso',monto:'150',detalle:'Excede',deuda_id:prov.id},409);
    await api('finanzas','/gestion/movimientos',{tipo:'ingreso',monto:'10',detalle:'Ingreso no cubre deuda',deuda_id:prov.id},400);
    await api('finanzas','/gestion/movimientos',{tipo:'egreso',monto:'100',detalle:'Pago final',deuda_id:prov.id});
    const d=(await api('presidente','/gestion/deudas')).find(x=>x.id===prov.id);
    assert.equal(d.estado,'pagada');assert.equal(d.saldo,0);assert.equal(d.pagos.length,2);
    await api('finanzas','/gestion/movimientos',{tipo:'egreso',monto:'1',detalle:'Pagada',deuda_id:prov.id},409);
    await api('finanzas','/gestion/movimientos',{tipo:'ingreso',monto:'10',detalle:'Concepto de egreso',concepto:'combustible'},400);
    const don=await api('finanzas','/gestion/movimientos',{tipo:'ingreso',monto:'10',detalle:'Donación',concepto:'donacion'});
    assert.equal((await api('finanzas',`/gestion/vouchers/${don.comprobante}`)).concepto_nombre,'Donación');
    // «Otro»: el concepto escrito queda en la lista y no se repite (sin distinguir tildes, mayúsculas ni espacios).
    await api('finanzas','/gestion/movimientos',{tipo:'ingreso',monto:'5',detalle:'Sin nombre',concepto:'otro',concepto_nuevo:'  '},400);
    const rifa=await api('finanzas','/gestion/movimientos',{tipo:'ingreso',monto:'5',detalle:'Rifa',concepto:'otro',concepto_nuevo:'Venta de rifas'});
    const rifa2=await api('finanzas','/gestion/movimientos',{tipo:'ingreso',monto:'5',detalle:'Rifa 2',concepto:'otro',concepto_nuevo:'  VENTA   de Rifás '});
    const propios=(await api('finanzas','/gestion/finanzas')).conceptos.filter(c=>c.personalizado);
    assert.equal(propios.length,1);assert.equal(propios[0].nombre,'Venta de rifas');assert.equal(propios[0].tipo,'ingreso');
    assert.equal((await api('finanzas',`/gestion/vouchers/${rifa2.comprobante}`)).concepto_nombre,'Venta de rifas');
    assert.equal((await api('finanzas',`/gestion/vouchers/${rifa.comprobante}`)).concepto_nombre,'Venta de rifas');
    // Se puede volver a elegir por su clave, pero solo en su tipo; un nombre fijo se reutiliza.
    await api('finanzas','/gestion/movimientos',{tipo:'ingreso',monto:'5',detalle:'Rifa 3',concepto:propios[0].clave});
    await api('finanzas','/gestion/movimientos',{tipo:'egreso',monto:'1',detalle:'Otro tipo',concepto:propios[0].clave},400);
    const don2=await api('finanzas','/gestion/movimientos',{tipo:'ingreso',monto:'5',detalle:'Donacion',concepto:'otro',concepto_nuevo:'donacion'});
    assert.equal((await api('finanzas',`/gestion/vouchers/${don2.comprobante}`)).concepto_nombre,'Donación');
    // El mismo nombre en egresos es un concepto distinto.
    await api('finanzas','/gestion/movimientos',{tipo:'egreso',monto:'1',detalle:'Rifa egreso',concepto:'otro',concepto_nuevo:'Venta de rifas'});
    assert.equal((await api('finanzas','/gestion/finanzas')).conceptos.filter(c=>c.personalizado).length,2);
  });
  await t.test('logística: tipos configurables y actas LOG de entrega, devolución y baja',async()=>{
    const tipo=await api('logistica','/gestion/tipos-equipo',{nombre:'Drones'});
    await api('logistica','/gestion/tipos-equipo',{nombre:'Drones'},409);
    await api('presidente','/gestion/tipos-equipo',{nombre:'Sin permiso'},403);
    await api('logistica','/gestion/equipos',{codigo:'X-1',nombre:'Sin tipo',tipo:'Inexistente',estado:'bueno'},400);
    const e=await api('logistica','/gestion/equipos',{codigo:'DRN-001',nombre:'Dron térmico',tipo:'Drones',estado:'bueno'});
    const p=await api('logistica','/gestion/prestamos',{equipo_id:e.id,voluntario_id:f.ids.voluntario,fecha_devolucion:'2099-12-31',motivo:'Búsqueda en quebrada'});
    const entrega=await api('presidente',`/gestion/prestamos/${p.id}/presidencia`,{accion:'aprobar'});
    assert.equal(entrega.comprobante,'LOG004');
    const acta=await api('voluntario',`/gestion/actas/${entrega.comprobante}`);
    assert.equal(acta.tipo,'entrega');assert.equal(acta.voluntario,'Prueba voluntario Test');assert.equal(acta.prestamo_motivo,'Búsqueda en quebrada');
    assert.ok(acta.autorizado_nombre&&acta.autorizado_at&&acta.solicitado_nombre);assert.equal(acta.voluntario_id,undefined);
    await api('otro',`/gestion/actas/${entrega.comprobante}`,undefined,404);
    assert.equal((await api('logistica','/gestion/prestamos')).find(x=>x.id===p.id).acta_entrega,'LOG004');
    const dev=await api('logistica',`/gestion/prestamos/${p.id}/devolver`,{estado:'regular',motivo:'Hélice gastada'});
    assert.equal(dev.comprobante,'LOG005');
    const actaDev=await api('voluntario',`/gestion/actas/lOG005`);
    assert.equal(actaDev.estado_devolucion,'regular');assert.equal(actaDev.acta_entrega,'LOG004');
    const baja=await api('logistica',`/gestion/equipos/${e.id}/estado`,{estado:'baja',motivo:'Caída irreparable'});
    assert.equal(baja.comprobante,'LOG006');
    await api('voluntario','/gestion/actas/LOG006',undefined,404);
    assert.equal((await api('presidente','/gestion/actas/LOG006')).motivo,'Caída irreparable');
    // Las actas del flujo anterior (inventario) se emitieron al vuelo: LOG001 a LOG003.
    const [cods]=await f.pool.query('SELECT codigo FROM log_actas ORDER BY numero');
    assert.deepEqual(cods.map(c=>c.codigo),['LOG001','LOG002','LOG003','LOG004','LOG005','LOG006']);
    await api('logistica',`/gestion/tipos-equipo/${tipo.id}/estado`,{activo:false});
    await api('logistica','/gestion/equipos',{codigo:'DRN-002',nombre:'Otro dron',tipo:'Drones',estado:'bueno'},400);
    const rep=await api('presidente','/gestion/reportes/logistica');
    assert.equal(rep.actas.length,6);assert.ok(rep.equipos.some(x=>x.codigo==='DRN-001'&&x.acta_baja==='LOG006'));
    assert.ok(rep.prestamos.some(x=>x.acta_devolucion==='LOG005'));
    await api('voluntario','/gestion/reportes/logistica',undefined,403);
    assert.equal((await api('logistica','/gestion/reportes/logistica?desde=2099-01-01')).prestamos.length,0);
  });
  await t.test('reporte financiero para Excel',async()=>{
    await api('voluntario','/gestion/reportes/finanzas',undefined,403);
    const r=await api('presidente','/gestion/reportes/finanzas');
    const conceptos=new Set(r.movimientos.map(m=>m.concepto_nombre));
    for(const c of ['Mensualidades','Préstamo recibido','Pago de deuda','Donación','Viaje'])assert.ok(conceptos.has(c),c);
    assert.ok(r.mensualidades.pagos.length>=5);assert.ok(r.deudas.length>=2);assert.ok(r.mensualidades.voluntarios.length>=1);
    assert.equal((await api('finanzas','/gestion/reportes/finanzas?desde=2099-01-01')).movimientos.length,0);
    await api('finanzas','/gestion/reportes/finanzas?desde=2026-10-10&hasta=2026-10-01',undefined,400);
  });
  await t.test('voluntario solo registra y consulta su actividad; validación única',async()=>{
    // El voluntario etiqueta a compañeros activos; no a administradores ni a inexistentes.
    const companeros=await api('voluntario','/operaciones-dpto/companeros');
    assert.ok(companeros.some(c=>c.id===f.ids.otro));assert.ok(!companeros.some(c=>c.id===f.ids.voluntario||c.id===f.ids.admin));
    await api('voluntario','/operaciones-dpto',{tipo:'local',titulo:'X',fecha:'2026-10-21T10:00',participantes:[f.ids.admin]},400);
    await api('voluntario','/operaciones-dpto',{tipo:'local',titulo:'X',fecha:'2026-10-21T10:00',participantes:[999999]},400);
    const op=await api('voluntario','/operaciones-dpto',{tipo:'local',titulo:'Operación de prueba',fecha:'2026-10-21T10:00',voluntario_id:f.ids.otro,participantes:[f.ids.otro],duracion_horas:2},201);
    const [[stored]]=await f.pool.query('SELECT * FROM operaciones WHERE id=?',[op.id]);assert.equal(stored.voluntario_id,f.ids.voluntario);assert.equal(stored.estado,'pendiente');
    assert.deepEqual(JSON.parse(stored.personal_participante),[f.ids.voluntario,f.ids.otro]);
    assert.equal((await api('otro','/operaciones-dpto')).data.length,1);
    await api('voluntario',`/operaciones-dpto/${op.id}/validar`,{estado:'validado'},403,randomUUID(),'PUT');
    // Los puntos salen del reglamento (local = 2); un valor enviado a mano se ignora.
    const v1=await api('operaciones',`/operaciones-dpto/${op.id}/validar`,{estado:'validado',puntos_asignados:5},200,randomUUID(),'PUT');
    assert.equal(v1.puntos_asignados,2);assert.equal(v1.participantes,2);
    await api('operaciones',`/operaciones-dpto/${op.id}/validar`,{estado:'validado'},409,randomUUID(),'PUT');
    const pts=async id=>(await f.pool.query('SELECT total_puntos FROM users WHERE id=?',[id]))[0][0].total_puntos;
    assert.equal(await pts(f.ids.voluntario),2);assert.equal(await pts(f.ids.otro),2);
    // Nacional = 10; el presidente aprueba y desmarca a quien no participó.
    const op2=await api('voluntario','/operaciones-dpto',{tipo:'nacional',titulo:'Incendio forestal',fecha:'2026-10-22T08:00',participantes:[f.ids.otro]},201);
    await api('presidente',`/operaciones-dpto/${op2.id}/validar`,{estado:'validado',participantes:[f.ids.admin]},400,randomUUID(),'PUT');
    await api('presidente',`/operaciones-dpto/${op2.id}/validar`,{estado:'validado',participantes:[]},400,randomUUID(),'PUT');
    assert.equal((await api('presidente',`/operaciones-dpto/${op2.id}/validar`,{estado:'validado',participantes:[f.ids.voluntario]},200,randomUUID(),'PUT')).puntos_asignados,10);
    assert.equal(await pts(f.ids.voluntario),12);assert.equal(await pts(f.ids.otro),2);
    const op3=await api('voluntario','/operaciones-dpto',{tipo:'internacional',titulo:'Rechazada',fecha:'2026-10-23T08:00'},201);
    await api('operaciones',`/operaciones-dpto/${op3.id}/validar`,{estado:'rechazado',observacion_validacion:'Sin respaldo'},200,randomUUID(),'PUT');
    assert.equal(await pts(f.ids.voluntario),12);
    // Contactos para avisar por WhatsApp: solo quienes aprueban y tienen teléfono.
    assert.equal((await api('voluntario','/operaciones-dpto/contactos-validacion')).length,0);
    await f.pool.query("UPDATE users SET telefono='71234567' WHERE id=?",[f.ids.operaciones]);
    assert.deepEqual((await api('voluntario','/operaciones-dpto/contactos-validacion')).map(c=>[c.cargo,c.telefono]),[['Jefe de Operaciones','71234567']]);
    await api('voluntario','/operaciones-dpto/guardias',{fecha:'2026-10-21',turno:'nocturno',voluntario_id:f.ids.otro},201);
    // Solo roles institucionales: «Socorrista» se rechaza; «Rescatista» y «Bombero voluntario» son válidos.
    await api('voluntario','/operaciones-dpto/guardias',{fecha:'2026-10-22',turno:'diurno',rol_guardia:'Socorrista'},400);
    await api('voluntario','/operaciones-dpto/guardias',{fecha:'2026-10-22',turno:'diurno',rol_guardia:'Rescatista'},201);
    await api('voluntario','/operaciones-dpto/guardias',{fecha:'2026-10-23',turno:'diurno',rol_guardia:'Bombero voluntario'},201);
    assert.equal((await api('voluntario','/operaciones-dpto/guardias')).length,3);assert.equal((await api('otro','/operaciones-dpto/guardias')).length,0);
  });
  await t.test('personal: alta con matrícula, edición, código, comisión, llamadas, asistencia, bitácora y file',async()=>{
    await api('voluntario','/gestion/personal',undefined,403);
    const base={nombre:'Ana',apellido_paterno:'Rojas',apellido_materno:'Vera',carnet_identidad:'7654321',fecha_nacimiento:'2000-05-10',tipo_sangre:'O+',email:'ana@example.invalid',telefono:'70000000',password:'Clave-segura-1',codigo:'VR'};
    await api('personal','/gestion/personal',{...base,password:'corta'},400);
    const ana=await api('personal','/gestion/personal',base);
    const [[{n:previos}]]=await f.pool.query("SELECT COUNT(*) n FROM users WHERE codigo='VR' AND id<>?",[ana.id]);
    assert.equal(ana.matricula,`VR-${String(previos+1).padStart(3,'0')}`);
    await api('personal','/gestion/personal',{...base},409);
    const beto=await api('personal','/gestion/personal',{...base,nombre:'Beto',email:'beto@example.invalid',carnet_identidad:'111'});
    assert.equal(beto.matricula,`VR-${String(previos+2).padStart(3,'0')}`);
    assert.equal((await api('personal',`/gestion/personal/${ana.id}/datos`,{telefono:'71111111',apellido_materno:'Vargas',nombre:'Ana'})).cambios,2);
    await api('personal',`/gestion/personal/${ana.id}/datos`,{email:'beto@example.invalid'},409);
    const cod=await api('personal',`/gestion/personal/${ana.id}/codigo`,{codigo:'VF',motivo:'Reconocimiento como fundadora'});
    assert.match(cod.matricula,/^VF-\d{3}$/);
    const com=await api('personal',`/gestion/personal/${ana.id}/comisiones`,{motivo:'Apoyo a incendio forestal',destino:'Gobernación',desde:'2026-10-01'});
    await api('personal',`/gestion/personal/${ana.id}/comisiones`,{motivo:'Doble',destino:'X',desde:'2026-10-01'},409);
    await api('personal',`/gestion/personal/${ana.id}/estado`,{estado:'pasiva',motivo:'No corresponde'},409);
    const lista=await api('personal','/gestion/personal/asistencia');
    assert.equal(lista.personal.find(x=>x.id===ana.id).estado,'comision');
    await api('personal',`/gestion/personal/comisiones/${com.id}/finalizar`,{observacion:'Retorna a la unidad'});
    await api('personal',`/gestion/personal/comisiones/${com.id}/finalizar`,{observacion:'Duplicado'},409);
    assert.equal((await api('presidente','/gestion/personal')).personal.find(x=>x.id===ana.id).estado,'activo');
    const ll=await api('personal',`/gestion/personal/${ana.id}/llamadas`,{tipo:'escrita',gravedad:'leve',motivo:'Inasistencia sin aviso',descripcion:'No asistió a la guardia asignada.',fecha:'2026-10-05',puntos:5});
    assert.equal(ll.comprobante,'LLA001');
    await api('personal',`/gestion/personal/${ana.id}/llamadas`,{tipo:'escrita',gravedad:'leve',motivo:'Futura',descripcion:'X',fecha:'2099-01-01'},400);
    assert.equal((await api('personal','/gestion/personal/llamadas/lla001')).persona,'Ana Rojas Vargas');
    await api('voluntario','/gestion/personal/llamadas/LLA001',undefined,404);
    const reglamento=await api('voluntario','/gestion/personal/reglamento');
    const certif=reglamento.find(x=>x.descripcion==='Certificaciones de la institución'),contra=reglamento.find(x=>x.descripcion==='Memorándum en contra');
    assert.equal(certif.puntos,10);assert.equal(contra.gravedad,'grave');
    await api('personal',`/gestion/personal/${ana.id}/meritos`,{fecha:'2026-10-06',descripcion:'Sin artículo'},400);
    await api('personal',`/gestion/personal/${ana.id}/meritos`,{reglamento_id:certif.id,fecha:'2026-10-06',descripcion:'Curso de rescate vehicular'});
    const [[pts]]=await f.pool.query('SELECT total_puntos FROM users WHERE id=?',[ana.id]);assert.equal(pts.total_puntos,5);
    // Artículo propio del reglamento de disciplina: alta, edición (no altera lo ya registrado) y baja.
    await api('presidente','/gestion/personal/reglamento',{tipo:'demerito',codigo:'Art. 1',descripcion:'X',gravedad:'leve',puntos:1},200);
    const art=await api('personal','/gestion/personal/reglamento',{tipo:'demerito',codigo:'RD Art. 12 inc. b',descripcion:'Uso indebido del uniforme',gravedad:'leve',puntos:2,sancion:'Amonestación escrita'});
    await api('personal','/gestion/personal/reglamento',{tipo:'demerito',codigo:'Art. 13',descripcion:'Sin gravedad',puntos:2},400);
    await api('personal',`/gestion/personal/${beto.id}/meritos`,{reglamento_id:art.id,fecha:'2026-10-07',descripcion:'Uniforme incompleto en formación'});
    await api('personal',`/gestion/personal/reglamento/${art.id}`,{codigo:'RD Art. 12 inc. b',descripcion:'Uso indebido del uniforme',gravedad:'grave',puntos:4});
    const [[mb]]=await f.pool.query('SELECT puntos_extra FROM meritos WHERE voluntario_id=? AND reglamento_id=?',[beto.id,art.id]);assert.equal(mb.puntos_extra,2);
    await api('personal',`/gestion/personal/reglamento/${art.id}/estado`,{activo:false});
    await api('personal',`/gestion/personal/${beto.id}/meritos`,{reglamento_id:art.id,fecha:'2026-10-07',descripcion:'Inactivo'},400);
    // Llamada que cita una falta: gravedad y puntos salen del reglamento.
    const ll2=await api('personal',`/gestion/personal/${beto.id}/llamadas`,{tipo:'escrita',reglamento_id:contra.id,fecha:'2026-10-08',descripcion:'Memorándum por abandono de guardia.',gravedad:'leve',puntos:0});
    const l2=await api('personal',`/gestion/personal/llamadas/${ll2.comprobante}`);
    assert.equal(l2.gravedad,'grave');assert.equal(l2.puntos,6);assert.equal(l2.reglamento_codigo,'RO-001/25');assert.equal(l2.motivo,'Memorándum en contra');
    await api('personal',`/gestion/personal/${beto.id}/llamadas`,{tipo:'escrita',reglamento_id:certif.id,fecha:'2026-10-08',descripcion:'Mérito no es falta'},400);
    const [[correo]]=await f.pool.query("SELECT COUNT(*) n FROM gestion_correos WHERE evento='llamada:LLA001'");assert.ok(correo.n>=2);
    const hoy=hoyBolivia();
    const reg=await api('personal','/gestion/personal/asistencia',{fecha:hoy,registros:[{voluntario_id:ana.id,estado:'presente'},{voluntario_id:beto.id,estado:'falta'}]});
    assert.deepEqual([reg.registrados,reg.omitidos],[2,0]);
    assert.deepEqual((await api('personal','/gestion/personal/asistencia',{fecha:hoy,registros:[{voluntario_id:ana.id,estado:'tarde'}]})).omitidos,1);
    await api('personal','/gestion/personal/asistencia',{fecha:'2099-01-01',registros:[{voluntario_id:ana.id,estado:'presente'}]},400);
    const dia=await api('personal',`/gestion/personal/asistencia?fecha=${hoy}`);
    const rBeto=dia.registros.find(x=>x.voluntario_id===beto.id);
    await api('personal',`/gestion/personal/asistencia/${rBeto.id}/corregir`,{estado:'permiso',motivo:'Presentó certificado médico'});
    const rep=await api('personal',`/gestion/personal/asistencia/reporte?desde=${hoy}&hasta=${hoy}`);
    assert.equal(rep.personas.find(x=>x.voluntario_id===ana.id).porcentaje,100);
    assert.equal(rep.personas.find(x=>x.voluntario_id===beto.id).permiso,1);
    await api('personal',`/gestion/personal/${beto.id}/estado`,{estado:'pasiva',motivo:'Viaje por estudios'});
    assert.ok(!(await api('personal','/gestion/personal/asistencia')).personal.some(x=>x.id===beto.id));
    const bit=await api('personal',`/gestion/personal/bitacora?voluntario_id=${ana.id}`);
    for(const a of ['alta','edicion','codigo','comision','llamada','merito','asistencia'])assert.ok(bit.some(b=>b.accion===a),a);
    assert.ok(bit.every(b=>b.registrado_nombre==='Prueba personal Test'));
    const file=await api('personal',`/gestion/personal/${ana.id}/file`);
    assert.equal(file.persona.password_hash,undefined);assert.equal(file.llamadas.length,1);assert.equal(file.comisiones.length,1);
    assert.equal(file.asistencia.resumen.presente,1);assert.equal(file.meritos.length,1);assert.ok(file.bitacora.length>=7);
    await api('personal','/gestion/personal/999999/file',undefined,404);
    assert.equal(file.meritos[0].reglamento_codigo,'RO-001/25');
    // El voluntario ve su propio file (sin bitácora interna) y sus memorándums, no los ajenos.
    await f.pool.query('UPDATE per_llamadas SET voluntario_id=? WHERE codigo=?',[f.ids.voluntario,'LLA001']);
    const mio=await api('voluntario','/gestion/mi-file-completo');
    assert.equal(mio.persona.id,f.ids.voluntario);assert.equal(mio.bitacora.length,0);assert.equal(mio.persona.password_hash,undefined);
    assert.equal(mio.llamadas.map(l=>l.codigo).join(),'LLA001');
    assert.equal((await api('voluntario','/gestion/personal/llamadas/LLA001')).codigo,'LLA001');
    await api('voluntario',`/gestion/personal/llamadas/${ll2.comprobante}`,undefined,404);
    await api('voluntario',`/gestion/personal/${ana.id}/file`,undefined,403);
    await api('personal','/gestion/mi-file-completo',undefined,403);
  });
  await t.test('rol revocado no conserva permisos con su JWT anterior',async()=>{
    await f.pool.query("UPDATE users SET role='voluntario' WHERE id=?",[f.ids.finanzas]);
    await api('finanzas','/gestion/movimientos',{tipo:'ingreso',monto:5,detalle:'Revocado'},403);
  });
});
