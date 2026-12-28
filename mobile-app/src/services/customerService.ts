import { ApiSuccessResponse } from '@/types';
import { apiClient } from './api';

export interface CustomerProduct {
  id: string;
  sku: string;
  name: string;
  category: string;
  description: string;
  pricePaise: number;
  priceRupees: number;
}

export interface ReturnRecord {
  _id: string;
  orderId: string;
  reason: string;
  refundPaise: number;
  status: string;
  createdAt: string;
}

export async function fetchProductsRequest(options?: {
  search?: string;
  category?: string;
}): Promise<CustomerProduct[]> {
  const params = new URLSearchParams({ page: '1', limit: '40' });
  if (options?.search?.trim()) params.set('search', options.search.trim());
  if (options?.category?.trim()) params.set('category', options.category.trim());
  const res = await apiClient.get<ApiSuccessResponse<{ products: CustomerProduct[] }>>(
    `/api/v1/products?${params.toString()}`,
  );
  return res.data.data.products;
}

export async function placeOrderRequest(
  items: { productId: string; quantity: number }[],
) {
  const res = await apiClient.post<ApiSuccessResponse<{ order: { id: string; orderNumber: string; totalRupees: number } }>>(
    '/api/v1/orders',
    { items },
  );
  return res.data.data.order;
}

export async function fetchReturnsRequest(): Promise<ReturnRecord[]> {
  const res = await apiClient.get<ApiSuccessResponse<{ returns: ReturnRecord[] }>>(
    '/api/v1/returns',
  );
  return res.data.data.returns;
}
