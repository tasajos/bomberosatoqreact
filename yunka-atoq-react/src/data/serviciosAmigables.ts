// Textos cercanos y color de cada servicio, según su ícono (`servicios.icono`).
// Se usan en la portada y en la página de servicios. Si un servicio nuevo no
// está aquí, se muestra la descripción cargada desde el panel.

export interface ServicioAmigable {
  pregunta: string;
  texto: string;
  color: string;
}

export const SERVICIOS_AMIGABLES: Record<string, ServicioAmigable> = {
  'building-fire': {
    pregunta: '¿Fuego en casa o en el trabajo?',
    texto: 'Llegamos para apagar el fuego, sacar a quienes estén atrapados y dejar el lugar seguro. Casas, tiendas, fábricas y edificios.',
    color: '#C41E1E',
  },
  'forest-fire': {
    pregunta: '¿Se quema el cerro?',
    texto: 'Nuestra brigada certificada sube al Tunari y a las zonas rurales para frenar el fuego antes de que llegue a las casas.',
    color: '#E0620B',
  },
  'medical-cross': {
    pregunta: '¿Alguien está herido?',
    texto: 'Damos primeros auxilios, estabilizamos a la persona y la acompañamos con cuidado hasta el hospital.',
    color: '#0E8A6B',
  },
  'graduation': {
    pregunta: '¿Quieres aprender a ayudar?',
    texto: 'Enseñamos primeros auxilios y prevención de incendios a voluntarios, colegios, empresas y vecinos, con cursos internacionales.',
    color: '#2F5DD0',
  },
  'command': {
    pregunta: '¿Una emergencia muy grande?',
    texto: 'Cuando trabajan muchas instituciones a la vez, ponemos orden: quién hace qué y dónde, con el Sistema de Comando de Incidentes.',
    color: '#7A3FC4',
  },
  'search-rescue': {
    pregunta: '¿Alguien atrapado o perdido?',
    texto: 'Buscamos y rescatamos personas en estructuras colapsadas y en espacios cerrados de difícil acceso.',
    color: '#D97706',
  },
};

/** Limpia espacios dobles y espacios antes de comas o puntos. */
export const tidy = (s: string) => s.replace(/\s+/g, ' ').replace(/\s+([,.;:])/g, '$1').trim();
