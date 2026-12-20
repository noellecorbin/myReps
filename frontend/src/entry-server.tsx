import { renderToString } from 'react-dom/server'
import { Provider } from 'react-redux'
import { store } from './store'
import App from './App'

export function render() {
  return renderToString(
    <Provider store={store}>
      <App />
    </Provider>
  )
}
