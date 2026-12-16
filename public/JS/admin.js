import { auth, db } from './firebase_config.js';
import { onAuthStateChanged, signOut } from 'https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js';
import {
    addDoc,
    collection,
    deleteDoc,
    doc,
    getDoc,
    onSnapshot,
    runTransaction,
    setDoc,
    updateDoc
} from 'https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js';
import {
    filterOrdersByProduct,
    formatPaymentCountdown,
    getPaymentDeadline,
    getTimestampMillis,
    isCancelledOrderStatus,
    isPaymentDeadlineExpired,
    isPaymentWaitingStatus,
    PAYMENT_TIMEOUT_MS,
    validateImageUpload,
    validateProductData
} from './shakilamvp.js';

// Catatan: Import Firebase Storage sudah dihapus total agar tidak memicu error CORS

const dashboardSection = document.getElementById('dashboard-section');
const btnLogout = document.getElementById('btn-logout');
const productForm = document.getElementById('add-product-form');
const imageInput = document.getElementById('prod-image');
const imagePreview = document.getElementById('prod-image-preview');
const uploadStatus = document.getElementById('upload-status');
const productError = document.getElementById('product-error');
const productList = document.getElementById('admin-product-list');
const orderList = document.getElementById('admin-order-list');
const orderProductFilter = document.getElementById('filterProdukRekap');
const cancelEditButton = document.getElementById('cancel-product-edit');
const accessError = document.getElementById('admin-access-error');
const submitButton = productForm.querySelector('button[type="submit"]');
const fallbackProductImageUrl = 'https://placehold.co/600x400?text=Shakila+Cake';
const orderStatusOptions = [
    { value: 'ACC', label: 'ACC' },
    { value: 'Menunggu Pembayaran', label: 'Menunggu Pembayaran' },
    { value: 'Diproses', label: 'Diproses' },
    { value: 'Cancel', label: 'Cancel' }
];
const orderStatusLabels = {
    acc: 'ACC',
    menunggu_pembayaran: 'Menunggu Pembayaran',
    diproses: 'Diproses',
    cancel: 'Cancel',
    dibatalkan: 'Dibatalkan',
    menunggu_konfirmasi: 'Menunggu Konfirmasi',
    selesai: 'Selesai'
};
const orderAutoCancelIntervalMs = 1000;
const autoCancelInProgress = new Set();
const paymentCountdowns = new Map();
const missingPaymentDeadlineFallbacks = new Map();
let stopOrdersListener;
let stopProductsListener;
let orderAutoCancelTimer;
let latestOrders = [];
let latestProducts = [];

orderProductFilter.addEventListener('change', renderOrderTable);

onAuthStateChanged(auth, async (user) => {
    if (!user) {
        window.location.replace('login.html');
        return;
    }
    btnLogout.classList.remove('hidden');
    try {
        const adminSnapshot = await getDoc(doc(db, 'admins', user.uid));
        if (!adminSnapshot.exists() || adminSnapshot.data().active !== true) {
            accessError.textContent = 'Akun ini belum diberi akses admin.';
            return;
        }
    } catch (error) {
        console.error('Gagal memeriksa akses admin:', error);
        accessError.textContent = 'Akses admin tidak dapat diverifikasi. Periksa koneksi dan konfigurasi Firebase.';
        return;
    }
    dashboardSection.classList.remove('hidden');
    loadAdminData();
});

btnLogout.addEventListener('click', async () => {
    btnLogout.disabled = true;
    try {
        await signOut(auth);
        window.location.replace('login.html');
    } catch (error) {
        console.error('Gagal logout:', error);
        alert('Logout gagal. Silakan coba kembali.');
        btnLogout.disabled = false;
    }
});

imageInput.addEventListener('change', () => {
    const file = imageInput.files[0];
    if (!file) {
        imagePreview.hidden = true;
        uploadStatus.textContent = '';
        return;
    }
    const result = validateImageUpload(file);
    if (!result.isValid) {
        imageInput.value = '';
        imagePreview.hidden = true;
        uploadStatus.textContent = result.message;
        return;
    }
    imagePreview.src = URL.createObjectURL(file);
    imagePreview.hidden = false;
    uploadStatus.textContent = 'Foto siap dikompres dan disimpan.';
});

productForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    productError.textContent = '';
    const productId = document.getElementById('prod-id').value;
    const name = document.getElementById('prod-name').value.trim();
    const category = document.getElementById('prod-category').value;
    const price = Number(document.getElementById('prod-price').value);
    const description = document.getElementById('prod-desc').value.trim();
    const imageFile = imageInput.files[0];
    const validation = validateProductData({ name, price, category });

    if (!validation.isValid) {
        productError.textContent = validation.errors.join('. ');
        return;
    }
    if (description.length > 500) {
        productError.textContent = 'Deskripsi produk maksimal 500 karakter.';
        return;
    }

    submitButton.disabled = true;
    submitButton.textContent = 'Menyimpan...';
    
    try {
        let finalImageUrl = fallbackProductImageUrl;

        if (imageFile) {
            uploadStatus.textContent = 'Memproses foto...';
            // Ubah gambar menjadi format Base64 (Teks) agar bisa disimpan di Firestore
            finalImageUrl = await convertImageToBase64(imageFile);
        } else if (productId) {
            // Jika sedang edit tapi tidak ganti foto, pertahankan foto lama
            const oldProduct = await importProduct(productId);
            if (oldProduct.imageUrl) {
                finalImageUrl = oldProduct.imageUrl;
            }
        }

        const productData = { 
            name, 
            category, 
            price, 
            description, 
            isActive: true, 
            imageUrl: finalImageUrl 
        };

        if (productId) {
            await setDoc(doc(db, 'products', productId), productData);
        } else {
            await addDoc(collection(db, 'products'), productData);
        }
        
        resetProductForm();
        uploadStatus.textContent = 'Produk berhasil disimpan!';
    } catch (error) {
        console.error('Gagal menyimpan produk:', error);
        productError.textContent = error.message || 'Gagal menyimpan produk. Periksa koneksi Firestore.';
        uploadStatus.textContent = '';
    } finally {
        submitButton.disabled = false;
        submitButton.textContent = document.getElementById('prod-id').value ? 'Simpan Perubahan' : 'Simpan Produk';
    }
});

// FUNGSI BARU: Mengubah gambar menjadi format teks (Base64) dengan kompresi Canvas
function convertImageToBase64(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = (event) => {
            const img = new Image();
            img.src = event.target.result;
            img.onload = () => {
                const canvas = document.createElement('canvas');
                const maxDimension = 800; // Maksimal lebar/tinggi 800px agar aman di Firestore
                const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
                canvas.width = Math.max(1, Math.round(img.width * scale));
                canvas.height = Math.max(1, Math.round(img.height * scale));

                const context = canvas.getContext('2d');
                context.drawImage(img, 0, 0, canvas.width, canvas.height);
                
                // Kualitas 60% (0.6) untuk format JPEG agar ukuran Base64 sangat kecil
                resolve(canvas.toDataURL('image/jpeg', 0.6));
            };
            img.onerror = () => reject(new Error('Gagal membaca gambar.'));
        };
        reader.onerror = () => reject(new Error('Gagal memproses file foto.'));
    });
}

cancelEditButton.addEventListener('click', resetProductForm);

async function importProduct(productId) {
    const snapshot = await getDoc(doc(db, 'products', productId));
    if (!snapshot.exists()) throw new Error('Produk yang akan diedit tidak ditemukan.');
    return snapshot.data();
}

async function loadAdminData() {
    loadAdminProducts();
    loadOrders();
}

function loadAdminProducts() {
    if (stopProductsListener) stopProductsListener();
    productList.textContent = 'Memuat produk...';

    stopProductsListener = onSnapshot(collection(db, 'products'), (snapshot) => {
        const products = snapshot.docs.map((productSnapshot) => ({
            id: productSnapshot.id,
            ...productSnapshot.data()
        }));
        latestProducts = products;
        renderProductFilterOptions();

        productList.replaceChildren();
        if (!products.length) {
            productList.textContent = 'Belum ada produk.';
            return;
        }

        products.forEach((product) => {
            const card = document.createElement('article');
            card.className = 'product-card';
            const image = document.createElement('img');
            image.src = product.imageUrl || fallbackProductImageUrl;
            image.alt = product.name ? `Foto ${product.name}` : 'Foto produk';
            image.loading = 'lazy';
            image.addEventListener('error', () => {
                image.src = fallbackProductImageUrl;
            }, { once: true });

            const name = document.createElement('h3');
            name.textContent = product.name || 'Produk tanpa nama';
            const category = document.createElement('p');
            category.textContent = `Kategori: ${product.category || '-'}`;
            const price = document.createElement('p');
            price.textContent = `Harga: Rp ${Number(product.price || 0).toLocaleString('id-ID')}`;
            
            const editButton = document.createElement('button');
            editButton.type = 'button';
            editButton.className = 'btn-secondary';
            editButton.textContent = 'Edit';
            editButton.addEventListener('click', () => editProduct(product.id, product));
            
            const deleteButton = document.createElement('button');
            deleteButton.type = 'button';
            deleteButton.className = 'btn-danger';
            deleteButton.textContent = 'Hapus';
            deleteButton.addEventListener('click', () => deleteProduct(product.id, product));
            
            card.append(image, name, category, price, editButton, deleteButton);
            productList.appendChild(card);
        });
    }, (error) => {
        console.error('Gagal memuat produk admin:', error);
        productList.textContent = 'Produk gagal dimuat. Periksa koneksi dan aturan Firestore.';
    });
}

function loadOrders() {
    if (stopOrdersListener) stopOrdersListener();
    if (orderAutoCancelTimer) clearInterval(orderAutoCancelTimer);
    latestOrders = [];
    paymentCountdowns.clear();
    renderOrderMessage('Memuat rekap pesanan...');
    stopOrdersListener = onSnapshot(collection(db, 'orders'), (snapshot) => {
        latestOrders = snapshot.docs
            .map((item) => ({ id: item.id, ...item.data() }))
            .sort((first, second) => new Date(first.pickupAt).getTime() - new Date(second.pickupAt).getTime());
        const waitingOrderIds = new Set(
            latestOrders
                .filter((order) => isPaymentWaitingStatus(order.status))
                .map((order) => order.id)
        );
        missingPaymentDeadlineFallbacks.forEach((startedAt, orderId) => {
            if (!waitingOrderIds.has(orderId)) missingPaymentDeadlineFallbacks.delete(orderId);
        });
        latestOrders.forEach((order) => {
            if (isPaymentWaitingStatus(order.status)) {
                getOrderPaymentDeadline(order);
                void ensurePaymentDeadline(order);
            }
        });
        renderProductFilterOptions();
        void cancelExpiredUnpaidOrders(latestOrders);
        renderOrderTable();
    }, (error) => {
        console.error('Gagal memuat rekap pesanan:', error);
        renderOrderMessage('Rekap gagal dimuat. Periksa koneksi dan aturan Firestore.');
    });
    orderAutoCancelTimer = window.setInterval(() => {
        refreshPaymentCountdowns();
        void cancelExpiredUnpaidOrders(latestOrders);
    }, orderAutoCancelIntervalMs);
}

function renderProductFilterOptions() {
    const selectedProduct = orderProductFilter.value;
    const productNames = new Set(
        [...latestProducts, ...latestOrders]
            .map((item) => {
                if (typeof item.name === 'string') return item.name.trim();
                return typeof item.productName === 'string' ? item.productName.trim() : '';
            })
            .filter(Boolean)
    );
    const options = [new Option('Semua Produk', '')];
    [...productNames]
        .sort((first, second) => first.localeCompare(second, 'id'))
        .forEach((name) => options.push(new Option(name, name)));

    orderProductFilter.replaceChildren(...options);
    orderProductFilter.value = productNames.has(selectedProduct) ? selectedProduct : '';
}

function renderOrderTable() {
    orderList.replaceChildren();
    paymentCountdowns.clear();
    if (!latestOrders.length) {
        renderOrderMessage('Belum ada pesanan tercatat');
        return;
    }

    const selectedProduct = orderProductFilter.value;
    const visibleOrders = filterOrdersByProduct(latestOrders, selectedProduct);
    if (!visibleOrders.length) {
        renderOrderMessage('Tidak ada pesanan untuk produk ini.');
        return;
    }

    visibleOrders.forEach((order, index) => {
        const row = document.createElement('tr');
        appendOrderCell(row, String(index + 1), 'order-number');
        appendOrderCell(row, order.customerName || 'Pelanggan');
        appendOrderCell(row, order.productName || 'Produk');

        const date = new Date(order.pickupAt);
        appendOrderCell(row, Number.isNaN(date.getTime()) ? 'Jadwal tidak valid' : date.toLocaleString('id-ID'));
        appendOrderCell(row, [
            `Rasa: ${order.flavor || '-'}`,
            `Ukuran: ${getOrderSizeLabel(order.size)}`,
            `Lilin: ${order.candleCount ?? 0}`,
            `Ucapan: ${order.greetingText || '-'}`
        ].join('\n'), 'order-details');
        appendOrderCell(row, `Rp ${Number(order.totalPrice || 0).toLocaleString('id-ID')}`, 'order-total');

        const currentStatus = typeof order.status === 'string' && order.status
            ? order.status
            : 'menunggu_konfirmasi';
        const statusCell = document.createElement('td');
        const status = document.createElement('span');
        status.className = `order-status-badge order-status-badge--${getOrderStatusClass(currentStatus)}`;
        status.textContent = getOrderStatusLabel(currentStatus);
        statusCell.appendChild(status);
        if (isPaymentWaitingStatus(currentStatus)) {
            const countdown = document.createElement('span');
            countdown.className = 'order-payment-countdown';
            countdown.setAttribute('role', 'timer');
            countdown.setAttribute('aria-label', 'Sisa waktu pembayaran');
            const paymentDeadline = getOrderPaymentDeadline(order);
            if (Number.isFinite(paymentDeadline)) {
                paymentCountdowns.set(order.id, { element: countdown, paymentDeadline });
            } else {
                countdown.textContent = 'Waktu tidak tersedia';
            }
            statusCell.appendChild(countdown);
        }
        row.appendChild(statusCell);

        const actionCell = document.createElement('td');
        const statusSelect = document.createElement('select');
        statusSelect.setAttribute('aria-label', `Ubah status pesanan ${order.customerName || 'pelanggan'}`);

        const selectedStatus = getOrderStatusValue(currentStatus);
        if (!orderStatusOptions.some((option) => option.value === selectedStatus)) {
            const currentOption = document.createElement('option');
            currentOption.value = currentStatus;
            currentOption.textContent = `${getOrderStatusLabel(currentStatus)} (status saat ini)`;
            statusSelect.appendChild(currentOption);
        }
        orderStatusOptions.forEach(({ value, label }) => {
            const option = document.createElement('option');
            option.value = value;
            option.textContent = label;
            statusSelect.appendChild(option);
        });
        statusSelect.value = selectedStatus;
        const statusFeedback = document.createElement('p');
        statusFeedback.className = 'form-error';
        statusFeedback.setAttribute('role', 'status');
        statusFeedback.setAttribute('aria-live', 'polite');
        actionCell.append(statusSelect, statusFeedback);
        statusSelect.addEventListener('change', async () => {
            const nextStatus = statusSelect.value;
            statusSelect.disabled = true;
            statusFeedback.textContent = 'Menyimpan perubahan status...';
            try {
                const updates = { status: nextStatus };
                missingPaymentDeadlineFallbacks.delete(order.id);
                if (isPaymentWaitingStatus(nextStatus)) {
                    const paymentWaitingStartedAt = Date.now();
                    updates.paymentWaitingStartedAt = paymentWaitingStartedAt;
                    updates.paymentDeadline = paymentWaitingStartedAt + PAYMENT_TIMEOUT_MS;
                }
                await updateDoc(doc(db, 'orders', order.id), updates);
                statusFeedback.textContent = 'Status berhasil diperbarui.';
            } catch (error) {
                console.error(`Gagal mengubah status pesanan ${order.id}:`, error);
                statusSelect.value = selectedStatus;
                statusFeedback.textContent = 'Status gagal disimpan. Periksa koneksi dan aturan Firestore, lalu coba lagi.';
                window.alert('Status pesanan gagal disimpan. Periksa koneksi dan aturan Firestore, lalu coba lagi.');
            } finally {
                statusSelect.disabled = false;
            }
        });

        if (isCancelledOrderStatus(currentStatus)) {
            const deleteButton = document.createElement('button');
            deleteButton.type = 'button';
            deleteButton.className = 'btn-order-delete';
            deleteButton.textContent = 'Hapus';
            deleteButton.addEventListener('click', () => {
                void deleteCancelledOrder(order.id, order.customerName, statusFeedback, deleteButton);
            });
            actionCell.appendChild(deleteButton);
        }

        row.appendChild(actionCell);
        orderList.appendChild(row);
    });
    refreshPaymentCountdowns();
}

function refreshPaymentCountdowns(now = Date.now()) {
    paymentCountdowns.forEach(({ element, paymentDeadline }) => {
        element.textContent = formatPaymentCountdown(paymentDeadline, now);
    });
}

function getOrderPaymentDeadline(order) {
    const storedDeadline = getTimestampMillis(order.paymentDeadline);
    if (Number.isFinite(storedDeadline)) {
        missingPaymentDeadlineFallbacks.delete(order.id);
        return storedDeadline;
    }

    const waitingStartedAt = getTimestampMillis(order.paymentWaitingStartedAt);
    if (Number.isFinite(waitingStartedAt)) {
        missingPaymentDeadlineFallbacks.delete(order.id);
        return getPaymentDeadline(order);
    }

    if (isPaymentWaitingStatus(order.status)) {
        if (!missingPaymentDeadlineFallbacks.has(order.id)) {
            missingPaymentDeadlineFallbacks.set(order.id, Date.now());
        }
        return getPaymentDeadline(order, missingPaymentDeadlineFallbacks.get(order.id));
    }

    return Number.NaN;
}

async function ensurePaymentDeadline(order) {
    if (Number.isFinite(getTimestampMillis(order.paymentDeadline))) return;
    const fallbackDeadline = getOrderPaymentDeadline(order);
    if (!Number.isFinite(fallbackDeadline)) return;

    try {
        await runTransaction(db, async (transaction) => {
            const orderRef = doc(db, 'orders', order.id);
            const orderSnapshot = await transaction.get(orderRef);
            if (!orderSnapshot.exists()) return;

            const currentOrder = orderSnapshot.data();
            if (!isPaymentWaitingStatus(currentOrder.status)) return;
            if (Number.isFinite(getTimestampMillis(currentOrder.paymentDeadline))) return;

            const storedStart = getTimestampMillis(currentOrder.paymentWaitingStartedAt);
            const paymentWaitingStartedAt = Number.isFinite(storedStart)
                ? storedStart
                : fallbackDeadline - PAYMENT_TIMEOUT_MS;
            transaction.update(orderRef, {
                paymentWaitingStartedAt,
                paymentDeadline: paymentWaitingStartedAt + PAYMENT_TIMEOUT_MS
            });
        });
    } catch (error) {
        console.error(`Gagal menyimpan tenggat pembayaran pesanan ${order.id}:`, error);
    }
}

async function deleteCancelledOrder(orderId, customerName, feedback, button) {
    if (!window.confirm(`Hapus pesanan ${customerName || 'ini'} yang dibatalkan?`)) return;

    button.disabled = true;
    feedback.textContent = 'Menghapus pesanan...';
    try {
        let orderFound = false;
        await runTransaction(db, async (transaction) => {
            const orderRef = doc(db, 'orders', orderId);
            const orderSnapshot = await transaction.get(orderRef);
            if (!orderSnapshot.exists()) return;
            orderFound = true;
            if (!isCancelledOrderStatus(orderSnapshot.data().status)) {
                throw new Error('Pesanan tidak lagi berstatus Cancel dan tidak dihapus.');
            }
            transaction.delete(orderRef);
        });
        if (!orderFound) throw new Error('Pesanan tidak ditemukan.');
    } catch (error) {
        console.error(`Gagal menghapus pesanan ${orderId}:`, error);
        feedback.textContent = error.message || 'Pesanan gagal dihapus. Periksa koneksi dan aturan Firestore.';
        window.alert(feedback.textContent);
    } finally {
        button.disabled = false;
    }
}

function appendOrderCell(row, text, className = '') {
    const cell = document.createElement('td');
    cell.textContent = text;
    if (className) cell.className = className;
    row.appendChild(cell);
}

function renderOrderMessage(message) {
    const row = document.createElement('tr');
    row.className = 'order-table-message';
    const cell = document.createElement('td');
    cell.colSpan = 8;
    cell.textContent = message;
    row.appendChild(cell);
    orderList.replaceChildren(row);
}

async function cancelExpiredUnpaidOrders(orders) {
    const now = Date.now();
    const expiredOrders = orders.filter((order) => {
        if (!isPaymentWaitingStatus(order.status)) return false;
        return isPaymentDeadlineExpired(getOrderPaymentDeadline(order), now);
    });

    await Promise.all(expiredOrders.map(async (order) => {
        if (autoCancelInProgress.has(order.id)) return;
        autoCancelInProgress.add(order.id);

        try {
            await runTransaction(db, async (transaction) => {
                const orderRef = doc(db, 'orders', order.id);
                const orderSnapshot = await transaction.get(orderRef);
                if (!orderSnapshot.exists()) return;

                const currentOrder = orderSnapshot.data();
                if (!isPaymentWaitingStatus(currentOrder.status)) return;
                const paymentDeadline = getOrderPaymentDeadline({ ...currentOrder, id: order.id });
                if (!isPaymentDeadlineExpired(paymentDeadline, Date.now())) return;

                transaction.update(orderRef, { status: 'Cancel' });
            });
        } catch (error) {
            console.error(`Gagal membatalkan otomatis pesanan ${order.id}:`, error);
        } finally {
            autoCancelInProgress.delete(order.id);
        }
    }));
}

function getOrderStatusLabel(status) {
    const normalizedStatus = normalizeOrderStatus(status);
    return orderStatusLabels[normalizedStatus] || status.replace(/_/g, ' ');
}

function normalizeOrderStatus(status) {
    return typeof status === 'string'
        ? status.trim().toLocaleLowerCase('id-ID').replace(/[\s-]+/g, '_')
        : '';
}

function getOrderStatusValue(status) {
    const normalizedStatus = normalizeOrderStatus(status);
    const matchingOption = orderStatusOptions.find((option) => normalizeOrderStatus(option.value) === normalizedStatus);
    return matchingOption ? matchingOption.value : status;
}

function getOrderStatusClass(status) {
    const normalizedStatus = normalizeOrderStatus(status);
    return ['acc', 'menunggu_pembayaran', 'diproses', 'cancel', 'dibatalkan', 'menunggu_konfirmasi', 'selesai'].includes(normalizedStatus)
        ? normalizedStatus
        : 'unknown';
}

function getOrderSizeLabel(size) {
    const labels = {
        '16cm': '16 cm (standar)',
        '20cm': '20 cm (+35%)',
        '24cm': '24 cm (+75%)',
        'brownies-20x10': '20x10 cm (standar)',
        'brownies-20x20': '20x20 cm (+100%)',
        'bolu-gulung-24cm': 'Panjang 24 cm (standar)',
        'pie-buah-box-10': 'Box isi 10 (standar)',
        'pie-buah-box-20': 'Box isi 20 (+100%)',
        'bolu-20cm': 'Diameter 20 cm (standar)',
        standard: 'Ukuran standar'
    };
    return labels[size] || size || '-';
}

function editProduct(productId, product) {
    document.getElementById('prod-id').value = productId;
    document.getElementById('prod-name').value = product.name || '';
    document.getElementById('prod-category').value = product.category || 'Kue Ulang Tahun';
    document.getElementById('prod-price').value = product.price || '';
    document.getElementById('prod-desc').value = product.description || product.desc || '';
    imageInput.required = false;
    imagePreview.src = product.imageUrl || '';
    imagePreview.hidden = !product.imageUrl;
    document.getElementById('product-form-heading').textContent = 'Edit Produk';
    submitButton.textContent = 'Simpan Perubahan';
    cancelEditButton.classList.remove('hidden');
    productError.textContent = '';
    productForm.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

async function deleteProduct(productId, product) {
    if (!window.confirm(`Hapus produk "${product.name || 'ini'}"?`)) return;
    try {
        await deleteDoc(doc(db, 'products', productId));
        // Catatan: Logika penghapusan foto di Storage sudah dihapus, cukup hapus data Firestore saja.
        await loadAdminProducts();
    } catch (error) {
        console.error('Gagal menghapus produk:', error);
        productError.textContent = `Gagal menghapus produk: ${error.message || 'Periksa koneksi Firebase.'}`;
    }
}

function resetProductForm() {
    productForm.reset();
    document.getElementById('prod-id').value = '';
    imageInput.required = true;
    imagePreview.removeAttribute('src');
    imagePreview.hidden = true;
    document.getElementById('product-form-heading').textContent = 'Tambah Produk Baru';
    submitButton.textContent = 'Simpan Produk';
    cancelEditButton.classList.add('hidden');
    productError.textContent = '';
    uploadStatus.textContent = '';
}