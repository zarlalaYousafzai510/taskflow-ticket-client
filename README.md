# TaskFlow Support Portal

Responsive React single-page client for the TaskFlow ticket API. The UI includes customer registration and login, ticket submission and searchable ticket history, plus an agent inbox with ticket status controls and a reply form.

## Run locally

Requires Node.js 18 or newer.

```sh
npm install
copy .env.example .env
npm run dev
```

Set `VITE_API_BASE_URL` to the API base ending in `/api`. The default is `https://taskflow-api.wasmer.app/api`.

## Deploy to Netlify

For this standalone client repository, use the repository root as the base directory, `npm run build` as the build command, and `dist` as the publish directory. `netlify.toml` contains these settings and the single-page app redirect. Set `VITE_API_BASE_URL` in Netlify's environment variables if the API URL differs. The API host must allow the deployed Netlify origin in its CORS configuration.

## Implementation notes

- `src/main.jsx` contains the auth context and Login, Register, Submit Ticket, Ticket List, and Agent Inbox views.
- `src/api.js` centralizes fetch requests, bearer token attachment, and server error parsing.
- JWT and the current profile are stored in `localStorage` so a page reload preserves the session. Sign out clears both values.
- Ticket search, status filtering, and six-item pagination run client-side because the current API returns a plain array and has no pagination or search query support.
- Agent replies are stored as separate records through `POST /tickets/{id}/reply` and included with tickets returned by the API.

## Handover note

I built the five requested views and connected them to the Laravel API, including role-aware navigation, form validation, and agent ticket replies. Search and pagination run in the browser because the API returns a plain ticket array.
