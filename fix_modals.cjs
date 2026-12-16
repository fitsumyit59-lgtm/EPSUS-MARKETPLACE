const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

function walk(dir) {
  let results = [];
  const list = fs.readdirSync(dir);
  list.forEach(file => {
    file = dir + '/' + file;
    const stat = fs.statSync(file);
    if (stat && stat.isDirectory()) {
      results = results.concat(walk(file));
    } else {
      if (file.endsWith('.tsx')) {
        results.push(file);
      }
    }
  });
  return results;
}

const files = walk('src');

files.forEach(file => {
  let content = fs.readFileSync(file, 'utf8');
  let original = content;

  // Replace bg-black with bg-black/60 backdrop-blur-sm inside fixed inset-0 classNames
  content = content.replace(/className="([^"]*fixed inset-0[^"]*)"/g, (match, classes) => {
    if (classes.includes('bg-black') && !classes.includes('bg-black/')) {
      const newClasses = classes.replace(/bg-black(\s*)/, 'bg-black/60 backdrop-blur-sm$1');
      return `className="${newClasses}"`;
    }
    return match;
  });

  // Also replace cases where absolute inset-0 is used as backdrop (like AuthModal)
  content = content.replace(/<div className="absolute inset-0 bg-zinc-950\s*" onClick={onClose} \/>/g, 
    `<div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />`);

  if (content !== original) {
    fs.writeFileSync(file, content);
    console.log(`Updated ${file}`);
  }
});
