/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        'mrit': {
          'primary': '#2563eb', // Azul médio vibrante para ícones e acentos
          'dark': '#1e3a8a', // Azul escuro para títulos e logo
          'light': '#f0f7ff', // Azul muito claro/off-white para fundo
          'border': '#93c5fd', // Azul claro para bordas
          'text': '#64748b', // Cinza claro para texto descritivo
        }
      },
    },
  },
  plugins: [],
}
