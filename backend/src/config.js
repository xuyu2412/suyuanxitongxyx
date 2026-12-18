'use strict';
const path = require('path');
const consortium = require('../../blockchain/consortium.json');

const ROOT = path.join(__dirname, '..', '..');
const DATA_DIR = path.join(__dirname, '..', 'data');
const UPLOAD_DIR = path.join(__dirname, '..', 'uploads');
const PORT = Number(process.env.PORT) || 4000;

const members = Object.fromEntries(consortium.members.map((m) => [m.id, m]));
const apiBase = (m) => `http://127.0.0.1:${m.port}`;

module.exports = { ROOT, DATA_DIR, UPLOAD_DIR, PORT, consortium, members, apiBase };
