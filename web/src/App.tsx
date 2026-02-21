import { useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { api } from './api/client'
import Library from './pages/Library'
import ChapterList from './pages/ChapterList'
import Reader from './pages/Reader'
import Settings from './pages/Settings'

export default function App() {
  const [configured, setConfigured] = useState<boolean | null>(null)

  useEffect(() => {
    api.getConfig()
      .then(cfg => setConfigured(cfg.configured))
      .catch(() => setConfigured(false))
  }, [])

  if (configured === null) {
    return <div className="flex items-center justify-center h-screen bg-gray-950 text-gray-400">加载中...</div>
  }

  return (
    <BrowserRouter>
      <Routes>
        {/* 首次运行重定向到设置向导 */}
        <Route path="/" element={configured ? <Library /> : <Navigate to="/setup" replace />} />
        <Route path="/setup" element={<Settings isSetup />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/comic/:comicId" element={<ChapterList />} />
        <Route path="/comic/:comicId/chapter/:chapterIdx" element={<Reader />} />
      </Routes>
    </BrowserRouter>
  )
}
