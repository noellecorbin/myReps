import { StrictMode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { Provider } from 'react-redux'
import { ChakraProvider } from '@chakra-ui/react'
import { system } from './defineConfig'
import { store } from './store'
import './theme.css'
import './index.css'
import App from './App.tsx'

const el = document.getElementById('root')!
const app = (
  <StrictMode>
    <Provider store={store}>
      <ChakraProvider value={system}>
        <App />
      </ChakraProvider>
    </Provider>
  </StrictMode>
)

if (el.hasChildNodes()) {
  // attach dynamic behavior to the static HTML
  // from the server
  hydrateRoot(el, app)
} else {
  createRoot(el).render(app)
}
