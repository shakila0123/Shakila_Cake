import { calculateOrderPrice, CANDLE_PRICE } from '../src/shakilamvp.js';

describe('MVP 2: Kalkulasi Harga Kustomisasi Kue', () => {
  const basePrice = 150000;

  test('Harus menghitung harga ukuran standar (16cm) tanpa lilin dengan benar', () => {
    const calculation = calculateOrderPrice({ basePrice, size: '16cm', candleCount: 0 });
    expect(calculation.cakePrice).toBe(150000);
    expect(calculation.candleTotal).toBe(0);
    expect(calculation.totalPrice).toBe(150000);
  });

  test('Harus mengalikan harga dengan faktor ukuran 20cm dan menambah biaya lilin', () => {
    const calculation = calculateOrderPrice({
      basePrice,
      size: '20cm',
      candleCount: 3,
      greetingText: 'Selamat Ultah Ayah'
    });
    // 150000 * 1.35 = 202500, lilin 3 * 5000 = 15000 -> Total: 217500
    expect(calculation.cakePrice).toBe(202500);
    expect(calculation.candleTotal).toBe(15000);
    expect(calculation.totalPrice).toBe(217500);
  });

  test('Harus menghitung ukuran kategori lain dengan pengali harga yang benar', () => {
    expect(calculateOrderPrice({ basePrice, size: 'brownies-20x10' }).cakePrice).toBe(basePrice);
    expect(calculateOrderPrice({ basePrice, size: 'brownies-20x20' }).cakePrice).toBe(basePrice * 2);
    expect(calculateOrderPrice({ basePrice, size: 'pie-buah-box-20' }).cakePrice).toBe(basePrice * 2);
    expect(calculateOrderPrice({ basePrice, size: 'bolu-gulung-24cm' }).cakePrice).toBe(basePrice);
    expect(calculateOrderPrice({ basePrice, size: 'bolu-20cm' }).cakePrice).toBe(basePrice);
  });

  test('Harus melempar error jika teks ucapan melebihi batas 35 karakter', () => {
    const longGreeting = 'Selamat ulang tahun yang ke-25 untuk sahabat terbaikku sepanjang masa!';
    expect(() => {
      calculateOrderPrice({ basePrice, size: '16cm', greetingText: longGreeting });
    }).toThrow('Tulisan ucapan maksimal 35 karakter');
  });

  test('Harus melempar error jika harga dasar kue negatif atau bukan angka', () => {
    expect(() => calculateOrderPrice({ basePrice: -10000 })).toThrow('Harga dasar kue tidak valid');
    expect(() => calculateOrderPrice({ basePrice: 'gratis' })).toThrow('Harga dasar kue tidak valid');
    expect(() => calculateOrderPrice({ basePrice: Number.NaN })).toThrow('Harga dasar kue tidak valid');
    expect(() => calculateOrderPrice({ basePrice: 100.5 })).toThrow('Harga dasar kue tidak valid');
  });

  test('Harus menolak hasil kalkulasi harga yang melampaui integer aman', () => {
    expect(() => calculateOrderPrice({
      basePrice: Number.MAX_SAFE_INTEGER,
      size: 'brownies-20x20'
    })).toThrow('Total harga pesanan melebihi batas yang didukung');
  });

  test('Harus menolak jumlah lilin yang bukan bilangan bulat atau melebihi batas', () => {
    expect(() => calculateOrderPrice({ basePrice, candleCount: 1.5 })).toThrow('Jumlah lilin harus bilangan bulat non-negatif');
    expect(() => calculateOrderPrice({ basePrice, candleCount: 21 })).toThrow('Jumlah lilin harus bilangan bulat non-negatif');
  });
});
