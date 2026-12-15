import { createClient, SupabaseClient, RealtimeChannel } from '@supabase/supabase-js';
import { Product, Order, GroupBuyPool, User, PlatformReport } from '../types/agridirect';

// Reads from import.meta.env (supports Vite standard variables)
const getSupabaseEnv = () => {
  const metaEnv = (import.meta as any).env || {};
  let url = (metaEnv.VITE_SUPABASE_URL || '').trim();
  let key = (metaEnv.VITE_SUPABASE_ANON_KEY || metaEnv.VITE_SUPABASE_PUBLISHABLE_KEY || '').trim();

  if (url && !url.startsWith('http://') && !url.startsWith('https://')) {
    url = `https://${url}.supabase.co`;
  }

  return { url, key };
};

export const isSecretKeyProvided = (): boolean => {
  const { key } = getSupabaseEnv();
  return key.startsWith('sb_secret_');
};

export const isSupabaseConfigured = (): boolean => {
  const { url, key } = getSupabaseEnv();
  return Boolean(url && key && url.includes('supabase.co') && !key.startsWith('sb_secret_'));
};

let clientInstance: SupabaseClient | null = null;

export const getSupabaseClient = (): SupabaseClient | null => {
  const { url, key } = getSupabaseEnv();
  if (!url || !key) return null;

  // Guard against browser crashes when a Supabase secret key is accidentally configured in client env
  if (typeof window !== 'undefined' && key.startsWith('sb_secret_')) {
    console.warn(
      'Supabase client disabled in browser: VITE_SUPABASE_ANON_KEY is set to a secret key (sb_secret_*). Use the public anon or sb_publishable_* key instead.'
    );
    return null;
  }

  if (!clientInstance) {
    clientInstance = createClient(url, key, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    });
  }
  return clientInstance;
};

export const supabase = getSupabaseClient();

// -----------------------------------------------------------------------------
// Row Mappers (PostgreSQL snake_case <-> TypeScript camelCase)
// -----------------------------------------------------------------------------

function mapDbUserToApp(row: any): User {
  return {
    id: row.id,
    role: row.role,
    name: row.name,
    phone: row.phone,
    username: row.username ?? undefined,
    password: row.password ?? undefined,
    preferredLanguage: row.preferred_language || 'en',
    locationName: row.location_name,
    pincode: row.pincode,
    lat: Number(row.lat) || 15.3647,
    lng: Number(row.lng) || 75.124,
    kycDocumentId: row.kyc_document_id ?? undefined,
    isVerified: Boolean(row.is_verified),
    upiId: row.upi_id ?? undefined,
    email: row.email ?? undefined,
    avatarUrl: row.avatar_url ?? undefined,
    authProvider: row.auth_provider || 'LOCAL',
  };
}

function mapAppUserToDb(user: User) {
  return {
    id: user.id,
    role: user.role,
    name: user.name,
    phone: user.phone,
    username: user.username || null,
    password: user.password || null,
    preferred_language: user.preferredLanguage || 'en',
    location_name: user.locationName,
    pincode: user.pincode,
    lat: user.lat,
    lng: user.lng,
    kyc_document_id: user.kycDocumentId || null,
    is_verified: user.isVerified,
    upi_id: user.upiId || null,
    email: user.email || null,
    avatar_url: user.avatarUrl || null,
    auth_provider: user.authProvider || 'LOCAL',
  };
}

function mapDbProductToApp(row: any): Product {
  return {
    id: row.id,
    farmerId: row.farmer_id,
    farmerName: row.farmer_name,
    farmerPhone: row.farmer_phone,
    farmerVerified: Boolean(row.farmer_verified),
    category: row.category,
    title: row.title,
    description: row.description,
    photoUrl: row.photo_url,
    harvestMonthYear: row.harvest_month_year,
    qualityGrade: row.quality_grade,
    shelfLifeMonths: Number(row.shelf_life_months),
    availableStockKg: Number(row.available_stock_kg),
    wholesaleBenchmarkPerKg: Number(row.wholesale_benchmark_per_kg),
    marketRetailBenchmarkPerKg: Number(row.market_retail_benchmark_per_kg),
    normalPricePerKg: Number(row.normal_price_per_kg),
    bulkPricePerKg: Number(row.bulk_price_per_kg),
    bulkMinQuantityKg: Number(row.bulk_min_quantity_kg),
    bulkMaxQuantityKg: Number(row.bulk_max_quantity_kg),
    pickupLocationName: row.pickup_location_name,
    pickupPincode: row.pickup_pincode,
    pickupLat: Number(row.pickup_lat),
    pickupLng: Number(row.pickup_lng),
    homeDeliveryAvailable: Boolean(row.home_delivery_available),
    deliveryBaseFee: Number(row.delivery_base_fee),
    deliveryRatePerKm: Number(row.delivery_rate_per_km),
    deliveryRatePerKg: Number(row.delivery_rate_per_kg),
    maxDeliveryRadiusKm: Number(row.max_delivery_radius_km),
    isApprovedByAdmin: Boolean(row.is_approved_by_admin),
    isAiVerified: row.is_ai_verified ?? true,
    aiVerificationDetails: row.ai_verification_details ?? undefined,
  };
}

function mapAppProductToDb(product: Product) {
  return {
    id: product.id,
    farmer_id: product.farmerId,
    farmer_name: product.farmerName,
    farmer_phone: product.farmerPhone,
    farmer_verified: product.farmerVerified,
    category: product.category,
    title: product.title,
    description: product.description,
    photo_url: product.photoUrl,
    harvest_month_year: product.harvestMonthYear,
    quality_grade: product.qualityGrade,
    shelf_life_months: product.shelfLifeMonths,
    available_stock_kg: product.availableStockKg,
    wholesale_benchmark_per_kg: product.wholesaleBenchmarkPerKg,
    market_retail_benchmark_per_kg: product.marketRetailBenchmarkPerKg,
    normal_price_per_kg: product.normalPricePerKg,
    bulk_price_per_kg: product.bulkPricePerKg,
    bulk_min_quantity_kg: product.bulkMinQuantityKg,
    bulk_max_quantity_kg: product.bulkMaxQuantityKg,
    pickup_location_name: product.pickupLocationName,
    pickup_pincode: product.pickupPincode,
    pickup_lat: product.pickupLat,
    pickup_lng: product.pickupLng,
    home_delivery_available: product.homeDeliveryAvailable,
    delivery_base_fee: product.deliveryBaseFee,
    delivery_rate_per_km: product.deliveryRatePerKm,
    delivery_rate_per_kg: product.deliveryRatePerKg,
    max_delivery_radius_km: product.maxDeliveryRadiusKm,
    is_approved_by_admin: product.isApprovedByAdmin,
    is_ai_verified: product.isAiVerified ?? true,
    ai_verification_details: product.aiVerificationDetails ?? null,
  };
}

function mapDbPoolToApp(row: any): GroupBuyPool {
  return {
    id: row.id,
    productId: row.product_id,
    hostBuyerId: row.host_buyer_id,
    hostBuyerName: row.host_buyer_name,
    localityName: row.locality_name,
    localityPincode: row.locality_pincode,
    dropOffAddress: row.drop_off_address,
    targetQuantityKg: Number(row.target_quantity_kg),
    maxQuantityKg: row.max_quantity_kg != null ? Number(row.max_quantity_kg) : undefined,
    currentQuantityKg: Number(row.current_quantity_kg),
    unitBulkPrice: Number(row.unit_bulk_price),
    fulfillmentType: row.fulfillment_type,
    estimatedDeliveryFeeTotal: Number(row.estimated_delivery_fee_total),
    status: row.status,
    expiresAt: row.expires_at,
    participants: Array.isArray(row.participants) ? row.participants : [],
  };
}

function mapAppPoolToDb(pool: GroupBuyPool) {
  return {
    id: pool.id,
    product_id: pool.productId,
    host_buyer_id: pool.hostBuyerId,
    host_buyer_name: pool.hostBuyerName,
    locality_name: pool.localityName,
    locality_pincode: pool.localityPincode,
    drop_off_address: pool.dropOffAddress,
    target_quantity_kg: pool.targetQuantityKg,
    max_quantity_kg: pool.maxQuantityKg ?? null,
    current_quantity_kg: pool.currentQuantityKg,
    unit_bulk_price: pool.unitBulkPrice,
    fulfillment_type: pool.fulfillmentType,
    estimated_delivery_fee_total: pool.estimatedDeliveryFeeTotal,
    status: pool.status,
    expires_at: pool.expiresAt,
    participants: pool.participants,
  };
}

function mapDbOrderToApp(row: any): Order {
  return {
    id: row.id,
    buyerId: row.buyer_id,
    buyerName: row.buyer_name,
    farmerId: row.farmer_id,
    farmerName: row.farmer_name,
    productId: row.product_id,
    productTitle: row.product_title,
    orderType: row.order_type,
    poolId: row.pool_id ?? undefined,
    quantityKg: Number(row.quantity_kg),
    unitPriceApplied: Number(row.unit_price_applied),
    subtotalAmount: Number(row.subtotal_amount),
    fulfillmentType: row.fulfillment_type,
    farmerDeliveryApproval: row.farmer_delivery_approval,
    buyerAddress: row.buyer_address,
    distanceKm: Number(row.distance_km),
    deliveryFee: Number(row.delivery_fee),
    totalAmount: Number(row.total_amount),
    status: row.status,
    createdAt: row.created_at,
    deliveredAt: row.delivered_at ?? undefined,
    escrowReleaseAt: row.escrow_release_at ?? undefined,
    disputeReason: row.dispute_reason ?? undefined,
    disputePhotoUrl: row.dispute_photo_url ?? undefined,
  };
}

function mapAppOrderToDb(order: Order) {
  return {
    id: order.id,
    buyer_id: order.buyerId,
    buyer_name: order.buyerName,
    farmer_id: order.farmerId,
    farmer_name: order.farmerName,
    product_id: order.productId,
    product_title: order.productTitle,
    order_type: order.orderType,
    pool_id: order.poolId ?? null,
    quantity_kg: order.quantityKg,
    unit_price_applied: order.unitPriceApplied,
    subtotal_amount: order.subtotalAmount,
    fulfillment_type: order.fulfillmentType,
    farmer_delivery_approval: order.farmerDeliveryApproval,
    buyer_address: order.buyerAddress,
    distance_km: order.distanceKm,
    delivery_fee: order.deliveryFee,
    total_amount: order.totalAmount,
    status: order.status,
    created_at: order.createdAt,
    delivered_at: order.deliveredAt ?? null,
    escrow_release_at: order.escrowReleaseAt ?? null,
    dispute_reason: order.disputeReason ?? null,
    dispute_photo_url: order.disputePhotoUrl ?? null,
  };
}

function mapDbReportToApp(row: any): PlatformReport {
  return {
    id: row.id,
    reporterId: row.reporter_id,
    reporterName: row.reporter_name,
    reporterRole: row.reporter_role,
    reporterPhone: row.reporter_phone ?? undefined,
    targetType: row.target_type,
    targetId: row.target_id ?? undefined,
    targetName: row.target_name ?? undefined,
    category: row.category,
    severity: row.severity,
    title: row.title,
    description: row.description,
    evidencePhotoUrl: row.evidence_photo_url ?? undefined,
    status: row.status,
    adminNotes: row.admin_notes ?? undefined,
    createdAt: row.created_at,
    resolvedAt: row.resolved_at ?? undefined,
  };
}

function mapAppReportToDb(report: PlatformReport) {
  return {
    id: report.id,
    reporter_id: report.reporterId,
    reporter_name: report.reporterName,
    reporter_role: report.reporterRole,
    reporter_phone: report.reporterPhone ?? null,
    target_type: report.targetType,
    target_id: report.targetId ?? null,
    target_name: report.targetName ?? null,
    category: report.category,
    severity: report.severity,
    title: report.title,
    description: report.description,
    evidence_photo_url: report.evidencePhotoUrl ?? null,
    status: report.status,
    admin_notes: report.adminNotes ?? null,
    created_at: report.createdAt,
    resolved_at: report.resolvedAt ?? null,
  };
}

// -----------------------------------------------------------------------------
// Cloud Hydration & Seeding
// -----------------------------------------------------------------------------

export interface CloudSnapshot {
  ok: boolean;
  error?: string;
  users?: User[];
  products?: Product[];
  pools?: GroupBuyPool[];
  orders?: Order[];
  reports?: PlatformReport[];
}

function formatSupabaseError(err: any): string {
  const msg = String(err?.message || err || 'Unknown Supabase error');
  if (msg.includes('526') || msg.includes('hibernation-pool') || msg.includes('Invalid SSL certificate')) {
    return 'Supabase project is paused/hibernating (HTTP 526). Resume it in Supabase Dashboard.';
  }
  if (msg.includes('relation') && msg.includes('does not exist')) {
    return 'Database tables missing. Run supabase_schema.sql in Supabase SQL Editor.';
  }
  return msg.slice(0, 140);
}

/**
 * Fetch all application tables from Supabase Postgres
 */
export async function fetchAllFromDb(): Promise<CloudSnapshot> {
  if (isSecretKeyProvided()) {
    return {
      ok: false,
      error: 'VITE_SUPABASE_ANON_KEY uses a secret key (sb_secret_*). Replace with your public anon / publishable key.',
    };
  }

  const client = getSupabaseClient();
  if (!client) {
    return { ok: false, error: 'Supabase environment variables are not configured.' };
  }

  try {
    const [usersRes, productsRes, poolsRes, ordersRes, reportsRes] = await Promise.all([
      client.from('users').select('*').order('created_at', { ascending: false }),
      client.from('products').select('*').order('created_at', { ascending: false }),
      client.from('group_buy_pools').select('*').order('created_at', { ascending: false }),
      client.from('orders').select('*').order('created_at', { ascending: false }),
      client.from('platform_reports').select('*').order('created_at', { ascending: false }),
    ]);

    const firstError =
      usersRes.error || productsRes.error || poolsRes.error || ordersRes.error || reportsRes.error;

    if (firstError) {
      return { ok: false, error: formatSupabaseError(firstError) };
    }

    return {
      ok: true,
      users: (usersRes.data || []).map(mapDbUserToApp),
      products: (productsRes.data || []).map(mapDbProductToApp),
      pools: (poolsRes.data || []).map(mapDbPoolToApp),
      orders: (ordersRes.data || []).map(mapDbOrderToApp),
      reports: (reportsRes.data || []).map(mapDbReportToApp),
    };
  } catch (err) {
    return { ok: false, error: formatSupabaseError(err) };
  }
}

/**
 * Seed initial Karnataka demo records into Supabase without overwriting existing DB records
 */
export async function seedMissingRecordsToDb(seed: {
  users: User[];
  products: Product[];
  pools: GroupBuyPool[];
  orders: Order[];
  reports: PlatformReport[];
}): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;

  try {
    if (seed.users.length > 0) {
      await client
        .from('users')
        .upsert(seed.users.map(mapAppUserToDb), { onConflict: 'id', ignoreDuplicates: true });
    }
    if (seed.products.length > 0) {
      await client
        .from('products')
        .upsert(seed.products.map(mapAppProductToDb), { onConflict: 'id', ignoreDuplicates: true });
    }
    if (seed.pools.length > 0) {
      await client
        .from('group_buy_pools')
        .upsert(seed.pools.map(mapAppPoolToDb), { onConflict: 'id', ignoreDuplicates: true });
    }
    if (seed.orders.length > 0) {
      await client
        .from('orders')
        .upsert(seed.orders.map(mapAppOrderToDb), { onConflict: 'id', ignoreDuplicates: true });
    }
    if (seed.reports.length > 0) {
      await client
        .from('platform_reports')
        .upsert(seed.reports.map(mapAppReportToDb), { onConflict: 'id', ignoreDuplicates: true });
    }
    return true;
  } catch {
    return false;
  }
}

// -----------------------------------------------------------------------------
// Entity Mutations (Users, Products, Orders, Pools, Reports)
// -----------------------------------------------------------------------------

/**
 * User Database Sync (Registration, Google Sign-In, Profile Updates)
 */
export async function syncUserToDb(user: User): Promise<{ ok: boolean; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, error: 'Supabase client unavailable' };

  try {
    const { error } = await client.from('users').upsert(mapAppUserToDb(user), { onConflict: 'id' });
    if (error) return { ok: false, error: formatSupabaseError(error) };
    return { ok: true };
  } catch (err) {
    return { ok: false, error: formatSupabaseError(err) };
  }
}

/**
 * Update Farmer KYC Verification Status in Supabase
 */
export async function syncFarmerKycToDb(farmerId: string, isVerified: boolean): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;

  try {
    const [userRes, prodRes] = await Promise.all([
      client.from('users').update({ is_verified: isVerified }).eq('id', farmerId),
      client.from('products').update({ farmer_verified: isVerified }).eq('farmer_id', farmerId),
    ]);
    return !userRes.error && !prodRes.error;
  } catch {
    return false;
  }
}

/**
 * Product Database Sync
 */
export async function syncProductToDb(product: Product): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;

  try {
    const { error } = await client
      .from('products')
      .upsert(mapAppProductToDb(product), { onConflict: 'id' });
    return !error;
  } catch {
    return false;
  }
}

/**
 * Order Database Sync
 */
export async function syncOrderToDb(order: Order): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;

  try {
    const { error } = await client
      .from('orders')
      .upsert(mapAppOrderToDb(order), { onConflict: 'id' });
    return !error;
  } catch {
    return false;
  }
}

/**
 * Group Buy Pool Database Sync
 */
export async function syncPoolToDb(pool: GroupBuyPool): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;

  try {
    const { error } = await client
      .from('group_buy_pools')
      .upsert(mapAppPoolToDb(pool), { onConflict: 'id' });
    return !error;
  } catch {
    return false;
  }
}

/**
 * Platform Reports Sync
 */
export async function syncReportToDb(report: PlatformReport): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;

  try {
    const { error } = await client
      .from('platform_reports')
      .upsert(mapAppReportToDb(report), { onConflict: 'id' });
    return !error;
  } catch {
    return false;
  }
}

/**
 * Subscribe to real-time Supabase changes across all tables
 */
export function subscribeToRealtimeUpdates(onChange: () => void): (() => void) | null {
  const client = getSupabaseClient();
  if (!client) return null;

  const channel: RealtimeChannel = client
    .channel('agridirect-live-sync')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'users' }, onChange)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'products' }, onChange)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'group_buy_pools' }, onChange)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, onChange)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'platform_reports' }, onChange)
    .subscribe();

  return () => {
    client.removeChannel(channel);
  };
}
