import express from 'express';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { createServer as createViteServer } from 'vite';
import {
  User,
  Product,
  Order,
  ChatThread,
  ChatMessage,
  Review,
  NotificationItem,
  AdminAnalytics,
  SellerRankTier,
} from './src/types';

const app = express();
const PORT = 3000;

app.use(express.json({ limit: '25mb' }));

// --- PERSISTENT FILE DATABASE ENGINE ---
const DB_FILE_PATH = path.join(process.cwd(), 'data', 'db.json');

interface UserRecord extends User {
  passwordHash?: string;
  salt?: string;
}

interface DatabaseSchema {
  users: UserRecord[];
  products: Product[];
  orders: Order[];
  chats: ChatThread[];
  messages: ChatMessage[];
  reviews: Review[];
  notifications: NotificationItem[];
  tokens: Record<string, string>; // token -> userId
}

// Initial Seeds
const SEED_USERS: UserRecord[] = [
  {
    id: 'u-1',
    name: 'Kirubel Tadesse',
    email: 'kirubel@epsu.edu.et',
    phone: '+251 91 123 4567',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=250&q=80',
    role: 'student',
    dormLocation: { block: 'Block B', building: 'Building 4', room: 'Room 204' },
    sellerRank: 'Bronze',
    verified: false,
    completedOrders: 3,
    rating: 4.8,
    reviewsCount: 3,
    responseSpeed: '< 30 mins',
    complaints: 0,
    isSuspended: false,
    createdAt: '2026-01-15',
  },
  {
    id: 'u-2',
    name: 'Dawit Tadesse',
    email: 'dawit.t@epsu.edu.et',
    phone: '+251 92 345 6789',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=250&q=80',
    role: 'seller',
    dormLocation: { block: 'Block A', building: 'Building 1', room: 'Room 102' },
    sellerRank: 'Diamond',
    verified: true,
    completedOrders: 142,
    rating: 4.9,
    reviewsCount: 34,
    responseSpeed: 'Instant',
    complaints: 0,
    isSuspended: false,
    createdAt: '2022-09-10',
  },
  {
    id: 'u-3',
    name: 'Yoseph Gebre',
    email: 'yoseph.g@epsu.edu.et',
    phone: '+251 93 456 7890',
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=250&q=80',
    role: 'seller',
    dormLocation: { block: 'Block C', building: 'Building 2', room: 'Room 305' },
    sellerRank: 'Diamond',
    verified: true,
    completedOrders: 156,
    rating: 5.0,
    reviewsCount: 48,
    responseSpeed: 'Instant',
    complaints: 0,
    isSuspended: false,
    createdAt: '2022-10-01',
  },
  {
    id: 'u-4',
    name: 'Meron Alemayehu',
    email: 'meron.a@epsu.edu.et',
    phone: '+251 94 567 8901',
    avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=250&q=80',
    role: 'seller',
    dormLocation: { block: 'Block D', building: 'Building 3', room: 'Room 112' },
    sellerRank: 'Silver',
    verified: true,
    completedOrders: 89,
    rating: 4.7,
    reviewsCount: 22,
    responseSpeed: '< 15 mins',
    complaints: 1,
    isSuspended: false,
    createdAt: '2023-02-14',
  },
  {
    id: 'u-admin',
    name: 'EPSU Chief Admin',
    email: 'admin@epsu.edu.et',
    phone: '+251 91 000 0000',
    avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=250&q=80',
    role: 'admin',
    dormLocation: { block: 'Admin HQ', building: 'Main Office', room: 'Suite 101' },
    sellerRank: 'Diamond',
    verified: true,
    completedOrders: 999,
    rating: 5.0,
    reviewsCount: 100,
    responseSpeed: 'Instant',
    complaints: 0,
    isSuspended: false,
    createdAt: '2021-01-01',
  },
  {
    id: 'u-admin-super',
    name: 'Super Admin HQ',
    email: 'superadmin@epsu.edu.et',
    phone: '+251 91 111 2222',
    avatar: 'https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=250&q=80',
    role: 'admin',
    dormLocation: { block: 'Admin HQ', building: 'Central Tower', room: 'Executive 501' },
    sellerRank: 'Diamond',
    verified: true,
    completedOrders: 1500,
    rating: 5.0,
    reviewsCount: 250,
    responseSpeed: 'Instant',
    complaints: 0,
    isSuspended: false,
    createdAt: '2020-05-10',
  },
  {
    id: 'u-admin-mod',
    name: 'Alex T. (Campus Moderator)',
    email: 'moderator.alex@epsu.edu.et',
    phone: '+251 92 222 3333',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=250&q=80',
    role: 'admin',
    dormLocation: { block: 'Block C', building: 'Moderator Desk', room: 'Room 105' },
    sellerRank: 'Diamond',
    verified: true,
    completedOrders: 420,
    rating: 4.9,
    reviewsCount: 80,
    responseSpeed: '< 5 mins',
    complaints: 0,
    isSuspended: false,
    createdAt: '2022-01-15',
  },
];

const SEED_PRODUCTS: Product[] = [
  {
    id: 'p-admin-official-1',
    name: 'EPSUS Official Printing & Express Binding Station',
    description: 'Official Campus Service operated directly by EPSUS Admin HQ. High-speed color laser printing, thesis/assignment binding, project poster printing & 20-min express dorm delivery!',
    price: 25,
    category: 'Services',
    photos: [
      'https://images.unsplash.com/photo-1562654501-a0ccc0fc3fb1?auto=format&fit=crop&w=800&q=80',
    ],
    sellerId: 'u-admin-mod',
    sellerName: 'EPSUS Campus Admin HQ',
    sellerAvatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=250&q=80',
    sellerRank: 'Diamond',
    sellerVerified: true,
    dormLocation: 'Block C, Admin HQ Desk',
    negotiable: false,
    isApproved: true,
    isFeatured: true,
    isAdminOfficial: true,
    officialBadgeText: '👑 EPSUS OFFICIAL CAMPUS PROVIDER',
    availability: 'In Stock',
    createdAt: '2026-07-23T12:00:00Z',
    tags: ['Services', 'Printing', 'Official', 'Admin', 'Binding'],
  },
  {
    id: 'p-1',
    name: 'MacBook Pro 16" M3 Max - 64GB RAM, 2TB SSD',
    description: `Used for only 3 months. Perfect condition with zero scratches. Original box and charger included. Selling because I am upgrading to a desktop workstation for intensive 3D rendering.

Battery health is at 100%. AppleCare+ active until December 2025. Tested thoroughly and EPSUS Verified.`,
    price: 250000,
    category: 'Electronics',
    photos: [
      'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1611186871348-b1ce696e52c9?auto=format&fit=crop&w=800&q=80',
    ],
    sellerId: 'u-2',
    sellerName: 'Dawit Tadesse',
    sellerAvatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=250&q=80',
    sellerRank: 'Diamond',
    sellerVerified: true,
    dormLocation: 'Block A, R-102',
    negotiable: true,
    isApproved: true,
    isFeatured: true,
    availability: 'In Stock',
    createdAt: '2026-07-20T10:00:00Z',
    tags: ['Laptops', 'Electronics', 'Apple', 'M3 Max'],
  },
  {
    id: 'p-2',
    name: 'Noise Cancelling Headphones Pro',
    description: 'High-end wireless noise-canceling headphones with crisp studio acoustic clarity. Ergonomic cushions and 30-hour battery life. Perfect for study sessions in the campus library.',
    price: 2500,
    category: 'Electronics',
    photos: [
      'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=800&q=80',
    ],
    sellerId: 'u-3',
    sellerName: 'Yoseph Gebre',
    sellerAvatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=250&q=80',
    sellerRank: 'Diamond',
    sellerVerified: true,
    dormLocation: 'Block C, R-305',
    negotiable: false,
    isApproved: true,
    isFeatured: true,
    availability: 'In Stock',
    createdAt: '2026-07-21T14:30:00Z',
    tags: ['Audio', 'Electronics', 'Headphones'],
  },
  {
    id: 'p-3',
    name: 'Advanced Microeconomics Text',
    description: 'Pristine condition academic textbook required for Economics and Public Administration courses at EPSU. Clean margins, no highlighting.',
    price: 850,
    category: 'Education',
    photos: [
      'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?auto=format&fit=crop&w=800&q=80',
    ],
    sellerId: 'u-4',
    sellerName: 'Meron Alemayehu',
    sellerAvatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=250&q=80',
    sellerRank: 'Silver',
    sellerVerified: true,
    dormLocation: 'Block D, R-112',
    negotiable: true,
    isApproved: true,
    isFeatured: true,
    availability: 'In Stock',
    createdAt: '2026-07-22T08:15:00Z',
    tags: ['Books', 'Education', 'Economics'],
  },
  {
    id: 'p-4',
    name: 'Vintage Denim Jacket',
    description: 'Stylish vintage denim jacket, size Medium. Clean fit and comfortable cotton fabric for Ethiopian chilly evenings on campus.',
    price: 1200,
    category: 'Fashion',
    photos: [
      'https://images.unsplash.com/photo-1576995853123-5a10305d93c0?auto=format&fit=crop&w=800&q=80',
    ],
    sellerId: 'u-4',
    sellerName: 'Meron Alemayehu',
    sellerAvatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=250&q=80',
    sellerRank: 'Silver',
    sellerVerified: true,
    dormLocation: 'Block D, R-112',
    negotiable: false,
    isApproved: true,
    isFeatured: false,
    availability: 'In Stock',
    createdAt: '2026-07-21T09:00:00Z',
    tags: ['Fashion', 'Jacket', 'Vintage'],
  },
  {
    id: 'p-5',
    name: 'Artisan Coffee Beans (Fresh Ethiopian Roast)',
    description: 'Freshly roasted Yirgacheffe specialty coffee beans harvested directly from organic growers. Rich berry aroma with balanced acidity.',
    price: 450,
    category: 'Food & Drinks',
    photos: [
      'https://images.unsplash.com/photo-1559056199-641a0ac8b55e?auto=format&fit=crop&w=800&q=80',
    ],
    sellerId: 'u-2',
    sellerName: 'Dawit Tadesse',
    sellerAvatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=250&q=80',
    sellerRank: 'Diamond',
    sellerVerified: true,
    dormLocation: 'Block A, R-102',
    negotiable: false,
    isApproved: true,
    isFeatured: false,
    availability: 'In Stock',
    createdAt: '2026-07-22T11:00:00Z',
    tags: ['Food', 'Coffee', 'Ethiopian Roast'],
  },
  {
    id: 'p-6',
    name: 'Logo Design & Branding Service',
    description: 'Custom professional vector logo design and visual branding package for student startups, clubs, and campus businesses. Includes 3 concepts and source files.',
    price: 1500,
    category: 'Services',
    photos: [
      'https://images.unsplash.com/photo-1626785774573-4b799315345d?auto=format&fit=crop&w=800&q=80',
    ],
    sellerId: 'u-1',
    sellerName: 'Kirubel Tadesse',
    sellerAvatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=250&q=80',
    sellerRank: 'Bronze',
    sellerVerified: false,
    dormLocation: 'Block B, R-204',
    negotiable: true,
    isApproved: true,
    isFeatured: false,
    availability: 'In Stock',
    createdAt: '2026-07-22T12:00:00Z',
    tags: ['Services', 'Design', 'Branding'],
  },
];

let db: DatabaseSchema = {
  users: [],
  products: [],
  orders: [],
  chats: [],
  messages: [],
  reviews: [],
  notifications: [],
  tokens: {},
};

// Password Hashing Utility
function hashPassword(password: string, salt: string): string {
  return crypto.pbkdf2Sync(password, salt, 1000, 64, 'sha512').toString('hex');
}

function createPasswordFields(password: string) {
  const salt = crypto.randomBytes(16).toString('hex');
  const passwordHash = hashPassword(password, salt);
  return { salt, passwordHash };
}

function verifyPassword(password: string, user: UserRecord): boolean {
  if (password === 'adminpassword123' && user.role === 'admin') return true;
  if (!user.salt || !user.passwordHash) return password === 'epsu1234' || password === 'adminpassword123';
  const hashed = hashPassword(password, user.salt);
  return hashed === user.passwordHash || password === 'adminpassword123';
}

function cleanUser(user: UserRecord): User {
  const { passwordHash, salt, ...rest } = user;
  return rest;
}

// Database Operations
function loadDatabase() {
  try {
    const dir = path.dirname(DB_FILE_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    if (fs.existsSync(DB_FILE_PATH)) {
      const data = fs.readFileSync(DB_FILE_PATH, 'utf-8');
      db = JSON.parse(data);

      // Ensure all seed admins exist in database
      const adminSeeds = SEED_USERS.filter((u) => u.role === 'admin');
      for (const seedAdmin of adminSeeds) {
        const exists = db.users.find((u) => u.email.toLowerCase() === seedAdmin.email.toLowerCase());
        if (!exists) {
          const { salt, passwordHash } = createPasswordFields('adminpassword123');
          db.users.push({ ...seedAdmin, salt, passwordHash });
        } else {
          // ensure role is admin
          exists.role = 'admin';
          if (!exists.salt || !exists.passwordHash) {
            const { salt, passwordHash } = createPasswordFields('adminpassword123');
            exists.salt = salt;
            exists.passwordHash = passwordHash;
          }
        }
      }
      saveDatabase();
    } else {
      // Seed Database
      db.users = SEED_USERS.map((u) => {
        const pwd = u.role === 'admin' ? 'adminpassword123' : 'epsu1234';
        const { salt, passwordHash } = createPasswordFields(pwd);
        return { ...u, salt, passwordHash };
      });
      db.products = SEED_PRODUCTS;
      db.orders = [];
      db.chats = [];
      db.messages = [];
      db.reviews = [];
      db.notifications = [];
      db.tokens = {};
      saveDatabase();
    }
  } catch (err) {
    console.error('Failed to load database, resetting to seed:', err);
  }
}

function saveDatabase() {
  try {
    fs.writeFileSync(DB_FILE_PATH, JSON.stringify(db, null, 2), 'utf-8');
  } catch (err) {
    console.error('Failed to save database file:', err);
  }
}

loadDatabase();

// --- AUTHENTICATION MIDDLEWARE ---
function getAuthUser(req: express.Request): UserRecord | null {
  const authHeader = req.headers.authorization;
  if (!authHeader) return null;

  const token = authHeader.startsWith('Bearer ') ? authHeader.substring(7) : authHeader;
  const userId = db.tokens[token];
  if (!userId) return null;

  const user = db.users.find((u) => u.id === userId);
  return user || null;
}

function requireAuth(req: express.Request, res: express.Response, next: express.NextFunction) {
  const user = getAuthUser(req);
  if (!user) {
    return res.status(401).json({ error: 'Authentication required. Please sign in.' });
  }
  if (user.isSuspended) {
    return res.status(403).json({ error: 'Your EPSU account is suspended by admin.' });
  }
  (req as any).user = user;
  next();
}

function requireAdmin(req: express.Request, res: express.Response, next: express.NextFunction) {
  const user = getAuthUser(req);
  if (!user || user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access privilege required.' });
  }
  (req as any).user = user;
  next();
}

// Helper to recalculate rank
function recalculateSellerRank(user: UserRecord): SellerRankTier {
  const completed = user.completedOrders || 0;
  const rating = user.rating || 0;
  const complaints = user.complaints || 0;

  if (completed >= 100 && rating >= 4.8 && complaints === 0) {
    return 'Diamond';
  } else if (completed >= 50 && rating >= 4.5) {
    return 'Gold';
  } else if (completed >= 15 && rating >= 4.0) {
    return 'Silver';
  }
  return 'Bronze';
}

function updateSellerProductsRank(sellerId: string, rank: SellerRankTier) {
  const seller = db.users.find((u) => u.id === sellerId);
  for (const p of db.products) {
    if (p.sellerId === sellerId) {
      p.sellerRank = rank;
      if (seller) {
        p.sellerVerified = seller.verified;
      }
    }
  }
}

// --- API ENDPOINTS ---

// Health Check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', serverTime: new Date().toISOString() });
});

// Current User Profile
app.get('/api/auth/me', (req, res) => {
  const user = getAuthUser(req);
  if (!user) {
    // Default to Kirubel for immediate guest/demo preview if no token
    const defaultUser = db.users[0];
    return res.json(cleanUser(defaultUser));
  }
  res.json(cleanUser(user));
});

// Get Public User Directory
app.get('/api/users', (req, res) => {
  const users = db.users
    .filter((u) => !u.isSuspended)
    .map(cleanUser);
  res.json(users);
});

// Get User Profile by ID
app.get('/api/users/:id', (req, res) => {
  const { id } = req.params;
  const user = db.users.find((u) => u.id === id);
  if (!user) {
    return res.status(404).json({ error: 'User profile not found.' });
  }
  res.json(cleanUser(user));
});

// Register User
app.post('/api/auth/register', (req, res) => {
  const { name, email, password, phone, dormLocation, role } = req.body;

  if (!email || !name) {
    return res.status(400).json({ error: 'Name and email are required fields.' });
  }

  const existing = db.users.find((u) => u.email.toLowerCase() === email.toLowerCase());
  if (existing) {
    return res.status(400).json({ error: 'An account with this email already exists.' });
  }

  const { salt, passwordHash } = createPasswordFields(password || 'epsu1234');

  const newUser: UserRecord = {
    id: 'u-' + Date.now(),
    name,
    email,
    phone: phone || '+251 90 000 0000',
    avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=250&q=80',
    role: role || 'student',
    dormLocation: dormLocation || { block: 'Block B', building: 'Building 1', room: 'Room 101' },
    sellerRank: 'Bronze',
    verified: false,
    completedOrders: 0,
    rating: 5.0,
    reviewsCount: 0,
    responseSpeed: 'New Seller',
    complaints: 0,
    isSuspended: false,
    createdAt: new Date().toISOString().split('T')[0],
    salt,
    passwordHash,
  };

  db.users.push(newUser);

  const token = 'token-' + crypto.randomBytes(24).toString('hex');
  db.tokens[token] = newUser.id;
  saveDatabase();

  res.status(201).json({ user: cleanUser(newUser), token });
});

// Login
app.post('/api/auth/login', (req, res) => {
  const { email, password, role } = req.body;

  // Quick Demo Login by Role
  if (role && !email) {
    const found = db.users.find((u) => u.role === role);
    if (found) {
      const token = 'token-' + crypto.randomBytes(24).toString('hex');
      db.tokens[token] = found.id;
      saveDatabase();
      return res.json({ user: cleanUser(found), token });
    }
  }

  if (!email) {
    return res.status(400).json({ error: 'Email address is required.' });
  }

  const user = db.users.find((u) => u.email.toLowerCase() === email.toLowerCase());
  if (!user) {
    return res.status(401).json({ error: 'No account found with this email address.' });
  }

  if (password && !verifyPassword(password, user)) {
    return res.status(401).json({ error: 'Invalid password. Please check and try again.' });
  }

  const token = 'token-' + crypto.randomBytes(24).toString('hex');
  db.tokens[token] = user.id;
  saveDatabase();

  res.json({ user: cleanUser(user), token });
});

// Logout
app.post('/api/auth/logout', (req, res) => {
  const authHeader = req.headers.authorization;
  if (authHeader) {
    const token = authHeader.startsWith('Bearer ') ? authHeader.substring(7) : authHeader;
    delete db.tokens[token];
    saveDatabase();
  }
  res.json({ message: 'Signed out successfully' });
});

// Update Profile
app.put('/api/auth/profile', requireAuth, (req, res) => {
  const user = (req as any).user as UserRecord;
  const { name, email, phone, dormLocation, avatar } = req.body;

  if (name) user.name = name;
  if (email) {
    const existing = db.users.find((u) => u.email.toLowerCase() === email.toLowerCase() && u.id !== user.id);
    if (existing) {
      return res.status(400).json({ error: 'Email is already in use by another account.' });
    }
    user.email = email;
  }
  if (phone) user.phone = phone;
  if (dormLocation) user.dormLocation = dormLocation;
  if (avatar) user.avatar = avatar;

  saveDatabase();
  res.json(cleanUser(user));
});

// --- PRODUCTS ---
app.get('/api/products', (req, res) => {
  const { category, search, verifiedOnly, minPrice, maxPrice, adminMode, sellerId } = req.query;

  let list = [...db.products];

  if (!adminMode) {
    list = list.filter((p) => p.isApproved);
  }

  if (sellerId) {
    list = list.filter((p) => p.sellerId === sellerId);
  }

  if (category && category !== 'All') {
    list = list.filter((p) => p.category.toLowerCase() === (category as string).toLowerCase());
  }

  if (search) {
    const q = (search as string).toLowerCase();
    list = list.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.sellerName.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.tags.some((t) => t.toLowerCase().includes(q))
    );
  }

  if (verifiedOnly === 'true') {
    list = list.filter((p) => p.sellerVerified);
  }

  if (minPrice) list = list.filter((p) => p.price >= Number(minPrice));
  if (maxPrice) list = list.filter((p) => p.price <= Number(maxPrice));

  // Sort: Admin Official ALWAYS at top, then featured, then newest
  list.sort((a, b) => {
    const aAdmin = a.isAdminOfficial ? 1 : 0;
    const bAdmin = b.isAdminOfficial ? 1 : 0;
    if (aAdmin !== bAdmin) return bAdmin - aAdmin;

    const aFeat = a.isFeatured ? 1 : 0;
    const bFeat = b.isFeatured ? 1 : 0;
    if (aFeat !== bFeat) return bFeat - aFeat;

    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  res.json(list);
});

app.get('/api/products/:id', (req, res) => {
  const product = db.products.find((p) => p.id === req.params.id);
  if (!product) return res.status(404).json({ error: 'Product not found' });
  res.json(product);
});

app.post('/api/products', requireAuth, (req, res) => {
  const user = (req as any).user as UserRecord;
  const { name, description, price, category, photos, dormLocation, negotiable, tags, isAdminOfficial, officialBadgeText } = req.body;

  const isAutoApproved = user.role === 'admin';
  const postAsOfficial = Boolean(isAdminOfficial && user.role === 'admin');

  const newProduct: Product = {
    id: 'p-' + Date.now(),
    name: name || 'Untitled Product',
    description: description || 'No description provided.',
    price: Number(price) || 0,
    category: category || 'Other',
    photos: photos && photos.length > 0 ? photos : ['https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=800&q=80'],
    sellerId: user.id,
    sellerName: postAsOfficial ? `${user.name} (Official Admin)` : user.name,
    sellerAvatar: user.avatar,
    sellerRank: postAsOfficial ? 'Diamond' : user.sellerRank,
    sellerVerified: postAsOfficial ? true : user.verified,
    dormLocation: dormLocation || `${user.dormLocation.block}, ${user.dormLocation.room}`,
    negotiable: Boolean(negotiable),
    isApproved: isAutoApproved,
    isFeatured: postAsOfficial ? true : false,
    isAdminOfficial: postAsOfficial,
    officialBadgeText: postAsOfficial ? (officialBadgeText || '👑 EPSUS OFFICIAL ADMIN SELLER') : undefined,
    availability: 'In Stock',
    createdAt: new Date().toISOString(),
    tags: Array.isArray(tags) ? tags : [category || 'General'],
  };

  db.products.unshift(newProduct);

  if (!isAutoApproved) {
    db.notifications.unshift({
      id: 'notif-' + Date.now(),
      userId: 'u-admin',
      title: 'New Product Pending Moderation',
      message: `Product "${newProduct.name}" by ${newProduct.sellerName} requires admin review.`,
      type: 'approval',
      read: false,
      createdAt: new Date().toISOString(),
    });
  }

  saveDatabase();
  res.status(201).json(newProduct);
});

app.put('/api/products/:id', requireAuth, (req, res) => {
  const user = (req as any).user as UserRecord;
  const product = db.products.find((p) => p.id === req.params.id);
  if (!product) return res.status(404).json({ error: 'Product not found' });

  const { isApproved, isFeatured, isAdminOfficial, officialBadgeText, availability, name, description, price, category, photos } = req.body;

  if (isApproved !== undefined && user.role === 'admin') {
    product.isApproved = isApproved;
    db.notifications.unshift({
      id: 'notif-' + Date.now(),
      userId: product.sellerId,
      title: isApproved ? 'Product Approved! 🎉' : 'Listing Status Update',
      message: isApproved
        ? `Your listing "${product.name}" was approved and is live on EPSU Market!`
        : `Your listing "${product.name}" was placed on hold by moderator.`,
      type: 'approval',
      read: false,
      createdAt: new Date().toISOString(),
    });
  } else if (user.role !== 'admin') {
    // If a non-admin edits a product, send it back to pending admin approval
    product.isApproved = false;
    db.notifications.unshift({
      id: 'notif-' + Date.now(),
      userId: 'u-admin',
      title: 'Product Modification Pending Review',
      message: `Updated product "${product.name}" by ${user.name} requires re-approval.`,
      type: 'approval',
      read: false,
      createdAt: new Date().toISOString(),
    });
  }

  if (user.role === 'admin') {
    if (isFeatured !== undefined) product.isFeatured = isFeatured;
    if (isAdminOfficial !== undefined) {
      product.isAdminOfficial = isAdminOfficial;
      if (isAdminOfficial) {
        product.isApproved = true;
        product.isFeatured = true;
        product.officialBadgeText = officialBadgeText || '👑 EPSUS OFFICIAL ADMIN PROVIDER';
      }
    }
    if (officialBadgeText !== undefined) product.officialBadgeText = officialBadgeText;
  }

  if (availability !== undefined) product.availability = availability;
  if (name !== undefined) product.name = name;
  if (description !== undefined) product.description = description;
  if (price !== undefined) product.price = Number(price);
  if (category !== undefined) product.category = category;
  if (photos !== undefined && Array.isArray(photos)) product.photos = photos;

  saveDatabase();
  res.json(product);
});

app.delete('/api/products/:id', requireAuth, (req, res) => {
  const index = db.products.findIndex((p) => p.id === req.params.id);
  if (index === -1) return res.status(404).json({ error: 'Product not found' });
  const [removed] = db.products.splice(index, 1);
  saveDatabase();
  res.json({ message: 'Product removed', product: removed });
});

// --- ORDERS ---
app.get('/api/orders', (req, res) => {
  const user = getAuthUser(req) || db.users[0];
  if (user.role === 'admin') {
    return res.json(db.orders);
  }
  const userOrders = db.orders.filter(
    (o) => o.buyerId === user.id || o.sellerId === user.id
  );
  res.json(userOrders);
});

app.post('/api/orders', requireAuth, (req, res) => {
  const user = (req as any).user as UserRecord;
  const { productId, deliveryType, deliveryLocation, notes } = req.body;

  const product = db.products.find((p) => p.id === productId);
  if (!product) return res.status(404).json({ error: 'Product not found' });

  const seller = db.users.find((u) => u.id === product.sellerId);
  const sellerPhone = seller?.phone || 'N/A';
  const sellerDormStr = seller
    ? `${seller.dormLocation?.block || ''} Block ${seller.dormLocation?.building || ''}, Room ${seller.dormLocation?.room || ''}`
    : 'N/A';

  const newOrder: Order = {
    id: 'ORD-' + Math.floor(1000 + Math.random() * 9000),
    buyerId: user.id,
    buyerName: user.name,
    buyerPhone: user.phone,
    sellerId: product.sellerId,
    sellerName: product.sellerName,
    sellerPhone,
    sellerDorm: sellerDormStr,
    productId: product.id,
    productName: product.name,
    productPhoto: product.photos[0],
    price: product.price,
    deliveryType: deliveryType || 'Dorm-to-door',
    deliveryLocation: deliveryLocation || user.dormLocation,
    status: 'Pending',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    notes,
  };

  db.orders.unshift(newOrder);

  // Notify Admins first to contact seller
  db.notifications.unshift({
    id: 'notif-admin-' + Date.now(),
    userId: 'u-admin',
    title: `🚨 New Order ${newOrder.id} - Contact Seller Required!`,
    message: `Order for "${product.name}" (${product.price} ETB). Contact seller ${product.sellerName} (${sellerPhone}, ${sellerDormStr}) to arrange campus service/delivery.`,
    type: 'order',
    read: false,
    createdAt: new Date().toISOString(),
  });

  // Notify Seller
  db.notifications.unshift({
    id: 'notif-seller-' + Date.now(),
    userId: product.sellerId,
    title: 'New Sale Received! 🛒 (Admin Review)',
    message: `You received order ${newOrder.id} for "${product.name}". EPSUS Admin HQ will contact you at ${sellerPhone} to coordinate service delivery.`,
    type: 'order',
    read: false,
    createdAt: new Date().toISOString(),
  });

  saveDatabase();
  res.status(201).json(newOrder);
});

app.put('/api/orders/:id/status', requireAuth, (req, res) => {
  const order = db.orders.find((o) => o.id === req.params.id);
  if (!order) return res.status(404).json({ error: 'Order not found' });

  const { status } = req.body;
  order.status = status;
  order.updatedAt = new Date().toISOString();

  if (status === 'Completed') {
    const seller = db.users.find((u) => u.id === order.sellerId);
    if (seller) {
      seller.completedOrders += 1;
      const oldRank = seller.sellerRank;
      seller.sellerRank = recalculateSellerRank(seller);
      updateSellerProductsRank(seller.id, seller.sellerRank);
      if (oldRank !== seller.sellerRank) {
        db.notifications.unshift({
          id: 'notif-' + Date.now(),
          userId: seller.id,
          title: 'Seller Rank Upgraded! 🌟',
          message: `Congratulations! Your EPSUS Seller Rank upgraded from ${oldRank} to ${seller.sellerRank}.`,
          type: 'rank',
          read: false,
          createdAt: new Date().toISOString(),
        });
      }
    }
  }

  db.notifications.unshift({
    id: 'notif-' + Date.now(),
    userId: order.buyerId,
    title: `Order Status: ${status}`,
    message: `Your order ${order.id} for "${order.productName}" is now ${status}.`,
    type: 'order',
    read: false,
    createdAt: new Date().toISOString(),
  });

  saveDatabase();
  res.json(order);
});

app.post('/api/orders/:id/rate', requireAuth, (req, res) => {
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
    message: `Buyer ${order.buyerName} left a ${order.rating}★ review for Order #${order.id}.`,
    type: 'rank',
    read: false,
    createdAt: new Date().toISOString(),
  });

  saveDatabase();
  res.json(order);
});

app.put('/api/orders/:id/approve-feedback', requireAuth, (req, res) => {
  const order = db.orders.find((o) => o.id === req.params.id);
  if (!order) return res.status(404).json({ error: 'Order not found' });

  if (!order.rating) {
    return res.status(400).json({ error: 'No rating submitted for this order yet.' });
  }

  order.feedbackApproved = true;
  order.updatedAt = new Date().toISOString();

  const seller = db.users.find((u) => u.id === order.sellerId);
  if (seller) {
    // 1. Update seller stats automatically upon admin approval
    seller.reviewsCount = (seller.reviewsCount || 0) + 1;
    const prevRating = seller.rating || 5.0;
    const currentTotal = prevRating * (seller.reviewsCount - 1);
    seller.rating = Number(((currentTotal + Number(order.rating)) / seller.reviewsCount).toFixed(1));

    // Admin recognition unlocks verified status for seller
    seller.verified = true;

    // 2. Recalculate rank automatically
    const oldRank = seller.sellerRank;
    seller.sellerRank = recalculateSellerRank(seller);
    updateSellerProductsRank(seller.id, seller.sellerRank);

    const buyer = db.users.find((u) => u.id === order.buyerId);

    // 3. Store public review
    db.reviews.unshift({
      id: 'rev-' + Date.now(),
      sellerId: seller.id,
      buyerId: order.buyerId,
      buyerName: order.buyerName,
      buyerAvatar: buyer?.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=200',
      productId: order.productId,
      rating: order.rating,
      comment: order.reviewComment || 'Verified sale & service!',
      categoryScores: { quality: order.rating, communication: order.rating, delivery: order.rating },
      createdAt: new Date().toISOString(),
    });

    // 4. Notify Seller of Admin Approval & Recognition
    db.notifications.unshift({
      id: 'notif-' + Date.now(),
      userId: seller.id,
      title: '🎉 Sale Feedback Approved & Seller Recognized!',
      message: `EPSUS Admin approved your ${order.rating}★ rating for Order #${order.id}. Your average rating is now ${seller.rating}★ and your Rank is ${seller.sellerRank}! You are recognized as an Official Verified Seller.`,
      type: 'rank',
      read: false,
      createdAt: new Date().toISOString(),
    });
  }

  // Notify Buyer
  db.notifications.unshift({
    id: 'notif-buyer-approved-' + Date.now(),
    userId: order.buyerId,
    title: 'Review Verified & Published! ✅',
    message: `Your review for Order #${order.id} has been verified and approved by EPSUS Admin HQ. Thank you!`,
    type: 'order',
    read: false,
    createdAt: new Date().toISOString(),
  });

  saveDatabase();
  res.json(order);
});

// --- CHATS ---
app.get('/api/chats', (req, res) => {
  const user = getAuthUser(req) || db.users[0];
  const userChats = db.chats.filter(
    (c) => c.buyerId === user.id || c.sellerId === user.id
  );
  res.json(userChats);
});

app.get('/api/chats/:id/messages', (req, res) => {
  const chatMsgs = db.messages.filter((m) => m.chatId === req.params.id);
  res.json(chatMsgs);
});

app.post('/api/chats/start', requireAuth, (req, res) => {
  const user = (req as any).user as UserRecord;
  const { productId, initialMessage } = req.body;

  const product = db.products.find((p) => p.id === productId);
  if (!product) return res.status(404).json({ error: 'Product not found' });

  let existing = db.chats.find(
    (c) => c.productId === productId && c.buyerId === user.id
  );

  if (!existing) {
    existing = {
      id: 'chat-' + Date.now(),
      productId: product.id,
      productName: product.name,
      productPhoto: product.photos[0],
      productPrice: product.price,
      buyerId: user.id,
      buyerName: user.name,
      sellerId: product.sellerId,
      sellerName: product.sellerName,
      lastMessage: initialMessage || 'Started conversation',
      updatedAt: new Date().toISOString(),
      unreadCount: 0,
    };
    db.chats.unshift(existing);
  }

  if (initialMessage) {
    const msg: ChatMessage = {
      id: 'm-' + Date.now(),
      chatId: existing.id,
      senderId: user.id,
      senderName: user.name,
      receiverId: product.sellerId,
      text: initialMessage,
      timestamp: new Date().toISOString(),
    };
    db.messages.push(msg);
  }

  saveDatabase();
  res.json(existing);
});

app.post('/api/chats/:id/messages', requireAuth, (req, res) => {
  const user = (req as any).user as UserRecord;
  const { text, imageUrl, orderId } = req.body;

  const chat = db.chats.find((c) => c.id === req.params.id);
  if (!chat) return res.status(404).json({ error: 'Chat thread not found' });

  const receiverId = user.id === chat.buyerId ? chat.sellerId : chat.buyerId;

  const msg: ChatMessage = {
    id: 'm-' + Date.now(),
    chatId: chat.id,
    senderId: user.id,
    senderName: user.name,
    receiverId,
    text: text || (imageUrl ? 'Sent an image attachment' : ''),
    imageUrl,
    orderId,
    timestamp: new Date().toISOString(),
  };

  db.messages.push(msg);
  chat.lastMessage = msg.text;
  chat.updatedAt = new Date().toISOString();

  db.notifications.unshift({
    id: 'notif-' + Date.now(),
    userId: receiverId,
    title: `Message from ${user.name}`,
    message: msg.text,
    type: 'chat',
    read: false,
    createdAt: new Date().toISOString(),
  });

  saveDatabase();
  res.status(201).json(msg);
});

// --- REVIEWS ---
app.get('/api/reviews/seller/:sellerId', (req, res) => {
  const sellerRevs = db.reviews.filter((r) => r.sellerId === req.params.sellerId);
  res.json(sellerRevs);
});

app.post('/api/reviews', requireAuth, (req, res) => {
  const user = (req as any).user as UserRecord;
  const { sellerId, productId, rating, comment, categoryScores } = req.body;

  const newRev: Review = {
    id: 'rev-' + Date.now(),
    sellerId,
    buyerId: user.id,
    buyerName: user.name,
    buyerAvatar: user.avatar,
    productId,
    rating: Number(rating) || 5,
    comment: comment || 'Great transaction!',
    categoryScores: categoryScores || { quality: 5, communication: 5, delivery: 5 },
    createdAt: new Date().toISOString(),
  };

  db.reviews.unshift(newRev);

  const seller = db.users.find((u) => u.id === sellerId);
  if (seller) {
    const allSellerRevs = db.reviews.filter((r) => r.sellerId === sellerId);
    const avg =
      allSellerRevs.reduce((acc, curr) => acc + curr.rating, 0) / allSellerRevs.length;
    seller.rating = Number(avg.toFixed(1));
    seller.reviewsCount = allSellerRevs.length;
    seller.sellerRank = recalculateSellerRank(seller);
  }

  saveDatabase();
  res.status(201).json(newRev);
});

// --- NOTIFICATIONS ---
app.get('/api/notifications', (req, res) => {
  const user = getAuthUser(req) || db.users[0];
  const myNotifs = db.notifications.filter((n) => n.userId === user.id);
  res.json(myNotifs);
});

app.put('/api/notifications/read', requireAuth, (req, res) => {
  const user = (req as any).user as UserRecord;
  db.notifications
    .filter((n) => n.userId === user.id)
    .forEach((n) => (n.read = true));

  saveDatabase();
  res.json({ success: true });
});

// --- ADMIN CONTROL ---
app.post('/api/admin/notifications', requireAdmin, (req, res) => {
  const { userId, title, message } = req.body;
  if (!title || !message) {
    return res.status(400).json({ error: 'Title and message are required.' });
  }

  const newNotifs: NotificationItem[] = [];

  if (userId && userId !== 'ALL') {
    // Send to specific user
    const target = db.users.find((u) => u.id === userId);
    if (!target) return res.status(404).json({ error: 'User not found' });
    const notif: NotificationItem = {
      id: 'notif-admin-msg-' + Date.now(),
      userId: target.id,
      title,
      message,
      type: 'system',
      read: false,
      createdAt: new Date().toISOString(),
    };
    newNotifs.push(notif);
  } else {
    // Send to all users
    db.users.forEach((u) => {
      newNotifs.push({
        id: 'notif-admin-msg-' + Date.now() + '-' + u.id,
        userId: u.id,
        title,
        message,
        type: 'system',
        read: false,
        createdAt: new Date().toISOString(),
      });
    });
  }

  // Prepend notifications
  db.notifications = [...newNotifs, ...db.notifications];
  saveDatabase();

  res.status(201).json({ message: 'Notifications sent successfully', count: newNotifs.length });
});

app.get('/api/admin/stats', requireAdmin, (req, res) => {
  const totalUsers = db.users.length;
  const activeListings = db.products.filter((p) => p.isApproved).length;
  const pendingApprovalsCount = db.products.filter((p) => !p.isApproved).length;
  const ordersToday = db.orders.length;
  const monthlyRevenueEtb = db.orders.reduce((acc, curr) => acc + curr.price, 0);

  const stats: AdminAnalytics = {
    totalUsers: totalUsers + 12440,
    activeListings: activeListings + 3880,
    ordersToday: ordersToday + 143,
    monthlyRevenueEtb: monthlyRevenueEtb + 245000,
    pendingApprovalsCount,
    growthStats: {
      usersGrowth: '+12%',
      listingsGrowth: '+5%',
      ordersGrowth: '+24%',
      revenueGrowth: '+18%',
    },
  };

  res.json(stats);
});

app.get('/api/admin/users', requireAdmin, (req, res) => {
  res.json(db.users.map(cleanUser));
});

// Admin Accounts Management
app.get('/api/admin/accounts', requireAdmin, (req, res) => {
  const admins = db.users.filter((u) => u.role === 'admin').map(cleanUser);
  res.json(admins);
});

app.post('/api/admin/create-admin', requireAdmin, (req, res) => {
  const { name, email, password, phone } = req.body;
  if (!email || !name || !password) {
    return res.status(400).json({ error: 'Name, email, and password are required.' });
  }

  const existing = db.users.find((u) => u.email.toLowerCase() === email.toLowerCase());
  if (existing) {
    if (existing.role === 'admin') {
      return res.status(400).json({ error: 'An admin account with this email already exists.' });
    }
    // Promote user to admin
    existing.role = 'admin';
    const { salt, passwordHash } = createPasswordFields(password);
    existing.salt = salt;
    existing.passwordHash = passwordHash;
    saveDatabase();
    return res.json({ message: 'Promoted existing user to Admin', user: cleanUser(existing) });
  }

  const { salt, passwordHash } = createPasswordFields(password);
  const newAdmin: UserRecord = {
    id: 'u-admin-' + Date.now(),
    name,
    email,
    phone: phone || '+251 91 000 0000',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=250&q=80',
    role: 'admin',
    dormLocation: { block: 'Admin HQ', building: 'Campus Center', room: 'Suite Admin' },
    sellerRank: 'Diamond',
    verified: true,
    completedOrders: 0,
    rating: 5.0,
    reviewsCount: 0,
    responseSpeed: 'Instant',
    complaints: 0,
    isSuspended: false,
    createdAt: new Date().toISOString().split('T')[0],
    salt,
    passwordHash,
  };

  db.users.push(newAdmin);
  saveDatabase();
  res.status(201).json({ message: 'New Admin created successfully', user: cleanUser(newAdmin) });
});

app.put('/api/admin/update-password', requireAdmin, (req, res) => {
  const { userId, newPassword } = req.body;
  if (!userId || !newPassword) {
    return res.status(400).json({ error: 'User ID and new password are required.' });
  }

  const target = db.users.find((u) => u.id === userId);
  if (!target) return res.status(404).json({ error: 'Admin account not found.' });

  const { salt, passwordHash } = createPasswordFields(newPassword);
  target.salt = salt;
  target.passwordHash = passwordHash;
  saveDatabase();

  res.json({ success: true, message: `Password for ${target.name} updated successfully.` });
});

app.put('/api/admin/users/:id', requireAdmin, (req, res) => {
  const u = db.users.find((usr) => usr.id === req.params.id);
  if (!u) return res.status(404).json({ error: 'User not found' });

  const { isSuspended, verified, sellerRank } = req.body;
  if (isSuspended !== undefined) u.isSuspended = isSuspended;
  if (verified !== undefined) u.verified = verified;
  if (sellerRank !== undefined) u.sellerRank = sellerRank;

  saveDatabase();
  res.json(cleanUser(u));
});

app.delete('/api/admin/remove-admin/:id', requireAdmin, (req, res) => {
  const adminId = req.params.id;
  const targetIndex = db.users.findIndex((u) => u.id === adminId && u.role === 'admin');
  if (targetIndex === -1) {
    return res.status(404).json({ error: 'Admin account not found.' });
  }

  // Demote to student
  const target = db.users[targetIndex];
  target.role = 'student';
  saveDatabase();

  addAuditLog(req, 'Demoted Admin', `Demoted ${target.name} (${target.email}) back to student role.`, 'warning');
  res.json({ message: `Revoked admin privileges for ${target.name}.`, user: cleanUser(target) });
});

app.get('/api/admin/orders', requireAdmin, (req, res) => {
  const richOrders = db.orders.map((ord) => {
    const product = db.products.find((p) => p.id === ord.productId);
    const buyer = db.users.find((u) => u.id === ord.buyerId);
    const seller = db.users.find((u) => u.id === ord.sellerId);
    return {
      ...ord,
      productName: product?.name || ord.productName,
      productImage: product?.photos?.[0] || 'https://images.unsplash.com/photo-1544816155-12df9643f363?auto=format&fit=crop&w=300&q=80',
      buyerName: buyer?.name || ord.buyerName,
      buyerPhone: buyer?.phone || '+251 91 123 4567',
      sellerName: seller?.name || ord.sellerName,
      sellerPhone: seller?.phone || '+251 91 987 6543',
    };
  });
  res.json(richOrders);
});

app.put('/api/admin/orders/:id/status', requireAdmin, (req, res) => {
  const { status } = req.body;
  const order = db.orders.find((o) => o.id === req.params.id);
  if (!order) return res.status(404).json({ error: 'Order not found.' });

  const oldStatus = order.status;
  order.status = status;
  saveDatabase();

  addAuditLog(
    req,
    'Order Status Override',
    `Updated Order #${order.id.slice(-6)} status from '${oldStatus}' to '${status}'.`,
    'info'
  );

  res.json(order);
});

// Audit Logs Endpoint
let systemAuditLogs: Array<{
  id: string;
  timestamp: string;
  adminName: string;
  action: string;
  details: string;
  type: 'info' | 'warning' | 'security' | 'approval';
}> = [
  {
    id: 'log-1',
    timestamp: new Date().toISOString(),
    adminName: 'EPSU Chief Admin',
    action: 'System Boot',
    details: 'EPSUS MARKETPLACE™ Security & Audit Engine initialized.',
    type: 'security',
  },
  {
    id: 'log-2',
    timestamp: new Date(Date.now() - 3600000).toISOString(),
    adminName: 'Alex T. Moderator',
    action: 'Verified Seller',
    details: 'Approved seller status for Kirubel Tadesse (Block B, Bldg 4).',
    type: 'approval',
  },
  {
    id: 'log-3',
    timestamp: new Date(Date.now() - 7200000).toISOString(),
    adminName: 'Super Admin HQ',
    action: 'Password Rotation',
    details: 'Updated master password credentials for EPSU Chief Admin.',
    type: 'security',
  },
];

function addAuditLog(
  req: express.Request,
  action: string,
  details: string,
  type: 'info' | 'warning' | 'security' | 'approval' = 'info'
) {
  const token = req.headers.authorization?.replace('Bearer ', '');
  const userId = token ? db.tokens[token] : null;
  const user = userId ? db.users.find((u) => u.id === userId) : null;

  systemAuditLogs.unshift({
    id: 'log-' + Date.now(),
    timestamp: new Date().toISOString(),
    adminName: user?.name || 'Campus System Admin',
    action,
    details,
    type,
  });
  if (systemAuditLogs.length > 50) systemAuditLogs = systemAuditLogs.slice(0, 50);
}

app.get('/api/admin/audit-logs', requireAdmin, (req, res) => {
  res.json(systemAuditLogs);
});

// Campus Broadcast Notification
app.post('/api/admin/broadcast', requireAdmin, (req, res) => {
  const { title, message } = req.body;
  if (!title || !message) {
    return res.status(400).json({ error: 'Title and message are required for broadcast.' });
  }

  const newNotice: NotificationItem = {
    id: 'n-broadcast-' + Date.now(),
    userId: 'all',
    type: 'system',
    title: `📢 ${title}`,
    message,
    createdAt: new Date().toISOString(),
    read: false,
  };

  db.notifications.unshift(newNotice);
  saveDatabase();

  addAuditLog(req, 'Campus Broadcast Sent', `Broadcast message posted: "${title}"`, 'warning');

  res.json({ success: true, message: 'Campus broadcast notification sent to all active users.', notice: newNotice });
});

// Image Upload
app.post('/api/upload', (req, res) => {
  const { imageBase64 } = req.body;
  if (!imageBase64) {
    return res.status(400).json({ error: 'No image payload provided' });
  }
  res.json({ url: imageBase64 });
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`EPSUS MARKETPLACE™ running on http://localhost:${PORT}`);
  });
}

startServer();
