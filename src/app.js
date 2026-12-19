import express from 'express';
import session from 'express-session';
import mongoose from 'mongoose';

import playersRoutes from './routes/players.routes.js';
import authRoutes from './routes/auth.routes.js';
import adminRoutes from './routes/admin.routes.js';
import webRoutes from './routes/web.routes.js';

import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(
  session({
    secret: process.env.SESSION_SECRET || 'local-development-secret',
    resave: false,
    saveUninitialized: false
  })
);

// ejs
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Health: answers even while the database is down, so the host sees the
// service as live; `db` tells whether admin and auth can work.
app.get('/health', (req, res) => {
  res.json({ status: 'ok', db: mongoose.connection.readyState === 1 ? 'up' : 'down' });
});

// Database-backed routes answer 503 instead of hanging while MongoDB is down.
const needsDb = (req, res, next) => {
  if (mongoose.connection.readyState === 1) return next();
  res.status(503).json({ error: 'Database unavailable, try again shortly' });
};

// Routes
app.use(['/api', '/admin', '/login', '/register'], needsDb);
app.use('/api/players', playersRoutes);
app.use('/api/auth', authRoutes);
app.use('/admin', adminRoutes);
app.use('/', webRoutes);

app.use(express.static('public')); 

export default app;
