# PostIt — WAD Homework 4

PostIt is a shared message board built with Vue, Vue Router, Node.js, Express and PostgreSQL. Users sign up or log in with an email and password. A signed JWT gives them access to the shared feed and its post actions.

## Run locally

Requires Node.js 22+ and a running PostgreSQL instance.

### Start PostgreSQL with Docker

Run this once to create the homework database container:

```bash
docker run -d --name wad-hw4-db \
  -e POSTGRES_USER=postit \
  -e POSTGRES_PASSWORD=postit \
  -e POSTGRES_DB=postit \
  -p 127.0.0.1:5432:5432 \
  -v wad-hw4-data:/var/lib/postgresql/data \
  postgres:17
```

If host port `5432` is already in use, publish `127.0.0.1:5433:5432` instead. If the first attempt left a stopped container with the same name, remove it with `docker rm wad-hw4-db` before rerunning the command with the new port.

Check that PostgreSQL is ready:

```bash
docker exec wad-hw4-db pg_isready -h 127.0.0.1 -U postit -d postit
```

For later sessions, use `docker start wad-hw4-db` if the container is stopped. The named volume stores the database between sessions.

### Use an existing PostgreSQL server

Create an empty database named `postit` owned by a role named `postit`. For example, from a PostgreSQL admin shell:

```bash
createuser --pwprompt postit
createdb --owner=postit postit
```

### Configure and start the app

From the repository root, install the dependencies, create `.env` if it is missing, and generate a JWT secret:

```bash
npm ci
cp -n .env.example .env
node -e 'console.log(require("node:crypto").randomBytes(32).toString("hex"))'
```

Put the generated value in `JWT_SECRET` in your local `.env`. The example `DATABASE_URL` matches the Docker command on host port `5432`. If you used host port `5433`, set:

```dotenv
DATABASE_URL=postgresql://postit:postit@127.0.0.1:5433/postit
```

For an existing PostgreSQL server, update `DATABASE_URL` with its address and credentials. URL-encode special characters in the database password. Keep `.env` out of Git.

Start the API and frontend in separate terminals:

```bash
npm run server
```

```bash
npm run dev
```

Open the URL Vite prints, usually `http://localhost:5173`. Express listens on port 3000 by default. Vite proxies `/api` to Express and reads the same `PORT` setting. At startup Express creates the `users` and `posts` tables if needed. The database starts with an empty feed.

## Homework requirements

| View | Behavior |
| --- | --- |
| Home `#/` | Authenticated users see all posts newest first. Each card shows its date and opens its post. Log out, Add post and Delete all are on this page. |
| Contacts `#/contacts` | Displays basic project contact information and is available without a session. |
| Sign up `#/signup` | Creates an account, rejects duplicate emails and logs in the new user. |
| Log in `#/login` | Checks registered credentials and links to Sign up. |
| Add post `#/posts/new` | A protected form accepts the body. PostgreSQL supplies the creation timestamp. |
| A post `#/posts/:id` | A protected form loads the post by ID and lets the user update the body or delete the post. Updating preserves the original creation date. |

All authenticated users can edit or delete posts in the shared feed. The delete actions ask for confirmation. Delete all removes posts and preserves accounts.

## How it works

The signup route hashes the password with bcrypt. PostgreSQL enforces a unique email address, including when two requests try to register it at the same time. Login compares the submitted password with the stored hash. Both routes set a signed, one-hour JWT in an `HttpOnly`, `SameSite=Strict` cookie. On logout the server clears that browser's cookie. Use `COOKIE_SECURE=true` when serving the frontend and API together over HTTPS.

Vue Router checks `GET /api/auth/session` before opening a protected page. Express independently verifies the JWT on each post request. The API accepts JSON, and changing requests carry the custom `X-PostIt` header. Vue renders bodies as text. Express uses SQL parameters for user input, and PostgreSQL persists changes across server restarts.

| Method and path | Purpose |
| --- | --- |
| `POST /api/auth/signup` | Register and set the JWT cookie |
| `POST /api/auth/login` | Verify credentials and set the JWT cookie |
| `GET /api/auth/session` | Verify the JWT and return the email |
| `POST /api/auth/logout` | Clear the JWT cookie |
| `GET /api/posts` | List posts |
| `POST /api/posts` | Add a post |
| `DELETE /api/posts` | Delete all posts |
| `GET /api/posts/:id` | Read one post |
| `PUT /api/posts/:id` | Update one post |
| `DELETE /api/posts/:id` | Delete one post |

## Project structure

| Path | Purpose |
| --- | --- |
| `src/App.vue`, `src/components/` | Shared header, footer and routed layout |
| `src/router/index.js` | Routes and authentication guard |
| `src/views/` | Feed, contacts, account forms and post editor |
| `src/api.js` | JSON request helper and API error handling |
| `server/index.js` | Express routes, JWT verification and PostgreSQL initialization |
| `vite.config.js` | Frontend build and local API proxy |
| `submission-template.txt` | Moodle submission text |

## Build and discussion

Run `npm run build` to generate the frontend in `dist/`. With the API still running, `npm run preview` serves the build locally through the same API proxy. The Homework 4 demo uses the running API and PostgreSQL. GitHub Pages serves static files only.

For the discussion, start from a logged-out browser. Open Contacts, try Home, then sign up. Add two posts, open and edit one, refresh to confirm the saved body, delete one, then use Delete all. Log out and try opening Add post directly. Log back in with the same account to show that deleting posts leaves the account available.
