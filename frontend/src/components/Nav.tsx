import type { Tab } from '../store'

interface NavProps {
  readonly tab: Tab
  readonly onTabChange: (tab: Tab) => void
}

function Nav({ tab, onTabChange }: NavProps) {
  return (
    <nav className="tabs">
      <button
        className={`tab${tab === 'congress' ? ' active' : ''}`}
        onClick={() => onTabChange('congress')}
      >
        Congress (federal)
      </button>
      <button
        className={`tab${tab === 'elections' ? ' active' : ''}`}
        onClick={() => onTabChange('elections')}
      >
        Elections
      </button>
      <button
        className={`tab${tab === 'executive' ? ' active' : ''}`}
        onClick={() => onTabChange('executive')}
      >
        Executive
      </button>
      <button
        className={`tab${tab === 'demographics' ? ' active' : ''}`}
        onClick={() => onTabChange('demographics')}
      >
        Demographics
      </button>
      <button
        className={`tab${tab === 'sources' ? ' active' : ''}`}
        onClick={() => onTabChange('sources')}
      >
        Sources
      </button>
    </nav>
  )
}

export default Nav
