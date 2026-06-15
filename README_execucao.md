# Como executar

Projeto da Atividade 1 — mini e-commerce com gateway (8080), usuarios (5001), produtos (5002 e 5012) e pedidos (5003).

## Requisitos

- Node.js 18+
- npm
- Docker (opcional)

## Instalacao

Na pasta `entrega/`:

```bash
npm run install:all
```

## Subir localmente (HTTP)

O jeito mais simples no Windows:

```powershell
.\start-all.ps1
```

Isso abre 5 terminais. O gateway fica em http://localhost:8080 e o painel em http://localhost:8080/dashboard.

Para TLS entre os servicos:

```powershell
npm run generate:certs
.\start-all.ps1 -Tls
```

O cliente continua acessando o gateway por HTTP; a comunicacao interna usa HTTPS.

## Docker

```bash
npm run generate:certs
docker compose up --build
```

## Testes rapidos

Login admin:

```bash
curl -X POST http://localhost:8080/users/login -H "Content-Type: application/json" -d "{\"email\":\"admin@loja.com\",\"password\":\"admin123\"}"
```

Listar produtos:

```bash
curl http://localhost:8080/products
```

Criar produto (precisa do token de admin):

```bash
curl -X POST http://localhost:8080/products -H "Content-Type: application/json" -H "Authorization: Bearer SEU_TOKEN" -d "{\"name\":\"Monitor\",\"price\":900,\"stock\":5}"
```

## Simular queda de servico

Pare um terminal (ex.: pedidos), espere uns 10 segundos e tente `POST /orders`. O gateway deve responder 503. O painel em `/dashboard` mostra o status.

## Credenciais padrao

| Perfil | Email | Senha |
|--------|-------|-------|
| Admin | admin@loja.com | admin123 |

## Estrutura

```
entrega/
├── gateway/
├── users/
├── products/
├── orders/
├── shared/
├── certs/
├── scripts/
├── docker-compose.yml
├── start-all.ps1
├── relatorio.pdf
└── README_execucao.md
```
