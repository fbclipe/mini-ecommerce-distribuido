const express = require('express');
const cors = require('cors');
const { v4: uuidv4 } = require('uuid');
const path = require('path');
const { authMiddleware } = require('../../shared/jwt');
const { readJson, writeJson } = require('../../shared/storage');
const { getFetch } = require('../../shared/fetch');
const { startServer } = require('../../shared/server');

const secureFetch = getFetch();

const app = express();
const PORT = process.env.PORT || 5003;
const DATA_FILE = process.env.ORDERS_DATA_FILE || path.join(__dirname, '../data/orders.json');
const USERS_URL = process.env.USERS_URL || 'http://localhost:5001';
const PRODUCTS_URL = process.env.PRODUCTS_URL || 'http://localhost:5002';

app.use(cors());
app.use(express.json());

function getOrders() {
  return readJson(DATA_FILE, []);
}

function saveOrders(orders) {
  writeJson(DATA_FILE, orders);
}

async function fetchJson(url, options = {}) {
  const response = await secureFetch(url, options);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} ao acessar ${url}`);
  }
  return response.json();
}

app.get('/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.post('/orders', async (req, res) => {
  const { userId, productId, quantity = 1 } = req.body;
  if (!userId || !productId) {
    return res.status(400).json({ error: 'userId e productId são obrigatórios' });
  }

  try {
    await fetchJson(`${USERS_URL}/internal/users/${userId}`);
    const product = await fetchJson(`${PRODUCTS_URL}/products/${productId}`);

    const order = {
      id: uuidv4(),
      userId,
      productId,
      productName: product.name,
      quantity: Number(quantity),
      unitPrice: product.price,
      totalPrice: product.price * Number(quantity),
      status: 'pending',
      createdAt: new Date().toISOString(),
    };

    const orders = getOrders();
    orders.push(order);
    saveOrders(orders);

    res.status(201).json(order);
  } catch (err) {
    console.error('[orders] Erro ao criar pedido:', err.message);
    res.status(400).json({ error: err.message || 'Não foi possível criar o pedido' });
  }
});

app.get('/orders/:userId', authMiddleware(), (req, res) => {
  if (req.user.role !== 'admin' && req.user.userId !== req.params.userId) {
    return res.status(403).json({ error: 'Acesso negado' });
  }

  const userOrders = getOrders().filter((o) => o.userId === req.params.userId);
  res.json(userOrders);
});

startServer(app, PORT, 'orders');
