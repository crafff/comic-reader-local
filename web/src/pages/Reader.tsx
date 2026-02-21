import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { api } from '../api/client'
import type { Chapter } from '../types'

type ReadMode = 'scroll' | 'page'

export default function Reader() {
  const { comicId, chapterIdx } = useParams<{ comicId: string; chapterIdx: string }>()
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()

  const id = decodeURIComponent(comicId!)
  const chIdx = parseInt(chapterIdx!, 10)
  const initialPage = parseInt(searchParams.get('page') ?? '0', 10)

  const [chapter, setChapter] = useState<Chapter | null>(null)
  const [loading, setLoading] = useState(true)
  const [mode, setMode] = useState<ReadMode>('scroll')
  const [currentPage, setCurrentPage] = useState(initialPage)
  const [showUI, setShowUI] = useState(true)
  const [totalChapters, setTotalChapters] = useState(0)

  const containerRef = useRef<HTMLDivElement>(null)
  const pageRefs = useRef<(HTMLImageElement | null)[]>([])
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const uiTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  // 加载章节
  useEffect(() => {
    setLoading(true)
    setChapter(null)
    Promise.all([
      api.getChapter(id, chIdx),
      api.getComic(id),
    ]).then(([ch, comic]) => {
      setChapter(ch)
      setTotalChapters(comic.chapterCount)
      // 滚动模式下跳到初始页
      if (mode === 'scroll') {
        setTimeout(() => {
          pageRefs.current[initialPage]?.scrollIntoView({ behavior: 'instant' })
        }, 100)
      } else {
        setCurrentPage(initialPage)
      }
    }).finally(() => setLoading(false))
  }, [id, chIdx])

  // 保存进度（防抖 1.5s）
  const saveProgress = useCallback((pageIdx: number) => {
    if (saveTimer.current) clearTimeout(saveTimer.current)
    saveTimer.current = setTimeout(() => {
      api.saveProgress({ comicId: id, chapterIdx: chIdx, pageIdx })
    }, 1500)
  }, [id, chIdx])

  // 滚动模式：IntersectionObserver 追踪当前页
  useEffect(() => {
    if (mode !== 'scroll' || !chapter) return
    const observer = new IntersectionObserver(
      entries => {
        entries.forEach(e => {
          if (e.isIntersecting) {
            const idx = parseInt((e.target as HTMLElement).dataset.index ?? '0', 10)
            setCurrentPage(idx)
            setSearchParams({ page: String(idx) }, { replace: true })
            saveProgress(idx)
          }
        })
      },
      { threshold: 0.5 }
    )
    pageRefs.current.forEach(el => el && observer.observe(el))
    return () => observer.disconnect()
  }, [mode, chapter, saveProgress])

  // 翻页模式：监听键盘
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (!chapter) return
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') goNextPage()
      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') goPrevPage()
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [chapter, currentPage, chIdx])

  const goNextPage = () => {
    if (!chapter) return
    if (currentPage < chapter.pages!.length - 1) {
      const next = currentPage + 1
      setCurrentPage(next)
      setSearchParams({ page: String(next) }, { replace: true })
      saveProgress(next)
    } else {
      goNextChapter()
    }
  }

  const goPrevPage = () => {
    if (!chapter) return
    if (currentPage > 0) {
      const prev = currentPage - 1
      setCurrentPage(prev)
      setSearchParams({ page: String(prev) }, { replace: true })
      saveProgress(prev)
    } else {
      goPrevChapter()
    }
  }

  const goNextChapter = () => {
    if (chIdx < totalChapters - 1)
      navigate(`/comic/${comicId}/chapter/${chIdx + 1}?page=0`)
  }

  const goPrevChapter = () => {
    if (chIdx > 0)
      navigate(`/comic/${comicId}/chapter/${chIdx - 1}?page=0`)
  }

  // 自动隐藏 UI
  const handleMouseMove = () => {
    setShowUI(true)
    if (uiTimer.current) clearTimeout(uiTimer.current)
    uiTimer.current = setTimeout(() => setShowUI(false), 3000)
  }

  if (loading) {
    return <div className="flex items-center justify-center h-screen bg-gray-950 text-gray-400">加载中...</div>
  }
  if (!chapter) {
    return <div className="flex items-center justify-center h-screen bg-gray-950 text-red-400">章节未找到</div>
  }

  const pages = chapter.pages ?? []

  return (
    <div
      className="min-h-screen bg-black relative"
      onMouseMove={handleMouseMove}
    >
      {/* 顶部 UI */}
      <header
        className={`fixed top-0 left-0 right-0 z-20 bg-gradient-to-b from-black/80 to-transparent px-4 py-3
          flex items-center gap-3 transition-opacity duration-300 ${showUI ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
      >
        <button
          onClick={() => navigate(`/comic/${comicId}`)}
          className="text-gray-300 hover:text-white transition-colors text-sm"
        >
          ← 返回
        </button>
        <span className="flex-1 text-white text-sm font-medium truncate">
          {id} · {chapter.name}
        </span>
        <span className="text-gray-400 text-xs">
          {currentPage + 1} / {pages.length}
        </span>
        <button
          onClick={() => setMode(m => m === 'scroll' ? 'page' : 'scroll')}
          className="bg-gray-700 hover:bg-gray-600 text-white text-xs px-2 py-1 rounded transition-colors"
        >
          {mode === 'scroll' ? '翻页模式' : '滚动模式'}
        </button>
      </header>

      {/* 底部 章节导航 */}
      <footer
        className={`fixed bottom-0 left-0 right-0 z-20 bg-gradient-to-t from-black/80 to-transparent
          px-4 py-3 flex items-center justify-between transition-opacity duration-300
          ${showUI ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
      >
        <button
          onClick={goPrevChapter} disabled={chIdx <= 0}
          className="bg-gray-700/80 hover:bg-gray-600 disabled:opacity-30 text-white text-sm px-3 py-1.5 rounded transition-colors"
        >
          ← 上一章
        </button>
        <div className="flex items-center gap-1">
          {/* 进度点（最多显示20个） */}
          {pages.length <= 20 && pages.map((_, i) => (
            <button
              key={i}
              onClick={() => {
                setCurrentPage(i)
                if (mode === 'scroll') pageRefs.current[i]?.scrollIntoView({ behavior: 'smooth' })
                saveProgress(i)
              }}
              className={`w-1.5 h-1.5 rounded-full transition-all ${i === currentPage ? 'bg-white w-3' : 'bg-gray-500 hover:bg-gray-300'}`}
            />
          ))}
        </div>
        <button
          onClick={goNextChapter} disabled={chIdx >= totalChapters - 1}
          className="bg-gray-700/80 hover:bg-gray-600 disabled:opacity-30 text-white text-sm px-3 py-1.5 rounded transition-colors"
        >
          下一章 →
        </button>
      </footer>

      {/* ---- 滚动模式 ---- */}
      {mode === 'scroll' && (
        <div ref={containerRef} className="reader-scroll">
          <div className="max-w-3xl mx-auto">
            {pages.map((page, i) => (
              <img
                key={page.filename}
                ref={el => (pageRefs.current[i] = el)}
                data-index={i}
                src={api.imageUrl(id, chapter.name, page.filename)}
                alt={`第 ${i + 1} 页`}
                loading="lazy"
                className="w-full block"
              />
            ))}
            {/* 章节末尾操作 */}
            <div className="flex flex-col items-center gap-3 py-12 text-gray-400">
              <p>— 本章结束 —</p>
              {chIdx < totalChapters - 1 && (
                <button
                  onClick={goNextChapter}
                  className="bg-blue-600 hover:bg-blue-500 text-white px-6 py-2 rounded-lg transition-colors"
                >
                  下一章 →
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ---- 翻页模式 ---- */}
      {mode === 'page' && (
        <div
          className="flex items-center justify-center min-h-screen cursor-pointer select-none"
          onClick={e => {
            const x = e.clientX / window.innerWidth
            x > 0.4 ? goNextPage() : goPrevPage()
          }}
        >
          {pages[currentPage] && (
            <img
              src={api.imageUrl(id, chapter.name, pages[currentPage].filename)}
              alt={`第 ${currentPage + 1} 页`}
              className="max-h-screen max-w-full object-contain"
            />
          )}
          {/* 翻页热区提示 */}
          <div className="absolute left-0 top-0 w-2/5 h-full opacity-0" />
          <div className="absolute right-0 top-0 w-3/5 h-full opacity-0" />
        </div>
      )}
    </div>
  )
}
