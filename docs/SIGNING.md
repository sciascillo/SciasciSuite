# Firma digitale degli installer — SciasciSuite

Free code signing provided by SignPath.io, certificate by SignPath Foundation.

## Stato

Preparazione completata: licenza MIT, policy di firma nel README e workflow
GitHub Actions pronto. La firma si attiva automaticamente nelle release con
tag `v*` appena sono presenti il secret e le variabili SignPath qui sotto;
finché mancano, le release restano non firmate come prima.

## Dati per la domanda a SignPath Foundation

- Progetto: **SciasciSuite**
- Descrizione: App Windows open source per installare, aggiornare e disinstallare con un click le app Windows di sciascillo dalle release GitHub.
- Repository: https://github.com/sciascillo/SciasciSuite
- Licenza: MIT (file `LICENSE`)
- Download/release: https://github.com/sciascillo/SciasciSuite/releases
- Build: GitHub Actions, workflow `.github/workflows/build-windows.yml`
- Manutentore, autore, revisore e approvatore: sciascillo
- Artefatto da firmare: installer NSIS `*-Setup-*.exe` prodotto dal workflow

Domanda: https://signpath.org/foundation/application
(una domanda per progetto; indicare che fa parte della famiglia di app Omni
dello stesso manutentore).

## Dopo l'approvazione

1. In SignPath creare il progetto con slug suggerito `sciascisuite` e una
   signing policy `release-signing` sul certificato SignPath Foundation,
   con approvazione manuale del manutentore.
2. Artifact configuration: archivio ZIP contenente l'installer
   `*-Setup-*.exe`, da firmare con Authenticode e timestamp.
3. Collegare GitHub come trusted build system e installare la GitHub App
   SignPath su questa repository.
4. In GitHub (Settings → Secrets and variables → Actions) impostare:
   - Secret `SIGNPATH_API_TOKEN` (utente CI con permesso submitter)
   - Variable `SIGNPATH_ORGANIZATION_ID`
   - Variable `SIGNPATH_PROJECT_SLUG` = `sciascisuite`
   - Variable `SIGNPATH_SIGNING_POLICY_SLUG` = `release-signing`
   - Variable facoltativa `SIGNPATH_ARTIFACT_CONFIGURATION_SLUG`
5. Pubblicare un tag `v*`: il workflow costruisce l'installer, lo invia a
   SignPath, attende l'approvazione manuale, rigenera `latest.yml` e
   blockmap sull'installer firmato e li allega alla GitHub Release, così
   l'auto-aggiornamento continua a funzionare.

Nota: approvare la richiesta SignPath entro un'ora dall'avvio della release,
altrimenti la run va in timeout e va riavviata.
