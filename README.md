# E-Commerce Backend

A REST API for product catalog management built with Node.js, Express, and PostgreSQL.

## Features

- PostgreSQL-backed product storage
- CRUD endpoints for products
- Pagination and filtering
- Category and title search
- Request validation and JSON errors
- Health check endpoint
- Docker Compose development setup

## API

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/health` | Service health |
| GET | `/api/products` | List products; supports `page`, `limit`, `category`, and `search` |
| GET | `/api/products/:id` | Get a product |
| POST | `/api/products` | Create a product |
| PUT | `/api/products/:id` | Replace a product |
| PATCH | `/api/products/:id` | Update selected fields |
| DELETE | `/api/products/:id` | Delete a product |

## Run locally

```bash
cp .env.example .env
npm install
npm start
```

PostgreSQL must be available at `DATABASE_URL`. For a complete local setup:

```bash
docker compose up --build
```

## Test

```bash
npm test
```
