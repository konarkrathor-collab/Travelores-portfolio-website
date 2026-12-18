// Travelores backend: Express + MySQL + JWT auth.
// Config comes from environment variables (see .env.example).

require('dotenv').config();

const path = require('path');
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const mysql = require('mysql2/promise');

const { JWT_SECRET, PORT = 3000 } = process.env;
if (!JWT_SECRET) {
  console.error('JWT_SECRET is not set. Copy .env.example to .env and fill it in.');
  process.exit(1);
}

// --------------------- DATABASE ---------------------

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME || 'travelores_db',
  waitForConnections: true,
  connectionLimit: 10,
});

pool.getConnection()
  .then((conn) => { console.log('Connected to MySQL'); conn.release(); })
  .catch((err) => console.error('MySQL connection error:', err.message));

// --------------------- APP SETUP ---------------------

const app = express();
app.use(cors());
app.use(express.json());

// Only the public/ folder is served, so server code and .env are never exposed.
app.use(express.static(path.join(__dirname, 'public'), { index: 'WEBSITE.HTML' }));

function authenticateToken(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ success: false, message: 'Access denied. No token provided.' });
  }
  jwt.verify(token, JWT_SECRET, (err, payload) => {
    if (err) return res.status(403).json({ success: false, message: 'Invalid or expired token.' });
    req.user = payload;
    next();
  });
}

// --------------------- AUTH ---------------------

app.post('/api/register', async (req, res) => {
  const { name, email, phone, password } = req.body;
  if (!name || !email || !phone || !password) {
    return res.status(400).json({ success: false, message: 'All fields are required.' });
  }
  if (password.length < 8) {
    return res.status(400).json({ success: false, message: 'Password must be at least 8 characters.' });
  }

  try {
    const hashed = await bcrypt.hash(password, 10);
    const [result] = await pool.execute(
      'INSERT INTO users (name, email, phone, password) VALUES (?, ?, ?, ?)',
      [name, email, phone, hashed]
    );
    res.status(201).json({ success: true, message: 'User registered successfully!', userId: result.insertId });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ success: false, message: 'Email already in use.' });
    }
    console.error('Registration error:', err);
    res.status(500).json({ success: false, message: 'Server error during registration.' });
  }
});

app.post('/api/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ success: false, message: 'Email and password are required.' });
  }

  try {
    const [rows] = await pool.execute('SELECT id, name, email, password FROM users WHERE email = ?', [email]);
    const user = rows[0];
    const ok = user && (await bcrypt.compare(password, user.password));
    if (!ok) return res.status(401).json({ success: false, message: 'Invalid credentials' });

    await pool.execute('UPDATE users SET last_login = NOW() WHERE id = ?', [user.id]);

    const token = jwt.sign({ user_id: user.id, email: user.email }, JWT_SECRET, { expiresIn: '1d' });
    res.json({
      success: true,
      message: 'Login successful',
      token,
      user: { id: user.id, name: user.name, email: user.email },
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ success: false, message: 'Server error during login.' });
  }
});

// --------------------- ITINERARIES (logged-in users) ---------------------

app.post('/api/itineraries', authenticateToken, async (req, res) => {
  const { destination_name, start_date, end_date } = req.body;
  if (!destination_name || !start_date || !end_date) {
    return res.status(400).json({ success: false, message: 'Missing itinerary details.' });
  }
  if (new Date(end_date) < new Date(start_date)) {
    return res.status(400).json({ success: false, message: 'End date must be on or after start date.' });
  }

  try {
    const [result] = await pool.execute(
      'INSERT INTO itineraries (user_id, destination_name, start_date, end_date) VALUES (?, ?, ?, ?)',
      [req.user.user_id, destination_name, start_date, end_date]
    );
    res.status(201).json({ success: true, message: 'Itinerary created successfully', itinerary_id: result.insertId });
  } catch (err) {
    console.error('Itinerary creation error:', err);
    res.status(500).json({ success: false, message: 'Server error creating itinerary.' });
  }
});

app.get('/api/itineraries', authenticateToken, async (req, res) => {
  try {
    const [itineraries] = await pool.execute(
      'SELECT * FROM itineraries WHERE user_id = ? ORDER BY start_date DESC',
      [req.user.user_id]
    );
    res.json({ success: true, itineraries });
  } catch (err) {
    console.error('Fetch itineraries error:', err);
    res.status(500).json({ success: false, message: 'Server error fetching itineraries.' });
  }
});

// --------------------- START ---------------------

app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
