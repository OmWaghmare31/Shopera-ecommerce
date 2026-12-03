import mongoose from 'mongoose';
import env from './env.js';

/**
 * MongoDB (Atlas) connection using Mongoose.
 *
 * - connectDB() is called once in server.js BEFORE the server starts listening.
 * - Calling it again reuses the same connection, so no duplicate connections are made.
 * - Errors are turned into a short "category" with a fix, and any connection
 *   string that appears in an error message is removed before logging, so
 *   credentials never reach the console.
 */

let connectionPromise = null;

/** Removes anything that looks like a MongoDB connection string from a message. */
const redact = (text = '') => String(text).replace(/mongodb(\+srv)?:\/\/\S+/gi, 'mongodb://<redacted>');

/** Maps a connection error to a plain-English category and a suggested fix. */
export function describeDbError(error) {
  const msg = `${error?.name || ''} ${error?.code || ''} ${error?.message || ''}`;

  if (error?.code === 'MISSING_URI') {
    return { category: 'Missing configuration', fix: 'Add MONGODB_URI to server/.env (copy it from Atlas > Connect > Drivers).' };
  }
  if (/MongoParseError|Invalid scheme|URI malformed|Invalid connection string|must contain/i.test(msg)) {
    return { category: 'Invalid connection string format', fix: 'Check that MONGODB_URI starts with mongodb+srv:// and has no spaces or quotes.' };
  }
  if (error?.code === 18 || /bad auth|Authentication failed|AuthenticationFailed/i.test(msg)) {
    return {
      category: 'Authentication failed',
      fix: 'Check the database username and password in MONGODB_URI. Special characters in the password (@ : / ? # %) must be URL-encoded.',
    };
  }
  if (error?.code === 13 || /not authorized|Unauthorized/i.test(msg)) {
    return { category: 'Permission denied', fix: 'The database user needs readWrite on the "shopera" database, and the URI must point to /shopera.' };
  }
  if (/ENOTFOUND|querySrv|EAI_AGAIN|getaddrinfo/i.test(msg)) {
    return { category: 'DNS / cluster hostname not found', fix: 'Check the cluster address in MONGODB_URI and your internet connection. Some networks block SRV DNS lookups.' };
  }
  if (/ECONNREFUSED/i.test(msg)) {
    return { category: 'Connection refused', fix: 'Nothing is listening at that address. Check the host in MONGODB_URI.' };
  }
  if (/whitelist|IP that isn't|ServerSelection|ETIMEDOUT|timed out|ReplicaSetNoPrimary|ECONNRESET/i.test(msg)) {
    return {
      category: 'Network / IP access blocked or timed out',
      fix: 'In Atlas > Network Access, add your current IP address. Also check that a firewall or VPN is not blocking port 27017.',
    };
  }
  return { category: 'Unknown database error', fix: 'See the details below and check the Atlas cluster status.' };
}

export function connectDB() {
  // Already connected: reuse the existing connection.
  if (mongoose.connection.readyState === 1) return Promise.resolve(mongoose.connection);
  // A connection attempt is already in progress: wait for that same attempt.
  if (connectionPromise) return connectionPromise;

  connectionPromise = (async () => {
    if (!env.mongoUri) {
      const err = new Error('MONGODB_URI is not set');
      err.code = 'MISSING_URI';
      throw err;
    }

    mongoose.set('strictQuery', true);

    const conn = await mongoose.connect(env.mongoUri, {
      serverSelectionTimeoutMS: 10000, // fail fast instead of hanging
      dbName: 'shopera', // always use the shopera database, even if the URI omits it
    });

    // Confirm the database really answers (not just that a socket opened).
    await conn.connection.db.command({ ping: 1 });

    console.log(`[db] MongoDB connected (database: ${conn.connection.name})`);
    return conn.connection;
  })().catch((error) => {
    connectionPromise = null; // allow a later retry
    throw error;
  });

  return connectionPromise;
}

/** Logs a connection failure safely (category + fix, credentials removed). */
export function logDbError(error) {
  const { category, fix } = describeDbError(error);
  console.error(`[db] Could not connect to MongoDB - ${category}`);
  console.error(`[db] How to fix: ${fix}`);
  console.error(`[db] Details: ${redact(error?.message)}`);
}

// Report connection changes after startup (e.g. Wi-Fi drops).
// Only warn about a disconnect if we had actually connected first.
let hasConnected = false;
mongoose.connection.on('connected', () => {
  hasConnected = true;
});
mongoose.connection.on('disconnected', () => hasConnected && console.warn('[db] MongoDB disconnected'));
mongoose.connection.on('reconnected', () => console.log('[db] MongoDB reconnected'));

export async function disconnectDB() {
  await mongoose.connection.close();
}

/** Human-readable connection state, used by the health-check endpoint. */
export function dbStatus() {
  const states = ['disconnected', 'connected', 'connecting', 'disconnecting'];
  return states[mongoose.connection.readyState] || 'unknown';
}
