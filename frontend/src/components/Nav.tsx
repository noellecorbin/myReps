type Tab = 'congress' | 'executive' | 'sources'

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
        className={`tab${tab === 'executive' ? ' active' : ''}`}
        onClick={() => onTabChange('executive')}
      >
        Executive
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
