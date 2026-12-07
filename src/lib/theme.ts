// Puts the saved theme (or the system's) on the page.
// Runs once at startup so every route, not only App, opens in the right theme.
export const applySavedTheme = () => {
  const savedTheme = localStorage.getItem('theme')
  const isDark = savedTheme
    ? savedTheme === 'dark'
    : window.matchMedia('(prefers-color-scheme: dark)').matches
  document.documentElement.classList.toggle('dark', isDark)
}
