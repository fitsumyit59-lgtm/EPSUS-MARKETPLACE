const fs = require('fs');
const path = require('path');

function replaceInFile(filePath) {
  let content = fs.readFileSync(filePath, 'utf8');
  let originalContent = content;

  content = content.replace(/emerald-600/g, 'accent-primary');
  content = content.replace(/emerald-500/g, 'accent-primary');
  content = content.replace(/emerald-400/g, 'accent-primary');
  content = content.replace(/emerald-300/g, 'accent-primary');
  content = content.replace(/emerald-900/g, 'accent-primary');
  content = content.replace(/shadow-emerald/g, 'shadow-accent');
  content = content.replace(/text-emerald/g, 'text-accent');
  content = content.replace(/bg-emerald/g, 'bg-accent');
  content = content.replace(/border-emerald/g, 'border-accent');
  content = content.replace(/from-emerald/g, 'from-accent');
  content = content.replace(/to-emerald/g, 'to-accent');
  content = content.replace(/via-emerald/g, 'via-accent');
  content = content.replace(/ring-emerald/g, 'ring-accent');
  
  // also fix space science looks (heavy gradients)
  content = content.replace(/bg-gradient-to-r from-accent-primary\/40 via-zinc-900 to-teal-900\/30/g, 'bg-zinc-900');
  content = content.replace(/bg-gradient-to-tr from-accent-primary\/20 to-teal-500\/10/g, 'bg-zinc-900');
  content = content.replace(/bg-gradient-to-b from-accent-primary\/20 to-transparent/g, 'bg-zinc-900');
  
  if (content !== originalContent) {
    fs.writeFileSync(filePath, content);
    console.log(`Updated ${filePath}`);
  }
}

function walkDir(dir) {
  const files = fs.readdirSync(dir);
  for (const file of files) {
    const fullPath = path.join(dir, file);
    if (fs.statSync(fullPath).isDirectory()) {
      if (file !== 'node_modules' && file !== 'dist') walkDir(fullPath);
    } else if (fullPath.endsWith('.tsx') || fullPath.endsWith('.ts')) {
      replaceInFile(fullPath);
    }
  }
}

walkDir('src');
