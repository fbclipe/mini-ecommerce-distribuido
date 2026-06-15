const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');

function startServer(app, port, label) {
  const useTls = process.env.USE_TLS === 'true';
  let server;

  if (useTls) {
    const certDir = process.env.TLS_CERT_DIR || path.join(__dirname, '../certs');
    const options = {
      key: fs.readFileSync(path.join(certDir, 'server.key')),
      cert: fs.readFileSync(path.join(certDir, 'server.crt')),
    };
    server = https.createServer(options, app);
    console.log(`[${label}] Rodando em https://localhost:${port}`);
  } else {
    server = http.createServer(app);
    console.log(`[${label}] Rodando em http://localhost:${port}`);
  }

  server.listen(port);
  return server;
}

module.exports = { startServer };
