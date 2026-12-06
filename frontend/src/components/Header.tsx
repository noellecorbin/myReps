import logo from '../assets/logo.jpg'

function Header() {
  return (
    <header className="site-header">
      <img src={logo} alt="MyReps" className="site-logo" />
    </header>
  )
}

export default Header
