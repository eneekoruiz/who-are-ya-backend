import 'dotenv/config';
import mongoose from 'mongoose';
import app from './src/app.js';
import { retryDelay } from './src/config/database.js';

const PORT = process.env.PORT || 3000;

// Bind the port first. Render (and any host with a health check) waits for
// the port to open; if we only listened after MongoDB connected, a paused or
// unreachable database left the service stuck on "Application loading"
// forever. The game itself is static and works without the database; only
// the admin panel and auth need it, and they answer 503 until it is up.
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));

async function connect(attempt = 0) {
  if (!process.env.MONGODB_URI) {
    console.error('MONGODB_URI is not set: admin and auth stay disabled.');
    return;
  }
  try {
    await mongoose.connect(process.env.MONGODB_URI, {
      serverSelectionTimeoutMS: 10_000,
    });
    console.log('MongoDB connected');
  } catch (err) {
    const wait = retryDelay(attempt);
    console.error(`DB connection error, retrying in ${wait / 1000}s:`, err.message);
    setTimeout(connect, wait, attempt + 1);
  }
}

connect();
