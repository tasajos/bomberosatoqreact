import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import styles from './StatsPage.module.css';

function formatDate() {
  return new Intl.DateTimeFormat('es-BO', {
    day: 'numeric', month: 'long', year: 'numeric',
  }).format(new Date());
}

const Icon = ({ children, size = 26 }: { children: ReactNode; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);

const mainStats = [
  {
    value: 30,
    pad: 2,
    label: 'Emergencias en Cochabamba',
    desc: '30 veces salimos a ayudar a familias del área metropolitana. Cada número es una historia y una persona que no estuvo sola.',
    color: '#EF4444',
    icon: <Icon><path d="M12 2c1 3 4 5 4 9a4 4 0 01-8 0c0-2 1-3 1-5 1.5 1 3 2.5 3 4" /><path d="M5 14a7 7 0 0014 0" /></Icon>,
  },
  {
    value: 4,
    pad: 2,
    label: 'Misiones en otros departamentos',
    desc: 'Cuando otras regiones de Bolivia nos necesitaron, viajamos para apoyar junto a otras instituciones.',
    color: '#F59E0B',
    icon: <Icon><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a14 14 0 010 18M12 3a14 14 0 000 18" /></Icon>,
  },
  {
    value: 3,
    pad: 2,
    label: 'Capacitaciones internacionales',
    desc: 'Cursos con instructores y certificación internacional, para atenderte con lo que se usa en el mundo.',
    color: '#38BDF8',
    icon: <Icon><path d="M22 10v6M2 10l10-5 10 5-10 5-10-5z" /><path d="M6 12v5c3 3 9 3 12 0v-5" /></Icon>,
  },
];

const facts = [
  { value: '12 min', label: 'Tiempo de respuesta', desc: 'Lo que tardamos normalmente en llegar dentro de la ciudad.', color: '#EF4444' },
  { value: '100%',   label: 'Voluntarios',         desc: 'Sin fines de lucro: damos nuestro tiempo para ayudar.', color: '#F59E0B' },
  { value: '24/7',   label: 'Siempre de guardia',  desc: 'De día, de noche, fines de semana y feriados.', color: '#22C55E' },
  { value: '2023',   label: 'Desde',               desc: 'Nacimos en Cochabamba y crecemos cada año.', color: '#38BDF8' },
];

/** Cuenta de 0 al valor cuando el elemento entra en pantalla. */
function useCountUp(target: number, duration = 1400) {
  const ref = useRef<HTMLDivElement>(null);
  const [n, setN] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { setN(target); return; }
    let raf = 0;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      const t0 = performance.now();
      const tick = (t: number) => {
        const p = Math.min(1, (t - t0) / duration);
        setN(Math.round(target * (1 - Math.pow(1 - p, 3))));
        if (p < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }, { threshold: 0.3 });
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, [target, duration]);
  return { ref, n };
}

function BigStat({ s, i }: { s: typeof mainStats[number]; i: number }) {
  const { ref, n } = useCountUp(s.value);
  return (
    <div ref={ref} className={styles.mainCard} style={{ '--accent': s.color, animationDelay: `${i * 90}ms` } as CSSProperties}>
      <div className={styles.mainTop}>
        <span className={styles.mainIcon}>{s.icon}</span>
        <span className={styles.mainGlow} aria-hidden="true" />
      </div>
      <div className={styles.mainValue}>{String(n).padStart(s.pad, '0')}</div>
      <div className={styles.mainLabel}>{s.label}</div>
      <p className={styles.mainDesc}>{s.desc}</p>
    </div>
  );
}

export default function StatsPage() {
  const today = formatDate();

  return (
    <main>
      {/* Hero */}
      <section className={styles.hero}>
        <div className={styles.heroGlow} aria-hidden="true" />
        <div className={styles.heroInner}>
          <div className={styles.breadcrumb}>
            <Link to="/">Inicio</Link><span>/</span>Estadísticas
          </div>
          <div className="section-tag section-tag--light">Nuestro impacto</div>
          <h1 className={styles.heroTitle}>
            Detrás de cada número<br /><em>hay una vida.</em>
          </h1>
          <p className={styles.heroDesc}>
            Registramos cada salida para rendir cuentas a Cochabamba. Estos son los resultados reales
            de un grupo de vecinos que decidió no quedarse mirando.
          </p>
          <div className={styles.updated}>
            <span className={styles.liveDot} aria-hidden="true" /> Actualizado al {today}
          </div>
        </div>
      </section>

      {/* Números grandes */}
      <section className={styles.dashboard}>
        <div className={styles.dashInner}>
          <div className={styles.mainGrid}>
            {mainStats.map((s, i) => <BigStat key={s.label} s={s} i={i} />)}
          </div>
        </div>
      </section>

      {/* Datos rápidos */}
      <section className={styles.secondary}>
        <div className={styles.secondaryInner}>
          <div className={styles.secHead}>
            <div className="section-tag">En pocas palabras</div>
            <h2 className={styles.secTitle}>Así trabajamos <span className={styles.accentWord}>por ti.</span></h2>
          </div>
          <div className={styles.secGrid}>
            {facts.map(({ value, label, desc, color }) => (
              <div key={label} className={styles.secItem} style={{ '--accent': color } as CSSProperties}>
                <div className={styles.secValue}>{value}</div>
                <div className={styles.secLabel}>{label}</div>
                <p className={styles.secDesc}>{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Llamado a la acción */}
      <section className={styles.cta}>
        <div className={styles.ctaInner}>
          <div>
            <h2 className={styles.ctaTitle}>¿Quieres que el próximo número<br />sea gracias a ti?</h2>
            <p className={styles.ctaDesc}>
              Puedes sumarte como voluntario o apoyarnos con una donación. Cada ayuda se convierte en más
              equipos, más formación y más vidas protegidas.
            </p>
          </div>
          <div className={styles.ctaBtns}>
            <Link to="/voluntarios" className={styles.ctaPrimary}>Quiero ser voluntario →</Link>
            <Link to="/donaciones" className={styles.ctaGhost}>Hacer una donación</Link>
          </div>
        </div>
      </section>
    </main>
  );
}
