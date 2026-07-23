const fs = require('fs');
let code = fs.readFileSync('server.ts', 'utf8');

const rateEndpointOld = `app.post('/api/orders/:id/rate', requireAuth, (req, res) => {
  const order = db.orders.find((o) => o.id === req.params.id);
  if (!order) return res.status(404).json({ error: 'Order not found' });

  const { rating, reviewComment } = req.body;
  if (!rating || rating < 1 || rating > 5) {
    return res.status(400).json({ error: 'Rating must be a number between 1 and 5.' });
  }

  order.rating = Number(rating);
  order.reviewComment = reviewComment || '';
  order.feedbackApproved = false; // Pending Admin Approval
  order.updatedAt = new Date().toISOString();

  // Notify Admins to review and approve seller rating
  db.notifications.unshift({
    id: 'notif-admin-rate-' + Date.now(),
    userId: 'u-admin',
    title: \`⭐ New Customer Rating (\${order.rating}★) for Seller \${order.sellerName}\`,
    message: \`Buyer \${order.buyerName} submitted feedback on Order #\${order.id}. Review and approve in Admin Panel to calculate seller rating & rank recognition!\`,
    type: 'rank',
    read: false,
    createdAt: new Date().toISOString(),
  });

  // Notify Seller that feedback was submitted and pending Admin approval
  db.notifications.unshift({
    id: 'notif-seller-rate-' + Date.now(),
    userId: order.sellerId,
    title: 'Customer Feedback Submitted (Pending Admin Review) ⏳',
    message: \`Buyer \${order.buyerName} left a \${order.rating}★ review for Order #\${order.id}. EPSUS Admin will review and approve your rating & rank update soon.\`,
    type: 'rank',
    read: false,
    createdAt: new Date().toISOString(),
  });

  saveDatabase();
  res.json(order);
});`;

const rateEndpointNew = `app.post('/api/orders/:id/rate', requireAuth, (req, res) => {
  const order = db.orders.find((o) => o.id === req.params.id);
  if (!order) return res.status(404).json({ error: 'Order not found' });

  const { rating, reviewComment } = req.body;
  if (!rating || rating < 1 || rating > 5) {
    return res.status(400).json({ error: 'Rating must be a number between 1 and 5.' });
  }

  order.rating = Number(rating);
  order.reviewComment = reviewComment || '';
  order.feedbackApproved = true; // Auto-approved
  order.updatedAt = new Date().toISOString();

  // Auto-update seller rating
  const seller = db.users.find((u) => u.id === order.sellerId);
  if (seller) {
    seller.reviewsCount = (seller.reviewsCount || 0) + 1;
    const prevRating = seller.rating || 5.0;
    const currentTotal = prevRating * (seller.reviewsCount - 1);
    seller.rating = Number(((currentTotal + Number(order.rating)) / seller.reviewsCount).toFixed(1));
    seller.verified = true;
    const oldRank = seller.sellerRank;
    seller.sellerRank = recalculateSellerRank(seller);
    updateSellerProductsRank(seller.id, seller.sellerRank);
  }

  // Notify Seller
  db.notifications.unshift({
    id: 'notif-seller-rate-' + Date.now(),
    userId: order.sellerId,
    title: 'New Customer Feedback Received 🎉',
    message: \`Buyer \${order.buyerName} left a \${order.rating}★ review for Order #\${order.id}.\`,
    type: 'rank',
    read: false,
    createdAt: new Date().toISOString(),
  });

  saveDatabase();
  res.json(order);
});`;

if (code.includes('order.feedbackApproved = false; // Pending Admin Approval')) {
  code = code.replace(rateEndpointOld, rateEndpointNew);
}

fs.writeFileSync('server.ts', code);
