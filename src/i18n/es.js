const es = {
  batchUpload: {
    distribute: 'Auto distribuir',
    distributing: 'Repartiendo…',
    distributionFailed: 'No se pudo guardar el reparto. Revisa las cuentas antes de iniciar.',
    noAccounts: 'No hay cuentas disponibles. Actualiza el listado y vuelve a intentarlo.',
    doubts: 'Posibles duplicados ({count})',
    reviewHint: 'En Dudosos puedes conservar cada modelo o todos los que queden tras revisar.',
    keepGroup: 'Conservar todos ({count})',
    keepGroupHint: 'Conserva los borradores del filtro. No aprueba fotos ni inicia subidas.',
    keptGroup: '{count} conservados como borradores',
    restoredGroup: '{count} devueltos a Dudosos',
    groupConflicts: 'Comprueba {count} decisiones sin confirmar',
    undoGroup: 'Deshacer el grupo de {count} (Ctrl+Z)',
    review: 'Revisar dudosos',
    photos: 'Fotos por revisar ({count})',
    photosHint: 'Mostrar los modelos con fotos pendientes, en análisis o con error.',
    photosDone: 'Revisión de fotos completa',
    account: 'Sin cuenta ({count})',
    category: 'Sin categoría ({count})',
    tags: 'Sin etiquetas ({count})',
    saveFailed: 'Falló un guardado. Se canceló el inicio para proteger tus cambios.',
    noDrafts: 'No quedan borradores para subir.',
    back: 'Volver al lote',
    photosAction: 'Revisar fotos',
    missingAction: 'Ver pendientes',
    waiting: 'Esperando guardado…',
    sending: 'Enviando al Worker…',
    start: 'Confirmar y subir al Worker',
    startSome: 'Subir solo los listos ({count})',
    startAfter: 'Iniciar al terminar de guardar',
    leftOut: 'Quedan fuera del envío',
    batchTotal: 'Total del lote',
    continuePhotos: 'La revisión de fotos terminó. Ya puedes volver al lote.',
  },
  batchQr: {
    adjustBox: 'Ajustar zona',
    drawZone: 'Arrastra sobre la foto para marcar toda la zona a desenfocar.',
    saveZone: 'Guardar zona y desenfocar',
    removePhoto: 'Quitar de la galería',
    removeDescription: 'La foto quedará fuera de la galería al publicar este modelo.',
    removeError: 'No se pudo quitar la foto de la galería.',
    cancel: 'Cancelar',
    left: 'Izquierda',
    top: 'Arriba',
    width: 'Ancho',
    height: 'Alto',
    uploadReady: 'Revisión de fotos completada. Pulsa «Confirmar y Subir al Worker» para enviar los modelos pendientes.',
    label: 'Revisión de QR y texto',
    ok: 'OK',
    review: 'Por revisar',
    confirmed: 'Confirmados',
    analyzing: 'En análisis',
    confirmedRow: 'Confirmado',
    error: 'Error',
    okHint: 'Modelos que ya pasaron la revisión de fotos y no requieren desenfoque.',
    reviewHint: 'Modelos con avisos pendientes o con un error de análisis.',
    confirmedHint: 'Modelos listos que tienen zonas programadas para desenfocar al publicar.',
    jumpHint: 'Ir al siguiente modelo de este grupo.',
    shortLabel: 'QR y texto',
    rescanPhotos: 'Reescanear fotos',
    batchRescan: 'Reescanear lote',
    batchRescanRunning: 'Reescaneando lote…',
    batchProgress: '{done} / {total} modelos',
    batchPhotosPending: '{count} por escanear',
    batchProgressErrors: '{count} con error',
    batchProgressDone: 'Terminado',
    batchCalculatingEta: 'Calculando tiempo…',
    batchEta: '≈ {time} restantes',
    batchEtaUnderMinute: 'Menos de 1 min',
    batchRescanHint: 'Busca QR y texto en las fotos de todos los modelos editables del lote, sin regenerar metadatos.',
    batchRescanQueued: 'Reescaneo de fotos en cola para {count} modelo(s).',
    batchRescanPartial: 'No se pudo programar el reescaneo de {count} modelo(s).',
    batchRescanEmpty: 'No hay modelos editables con fotos para reescanear.',
    rescanError: 'No se pudo reiniciar el análisis de las fotos.',
    scanningPhotos: 'Buscando QR y texto en las fotos…',
    textUnscanned: 'Texto pendiente de escanear',
    detectedText: 'Texto detectado',
    telegramLink: 'Enlace de Telegram',
    blockedTitle: 'Modelos pendientes de revisión de fotos',
    quickTitle: 'Revisión rápida',
    quickDetails: 'Detalles por zona',
    quickPhoto: 'Foto {current} de {total}',
    quickModels: '{count} modelos por revisar',
    quickPendingPhotos: '{count} fotos pendientes',
    quickBlurPhoto: 'Desenfocar y seguir',
    quickDiscardPhoto: 'Descartar y seguir',
    quickApproveModel: 'Aprobar pendientes del modelo',
    batchApprovePending: 'Aprobar zonas seguras',
    batchApprovePendingHint: 'Solo QR leídos y enlaces de Telegram pequeños y periféricos. El resto queda para revisión.',
    batchPendingApproved: '{count} zonas del lote marcadas para desenfocar al publicar.',
    quickRepeated: 'Aprobar {count} apariciones de {handle}',
    quickHandleApproved: '{count} apariciones de {handle} marcadas para desenfocar al publicar.',
    quickHandleSkipped: '{count} modelos cambiaron o no se pudieron actualizar.',
    quickActionError: 'No se pudo guardar la revisión. Vuelve a cargar los hallazgos e inténtalo de nuevo.',
    quickQrAndText: 'QR y texto del mismo sello',
    quickQr: 'QR',
    quickPossibleQr: 'Posible QR',
    quickApproved: 'Para desenfocar',
    quickDiscarded: 'Descartado',
    quickDone: 'No quedan fotos pendientes en este modelo.',
    quickPrevious: 'Foto anterior',
    quickNext: 'Siguiente foto',
    quickClose: 'Cerrar',
    quickLoading: 'Cargando revisión…',
    quickRetry: 'Reintentar',
    quickAnalysisError: 'No se pudo completar el análisis de fotos.',
    quickPhotoAlt: 'Vista previa del modelo',
    quickDiscardFinding: 'Descartar detección',
    quickBlurFinding: 'Desenfocar al publicar',
    checkingBatchUpload: 'Guardando cambios y comprobando la revisión de fotos…',
    batchSaveFailed: 'No se pudieron guardar los cambios del lote.',
    batchConfirmFailed: 'No se pudo confirmar la subida. Revisa el estado actualizado de la cola.',
    batchUploadBlocked: 'La subida del lote espera a que termines la revisión de fotos.',
    batchModelsBlocked: 'Pendientes de revisión ({count}).',
  },
  header: {
    homeAria: 'STL HUB inicio',
    explore: 'Explorar',
    categories: 'Categorías',
    loading: 'Cargando...',
    searchAria: 'Buscar',
    searchPlaceholder: 'Buscar modelos, categorías o etiquetas...',
    login: 'Login',
    account: 'Cuenta',
    dashboard: 'Dashboard',
    logout: 'Cerrar sesión',


    // Mega menu
    cncLaser: 'CNC & Láser',
    allModels: 'Todos los modelos',
    bestFiles: 'Mejores archivos',
    currentContests: 'Concursos actuales',
    themeBooks: 'Libros y Lectura',
    collectionsNow: 'Colecciones del momento',
    wallHooks: 'Colgadores de pared',
    furniture: 'Muebles',
    cosplay: 'Cosplay',
    frames: 'Marcos',
    halloween: 'Halloween',
    tops: 'Tops',
    pick: 'Selección STL Hub',
    popularDesigns: 'Diseños más populares',
    topDesigns: 'Top diseños',
    bestSellers: 'Más vendidos',
    mostDownloaded: 'Archivos más descargados',
    exploreTitle: 'Explorar',
    exploreIdeas: 'Ideas para impresión 3D',
    frequentSearches: 'Búsquedas frecuentes',
    glossary: 'Glosario de impresión 3D',
    trendingModels: 'Modelos 3D tendencia',
    latestModels: 'Últimos modelos 3D',
    random: 'Al azar',
    community: 'Comunidad',
    followedDesigns: 'Diseños Seguidos',
    activity: 'Actividad',
    topDesigners: 'Mejores diseñadores',
    brands: 'Marcas'

    
  },
  sliders: {
    feature: {
      title: 'LANZAMIENTOS EXCLUSIVOS',
      subtitle: 'Diseña tu realidad',
      cta: 'Ver más'
    },
    row: {
      more: 'Ver todo'
    }
  },
  home: {
    freebies: {
      title: "Descargas",
      titleAccent: "gratuitas de hoy",
      description: "Los modelos cambian cada día.",
      shuffle: "Barajar selección",
      catalog: "Explorar modelos 3D gratis",
      loading: "Cargando…",
    },
    latest: {
      title: 'Recién llegados',
      subtitle: 'Explora los últimos modelos agregados',
      cta: 'Ver todo'
    },
    top: {
      title: 'Lo más descargado',
      more: 'Ver todo'
    },
    // Nuevo: Free
    free: {
      title: 'Regalos del Día',
      subtitle: 'Diseños aleatorios cada 24h',
      more: 'Ver todo'
    },
    // Nuevo: categorías
    categories: {
      loadMore: 'Ver más categorías',
      loading: 'Cargando...'
    }
  },
  alerts: {
    logout: {
      title: 'Cerrar sesión',
      text: '¿Deseas cerrar sesión?',
      confirm: 'Cerrar sesión',
      cancel: 'Cancelar'
    }
  },
  search: {
    title: 'Búsqueda',
    mostDownloaded: 'Más descargados',
    chips: {
      mostDownloaded: '#más_descargados',
      free: '#gratis'
    },
    loading: 'Cargando...',
    empty: 'Sin resultados.'
  },
  asset: {
    modal: {
      category: 'Categoría:',
      downloadNow: 'Descargar ahora',
      downloadPremium: 'Descargar (Premium)',
      processing: 'Procesando…'
    }
  },
  testimonials: {
    title: 'Lo que dicen los makers',
    subtitle: 'Opiniones reales de nuestra comunidad'
  },
  pricing: {
    title: 'Elige tu plan',
  subtitle: 'Planes de 30, 90, 180 y 365 días con acceso completo. Cancela cuando quieras.',
    finePrint: '* Acceso completo a más de 10,000 modelos 3D premium. Cancela cuando quieras, sin compromisos. Precios en USD.',
    perMonth: '/mes',
    billed: 'Facturado {total} cada {period}',
    oneTime: 'Pago único {total}',
    total: 'Total {amount}',
    save: 'Ahorra {amount}',
    savePercent: 'Ahorra {percent}',
    months: {
      singular: 'mes',
      plural: 'meses'
    },
    days: {
      singular: 'día',
      plural: 'días'
    },
    tags: {
      recommended: 'Recomendado',
      bestValue: 'Mejor precio'
    },
    buttons: {
      choose: 'Elegir {name}'
    },
    features: {
      unlimitedDownloads: 'Descargas ilimitadas',
      fullCatalogAccess: 'Acceso completo al catálogo',
      downloadPreview: 'Vista previa de tus descargas',
      megaDownload: 'Descarga via mega',
      multipleFormats: 'Formatos múltiples (STL, OBJ, 3MF)',
      constantUpdates: 'Actualización constante'
    }
  },
  footer: {
    copyright: '© {year} STL GRATIS (by STL HUB) · Todos los derechos reservados',
    legal: 'Aviso legal: Esta plataforma actúa como directorio/índice de enlaces aportados por usuarios o disponibles públicamente. No alojamos archivos ni reclamamos propiedad sobre el contenido enlazado; cobramos por el servicio de curaduría y facilitación de búsqueda, no por la venta de obras de terceros.',
    contact: '¿Eres titular de derechos y detectaste un enlace que te afecta? Escríbenos a {email} con la evidencia y retiraremos o bloquearemos el acceso con prontitud (24–72 h).',
    policies: 'Políticas'
  },
  legal: {
    title: 'AVISO LEGAL Y POLÍTICA DE ENLACES DE TERCEROS',
    effectiveDate: 'Fecha de entrada en vigor: {date}',
    responsible: 'Responsable: {name}, {country}',
    contact: 'Contacto: {email}',
    section1: {
      title: '1. Naturaleza del servicio',
      content: 'STL HUB ofrece un servicio de curaduría y organización de enlaces de terceros a recursos alojados fuera de nuestra plataforma. No alojamos archivos, no controlamos los servidores de destino y no reclamamos propiedad sobre las obras a las que se enlaza. Cualquier contraprestación económica percibida corresponde exclusivamente al servicio de búsqueda, catalogación y acceso ordenado a enlaces públicos o aportados por usuarios.'
    },
    section2: {
      title: '2. Propiedad intelectual',
      content: 'Los derechos de autor, marcas y demás derechos sobre los contenidos enlazados pertenecen a sus titulares. La inclusión de un enlace no implica patrocinio, asociación, licencia ni autorización por nuestra parte para descargar, usar o distribuir el contenido enlazado. El uso que haga el usuario de tales materiales es de su exclusiva responsabilidad y deberá respetar las licencias y condiciones establecidas por los titulares.'
    },
    section3: {
      title: '3. Límites y ausencia de control sobre terceros',
      content: 'No garantizamos la disponibilidad, legalidad, integridad, calidad ni actualidad de los contenidos alojados por terceros, ni de los enlaces aportados por los usuarios. Los destinos de los enlaces pueden cambiar o ser retirados sin nuestro conocimiento. En la máxima medida permitida por la ley, no asumimos responsabilidad por daños derivados del acceso o uso de contenidos de terceros enlazados desde esta plataforma.'
    },
    section4: {
      title: '4. Política de notificación y retiro (takedown)',
      content: 'Si usted es titular de derechos y considera que algún enlace publicado a través de STL HUB vulnera sus derechos, por favor envíe una notificación a {email} con la siguiente información: • Identificación del titular o su representante autorizado y datos de contacto. • Enlace(s) específico(s) dentro de nuestro dominio y el/los enlace(s) de destino que se solicita retirar. • Descripción de la obra y prueba razonable de titularidad. • Declaración de buena fe indicando que el uso no está autorizado por el titular, su agente o la ley. • Declaración de veracidad y firma digital o manuscrita escaneada.'
    },
    section5: {
      title: '5. Contenido aportado por usuarios y reincidencia',
      content: 'Los usuarios que publiquen enlaces declaran contar con las autorizaciones necesarias. Nos reservamos el derecho de suspender o cancelar cuentas de infractores reincidentes, así como de bloquear preventivamente enlaces ante indicios razonables de infracción.'
    },
    section6: {
      title: '6. Prohibiciones',
      content: 'Queda prohibido usar esta plataforma para subir o difundir enlaces que infrinjan derechos de autor o marcas, vulneren acuerdos de licencia o leyes aplicables, o evadan medidas tecnológicas de protección.'
    },
    section7: {
      title: '7. Limitación de responsabilidad',
      content: 'Salvo dolo o culpa grave y sin perjuicio de las obligaciones que imponga la normativa aplicable, STL HUB no será responsable de daños indirectos, incidentales, especiales o consecuenciales derivados del uso de enlaces de terceros.'
    },
    section8: {
      title: '8. Colaboración con titulares y autoridades',
      content: 'STL HUB colabora de buena fe con titulares de derechos y autoridades competentes. Mantenemos procedimientos internos para registrar denuncias, auditar enlaces y evitar la republicación de contenidos previamente retirados.'
    },
    section9: {
      title: '9. Modificaciones',
      content: 'Podremos actualizar este Aviso para reflejar cambios normativos u operativos. La versión vigente se publicará en nuestro sitio web con su fecha de entrada en vigor.'
    }
  },
  // Vista de notificaciones del dashboard admin
  dashboardNotifications: {
    title: 'Notificaciones',
    subtitle: 'Centro de alertas, eventos y actividad del sistema.',
    categories: 'Categorías de notificaciones',
    unread: 'Sin leer',
    today: 'Hoy',
    all: 'Todas',
    criticalTitle: 'Críticas y nuevas ({n})',
    criticalSubtitle: 'Requieren tu atención inmediata.',
    resolveAll: 'Marcar como revisadas',
    resolveAllHint: 'Marca como leídas las notificaciones críticas de esta categoría',
    restTitle: 'Resto de notificaciones',
    restSubtitle: 'Eventos recientes y actividad del sistema.',
    sortBy: 'Ordenar por:',
    sortRecent: 'Más recientes',
    sortOldest: 'Más antiguas',
    sortUnread: 'Sin leer primero',
    markAllRead: 'Marcar todas como leídas',
    refresh: 'Actualizar',
    empty: 'No hay notificaciones con este filtro.',
    emptyRest: 'No hay más notificaciones en esta categoría.',
    untitled: 'Notificación',
    unreadDot: 'Sin leer',
    moreActions: 'Más acciones',
    markRead: 'Marcar como leída',
    markUnread: 'Marcar como no leída',
    showDetail: 'Ver detalle',
    hideDetail: 'Ocultar detalle',
    delete: 'Eliminar',
    deleteType: 'Eliminar todas de esta categoría',
    retry: 'Reintentar',
    restoreLink: 'Restaurar enlace',
    viewAccounts: 'Ver cuentas',
    viewBatch: 'Ver Upload Batch',
    viewPins: 'Ver Pinterest',
    viewReels: 'Ver Reels',
    viewModels: 'Ver modelos',
    viewUsers: 'Ver usuarios',
    viewMarketing: 'Ver marketing',
    now: 'Ahora',
    minutesAgo: 'Hace {n} min',
    yesterday: 'Ayer',
    confirmDeleteTitle: 'Eliminar notificación',
    confirmDeleteText: '¿Eliminar "{title}"? Esta acción no se puede deshacer.',
    confirmDeleteTypeTitle: 'Eliminar categoría',
    confirmDeleteTypeText: '¿Eliminar todas las notificaciones de {type}? Esta acción no se puede deshacer.',
    confirmRestore: '¿Intentar restaurar ahora el enlace del modelo #{id}?',
    confirmYes: 'Sí, eliminar',
    confirmRetry: 'Sí, reintentar',
    cancel: 'Cancelar',
    restored: 'Modelo restaurado',
    restoredText: 'El enlace fue restaurado.',
    errorTitle: 'Error',
    errorLoad: 'No se pudieron cargar las notificaciones',
    errorUpdate: 'No se pudo actualizar la notificación',
    errorMarkAll: 'No se pudieron marcar todas como leídas',
    errorDelete: 'No se pudo eliminar',
    errorRestore: 'No se pudo restaurar el modelo',
    types: { ALL: 'Todas', SALES: 'Ventas', BILLING: 'Cobros', MAIL: 'Correos', STORAGE: 'Almacenamiento', SOCIAL: 'Redes sociales', REPORT: 'Reportes', AUTOMATION: 'Automatizaciones' }
  }
}

export default es
