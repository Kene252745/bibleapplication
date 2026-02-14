import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';

const root = process.cwd();
const sourcePath = path.join(root, 'data', 'kjv.json');
const samplePath = path.join(root, 'data', 'sample-kjv.json');
const outputPath = path.join(root, 'assets', 'kjv.sqlite');

const inputPath = fs.existsSync(sourcePath) ? sourcePath : samplePath;
const raw = fs.readFileSync(inputPath, 'utf8');
const data = JSON.parse(raw);

if (!Array.isArray(data.verses) || data.verses.length === 0) {
  throw new Error('Input JSON must contain a non-empty "verses" array.');
}

fs.mkdirSync(path.dirname(outputPath), { recursive: true });
if (fs.existsSync(outputPath)) {
  fs.unlinkSync(outputPath);
}

const db = new Database(outputPath);
db.exec(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE books (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    sort_order INTEGER NOT NULL
  );

  CREATE TABLE verses (
    id INTEGER PRIMARY KEY,
    book_id INTEGER NOT NULL,
    chapter INTEGER NOT NULL,
    verse INTEGER NOT NULL,
    text TEXT NOT NULL,
    FOREIGN KEY(book_id) REFERENCES books(id),
    UNIQUE(book_id, chapter, verse)
  );

  CREATE TABLE bookmarks (
    id INTEGER PRIMARY KEY,
    book_id INTEGER NOT NULL,
    chapter INTEGER NOT NULL,
    verse INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(book_id) REFERENCES books(id),
    UNIQUE(book_id, chapter, verse)
  );

  CREATE INDEX idx_verses_lookup ON verses(book_id, chapter, verse);
  CREATE INDEX idx_verses_search ON verses(text);
`);

const insertBook = db.prepare('INSERT INTO books (name, sort_order) VALUES (?, ?)');
const insertVerse = db.prepare('INSERT INTO verses (book_id, chapter, verse, text) VALUES (?, ?, ?, ?)');

const bookMap = new Map();
let sortOrder = 1;

const tx = db.transaction((verses) => {
  for (const verse of verses) {
    if (!bookMap.has(verse.book)) {
      insertBook.run(verse.book, sortOrder);
      const row = db.prepare('SELECT id FROM books WHERE name = ?').get(verse.book);
      bookMap.set(verse.book, row.id);
      sortOrder += 1;
    }

    insertVerse.run(bookMap.get(verse.book), verse.chapter, verse.verse, verse.text);
  }
});

tx(data.verses);
db.close();

console.log(`Imported ${data.verses.length} verses from ${path.relative(root, inputPath)} -> ${path.relative(root, outputPath)}`);
