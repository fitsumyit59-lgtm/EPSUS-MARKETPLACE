
import { AnalyticsData, DailyMetric } from './types';

const generateDailyData = (days: number, base: number, volatility: number): DailyMetric[] => {
  return Array.from({ length: days }).map((_, i) => {
    const date = new Date();
    date.setDate(date.getDate() - (days - 1 - i));
    const value = Math.max(0, Math.floor(base + (Math.random() - 0.5) * volatility));
    return {
      date: date.toLocaleDateString([], { month: 'short', day: 'numeric' }),
      value,
    };
  });
};

export const getMockAnalytics = (): AnalyticsData => {
  return {
    totalUsers: 125430,
    activeUsersToday: 8432,
    newUsersToday: 423,
    newUsersWeek: 2840,
    newUsersMonth: 11200,
    totalSellers: 3420,
    verifiedSellers: 2150,
    pendingVerifications: 84,
    totalProducts: 45600,
    productsAddedToday: 156,
    productsSold: 12840,
    productsPending: 230,
    productsRejected: 45,
    ordersToday: 842,
    ordersWeek: 5640,
    ordersMonth: 22300,
    revenueToday: 125400,
    revenueWeek: 845000,
    revenueMonth: 3420000,
    revenueYear: 42500000,
    avgOrderValue: 1540,
    conversionRate: 3.2,
    repeatCustomerRate: 42,
    dau: 8432,
    wau: 45600,
    mau: 112000,
    appInstalls: 156000,
    crashRate: 0.24,
    avgSessionDuration: '8m 42s',
    bounceRate: 34.5,
    
    charts: {
      dauOverTime: generateDailyData(30, 8000, 1000),
      userGrowth: generateDailyData(30, 120000, 5000),
      revenueOverTime: generateDailyData(30, 110000, 20000),
      ordersPerDay: generateDailyData(30, 800, 200),
      productsPerDay: generateDailyData(30, 150, 50),
      categoryPopularity: [
        { name: 'Electronics', value: 35 },
        { name: 'Education', value: 25 },
        { name: 'Fashion', value: 15 },
        { name: 'Home', value: 10 },
        { name: 'Services', value: 15 },
      ],
      trafficSources: [
        { name: 'Direct', value: 45 },
        { name: 'Social', value: 25 },
        { name: 'Referral', value: 20 },
        { name: 'Other', value: 10 },
      ],
      retention: [
        { day: 'Day 1', rate: 45 },
        { day: 'Day 7', rate: 28 },
        { day: 'Day 14', rate: 18 },
        { day: 'Day 30', rate: 12 },
      ],
    },
    
    topProducts: [
      { id: '1', name: 'MacBook Air M2', views: 12400, sales: 156, revenue: 15600000 },
      { id: '2', name: 'Calculus Early Transcendentals', views: 8400, sales: 432, revenue: 864000 },
      { id: '3', name: 'Sony WH-1000XM5', views: 7200, sales: 84, revenue: 2100000 },
    ],
    topSellers: [
      { id: 'u-1', name: 'Kirubel Tadesse', revenue: 450000, rating: 4.9, orders: 156 },
      { id: 'u-2', name: 'Dawit Tadesse', revenue: 320000, rating: 4.8, orders: 124 },
      { id: 'u-admin', name: 'EUS Admin HQ', revenue: 2800000, rating: 5.0, orders: 842 },
    ],
    
    aiInsights: [
      {
        title: 'High Growth Category',
        description: 'Electronics sales grew by 24% this week. Consider featuring high-end gadgets in the hero section.',
        type: 'growth',
        impact: 'high',
      },
      {
        title: 'Risk of Churn',
        description: 'User retention dropped slightly in Block C. Targeted promotions for dorm delivery might help.',
        type: 'risk',
        impact: 'medium',
      },
      {
        title: 'Revenue Optimization',
        description: 'Average Order Value is up 12% following the "EUS Verified" badge launch.',
        type: 'trend',
        impact: 'medium',
      },
    ],
    
    businessHealthScore: 88,
  };
};
