require('dotenv').config();
const express = require('express');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Serve static files
app.use(express.static(path.join(__dirname, 'public')));

// API Routes
app.use('/api/scrape', require('./routes/scrape'));
app.use('/api/leads', require('./routes/leads'));
// Email routes removed - email functionality disabled
// app.use('/api/email', require('./routes/email'));
// app.use('/api', require('./routes/email'));

// Catch-all: serve index.html for SPA
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Error handler
app.use((err, req, res, next) => {
    console.error('[Server] Error:', err.stack);
    res.status(500).json({ error: 'Internal server error' });
});

app.listen(PORT, () => {
    console.log(`
  ╔══════════════════════════════════════════╗
  ║  🎯 LeadHunter — Google Maps Scraper    ║
  ║  Running on http://localhost:${PORT}        ║
  ╚══════════════════════════════════════════╝
  `);
});
