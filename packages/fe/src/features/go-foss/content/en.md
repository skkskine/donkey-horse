# self-hosted streaming service with raspberry pi

Guide to setting up a self-hosted music streaming service: the music lives on your own hard disk, is downloaded from Soulseek, is served by a Raspberry Pi and is available from your phone as well.

## What it is and how it works

Components:

- **Raspberry Pi**: small, low-power computer, designed to stay on all the time.
- **External hard disk**: connected to the Raspberry via USB, holds the music library.
- **Docker and Docker Compose**: run programs in isolated environments (*containers*) that are easy to install, update and remove.
- **Navidrome**: music server. Reads the library, organizes it by artist and album and makes it available.
- **slskd**: Soulseek client, used from the browser. Downloads the music.
- **Tailscale**: private network between your own devices. Lets you reach and listen to your music from outside your home.
- **Symfonium** (Android) or **Arpeggi** (iOS): mobile apps for listening.

Flow:

```text
slskd downloads an album
      ↓
the files are saved to the music folder on the hard disk
      ↓
Navidrome detects them and adds them to the library
      ↓
the music can be played from a browser or an app (desktop and mobile)
```

### Before you start

Requirements:

- a computer (Windows, macOS or Linux) with an internet connection;
- a microSD card reader;
- access to your home router, to connect the Raspberry with a cable;
- a smartphone.

Every step and every command is explained. Basic knowledge of the terminal or Linux is still useful, especially for troubleshooting (but the internet and LLMs are your friends). Technical terms are explained in the [glossary](#glossary).

**Estimated time**: 2–3 hours.

## What you need

| component | recommended choice | reason | approximate cost |
| --- | --- | --- | --- |
| Raspberry Pi | Raspberry Pi 5 with 4 GB of RAM | 4 GB of RAM is enough for this use | €60–80 |
| power supply | official 27 W USB-C | an insufficient power supply causes shutdowns and disk disconnections; with a power supply that cannot deliver 5 A the Pi 5 limits the current on the USB ports to 600 mA | €10–15 |
| microSD | 32 or 64 GB, branded (SanDisk, Samsung, Kingston), class A2 | holds the operating system; cheap cards wear out quickly | €10–15 |
| case | with heatsink or fan (the official "Active Cooler" also works) | the Raspberry stays on continuously | €10–20 |
| hard disk | external USB, preferably with its own power supply (3.5" with power adapter, or 2.5" through a powered USB hub) | a 2.5" disk powered only by the USB cable usually works, but separate power reduces the risk of disconnections | €60–120 (2–4 TB) |
| network cable | ethernet | more stable and faster than wi-fi | €5 |

Space reference: an album in FLAC (CD quality) takes 300–500 MB, in MP3 about 100 MB.

> **Warning**: the hard disk will be formatted and its contents erased. Back up any data before starting.

![component diagram: raspberry pi, hard disk, router and devices](diagram-en.svg)

## Installing the operating system

The Raspberry is used **headless**: without monitor or keyboard, controlled from a computer over the network. The microSD is prepared so that, on first boot, the Raspberry connects to the network and accepts SSH connections (SSH = protocol for controlling a computer remotely over an encrypted connection, by sending it commands from the terminal).

![raspberry pi imager](imager.webp)

1. Download and install **Raspberry Pi Imager** from [raspberrypi.com/software](https://www.raspberrypi.com/software/). It is the program that writes the operating system to the microSD.
2. Insert the microSD into the computer and open Imager.
3. **Device**: the model in use (e.g. Raspberry Pi 5).
4. **Operating system**: *Raspberry Pi OS (other)* → **Raspberry Pi OS Lite (64-bit)**. The "Lite" version has no graphical interface, which is not needed here.
5. **Storage**: the microSD. Make sure not to select another disk, as it would be erased.
6. In the **customisation** steps, fill in:
   - **hostname** (the Raspberry's name on the network): `raspi` in this guide. If you choose a different name, replace it wherever it appears.
   - **username and password**: write them down, they are needed to connect. In this guide the user is shown as `YOUR_USER`.
   - **wi-fi**: name and password of your home network, as a fallback to the cable.
   - **localization**: your time zone and keyboard layout.
   - **SSH**: enable it, with password authentication. SSH is how the computer controls the Raspberry; in headless mode it is essential.
7. Confirm and wait for the card to be written and verified.
8. Insert the microSD into the Raspberry, connect it to the router with the network cable and finally to the power supply. The Raspberry starts on its own; the first boot takes 2–3 minutes.

## Connecting with SSH

Commands are sent from the **terminal**.

- **Windows**: Windows key, search for `terminal` (or `PowerShell`).
- **macOS**: search for "Terminal" with Spotlight (cmd + space).
- **Linux**: search for "Terminal" among the applications.

The `ssh` command opens a secure connection to another computer. `YOUR_USER@raspi.local` specifies the user to log in as and the device on the local network:

```bash
ssh YOUR_USER@raspi.local
```

On the first connection the message *"The authenticity of host … can't be established. Are you sure you want to continue connecting?"* appears: the computer does not know the Raspberry yet and asks for confirmation. Answer `yes`.

The password is then requested. No characters appear while typing: this is expected.

Once connected, the prompt looks like `YOUR_USER@raspi:~ $`. From here on, commands run on the Raspberry.

> **If `raspi.local` is not found**: open the router's admin page (the address is usually printed on a label on the router), find `raspi` in the device list and note its IP address, for example `192.168.1.42`. Use it instead of the name: `ssh YOUR_USER@192.168.1.42`.

### The first update

`sudo` runs a command with administrator privileges and may ask for the password. `apt` is the package manager: `update` downloads the list of updates, `full-upgrade` installs them, `-y` confirms automatically:

```bash
sudo apt update && sudo apt full-upgrade -y
```

When it finishes, reboot. The connection drops: wait about a minute and reconnect with the same `ssh` command.

```bash
sudo reboot
```

## Connecting the hard disk

Connect the hard disk to a USB 3 port on the Raspberry and, if it has one, to its power supply.

### Finding the disk

`lsblk` lists the connected disks; `-o` selects the columns to show (name, size, filesystem, label):

```bash
lsblk -o NAME,SIZE,FSTYPE,LABEL
```

Example output:

```text
NAME          SIZE FSTYPE LABEL
sda           1.8T
└─sda1        1.8T exfat  MyDisk
mmcblk0      29.7G
├─mmcblk0p1   512M vfat   bootfs
└─mmcblk0p2  29.2G ext4   rootfs
```

`mmcblk0` is the microSD with the system and must not be touched. The hard disk can be recognized by its size, usually `sda`; its partition is `sda1`. If the names differ, replace them in the following commands.

### Formatting the disk

Formatting prepares the disk with a filesystem, i.e. a way of organizing data. **ext4**, the Linux standard, is used.

> **Warning**: the following command **erases all contents** of the disk. Double-check the name (`sda1`, not `mmcblk0`).

`mkfs.ext4` creates the filesystem; `-L music` assigns the label "music":

```bash
sudo mkfs.ext4 -L music /dev/sda1
```

If the disk contains data, confirmation is requested: answer `y`.

> If `lsblk` shows only `sda` without `sda1`, the disk has no partitions. Create one using all the space with `sudo parted /dev/sda --script mklabel gpt mkpart primary ext4 0% 100%`, then run the format command.

### Mounting the disk at boot

In Linux a disk must be **mounted**, i.e. attached to a folder: files written to that folder end up on the disk. `mkdir` creates the folder `/mnt/hdd`; `-p` avoids errors if it already exists:

```bash
sudo mkdir -p /mnt/hdd
```

The **UUID** is a code that identifies the disk regardless of the USB port used. `blkid` shows it:

```bash
sudo blkid /dev/sda1
```

Copy the value in quotes after `UUID=`. In the terminal, copy and paste work with ctrl + shift + c / ctrl + shift + v or with the right mouse button.

The file `/etc/fstab` lists the disks to mount at boot. `nano` is a text editor that runs in the terminal:

```bash
sudo nano /etc/fstab
```

Add the following line at the end, replacing `YOUR_UUID`:

```text
UUID=YOUR_UUID  /mnt/hdd  ext4  defaults,nofail,noatime  0  2
```

Fields: disk (`UUID=...`), folder (`/mnt/hdd`), filesystem (`ext4`), options (`nofail` allows booting even with the disk disconnected; `noatime` reduces writes), backup and disk check parameters.

Save with **ctrl + o** and enter, exit with **ctrl + x**.

`daemon-reload` reloads the system configuration; `mount -a` mounts all the disks listed in `/etc/fstab`:

```bash
sudo systemctl daemon-reload
sudo mount -a
```

`df -h` shows the space on mounted disks. `/mnt/hdd` must appear with the size of the disk:

```bash
df -h /mnt/hdd
```

### Preparing the folders

The freshly formatted disk belongs to the administrator. `chown` changes its owner; `-R` applies the change to all contents; `$USER` is the current user:

```bash
sudo chown -R $USER:$USER /mnt/hdd
```

Create the required folders:

```bash
mkdir -p /mnt/hdd/music/download /mnt/hdd/slskd-incomplete
```

- `music`: the library, read by Navidrome;
- `music/download`: completed slskd downloads, included directly in the library;
- `slskd-incomplete`: downloads in progress, kept out of the library.

### Copying existing music (optional)

Music already on your computer is copied to `/mnt/hdd/music` with an **SFTP** client (file transfer over SSH): [WinSCP](https://winscp.net/) (Windows), [FileZilla](https://filezilla-project.org/) (Windows, macOS and Linux) or [Cyberduck](https://cyberduck.io/) (Windows and macOS). Settings: server `raspi.local`, protocol SFTP, port 22, SSH username and password.

## Installing Docker

A **container** holds a program and everything it needs to run, isolated from the rest of the system. Docker runs containers; Docker Compose describes them in a single file and starts them with one command.

![docker diagram: the docker-compose.yml file, the containers and the volumes on the hard disk](docker-en.svg)

Installation with the official script. `curl` downloads the script, `-o` sets its name; the second command runs it as administrator:

```bash
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh
```

`usermod -aG` adds the user to the `docker` group, so Docker can be used without `sudo`:

```bash
sudo usermod -aG docker $USER
```

The change takes effect at the next login: log out with `exit` and reconnect with `ssh`.

Check: the test container prints a message starting with *"Hello from Docker!"*; `--rm` removes it afterwards.

```bash
docker run --rm hello-world
```

### Start Docker only with the disk mounted

At boot Docker might start before the hard disk is mounted: in that case it would create the music folders on the microSD and slskd would download there. `systemctl edit` creates an additional configuration file for the Docker service:

```bash
sudo systemctl edit docker.service
```

In the space indicated in the file, among the initial comments, insert:

```ini
[Unit]
RequiresMountsFor=/mnt/hdd
```

Save and exit. Docker now waits for the disk to be mounted; if the disk is unplugged, the containers do not start.

## The docker-compose file

Create the folder that will hold the programs' configuration and data, and move into it. `cd` changes folder; `~` is the home folder:

```bash
mkdir -p ~/music-server
cd ~/music-server
```

### Passwords in a separate file

Credentials go in the `.env` file, read automatically by Docker Compose:

```bash
nano .env
```

Contents, with the values to replace:

```text
# login for the slskd web interface
SLSKD_WEB_USER=username
SLSKD_WEB_PASSWORD=long-password

# soulseek account
SLSKD_SOULSEEK_USER=soulseek-username
SLSKD_SOULSEEK_PASSWORD=soulseek-password
```

Soulseek requires no registration: the account is created on first login if the name is free. If the name is already taken, slskd cannot connect and another one must be chosen. Save and exit (ctrl + o, enter, ctrl + x).

### The main file

Create the file `docker-compose.yml`:

```bash
nano docker-compose.yml
```

Contents (lines starting with `#` are comments and are ignored):

```yaml
services:
  navidrome:
    # program image and version (latest = most recent)
    image: navidrome/navidrome:latest
    container_name: navidrome
    # user the container runs as (values from the id command)
    user: "1000:1000"
    ports:
      # port for the web interface and the apps
      - "4533:4533"
    # restart automatically after a crash or a reboot of the raspberry
    restart: unless-stopped
    environment:
      # new files are detected within a few seconds; full scan every hour
      ND_SCANNER_SCHEDULE: "@every 1h"
      # web interface language
      ND_DEFAULTLANGUAGE: "en"
    volumes:
      # navidrome data (users, playlists, statistics)
      - ./navidrome-data:/data
      # library, read-only (:ro)
      - /mnt/hdd/music:/music:ro

  slskd:
    image: slskd/slskd:latest
    container_name: slskd
    user: "1000:1000"
    ports:
      # web interface
      - "5030:5030"
      # port for exchanges with other soulseek users
      - "50300:50300"
    restart: unless-stopped
    environment:
      # credentials, read from the .env file
      SLSKD_USERNAME: ${SLSKD_WEB_USER}
      SLSKD_PASSWORD: ${SLSKD_WEB_PASSWORD}
      SLSKD_SLSK_USERNAME: ${SLSKD_SOULSEEK_USER}
      SLSKD_SLSK_PASSWORD: ${SLSKD_SOULSEEK_PASSWORD}
      # completed downloads (inside the library) and in-progress ones
      SLSKD_DOWNLOADS_DIR: /music/download
      SLSKD_INCOMPLETE_DIR: /incomplete
      # folder shared with other users
      SLSKD_SHARED_DIR: /music
      # allows changing settings from the web interface
      SLSKD_REMOTE_CONFIGURATION: "true"
    volumes:
      # slskd data and configuration
      - ./slskd-data:/app
      # library: download destination and shared folder
      - /mnt/hdd/music:/music
      - /mnt/hdd/slskd-incomplete:/incomplete
```

Save and exit.

Check the user IDs: the `id` command shows the numeric identifiers of the user (`uid`) and of their group (`gid`), usually both `1000`. If they differ, replace them in the `user:` lines of the file (`nano docker-compose.yml`).

```bash
id
```

Create the data folders, so that they belong to the current user:

```bash
mkdir -p navidrome-data slskd-data
```

> **Indentation**: in YAML files the spaces at the start of a line are significant. Copy the block as it is; if typing by hand, use spaces, not tabs.

## Starting everything and first login

From the `~/music-server` folder, start the containers. `up` creates and starts them; `-d` runs them in the background, independently of the terminal. The first start takes a few minutes to download the images:

```bash
docker compose up -d
```

`ps` shows the status of the containers. The `STATUS` column must show `Up` for both:

```bash
docker compose ps
```

In case of errors, the **logs** (record of the program's activity) show the cause. Last 50 lines of slskd (replace with `navidrome` for the other container):

```bash
docker compose logs --tail 50 slskd
```

### Navidrome

Open [http://raspi.local:4533](http://raspi.local:4533) in the browser. On first access Navidrome asks to create the admin user; the same credentials are used in the apps. The library scan starts immediately.

Other users can be created from the settings.

![navidrome login page](navidrome-login.webp)

### slskd

Open [http://raspi.local:5030](http://raspi.local:5030) and log in with `SLSKD_WEB_USER` and `SLSKD_WEB_PASSWORD` from the `.env` file. The Soulseek connection status is shown at the top.

![slskd login page](slskd-login.webp)

## Using slskd

- **Search**: in the *Search* section, search for artist and album. Each result shows format (FLAC, MP3), bitrate, speed and queue of the sharing user.
- **Download**: select a folder or files and start the download. Progress is in the *Downloads* section.
- **Destination**: completed files are saved to `/mnt/hdd/music/download` and Navidrome adds them to the library.
- **Sharing**: slskd shares the `music` folder. Many Soulseek users block downloads from people who share nothing.

Opening port `50300` on the router (*port forwarding* to the Raspberry) improves connectivity with other users, but is not required. The Navidrome and slskd web interfaces **must not be exposed to the internet**: remote access goes through Tailscale.

## Tailscale: listening outside your home

Navidrome is only reachable from the home network. **Tailscale** creates an encrypted private network (VPN) between your devices, which communicate as if they were on the same local network.

1. Create an account on [tailscale.com](https://tailscale.com/) (sign in with Google, Microsoft, GitHub or Apple).
2. Install Tailscale on the Raspberry with the official script, downloaded and run in a single command:

   ```bash
   curl -fsSL https://tailscale.com/install.sh | sh
   ```

3. Connect the Raspberry to the account. The command prints a link to open in the browser to authorize the device:

   ```bash
   sudo tailscale up
   ```

4. Install the **Tailscale** app on the phone, sign in with **the same account** and turn on the connection.
5. The Raspberry appears as `raspi` in [login.tailscale.com/admin/machines](https://login.tailscale.com/admin/machines).

With **MagicDNS** (on by default), the Raspberry is reachable by the name `raspi`. Check: with the phone's wi-fi off and Tailscale on, open `http://raspi:4533` in the phone's browser.

Tailscale on the Raspberry starts automatically at every boot.

## Phone apps

Navidrome supports the **Subsonic** protocol (and its OpenSubsonic extension), compatible with many apps. Recommended ones:

- **Android**: [Symfonium](https://play.google.com/store/apps/details?id=app.symfonik.music.player). Paid (one-time purchase), with a trial period. Offline downloads, cache, Android Auto, Chromecast.
- **iOS and iPadOS**: [Arpeggi](https://apps.apple.com/app/id6503619183). Free.

Setup: add a server (in Symfonium a *media provider*) of type **Navidrome**, or **Subsonic/OpenSubsonic** if Navidrome is not listed, with:

- **address**: `http://raspi:4533`
- **username and password**: the Navidrome ones.

Outside your home the connection requires **Tailscale to be on** on the phone.

![symfonium on android](symfonium.webp)

## Maintenance

Recommended updates: once a month, connecting via SSH.

Operating system:

```bash
sudo apt update && sudo apt full-upgrade -y
```

Containers: `pull` downloads the new versions, `up -d` restarts the updated ones, `image prune` deletes the old versions:

```bash
cd ~/music-server
docker compose pull
docker compose up -d
docker image prune -f
```

**Shutting down**: do not cut the power while the Raspberry is running, to avoid damaging the microSD and the data. Shut it down with the following command and unplug it when the LED turns red (Pi 5) or goes off (older models):

```bash
sudo shutdown -h now
```

**Backup**: keep a copy of the music on another disk or computer, together with the `~/music-server` folder (configuration, users, playlists). The same SFTP client used to copy the music works for this, as does an automated backup system, whose setup is beyond the scope of this guide.

## Glossary

- **terminal**: application for giving text commands to the computer.
- **SSH**: protocol for securely controlling a remote computer.
- **headless**: a computer used without monitor or keyboard, only remotely.
- **sudo**: prefix to run a command as administrator.
- **hostname**: the name of a device on the network (here `raspi`).
- **IP address**: numeric address of a device on the network, for example `192.168.1.42`.
- **port**: number that identifies a service on a device; Navidrome uses 4533, slskd 5030.
- **filesystem**: the way data is organized on a disk. **Formatting** means creating a new filesystem, erasing the contents.
- **mount**: attach a disk to a folder to access its files.
- **UUID**: unique code identifying a disk or partition.
- **container**: isolated environment holding a program and its dependencies.
- **Docker image**: template from which a container is created.
- **Docker Compose**: tool to define and start several containers from a single file.
- **VPN**: encrypted private network between distant devices.
- **Subsonic / OpenSubsonic**: protocol the apps use to talk to music servers such as Navidrome.
