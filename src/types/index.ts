export interface ApiResponse<T> {
  data: T;
  message: string;
  success: boolean;
  errors?: string[];
}

export interface PagedResult<T> {
  items: T[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface User {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  role: 'SuperAdmin' | 'Admin' | 'FieldAgent' | 'Farmer' | 'Investor';
  state: string;
  isVerified: boolean;
  createdAt: string;
}

export interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
}

export interface Farm {
  id: string;
  farmerId: string;
  farmerName: string;
  name: string;
  state: string;
  lga: string;
  sizeHectares: number;
  cropType: string;
  soilType: string;
  irrigationType: string;
  latitude: number;
  longitude: number;
  ndvi: number;
  lastSatelliteUpdate: string;
  createdAt: string;
}

export interface Loan {
  id: string;
  farmerId: string;
  farmerName: string;
  farmId: string;
  farmName: string;
  principalAmount: number;
  interestRate: number;
  durationMonths: number;
  totalRepayable: number;
  amountRepaid: number;
  status: 'Pending' | 'UnderReview' | 'Approved' | 'Disbursed' | 'Repaying' | 'Repaid' | 'Defaulted' | 'Rejected';
  purpose: string;
  dueDate: string;
  disbursedAt: string | null;
  createdAt: string;
}

export interface Transaction {
  id: string;
  userId: string;
  userName: string;
  type: 'LoanDisbursement' | 'LoanRepayment' | 'InputPurchase' | 'HarvestSale' | 'ServiceFee';
  amount: number;
  description: string;
  reference: string;
  status: 'Pending' | 'Completed' | 'Failed' | 'Reversed';
  createdAt: string;
}

export interface InventoryItem {
  id: string;
  name: string;
  category: string;
  unitPrice: number;
  quantityAvailable: number;
  unit: string;
  supplierId: string;
  supplierName: string;
  isAvailable: boolean;
}

export interface Alert {
  id: string;
  farmId: string;
  farmName: string;
  userId: string;
  type: 'DroughtRisk' | 'PestAlert' | 'LoanDue' | 'HarvestReady' | 'WeatherAlert' | 'LowNDVI' | 'SatelliteDataStale';
  severity: 'Low' | 'Medium' | 'High' | 'Critical';
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export interface PlatformStats {
  totalFarmers: number;
  totalFarms: number;
  totalLoansDisbursed: number;
  activeLoans: number;
  repaymentRate: number;
  avgFarmSizeHectares: number;
  totalHectaresManaged: number;
  alertsToday: number;
}

export interface NormMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp?: string;
}

export interface CooperativeCluster {
  id: string;
  name: string;
  state: string;
  lga: string;
  leaderId: string;
  leaderName: string;
  memberCount: number;
  totalLandHectares: number;
  primaryCrop: string;
  createdAt: string;
}

export interface LoanPortfolioStats {
  totalDisbursed: number;
  activeLoans: number;
  defaultRate: number;
  repaymentRate: number;
  avgLoanSize: number;
  byStatus: { status: string; count: number; amount: number }[];
}

export interface FarmsByState {
  state: string;
  farmCount: number;
  totalHectares: number;
  avgNdvi: number;
}

export type SortOrder = 'asc' | 'desc';
