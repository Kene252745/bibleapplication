import * as SQLite from 'expo-sqlite';

export type Book = { id: number; name: string; sort_order: number };
export type Verse = { id: number; book_id: number; chapter: number; verse: number; text: string; book_name: string };
export type Bookmark = { id: number; book_id: number; chapter: number; verse: number; book_name: string };
export type DatabaseStats = { bookCount: number; verseCount: number };

let db: SQLite.SQLiteDatabase | null = null;

function getDb(): SQLite.SQLiteDatabase {
  if (!db) {
    db = SQLite.openDatabaseSync('kjv.sqlite');
  }
  return db;
}

export function initializeDatabase() {
  const db = getDb();
  db.execSync(`
    CREATE TABLE IF NOT EXISTS books (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      sort_order INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS verses (
      id INTEGER PRIMARY KEY,
      book_id INTEGER NOT NULL,
      chapter INTEGER NOT NULL,
      verse INTEGER NOT NULL,
      text TEXT NOT NULL,
      FOREIGN KEY(book_id) REFERENCES books(id),
      UNIQUE(book_id, chapter, verse)
    );

    CREATE TABLE IF NOT EXISTS bookmarks (
      id INTEGER PRIMARY KEY,
      book_id INTEGER NOT NULL,
      chapter INTEGER NOT NULL,
      verse INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(book_id) REFERENCES books(id),
      UNIQUE(book_id, chapter, verse)
    );

    CREATE INDEX IF NOT EXISTS idx_verses_lookup ON verses(book_id, chapter, verse);
  `);
}

export function getBooks(): Book[] {
  const db = getDb();
  return db.getAllSync<Book>('SELECT id, name, sort_order FROM books ORDER BY sort_order');
}

export function getChapters(bookId: number): number[] {
  const db = getDb();
  const rows = db.getAllSync<{ chapter: number }>('SELECT DISTINCT chapter FROM verses WHERE book_id = ? ORDER BY chapter', bookId);
  return rows.map((r) => r.chapter);
}

export function getVerses(bookId: number, chapter: number): Verse[] {
  const db = getDb();
  return db.getAllSync<Verse>(
    `SELECT v.id, v.book_id, v.chapter, v.verse, v.text, b.name as book_name
     FROM verses v JOIN books b ON b.id = v.book_id
     WHERE v.book_id = ? AND v.chapter = ?
     ORDER BY v.verse`,
    bookId,
    chapter,
  );
}

export function searchVerses(query: string, limit = 100): Verse[] {
  const db = getDb();
  return db.getAllSync<Verse>(
    `SELECT v.id, v.book_id, v.chapter, v.verse, v.text, b.name as book_name
     FROM verses v JOIN books b ON b.id = v.book_id
     WHERE v.text LIKE ?
     ORDER BY b.sort_order, v.chapter, v.verse
     LIMIT ?`,
    `%${query}%`,
    limit,
  );
}

export function getBookmarks(): Bookmark[] {
  const db = getDb();
  return db.getAllSync<Bookmark>(
    `SELECT bm.id, bm.book_id, bm.chapter, bm.verse, b.name as book_name
     FROM bookmarks bm JOIN books b ON b.id = bm.book_id
     ORDER BY bm.created_at DESC`,
  );
}

export function addBookmark(bookId: number, chapter: number, verse: number) {
  const db = getDb();
  db.runSync('INSERT OR IGNORE INTO bookmarks (book_id, chapter, verse) VALUES (?, ?, ?)', bookId, chapter, verse);
}

export function removeBookmark(bookId: number, chapter: number, verse: number) {
  const db = getDb();
  db.runSync('DELETE FROM bookmarks WHERE book_id = ? AND chapter = ? AND verse = ?', bookId, chapter, verse);
}

export function isBookmarked(bookId: number, chapter: number, verse: number): boolean {
  const db = getDb();
  const row = db.getFirstSync<{ count: number }>(
    'SELECT COUNT(*) as count FROM bookmarks WHERE book_id = ? AND chapter = ? AND verse = ?',
    bookId,
    chapter,
    verse,
  );
  return (row?.count ?? 0) > 0;
}

export function getDatabaseStats(): DatabaseStats {
  const db = getDb();
  const books = db.getFirstSync<{ count: number }>('SELECT COUNT(*) as count FROM books');
  const verses = db.getFirstSync<{ count: number }>('SELECT COUNT(*) as count FROM verses');

  return {
    bookCount: books?.count ?? 0,
    verseCount: verses?.count ?? 0,
  };
}

export function closeDatabase() {
  if (!db) {
    return;
  }

  db.closeSync();
  db = null;
}
