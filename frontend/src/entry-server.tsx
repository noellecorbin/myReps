import { renderToString } from 'react-dom/server'
import { Provider } from 'react-redux'
import { ChakraProvider } from '@chakra-ui/react'
import { system } from './defineConfig'
import { store } from './store'
import App from './App'

export function render() {
  // render React components to a string
  return renderToString(
    <Provider store={store}>
      <ChakraProvider value={system}>
        <App />
      </ChakraProvider>
    </Provider>
  )
}
