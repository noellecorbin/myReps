import { useState } from 'react'
import Header from './components/Header'
import Nav from './components/Nav'
import ExecutivePage from './ExecutivePage'
import RepsPage from './RepsPage'
import SourcesPage from './SourcesPage'
import './App.css'

function App() {
  const [tab, setTab] = useState<'congress' | 'executive' | 'sources'>('congress')

  return (
    <main className="page">
      <Header />
      <Nav tab={tab} onTabChange={setTab} />
      {tab === 'executive' ? (
        <ExecutivePage />
      ) : tab === 'sources' ? (
        <SourcesPage />
      ) : (
        <RepsPage />
      )}
    </main>
  )
}

export default App
