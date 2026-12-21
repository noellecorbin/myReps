import { createSystem, defaultConfig, defineConfig } from '@chakra-ui/react'
import './theme.css'

const config = defineConfig({
  theme: {
    tokens: {
      colors: {
        primary: {
          DEFAULT: { value: '#0d47a1' },
          dark: { value: '#08306b' },
          light: { value: '#1976d2' },
          tint: { value: '#e8f0fe' },
        },
        secondary: {
          DEFAULT: { value: '#d62828' },
          dark: { value: '#b71c1c' },
          light: { value: '#ef5350' },
          tint: { value: '#fdecea' },
        },
        background: { value: "var(--color-background)"},
        surface: { value: "var(--color-surface)" },
        'surface-subtle': { value: '#edf1f7' },
        'text-primary': { value: '#101828' },
        'text-secondary': { value: '#475467' },
        'text-muted': { value: '#667085' },
        border: { value: '#d0d5dd' },
        'border-subtle': { value: '#e4e7ec' },
        success: {
          DEFAULT: { value: '#15803d' },
          tint: { value: '#dcfce7' },
        },
        warning: {
          DEFAULT: { value: '#b45309' },
          tint: { value: '#fef3c7' },
        },
        danger: {
          DEFAULT: { value: '#d62828' },
          tint: { value: '#fdecea' },
        },
        info: {
          DEFAULT: { value: '#0284c7' },
          tint: { value: '#e0f2fe' },
        },
      },
      fonts: {
        body: {
          value:
            'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Oxygen, Ubuntu, Cantarell, sans-serif',
        },
        mono: {
          value:
            'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
        },
      },
      fontSizes: {
        xs: { value: '0.75rem' },
        sm: { value: '0.875rem' },
        base: { value: '1rem' },
        lg: { value: '1.125rem' },
        xl: { value: '1.25rem' },
        '2xl': { value: '1.5rem' },
        '3xl': { value: '2rem' },
      },
      radii: {
        sm: { value: '0.25rem' },
        md: { value: '0.5rem' },
        lg: { value: '0.75rem' },
        full: { value: '9999px' },
      },
      spacing: {
        1: { value: '0.25rem' },
        2: { value: '0.5rem' },
        3: { value: '0.75rem' },
        4: { value: '1rem' },
        6: { value: '1.5rem' },
        8: { value: '2rem' },
        12: { value: '3rem' },
      },
      shadows: {
        sm: { value: '0 1px 2px rgba(8, 48, 107, 0.06)' },
        md: { value: '0 4px 12px rgba(8, 48, 107, 0.08)' },
        lg: { value: '0 12px 24px rgba(8, 48, 107, 0.12)' },
      },
    },
    recipes: {
      input: {
        variants: {
          variant: {
            outline: {
              bg: 'surface',
            },
          },
        },
      },
    },
  },
})

export const system = createSystem(defaultConfig, config)
