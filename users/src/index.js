const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const path = require('path');
const { signToken, authMiddleware } = require('../../shared/jwt');
const { readJson, writeJson } = require('../../shared/storage');
const { startServer } = require('../../shared/server');

const app = express();
const PORT = process.env.PORT || 5001;
const DATA_FILE = process.env.USERS_DATA_FILE || path.join(__dirname, '../data/users.json');

app.use(cors());
app.use(express.json());

function getUsers() {
  return readJson(DATA_FILE, []);
}

function saveUsers(users) {
  writeJson(DATA_FILE, users);
}

function seedAdmin() {
  const users = getUsers();
  const adminEmail = process.env.ADMIN_EMAIL || 'admin@loja.com';
  if (!users.find((u) => u.email === adminEmail)) {
    users.push({
      id: uuidv4(),
      name: 'Administrador',
      email: adminEmail,
      passwordHash: bcrypt.hashSync(process.env.ADMIN_PASSWORD || 'admin123', 10),
      role: 'admin',
      createdAt: new Date().toISOString(),
    });
    saveUsers(users);
    console.log('[users] admin padrao criado:', adminEmail);
  }
}

app.get('/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.post('/users/register', (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password) {
    return res.status(400).json({ error: 'name, email e password são obrigatórios' });
  }

  const users = getUsers();
  if (users.find((u) => u.email === email)) {
    return res.status(409).json({ error: 'Email já cadastrado' });
  }

  const user = {
    id: uuidv4(),
    name,
    email,
    passwordHash: bcrypt.hashSync(password, 10),
    role: 'user',
    createdAt: new Date().toISOString(),
  };

  users.push(user);
  saveUsers(users);

  res.status(201).json({
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
  });
});

app.post('/users/login', (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'email e password são obrigatórios' });
  }

  const users = getUsers();
  const user = users.find((u) => u.email === email);
  if (!user || !bcrypt.compareSync(password, user.passwordHash)) {
    return res.status(401).json({ error: 'Credenciais inválidas' });
  }

  const token = signToken({
    userId: user.id,
    email: user.email,
    role: user.role,
  });

  res.json({
    token,
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
  });
});

app.get('/internal/users/:id', (req, res) => {
  const users = getUsers();
  const user = users.find((u) => u.id === req.params.id);
  if (!user) {
    return res.status(404).json({ error: 'Usuário não encontrado' });
  }
  res.json({ id: user.id, name: user.name, email: user.email, role: user.role });
});

app.get('/users/:id', authMiddleware(), (req, res) => {
  const users = getUsers();
  const user = users.find((u) => u.id === req.params.id);
  if (!user) {
    return res.status(404).json({ error: 'Usuário não encontrado' });
  }

  if (req.user.role !== 'admin' && req.user.userId !== user.id) {
    return res.status(403).json({ error: 'Acesso negado' });
  }

  res.json({
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
  });
});

seedAdmin();
startServer(app, PORT, 'users');
