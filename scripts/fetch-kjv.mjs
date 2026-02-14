// scripts/fetch-kjv.mjs
import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

const BASE = "https://raw.githubusercontent.com/aruljohn/Bible-kjv/master";
const root = process.cwd();
const outputPath = path.join(root, "data", "kjv.json");

const BOOKS = [
  "Genesis","Exodus","Leviticus","Numbers","Deuteronomy","Joshua","Judges","Ruth",
  "1 Samuel","2 Samuel","1 Kings","2 Kings","1 Chronicles","2 Chronicles","Ezra","Nehemiah","Esther",
  "Job","Psalms","Proverbs","Ecclesiastes","Song of Solomon","Isaiah","Jeremiah","Lamentations","Ezekiel","Daniel",
  "Hosea","Joel","Amos","Obadiah","Jonah","Micah","Nahum","Habakkuk","Zephaniah","Haggai","Zechariah","Malachi",
  "Matthew","Mark","Luke","John","Acts","Romans",
  "1 Corinthians","2 Corinthians","Galatians","Ephesians","Philippians","Colossians",
  "1 Thessalonians","2 Thessalonians","1 Timothy","2 Timothy","Titus","Philemon","Hebrews","James",
  "1 Peter","2 Peter","1 John","2 John","3 John","Jude","Revelation",
];

function candidatesForBook(book) {
  // Try a few common naming conventions
  const noSpaces = book.replace(/\s+/g, "");
  const underscore = book.replace(/\s+/g, "_");
  const dash = book.replace(/\s+/g, "-");

  // Some repos use "SongofSolomon"
  const songAlt = book === "Song of Solomon" ? "SongofSolomon" : null;

  const cands = [
    book,
    noSpaces,
    underscore,
    dash,
    songAlt,
  ].filter(Boolean);

  // remove punctuation just in case (e.g., "1 John" => "1John")
  cands.push(book.replace(/[^A-Za-z0-9 ]/g, "").replace(/\s+/g, ""));
  return [...new Set(cands)];
}

async function fetchJson(url) {
  const res = await fetch(url, { headers: { "Accept": "application/json" } });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json();
}

function normalizeBookPayload(defaultBookName, payload) {
  // Handles common shapes:
  // 1) { book, chapters: [ { chapter, verses: [ { verse, text } ] } ] }
  // 2) { book, chapters: [ [ "verse1", "verse2", ... ], ... ] }
  // 3) [ { chapter, verses: [...] }, ... ]
  // 4) [ { book, chapter, verse, text }, ... ]  (already flat)

  const versesOut = [];

  // Already flat?
  if (Array.isArray(payload) && payload.length && payload[0]?.book && payload[0]?.chapter && payload[0]?.verse) {
    for (const row of payload) {
      versesOut.push({
        book: row.book,
        chapter: Number(row.chapter),
        verse: Number(row.verse),
        text: String(row.text ?? ""),
      });
    }
    return versesOut;
  }

  const bookName = payload?.book || payload?.name || defaultBookName;
  const chapters = Array.isArray(payload?.chapters) ? payload.chapters : (Array.isArray(payload) ? payload : null);
  if (!Array.isArray(chapters)) throw new Error(`Unexpected format for ${defaultBookName}`);

  // chapters as objects with verses
  if (chapters.length && typeof chapters[0] === "object" && chapters[0] && "verses" in chapters[0]) {
    for (const ch of chapters) {
      const chapterNum = Number(ch.chapter ?? ch.number ?? ch.chapterNumber);
      const vv = ch.verses;
      if (!Array.isArray(vv)) continue;

      // verses as objects or strings
      for (let i = 0; i < vv.length; i++) {
        const v = vv[i];
        if (typeof v === "object" && v) {
          versesOut.push({
            book: bookName,
            chapter: chapterNum,
            verse: Number(v.verse ?? v.number ?? (i + 1)),
            text: String(v.text ?? ""),
          });
        } else {
          versesOut.push({
            book: bookName,
            chapter: chapterNum,
            verse: i + 1,
            text: String(v),
          });
        }
      }
    }
    return versesOut;
  }

  // chapters as arrays of verse strings
  if (chapters.length && Array.isArray(chapters[0])) {
    for (let c = 0; c < chapters.length; c++) {
      const vv = chapters[c];
      for (let v = 0; v < vv.length; v++) {
        versesOut.push({
          book: bookName,
          chapter: c + 1,
          verse: v + 1,
          text: String(vv[v]),
        });
      }
    }
    return versesOut;
  }

  throw new Error(`Unsupported chapters format for ${defaultBookName}`);
}

async function fetchBook(book) {
  const cands = candidatesForBook(book);

  for (const cand of cands) {
    const url = `${BASE}/${encodeURIComponent(cand)}.json`;
    try {
      const payload = await fetchJson(url);
      const verses = normalizeBookPayload(book, payload);

      // Small progress log like you already saw
      const chapterCount = new Set(verses.map(v => `${v.book}:${v.chapter}`)).size;
      console.log(`Fetched ${book} (${chapterCount} chapters, ${verses.length} verses)`);
      return verses;
    } catch (e) {
      // try next candidate
    }
  }

  throw new Error(`Could not fetch book: ${book} (tried multiple filename patterns)`);
}

(async () => {
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });

  const all = [];
  for (const book of BOOKS) {
    const verses = await fetchBook(book);
    all.push(...verses);
  }

  fs.writeFileSync(outputPath, JSON.stringify({ verses: all }, null, 2));
  console.log(`Saved ${all.length} verses to ${path.relative(root, outputPath)}`);

  // Run import script (Windows-safe)
  const npmCmd = process.platform === "win32" ? "npm.cmd" : "npm";
  execSync(`${npmCmd} run import:kjv`, { stdio: "inherit" });
})();
