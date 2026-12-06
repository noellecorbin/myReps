type Tab = 'congress' | 'executive'

interface NavProps {
  tab: Tab
  onTabChange: (tab: Tab) => void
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
    </nav>
  )
}

export default Nav
