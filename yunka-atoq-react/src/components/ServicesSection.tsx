import { useState, useEffect, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import styles from './ServicesSection.module.css';
import { serviciosApi, type Servicio } from '../services/api';
import { ServiceIcon } from '../utils/serviceIcons';
import { SERVICIOS_AMIGABLES, tidy } from '../data/serviciosAmigables';

const EMERGENCY_PHONE = '68503758';

const FALLBACK: Servicio[] = [
  { id:1, numero:'01', titulo:'Incendios estructurales', descripcion:'', icono:'building-fire', capacidades:[], tags:[], activo:1, orden:1, created_at:'' },
  { id:2, numero:'02', titulo:'Incendios forestales',    descripcion:'', icono:'forest-fire', capacidades:[], tags:[], activo:1, orden:2, created_at:'' },
  { id:3, numero:'03', titulo:'Atención prehospitalaria',descripcion:'', icono:'medical-cross', capacidades:[], tags:[], activo:1, orden:3, created_at:'' },
  { id:4, numero:'04', titulo:'Capacitación',            descripcion:'', icono:'graduation', capacidades:[], tags:[], activo:1, orden:4, created_at:'' },
  { id:5, numero:'05', titulo:'Sistema de Comando de Incidentes', descripcion:'', icono:'command', capacidades:[], tags:[], activo:1, orden:5, created_at:'' },
  { id:6, numero:'06', titulo:'Búsqueda y rescate',      descripcion:'', icono:'search-rescue', capacidades:[], tags:[], activo:1, orden:6, created_at:'' },
];

export default function ServicesSection() {
  const [services, setServices] = useState<Servicio[]>(FALLBACK);

  useEffect(() => {
    serviciosApi.list().then(data => { if (data.length > 0) setServices(data); }).catch(() => {});
  }, []);

  return (
    <section className={styles.section}>
      <div className={styles.glow} aria-hidden="true" />
      <div className={styles.inner}>
        <div className={styles.header}>
          <div className={styles.headText}>
            <div className="section-tag">02 — Lo que hacemos</div>
            <h2 className={styles.title}>
              Cuando algo pasa,<br /><span className={styles.titleAccent}>estamos ahí.</span>
            </h2>
            <p className={styles.lead}>
              Somos vecinos como tú que dejan todo para ayudar cuando suena la alarma.
              Así es como cuidamos a Cochabamba, todos los días.
            </p>
            <ul className={styles.chips}>
              <li><span className={styles.dot} /> Atención 24/7</li>
              <li><span className={styles.dot} /> Sin costo para ti</li>
              <li><span className={styles.dot} /> 100% voluntarios</li>
            </ul>
          </div>
          <Link to="/servicios" className={styles.viewAll}>Ver todos los servicios <span>→</span></Link>
        </div>

        <div className={styles.grid}>
          {services.map((s, i) => {
            const f = SERVICIOS_AMIGABLES[s.icono];
            const color = f?.color ?? '#C41E1E';
            return (
              <Link
                to="/servicios"
                key={s.id}
                className={styles.card}
                style={{ '--accent': color, animationDelay: `${i * 70}ms` } as CSSProperties}
              >
                <span className={styles.bigNum} aria-hidden="true">{s.numero}</span>
                <span className={styles.cardIcon}>
                  <ServiceIcon name={s.icono} size={32} />
                </span>
                {f && <span className={styles.pregunta}>{f.pregunta}</span>}
                <h3 className={styles.cardTitle}>{s.titulo}</h3>
                <p className={styles.cardDesc}>{f ? f.texto : tidy(s.descripcion)}</p>
                <span className={styles.cardMore}>
                  Conoce más <span className={styles.arrow}>→</span>
                </span>
              </Link>
            );
          })}
        </div>

        <div className={styles.cta}>
          <div className={styles.ctaText}>
            <span className={styles.ctaPulse} aria-hidden="true" />
            <div>
              <strong>¿Tienes una emergencia ahora mismo?</strong>
              <span>Llámanos. Atendemos de día y de noche, sin costo.</span>
            </div>
          </div>
          <a href={`tel:${EMERGENCY_PHONE}`} className={styles.ctaBtn}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07A19.5 19.5 0 013.07 9.81a19.79 19.79 0 01-3.07-8.68A2 2 0 012 1h3a2 2 0 012 1.72c.127.96.361 1.903.7 2.81a2 2 0 01-.45 2.11L6.09 8.91a16 16 0 006 6l1.27-1.27a2 2 0 012.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0122 16.92z"/>
            </svg>
            Llamar al {EMERGENCY_PHONE}
          </a>
        </div>
      </div>
    </section>
  );
}
