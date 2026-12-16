import { filterOrdersByProduct, isCancelledOrderStatus } from '../src/shakilamvp.js';

describe('Filter dan aksi rekap pesanan admin', () => {
  const orders = [
    { productName: ' Black Forest ', pickupAt: '2026-12-18T10:00:00.000Z' },
    { productName: 'Brownies', pickupAt: '2026-12-18T11:00:00.000Z' },
    { productName: 'Black Forest', pickupAt: '2026-12-18T12:00:00.000Z' }
  ];

  test('menyaring berdasarkan produk tanpa mengubah urutan jadwal', () => {
    expect(filterOrdersByProduct(orders, 'Black Forest')).toEqual([orders[0], orders[2]]);
    expect(filterOrdersByProduct(orders)).toEqual(orders);
    expect(filterOrdersByProduct(null, 'Black Forest')).toEqual([]);
  });

  test('mengizinkan penghapusan hanya untuk status Cancel atau Dibatalkan', () => {
    expect(isCancelledOrderStatus('cancel')).toBe(true);
    expect(isCancelledOrderStatus(' CANCEL ')).toBe(true);
    expect(isCancelledOrderStatus('Dibatalkan')).toBe(true);
    expect(isCancelledOrderStatus('diproses')).toBe(false);
    expect(isCancelledOrderStatus(null)).toBe(false);
  });
});
