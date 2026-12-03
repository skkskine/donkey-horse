# servizio di streaming self-hosted con raspberry pi

Guida alla configurazione di un servizio di streaming musicale self-hosted: la musica è sul proprio hard disk, si scarica da Soulseek, è esposta tramite un Raspberry Pi ed è disponibile anche da telefono.

## Cos'è e come funziona

Componenti:

- **Raspberry Pi**: computer di piccole dimensioni e a basso consumo, pensato per restare sempre acceso.
- **Hard disk esterno**: collegato via USB al Raspberry, contiene la libreria musicale.
- **Docker e Docker Compose**: eseguono i programmi in ambienti isolati (*container*), facili da installare, aggiornare e rimuovere.
- **Navidrome**: server musicale. Legge la libreria, la organizza per artista e album e la rende fruibile.
- **slskd**: client per Soulseek, utilizzabile dal browser. Serve a scaricare la musica.
- **Tailscale**: rete privata tra i propri dispositivi. Permette di raggiungere e ascoltare la propria musica anche da fuori casa.
- **Symfonium** (Android) o **Arpeggi** (iOS): app mobile per l'ascolto.

Flusso:

```text
slskd scarica un album
      ↓
i file vengono salvati nella cartella musica sull'hard disk
      ↓
Navidrome li rileva e li aggiunge alla libreria
      ↓
la musica è riproducibile da browser o da app (desktop e mobile)
```

### Prima di iniziare

Requisiti:

- un computer (Windows, macOS o Linux) con connessione a internet;
- un lettore di schede microSD;
- accesso al router di casa, per collegare il Raspberry via cavo;
- uno smartphone.

Ogni passaggio e ogni comando sono spiegati. Una conoscenza di base di terminale o Linux è comunque utile, soprattutto per risolvere eventuali problemi (ma internet o un LLM sono vostri amici). I termini tecnici sono spiegati nel [glossario](#glossario).

**Tempo stimato**: 2–3 ore.

## Cosa serve

| componente | scelta consigliata | motivo | costo indicativo |
| --- | --- | --- | --- |
| Raspberry Pi | Raspberry Pi 5 da 4 GB di RAM | 4 GB di RAM sono sufficienti per questo uso | 60–80 € |
| alimentatore | ufficiale da 27 W USB-C | un alimentatore insufficiente causa spegnimenti e disconnessioni del disco; con un alimentatore che non fornisce 5 A il Pi 5 limita la corrente sulle porte USB a 600 mA | 10–15 € |
| microSD | 32 o 64 GB, di marca (SanDisk, Samsung, Kingston), classe A2 | contiene il sistema operativo; le schede economiche si degradano rapidamente | 10–15 € |
| case | con dissipatore o ventola (anche l'"Active Cooler" ufficiale) | il Raspberry resta acceso in modo continuo | 10–20 € |
| hard disk | esterno USB, preferibilmente con alimentazione propria (3.5" con alimentatore, oppure 2.5" tramite hub USB alimentato) | un disco 2.5" alimentato solo dal cavo USB in genere funziona, ma un'alimentazione separata riduce il rischio di disconnessioni | 60–120 € (2–4 TB) |
| cavo di rete | ethernet | più stabile e veloce del wi-fi | 5 € |

Riferimento per lo spazio: un album in FLAC (qualità CD) occupa 300–500 MB, in MP3 circa 100 MB.

> **Attenzione**: l'hard disk verrà formattato e il suo contenuto cancellato. Salvare altrove eventuali dati prima di iniziare.

![schema dei componenti: raspberry pi, hard disk, router e dispositivi](diagram-it.svg)

## Installare il sistema operativo

Il Raspberry viene usato in modalità **headless**: senza monitor né tastiera, controllato da un computer attraverso la rete. La microSD viene preparata in modo che, al primo avvio, il Raspberry si connetta alla rete e accetti connessioni SSH (SSH = protocollo che permette di controllare un computer da remoto, tramite una connessione cifrata, inviandogli comandi dal terminale).

![raspberry pi imager](imager.webp)

1. Scaricare e installare **Raspberry Pi Imager** da [raspberrypi.com/software](https://www.raspberrypi.com/software/). È il programma che scrive il sistema operativo sulla microSD.
2. Inserire la microSD nel computer e avviare Imager.
3. **Dispositivo**: il modello in uso (es. Raspberry Pi 5).
4. **Sistema operativo**: *Raspberry Pi OS (other)* → **Raspberry Pi OS Lite (64-bit)**. La versione "Lite" non ha interfaccia grafica, non necessaria in questo caso.
5. **Archiviazione**: la microSD. Verificare di non selezionare un altro disco, che verrebbe cancellato.
6. Nei passaggi di **personalizzazione**, compilare:
   - **hostname** (nome del Raspberry sulla rete): in questa guida `raspi`. Se si sceglie un nome diverso, sostituirlo ovunque compaia.
   - **nome utente e password**: annotarli, servono per collegarsi. Nella guida l'utente è indicato come `TUO_UTENTE`.
   - **wi-fi**: nome e password della rete di casa, come alternativa al cavo.
   - **localizzazione**: fuso orario `Europe/Rome`, tastiera `it`.
   - **SSH**: attivare, con autenticazione tramite password. SSH è il sistema con cui il computer controlla il Raspberry; in modalità headless è indispensabile.
7. Confermare e attendere la scrittura e la verifica della scheda.
8. Inserire la microSD nel Raspberry, collegarlo al router con il cavo di rete e infine all'alimentatore. Il Raspberry si avvia da solo; il primo avvio richiede 2–3 minuti.

## Collegarsi con SSH

I comandi si inviano dal **terminale**.

- **Windows**: tasto Windows, cercare `terminale` (o `PowerShell`).
- **macOS**: cercare "Terminale" con Spotlight (cmd + spazio).
- **Linux**: cercare "Terminale" tra le applicazioni.

Il comando `ssh` apre una connessione sicura verso un altro computer. `TUO_UTENTE@raspi.local` indica l'utente con cui accedere e il dispositivo sulla rete locale:

```bash
ssh TUO_UTENTE@raspi.local
```

Al primo collegamento compare il messaggio *"The authenticity of host … can't be established. Are you sure you want to continue connecting?"*: il computer non conosce ancora il Raspberry e chiede conferma. Rispondere `yes`.

Viene poi richiesta la password. Durante la digitazione non compare alcun carattere: è il comportamento previsto.

A connessione riuscita, il prompt diventa simile a `TUO_UTENTE@raspi:~ $`. Da qui in poi i comandi vengono eseguiti sul Raspberry.

> **Se `raspi.local` non viene trovato**: aprire la pagina di amministrazione del router (l'indirizzo è di solito indicato su un'etichetta sul router), individuare `raspi` nell'elenco dei dispositivi e annotarne l'indirizzo IP, ad esempio `192.168.1.42`. Usarlo al posto del nome: `ssh TUO_UTENTE@192.168.1.42`.

### Il primo aggiornamento

`sudo` esegue un comando con privilegi di amministratore e può richiedere la password. `apt` è il gestore dei pacchetti: `update` scarica l'elenco degli aggiornamenti, `full-upgrade` li installa, `-y` conferma automaticamente:

```bash
sudo apt update && sudo apt full-upgrade -y
```

Al termine, riavviare. La connessione si interrompe: attendere circa un minuto e ricollegarsi con lo stesso comando `ssh`.

```bash
sudo reboot
```

## Collegare l'hard disk

Collegare l'hard disk a una porta USB 3 del Raspberry e, se previsto, al suo alimentatore.

### Trovare il disco

`lsblk` elenca i dischi collegati; `-o` seleziona le colonne da mostrare (nome, dimensione, filesystem, etichetta):

```bash
lsblk -o NAME,SIZE,FSTYPE,LABEL
```

Esempio di output:

```text
NAME          SIZE FSTYPE LABEL
sda           1.8T
└─sda1        1.8T exfat  MyDisk
mmcblk0      29.7G
├─mmcblk0p1   512M vfat   bootfs
└─mmcblk0p2  29.2G ext4   rootfs
```

`mmcblk0` è la microSD con il sistema e non va modificata. L'hard disk si riconosce dalla dimensione, di norma `sda`; la sua partizione è `sda1`. Se i nomi sono diversi, sostituirli nei comandi seguenti.

### Formattare il disco

La formattazione prepara il disco con un filesystem, cioè un sistema di organizzazione dei dati. Si usa **ext4**, lo standard di Linux.

> **Attenzione**: il comando seguente **cancella tutto il contenuto** del disco. Verificare il nome (`sda1`, non `mmcblk0`).

`mkfs.ext4` crea il filesystem; `-L musica` assegna l'etichetta "musica":

```bash
sudo mkfs.ext4 -L musica /dev/sda1
```

Se il disco contiene dati, viene chiesta conferma: rispondere `y`.

> Se `lsblk` mostra solo `sda` senza `sda1`, il disco non ha partizioni. Crearne una che occupi tutto lo spazio con `sudo parted /dev/sda --script mklabel gpt mkpart primary ext4 0% 100%`, poi eseguire il comando di formattazione.

### Montare il disco all'avvio

In Linux un disco va **montato**, cioè associato a una cartella: i file scritti in quella cartella finiscono sul disco. `mkdir` crea la cartella `/mnt/hdd`; `-p` evita errori se esiste già:

```bash
sudo mkdir -p /mnt/hdd
```

L'**UUID** è un codice che identifica il disco indipendentemente dalla porta USB usata. `blkid` lo mostra:

```bash
sudo blkid /dev/sda1
```

Copiare il valore tra virgolette dopo `UUID=`. Nel terminale copia e incolla funzionano con ctrl + shift + c / ctrl + shift + v o con il tasto destro.

Il file `/etc/fstab` elenca i dischi da montare all'avvio. `nano` è un editor di testo che funziona nel terminale:

```bash
sudo nano /etc/fstab
```

Aggiungere in fondo la riga seguente, sostituendo `IL_TUO_UUID`:

```text
UUID=IL_TUO_UUID  /mnt/hdd  ext4  defaults,nofail,noatime  0  2
```

Campi: disco (`UUID=...`), cartella (`/mnt/hdd`), filesystem (`ext4`), opzioni (`nofail` consente l'avvio anche con il disco scollegato; `noatime` riduce le scritture), parametri di backup e controllo del disco.

Salvare con **ctrl + o** e invio, uscire con **ctrl + x**.

`daemon-reload` ricarica la configurazione di sistema; `mount -a` monta tutti i dischi elencati in `/etc/fstab`:

```bash
sudo systemctl daemon-reload
sudo mount -a
```

`df -h` mostra lo spazio dei dischi montati. Deve comparire `/mnt/hdd` con la dimensione del disco:

```bash
df -h /mnt/hdd
```

### Preparare le cartelle

Il disco appena formattato appartiene all'amministratore. `chown` ne cambia il proprietario; `-R` applica la modifica a tutto il contenuto; `$USER` è l'utente corrente:

```bash
sudo chown -R $USER:$USER /mnt/hdd
```

Creare le cartelle necessarie:

```bash
mkdir -p /mnt/hdd/musica/download /mnt/hdd/slskd-incompleti
```

- `musica`: libreria, letta da Navidrome;
- `musica/download`: download completati di slskd, inclusi direttamente nella libreria;
- `slskd-incompleti`: download in corso, esclusi dalla libreria.

### Copiare la musica esistente (opzionale)

La musica già presente sul computer si copia in `/mnt/hdd/musica` con un client **SFTP** (trasferimento file tramite SSH): [WinSCP](https://winscp.net/) (Windows), [FileZilla](https://filezilla-project.org/) (Windows, macOS e Linux) o [Cyberduck](https://cyberduck.io/) (Windows e macOS). Parametri: server `raspi.local`, protocollo SFTP, porta 22, utente e password di SSH.

## Installare Docker

Un **container** contiene un programma e tutto ciò che serve al suo funzionamento, isolato dal resto del sistema. Docker esegue i container; Docker Compose li descrive in un unico file e li avvia con un solo comando.

![schema di docker: il file docker-compose.yml, i container e i volumi sull'hard disk](docker-it.svg)

Installazione con lo script ufficiale. `curl` scarica lo script, `-o` ne specifica il nome; il secondo comando lo esegue come amministratore:

```bash
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh
```

`usermod -aG` aggiunge l'utente al gruppo `docker`, così Docker si usa senza `sudo`:

```bash
sudo usermod -aG docker $USER
```

La modifica ha effetto dal login successivo: uscire con `exit` e ricollegarsi con `ssh`.

Verifica: il container di prova stampa un messaggio che inizia con *"Hello from Docker!"*; `--rm` lo rimuove al termine.

```bash
docker run --rm hello-world
```

### Avviare Docker solo con il disco montato

All'accensione Docker potrebbe partire prima che l'hard disk sia montato: in quel caso creerebbe le cartelle della musica sulla microSD e slskd scaricherebbe lì. `systemctl edit` crea un file di configurazione aggiuntivo per il servizio Docker:

```bash
sudo systemctl edit docker.service
```

Nello spazio indicato nel file, tra i commenti iniziali, inserire:

```ini
[Unit]
RequiresMountsFor=/mnt/hdd
```

Salvare e uscire. Docker ora attende il montaggio del disco; se il disco è scollegato, i container non partono.

## Il file docker-compose

Creare la cartella che conterrà configurazione e dati dei programmi e spostarsi al suo interno. `cd` cambia cartella; `~` indica la cartella personale:

```bash
mkdir -p ~/musica-server
cd ~/musica-server
```

### Le password in un file a parte

Le credenziali vanno nel file `.env`, letto automaticamente da Docker Compose:

```bash
nano .env
```

Contenuto, con i valori da sostituire:

```text
# accesso all'interfaccia web di slskd
SLSKD_WEB_USER=nome-utente
SLSKD_WEB_PASSWORD=password-lunga

# account soulseek
SLSKD_SOULSEEK_USER=nome-utente-soulseek
SLSKD_SOULSEEK_PASSWORD=password-soulseek
```

Soulseek non richiede registrazione: l'account viene creato al primo accesso se il nome è libero. Se il nome è già in uso, slskd non riesce a connettersi ed è necessario sceglierne un altro. Salvare e uscire (ctrl + o, invio, ctrl + x).

### Il file principale

Creare il file `docker-compose.yml`:

```bash
nano docker-compose.yml
```

Contenuto (le righe che iniziano con `#` sono commenti e vengono ignorate):

```yaml
services:
  navidrome:
    # immagine del programma e versione (latest = più recente)
    image: navidrome/navidrome:latest
    container_name: navidrome
    # utente con cui gira il container (valori del comando id)
    user: "1000:1000"
    ports:
      # porta dell'interfaccia web e delle app
      - "4533:4533"
    # riavvio automatico dopo un crash o un riavvio del raspberry
    restart: unless-stopped
    environment:
      # i file nuovi vengono rilevati dopo pochi secondi; scansione completa ogni ora
      ND_SCANNER_SCHEDULE: "@every 1h"
      # lingua dell'interfaccia web
      ND_DEFAULTLANGUAGE: "it"
    volumes:
      # dati di navidrome (utenti, playlist, statistiche)
      - ./navidrome-data:/data
      # libreria in sola lettura (:ro)
      - /mnt/hdd/musica:/music:ro

  slskd:
    image: slskd/slskd:latest
    container_name: slskd
    user: "1000:1000"
    ports:
      # interfaccia web
      - "5030:5030"
      # porta per gli scambi con gli altri utenti soulseek
      - "50300:50300"
    restart: unless-stopped
    environment:
      # credenziali, lette dal file .env
      SLSKD_USERNAME: ${SLSKD_WEB_USER}
      SLSKD_PASSWORD: ${SLSKD_WEB_PASSWORD}
      SLSKD_SLSK_USERNAME: ${SLSKD_SOULSEEK_USER}
      SLSKD_SLSK_PASSWORD: ${SLSKD_SOULSEEK_PASSWORD}
      # download completati (nella libreria) e in corso
      SLSKD_DOWNLOADS_DIR: /music/download
      SLSKD_INCOMPLETE_DIR: /incomplete
      # cartella condivisa con gli altri utenti
      SLSKD_SHARED_DIR: /music
      # consente di modificare le impostazioni dall'interfaccia web
      SLSKD_REMOTE_CONFIGURATION: "true"
    volumes:
      # dati e configurazione di slskd
      - ./slskd-data:/app
      # libreria: destinazione dei download e cartella condivisa
      - /mnt/hdd/musica:/music
      - /mnt/hdd/slskd-incompleti:/incomplete
```

Salvare e uscire.

Controllare gli ID dell'utente: il comando `id` mostra gli identificativi numerici dell'utente (`uid`) e del suo gruppo (`gid`), di norma entrambi `1000`. Se diversi, sostituirli nelle righe `user:` del file (`nano docker-compose.yml`).

```bash
id
```

Creare le cartelle dei dati, in modo che appartengano all'utente corrente:

```bash
mkdir -p navidrome-data slskd-data
```

> **Indentazione**: nei file YAML gli spazi a inizio riga sono significativi. Copiare il blocco così com'è; se si scrive a mano, usare spazi e non tabulazioni.

## Avviare tutto e primo accesso

Dalla cartella `~/musica-server`, avviare i container. `up` li crea e li avvia; `-d` li esegue in background, indipendentemente dal terminale. Il primo avvio richiede qualche minuto per il download delle immagini:

```bash
docker compose up -d
```

`ps` mostra lo stato dei container. Nella colonna `STATUS` deve comparire `Up` per entrambi:

```bash
docker compose ps
```

In caso di errori, i **log** (registro delle attività del programma) ne indicano la causa. Ultime 50 righe di slskd (sostituire con `navidrome` per l'altro container):

```bash
docker compose logs --tail 50 slskd
```

### Navidrome

Aprire [http://raspi.local:4533](http://raspi.local:4533) nel browser. Al primo accesso Navidrome chiede di creare l'utente amministratore; le stesse credenziali servono nelle app. La scansione della libreria parte subito.

Dalle impostazioni è possibile creare altri utenti.

![pagina di accesso di navidrome](navidrome-login.webp)

### slskd

Aprire [http://raspi.local:5030](http://raspi.local:5030) e accedere con `SLSKD_WEB_USER` e `SLSKD_WEB_PASSWORD` del file `.env`. Lo stato della connessione a Soulseek è indicato in alto.

![pagina di accesso di slskd](slskd-login.webp)

## Usare slskd

- **Ricerca**: nella sezione *Search*, cercare artista e album. Per ogni risultato sono indicati formato (FLAC, MP3), bitrate, velocità e coda dell'utente che condivide.
- **Download**: selezionare cartella o file e avviare il download. L'avanzamento è nella sezione *Downloads*.
- **Destinazione**: i file completati vengono salvati in `/mnt/hdd/musica/download` e Navidrome li aggiunge alla libreria.
- **Condivisione**: slskd condivide la cartella `musica`. Molti utenti Soulseek bloccano i download a chi non condivide nulla.

L'apertura della porta `50300` sul router (*port forwarding* verso il Raspberry) migliora la connettività con gli altri utenti, ma non è obbligatoria. Le interfacce web di Navidrome e slskd **non vanno esposte su internet**: per l'accesso remoto si usa Tailscale.

## Tailscale: ascoltare fuori casa

Navidrome è raggiungibile solo dalla rete di casa. **Tailscale** crea una rete privata cifrata (VPN) tra i propri dispositivi, che comunicano come se fossero sulla stessa rete locale.

1. Creare un account su [tailscale.com](https://tailscale.com/) (accesso con Google, Microsoft, GitHub o Apple).
2. Installare Tailscale sul Raspberry con lo script ufficiale, che viene scaricato ed eseguito in un unico comando:

   ```bash
   curl -fsSL https://tailscale.com/install.sh | sh
   ```

3. Collegare il Raspberry all'account. Il comando restituisce un link da aprire nel browser per autorizzare il dispositivo:

   ```bash
   sudo tailscale up
   ```

4. Installare l'app **Tailscale** sul telefono, accedere con **lo stesso account** e attivare la connessione.
5. Il Raspberry compare come `raspi` in [login.tailscale.com/admin/machines](https://login.tailscale.com/admin/machines).

Con **MagicDNS** (attivo di default), il Raspberry è raggiungibile con il nome `raspi`. Verifica: con il wi-fi del telefono disattivato e Tailscale attivo, aprire `http://raspi:4533` nel browser del telefono.

Tailscale sul Raspberry si avvia automaticamente a ogni accensione.

## Le app sul telefono

Navidrome supporta il protocollo **Subsonic** (e la sua estensione OpenSubsonic), compatibile con numerose app. Quelle consigliate:

- **Android**: [Symfonium](https://play.google.com/store/apps/details?id=app.symfonik.music.player). A pagamento (acquisto unico), con periodo di prova. Download offline, cache, Android Auto, Chromecast.
- **iOS e iPadOS**: [Arpeggi](https://apps.apple.com/app/id6503619183). Gratuita.

Configurazione: aggiungere un server (in Symfonium *media provider*) di tipo **Navidrome**, oppure **Subsonic/OpenSubsonic** se Navidrome non è in elenco, con:

- **indirizzo**: `http://raspi:4533`
- **utente e password**: quelli di Navidrome.

Fuori casa la connessione richiede **Tailscale attivo** sul telefono.

![symfonium su android](symfonium.webp)

## Manutenzione

Aggiornamenti consigliati: una volta al mese, collegandosi via SSH.

Sistema operativo:

```bash
sudo apt update && sudo apt full-upgrade -y
```

Container: `pull` scarica le nuove versioni, `up -d` riavvia quelli aggiornati, `image prune` elimina le versioni precedenti:

```bash
cd ~/musica-server
docker compose pull
docker compose up -d
docker image prune -f
```

**Spegnimento**: non togliere l'alimentazione con il Raspberry acceso, per evitare danni alla microSD e ai dati. Spegnere con il comando seguente e scollegare quando il LED diventa rosso (Pi 5) o si spegne (modelli precedenti):

```bash
sudo shutdown -h now
```

**Backup**: conservare una copia della musica su un altro disco o computer, insieme alla cartella `~/musica-server` (configurazione, utenti, playlist). È possibile usare lo stesso client SFTP impiegato per copiare la musica, oppure un sistema di backup automatizzato, la cui configurazione esula da questa guida.

## Glossario

- **terminale**: applicazione per impartire comandi testuali al computer.
- **SSH**: protocollo per controllare un computer remoto in modo sicuro.
- **headless**: computer usato senza monitor né tastiera, solo da remoto.
- **sudo**: prefisso per eseguire un comando come amministratore.
- **hostname**: nome di un dispositivo sulla rete (qui `raspi`).
- **indirizzo IP**: indirizzo numerico di un dispositivo sulla rete, ad esempio `192.168.1.42`.
- **porta**: numero che identifica un servizio su un dispositivo; Navidrome usa la 4533, slskd la 5030.
- **filesystem**: modo in cui i dati sono organizzati su un disco. **Formattare** significa creare un nuovo filesystem, cancellando il contenuto.
- **montare**: associare un disco a una cartella per accedere ai suoi file.
- **UUID**: codice univoco che identifica un disco o una partizione.
- **container**: ambiente isolato che contiene un programma e le sue dipendenze.
- **immagine Docker**: modello da cui viene creato un container.
- **Docker Compose**: strumento per definire e avviare più container da un unico file.
- **VPN**: rete privata cifrata tra dispositivi distanti.
- **Subsonic / OpenSubsonic**: protocollo con cui le app comunicano con server musicali come Navidrome.
