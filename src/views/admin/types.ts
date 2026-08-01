
export interface DailyMetric {
  date: string;
  value: number;
}

export interface AnalyticsData {
  totalUsers: number;
  activeUsersToday: number;
  newUsersToday: number;
  newUsersWeek: number;
  newUsersMonth: number;
  totalSellers: number;
  verifiedSellers: number;
  pendingVerifications: number;
  totalProducts: number;
  productsAddedToday: number;
  productsSold: number;
  productsPending: number;
  productsRejected: number;
  ordersToday: number;
  ordersWeek: number;
  ordersMonth: number;
  revenueToday: number;
  revenueWeek: number;
  revenueMonth: number;
  revenueYear: number;
  avgOrderValue: number;
  conversionRate: number;
  repeatCustomerRate: number;
  dau: number;
  wau: number;
  mau: number;
  appInstalls: number;
  crashRate: number;
  avgSessionDuration: string;
  bounceRate: number;
  
  charts: {
    dauOverTime: DailyMetric[];
    userGrowth: DailyMetric[];
    revenueOverTime: DailyMetric[];
    ordersPerDay: DailyMetric[];
    productsPerDay: DailyMetric[];
    categoryPopularity: { name: string; value: number }[];
    trafficSources: { name: string; value: number }[];
    retention: { day: string; rate: number }[];
  };
  
  topProducts: { id: string; name: string; views: number; sales: number; revenue: number }[];
  topSellers: { id: string; name: string; revenue: number; rating: number; orders: number }[];
  
  aiInsights: {
    title: string;
    description: string;
    type: 'trend' | 'risk' | 'growth' | 'action';
    impact: 'high' | 'medium' | 'low';
  }[];
  
  businessHealthScore: number;
}
