import { useState } from 'react'
import Header from './components/Header'
import Nav from './components/Nav'
import Footer from './components/Footer'
import ExecutivePage from './ExecutivePage'
import DemographicsPage from './DemographicsPage'
import RepsPage from './RepsPage'
import SourcesPage from './SourcesPage'
import './App.css'
import { isNil } from './utils'

function App() {
  const [tab, setTab] = useState<'congress' | 'executive' | 'demographics' | 'sources'>('congress')

  return (
    <main className="page">
      <Header />
      <Nav tab={tab} onTabChange={setTab} />
      {tab ===  'executive' && (
          <ExecutivePage />
      )}
      {tab ===  'sources' && (
          <SourcesPage />
      )}
      {tab === 'demographics' && (
          <DemographicsPage />
      )}
      {(tab === 'congress'  || isNil(tab)) && (
          <RepsPage />
      )}
      <Footer />
    </main>
  )
}

export default App
