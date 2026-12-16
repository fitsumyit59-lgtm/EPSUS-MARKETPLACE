const fs = require('fs');
let code = fs.readFileSync('src/views/CommunityView.tsx', 'utf8');

const t = `<img src={postPhotoUrl} alt="Preview" className="max-h-full object-contain" />`;
const r = `<img src={postPhotoUrl} alt="Preview" className="w-full h-full object-cover" />`;

const tVideo = `<video src={postPhotoUrl} className="max-h-full object-contain" controls />`;
const rVideo = `<video src={postPhotoUrl} className="w-full h-full object-cover" controls />`;

if (code.includes(t)) {
  code = code.replace(t, r);
}
if (code.includes(tVideo)) {
  code = code.replace(tVideo, rVideo);
}

fs.writeFileSync('src/views/CommunityView.tsx', code);
console.log("Success");
