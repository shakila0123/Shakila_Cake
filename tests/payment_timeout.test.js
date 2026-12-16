import {
  formatPaymentCountdown,
  getPaymentDeadline,
  getTimestampMillis,
  isPaymentDeadlineExpired,
  isPaymentWaitingStatus,
  PAYMENT_TIMEOUT_MS
} from '../src/shakilamvp.js';

describe('Masa tunggu pembayaran', () => {
  const createdAt = Date.parse('2026-12-16T10:00:00.000Z');
  const paymentWaitingStartedAt = createdAt + 5 * 60 * 60 * 1000;

  test('memulai batas 30 menit dari saat status Menunggu Pembayaran dipilih', () => {
    const deadline = getPaymentDeadline({
      createdAt,
      paymentWaitingStartedAt
    });

    expect(PAYMENT_TIMEOUT_MS).toBe(30 * 60 * 1000);
    expect(deadline).toBe(paymentWaitingStartedAt + PAYMENT_TIMEOUT_MS);
    expect(formatPaymentCountdown(deadline, paymentWaitingStartedAt)).toBe('30:00');
    expect(formatPaymentCountdown(deadline, paymentWaitingStartedAt + 29 * 60 * 1000 + 31 * 1000))
      .toBe('00:29');
  });

  test('menggunakan paymentDeadline tersimpan dan fallback lokal saat belum ada deadline', () => {
    const localNow = paymentWaitingStartedAt + 1000;
    expect(getPaymentDeadline({ paymentDeadline: localNow + PAYMENT_TIMEOUT_MS }, createdAt))
      .toBe(localNow + PAYMENT_TIMEOUT_MS);
    expect(getPaymentDeadline({}, localNow)).toBe(localNow + PAYMENT_TIMEOUT_MS);
    expect(getPaymentDeadline({
      status: 'Menunggu Pembayaran',
      createdAt: createdAt - 10 * 60 * 60 * 1000
    }, localNow)).toBe(localNow + PAYMENT_TIMEOUT_MS);
    expect(getPaymentDeadline({}, Number.NaN)).toBeNaN();
  });

  test('tidak kedaluwarsa sebelum deadline dan kedaluwarsa tepat pada waktunya', () => {
    const deadline = paymentWaitingStartedAt + PAYMENT_TIMEOUT_MS;
    expect(isPaymentDeadlineExpired(deadline, deadline - 1)).toBe(false);
    expect(isPaymentDeadlineExpired(deadline, deadline)).toBe(true);
    expect(isPaymentDeadlineExpired(null, deadline)).toBe(false);
    expect(formatPaymentCountdown('waktu tidak valid', paymentWaitingStartedAt)).toBe('--:--');
  });

  test('mengenali status baru dan lama tanpa membedakan kapitalisasi/spasi', () => {
    expect(isPaymentWaitingStatus('Menunggu Pembayaran')).toBe(true);
    expect(isPaymentWaitingStatus('menunggu_pembayaran')).toBe(true);
    expect(isPaymentWaitingStatus('diproses')).toBe(false);
  });

  test('membaca timestamp milidetik, ISO, Date, dan Firestore Timestamp', () => {
    expect(getTimestampMillis(paymentWaitingStartedAt)).toBe(paymentWaitingStartedAt);
    expect(getTimestampMillis(new Date(paymentWaitingStartedAt).toISOString())).toBe(paymentWaitingStartedAt);
    expect(getTimestampMillis(new Date(paymentWaitingStartedAt))).toBe(paymentWaitingStartedAt);
    expect(getTimestampMillis({ toMillis: () => paymentWaitingStartedAt })).toBe(paymentWaitingStartedAt);
  });
});
