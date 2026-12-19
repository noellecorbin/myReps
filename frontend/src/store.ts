import { configureStore, createSlice } from '@reduxjs/toolkit'
import type { PayloadAction } from '@reduxjs/toolkit'
import { useDispatch, useSelector } from 'react-redux'
import type { TypedUseSelectorHook } from 'react-redux'

export type Tab = 'congress' | 'elections' | 'executive' | 'demographics' | 'sources'

interface AppState {
  tab: Tab
  zip: string
}

const appSlice = createSlice({
  name: 'app',
  initialState: { tab: 'congress', zip: '' } as AppState,
  reducers: {
    setTab(state, action: PayloadAction<Tab>) {
      state.tab = action.payload
    },
    setZip(state, action: PayloadAction<string>) {
      state.zip = action.payload
    },
  },
})

export const { setTab, setZip } = appSlice.actions

export const store = configureStore({
  reducer: { app: appSlice.reducer },
})

export type RootState = ReturnType<typeof store.getState>
export type AppDispatch = typeof store.dispatch

export const useAppDispatch: () => AppDispatch = useDispatch
export const useAppSelector: TypedUseSelectorHook<RootState> = useSelector
