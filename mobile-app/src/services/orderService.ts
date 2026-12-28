import { ApiSuccessResponse, OrderRecord } from '@/types';
import { apiClient } from './api';

export async function fetchOrdersRequest(status?: string): Promise<OrderRecord[]> {
  const params = new URLSearchParams({ page: '1', limit: '40' });
  if (status && status !== 'all') {
    params.set('status', status);
  }
  const res = await apiClient.get<ApiSuccessResponse<{ orders: OrderRecord[] }>>(
    `/api/v1/orders?${params.toString()}`,
  );
  return res.data.data.orders;
}
