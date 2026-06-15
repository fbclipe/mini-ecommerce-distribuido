const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const certsDir = path.join(__dirname, '../certs');
fs.mkdirSync(certsDir, { recursive: true });

const keyPath = path.join(certsDir, 'server.key');
const crtPath = path.join(certsDir, 'server.crt');

async function generateWithSelfsigned() {
  const { generate } = require('selfsigned');
  const attrs = [{ name: 'commonName', value: 'mini-ecommerce-local' }];
  const pems = await generate(attrs, {
    days: 365,
    keySize: 2048,
    algorithm: 'sha256',
    extensions: [
      {
        name: 'subjectAltName',
        altNames: [
          { type: 2, value: 'localhost' },
          { type: 2, value: 'users' },
          { type: 2, value: 'orders' },
          { type: 2, value: 'products-primary' },
          { type: 2, value: 'products-replica' },
          { type: 2, value: 'gateway' },
        ],
      },
    ],
  });

  fs.writeFileSync(keyPath, pems.private);
  fs.writeFileSync(crtPath, pems.cert);
  console.log('certificados em', certsDir);
}

async function main() {
  try {
    execSync(
      `openssl req -x509 -newkey rsa:2048 -nodes -keyout "${keyPath}" -out "${crtPath}" -days 365 -subj "/CN=mini-ecommerce-local"`,
      { stdio: 'pipe' }
    );
    console.log('certificados em', certsDir);
  } catch {
    await generateWithSelfsigned();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
