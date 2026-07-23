cat << 'CSS_EOF' >> src/index.css

@layer base {
  [data-theme^="light-"] {
    /* Override Tailwind's default zinc colors for light mode to maintain the "zinc" utility classes but display light colors */
    --color-zinc-950: #ffffff;
    --color-zinc-900: #f8fafc;
    --color-zinc-800: #e2e8f0;
    --color-zinc-700: #cbd5e1;
    --color-zinc-600: #94a3b8;
    --color-zinc-500: #64748b;
    --color-zinc-400: #475569;
    --color-zinc-300: #334155;
    --color-zinc-200: #1e293b;
    --color-zinc-100: #0f172a;
    --color-zinc-50: #020617;
    
    /* Also flip amber for warning/buttons */
    --color-amber-950: #fffbeb;
    --color-amber-900: #fef3c7;
    --color-amber-800: #fde68a;
    
    /* And rose for destructive */
    --color-rose-950: #fff1f2;
    --color-rose-900: #ffe4e6;
  }
}
CSS_EOF
