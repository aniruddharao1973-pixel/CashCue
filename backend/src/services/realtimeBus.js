const { EventEmitter } = require('events');
const { Client } = require('pg');
const { query } = require('../config/db');

const bus = new EventEmitter();
bus.setMaxListeners(200);

const CHANNEL = 'cashcue_events';
let listenClient = null;
let reconnectTimer = null;

function emitLocal(event) {
  if (!event || !event.userId) return;
  bus.emit(`user:${event.userId}`, event);
}

async function publishUserEvent(userId, payload) {
  const event = {
    userId,
    timestamp: new Date().toISOString(),
    ...payload,
  };
  emitLocal(event);

  if (process.env.NODE_ENV === 'test') {
    return;
  }

  try {
    await query('SELECT pg_notify($1, $2)', [CHANNEL, JSON.stringify(event)]);
  } catch (err) {
    // Local emitter already notified this worker; PG notify failures should not break HTTP flow
    console.warn('pg_notify error:', err.message);
  }
}

function subscribeUserEvents(userId, listener) {
  const key = `user:${userId}`;
  bus.on(key, listener);
  return () => bus.off(key, listener);
}

async function initRealtimeListener() {
  if (process.env.NODE_ENV === 'test' || listenClient) {
    return;
  }

  const client = new Client(
    process.env.DATABASE_URL
      ? { connectionString: process.env.DATABASE_URL }
      : {
          host: process.env.PGHOST || 'localhost',
          port: parseInt(process.env.PGPORT || '5432', 10),
          user: process.env.PGUSER || 'postgres',
          password: process.env.PGPASSWORD || 'Postgre',
          database: process.env.PGDATABASE || 'payment_tracker',
        }
  );

  client.on('notification', (msg) => {
    if (msg.channel !== CHANNEL || !msg.payload) return;
    try {
      const parsed = JSON.parse(msg.payload);
      // Avoid double-emitting in the worker that originated it if already emitted locally?
      // Clients de-dup by transaction id / syncVersion, and re-fetching idempotently is safe.
      emitLocal(parsed);
    } catch {
      // ignore malformed payload
    }
  });

  client.on('error', () => {
    listenClient = null;
    if (!reconnectTimer) {
      reconnectTimer = setTimeout(() => {
        reconnectTimer = null;
        initRealtimeListener().catch(() => {});
      }, 5000);
    }
  });

  client.on('end', () => {
    listenClient = null;
    if (!reconnectTimer) {
      reconnectTimer = setTimeout(() => {
        reconnectTimer = null;
        initRealtimeListener().catch(() => {});
      }, 5000);
    }
  });

  try {
    await client.connect();
    await client.query(`LISTEN ${CHANNEL}`);
    listenClient = client;
  } catch (err) {
    console.warn('Realtime PG LISTEN skipped:', err.message);
    try {
      await client.end();
    } catch {
      // ignore
    }
  }
}

module.exports = {
  publishUserEvent,
  subscribeUserEvents,
  initRealtimeListener,
};
