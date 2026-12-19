import Header from './components/Header'
import Nav from './components/Nav'
import Footer from './components/Footer'
import ExecutivePage from './ExecutivePage'
import DemographicsPage from './DemographicsPage'
import ElectionsPage from './ElectionsPage'
import RepsPage from './RepsPage'
import SourcesPage from './SourcesPage'
import { setTab, useAppDispatch, useAppSelector } from './store'
import './App.css'
import { isNil } from './utils'

function App() {
  const tab = useAppSelector((s) => s.app.tab)
  const dispatch = useAppDispatch()

  return (
    <main className="page">
      <Header />
      <Nav tab={tab} onTabChange={(t) => dispatch(setTab(t))} />
      {tab === 'elections' && (
          <ElectionsPage />
      )}
      {tab ===  'executive' && (
          <ExecutivePage />
      )}
      {tab ===  'sources' && (
          <SourcesPage />
      )}
      {tab === 'demographics' && (
          <DemographicsPage />
      )}
      {(tab === 'congress' || !isNil(tab)) && (
        <RepsPage />
      )}
      <Footer />
    </main>
  )
}

export default App
