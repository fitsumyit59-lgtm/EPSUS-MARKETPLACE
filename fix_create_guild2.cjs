const fs = require('fs');
let code = fs.readFileSync('src/views/CommunityView.tsx', 'utf8');

const regex = /<div className="flex items-center justify-end gap-3 pt-3 border-t border-zinc-800">[\s\S]*?<\/button>\s*<\/div>\s*<\/form>\s*<\/div>\s*<\/div>\s*}\)\s*}\s*{\/\* REPORT CONTENT MODAL \*\//m;

const match = code.match(regex);
if (match) {
  console.log("Matched regex!");
  code = code.replace(regex, `</form>\n          </div>\n          </motion.div>\n        </motion.div>\n      )}\n      </AnimatePresence>\n\n      {/* REPORT CONTENT MODAL */`);
  fs.writeFileSync('src/views/CommunityView.tsx', code);
} else {
  console.log("Failed again");
}
