import {
  formatPaymentCountdown,
  getOrderCreatedAtTimestamp,
  isPaymentExpired,
  PAYMENT_TIMEOUT_MS
} from '../src/shakilamvp.js';

describe('Masa tunggu pembayaran', () => {
  const createdAt = Date.parse('2026-12-16T10:00:00.000Z');

  test('memulai hitung mundur 24 jam dari waktu pembuatan pesanan', () => {
    expect(PAYMENT_TIMEOUT_MS).toBe(24 * 60 * 60 * 1000);
    expect(formatPaymentCountdown(new Date(createdAt), createdAt)).toBe('1440:00');
    expect(formatPaymentCountdown(new Date(createdAt), createdAt + 22 * 60 * 60 * 1000 + 59 * 60 * 1000 + 59 * 1000))
      .toBe('60:01');
  });

  test('menghasilkan MM:SS yang akurat dan tidak mengulang saat waktu acuan bergerak', () => {
    const refreshedAt = createdAt + 30 * 60 * 1000;
    expect(formatPaymentCountdown(new Date(createdAt), refreshedAt)).toBe('1410:00');
    expect(formatPaymentCountdown(new Date(createdAt), refreshedAt + 1000)).toBe('1409:59');
    expect(formatPaymentCountdown('waktu tidak valid', refreshedAt)).toBe('--:--');
  });

  test('tidak kedaluwarsa sebelum 24 jam dan kedaluwarsa tepat pada batasnya', () => {
    expect(isPaymentExpired(new Date(createdAt), createdAt + PAYMENT_TIMEOUT_MS - 1)).toBe(false);
    expect(isPaymentExpired(new Date(createdAt), createdAt + PAYMENT_TIMEOUT_MS)).toBe(true);
    expect(isPaymentExpired('waktu tidak valid', createdAt + PAYMENT_TIMEOUT_MS)).toBe(false);
    expect(isPaymentExpired(null, createdAt + PAYMENT_TIMEOUT_MS)).toBe(false);

    const localFallback = getOrderCreatedAtTimestamp(null, createdAt);
    expect(isPaymentExpired(localFallback, createdAt + PAYMENT_TIMEOUT_MS - 1)).toBe(false);
    expect(isPaymentExpired(localFallback, createdAt + PAYMENT_TIMEOUT_MS)).toBe(true);
  });

  test('membaca waktu ISO dan Firestore Timestamp tanpa mengubah titik awal', () => {
    expect(getOrderCreatedAtTimestamp(new Date(createdAt).toISOString())).toBe(createdAt);
    expect(getOrderCreatedAtTimestamp({ toMillis: () => createdAt })).toBe(createdAt);
    expect(getOrderCreatedAtTimestamp(null, createdAt)).toBe(createdAt);
    expect(getOrderCreatedAtTimestamp(undefined, createdAt)).toBe(createdAt);
    expect(getOrderCreatedAtTimestamp(null)).toBeNaN();
    expect(getOrderCreatedAtTimestamp(createdAt)).toBe(createdAt);
  });
});
