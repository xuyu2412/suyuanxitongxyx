'use strict';
const fs = require('fs');
const path = require('path');
const { DATA_DIR, UPLOAD_DIR } = require('./config');

const BATCH_FILE = path.join(DATA_DIR, 'batches.json');
const DOC_FILE = path.join(DATA_DIR, 'documents.json');

function readJson(file, fallback) {
  if (!fs.existsSync(file)) return fallback;
  try {
    const text = fs.readFileSync(file, 'utf8');
    return text.trim() ? JSON.parse(text) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(value, null, 2), 'utf8');
}

const getBatches = () => readJson(BATCH_FILE, []);
const saveBatches = (list) => writeJson(BATCH_FILE, list);
const getDocuments = () => readJson(DOC_FILE, []);
const saveDocuments = (list) => writeJson(DOC_FILE, list);

function ensureDirs() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

module.exports = { BATCH_FILE, DOC_FILE, readJson, writeJson, getBatches, saveBatches, getDocuments, saveDocuments, ensureDirs };
