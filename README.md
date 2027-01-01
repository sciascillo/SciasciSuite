# SciasciSuite

La suite personale di **sciascillo** per Windows: installa, aggiorna e disinstalla con un click le sue app, sempre all'ultima versione pubblicata su GitHub. In alto, un piccolo player musicale collegato alla repository [sciascillo/my-music](https://github.com/sciascillo/my-music).

![SciasciSuite — finestra principale](assets/screenshot.png)

## Cosa fa

- **Catalogo app sempre aggiornato** — all'avvio SciasciSuite interroga le release GitHub e mostra per ogni app la versione installata sul PC, l'ultima versione disponibile e lo stato: *Installata e aggiornata*, *Aggiornamento disponibile* o *Non installata*.
- **Installa / Aggiorna con un click** — scarica l'installer `.exe` dell'ultima release con barra di progresso (percentuale, MB e velocità), possibilità di annullare, e lo installa in modalità silenziosa. Se l'app è in esecuzione, ti avvisa di chiuderla prima di aggiornare.
- **Disinstalla con un click** — conferma e rimozione silenziosa tramite il disinstallatore registrato in Windows. I dati e le sessioni delle app non vengono cancellati.
- **Apri, cartella, GitHub** — avvia l'app installata, apri la sua cartella di installazione o la sua pagina GitHub. Nella scheda di dettaglio trovi anche le note di rilascio reali dell'ultima versione.
- **Auto-aggiornamento** — SciasciSuite controlla le proprie release GitHub all'avvio e ogni 4 ore, scarica la nuova versione in background e propone il riavvio per installarla.
- **Player musicale integrato** — in alto nella finestra: copertina, titolo, controlli, avanzamento, volume e selettore album. Gli album e i brani arrivano in streaming dalla repository `sciascillo/my-music` (ogni cartella è un album, con la sua `cover.jpg`). Nella sezione **Musica** trovi il player esteso con lista brani, riproduzione casuale e ripetizione. La musica continua a suonare mentre cambi sezione.

## App gestite

| App | Descrizione | Repository |
| --- | --- | --- |
| **Omnibus** | OmniAi, OmniChat e Omnibook in un'unica finestra: un solo installer autoaggiornante, moduli aggiornabili separatamente | [sciascillo/Omnibus](https://github.com/sciascillo/Omnibus) |
| **OmniAi** | Più account dei servizi AI in un'unica schermata: Muse, Gemini, ChatGPT, Claude e altri gestori, ognuno col suo profilo isolato | [sciascillo/OmniAi](https://github.com/sciascillo/OmniAi) |
| **OmniChat** | Tutti i tuoi account Telegram e WhatsApp in un'unica app Windows, profili isolati, senza bot | [sciascillo/OmniChat](https://github.com/sciascillo/OmniChat) |
| **Omnibook** | Tutti i tuoi account Facebook e Messenger in un'unica app Windows, liste indipendenti e profili isolati | [sciascillo/Omnibook](https://github.com/sciascillo/Omnibook) |

Le card mostrano le icone reali delle app. Le installazioni vengono rilevate dal registro di disinstallazione di Windows (HKCU/HKLM, anche con la versione nel nome registrato) e dai percorsi standard `%LOCALAPPDATA%\Programs` e Program Files, quindi SciasciSuite riconosce anche le app installate prima di lei.

## Download

Scarica `SciasciSuite-Setup-<versione>.exe` dall'[ultima release](https://github.com/sciascillo/SciasciSuite/releases/latest) e installala. Da quel momento la suite si aggiorna da sola.

> **Nota SmartScreen:** l'installer non è firmato con un certificato commerciale, quindi Windows potrebbe mostrare l'avviso "Windows ha protetto il PC". È normale per i progetti personali: clicca **Ulteriori informazioni → Esegui comunque**.

## Sviluppo locale

Requisiti: Node.js 22.

```bash
npm install
npm start          # avvia l'app in sviluppo
npm run dist:win   # build dell'installer Windows (NSIS) in dist/
```

La build ufficiale gira su GitHub Actions (`.github/workflows/build-windows.yml`): ogni push su `main` produce un artifact scaricabile, ogni tag `v*` pubblica la release con installer, `latest.yml` e blockmap per l'auto-aggiornamento.

## Tecnologia

Electron + electron-builder (installer NSIS) + electron-updater. Nessun server: catalogo, release e musica arrivano direttamente dall'API pubblica di GitHub, con cache locale in caso di problemi di rete o limite di richieste.

## Code signing policy

Free code signing provided by SignPath.io, certificate by SignPath Foundation.

SciasciSuite è software open source con licenza [MIT](LICENSE). Gli installer
Windows delle release ufficiali sono costruiti automaticamente da GitHub
Actions dal codice di questa repository e firmati tramite SignPath
Foundation dopo approvazione manuale del manutentore.

- Autore, revisore e approvatore delle release: **sciascillo**
- Repository e build: https://github.com/sciascillo/SciasciSuite
- Dettagli e procedura: [`docs/SIGNING.md`](docs/SIGNING.md)

## Licenza

MIT — vedi [`LICENSE`](LICENSE).
