export type UserRole = 'staff' | 'manager' | 'customer' | 'owner';

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
  meta: Record<string, unknown>;
}

export interface ApiErrorDetail {
  field?: string;
  message: string;
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details: ApiErrorDetail[];
  };
}

export interface NormalizedApiError {
  status: number;
  code: string;
  message: string;
  details: ApiErrorDetail[];
  isNetworkError: boolean;
  isTimeout: boolean;
}

export interface HealthData {
  server: 'up' | 'down';
  mongodb: { status: 'up' | 'down'; latencyMs?: number };
  agentService?: { status: 'up' | 'down'; latencyMs?: number };
  uptimeSeconds: number;
  timestamp: string;
}

export type ThemePreference = 'system' | 'light' | 'dark';

export type TaskStatus =
  | 'RECEIVED'
  | 'ROUTED'
  | 'REASONING'
  | 'AWAITING_APPROVAL'
  | 'EXECUTING'
  | 'COMPLETED'
  | 'REJECTED'
  | 'FAILED';

export interface AgentTaskItem {
  _id: string;
  userId: string;
  text: string;
  agent: string;
  routingMethod?: string;
  routingScore?: number;
  demoMode: boolean;
  status: TaskStatus;
  stepsUsed: number;
  lastEventSequence: number;
  resultSummary?: string;
  errorCode?: string;
  errorMessage?: string;
  createdAt: string;
  updatedAt: string;
}

export interface TaskEventItem {
  id?: string;
  _id?: string;
  taskId: string;
  sequence: number;
  type: string;
  status: TaskStatus;
  node?: string;
  agentId?: string;
  summary: string;
  data: Record<string, unknown>;
  timestamp: string;
}

export interface AgentRegistryItem {
  id: string;
  name: string;
  description: string;
  colourKey: 'procurement' | 'fulfilment' | 'customer' | 'insight';
  capabilities: string[];
  allowedRoles: string[];
  status: 'active' | 'planned';
}

export interface ApprovalItem {
  _id: string;
  id?: string;
  taskId: string;
  agent?: string;
  actionType: string;
  valuePaise: number;
  status: 'pending' | 'approved' | 'rejected' | 'expired';
  reason?: string;
  actionPayload?: Record<string, unknown>;
  expiresAt: string;
  decidedAt?: string;
  createdAt: string;
}

export interface StockByLocationItem {
  locationId: string;
  locationName: string;
  locationType: string;
  quantity: number;
}

export interface InventoryItem {
  productId: string;
  sku: string;
  name: string;
  category: string;
  pricePaise: number;
  priceRupees: number;
  reorderPoint: number;
  safetyStock: number;
  totalStock: number;
  lowStock: boolean;
  stockByLocation: StockByLocationItem[];
}

export interface PurchaseOrderRecord {
  id: string;
  supplier?: { name: string; leadTimeDays?: number; rating?: number };
  items: { productId: { sku?: string; name?: string } | string; quantity: number; unitPricePaise: number }[];
  totalPaise: number;
  totalRupees: number;
  status: string;
  createdAt: string;
}

export interface ShipmentInfo {
  id: string;
  courier: string;
  trackingNo: string;
  status: string;
  eta: string;
}

export interface OrderRecord {
  id: string;
  orderNumber: string;
  customerId: string;
  items: { productId: string; name: string; quantity: number; unitPricePaise: number }[];
  channel: string;
  status: 'pending' | 'confirmed' | 'packed' | 'shipped' | 'delivered' | 'cancelled';
  totalPaise: number;
  totalRupees: number;
  shipment: ShipmentInfo | null;
  createdAt: string;
}
