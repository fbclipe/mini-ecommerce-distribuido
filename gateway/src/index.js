const express = require('express');
const cors = require('cors');
const path = require('path');
const { createProxyMiddleware } = require('http-proxy-middleware');
const { getFetch } = require('../../shared/fetch');
const { startServer } = require('../../shared/server');

const fetcher = getFetch();
const app = express();
const PORT = process.env.PORT || 8080;
const HEARTBEAT_MS = Number(process.env.HEARTBEAT_INTERVAL_MS || 5000);
const MAX_FAILURES = Number(process.env.MAX_FAILURES || 2);
const USE_TLS = process.env.USE_TLS === 'true';

function replica(url, id) {
  return { url, id, ok: true, fails: 0 };
}

const services = {
  users: {
    url: process.env.USERS_URL || 'http://localhost:5001',
    ok: true,
    fails: 0,
  },
  products: {
    replicas: [
      replica(process.env.PRODUCTS_PRIMARY_URL || 'http://localhost:5002', 'primary'),
      replica(process.env.PRODUCTS_REPLICA_URL || 'http://localhost:5012', 'replica'),
    ],
    ok: true,
    rr: 0,
  },
  orders: {
    url: process.env.ORDERS_URL || 'http://localhost:5003',
    ok: true,
    fails: 0,
  },
};

function now() {
  return new Date().toISOString();
}

function log(msg) {
  console.log(`[${now()}] [gateway] ${msg}`);
}

function markReplica(rep, healthy, serviceName) {
  if (healthy) {
    if (!rep.ok) log(`${serviceName}/${rep.id} voltou`);
    rep.ok = true;
    rep.fails = 0;
    return;
  }

  rep.fails += 1;
  if (rep.fails >= MAX_FAILURES && rep.ok) {
    rep.ok = false;
    log(`${serviceName}/${rep.id} fora (${rep.url})`);
  }
}

function markService(name, healthy) {
  const svc = services[name];
  if (healthy) {
    if (!svc.ok) log(`${name} voltou`);
    svc.ok = true;
    svc.fails = 0;
    return;
  }

  svc.fails += 1;
  if (svc.fails >= MAX_FAILURES && svc.ok) {
    svc.ok = false;
    log(`${name} fora`);
  }
}

function syncProductsStatus() {
  const alive = services.products.replicas.filter((r) => r.ok);
  const wasOk = services.products.ok;
  services.products.ok = alive.length > 0;
  if (!wasOk && services.products.ok) log('products com replica disponivel');
  if (wasOk && !services.products.ok) log('products sem replica');
}

async function ping(url) {
  try {
    const res = await fetcher(`${url}/health`, { signal: AbortSignal.timeout(3000) });
    return res.ok;
  } catch {
    return false;
  }
}

async function check(name) {
  if (name === 'products') {
    for (const rep of services.products.replicas) {
      markReplica(rep, await ping(rep.url), 'products');
    }
    syncProductsStatus();
    return;
  }

  markService(name, await ping(services[name].url));
}

function healthyReplicas() {
  return services.products.replicas.filter((r) => r.ok);
}

function primaryReplica() {
  return services.products.replicas.find((r) => r.id === 'primary');
}

function nextReplicaUrl() {
  const alive = healthyReplicas();
  if (!alive.length) return null;
  const pick = alive[services.products.rr % alive.length];
  services.products.rr += 1;
  return pick.url;
}

function guard(name) {
  return (req, res, next) => {
    if (name === 'products') {
      if (req.method === 'GET') {
        if (!healthyReplicas().length) {
          return res.status(503).json({ error: 'Servico de produtos indisponivel' });
        }
        return next();
      }
      const primary = primaryReplica();
      if (!primary || !primary.ok) {
        return res.status(503).json({ error: 'Replica primaria de produtos offline' });
      }
      return next();
    }

    if (!services[name].ok) {
      return res.status(503).json({ error: `Servico ${name} indisponivel` });
    }
    next();
  };
}

function passAuth(proxyReq, req) {
  if (req.headers.authorization) {
    proxyReq.setHeader('Authorization', req.headers.authorization);
  }
}

function proxy(target) {
  return {
    target,
    changeOrigin: true,
    secure: !USE_TLS,
    pathRewrite: (path, req) => `${req.baseUrl || ''}${path}`,
    on: { proxyReq: passAuth },
  };
}

app.use(cors());
app.use(express.static(path.join(__dirname, '../public')));

app.get('/dashboard', (_req, res) => {
  res.sendFile(path.join(__dirname, '../public/dashboard.html'));
});

app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    services: {
      users: services.users.ok,
      products: services.products.ok,
      orders: services.orders.ok,
    },
  });
});

app.get('/status', (_req, res) => {
  res.json({
    timestamp: now(),
    tls: USE_TLS,
    heartbeatIntervalMs: HEARTBEAT_MS,
    maxFailures: MAX_FAILURES,
    users: {
      healthy: services.users.ok,
      failures: services.users.fails,
      url: services.users.url,
    },
    products: {
      healthy: services.products.ok,
      replicas: services.products.replicas.map((r) => ({
        id: r.id,
        url: r.url,
        healthy: r.ok,
        failures: r.fails,
      })),
    },
    orders: {
      healthy: services.orders.ok,
      failures: services.orders.fails,
      url: services.orders.url,
    },
  });
});

app.use(
  '/users',
  guard('users'),
  createProxyMiddleware({
    ...proxy(services.users.url),
    on: {
      ...proxy(services.users.url).on,
      error: (err, _req, res) => {
        log(`proxy users: ${err.message}`);
        if (!res.headersSent) res.status(502).json({ error: 'Falha ao falar com usuarios' });
      },
    },
  })
);

app.use(
  '/products',
  guard('products'),
  (req, _res, next) => {
    req.productsTarget = req.method === 'GET' ? nextReplicaUrl() : primaryReplica()?.url;
    next();
  },
  createProxyMiddleware({
    router: (req) => req.productsTarget,
    changeOrigin: true,
    secure: !USE_TLS,
    pathRewrite: (path) => `/products${path}`,
    on: {
      proxyReq: passAuth,
      error: (err, _req, res) => {
        log(`proxy products: ${err.message}`);
        if (!res.headersSent) res.status(502).json({ error: 'Falha ao falar com produtos' });
      },
    },
  })
);

app.use(
  '/orders',
  guard('orders'),
  createProxyMiddleware({
    ...proxy(services.orders.url),
    on: {
      ...proxy(services.orders.url).on,
      error: (err, _req, res) => {
        log(`proxy orders: ${err.message}`);
        if (!res.headersSent) res.status(502).json({ error: 'Falha ao falar com pedidos' });
      },
    },
  })
);

Object.keys(services).forEach(check);
setInterval(() => Object.keys(services).forEach(check), HEARTBEAT_MS);

startServer(app, PORT, 'gateway');
