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
const PORT = process.env.PORT || 5002;
const DATA_FILE = process.env.DATA_FILE || path.join(__dirname, '../data/products-primary.json');
const PEER_URL = process.env.PEER_URL || 'http://localhost:5012';
const REPLICA_ID = process.env.REPLICA_ID || `replica-${PORT}`;
const IS_PRIMARY = REPLICA_ID === 'primary';

app.use(cors());
app.use(express.json());

function getProducts() {
  const data = readJson(DATA_FILE, []);
  return Array.isArray(data) ? data.filter((item) => item.name && item.price != null) : [];
}

function saveProducts(products) {
  writeJson(DATA_FILE, products);
}

function seedProducts() {
  const products = getProducts();
  if (products.length === 0) {
    const seed = [
      { id: 'prod-001', name: 'Notebook', description: 'Notebook 16GB RAM', price: 4500, stock: 10 },
      { id: 'prod-002', name: 'Mouse Gamer', description: 'Mouse óptico RGB', price: 150, stock: 50 },
      { id: 'prod-003', name: 'Teclado Mecânico', description: 'Switch blue', price: 350, stock: 30 },
    ].map((p) => ({ ...p, createdAt: new Date().toISOString() }));
    saveProducts(seed);
    console.log(`[products:${PORT}] catalogo inicial carregado`);
    return seed;
  }
  return products;
}

async function replicateToPeer(product) {
  const response = await secureFetch(`${PEER_URL}/internal/replicate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ product }),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Falha na replicação para peer: ${response.status} ${body}`);
  }
}

async function syncAllToPeer(products) {
  for (const product of products) {
    await replicateToPeer(product);
  }
}

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', replica: REPLICA_ID });
});

app.get('/products', (_req, res) => {
  res.json(getProducts());
});

app.get('/products/:id', (req, res) => {
  const product = getProducts().find((p) => p.id === req.params.id);
  if (!product) {
    return res.status(404).json({ error: 'Produto não encontrado' });
  }
  res.json(product);
});

app.post('/products', authMiddleware('admin'), async (req, res) => {
  const { name, description, price, stock } = req.body;
  if (!name || price == null) {
    return res.status(400).json({ error: 'name e price são obrigatórios' });
  }

  const product = {
    id: uuidv4(),
    name,
    description: description || '',
    price: Number(price),
    stock: stock != null ? Number(stock) : 0,
    createdAt: new Date().toISOString(),
  };

  const products = getProducts();
  products.push(product);
  saveProducts(products);

  try {
    await replicateToPeer(product);
    res.status(201).json(product);
  } catch (err) {
    products.pop();
    saveProducts(products);
    console.error(`[products:${PORT}] rollback na replicacao:`, err.message);
    res.status(503).json({ error: 'Nao foi possivel replicar o produto' });
  }
});

app.post('/internal/replicate', (req, res) => {
  const { product } = req.body;
  if (!product || !product.id) {
    return res.status(400).json({ error: 'product inválido' });
  }

  const products = getProducts();
  const index = products.findIndex((p) => p.id === product.id);
  if (index >= 0) {
    products[index] = product;
  } else {
    products.push(product);
  }
  saveProducts(products);
  res.json({ status: 'replicated', replica: REPLICA_ID });
});

async function start() {
  const products = seedProducts();

  if (IS_PRIMARY) {
    try {
      await syncAllToPeer(products);
      console.log(`[products:${PORT}] sync inicial ok`);
    } catch (err) {
      console.warn(`[products:${PORT}] peer offline no boot: ${err.message}`);
    }
  }

  startServer(app, PORT, `products-${REPLICA_ID}`);
}

start();
