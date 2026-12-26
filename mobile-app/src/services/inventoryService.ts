import { ApiSuccessResponse, InventoryItem, PurchaseOrderRecord } from '@/types';
import { apiClient } from './api';

export async function fetchInventoryRequest(options: {
  search?: string;
  lowStockOnly?: boolean;
}): Promise<InventoryItem[]> {
  const endpoint = options.lowStockOnly
    ? '/api/v1/inventory/low-stock'
    : '/api/v1/inventory';
  const params = new URLSearchParams({ page: '1', limit: '50' });
  if (options.search?.trim()) {
    params.set('search', options.search.trim());
  }
  const res = await apiClient.get<ApiSuccessResponse<{ inventory: InventoryItem[] }>>(
    `${endpoint}?${params.toString()}`,
  );
  return res.data.data.inventory;
}

export async function fetchPurchaseOrdersRequest(): Promise<PurchaseOrderRecord[]> {
  const res = await apiClient.get<
    ApiSuccessResponse<{ purchaseOrders: PurchaseOrderRecord[] }>
  >('/api/v1/purchase-orders?page=1&limit=30');
  return res.data.data.purchaseOrders;
}
