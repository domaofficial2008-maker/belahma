export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        charcoal: '#141210',
        'charcoal-2': '#2E2721',
        ember: '#FF5A1F',
        brass: '#C9A227',
        smoke: '#A69B8C',
        bone: '#F3EBDD',
        coal: '#45403A'
      },
      fontFamily: {
        display: ['Cairo', 'system-ui', 'sans-serif'],
        body: ['IBM Plex Sans Arabic', 'Cairo', 'system-ui', 'sans-serif'],
        en: ['Inter', 'system-ui', 'sans-serif']
      }
    }
  },
  plugins: []
}
