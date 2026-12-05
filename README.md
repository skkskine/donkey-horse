## donkey horse is a minimal event aggregator

![donkey horse homepage](assets/donkeyhorse-homepage.png)

list events, shows, diy and local stuff happening around you

see it online https://donkeyhorse.boo (mostly northern italy)

---

### how it works

- anyone can browse the events, no account needed
- logged-in users can add, edit and delete events, and invite new users
- there is no public signup: new users register through a single-use invite link, valid for 7 days
- on the first start, with an empty database, an `admin` user is created

### stack

npm workspaces monorepo:

- `packages/fe`: react, vite, typescript, tailwind
- `packages/be`: express 5, postgresql
- `packages/migrations`: database schema, plain sql files run by node-pg-migrate

---

### run the project

clone the repository

```bash
git clone https://github.com/skkskine/donkey-horse.git
cd donkey-horse
```

### method 1: npm

requirements: node 22 and a running postgres database

install the dependencies

```bash
npm install
```

add a `.env` file in `./packages/fe`

```
VITE_API_BASE_URL='http://localhost:<backend-port>'
VITE_CONTACT_EMAIL=<contact-email> # optional, shown in the contacts page; the page is hidden if empty
```

and a `.env` file in `./packages/be`

```
PORT=<backend-port>
DATABASE_URL='postgresql://<your-user>:<your-password>@localhost:5432/<your-database>'
JWT_SECRET='<your-super-secret-jwt-key-minimum-32-characters-long>'
JWT_EXPIRES_IN='7d'
CORS_ORIGIN='http://localhost:5173' # frontend origin, comma separated if more than one
FRONTEND_URL='http://localhost:5173' # used in the password reset email
ADMIN_EMAIL=<your-email> # email of the first admin user, needed to reset its password
ADMIN_PASSWORD= # optional, password of the first admin user; generated if empty
TRUST_PROXY= # number of reverse proxies in front of the backend, empty if none
EMAIL_USER=<smtp-user>
EMAIL_PASSWORD=<smtp-password>
EMAIL_HOST=<smtp-host>
EMAIL_PORT=<smtp-port>
```

generate a secure `JWT_SECRET` with `openssl rand -hex 32`: the backend doesn't start if it's shorter than 32 characters

create the database tables

```bash
DATABASE_URL='postgresql://<your-user>:<your-password>@localhost:5432/<your-database>' npm run migrate:up --workspace=packages/migrations
```

run this again after every update, new versions can add migrations

start both frontend and backend

```bash
npm run dev
```

check the backend logs for the admin credentials (the password is printed only if `ADMIN_PASSWORD` is empty)

go to http://localhost:5173/login and change the password from the account page

### method 2: docker compose

create a `.env` file in the root of the project

```
# db
POSTGRES_USER='<your-user>'
POSTGRES_PASSWORD='<your-password>'
POSTGRES_DB='<your-database>'

# be
BACKEND_PORT=<backend-port> # default 4200
JWT_SECRET='<your-super-secret-jwt-key-minimum-32-characters-long>'
JWT_EXPIRES_IN='7d'
CORS_ORIGIN='http://localhost' # frontend origin, comma separated if more than one
FRONTEND_URL='http://localhost' # used in the password reset email
ADMIN_EMAIL=<your-email> # email of the first admin user, needed to reset its password
ADMIN_PASSWORD= # optional, password of the first admin user; generated if empty
# number of reverse proxies in front of the backend (e.g. 1 for traefik, 2 for cloudflare + traefik)
# leave empty if the backend is reached directly
TRUST_PROXY=

# fe
FRONTEND_PORT=<frontend-port> # default 80
VITE_API_BASE_URL='http://localhost:<backend-port>' # baked into the frontend image at build time
VITE_CONTACT_EMAIL=<contact-email> # optional, shown in the contacts page; the page is hidden if empty

# smtp
EMAIL_USER=<smtp-user>
EMAIL_PASSWORD=<smtp-password>
EMAIL_HOST=<smtp-host>
EMAIL_PORT=<smtp-port> # default 587
```

build and start the containers

```bash
docker compose up -d
```

the backend container applies the database migrations before starting. after changing `VITE_API_BASE_URL` or `VITE_CONTACT_EMAIL`, rebuild the frontend image with `docker compose up -d --build`

check the backend container logs for the admin credentials (the password is printed only if `ADMIN_PASSWORD` is empty)

```bash
docker compose logs backend
```

go to http://localhost/login (or your-domain/login) and change the password from the account page

---

### license

[MIT](LICENSE)
