const en = {
  batchUpload: {
    distribute: 'Auto distribute',
    distributing: 'Distributing…',
    distributionFailed: 'Could not save the distribution. Check the accounts before starting.',
    noAccounts: 'No accounts available. Refresh the list and try again.',
    doubts: 'Possible duplicates ({count})',
    reviewHint: 'In Doubts you can keep individual models or all remaining drafts.',
    keepGroup: 'Keep all ({count})',
    keepGroupHint: 'Keeps filtered drafts without approving photos or starting uploads.',
    keptGroup: '{count} kept as drafts',
    restoredGroup: '{count} returned to Doubts',
    groupConflicts: 'Check {count} unconfirmed decisions',
    undoGroup: 'Undo {count} decisions (Ctrl+Z)',
    review: 'Review duplicates',
    photos: 'Photos to check ({count})',
    photosHint: 'Show models with photos awaiting review, being scanned or with errors.',
    photosDone: 'Photo review complete',
    account: 'Missing account ({count})',
    category: 'Missing category ({count})',
    tags: 'Missing tags ({count})',
    saveFailed: 'A save failed. Upload canceled to protect your changes.',
    noDrafts: 'No drafts left to upload.',
    back: 'Back to batch',
    photosAction: 'Review photos',
    missingAction: 'View missing details',
    waiting: 'Waiting for changes to save…',
    sending: 'Sending to worker…',
    start: 'Confirm and upload to worker',
    startSome: 'Upload ready items only ({count})',
    startAfter: 'Start when saving finishes',
    leftOut: 'Excluded from upload',
    batchTotal: 'Batch total',
    continuePhotos: 'Photo review complete. You can return to the batch.',
  },
  batchQr: {
    adjustBox: 'Adjust region',
    drawZone: 'Drag across the photo to select the full area to blur.',
    saveZone: 'Save region and blur',
    removePhoto: 'Remove from gallery',
    removeDescription: 'The photo will be excluded from the gallery when this model is published.',
    removeError: 'The photo could not be removed from the gallery.',
    cancel: 'Cancel',
    left: 'Left',
    top: 'Top',
    width: 'Width',
    height: 'Height',
    uploadReady: 'Photo review complete. Select Confirm and Upload to queue the remaining models.',
    label: 'QR and text review',
    ok: 'OK',
    review: 'To review',
    confirmed: 'Confirmed',
    analyzing: 'Analyzing',
    confirmedRow: 'Confirmed',
    error: 'Error',
    okHint: 'Models that passed photo review and do not need blurring.',
    reviewHint: 'Models with unresolved findings or a scan error.',
    confirmedHint: 'Ready models with regions scheduled for blurring on publish.',
    jumpHint: 'Go to the next model in this group.',
    shortLabel: 'QR and text',
    rescanPhotos: 'Rescan photos',
    batchRescan: 'Rescan batch',
    batchRescanRunning: 'Rescanning batch…',
    batchProgress: '{done} / {total} models',
    batchPhotosPending: '{count} to scan',
    batchProgressErrors: '{count} with errors',
    batchProgressDone: 'Done',
    batchCalculatingEta: 'Estimating time…',
    batchEta: '≈ {time} left',
    batchEtaUnderMinute: 'Less than 1 min',
    batchRescanHint: 'Check photos across all editable models in the batch for QR codes and text, without regenerating metadata.',
    batchRescanQueued: 'Photo rescan queued for {count} model(s).',
    batchRescanPartial: 'Could not queue the rescan for {count} model(s).',
    batchRescanEmpty: 'There are no editable models with photos to rescan.',
    rescanError: 'The photo scan could not be restarted.',
    scanningPhotos: 'Looking for QR codes and text in the photos…',
    textUnscanned: 'Text scan pending',
    detectedText: 'Detected text',
    telegramLink: 'Telegram link',
    blockedTitle: 'Models pending photo review',
    quickTitle: 'Quick review',
    quickDetails: 'Region details',
    quickPhoto: 'Photo {current} of {total}',
    quickModels: '{count} models to review',
    quickPendingPhotos: '{count} photos to review',
    quickBlurPhoto: 'Blur and continue',
    quickDiscardPhoto: 'Dismiss and continue',
    quickApproveModel: 'Approve pending regions for this model',
    batchApprovePending: 'Approve safe areas',
    batchApprovePendingHint: 'Only small peripheral QR codes and Telegram links. Other findings stay pending.',
    batchPendingApproved: '{count} regions in the batch marked for blurring on publish.',
    quickRepeated: 'Approve {count} occurrences of {handle}',
    quickHandleApproved: '{count} occurrences of {handle} marked for blurring on publish.',
    quickHandleSkipped: '{count} models changed or could not be updated.',
    quickActionError: 'The review could not be saved. Reload the findings and try again.',
    quickQrAndText: 'QR code and text from the same watermark',
    quickQr: 'QR code',
    quickPossibleQr: 'Possible QR code',
    quickApproved: 'Marked for blurring',
    quickDiscarded: 'Dismissed',
    quickDone: 'This model has no pending photos.',
    quickPrevious: 'Previous photo',
    quickNext: 'Next photo',
    quickClose: 'Close',
    quickLoading: 'Loading review…',
    quickRetry: 'Retry',
    quickAnalysisError: 'Photo scanning could not finish.',
    quickPhotoAlt: 'Model preview',
    quickDiscardFinding: 'Dismiss finding',
    quickBlurFinding: 'Blur on publish',
    checkingBatchUpload: 'Saving changes and checking photo review…',
    batchSaveFailed: 'The batch changes could not be saved.',
    batchConfirmFailed: 'Upload could not be confirmed. Check the updated queue status.',
    batchUploadBlocked: 'Batch upload will wait until photo review is complete.',
    batchModelsBlocked: 'Awaiting review ({count}).',
  },
  header: {
    homeAria: 'STL HUB home',
    explore: 'Explore',
    categories: 'Categories',
    loading: 'Loading...',
    searchAria: 'Search',
    searchPlaceholder: 'Search models, categories or tags...',
    login: 'Login',
    account: 'Account',
    dashboard: 'Dashboard',
    logout: 'Logout',


    // Mega menu
    cncLaser: 'CNC & Laser',
    allModels: 'All models',
    bestFiles: 'Best files',
    currentContests: 'Current contests',
    themeBooks: 'Books & Reading',
    collectionsNow: 'Trending collections',
    wallHooks: 'Wall hooks',
    furniture: 'Furniture',
    cosplay: 'Cosplay',
    frames: 'Frames',
    halloween: 'Halloween',
    tops: 'Top',
    pick: 'STL Hub selection',
    popularDesigns: 'Most popular designs',
    topDesigns: 'Top designs',
    bestSellers: 'Best sellers',
    mostDownloaded: 'Most downloaded files',
    exploreTitle: 'Explore',
    exploreIdeas: '3D printing ideas',
    frequentSearches: 'Frequent searches',
    glossary: '3D printing glossary',
    trendingModels: 'Trending 3D models',
    latestModels: 'Latest 3D models',
    random: 'Random',
    community: 'Community',
    followedDesigns: 'Followed designs',
    activity: 'Activity',
    topDesigners: 'Top designers',
    brands: 'Brands'

    
  },
  sliders: {
    feature: {
      title: 'EXCLUSIVE RELEASES',
      subtitle: 'Design your reality',
      cta: 'See all'
    },
    row: {
      more: 'See all'
    }
  },
  home: {
    freebies: {
      title: "Today's",
      titleAccent: "free downloads",
      description: "The models change every day.",
      shuffle: "Shuffle selection",
      catalog: "Explore free 3D models",
      loading: "Loading…",
    },
    latest: {
      title: 'New arrivals',
      subtitle: 'Explore the latest added models',
      cta: 'See all'
    },
    top: {
      title: 'Most downloaded',
      more: 'See all'
    },
    // New: Free
    free: {
      title: 'Daily Gifts',
      subtitle: 'Random designs every 24h',
      more: 'See all'
    },
    // New: categories
    categories: {
      loadMore: 'Load more categories',
      loading: 'Loading...'
    }
  },
  alerts: {
    logout: {
      title: 'Logout',
      text: 'Do you want to logout?',
      confirm: 'Logout',
      cancel: 'Cancel'
    }
  },
  search: {
    title: 'Search',
    mostDownloaded: 'Most downloaded',
    chips: {
      mostDownloaded: '#most_downloaded',
      free: '#free'
    },
    loading: 'Loading...',
    empty: 'No results.'
  },
  asset: {
    modal: {
      category: 'Category:',
      downloadNow: 'Download now',
      downloadPremium: 'Download (Premium)',
      processing: 'Processing…'
    }
  },
  testimonials: {
    title: 'What makers say',
    subtitle: 'Real opinions from our community',
    items: [
      { es: 'Encontré el archivo, lo imprimí esa noche y quedó perfecto a la primera.', en: 'Found the file, printed it that night, and it worked first try.', name: 'Laura M.', role: 'Maker — Home Lab' },
      { es: 'Los modelos vienen limpios, sin errores de malla. Ahorro horas de reparación.', en: 'Models come clean, no mesh errors. Saves me hours of fixing.', name: 'Diego R.', role: '3D Tech — Freelance' },
      { es: 'Mis clientes notaron la mejora en calidad. Ya no vuelvo a los repos gratis al azar.', en: 'My clients noticed the quality boost. I’m done with random free repos.', name: 'Kevin T.', role: 'Print Bureau Owner' },
      { es: 'Los bundles valen cada centavo. Monté una vitrina completa en un fin de semana.', en: 'Bundles are worth every penny. Filled a display case in one weekend.', name: 'Brenda C.', role: 'Collector' },
      { es: 'La vista previa y las fotos reales ayudan a evitar sorpresas.', en: 'Previews and real photos help avoid surprises.', name: 'John P.', role: 'Cosplay Props' },
      { es: 'El soporte al cliente responde rápido y con soluciones, no guiones.', en: 'Support replies fast with actual solutions, not scripts.', name: 'Álvaro D.', role: 'Workshop Owner' },
      { es: 'Los archivos vienen con nombres claros y carpetas ordenadas.', en: 'Files come clearly named and well organized.', name: 'Pablo F.', role: 'QA Technician' },
      { es: 'Los freebies diarios me tienen volviendo cada mañana.', en: 'Daily freebies keep me coming back every morning.', name: 'Elise J.', role: 'Enthusiast' },
      { es: 'El soporte respondió en 15 min con un fix de archivo.', en: 'Support answered in 15 minutes with a file fix.', name: 'Daniel K.', role: 'Freelancer' },
      { es: 'Mis mejores ventas vinieron de packs encontrados aquí.', en: 'My best sales came from packs found here.', name: 'Gabriel U.', role: 'Merchant' },
    ]
  },
  pricing: {
    title: 'Choose your plan',
  subtitle: '30, 90, 180 and 365 day plans with full access. Cancel anytime.',
    finePrint: '* Full access to over 10,000 premium 3D models. Cancel anytime, no commitments. Prices in USD.',
    perMonth: '/month',
    billed: 'Billed {total} every {period}',
    oneTime: 'One-time payment {total}',
    total: 'Total {amount}',
    save: 'Save {amount}',
    savePercent: 'Save {percent}',
    months: {
      singular: 'month',
      plural: 'months'
    },
    days: {
      singular: 'day',
      plural: 'days'
    },
    tags: {
      recommended: 'Recommended',
      bestValue: 'Best value'
    },
    buttons: {
      choose: 'Choose {name}'
    },
    features: {
      unlimitedDownloads: 'Unlimited downloads',
      fullCatalogAccess: 'Full catalog access',
      downloadPreview: 'Download preview',
      megaDownload: 'Download via Mega',
      multipleFormats: 'Multiple formats (STL, OBJ, 3MF)',
      constantUpdates: 'Constant updates'
    }
  },
  footer: {
    copyright: '© {year} STL GRATIS (by STL HUB) · All rights reserved',
    legal: 'Legal Notice: This platform acts as a directory/index of links contributed by users or publicly available. We do not host files nor claim ownership over linked content; we charge for curation and search facilitation services, not for selling third-party works.',
    contact: 'Are you a rights holder and detected a link that affects you? Write to us at {email} with evidence and we will remove or block access promptly (24–72 h).',
    policies: 'Policies'
  },
  legal: {
    title: 'LEGAL NOTICE AND THIRD-PARTY LINKS POLICY',
    effectiveDate: 'Effective date: {date}',
    responsible: 'Responsible: {name}, {country}',
    contact: 'Contact: {email}',
    section1: {
      title: '1. Nature of the service',
      content: 'STL HUB offers a curation and organization service for third-party links to resources hosted outside our platform. We do not host files, do not control destination servers and do not claim ownership over linked works. Any economic consideration received corresponds exclusively to the search, cataloging and organized access service to public or user-contributed links.'
    },
    section2: {
      title: '2. Intellectual property',
      content: 'Copyright, trademarks and other rights over linked content belong to their owners. Including a link does not imply sponsorship, association, license or authorization on our part to download, use or distribute linked content. The user\'s use of such materials is their sole responsibility and must respect the licenses and conditions established by the owners.'
    },
    section3: {
      title: '3. Limits and absence of control over third parties',
      content: 'We do not guarantee the availability, legality, integrity, quality or timeliness of content hosted by third parties, nor of links contributed by users. Link destinations may change or be removed without our knowledge. To the maximum extent permitted by law, we assume no responsibility for damages arising from access to or use of third-party content linked from this platform.'
    },
    section4: {
      title: '4. Notification and takedown policy',
      content: 'If you are a rights holder and believe that any link published through STL HUB violates your rights, please send a notification to {email} with the following information: • Identification of the owner or their authorized representative and contact details. • Specific link(s) within our domain and the destination link(s) requested to be removed. • Description of the work and reasonable proof of ownership. • Good faith statement indicating that use is not authorized by the owner, their agent or the law. • Statement of truthfulness and digital or handwritten scanned signature.'
    },
    section5: {
      title: '5. User-contributed content and recidivism',
      content: 'Users who publish links declare that they have the necessary authorizations. We reserve the right to suspend or cancel accounts of repeat infringers, as well as to preventively block links upon reasonable indications of infringement.'
    },
    section6: {
      title: '6. Prohibitions',
      content: 'It is prohibited to use this platform to upload or disseminate links that infringe copyrights or trademarks, violate license agreements or applicable laws, or circumvent technological protection measures.'
    },
    section7: {
      title: '7. Limitation of liability',
      content: 'Except for willful misconduct or gross negligence and without prejudice to obligations imposed by applicable regulations, STL HUB shall not be liable for indirect, incidental, special or consequential damages arising from the use of third-party links.'
    },
    section8: {
      title: '8. Collaboration with holders and authorities',
      content: 'STL HUB collaborates in good faith with rights holders and competent authorities. We maintain internal procedures to register complaints, audit links and prevent republication of previously removed content.'
    },
    section9: {
      title: '9. Modifications',
      content: 'We may update this Notice to reflect regulatory or operational changes. The current version will be published on our website with its effective date.'
    }
  },
  // Admin dashboard notifications view
  dashboardNotifications: {
    title: 'Notifications',
    subtitle: 'Alerts, events and system activity center.',
    categories: 'Notification categories',
    unread: 'Unread',
    today: 'Today',
    all: 'All',
    criticalTitle: 'Critical and new ({n})',
    criticalSubtitle: 'They need your immediate attention.',
    resolveAll: 'Mark as reviewed',
    resolveAllHint: 'Marks the critical notifications in this category as read',
    restTitle: 'Other notifications',
    restSubtitle: 'Recent events and system activity.',
    sortBy: 'Sort by:',
    sortRecent: 'Most recent',
    sortOldest: 'Oldest',
    sortUnread: 'Unread first',
    markAllRead: 'Mark all as read',
    refresh: 'Refresh',
    empty: 'No notifications match this filter.',
    emptyRest: 'No more notifications in this category.',
    untitled: 'Notification',
    unreadDot: 'Unread',
    moreActions: 'More actions',
    markRead: 'Mark as read',
    markUnread: 'Mark as unread',
    showDetail: 'View details',
    hideDetail: 'Hide details',
    delete: 'Delete',
    deleteType: 'Delete all in this category',
    retry: 'Retry',
    restoreLink: 'Restore link',
    viewAccounts: 'View accounts',
    viewBatch: 'View Upload Batch',
    viewPins: 'View Pinterest',
    viewReels: 'View Reels',
    viewModels: 'View models',
    viewUsers: 'View users',
    viewMarketing: 'View marketing',
    now: 'Now',
    minutesAgo: '{n} min ago',
    yesterday: 'Yesterday',
    confirmDeleteTitle: 'Delete notification',
    confirmDeleteText: 'Delete "{title}"? This cannot be undone.',
    confirmDeleteTypeTitle: 'Delete category',
    confirmDeleteTypeText: 'Delete all {type} notifications? This cannot be undone.',
    confirmRestore: 'Try to restore the link of model #{id} now?',
    confirmYes: 'Yes, delete',
    confirmRetry: 'Yes, retry',
    cancel: 'Cancel',
    restored: 'Model restored',
    restoredText: 'The link was restored.',
    errorTitle: 'Error',
    errorLoad: 'Notifications could not be loaded',
    errorUpdate: 'The notification could not be updated',
    errorMarkAll: 'Could not mark all as read',
    errorDelete: 'Could not delete',
    errorRestore: 'The model could not be restored',
    types: { ALL: 'All', SALES: 'Sales', BILLING: 'Billing', MAIL: 'Emails', STORAGE: 'Storage', SOCIAL: 'Social media', REPORT: 'Reports', AUTOMATION: 'Automations' }
  }
}

export default en
