const fs = require('fs');

let code = fs.readFileSync('src/views/AdminView.tsx', 'utf8');

// Fix API calls
code = code.replace(/api\.getAdminAnalytics\(\)/g, 'api.getAdminStats()');
code = code.replace(/api\.getAllOrders\(\)/g, 'api.getAdminOrders()');

// Fix Dashboard stats mapping
code = code.replace(
  /stats\?\.activeUsersToday \|\| 0/g,
  'stats?.totalUsers || 0'
);
code = code.replace(
  /stats\?\.revenueToday \|\| 0/g,
  'stats?.monthlyRevenueEtb || 0'
);
code = code.replace(
  /stats\?\.pendingVerifications \|\| 0/g,
  'stats?.pendingApprovalsCount || 0'
);

fs.writeFileSync('src/views/AdminView.tsx', code, 'utf8');
console.log('Fixed AdminView.tsx');
