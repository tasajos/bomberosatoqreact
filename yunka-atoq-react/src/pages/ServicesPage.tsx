import { useState, useEffect, type KeyboardEvent, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import styles from './ServicesPage.module.css';
import { serviciosApi, type Servicio } from '../services/api';
import { ServiceIcon } from '../utils/serviceIcons';
import { ESPECIALIDADES } from '../data/especialidades';
import { SERVICIOS_AMIGABLES, tidy } from '../data/serviciosAmigables';

const PASOS = [
  { n: '01', t: 'Nos llamas',  ic: 'phone', d: 'Cuéntanos dónde estás, qué está pasando y cuántas personas necesitan ayuda. Con eso ya podemos salir.' },
  { n: '02', t: 'Salimos',     ic: 'vehicle', d: 'Enviamos al equipo que mejor sabe atender tu tipo de emergencia, con la unidad adecuada.' },
  { n: '03', t: 'Te ayudamos', ic: 'medical-cross', d: 'Trabajamos de forma ordenada y coordinada con otras instituciones para resolverlo lo antes posible.' },
  { n: '04', t: 'Mejoramos',   ic: 'command', d: 'Registramos cada atención y revisamos nuestros tiempos cada mes para llegar cada vez más rápido.' },
];

const PhoneIcon = ({ size = 22 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07A19.5 19.5 0 013.07 9.81a19.79 19.79 0 01-3.07-8.68A2 2 0 012 1h3a2 2 0 012 1.72c.127.96.361 1.903.7 2.81a2 2 0 01-.45 2.11L6.09 8.91a16 16 0 006 6l1.27-1.27a2 2 0 012.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0122 16.92z"/>
  </svg>
);

const scrollToId = (id: string) =>
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

export default function ServicesPage() {
  const [services, setServices]           = useState<Servicio[]>([]);
  const [loading, setLoading]             = useState(true);
  const [activeService, setActiveService] = useState<number | null>(null);
  const [activeEsp, setActiveEsp]         = useState(ESPECIALIDADES[0].slug);

  useEffect(() => {
    serviciosApi.list()
      .then(setServices)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  // Resalta en el índice lateral el servicio visible
  useEffect(() => {
    if (!services.length) return;
    const io = new IntersectionObserver(
      entries => entries.forEach(e => {
        if (e.isIntersecting) setActiveService(Number((e.target as HTMLElement).dataset.id));
      }),
      { rootMargin: '-35% 0px -60% 0px' },
    );
    services.forEach(s => {
      const el = document.getElementById(`servicio-${s.id}`);
      if (el) io.observe(el);
    });
    return () => io.disconnect();
  }, [services]);

  const esp = ESPECIALIDADES.find(e => e.slug === activeEsp) ?? ESPECIALIDADES[0];
  const espServices = services.filter(s => esp.servicios.includes(s.icono));

  const openEspecialidad = (slug: string) => {
    setActiveEsp(slug);
    scrollToId('especialidades');
  };

  const onTabKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const keys = ['ArrowDown', 'ArrowRight', 'ArrowUp', 'ArrowLeft'];
    if (!keys.includes(e.key)) return;
    e.preventDefault();
    const i = ESPECIALIDADES.findIndex(x => x.slug === activeEsp);
    const step = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : -1;
    const next = ESPECIALIDADES[(i + step + ESPECIALIDADES.length) % ESPECIALIDADES.length];
    setActiveEsp(next.slug);
    document.getElementById(`tab-${next.slug}`)?.focus();
  };

  return (
    <main>
      {/* ===== Hero ===== */}
      <section className={styles.hero}>
        <div className={styles.heroInner}>
          <div className={styles.breadcrumb}>
            <Link to="/">Inicio</Link><span>/</span>Servicios
          </div>

          <div className={styles.heroGrid}>
            <div>
              <div className="section-tag section-tag--light">Servicios · Especialidades</div>
              <h1 className={styles.heroTitle}>
                Estamos para ayudarte,<br />
                <em>de día y de noche.</em>
              </h1>
              <p className={styles.heroDesc}>
                Somos bomberos voluntarios. Cuando nos necesitas salimos a cualquier hora, en toda el
                área metropolitana de Cochabamba, y no te cobramos nada. Aquí te contamos qué hacemos,
                quiénes lo hacen y qué pasa cuando nos llamas.
              </p>
              <nav className={styles.jumpNav} aria-label="Secciones de la página">
                <a href="#servicios">Qué hacemos</a>
                <a href="#especialidades">Quiénes lo hacen</a>
                <a href="#emergencia">Qué pasa cuando llamas</a>
              </nav>
            </div>

            <a href="tel:68503758" className={styles.hotline}>
              <span className={styles.hotlinePulse} aria-hidden="true" />
              <span className={styles.hotlineLabel}>Línea de emergencia · 24/7</span>
              <span className={styles.hotlineNum}>68503758</span>
              <span className={styles.hotlineCta}><PhoneIcon size={16} /> Llamar ahora</span>
            </a>
          </div>

          <dl className={styles.stats}>
            <div><dt>Formas de ayudarte</dt><dd>{loading ? '…' : services.length || '—'}</dd></div>
            <div><dt>Equipos especializados</dt><dd>{ESPECIALIDADES.length}</dd></div>
            <div><dt>Siempre atentos</dt><dd>24/7</dd></div>
            <div><dt>Lo que te cuesta</dt><dd>Bs 0</dd></div>
          </dl>
        </div>
      </section>

      {/* ===== Servicios ===== */}
      <section id="servicios" className={styles.services}>
        <div className={styles.inner}>
          <header className={styles.sectionHead}>
            <div className="section-tag">01 — Servicios</div>
            <h2 className={styles.sectionTitle}>¿En qué te<br />podemos <span className={styles.accentWord}>ayudar?</span></h2>
            <p className={styles.sectionDesc}>
              Estas son las emergencias que atendemos. Mira qué incluye cada una y qué equipo sale a ayudarte.
            </p>
          </header>

          <div className={styles.servicesLayout}>
            {services.length > 0 && (
              <aside className={styles.index} aria-label="Índice de servicios">
                <span className={styles.indexLabel}>Ir directo a</span>
                <ol>
                  {services.map(s => (
                    <li key={s.id}>
                      <a
                        href={`#servicio-${s.id}`}
                        className={activeService === s.id ? styles.indexActive : undefined}
                        style={{ '--accent': SERVICIOS_AMIGABLES[s.icono]?.color ?? '#C41E1E' } as CSSProperties}
                      >
                        <span>{s.numero}</span>{s.titulo}
                      </a>
                    </li>
                  ))}
                </ol>
              </aside>
            )}

            <div className={styles.cards}>
              {loading && [0, 1, 2].map(i => <div key={i} className={styles.skeleton} />)}

              {!loading && services.length === 0 && (
                <div className={styles.empty}>
                  No pudimos cargar los servicios en este momento.
                  Ante cualquier emergencia llama al <a href="tel:68503758">68503758</a>.
                </div>
              )}

              {services.map(s => {
                const related = ESPECIALIDADES.filter(e => e.servicios.includes(s.icono));
                const f = SERVICIOS_AMIGABLES[s.icono];
                return (
                  <article
                    key={s.id}
                    id={`servicio-${s.id}`}
                    data-id={s.id}
                    className={styles.card}
                    style={{ '--accent': f?.color ?? '#C41E1E' } as CSSProperties}
                  >
                    <div className={styles.cardHead}>
                      <div className={styles.cardIcon}><ServiceIcon name={s.icono} size={30} /></div>
                      <div>
                        {f
                          ? <span className={styles.pregunta}>{f.pregunta}</span>
                          : <span className={styles.cardNum}>Servicio {s.numero}</span>}
                        <h3 className={styles.cardTitle}>{s.titulo}</h3>
                      </div>
                      <span className={styles.cardBigNum} aria-hidden="true">{s.numero}</span>
                    </div>

                    {f && <p className={styles.cardLead}>{f.texto}</p>}
                    <p className={styles.cardDesc}>{tidy(s.descripcion)}</p>

                    {(s.tags ?? []).length > 0 && (
                      <div className={styles.tags}>
                        {s.tags.map(t => <span key={t} className={styles.tag}>{t}</span>)}
                      </div>
                    )}

                    {(s.capacidades ?? []).length > 0 && (
                      <>
                      <span className={styles.capLabel}>Lo que incluye</span>
                      <ul className={styles.capList}>
                        {s.capacidades.map(c => (
                          <li key={c} className={styles.capItem}>
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <polyline points="20 6 9 17 4 12" />
                            </svg>
                            {tidy(c)}
                          </li>
                        ))}
                      </ul>
                      </>
                    )}

                    {related.length > 0 && (
                      <div className={styles.cardFoot}>
                        <span className={styles.cardFootLabel}>Quiénes salen a ayudarte</span>
                        <div className={styles.cardFootList}>
                          {related.map(e => (
                            <button key={e.slug} type="button" className={styles.espChip} onClick={() => openEspecialidad(e.slug)}>
                              <img src={e.img} alt="" />
                              {e.name}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* ===== Especialidades ===== */}
      <section id="especialidades" className={styles.esp}>
        <div className={styles.inner}>
          <header className={styles.sectionHead}>
            <div className="section-tag">02 — Especialidades</div>
            <h2 className={styles.sectionTitle}>Seis equipos,<br />una misma <span className={styles.accentWord}>pasión.</span></h2>
            <p className={styles.sectionDesc}>
              Cada voluntario se entrena en un equipo especializado. Conoce a quienes llegan cuando nos
              necesitas: desde los que apagan el fuego hasta los que organizan cada salida.
            </p>
          </header>

          <div className={styles.espLayout}>
            <div className={styles.tabs} role="tablist" aria-orientation="vertical" aria-label="Especialidades" onKeyDown={onTabKey}>
              {ESPECIALIDADES.map(e => {
                const selected = e.slug === activeEsp;
                return (
                  <button
                    key={e.slug}
                    id={`tab-${e.slug}`}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    aria-controls="esp-panel"
                    tabIndex={selected ? 0 : -1}
                    className={`${styles.tab} ${selected ? styles.tabActive : ''}`}
                    onClick={() => setActiveEsp(e.slug)}
                  >
                    <img src={e.img} alt="" />
                    <span>{e.name}</span>
                  </button>
                );
              })}
            </div>

            <div
              key={esp.slug}
              id="esp-panel"
              role="tabpanel"
              aria-labelledby={`tab-${esp.slug}`}
              className={styles.panel}
            >
              <div className={styles.panelLogo}>
                <img src={esp.img} alt={`Insignia de ${esp.name}`} />
              </div>

              <div className={styles.panelBody}>
                <span className={styles.panelKicker}>Equipo</span>
                <h3 className={styles.panelTitle}>{esp.name}</h3>
                <p className={styles.panelLead}>{esp.lead}</p>

                <ol className={styles.areas}>
                  {esp.areas.map(a => <li key={a}>{a}</li>)}
                </ol>

                {espServices.length > 0 && (
                  <div className={styles.panelServices}>
                    <span className={styles.cardFootLabel}>Servicios que respalda</span>
                    <div className={styles.cardFootList}>
                      {espServices.map(s => (
                        <a key={s.id} href={`#servicio-${s.id}`} className={styles.serviceChip}>
                          <ServiceIcon name={s.icono} size={16} />
                          {s.titulo}
                        </a>
                      ))}
                    </div>
                  </div>
                )}

                <Link to="/voluntarios" className={styles.panelLink}>
                  Quiero ser parte de este equipo →
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ===== Protocolo + CTA ===== */}
      <section id="emergencia" className={styles.cta}>
        <div className={styles.inner}>
          <div className={styles.ctaInner}>
            <div>
              <div className="section-tag section-tag--light">¿Tienes una emergencia?</div>
              <h2 className={styles.ctaTitle}>
                Llámanos al 68503758.<br /><em>Vamos en camino.</em>
              </h2>
              <p className={styles.ctaDesc}>
                Es gratis, funciona las 24 horas y desde cualquier operadora. Ten a mano tu dirección,
                qué está pasando y cuántas personas necesitan ayuda.
              </p>
            </div>
            <a href="tel:68503758" className={styles.ctaBtn}>
              <PhoneIcon />
              Emergencia · 68503758
            </a>
          </div>

          <h3 className={styles.stepsTitle}>¿Qué pasa cuando nos llamas?</h3>
          <ol className={styles.steps}>
            {PASOS.map(p => (
              <li key={p.n} className={styles.step}>
                <span className={styles.stepIcon} aria-hidden="true">
                  {p.ic === 'phone' ? <PhoneIcon size={24} /> : <ServiceIcon name={p.ic} size={24} />}
                </span>
                <span className={styles.stepNum}>{p.n}</span>
                <h3 className={styles.stepTitle}>{p.t}</h3>
                <p className={styles.stepDesc}>{p.d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </main>
  );
}
