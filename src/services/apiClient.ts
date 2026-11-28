import type {
  GasStatusInfo,
  OnlineOrder,
  OnlineOrderStatus,
  Product,
  ShiftRecord,
  StaffDataset,
  StaffSession,
  StorefrontMediaConfig,
  TransactionReceipt,
} from '../types';

async function parseJsonResponse(res: Response) {
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`Respon server tidak valid (${res.status})`);
  }
}

function authHeaders(token: string): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

export const ApiClient = {
  /* ---------------- PUBLIC STOREFRONT ---------------- */
  async fetchStoreCatalog(refresh = false): Promise<{
    products: Product[];
    source: 'live' | 'cache';
    lastSynced: string | null;
  }> {
    const res = await fetch(`/api/store/catalog${refresh ? '?refresh=1' : ''}`);
    const data = await parseJsonResponse(res);
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Gagal memuat katalog produk.');
    }
    return {
      products: data.products || [],
      source: data.source || 'cache',
      lastSynced: data.lastSynced || null,
    };
  },

  async fetchStoreMedia(): Promise<StorefrontMediaConfig> {
    const res = await fetch('/api/store/media');
    const data = await parseJsonResponse(res);
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Gagal memuat konfigurasi media.');
    }
    return data.config;
  },

  async uploadMediaImage(token: string, dataUrl: string): Promise<string> {
    const res = await fetch('/api/media/upload', {
      method: 'POST',
      headers: authHeaders(token),
      body: JSON.stringify({ dataUrl }),
    });
    const data = await parseJsonResponse(res);
    if (!res.ok || !data.success || !data.url) {
      throw new Error(data.message || 'Gagal mengunggah gambar.');
    }
    return data.url;
  },

  async saveStoreMediaConfig(
    token: string,
    config: Partial<StorefrontMediaConfig>
  ): Promise<StorefrontMediaConfig> {
    const res = await fetch('/api/media/config', {
      method: 'PUT',
      headers: authHeaders(token),
      body: JSON.stringify(config),
    });
    const data = await parseJsonResponse(res);
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Gagal menyimpan konfigurasi media.');
    }
    return data.config;
  },

  async submitOnlineOrder(payload: {
    customerName: string;
    customerPhone?: string;
    addressDetails: string;
    location: OnlineOrder['location'];
    delivery: OnlineOrder['delivery'];
    paymentMethod: OnlineOrder['paymentMethod'];
    notes: string;
    useRedPrice: boolean;
    items: OnlineOrder['items'];
    shippingFee: number;
  }): Promise<OnlineOrder> {
    const res = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await parseJsonResponse(res);
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Gagal mengirim pesanan.');
    }
    return data.order;
  },

  async trackOrder(orderId: string) {
    const res = await fetch(`/api/orders/track/${encodeURIComponent(orderId.trim())}`);
    const data = await parseJsonResponse(res);
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Pesanan tidak ditemukan.');
    }
    return data.order;
  },

  /* ---------------- STAFF AUTH ---------------- */
  async getAuthStatus(token?: string) {
    const res = await fetch('/api/auth/status', {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    return parseJsonResponse(res);
  },

  async setupFirstAdmin(passcode: string, operatorName: string): Promise<StaffSession> {
    const res = await fetch('/api/auth/setup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ passcode, operatorName }),
    });
    const data = await parseJsonResponse(res);
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Gagal membuat passcode admin.');
    }
    return {
      token: data.token,
      operatorName: data.operatorName,
      role: data.role,
      expiresAt: data.expiresAt,
    };
  },

  async loginStaff(
    passcode: string,
    operatorName: string,
    role: 'ADMIN' | 'KASIR'
  ): Promise<StaffSession> {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ passcode, operatorName, role }),
    });
    const data = await parseJsonResponse(res);
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Login staf gagal.');
    }
    return {
      token: data.token,
      operatorName: data.operatorName,
      role: data.role,
      expiresAt: data.expiresAt,
    };
  },

  async logoutStaff(token: string) {
    await fetch('/api/auth/logout', {
      method: 'POST',
      headers: authHeaders(token),
    }).catch(() => undefined);
  },

  /* ---------------- STAFF DATA & GAS ---------------- */
  async fetchStaffDataset(token: string, force = false): Promise<StaffDataset> {
    const res = await fetch(`/api/gas/fetch-all${force ? '?force=1' : ''}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await parseJsonResponse(res);
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Gagal memuat data operasional Google Sheets.');
    }
    return {
      products: data.products || [],
      todayTransactions: data.todayTransactions || [],
      salesHistory: data.salesHistory || [],
      barangMasukList: data.barangMasukList || [],
      pengeluaranLainList: data.pengeluaranLainList || [],
      lastSynced: data.lastSynced || null,
      source: data.source || 'cache',
    };
  },

  async fetchOnlineOrders(token: string): Promise<OnlineOrder[]> {
    const res = await fetch('/api/orders', {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await parseJsonResponse(res);
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Gagal memuat antrean pesanan online.');
    }
    return data.orders || [];
  },

  async updateOnlineOrderStatus(
    token: string,
    orderId: string,
    status: OnlineOrderStatus,
    processedTransactionId?: string
  ): Promise<OnlineOrder> {
    const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}/status`, {
      method: 'PATCH',
      headers: authHeaders(token),
      body: JSON.stringify({ status, processedTransactionId }),
    });
    const data = await parseJsonResponse(res);
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Gagal memperbarui status pesanan.');
    }
    return data.order;
  },

  async saveTransaction(token: string, transaction: TransactionReceipt) {
    const res = await fetch('/api/gas/transaction', {
      method: 'POST',
      headers: authHeaders(token),
      body: JSON.stringify(transaction),
    });
    return parseJsonResponse(res);
  },

  async deleteTransaction(token: string, transactionId: string, reason: string) {
    const res = await fetch('/api/gas/delete-transaction', {
      method: 'POST',
      headers: authHeaders(token),
      body: JSON.stringify({ transactionId, reason }),
    });
    return parseJsonResponse(res);
  },

  async recordBarangMasuk(token: string, entry: Record<string, unknown>) {
    const res = await fetch('/api/gas/barang-masuk', {
      method: 'POST',
      headers: authHeaders(token),
      body: JSON.stringify(entry),
    });
    return parseJsonResponse(res);
  },

  async updateStock(token: string, sku: string, delta: number, reason: string) {
    const res = await fetch('/api/gas/update-stock', {
      method: 'POST',
      headers: authHeaders(token),
      body: JSON.stringify({ sku, delta, reason }),
    });
    return parseJsonResponse(res);
  },

  async addProduct(token: string, product: Record<string, unknown>) {
    const res = await fetch('/api/gas/add-product', {
      method: 'POST',
      headers: authHeaders(token),
      body: JSON.stringify(product),
    });
    return parseJsonResponse(res);
  },

  async updateProduct(token: string, product: Record<string, unknown>) {
    const res = await fetch('/api/gas/update-product', {
      method: 'POST',
      headers: authHeaders(token),
      body: JSON.stringify(product),
    });
    return parseJsonResponse(res);
  },

  async recordFinanceEntry(token: string, entry: Record<string, unknown>) {
    const res = await fetch('/api/gas/pengeluaran-lain', {
      method: 'POST',
      headers: authHeaders(token),
      body: JSON.stringify(entry),
    });
    return parseJsonResponse(res);
  },

  async deleteFinanceEntry(token: string, rowNumber: number) {
    const res = await fetch('/api/gas/pengeluaran-lain/delete', {
      method: 'POST',
      headers: authHeaders(token),
      body: JSON.stringify({ rowNumber }),
    });
    return parseJsonResponse(res);
  },

  async getGasStatus(token: string): Promise<GasStatusInfo> {
    const res = await fetch('/api/gas/status', {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await parseJsonResponse(res);
    if (!res.ok || !data.success) throw new Error(data.message || 'Gagal memuat status GAS.');
    return data;
  },

  async pingGas(token: string) {
    const res = await fetch('/api/gas/ping', {
      headers: { Authorization: `Bearer ${token}` },
    });
    return parseJsonResponse(res);
  },

  async configureGas(token: string, webAppUrl: string, setAsPrimary = true) {
    const res = await fetch('/api/gas/configure', {
      method: 'POST',
      headers: authHeaders(token),
      body: JSON.stringify({ webAppUrl, setAsPrimary }),
    });
    return parseJsonResponse(res);
  },

  async fillCategories(token: string) {
    const res = await fetch('/api/gas/fill-categories', {
      method: 'POST',
      headers: authHeaders(token),
      body: JSON.stringify({}),
    });
    return parseJsonResponse(res);
  },

  async cleanDuplicates(token: string) {
    const res = await fetch('/api/gas/clean-duplicates', {
      method: 'POST',
      headers: authHeaders(token),
      body: JSON.stringify({}),
    });
    return parseJsonResponse(res);
  },

  async testWriteDelete(token: string) {
    const res = await fetch('/api/gas/test-write-delete', {
      method: 'POST',
      headers: authHeaders(token),
      body: JSON.stringify({}),
    });
    return parseJsonResponse(res);
  },

  async getOpsState(token: string): Promise<{
    shifts: ShiftRecord[];
    monthlyTarget: { targetAmount: number; month: string; updatedAt: string };
  }> {
    const res = await fetch('/api/ops/state', {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await parseJsonResponse(res);
    if (!res.ok || !data.success) throw new Error(data.message || 'Gagal memuat status shift.');
    return data.state;
  },

  async saveShift(token: string, shift: ShiftRecord) {
    const res = await fetch('/api/ops/shifts', {
      method: 'POST',
      headers: authHeaders(token),
      body: JSON.stringify(shift),
    });
    return parseJsonResponse(res);
  },

  async saveMonthlyTarget(token: string, targetAmount: number, month: string) {
    const res = await fetch('/api/ops/target', {
      method: 'POST',
      headers: authHeaders(token),
      body: JSON.stringify({ targetAmount, month }),
    });
    return parseJsonResponse(res);
  },
};
