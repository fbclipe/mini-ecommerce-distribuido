let secureDispatcher = null;

function getFetch() {
  if (process.env.USE_TLS !== 'true') {
    return fetch;
  }

  const { Agent, fetch: undiciFetch } = require('node:undici');

  if (!secureDispatcher) {
    secureDispatcher = new Agent({
      connect: { rejectUnauthorized: false },
    });
  }

  return (url, options = {}) => undiciFetch(url, { ...options, dispatcher: secureDispatcher });
}

module.exports = { getFetch };
