// Texto fijo de /modelos-3d-gratis y /en/free-3d-models. Lo usan la página y sus
// datos estructurados: las preguntas deben ser las mismas en los dos sitios.
// Los números salen de la configuración del panel (tiradas, límite de descargas):
// si cambian allí, hay que actualizarlos aquí.
export const FREE_MODELS_CONTENT = {
  es: {
    path: '/modelos-3d-gratis',
    homePath: '/',
    home: 'Inicio',
    name: 'Modelos 3D STL Gratis',
    howTitle: 'Cómo descargar archivos STL gratis',
    howIntro: 'Cada día elegimos modelos de nuestro catálogo premium y los dejamos gratis durante esa jornada: figuras de anime y videojuegos, miniaturas para juegos de mesa, modelos articulados, decoración y piezas útiles. No necesitas tarjeta ni suscripción, solo una cuenta gratuita.',
    steps: [
      ['Crea tu cuenta o inicia sesión', 'El registro es gratuito y sirve para guardar tus tiradas y tu historial de descargas.'],
      ['Elige un modelo de hoy', 'Abre cualquier modelo de esta página para ver sus fotos, su descripción y el tamaño del archivo.'],
      ['Descárgalo por MEGA', 'Recibes un archivo comprimido .7z. Descomprímelo con 7-Zip, WinRAR o The Unarchiver.'],
      ['Prepáralo e imprime', 'Abre los STL en tu laminador, ajusta escala y soportes, y mándalo a la impresora.'],
    ],
    printTitle: 'Consejos para imprimir tus modelos',
    print: [
      ['Resina', 'Es la mejor opción para miniaturas, bustos y figuras con mucho detalle. Inclina las piezas y revisa los soportes en Lychee o Chitubox antes de imprimir.'],
      ['Filamento (FDM)', 'Funciona muy bien con modelos articulados, soportes, cascos y decoración. Empieza con capas de 0,2 mm y baja a 0,12 mm si buscas más detalle.'],
      ['Modelos por partes', 'Las figuras grandes suelen venir divididas. Imprime primero una pieza pequeña para comprobar el encaje antes de lanzar el resto.'],
    ],
    faqTitle: 'Preguntas frecuentes',
    faq: [
      ['¿Los modelos son gratis de verdad?', 'Sí. Los modelos marcados como regalo del día se descargan sin pagar y sin suscripción. Solo tienes que iniciar sesión con una cuenta gratuita.'],
      ['¿Cada cuánto cambian los modelos gratis?', 'Todos los días. Al renovarse la selección, los modelos del día anterior vuelven al catálogo premium, así que conviene descargar los que te gusten el mismo día.'],
      ['¿Cómo consigo más modelos gratis?', 'Aquí se muestra una parte de los regalos. El resto se revela en el minijuego: lanza el dado hasta 3 veces al día y cada tirada descubre otro grupo de modelos. La primera vez, la última tirada se desbloquea dejando tu opinión.'],
      ['¿Hay un límite de descargas?', 'Con una cuenta gratuita puedes descargar hasta 50 regalos al día.'],
      ['¿En qué formato vienen los archivos?', 'Los modelos vienen en un archivo comprimido .7z que se descarga desde MEGA. Dentro están los archivos para imprimir, normalmente en STL.'],
      ['¿Puedo conservar los modelos que descargo?', 'Sí. Lo que descargas se queda en tu equipo aunque el modelo deje de estar gratis al día siguiente.'],
    ],
    moreText: '¿Buscas algo concreto?',
    moreLinks: [['Explorar todo el catálogo', '/search'], ['Ver los planes premium', '/suscripcion']],
  },
  en: {
    path: '/en/free-3d-models',
    homePath: '/en',
    home: 'Home',
    name: 'Free 3D STL Models',
    howTitle: 'How to download free STL files',
    howIntro: 'Every day we pick models from our premium catalog and make them free for that day: anime and video game figures, tabletop miniatures, articulated models, home decor and useful parts. You do not need a card or a subscription, just a free account.',
    steps: [
      ['Create an account or log in', 'Signing up is free and keeps track of your rolls and your download history.'],
      ["Pick one of today's models", 'Open any model on this page to see its photos, description and file size.'],
      ['Download it from MEGA', 'You get a compressed .7z file. Extract it with 7-Zip, WinRAR or The Unarchiver.'],
      ['Slice it and print', 'Open the STL files in your slicer, set the scale and supports, and send it to your printer.'],
    ],
    printTitle: 'Tips for printing your models',
    print: [
      ['Resin', 'The best choice for miniatures, busts and highly detailed figures. Tilt the parts and check the supports in Lychee or Chitubox before printing.'],
      ['Filament (FDM)', 'Great for articulated models, stands, helmets and home decor. Start with 0.2 mm layers and go down to 0.12 mm when you want more detail.'],
      ['Multi-part models', 'Large figures usually come split into parts. Print a small piece first to check the fit before printing the rest.'],
    ],
    faqTitle: 'Frequently asked questions',
    faq: [
      ['Are the models really free?', "Yes. Models marked as today's gifts can be downloaded without paying and without a subscription. You only need to log in with a free account."],
      ['How often do the free models change?', "Every day. When the selection is renewed, the previous day's models go back to the premium catalog, so download the ones you like the same day."],
      ['How do I get more free models?', 'This page shows part of the gifts. The rest are revealed in the minigame: roll the dice up to 3 times a day and each roll uncovers another group of models. The first time, the last roll is unlocked by leaving your review.'],
      ['Is there a download limit?', 'With a free account you can download up to 50 gifts per day.'],
      ['What file format do I get?', 'Models come in a compressed .7z file downloaded from MEGA. Inside are the files to print, usually in STL format.'],
      ['Can I keep the models I download?', 'Yes. What you download stays on your computer even if the model is no longer free the next day.'],
    ],
    moreText: 'Looking for something specific?',
    moreLinks: [['Browse the full catalog', '/en/search'], ['See the premium plans', '/en/suscripcion']],
  },
};
