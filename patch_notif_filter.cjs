const fs = require('fs');
let file = fs.readFileSync('src/App.tsx', 'utf8');

file = file.replace(
  `setNotifications((prev) => {
        if (nList.length > prev.length) {`,
  `setNotifications((prev) => {
        const now = Date.now();
        const validNList = nList.filter(n => new Date(n.createdAt).getTime() <= now);
        if (validNList.length > prev.length) {`
);

file = file.replace(
  `return JSON.stringify(prev) === JSON.stringify(nList) ? prev : nList;`,
  `return JSON.stringify(prev) === JSON.stringify(validNList) ? prev : validNList;`
);

// Apply it twice (once for loadData, once for fetchFastUpdates)
file = file.replace(
  `setNotifications((prev) => {
        if (nList.length > prev.length) {`,
  `setNotifications((prev) => {
        const now = Date.now();
        const validNList = nList.filter(n => new Date(n.createdAt).getTime() <= now);
        if (validNList.length > prev.length) {`
);

file = file.replace(
  `return JSON.stringify(prev) === JSON.stringify(nList) ? prev : nList;`,
  `return JSON.stringify(prev) === JSON.stringify(validNList) ? prev : validNList;`
);

fs.writeFileSync('src/App.tsx', file);
