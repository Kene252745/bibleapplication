import { StatusBar } from 'expo-status-bar';
import * as SQLite from 'expo-sqlite';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Linking,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useColorScheme,
  View,
} from 'react-native';
import {
  addBookmark,
  closeDatabase,
  getBookmarks,
  getBooks,
  getChapters,
  getDatabaseStats,
  getVerses,
  initializeDatabase,
  isBookmarked,
  removeBookmark,
  searchVerses,
  type Book,
  type Bookmark,
  type Verse,
} from './src/db';
import { getTheme, resolveThemeMode, type AppTheme, type ThemePreference } from './src/theme';
import { loadThemePreference, saveThemePreference } from './src/themeStorage';

type Screen = 'home' | 'reader' | 'search';
type AppStyles = ReturnType<typeof createStyles>;

const DATABASE_NAME = 'kjv.sqlite';
const MIN_BOOK_COUNT = 66;
const MIN_VERSE_COUNT = 31000;
const THEME_OPTIONS: Array<{ label: string; value: ThemePreference }> = [
  { label: 'System', value: 'system' },
  { label: 'Light', value: 'light' },
  { label: 'Dark', value: 'dark' },
];

function hasCompleteBibleData() {
  const { bookCount, verseCount } = getDatabaseStats();
  return bookCount >= MIN_BOOK_COUNT && verseCount >= MIN_VERSE_COUNT;
}

export default function App() {
  const [screen, setScreen] = useState<Screen>('home');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [themePreference, setThemePreference] = useState<ThemePreference>('system');

  const systemScheme = useColorScheme();
  const resolvedThemeMode = useMemo(
    () => resolveThemeMode(themePreference, systemScheme ?? null),
    [themePreference, systemScheme],
  );
  const theme = useMemo(() => getTheme(resolvedThemeMode), [resolvedThemeMode]);
  const styles = useMemo(() => createStyles(theme), [theme]);

  useEffect(() => {
    let mounted = true;

    const loadTheme = async () => {
      const saved = await loadThemePreference();
      if (mounted) {
        setThemePreference(saved);
      }
    };

    void loadTheme();

    return () => {
      mounted = false;
    };
  }, []);

  const onThemePreferenceChange = (nextPreference: ThemePreference) => {
    setThemePreference(nextPreference);
    void saveThemePreference(nextPreference).catch(() => {
      // Ignore storage write failures and keep active in-memory preference.
    });
  };

  useEffect(() => {
    const initialize = async () => {
      try {
        initializeDatabase();
        if (!hasCompleteBibleData()) {
          closeDatabase();
          await SQLite.importDatabaseFromAssetAsync(DATABASE_NAME, {
            assetId: require('./assets/kjv.sqlite'),
            forceOverwrite: true,
          });
          initializeDatabase();
          if (!hasCompleteBibleData()) {
            throw new Error('Bible database import did not produce complete KJV data.');
          }
        }
        setLoading(false);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Failed to initialize database.');
        setLoading(false);
      }
    };

    void initialize();
  }, []);

  if (loading) {
    return (
      <SafeAreaView style={styles.centered}>
        <StatusBar style={resolvedThemeMode === 'dark' ? 'light' : 'dark'} />
        <ActivityIndicator size="large" color={theme.primary} />
        <Text style={styles.loadingText}>Loading Bible data...</Text>
      </SafeAreaView>
    );
  }

  if (error) {
    return (
      <SafeAreaView style={styles.centered}>
        <StatusBar style={resolvedThemeMode === 'dark' ? 'light' : 'dark'} />
        <Text style={styles.error}>{error}</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style={resolvedThemeMode === 'dark' ? 'light' : 'dark'} />
      <View style={styles.navbar}>
        {['home', 'reader', 'search'].map((name) => {
          const isActive = screen === name;
          return (
            <Pressable
              key={name}
              onPress={() => setScreen(name as Screen)}
              style={[styles.navButton, isActive && styles.navButtonActive]}
            >
              <Text style={[styles.navText, isActive && styles.navTextActive]}>{name.toUpperCase()}</Text>
            </Pressable>
          );
        })}
      </View>

      {screen === 'home' ? (
        <HomeScreen
          onNavigate={setScreen}
          themePreference={themePreference}
          onThemePreferenceChange={onThemePreferenceChange}
          styles={styles}
        />
      ) : null}
      {screen === 'reader' ? <ReaderScreen styles={styles} theme={theme} /> : null}
      {screen === 'search' ? <SearchScreen styles={styles} theme={theme} /> : null}
    </SafeAreaView>
  );
}

function HomeScreen({
  onNavigate,
  themePreference,
  onThemePreferenceChange,
  styles,
}: {
  onNavigate: (screen: Screen) => void;
  themePreference: ThemePreference;
  onThemePreferenceChange: (themePreference: ThemePreference) => void;
  styles: AppStyles;
}) {
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);

  const refreshBookmarks = () => setBookmarks(getBookmarks());

  useEffect(() => {
    refreshBookmarks();
  }, []);

  const openMaps = async () => {
    const url = Platform.select({
      ios: 'http://maps.apple.com/?q=church',
      android: 'geo:0,0?q=church',
      default: 'https://www.google.com/maps/search/church+near+me',
    });

    if (url) {
      await Linking.openURL(url);
    }
  };

  return (
    <View style={styles.screen}>
      <Text style={styles.title}>Search The Scriptures</Text>
      <Text style={styles.credit}>Designed by TakBog in Poland</Text>

      <Pressable style={styles.actionButton} onPress={() => onNavigate('reader')}>
        <Text style={styles.actionText}>Open Reader</Text>
      </Pressable>
      <Pressable style={styles.actionButton} onPress={() => onNavigate('search')}>
        <Text style={styles.actionText}>Search Verses</Text>
      </Pressable>
      <Pressable style={styles.actionButton} onPress={openMaps}>
        <Text style={styles.actionText}>Find churches near me</Text>
      </Pressable>

      <View style={styles.section}>
        <Text style={styles.subtitle}>Appearance</Text>
        <View style={styles.themeSelector}>
          {THEME_OPTIONS.map((option, index) => {
            const isActive = themePreference === option.value;
            return (
              <Pressable
                key={option.value}
                onPress={() => onThemePreferenceChange(option.value)}
                style={[
                  styles.themeOption,
                  index === THEME_OPTIONS.length - 1 && styles.themeOptionLast,
                  isActive && styles.themeOptionActive,
                ]}
              >
                <Text style={[styles.themeOptionText, isActive && styles.themeOptionTextActive]}>{option.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.subtitle}>Bookmarks</Text>
        <Pressable style={styles.smallButton} onPress={refreshBookmarks}>
          <Text style={styles.smallButtonText}>Refresh</Text>
        </Pressable>
        {bookmarks.length === 0 ? <Text style={styles.mutedText}>No bookmarks yet.</Text> : null}
        {bookmarks.map((bookmark) => (
          <View key={bookmark.id} style={styles.bookmarkItem}>
            <Text style={styles.label}>
              {bookmark.book_name} {bookmark.chapter}:{bookmark.verse}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function ReaderScreen({ styles, theme }: { styles: AppStyles; theme: AppTheme }) {
  const [books, setBooks] = useState<Book[]>([]);
  const [selectedBook, setSelectedBook] = useState<number | null>(null);
  const [chapters, setChapters] = useState<number[]>([]);
  const [selectedChapter, setSelectedChapter] = useState<number | null>(null);
  const [verses, setVerses] = useState<Verse[]>([]);
  const [jumpVerse, setJumpVerse] = useState('');

  useEffect(() => {
    const loadedBooks = getBooks();
    setBooks(loadedBooks);
    if (loadedBooks[0]) {
      setSelectedBook(loadedBooks[0].id);
    }
  }, []);

  useEffect(() => {
    if (!selectedBook) return;
    const loadedChapters = getChapters(selectedBook);
    const maxChapter = loadedChapters[loadedChapters.length - 1] ?? 0;
    const chapterRange = maxChapter > 0 ? Array.from({ length: maxChapter }, (_, i) => i + 1) : [];
    setChapters(chapterRange);
    setSelectedChapter(chapterRange[0] ?? null);
  }, [selectedBook]);

  useEffect(() => {
    if (!selectedBook || !selectedChapter) return;
    setVerses(getVerses(selectedBook, selectedChapter));
  }, [selectedBook, selectedChapter]);

  const highlightedVerse = useMemo(() => Number(jumpVerse), [jumpVerse]);

  return (
    <View style={styles.screen}>
      <Text style={styles.title}>Reader</Text>

      <Text style={styles.label}>Books</Text>
      <ScrollView horizontal style={styles.chipRow} contentContainerStyle={styles.chipRowContent} showsHorizontalScrollIndicator={false}>
        {books.map((book) => {
          const isSelected = selectedBook === book.id;
          return (
            <Pressable
              key={book.id}
              onPress={() => setSelectedBook(book.id)}
              style={[styles.chipBase, styles.bookChip, isSelected && styles.chipSelected]}
            >
              <Text style={[styles.chipText, isSelected && styles.chipTextSelected]}>{book.name}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <Text style={styles.label}>Chapters</Text>
      <ScrollView horizontal style={styles.chipRow} contentContainerStyle={styles.chipRowContent} showsHorizontalScrollIndicator={false}>
        {chapters.map((chapter) => {
          const isSelected = selectedChapter === chapter;
          return (
            <Pressable
              key={chapter}
              onPress={() => setSelectedChapter(chapter)}
              style={[styles.chipBase, styles.chapterChip, isSelected && styles.chipSelected]}
            >
              <Text style={[styles.chipText, isSelected && styles.chipTextSelected]}>{chapter}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <TextInput
        style={styles.input}
        placeholder="Jump to verse number"
        placeholderTextColor={theme.mutedText}
        keyboardType="numeric"
        value={jumpVerse}
        onChangeText={setJumpVerse}
      />

      <FlatList
        contentContainerStyle={styles.verseListContent}
        keyboardShouldPersistTaps="handled"
        data={verses}
        keyExtractor={(item) => item.id.toString()}
        renderItem={({ item }) => <VerseRow verse={item} highlighted={highlightedVerse === item.verse} styles={styles} />}
      />
    </View>
  );
}

function VerseRow({
  verse,
  highlighted,
  styles,
}: {
  verse: Verse;
  highlighted?: boolean;
  styles: AppStyles;
}) {
  const [saved, setSaved] = useState(isBookmarked(verse.book_id, verse.chapter, verse.verse));

  const toggleBookmark = () => {
    if (saved) {
      removeBookmark(verse.book_id, verse.chapter, verse.verse);
      setSaved(false);
    } else {
      addBookmark(verse.book_id, verse.chapter, verse.verse);
      setSaved(true);
    }
  };

  return (
    <View style={[styles.verseRow, highlighted && styles.highlightedVerse]}>
      <Text style={styles.verseText}>
        {verse.verse}. {verse.text}
      </Text>
      <Pressable onPress={toggleBookmark} style={styles.smallButton}>
        <Text style={styles.smallButtonText}>{saved ? '* Bookmarked' : '+ Bookmark'}</Text>
      </Pressable>
    </View>
  );
}

function SearchScreen({ styles, theme }: { styles: AppStyles; theme: AppTheme }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Verse[]>([]);
  const [error, setError] = useState<string | null>(null);

  const doSearch = () => {
    setError(null);
    if (!query.trim()) {
      setResults([]);
      return;
    }

    try {
      setResults(searchVerses(query.trim()));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Search failed.');
    }
  };

  return (
    <View style={styles.screen}>
      <Text style={styles.title}>Search</Text>
      <TextInput
        style={styles.input}
        value={query}
        onChangeText={setQuery}
        placeholder="Search KJV verses"
        placeholderTextColor={theme.mutedText}
      />
      <Pressable onPress={doSearch} style={styles.actionButton}>
        <Text style={styles.actionText}>Search</Text>
      </Pressable>

      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Text style={styles.resultsCount}>{results.length} result(s)</Text>
      <FlatList
        data={results}
        keyExtractor={(item) => item.id.toString()}
        contentContainerStyle={styles.verseListContent}
        renderItem={({ item }) => (
          <View style={styles.verseRow}>
            <Text style={styles.verseRef}>
              {item.book_name} {item.chapter}:{item.verse}
            </Text>
            <Text style={styles.verseText}>{item.text}</Text>
          </View>
        )}
      />
    </View>
  );
}

function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.background },
    screen: { flex: 1, padding: 16, gap: 10, backgroundColor: theme.background },
    centered: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 8, backgroundColor: theme.background, padding: 16 },
    loadingText: { color: theme.text },
    navbar: {
      flexDirection: 'row',
      justifyContent: 'space-around',
      paddingVertical: 10,
      paddingHorizontal: 8,
      borderBottomWidth: 1,
      borderColor: theme.border,
      backgroundColor: theme.surface,
    },
    navButton: { paddingVertical: 10, paddingHorizontal: 12, borderRadius: 12, minWidth: 92, alignItems: 'center' },
    navButtonActive: { backgroundColor: theme.card },
    navText: { fontWeight: '700', letterSpacing: 0.4, color: theme.text },
    navTextActive: { color: theme.primary },
    title: { fontSize: 22, fontWeight: '700', color: theme.text },
    subtitle: { fontSize: 18, fontWeight: '600', color: theme.text },
    credit: { color: theme.mutedText, marginBottom: 8 },
    label: { fontWeight: '600', marginTop: 4, color: theme.text },
    section: { marginTop: 16, gap: 8 },
    actionButton: { backgroundColor: theme.buttonBg, borderRadius: 10, padding: 12, alignItems: 'center' },
    actionText: { color: theme.buttonText, fontWeight: '700' },
    themeSelector: {
      flexDirection: 'row',
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: 12,
      overflow: 'hidden',
      backgroundColor: theme.surface,
    },
    themeOption: {
      flex: 1,
      paddingVertical: 10,
      alignItems: 'center',
      justifyContent: 'center',
      borderRightWidth: 1,
      borderColor: theme.border,
    },
    themeOptionLast: {
      borderRightWidth: 0,
    },
    themeOptionActive: {
      backgroundColor: theme.primary,
    },
    themeOptionText: {
      color: theme.text,
      fontWeight: '600',
    },
    themeOptionTextActive: {
      color: theme.buttonText,
    },
    bookmarkItem: {
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: 10,
      backgroundColor: theme.surface,
      paddingVertical: 8,
      paddingHorizontal: 10,
    },
    smallButton: {
      alignSelf: 'flex-start',
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: 8,
      backgroundColor: theme.surface,
      paddingVertical: 6,
      paddingHorizontal: 10,
      marginTop: 6,
    },
    smallButtonText: { color: theme.text },
    chipRow: { marginBottom: 2 },
    chipRowContent: { alignItems: 'center', paddingVertical: 6, paddingRight: 8 },
    chipBase: {
      height: 40,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: 999,
      marginRight: 8,
      paddingHorizontal: 14,
      justifyContent: 'center',
      alignItems: 'center',
      backgroundColor: theme.surface,
    },
    bookChip: { minWidth: 88 },
    chapterChip: { minWidth: 46, paddingHorizontal: 12 },
    chipSelected: { backgroundColor: theme.primary, borderColor: theme.primary },
    chipText: { color: theme.text, fontWeight: '600', lineHeight: 20, textAlign: 'center' },
    chipTextSelected: { color: theme.buttonText },
    input: {
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: 12,
      paddingVertical: 12,
      paddingHorizontal: 14,
      backgroundColor: theme.inputBg,
      color: theme.text,
      marginTop: 2,
    },
    verseListContent: { paddingTop: 8, paddingBottom: 24 },
    verseRow: {
      marginBottom: 10,
      padding: 12,
      backgroundColor: theme.card,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: theme.border,
    },
    highlightedVerse: { borderWidth: 2, borderColor: theme.primary },
    verseRef: { fontWeight: '700', color: theme.text },
    verseText: { lineHeight: 28, color: theme.text },
    resultsCount: { fontWeight: '600', color: theme.text },
    mutedText: { color: theme.mutedText },
    error: { color: '#ef4444' },
  });
}
