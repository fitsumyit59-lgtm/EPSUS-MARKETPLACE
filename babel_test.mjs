import fs from 'fs';
import { transformSync } from '@babel/core';
const content = fs.readFileSync('src/components/social/ClipsFeed.tsx', 'utf8');
try {
  transformSync(content, { filename: 'ClipsFeed.tsx', presets: ['@babel/preset-typescript', '@babel/preset-react'] });
  console.log("Success");
} catch (e) {
  console.error(e.message);
}
