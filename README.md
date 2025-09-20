# Fine Dining Coach – Full React (Render Web Service, no YAML)

- Full React/TypeScript + Tailwind app built with Vite.
- Dockerfile builds and serves with NGINX.
- Deploy on Render as a Web Service (Docker).

## Dev
npm ci
npm run dev

## Build
npm run build

## Docker local
docker build -t fine-dining-coach .
docker run -it --rm -p 8080:80 fine-dining-coach
