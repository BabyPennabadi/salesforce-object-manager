const express = require('express');
const cors = require('cors');
const jsforce = require('jsforce');
const session = require('express-session');
const axios = require('axios');
const crypto = require('crypto');
require('dotenv').config();

const app = express();

app.use(express.json());

const allowedOrigins = [
  'http://localhost:3000',
  process.env.FRONTEND_URL
].filter(Boolean);

app.use(cors({
  origin: function (origin, callback) {
    if (!origin || allowedOrigins.includes(origin) || origin.endsWith('.vercel.app')) {
      callback(null, true);
    } else {
      callback(null, true); // Allow all for production smooth flow
    }
  },
  credentials: true
}));

app.set('trust proxy', 1); 

app.use(session({
  secret: 'salesforce_secret_key',
  resave: false,
  saveUninitialized: true,
  cookie: { 
    secure: process.env.NODE_ENV === 'production', 
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax'
  }
}));

// Dynamic Redirect URI from ENV
const REDIRECT_URI = process.env.REDIRECT_URI || 'http://localhost:5000/auth/callback';
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:3000';

// Auth Login Route
app.get('/auth/login', (req, res) => {
  const codeVerifier = crypto.randomBytes(32).toString('base64url');
  req.session.codeVerifier = codeVerifier;

  const codeChallenge = crypto
    .createHash('sha256')
    .update(codeVerifier)
    .digest('base64url');

  const clientId = process.env.SALESFORCE_CLIENT_ID;
  const encodedRedirectUri = encodeURIComponent(REDIRECT_URI);

  const authUrl = `https://login.salesforce.com/services/oauth2/authorize?response_type=code&client_id=${clientId}&redirect_uri=${encodedRedirectUri}&scope=api&code_challenge=${codeChallenge}&code_challenge_method=S256`;
  res.redirect(authUrl);
});

// Auth Callback Route
app.get('/auth/callback', async (req, res) => {
  const { code } = req.query;
  const codeVerifier = req.session.codeVerifier;

  try {
    const response = await axios.post(
      'https://login.salesforce.com/services/oauth2/token',
      new URLSearchParams({
        grant_type: 'authorization_code',
        client_id: process.env.SALESFORCE_CLIENT_ID,
        client_secret: process.env.SALESFORCE_CLIENT_SECRET,
        redirect_uri: REDIRECT_URI,
        code: code,
        code_verifier: codeVerifier
      }).toString(),
      { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }
    );

    const { access_token, instance_url } = response.data;
    req.session.accessToken = access_token;
    req.session.instanceUrl = instance_url;

    res.redirect(FRONTEND_URL);
  } catch (error) {
    console.error('OAuth Callback Error:', error.response?.data || error.message);
    res.status(500).send('Authentication Failed');
  }
});

// Check Session Status
app.get('/api/status', (req, res) => {
  if (req.session.accessToken) {
    res.json({ authenticated: true });
  } else {
    res.json({ authenticated: false });
  }
});

// Fetch Records Dynamic SOQL with 5 Fields & Offset Pagination
app.get('/api/records/:object', async (req, res) => {
  if (!req.session.accessToken) return res.status(401).send('Unauthorized');
  
  const conn = new jsforce.Connection({
    accessToken: req.session.accessToken,
    instanceUrl: req.session.instanceUrl
  });

  const objectName = req.params.object;
  const page = parseInt(req.query.page) || 1;
  const limit = 20;
  const offset = (page - 1) * limit;

  // Each object gets 5 distinct fields for assignment requirements
  let fields = 'Id, Name';
  
  if (objectName === 'Account') {
    fields = 'Id, Name, Type, Industry, Phone, Rating';
  } else if (objectName === 'Contact') {
    fields = 'Id, Name, Email, Phone, Title, Department';
  } else if (objectName === 'Opportunity') {
    fields = 'Id, Name, StageName, Amount, CloseDate, Probability';
  } else if (objectName === 'Lead') {
    fields = 'Id, Name, Company, Status, Email, Phone';
  } else if (objectName === 'Case') {
    fields = 'Id, CaseNumber, Subject, Status, Priority, Origin';
  }

  try {
    const queryStr = `SELECT ${fields} FROM ${objectName} ORDER BY CreatedDate DESC LIMIT ${limit} OFFSET ${offset}`;
    const result = await conn.query(queryStr);
    res.json(result.records);
  } catch (err) {
    console.error('SOQL Query Error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// Create Record
app.post('/api/records/:object', async (req, res) => {
  if (!req.session.accessToken) return res.status(401).send('Unauthorized');
  
  const conn = new jsforce.Connection({
    accessToken: req.session.accessToken,
    instanceUrl: req.session.instanceUrl
  });

  try {
    const result = await conn.sobject(req.params.object).create(req.body);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Update Record
app.put('/api/records/:object/:id', async (req, res) => {
  if (!req.session.accessToken) return res.status(401).send('Unauthorized');
  
  const conn = new jsforce.Connection({
    accessToken: req.session.accessToken,
    instanceUrl: req.session.instanceUrl
  });

  try {
    const result = await conn.sobject(req.params.object).update({ Id: req.params.id, ...req.body });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Delete Record
app.delete('/api/records/:object/:id', async (req, res) => {
  if (!req.session.accessToken) return res.status(401).send('Unauthorized');
  
  const conn = new jsforce.Connection({
    accessToken: req.session.accessToken,
    instanceUrl: req.session.instanceUrl
  });

  try {
    const result = await conn.sobject(req.params.object).destroy(req.params.id);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
