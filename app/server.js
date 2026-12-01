const express = require('express');
const path = require('path');

// Cloud Storage
const multer = require('multer');
const { randomUUID } = require('crypto');

const { Storage } = require('@google-cloud/storage');

//Firestore anbindung
const { initializeApp } = require('firebase-admin/app');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');

initializeApp({ projectId: process.env.GOOGLE_CLOUD_PROJECT || 'einf-cloud-computing' });
const todosCol = getFirestore().collection('todos');

// Cloud Storage
const storage = new Storage();
const bucket = storage.bucket('einf-cloud-computing-posts-1'); // verweist auf GC Bucket
const postsCol = getFirestore().collection('posts'); // verweist auf die Firestore-Collection

const app = express();
app.use(express.json());

app.use(express.static(path.join(__dirname, 'frontend')));
app.use('/static', express.static(path.join(__dirname, 'ressources', 'static')));

const toTodo = (doc) => ({ id: doc.id, text: doc.get('text'), done: doc.get('done') });

app.get('/todos', async (req, res) => {
  const snap = await todosCol.orderBy('createdAt').get();
  res.json(snap.docs.map(toTodo));
});

app.post('/todos', async (req, res) => {
  const text = typeof req.body.text === 'string' ? req.body.text.trim() : '';
  if (!text) return res.status(400).json({ error: 'text fehlt' });
  const ref = await todosCol.add({ text, done: false, createdAt: FieldValue.serverTimestamp() });
  res.status(201).json({ id: ref.id, text, done: false });
});

app.patch('/todos/:id', async (req, res) => {
  const ref = todosCol.doc(req.params.id);
  if (!(await ref.get()).exists) return res.sendStatus(404);
  await ref.update({ done: Boolean(req.body.done) });
  res.json(toTodo(await ref.get()));
});

app.delete('/todos/:id', async (req, res) => {
  const ref = todosCol.doc(req.params.id);
  if (!(await ref.get()).exists) return res.sendStatus(404);
  await ref.delete();
  res.sendStatus(204);
});


const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];

    if (!allowedTypes.includes(file.mimetype)) {
      return cb(new Error('Nur JPG, PNG und WebP sind erlaubt.'));
    }

    cb(null, true);
  }
});

app.listen(process.env.PORT || 8080);