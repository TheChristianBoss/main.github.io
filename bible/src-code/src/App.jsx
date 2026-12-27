import React, { useState, useEffect, useMemo, useCallback } from 'react'
import { translations, STATUS } from './data/catalog.js'
import { loadTranslationText } from './utils/loadTranslation.js'
import { parseReference, getVerses, formatReference } from './utils/reference.js'
import { getNextChapterRef, getPrevChapterRef } from './utils/bookOrder.js'
import { searchTranslation, searchTranslationRelated } from './utils/search.js'
import { usePersistentState } from './utils/storage.js'
import { verseKey } from './utils/verseKey.js'
import { pickDailyVerse } from './utils/dailyVerse.js'
import { DEFAULT_RED } from './components/ReaderSettingsControl.jsx'

import BookChapterPicker from './components/BookChapterPicker.jsx'
import ReadingPane from './components/ReadingPane.jsx'
import SearchResults from './components/SearchResults.jsx'
import CatalogPage from './components/CatalogPage.jsx'
import ReaderSettingsControl from './components/ReaderSettingsControl.jsx'
import DailyVerse from './components/DailyVerse.jsx'
import BookmarksPanel from './components/BookmarksPanel.jsx'
import ConcordancePage from './components/ConcordancePage.jsx'
import SharedNav from './components/SharedNav.jsx'
import ShareVerseModal from './components/ShareVerseModal.jsx'

function sortByLanguageThenName(list) {
  return [...list].sort((a, b) => {
    const langCmp = a.language.localeCompare(b.language)
    if (langCmp !== 0) return langCmp
    return a.name.localeCompare(b.name)
  })
}

// Display order everywhere in the UI: alphabetical by language, then name.
const sortedTranslations = sortByLanguageThenName(translations)
const openTranslations = sortedTranslations.filter((t) => t.status === STATUS.OPEN)
const strongsTranslations = sortedTranslations.filter((t) => t.hasStrongs)

// First-time default (no saved reading position yet): the (non-Strong's)
// English KJV if present, else just the first open translation in the
// sorted list.
const defaultTranslation =
  openTranslations.find((t) => t.id === 'kjv') || openTranslations[0] || null

const DEFAULT_SETTINGS = {
  fontSize: 19,
  redLetterEnabled: true,
  redLetterColor: DEFAULT_RED,
}

const HISTORY_LIMIT = 30

function returnToPassage() {
  document.getElementById('bible-passage')?.scrollIntoView({ block: 'start' })
}

// Query links override persisted location only on a valid incoming reference.
function getLinkedPassage(search) {
  const params = new URLSearchParams(search)
  const ref = parseReference((params.get('ref') || '').replace(/[–—]/g, '-'))
  if (!ref || ref.chapter < 1 || (ref.verseStart !== null && (ref.verseStart < 1 || ref.verseEnd < ref.verseStart))) return null
  const requested = params.get('translation') || 'asv'
  const translationId = openTranslations.find(t => t.id === requested)?.id ?? openTranslations.find(t => t.id === 'asv')?.id ?? defaultTranslation?.id
  const range = ref.verseStart ? (ref.verseEnd !== ref.verseStart ? `${ref.verseStart}-${ref.verseEnd}` : String(ref.verseStart)) : ''
  return { ...ref, translationId, range, reference: formatReference(ref) }
}

export default function App() {
  const linkedPassage = useMemo(() => getLinkedPassage(window.location.search), [])
  // ---- persisted reader state -------------------------------------------
  const [lastPosition, setLastPosition] = usePersistentState('last-position', null)
  const [history, setHistory] = usePersistentState('history', [])
  const [bookmarks, setBookmarks] = usePersistentState('bookmarks', [])
  const [highlights, setHighlights] = usePersistentState('highlights', {})
  const [settings, setSettings] = usePersistentState('settings', DEFAULT_SETTINGS)
  const [dailyVerseDismissedDate, setDailyVerseDismissedDate] = usePersistentState(
    'daily-verse-dismissed',
    null
  )

  // ---- view / navigation state -------------------------------------------
  const [view, setView] = useState('read') // 'read' | 'catalog' | 'strongs' | 'bookmarks' | 'concordance'
  const [activeId, setActiveId] = useState(
    linkedPassage?.translationId ?? lastPosition?.translationId ?? defaultTranslation?.id ?? null
  )
  const [book, setBook] = useState(linkedPassage?.book ?? lastPosition?.book ?? 'Genesis')
  const [chapter, setChapter] = useState(linkedPassage?.chapter ?? lastPosition?.chapter ?? 1)
  const [verseRangeInput, setVerseRangeInput] = useState(linkedPassage?.range ?? '')
  const [refInput, setRefInput] = useState(linkedPassage?.reference ?? '')
  const [refError, setRefError] = useState(null)
  const [searchInput, setSearchInput] = useState('')
  const [searchResults, setSearchResults] = useState(null)
  const [searchMode, setSearchMode] = useState('exact')

  const [textData, setTextData] = useState(null)
  const [loading, setLoading] = useState(false)

  // ---- side-by-side compare -----------------------------------------------
  const [compareId, setCompareId] = useState('')
  const [compareTextData, setCompareTextData] = useState(null)
  const [compareLoading, setCompareLoading] = useState(false)

  // ---- daily verse ---------------------------------------------------------
  const todayStr = useMemo(() => {
    const d = new Date()
    return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`
  }, [])
  const [showDailyVerse, setShowDailyVerse] = useState(!linkedPassage && dailyVerseDismissedDate !== todayStr)
  const [dailyVerseShare, setDailyVerseShare] = useState(null)

  const activeTranslation = useMemo(
    () => translations.find((t) => t.id === activeId) || null,
    [activeId]
  )
  const compareTranslation = useMemo(
    () => translations.find((t) => t.id === compareId) || null,
    [compareId]
  )

  // Load verse data whenever the active translation changes
  useEffect(() => {
    if (!activeTranslation || activeTranslation.status !== STATUS.OPEN) {
      setTextData(null)
      return
    }
    setLoading(true)
    loadTranslationText(activeTranslation.file).then((data) => {
      setTextData(data)
      setLoading(false)
    })
  }, [activeTranslation])

  // Load verse data for the compare translation
  useEffect(() => {
    if (!compareTranslation || compareTranslation.status !== STATUS.OPEN) {
      setCompareTextData(null)
      return
    }
    setCompareLoading(true)
    loadTranslationText(compareTranslation.file).then((data) => {
      setCompareTextData(data)
      setCompareLoading(false)
    })
  }, [compareTranslation])

  // Build the current reference from book/chapter/verseRangeInput
  const currentRef = useMemo(() => {
    let str = `${book} ${chapter}`
    if (verseRangeInput.trim()) str += `:${verseRangeInput.trim()}`
    return parseReference(str)
  }, [book, chapter, verseRangeInput])

  const verses = useMemo(() => {
    if (!textData || !currentRef) return []
    return getVerses(textData.books, currentRef)
  }, [textData, currentRef])

  const compareVerses = useMemo(() => {
    if (!compareTextData || !currentRef) return []
    return getVerses(compareTextData.books, currentRef)
  }, [compareTextData, currentRef])

  // ---- reading history: remember position + recently visited chapters -----
  useEffect(() => {
    if (!activeId || view !== 'read') return
    setLastPosition({ translationId: activeId, book, chapter })
    setHistory((prev) => {
      const entry = { translationId: activeId, book, chapter, visitedAt: Date.now() }
      const withoutDup = prev.filter(
        (h) => !(h.translationId === activeId && h.book === book && h.chapter === chapter)
      )
      return [entry, ...withoutDup].slice(0, HISTORY_LIMIT)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId, book, chapter, view])

  const handleGoToReference = useCallback(() => {
    const parsed = parseReference(refInput)
    if (!parsed) {
      setRefError(
        refInput.trim()
          ? `Couldn't recognize "${refInput.trim()}" as a passage - try a format like "Genesis 1:1-9" or "Jn 3:16".`
          : 'Type a reference first, e.g. "Genesis 1:1-9".'
      )
      return
    }
    setRefError(null)
    setBook(parsed.book)
    setChapter(parsed.chapter)
    setVerseRangeInput(
      parsed.verseStart
        ? parsed.verseEnd && parsed.verseEnd !== parsed.verseStart
          ? `${parsed.verseStart}-${parsed.verseEnd}`
          : `${parsed.verseStart}`
        : ''
    )
    setSearchResults(null)
    setView('read')
  }, [refInput])

  const handleNextChapter = useCallback(() => {
    const next = getNextChapterRef(book, chapter)
    if (!next) return
    setBook(next.book)
    setChapter(next.chapter)
    setVerseRangeInput('')
    setSearchResults(null)
  }, [book, chapter])

  const handlePrevChapter = useCallback(() => {
    const prev = getPrevChapterRef(book, chapter)
    if (!prev) return
    setBook(prev.book)
    setChapter(prev.chapter)
    setVerseRangeInput('')
    setSearchResults(null)
  }, [book, chapter])

  const handleSearch = useCallback(() => {
    if (!textData || !searchInput.trim()) {
      setSearchResults(null)
      return
    }
    const results = searchTranslation(textData.books, searchInput, 100)
    setSearchMode('exact')
    setSearchResults(results)
    setView('read')
  }, [textData, searchInput])

  const handleRelatedSearch = useCallback(() => {
    if (!textData || !searchInput.trim()) {
      setSearchResults(null)
      return
    }
    const results = searchTranslationRelated(textData.books, searchInput, 100)
    setSearchMode('related')
    setSearchResults(results)
    setView('read')
  }, [textData, searchInput])
  const handleLoadMoreSearchResults = useCallback(() => {
    if (!textData || !searchInput.trim() || !searchResults) return

    const nextLimit = (searchResults.limit || searchResults.length || 100) + 100
    const results = searchMode === 'related'
      ? searchTranslationRelated(textData.books, searchInput, nextLimit)
      : searchTranslation(textData.books, searchInput, nextLimit)

    setSearchResults(results)
  }, [textData, searchInput, searchResults, searchMode])
  const handlePickSearchResult = useCallback((r) => {
    setBook(r.book)
    setChapter(r.chapter)
    setVerseRangeInput(String(r.verse))
    setSearchResults(null)
  }, [])

  const handleSelectFromCatalog = useCallback((id) => {
    setActiveId(id)
    setView('read')
    setSearchResults(null)
  }, [])

  const handlePickConcordanceResult = useCallback(
    (r) => {
      // Prefer staying on the currently active translation if it's one of
      // the matches; otherwise jump to whichever tagged translation has it.
      const targetId = r.translationIds.includes(activeId) ? activeId : r.translationIds[0]
      if (targetId) setActiveId(targetId)
      setBook(r.book)
      setChapter(r.chapter)
      setVerseRangeInput(String(r.verse))
      setView('read')
    },
    [activeId]
  )

  const handleNavigateToVerse = useCallback((ref) => {
    setBook(ref.book)
    setChapter(ref.chapter)
    setVerseRangeInput(String(ref.verse))
    setSearchResults(null)
  }, [])

  // ---- bookmarks ------------------------------------------------------------
  const bookmarkSet = useMemo(() => new Set(bookmarks.map((b) => b.key)), [bookmarks])

  const handleToggleBookmark = useCallback(
    (translation, v) => {
      const key = verseKey(translation.id, v.book, v.chapter, v.verse)
      setBookmarks((prev) => {
        if (prev.some((b) => b.key === key)) {
          return prev.filter((b) => b.key !== key)
        }
        return [
          ...prev,
          {
            key,
            translationId: translation.id,
            translationName: translation.name,
            book: v.book,
            chapter: v.chapter,
            verse: v.verse,
            text: v.text,
            addedAt: Date.now(),
          },
        ]
      })
    },
    [setBookmarks]
  )

  const handleSavePassageBookmark = useCallback(
    ({ translation, verses, scope }) => {
      if (!translation || !Array.isArray(verses) || verses.length === 0) return

      const cleanVerses = verses.map((v) => ({
        book: v.book,
        chapter: Number(v.chapter),
        verse: Number(v.verse),
        text: v.text,
      }))

      const first = cleanVerses[0]
      const last = cleanVerses[cleanVerses.length - 1]
      const range = first.verse === last.verse ? String(first.verse) : `${first.verse}-${last.verse}`
      const key = `passage:${translation.id}:${first.book}:${first.chapter}:${range}`

      setBookmarks((prev) => {
        const nextBookmark = {
          key,
          type: 'passage',
          scope: scope || 'shown',
          translationId: translation.id,
          translationName: translation.name,
          hasStrongs: !!translation.hasStrongs,
          book: first.book,
          chapter: first.chapter,
          verse: first.verse,
          verseStart: first.verse,
          verseEnd: last.verse,
          text: cleanVerses.map((v) => `${v.verse}. ${v.text}`).join('\n'),
          verses: cleanVerses,
          addedAt: Date.now(),
        }

        if (prev.some((b) => b.key === key)) {
          return prev.map((b) =>
            b.key === key ? { ...nextBookmark, addedAt: b.addedAt } : b
          )
        }

        return [...prev, nextBookmark]
      })
    },
    [setBookmarks]
  )

  const handleRemoveBookmark = useCallback(
    (key) => setBookmarks((prev) => prev.filter((b) => b.key !== key)),
    [setBookmarks]
  )

  const handleOpenBookmark = useCallback((b) => {
    setActiveId(b.translationId)
    setBook(b.book)
    setChapter(Number(b.chapter))
    const start = b.verseStart ?? b.verse
    const end = b.verseEnd
    setVerseRangeInput(end && Number(end) !== Number(start) ? `${start}-${end}` : String(start))
    setSearchResults(null)
    setView('read')
  }, [])

  // ---- highlights -------------------------------------------------------------
  const handleSetHighlight = useCallback(
    (key, color) => {
      setHighlights((prev) => {
        if (!color) {
          const { [key]: _omit, ...rest } = prev
          return rest
        }
        return { ...prev, [key]: color }
      })
    },
    [setHighlights]
  )

  // ---- daily verse --------------------------------------------------------
  const dailyVerse = useMemo(() => {
    if (!textData) return null
    return pickDailyVerse(textData.books, activeId)
  }, [textData, activeId])

  const handleDismissDailyVerse = useCallback(() => {
    setShowDailyVerse(false)
    setDailyVerseDismissedDate(todayStr)
  }, [todayStr, setDailyVerseDismissedDate])

  const handleOpenDailyVerse = useCallback(() => {
    if (!dailyVerse) return
    setBook(dailyVerse.book)
    setChapter(Number(dailyVerse.chapter))
    setVerseRangeInput(String(dailyVerse.verse))
    setShowDailyVerse(false)
    setDailyVerseDismissedDate(todayStr)
  }, [dailyVerse, todayStr, setDailyVerseDismissedDate])

  const refLabel = {
    text: formatReference(currentRef) || `${book} ${chapter}`,
    book,
    chapter,
  }

  return (
    <div className="app-shell">
      <SharedNav />
      <header className="reader-top">
        <div className="reader-topline">
          <h1 className="brand-mark">Open Bible Library</h1>
          <details className="reader-menu">
            <summary>Bible menu</summary>
        <nav className="top-nav" aria-label="Bible tools">
          <button className={view === 'read' ? 'active' : ''} onClick={(e) => { setView('read'); e.currentTarget.closest('details')?.removeAttribute('open') }}>
            Read
          </button>
          <button className={view === 'bookmarks' ? 'active' : ''} onClick={(e) => { setView('bookmarks'); e.currentTarget.closest('details')?.removeAttribute('open') }}>
            Bookmarks ({bookmarks.length})
          </button>
          <button className={view === 'catalog' ? 'active' : ''} onClick={(e) => { setView('catalog'); e.currentTarget.closest('details')?.removeAttribute('open') }}>
            All translations ({translations.length})
          </button>
          <button className={view === 'strongs' ? 'active' : ''} onClick={(e) => { setView('strongs'); e.currentTarget.closest('details')?.removeAttribute('open') }}>
            Strong's translations ({strongsTranslations.length})
          </button>
          <button className={view === 'concordance' ? 'active' : ''} onClick={(e) => { setView('concordance'); e.currentTarget.closest('details')?.removeAttribute('open') }}>
            Concordance
          </button>
        </nav>
          </details>
        </div>
        {view !== 'read' && <button className="top-nav-toggle reader-back" onClick={() => setView('read')}>← Back to reader</button>}
        {view === 'read' && <div className="reader-top-controls">
        <div className="reader-passage-controls">
          <label className="sidebar-label" htmlFor="ref-go">Go to a passage</label>
          <div className="ref-row">
            <input
              id="ref-go"
              className={`ref-input ${refError ? 'ref-input-error' : ''}`}
              placeholder="e.g. Genesis 1:1-9"
              value={refInput}
              onChange={(e) => {
                setRefInput(e.target.value)
                if (refError) setRefError(null)
              }}
              onKeyDown={(e) => e.key === 'Enter' && handleGoToReference()}
            />
            <button className="go-btn" onClick={handleGoToReference}>Go</button>
          </div>
          {refError && <div className="ref-error">{refError}</div>}
          <div className="passage-browse-row">
          <BookChapterPicker
            book={book}
            chapter={chapter}
            onChange={({ book: b, chapter: c }) => {
              setBook(b)
              setChapter(c)
              setVerseRangeInput('')
              setSearchResults(null)
            }}
          />
          <input
            className="search-box"
            aria-label="Verse or verse range (optional)"
            placeholder="Verse(s)"
            value={verseRangeInput}
            onChange={(e) => { setVerseRangeInput(e.target.value); setSearchResults(null) }}
          />
          </div>
        </div>
        <div className="reader-search-controls">
          <label className="reader-sr-only" htmlFor="kw-search">Search this translation</label>
          <div className="ref-row search-row">
            <input
              id="kw-search"
              className="ref-input"
              placeholder="Search words or phrases"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
            />
            <button className="go-btn" onClick={handleSearch}>Find</button>
            <button className="go-btn" onClick={handleRelatedSearch}>Related</button>
          </div>
        </div>
        </div>}
      </header>

      <main id="bible-passage" className={`main-pane${compareTranslation ? ' main-pane-wide' : ''}`}>
        {view === 'catalog' ? (
          <CatalogPage translations={sortedTranslations} onRead={handleSelectFromCatalog} />
        ) : view === 'strongs' ? (
          <CatalogPage
            translations={strongsTranslations}
            onRead={handleSelectFromCatalog}
            title="Strong's translations"
            description={
              <>
                {strongsTranslations.length} translations include Strong's numbers, so you
                can tap any tagged word while reading to see its underlying Hebrew or Greek
                definition. They're also listed in the full translation list above.
              </>
            }
          />
        ) : view === 'bookmarks' ? (
          <BookmarksPanel
            bookmarks={bookmarks}
            onOpen={handleOpenBookmark}
            onRemove={handleRemoveBookmark}
          />
        ) : view === 'concordance' ? (
          <ConcordancePage
            translations={sortedTranslations}
            onPick={handlePickConcordanceResult}
          />
        ) : searchResults ? (
          <SearchResults
            results={searchResults}
            query={searchInput}
            translationName={activeTranslation?.name}
            onPick={handlePickSearchResult}
              onLoadMore={handleLoadMoreSearchResults}
              searchMode={searchMode}
          />
        ) : (
          <>
            <ReadingPane
              translation={activeTranslation}
                textData={textData}
              refLabel={refLabel}
              verses={verses}
              loading={loading}
              settings={settings}
              bookmarkSet={bookmarkSet}
              highlights={highlights}
              onToggleBookmark={handleToggleBookmark}
                onSavePassageBookmark={handleSavePassageBookmark}
                onSetHighlight={handleSetHighlight}
              compareTranslation={compareTranslation}
              compareVerses={compareVerses}
              compareLoading={compareLoading}
              onNavigateToVerse={handleNavigateToVerse}
              onNextChapter={handleNextChapter}
              onPrevChapter={handlePrevChapter}
            />
          </>
        )}
      </main>

      {view === 'read' && (
        <section className="reader-options" aria-label="Reader options">
          <div className="reader-options-head">
            <h2>Reader options</h2>
            <button type="button" className="reader-back-link" onClick={returnToPassage}>↑ Back to passage</button>
          </div>
          <div className="reader-options-grid">
        <div className="reader-option">
          <label className="sidebar-label" htmlFor="reader-translation">Translation</label>
          <select id="reader-translation" className="picker" value={activeId || ''} onChange={(e) => {
            const id = e.target.value
            setActiveId(id)
            if (compareId === id) setCompareId('')
            setSearchResults(null)
            returnToPassage()
          }}>
            {!activeId && <option value="" disabled>Choose a translation</option>}
            {sortedTranslations.map((t) => <option key={t.id} value={t.id}>{t.name} ({t.language}){t.status !== STATUS.OPEN ? ' — text unavailable' : ''}</option>)}
          </select>
        </div>
        <div className="reader-option">
          <label className="sidebar-label" htmlFor="compare-select">
            Compare with (optional)
          </label>
          <select
            id="compare-select"
            className="picker"
            style={{ width: '100%' }}
            value={compareId}
            onChange={(e) => { setCompareId(e.target.value); setSearchResults(null); returnToPassage() }}
          >
            <option value="">- None -</option>
            {sortedTranslations
              .filter((t) => t.id !== activeId)
              .map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.language})
                </option>
              ))}
          </select>
        </div>
            <ReaderSettingsControl settings={settings} onChange={setSettings} />
        {history.length > 0 && (
          <div className="reader-option reader-history">
            <span className="sidebar-label">Recently read</span>
            <div className="history-list">
              {history.slice(0, 6).map((h) => (
                <button
                  key={`${h.translationId}-${h.book}-${h.chapter}-${h.visitedAt}`}
                  className="history-item"
                  onClick={() => {
                    setActiveId(h.translationId)
                    setBook(h.book)
                    setChapter(h.chapter)
                    setVerseRangeInput('')
                    setSearchResults(null)
                    setView('read')
                    returnToPassage()
                  }}
                >
                  {h.book} {h.chapter}
                </button>
              ))}
            </div>
          </div>
        )}
          </div>
          {showDailyVerse && dailyVerse && (
            <DailyVerse
              verse={dailyVerse}
              translationName={activeTranslation?.name}
              hasStrongs={!!activeTranslation?.hasStrongs}
              onDismiss={handleDismissDailyVerse}
              onOpen={handleOpenDailyVerse}
              onShare={setDailyVerseShare}
            />
          )}

        </section>
      )}

      {dailyVerseShare && (
        <ShareVerseModal
          verse={dailyVerseShare}
          translationName={activeTranslation?.name}
          onClose={() => setDailyVerseShare(null)}
        />
      )}
    </div>
  )
}









