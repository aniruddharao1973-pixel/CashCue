const { EventEmitter } = require('events');
const { Client } = require('pg');
const { query } = require('../config/db');
const { getDbPoolConfig } = require('../config/env');

const bus = new EventEmitter();
bus.setMaxListeners(200);

const CHANNEL = 'cashcue_events';
let listenClient = null;
let reconnectTimer = null;
let heartbeatTimer = null;
let reconnectAttempts = 0;

function clearHeartbeat() {
  if (heartbeatTimer) {
    clearInterval(heartbeatTimer);
    heartbeatTimer = null;
  }
}

function scheduleReconnect() {
  if (process.env.NODE_ENV === 'test' || reconnectTimer) {
    return;
  }
  const delayMs = Math.min(30000, 3000 * Math.pow(2, Math.min(reconnectAttempts, 4)));
  reconnectAttempts += 1;
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    initRealtimeListener().catch(() => {});
  }, delayMs);
  if (typeof reconnectTimer.unref === 'function') reconnectTimer.unref();
}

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

  const client = new Client(getDbPoolConfig());

  client.on('notification', (msg) => {
    if (msg.channel !== CHANNEL || !msg.payload) return;
    try {
      const parsed = JSON.parse(msg.payload);
      emitLocal(parsed);
    } catch {
      // ignore malformed payload
    }
  });

  const handleDisconnect = () => {
    clearHeartbeat();
    if (listenClient === client) {
      listenClient = null;
    }
    scheduleReconnect();
  };

  client.on('error', handleDisconnect);
  client.on('end', handleDisconnect);

  try {
    await client.connect();
    await client.query(`LISTEN ${CHANNEL}`);
    listenClient = client;
    reconnectAttempts = 0;

    clearHeartbeat();
    heartbeatTimer = setInterval(async () => {
      if (listenClient !== client) {
        clearHeartbeat();
        return;
      }
      try {
        await client.query('SELECT 1');
      } catch {
        clearHeartbeat();
        if (listenClient === client) {
          listenClient = null;
        }
        try {
          await client.end();
        } catch {
          // ignore
        }
        scheduleReconnect();
      }
    }, 60000);
    if (typeof heartbeatTimer.unref === 'function') heartbeatTimer.unref();
  } catch (err) {
    console.warn('Realtime PG LISTEN skipped:', err.message);
    clearHeartbeat();
    if (listenClient === client) {
      listenClient = null;
    }
    try {
      await client.end();
    } catch {
      // ignore
    }
    scheduleReconnect();
  }
}

module.exports = {
  publishUserEvent,
  subscribeUserEvents,
  initRealtimeListener,
};
