import type { Config } from 'tailwindcss';

// Tailwind v4 reads sources automatically; this file documents the content roots.
const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}', './lib/**/*.{ts,tsx}'],
  theme: { extend: {} },
};

export default config;
