import axios, { AxiosInstance, AxiosError } from 'axios';
import type { ApiResponse, PagedResult, Farm, Loan, Transaction, InventoryItem, Alert, PlatformStats, NormMessage, CooperativeCluster, LoanPortfolioStats, FarmsByState, User } from '@/types';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

export const apiClient: AxiosInstance = axios.create({
  baseURL: `${API_URL}/api`,
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
});

// Attach JWT from localStorage
apiClient.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('agrovest_token');
    if (token) config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Handle 401
apiClient.interceptors.response.use(
  (r) => r,
  (err: AxiosError) => {
    if (err.response?.status === 401 && typeof window !== 'undefined') {
      localStorage.removeItem('agrovest_token');
      localStorage.removeItem('agrovest_user');
      window.location.href = '/login';
    }
    return Promise.reject(err);
  }
);

// ─── Auth ───────────────────────────────────────────────────────────────────
export const authApi = {
  login: (email: string, password: string) =>
    apiClient.post<ApiResponse<{ token: string; user: User }>>('/auth/login', { email, password }),
  me: () => apiClient.get<ApiResponse<User>>('/auth/me'),
};

// ─── Farms ──────────────────────────────────────────────────────────────────
export const farmsApi = {
  list: (params?: { page?: number; pageSize?: number; state?: string; cropType?: string; sortBy?: string; sortOrder?: string }) =>
    apiClient.get<ApiResponse<PagedResult<Farm>>>('/farms', { params }),
  get: (id: string) => apiClient.get<ApiResponse<Farm>>(`/farms/${id}`),
  create: (data: Partial<Farm>) => apiClient.post<ApiResponse<Farm>>('/farms', data),
};

// ─── Loans ──────────────────────────────────────────────────────────────────
export const loansApi = {
  list: (params?: { page?: number; pageSize?: number; status?: string; sortBy?: string; sortOrder?: string }) =>
    apiClient.get<ApiResponse<PagedResult<Loan>>>('/loans', { params }),
  get: (id: string) => apiClient.get<ApiResponse<Loan>>(`/loans/${id}`),
  create: (data: Partial<Loan>) => apiClient.post<ApiResponse<Loan>>('/loans', data),
  approve: (id: string, approved: boolean, notes?: string) =>
    apiClient.patch<ApiResponse<Loan>>(`/loans/${id}/approve`, { approved, notes }),
};

// ─── Transactions ────────────────────────────────────────────────────────────
export const txApi = {
  list: (params?: { page?: number; pageSize?: number; type?: string }) =>
    apiClient.get<ApiResponse<PagedResult<Transaction>>>('/transactions', { params }),
};

// ─── Marketplace ────────────────────────────────────────────────────────────
export const marketplaceApi = {
  inventory: (params?: { page?: number; pageSize?: number; category?: string }) =>
    apiClient.get<ApiResponse<PagedResult<InventoryItem>>>('/marketplace/inventory', { params }),
  createOrder: (data: { farmId: string; items: { inventoryItemId: string; quantity: number }[] }) =>
    apiClient.post<ApiResponse<{ orderId: string; totalAmount: number }>>('/marketplace/orders', data),
};

// ─── Alerts ─────────────────────────────────────────────────────────────────
export const alertsApi = {
  list: (params?: { isRead?: boolean; severity?: string }) =>
    apiClient.get<ApiResponse<Alert[]>>('/alerts', { params }),
  markRead: (id: string) => apiClient.patch<ApiResponse<Alert>>(`/alerts/${id}/read`, {}),
  markAllRead: () => apiClient.patch('/alerts', {}),
};

// ─── Analytics ──────────────────────────────────────────────────────────────
export const analyticsApi = {
  platformStats: () => apiClient.get<ApiResponse<PlatformStats>>('/analytics/platform-stats'),
  loanPortfolio: () => apiClient.get<ApiResponse<LoanPortfolioStats>>('/analytics/loans/portfolio'),
  farmsByState: () => apiClient.get<ApiResponse<FarmsByState[]>>('/analytics/farms/by-state'),
};

// ─── Norm ────────────────────────────────────────────────────────────────────
export const normApi = {
  chat: (message: string, farmId?: string, conversationId?: string) =>
    apiClient.post<ApiResponse<{ reply: string; conversationId: string }>>('/norm/chat', { message, farmId, conversationId }),
};

// ─── Cooperatives ────────────────────────────────────────────────────────────
export const cooperativesApi = {
  list: () => apiClient.get<ApiResponse<CooperativeCluster[]>>('/cooperatives'),
};

// ─── Helpers ────────────────────────────────────────────────────────────────
export function formatCurrency(n: number): string {
  return new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', minimumFractionDigits: 0 }).format(n);
}

export function formatDate(d: string): string {
  return new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function formatRelative(d: string): string {
  const diff = Date.now() - new Date(d).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return Math.floor(hrs / 24) + 'd ago';
}


// ─── Snake_case → camelCase normaliser ───────────────────────────────────────
// The .NET API + PostgreSQL returns snake_case field names.
// These helpers map them to the camelCase TypeScript types.

export function normaliseLoan(r: Record<string, unknown>) {
  return {
    id:              r.id                                          as string,
    farmerId:       (r.farmerId        ?? r.farmer_id         ?? '') as string,
    farmerName:     (r.farmerName      ?? r.farmer_name       ?? 'Unknown') as string,
    farmId:         (r.farmId          ?? r.farm_id           ?? '') as string,
    farmName:       (r.farmName        ?? r.farm_name         ?? '—') as string,
    principalAmount: Number(r.principalAmount ?? r.amount     ?? 0),
    interestRate:    Number(r.interestRate    ?? r.interest_rate ?? 0),
    durationMonths:  Number(r.durationMonths  ?? r.duration_months ?? 0),
    totalRepayable:  Number(r.totalRepayable  ?? r.total_repayable ?? 0),
    amountRepaid:    Number(r.amountRepaid    ?? r.amount_repaid   ?? 0),
    status:         (r.status                                 ?? 'Pending') as string,
    purpose:        (r.purpose                                ?? '—') as string,
    dueDate:        (r.dueDate         ?? r.due_date          ?? '') as string,
    disbursedAt:    (r.disbursedAt     ?? r.disbursed_at      ?? null) as string | null,
    createdAt:      (r.createdAt       ?? r.created_at        ?? '') as string,
  };
}

export function normaliseAlert(r: Record<string, unknown>) {
  return {
    id:        r.id                                            as string,
    farmId:   (r.farmId    ?? r.farm_id    ?? '')             as string,
    farmName: (r.farmName  ?? r.farm_name  ?? '—')            as string,
    userId:   (r.userId    ?? r.farmer_id  ?? r.user_id ?? '') as string,
    type:     (r.type                      ?? 'WeatherAlert') as string,
    severity: (r.severity                  ?? 'Low')          as string,
    title:    (r.title                     ?? '')             as string,
    message:  (r.message                   ?? '')             as string,
    isRead:   Boolean(r.isRead ?? r.is_read ?? false),
    createdAt:(r.createdAt ?? r.created_at ?? '')             as string,
  };
}

// ─── Survey API ────────────────────────────────────────────────────────────
export const surveyApi = {
  list: (params?: { farmId?: string; status?: string; page?: number; pageSize?: number }) =>
    apiClient.get('/surveys', { params }),
  get: (id: string) => apiClient.get(`/surveys/${id}`),
  create: (data: Record<string, unknown>) => apiClient.post('/surveys', data),
  addPoint: (id: string, data: Record<string, unknown>) => apiClient.post(`/surveys/${id}/points`, data),
  addLeg: (id: string, data: Record<string, unknown>) => apiClient.post(`/surveys/${id}/legs`, data),
  addTree: (id: string, data: Record<string, unknown>) => apiClient.post(`/surveys/${id}/trees`, data),
  addBenchmark: (id: string, data: Record<string, unknown>) => apiClient.post(`/surveys/${id}/benchmarks`, data),
  compute: (id: string) => apiClient.post(`/surveys/${id}/compute`, {}),
  updateStatus: (id: string, status: string) => apiClient.patch(`/surveys/${id}/status`, { status }),
  reportUrl: (id: string) => `${API_URL}/api/surveys/${id}/report`,
  planUrl: (id: string) => `${API_URL}/api/surveys/${id}/plan`,
};
