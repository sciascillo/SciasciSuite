'use strict';

// Catalogo reale delle app gestite: nomi, descrizioni e icone sono quelli
// delle app stesse (module.json/README di Omnibus, OmniAi, OmniChat,
// Omnibook), niente placeholder. Le icone in assets/apps/ sono copie delle
// icone ridisegnate già pubblicate nelle rispettive repository.
const CATALOG = [
  {
    id: 'omnibus',
    name: 'Omnibus',
    repo: 'Omnibus',
    description:
      "OmniAi, OmniChat e Omnibook in un'unica finestra: un solo installer autoaggiornante, moduli aggiornabili separatamente.",
    accent: 'violet',
    icon: 'assets/apps/omnibus.png',
  },
  {
    id: 'omniai',
    name: 'OmniAi',
    repo: 'OmniAi',
    description:
      "Più account dei servizi AI in un'unica schermata: Muse, Gemini, ChatGPT, Claude e altri gestori, ognuno col suo profilo isolato.",
    accent: 'cyan',
    icon: 'assets/apps/omniai.png',
  },
  {
    id: 'omnichat',
    name: 'OmniChat',
    repo: 'OmniChat',
    description:
      'Tutti i tuoi account Telegram e WhatsApp in un\'unica app Windows, profili isolati, senza bot.',
    accent: 'green',
    icon: 'assets/apps/omnichat.png',
  },
  {
    id: 'omnibook',
    name: 'Omnibook',
    repo: 'Omnibook',
    description:
      'Tutti i tuoi account Facebook e Messenger in un\'unica app Windows, liste indipendenti e profili isolati.',
    accent: 'blue',
    icon: 'assets/apps/omnibook.png',
  },
];

module.exports = { CATALOG };
