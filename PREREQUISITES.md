# AURA local installation prerequisites

This guide explains how to install and run AURA on a Windows or Linux computer. It is written for people who are not familiar with software development.

Use only the section for your operating system:

- [Windows installation](#windows-installation)
- [Linux installation](#linux-installation)

## What will be installed

AURA has three application parts:

- A website that opens in your browser.
- An API that handles login, courses, lessons, quizzes, and progress.
- A background worker that creates AI-powered content.

The following software is required:

| Software                     | Required version                                                | Why AURA needs it                                                   |
| ---------------------------- | --------------------------------------------------------------- | ------------------------------------------------------------------- |
| Git                          | A current version                                               | Downloads the AURA source code and future updates.                  |
| Node.js                      | Version 22 or newer; Node.js 22 LTS is recommended              | Runs the website, API, worker, and setup tools.                     |
| npm                          | Included with Node.js                                           | Installs pnpm.                                                      |
| pnpm                         | Exactly `11.12.0` is recommended                                | Installs all JavaScript packages in the AURA monorepo.              |
| Docker                       | A current supported version                                     | Runs PostgreSQL and Redis in isolated containers.                   |
| Docker Compose               | Compose v2, used as `docker compose`                            | Starts PostgreSQL and Redis together.                               |
| Web browser                  | Chrome, Edge, or Firefox                                        | Opens the AURA application.                                         |
| Text editor                  | Notepad, Visual Studio Code, Nano, or another plain-text editor | Edits the private `.env` configuration file.                        |
| OpenAI-compatible API access | API key, base URL, chat model, and embedding model              | Powers course, lesson, quiz, tutor, safety, and embedding features. |

You do **not** need to install PostgreSQL, pgvector, Redis, Prisma, Next.js, TypeScript, or any package from the individual `package.json` files manually. Docker and pnpm install these items for the project.

## Computer and account requirements

Before beginning, make sure you have:

- A 64-bit Windows or Linux computer.
- At least 8 GB of RAM. More memory will make Docker and the application run more comfortably.
- At least 10 GB of free disk space; 15 GB or more is recommended.
- A stable internet connection for downloading software, Docker images, and application packages.
- Permission to install software on the computer.
- Hardware virtualization enabled for Docker. It is normally already enabled on modern computers.
- Credentials for an OpenAI-compatible provider:
  - An API base URL.
  - An API key.
  - A chat model name.
  - An embedding model name.

AI providers may charge for API usage. Check the provider's pricing and account limits before using AI generation features.

## A few beginner notes

- A **terminal** is a text window in which you enter commands.
- On Windows, this guide uses **PowerShell**.
- On Linux, this guide uses the standard **Terminal** application.
- Run one command block at a time and wait for it to finish.
- Do not type explanatory text from this document into the terminal.
- Commands must be run from the AURA project folder after the source code has been downloaded.
- If a command asks for a Linux password, type the password used to sign in to the computer. Linux does not display dots or stars while a terminal password is being typed; this is normal.
- Lines that begin with `#` are comments and do not need to be run.

## Network ports used by AURA

AURA uses these local ports:

| Port   | Used by                        | Address                            |
| ------ | ------------------------------ | ---------------------------------- |
| `3000` | AURA website                   | `http://localhost:3000`            |
| `4000` | AURA API and API documentation | `http://localhost:4000`            |
| `5433` | PostgreSQL database container  | Used internally by the application |
| `6379` | Redis container                | Used internally by the application |

If another program is already using one of these ports, AURA may not start. See [Port already in use](#port-already-in-use) in the troubleshooting section.

---

# Windows installation

These instructions are for a 64-bit Windows 10 or Windows 11 computer. Use a normal PowerShell window unless a step specifically says to use **PowerShell as Administrator**.

## Windows step 1: Install or update WSL 2

Docker Desktop uses Windows Subsystem for Linux 2, usually called WSL 2, to run AURA's Linux database containers.

1. Open the Start menu.
2. Type `PowerShell`.
3. Right-click **Windows PowerShell** or **Terminal**.
4. Select **Run as administrator**.
5. Select **Yes** if Windows asks whether the application may make changes.
6. Run:

   ```powershell
   wsl --install
   ```

7. Then run:

   ```powershell
   wsl --update
   ```

8. Restart the computer if Windows asks you to restart.
9. After restarting, open PowerShell normally and check WSL:

   ```powershell
   wsl --version
   ```

If `wsl --install` says WSL is already installed, continue with `wsl --update`. If the command is unavailable, update Windows and follow the [official Microsoft WSL installation guide](https://learn.microsoft.com/windows/wsl/install).

## Windows step 2: Install Git

1. Open the [official Git for Windows download page](https://git-scm.com/download/win).
2. Download the 64-bit installer.
3. Open the downloaded installer.
4. Keep the default choices unless your organization has given you different instructions.
5. When asked how Git should be used from the command line, keep the option that allows Git to be used from the command line and third-party software.
6. Finish the installation.
7. Close any existing PowerShell windows and open a new normal PowerShell window.
8. Check the installation:

   ```powershell
   git --version
   ```

The command should print a version such as `git version 2.x.x`.

## Windows step 3: Install Node.js

The repository supports Node.js 22 or newer. Node.js 22 LTS matches the version used by the project's Docker images and is the safest choice for this setup.

1. Open the [official Node.js download page](https://nodejs.org/en/download).
2. Select the **LTS** release for Windows. If the page offers several releases, select Node.js `22.x`.
3. Download the Windows 64-bit `.msi` installer.
4. Open the installer.
5. Accept the license agreement.
6. Keep the default installation location and default features.
7. Make sure **npm package manager** remains selected.
8. Finish the installation.
9. Close PowerShell and open it again.
10. Check Node.js and npm:

    ```powershell
    node --version
    npm --version
    ```

The Node.js version must begin with `v22` or show a newer supported LTS version.

## Windows step 4: Install pnpm

The project declares pnpm `11.12.0`. Install that exact version:

```powershell
npm install --global pnpm@11.12.0
```

Check it:

```powershell
pnpm --version
```

The expected result is:

```text
11.12.0
```

If PowerShell says scripts are disabled, see [PowerShell says running scripts is disabled](#powershell-says-running-scripts-is-disabled).

## Windows step 5: Install Docker Desktop

1. Open the [official Docker Desktop for Windows installation page](https://docs.docker.com/desktop/setup/install/windows-install/).
2. Download Docker Desktop for your processor:
   - Most Windows computers use **x86_64**.
   - Choose **Arm** only if Windows Settings says the computer has an ARM processor.
3. Open `Docker Desktop Installer.exe`.
4. Use the recommended per-user installation when it is offered.
5. Keep **Use WSL 2 instead of Hyper-V** selected.
6. Finish the installation.
7. Restart Windows if the installer asks you to restart.
8. Open **Docker Desktop** from the Start menu.
9. Accept the displayed terms if you agree to them.
10. Wait until Docker Desktop reports that the Docker engine is running.
11. Make sure Docker is using Linux containers. AURA's PostgreSQL and Redis images are Linux containers.

Open a new normal PowerShell window and run:

```powershell
docker --version
docker compose version
docker run --rm hello-world
```

The final command downloads a small test image and should display a message beginning with `Hello from Docker!`.

Docker Desktop must be open and running whenever AURA's database services are used.

## Windows step 6: Download AURA

Choose a simple folder in your Windows user directory:

```powershell
Set-Location $HOME
New-Item -ItemType Directory -Force -Path "AURA-Projects" | Out-Null
Set-Location "AURA-Projects"
git clone https://github.com/reva-os/AURA.git
Set-Location "AURA"
```

Check that you are in the correct folder:

```powershell
Get-Location
Get-Item package.json
```

`Get-Item package.json` should display information about the file without an error.

If you already downloaded AURA, do not clone it again. Change to its folder instead:

```powershell
Set-Location "C:\full\path\to\AURA"
```

Replace `C:\full\path\to\AURA` with the real folder location.

## Windows step 7: Create the private configuration file

AURA reads its local configuration from a file named `.env` in the project root.

Create it from the safe example:

```powershell
Copy-Item .env.example .env
```

Generate two different random security secrets. Run this command twice and keep both results:

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Open the configuration file:

```powershell
notepad .env
```

In Notepad:

1. Replace the value of `JWT_ACCESS_SECRET` with the first random result.
2. Replace the value of `JWT_REFRESH_SECRET` with the second random result.
3. Fill in the AI provider settings described below.
4. Select **File > Save**.
5. Close Notepad.

The required AI section must contain real values:

```dotenv
AI_PROVIDER=openai-compatible
AI_BASE_URL=https://api.openai.com/v1
AI_API_KEY=your-real-api-key
AI_MODEL_COURSE=your-chat-model-name
AI_MODEL_LESSON=your-chat-model-name
AI_MODEL_QUIZ=your-chat-model-name
AI_MODEL_TUTOR=your-chat-model-name
AI_MODEL_SAFETY=your-chat-model-name
EMBEDDING_MODEL=your-embedding-model-name
```

Important:

- Replace every `your-...` value. Do not leave those example words in the file.
- The five `AI_MODEL_...` variables may use the same chat model if the provider supports the required OpenAI-compatible chat completions API.
- `EMBEDDING_MODEL` must be an embedding model, not a chat model.
- For OpenAI, create or manage keys at the [OpenAI API key page](https://platform.openai.com/api-keys) and choose model identifiers from the [OpenAI model documentation](https://platform.openai.com/docs/models).
- For another provider, use the base URL, key, and model names supplied by that provider. The provider must support OpenAI-compatible `/v1/chat/completions` and `/v1/embeddings` endpoints.
- Do not add quotation marks around values unless the provider specifically requires them.
- Do not add spaces before or after the `=` character.
- Never send the `.env` file or API key to another person.
- Edit `.env`, not `.env.example` or `.env.local`.

The remaining default database and Redis values in `.env.example` already match `docker-compose.yml` and normally should not be changed.

The local demo password defaults to `AuraDemo!2026`. You may change `DEMO_PASSWORD` before seeding the database. If you change it, use the new value when signing in.

## Windows step 8: Install AURA packages

Make sure PowerShell is still in the AURA folder, then run:

```powershell
pnpm install --frozen-lockfile
```

This downloads all packages listed in the monorepo lockfile. It can take several minutes on the first run.

Warnings are not always failures. Continue if the command finishes without red error text and returns to the PowerShell prompt.

## Windows step 9: Start PostgreSQL and Redis

First, confirm Docker Desktop is open and says the engine is running.

From the AURA folder, run:

```powershell
docker compose up -d
```

The first run downloads the PostgreSQL/pgvector and Redis images. Wait for it to finish.

Check both services:

```powershell
docker compose ps
```

The list should include:

- `postgres`, eventually showing `healthy`.
- `redis`, eventually showing `healthy`.

If either service says `starting`, wait about 10 seconds and run `docker compose ps` again.

## Windows step 10: Prepare and seed the database

Run these commands one at a time in this exact order:

```powershell
pnpm db:generate
```

```powershell
pnpm build
```

```powershell
pnpm --filter @aura/db migrate:deploy
```

```powershell
pnpm db:seed
```

What these commands do:

1. `db:generate` creates the database client used by the code.
2. `build` compiles the shared workspace packages and verifies that every application can be built. This is required on a fresh clone before seeding or running AURA.
3. `migrate:deploy` creates the database tables and enables the committed database structure.
4. `db:seed` creates demonstration users and a sample Python course.

## Windows step 11: Start AURA

Run:

```powershell
pnpm dev
```

Keep this PowerShell window open. It is running the website, API, and background worker.

Wait until the output includes messages showing:

- The web application is ready on port `3000`.
- The API is listening on port `4000`.
- The generation worker is ready.

Open these addresses in a web browser:

- AURA: [http://localhost:3000](http://localhost:3000)
- API documentation: [http://localhost:4000/documentation](http://localhost:4000/documentation)
- API health: [http://localhost:4000/api/v1/health](http://localhost:4000/api/v1/health)
- API readiness: [http://localhost:4000/api/v1/ready](http://localhost:4000/api/v1/ready)

Use either seeded account:

| Account type  | Email                | Password                               |
| ------------- | -------------------- | -------------------------------------- |
| Learner       | `learner@aura.local` | The value of `DEMO_PASSWORD` in `.env` |
| Administrator | `admin@aura.local`   | The value of `DEMO_PASSWORD` in `.env` |

With the unchanged local default, the password is `AuraDemo!2026`.

## Windows: Stop and start AURA later

To stop the website, API, and worker:

1. Click the PowerShell window running `pnpm dev`.
2. Press `Ctrl+C`.
3. Wait for the processes to stop.

To stop PostgreSQL and Redis while keeping their saved data:

```powershell
docker compose down
```

To start AURA on another day:

1. Open Docker Desktop and wait for the engine to run.
2. Open PowerShell.
3. Enter the project folder:

   ```powershell
   Set-Location "$HOME\AURA-Projects\AURA"
   ```

4. Start the database services:

   ```powershell
   docker compose up -d
   ```

5. Start AURA:

   ```powershell
   pnpm dev
   ```

You do not need to reinstall packages, rebuild, migrate, or seed every time.

---

# Linux installation

The commands below work on common 64-bit Linux distributions. Package installation examples are provided for Ubuntu/Debian and Fedora/RHEL. Do not run both package-manager sections.

## Linux step 1: Open a terminal and install basic tools

Open the application named **Terminal**.

For Ubuntu, Debian, Linux Mint, Pop!_OS, and related distributions, run:

```bash
sudo apt update
sudo apt install -y git curl ca-certificates nano
```

For Fedora, RHEL, Rocky Linux, AlmaLinux, and related distributions, run:

```bash
sudo dnf install -y git curl ca-certificates nano
```

Check Git and curl:

```bash
git --version
curl --version
```

If your distribution uses a different package manager, install current versions of `git`, `curl`, and `ca-certificates` using its software manager.

## Linux step 2: Install Node.js with nvm

`nvm` installs Node.js for your user account and avoids changing Linux system files.

Install nvm:

```bash
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.4/install.sh | bash
```

Load nvm into the current terminal:

```bash
export NVM_DIR="$HOME/.nvm"
[ -s "$NVM_DIR/nvm.sh" ] && \. "$NVM_DIR/nvm.sh"
```

Install and select Node.js 22:

```bash
nvm install 22
nvm use 22
nvm alias default 22
```

Check Node.js and npm:

```bash
node --version
npm --version
```

The Node.js version should begin with `v22`.

If the `nvm` command is not found after opening a new terminal, read the instructions printed by the nvm installer or follow the [official nvm documentation](https://github.com/nvm-sh/nvm).

## Linux step 3: Install pnpm

Install the project's declared pnpm version:

```bash
npm install --global pnpm@11.12.0
```

Check it:

```bash
pnpm --version
```

The expected result is:

```text
11.12.0
```

Do not use `sudo npm install`. Node.js was installed for your user through nvm, so `sudo` is not required for pnpm.

## Linux step 4: Install Docker Engine and Docker Compose

The following method uses Docker's official convenience installer. Docker documents this installer for development environments; AURA's local setup is a development environment. For a production server or organization-managed computer, use your administrator's approved installation method or the manual instructions for your distribution in the [official Docker Engine documentation](https://docs.docker.com/engine/install/).

Download the installer:

```bash
curl -fsSL https://get.docker.com -o get-docker.sh
```

Optional but recommended: preview what the script will do:

```bash
sudo sh ./get-docker.sh --dry-run
```

Install Docker:

```bash
sudo sh ./get-docker.sh
rm ./get-docker.sh
```

Start Docker now and whenever Linux starts:

```bash
sudo systemctl enable --now docker
```

Allow your user account to run Docker commands:

```bash
sudo usermod -aG docker "$USER"
```

Now **sign out of Linux completely and sign in again**. Opening only a new terminal may not be enough.

After signing in again, open Terminal and check Docker:

```bash
docker --version
docker compose version
docker run --rm hello-world
```

The final command should display a message beginning with `Hello from Docker!`.

Membership in the `docker` group gives the user permission to control Docker and should only be granted on a trusted personal or development computer.

## Linux step 5: Download AURA

Create a project folder in your home directory and clone AURA:

```bash
cd "$HOME"
mkdir -p AURA-Projects
cd AURA-Projects
git clone https://github.com/reva-os/AURA.git
cd AURA
```

Check that you are in the correct folder:

```bash
pwd
ls package.json
```

The second command should print `package.json` without an error.

If you already downloaded AURA, do not clone it again. Enter its real folder instead:

```bash
cd "/full/path/to/AURA"
```

## Linux step 6: Create the private configuration file

Create `.env` from the safe example:

```bash
cp .env.example .env
```

Generate two different random security secrets. Run the command twice and keep both results:

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Open the file with Nano:

```bash
nano .env
```

In Nano:

1. Use the arrow keys to move around.
2. Replace `JWT_ACCESS_SECRET` with the first random result.
3. Replace `JWT_REFRESH_SECRET` with the second random result.
4. Fill in the required AI provider values shown below.
5. Press `Ctrl+O` to save.
6. Press `Enter` to confirm the filename.
7. Press `Ctrl+X` to close Nano.

The required AI section must contain real values:

```dotenv
AI_PROVIDER=openai-compatible
AI_BASE_URL=https://api.openai.com/v1
AI_API_KEY=your-real-api-key
AI_MODEL_COURSE=your-chat-model-name
AI_MODEL_LESSON=your-chat-model-name
AI_MODEL_QUIZ=your-chat-model-name
AI_MODEL_TUTOR=your-chat-model-name
AI_MODEL_SAFETY=your-chat-model-name
EMBEDDING_MODEL=your-embedding-model-name
```

Important:

- Replace every `your-...` value. Do not leave those example words in the file.
- The five `AI_MODEL_...` variables may use the same chat model if the provider supports the required OpenAI-compatible chat completions API.
- `EMBEDDING_MODEL` must be an embedding model, not a chat model.
- For OpenAI, create or manage keys at the [OpenAI API key page](https://platform.openai.com/api-keys) and choose model identifiers from the [OpenAI model documentation](https://platform.openai.com/docs/models).
- For another provider, use the base URL, key, and model names supplied by that provider. The provider must support OpenAI-compatible `/v1/chat/completions` and `/v1/embeddings` endpoints.
- Do not add quotation marks around values unless the provider specifically requires them.
- Do not add spaces before or after the `=` character.
- Never send the `.env` file or API key to another person.
- Edit `.env`, not `.env.example` or `.env.local`.

The database and Redis defaults already match `docker-compose.yml` and normally should not be changed.

The local demo password defaults to `AuraDemo!2026`. You may change `DEMO_PASSWORD` before seeding. If you change it, use the new value when signing in.

## Linux step 7: Install AURA packages

From the AURA folder, run:

```bash
pnpm install --frozen-lockfile
```

This downloads all packages listed in the lockfile. The first installation can take several minutes.

Warnings are not always failures. Continue if the command completes and returns to the terminal prompt without an error.

## Linux step 8: Start PostgreSQL and Redis

Run:

```bash
docker compose up -d
```

The first run downloads the PostgreSQL/pgvector and Redis images.

Check both services:

```bash
docker compose ps
```

The list should include:

- `postgres`, eventually showing `healthy`.
- `redis`, eventually showing `healthy`.

If either service says `starting`, wait about 10 seconds and run `docker compose ps` again.

## Linux step 9: Prepare and seed the database

Run these commands one at a time in this exact order:

```bash
pnpm db:generate
```

```bash
pnpm build
```

```bash
pnpm --filter @aura/db migrate:deploy
```

```bash
pnpm db:seed
```

What these commands do:

1. `db:generate` creates the database client used by the code.
2. `build` compiles the shared workspace packages and verifies that every application can be built. This is required on a fresh clone before seeding or running AURA.
3. `migrate:deploy` creates the database tables and enables the committed database structure.
4. `db:seed` creates demonstration users and a sample Python course.

## Linux step 10: Start AURA

Run:

```bash
pnpm dev
```

Keep this terminal open. It is running the website, API, and background worker.

Wait until the output shows:

- The web application is ready on port `3000`.
- The API is listening on port `4000`.
- The generation worker is ready.

Open these addresses in a browser:

- AURA: [http://localhost:3000](http://localhost:3000)
- API documentation: [http://localhost:4000/documentation](http://localhost:4000/documentation)
- API health: [http://localhost:4000/api/v1/health](http://localhost:4000/api/v1/health)
- API readiness: [http://localhost:4000/api/v1/ready](http://localhost:4000/api/v1/ready)

Use either seeded account:

| Account type  | Email                | Password                               |
| ------------- | -------------------- | -------------------------------------- |
| Learner       | `learner@aura.local` | The value of `DEMO_PASSWORD` in `.env` |
| Administrator | `admin@aura.local`   | The value of `DEMO_PASSWORD` in `.env` |

With the unchanged local default, the password is `AuraDemo!2026`.

## Linux: Stop and start AURA later

To stop the website, API, and worker:

1. Click the terminal running `pnpm dev`.
2. Press `Ctrl+C`.
3. Wait for all processes to stop.

To stop PostgreSQL and Redis while keeping their data:

```bash
docker compose down
```

To start AURA on another day:

```bash
cd "$HOME/AURA-Projects/AURA"
docker compose up -d
pnpm dev
```

You do not need to reinstall packages, rebuild, migrate, or seed every time.

---

# Troubleshooting

## A command says it cannot find `package.json`

The terminal is not in the AURA project folder.

On Windows:

```powershell
Set-Location "$HOME\AURA-Projects\AURA"
Get-Item package.json
```

On Linux:

```bash
cd "$HOME/AURA-Projects/AURA"
ls package.json
```

If AURA was placed somewhere else, use that location.

## `git`, `node`, `npm`, or `pnpm` is not recognized

1. Close the terminal completely.
2. Open a new terminal.
3. Run the version check again.
4. If it still fails, repeat the installation step for the missing program.

On Linux, if only `nvm` or `node` is missing, load nvm:

```bash
export NVM_DIR="$HOME/.nvm"
[ -s "$NVM_DIR/nvm.sh" ] && \. "$NVM_DIR/nvm.sh"
nvm use 22
```

## PowerShell says running scripts is disabled

If PowerShell blocks `pnpm.ps1`, first try the command through its Windows command wrapper:

```powershell
pnpm.cmd --version
```

You can also allow locally installed scripts for your Windows user:

```powershell
Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned
```

Press `Y` when asked, close PowerShell, open it again, and retry `pnpm --version`.

Do not change an organization-managed computer's execution policy without permission from its administrator.

## Docker says the daemon is not running

On Windows:

1. Open Docker Desktop.
2. Wait until it reports that the engine is running.
3. Retry:

   ```powershell
   docker compose up -d
   ```

On Linux:

```bash
sudo systemctl start docker
sudo systemctl status docker
```

Press `q` to leave the status screen.

## Linux says permission denied when connecting to Docker

Run:

```bash
sudo usermod -aG docker "$USER"
```

Then sign out of Linux completely and sign in again. Confirm membership:

```bash
groups
```

The output should include `docker`.

## `docker compose` is not available

The modern command contains a space: `docker compose`.

Do not use the older `docker-compose` command unless you intentionally installed the legacy tool.

On Windows, update Docker Desktop. On Linux, install the Docker Compose plugin by following the [official Docker Compose installation guide](https://docs.docker.com/compose/install/linux/).

## PostgreSQL or Redis is unhealthy

Check container status:

```bash
docker compose ps
```

Read the PostgreSQL logs:

```bash
docker compose logs postgres
```

Read the Redis logs:

```bash
docker compose logs redis
```

Restart both services:

```bash
docker compose restart
```

## Port already in use

Another application is using one of AURA's ports: `3000`, `4000`, `5433`, or `6379`.

On Windows PowerShell:

```powershell
Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue |
  Where-Object { $_.LocalPort -in 3000, 4000, 5433, 6379 } |
  Select-Object LocalAddress, LocalPort, OwningProcess
```

On Linux:

```bash
sudo ss -ltnp | grep -E ':(3000|4000|5433|6379)\b'
```

Close the program using the required port, then retry. If you cannot identify or stop it safely, ask the computer administrator for help.

## AURA says an AI setting is required

Errors such as these mean `.env` is incomplete:

- `AI_API_KEY is required`
- `AI_MODEL_COURSE is required`
- `AI_MODEL_LESSON is required`
- `AI_MODEL_QUIZ is required`
- `AI_MODEL_TUTOR is required`
- `AI_MODEL_SAFETY is required`
- `EMBEDDING_MODEL is required`

Open the root `.env` file, fill in all required provider values, save it, stop `pnpm dev` with `Ctrl+C`, and start it again.

## AI generation starts but later fails

Check all of the following:

- The API key is active and has not expired.
- The provider account has available credit or quota.
- `AI_BASE_URL` is correct and normally ends in `/v1`.
- Every chat model name exactly matches a model available to the provider account.
- The embedding model supports the provider's embeddings endpoint.
- A firewall, VPN, or company proxy is not blocking the provider.

Provider failures remain visible in AURA and are not silently replaced with fake generated content.

## `pnpm install` fails while building `argon2` or another native package

Most supported computers receive a prebuilt package. If a native build is required, install development tools and retry.

Ubuntu/Debian:

```bash
sudo apt update
sudo apt install -y build-essential python3
pnpm install --frozen-lockfile
```

Fedora/RHEL:

```bash
sudo dnf group install -y "Development Tools"
sudo dnf install -y python3
pnpm install --frozen-lockfile
```

On Windows, install Microsoft's current **Visual Studio Build Tools** with the **Desktop development with C++** workload, restart PowerShell, and retry the pnpm installation.

## Reset all local database data

Only do this when you intentionally want to delete every local AURA user, course, lesson, quiz, and progress record.

Stop `pnpm dev`, then run:

```bash
docker compose down -v
docker compose up -d
docker compose ps
```

Wait until `docker compose ps` shows PostgreSQL and Redis as healthy. Then run:

```bash
pnpm --filter @aura/db migrate:deploy
pnpm db:seed
```

The `-v` option permanently removes the local PostgreSQL and Redis volumes.

## Update an existing local installation

Stop `pnpm dev`, enter the AURA folder, and run:

```bash
git pull
pnpm install --frozen-lockfile
pnpm db:generate
pnpm build
docker compose up -d
docker compose ps
pnpm --filter @aura/db migrate:deploy
pnpm dev
```

Wait for PostgreSQL and Redis to become healthy before running the migration. Do not run `pnpm db:seed` during every update. Seeding is intended for creating or restoring the demonstration accounts and sample journey.

## Installation checklist

The installation is complete when all of these are true:

- `git --version` works.
- `node --version` reports Node.js 22 or a newer supported LTS version.
- `pnpm --version` reports `11.12.0`.
- `docker --version` works.
- `docker compose version` works.
- `docker compose ps` shows healthy PostgreSQL and Redis services.
- `.env` contains two long JWT secrets and all required AI provider and model values.
- `pnpm db:generate` completes.
- `pnpm build` completes.
- The database migration and seed commands complete.
- `pnpm dev` keeps running without a startup error.
- `http://localhost:3000` opens in a browser.
- The learner or administrator demo account can sign in.
