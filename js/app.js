// =========================================================================
// LOGIKA UTAMA APLIKASI INVENTARIS TOOLS LIFTING SE
// =========================================================================

document.getElementById('currentYear').textContent = new Date().getFullYear();

// Tanggal hari ini pada badge header
(function setHeaderDate() {
    const el = document.getElementById('headerDateBadge');
    if (!el) return;
    const now = new Date();
    el.textContent = now.toLocaleDateString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
    });
})();

// Daftarkan Service Worker
if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch((err) => console.log('SW Note:', err));
}

// =========================================================================
// PWA INSTALL PROMPT (ANDROID CHROME/EDGE & PANDUAN iOS SAFARI)
// =========================================================================
let deferredInstallPrompt = null;

function isRunningStandalone() {
    const standaloneMedia = window.matchMedia && window.matchMedia('(display-mode: standalone)').matches;
    return Boolean(standaloneMedia || window.navigator.standalone === true);
}

function isIosDevice() {
    const ua = window.navigator.userAgent || '';
    return /iphone|ipad|ipod/i.test(ua) || (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1);
}

function updateInstallButtonsVisibility() {
    const hideAll = isRunningStandalone();
    ['btnInstallLogin', 'btnInstallSidebar', 'btnInstallProfil'].forEach((id) => {
        const el = document.getElementById(id);
        if (!el) return;
        if (hideAll) el.classList.add('hidden-view');
        else el.classList.remove('hidden-view');
    });
}

function openInstallGuideModal() {
    const titleEl = document.getElementById('installGuideTitle');
    const stepsEl = document.getElementById('installGuideSteps');
    if (!titleEl || !stepsEl) return;

    if (isIosDevice()) {
        titleEl.textContent = 'Install di iPhone / iPad';
        stepsEl.innerHTML = `
            <p class="text-slate-500">Ikuti 3 langkah berikut di browser <strong>Safari</strong>:</p>
            <div class="flex items-start gap-3 p-3 rounded-xl bg-[#f7f8fc] border border-[#eef0f6]">
                <span class="w-6 h-6 rounded-full bg-brand-600 text-white text-[11px] font-bold flex items-center justify-center shrink-0">1</span>
                <span>Ketuk ikon <strong>Bagikan (Share)</strong> <i class="fas fa-share-square text-brand-600 mx-0.5"></i> di bagian bawah layar Safari.</span>
            </div>
            <div class="flex items-start gap-3 p-3 rounded-xl bg-[#f7f8fc] border border-[#eef0f6]">
                <span class="w-6 h-6 rounded-full bg-brand-600 text-white text-[11px] font-bold flex items-center justify-center shrink-0">2</span>
                <span>Gulir ke bawah lalu pilih <strong>Tambahkan ke Layar Utama</strong> (<em>Add to Home Screen</em>).</span>
            </div>
            <div class="flex items-start gap-3 p-3 rounded-xl bg-[#f7f8fc] border border-[#eef0f6]">
                <span class="w-6 h-6 rounded-full bg-brand-600 text-white text-[11px] font-bold flex items-center justify-center shrink-0">3</span>
                <span>Ketuk <strong>Tambah (Add)</strong> di pojok kanan atas. Ikon aplikasi akan muncul di layar utama HP Anda.</span>
            </div>`;
    } else {
        titleEl.textContent = 'Install di HP Android / Browser';
        stepsEl.innerHTML = `
            <p class="text-slate-500">Jika popup install belum muncul otomatis, lakukan langkah berikut:</p>
            <div class="flex items-start gap-3 p-3 rounded-xl bg-[#f7f8fc] border border-[#eef0f6]">
                <span class="w-6 h-6 rounded-full bg-brand-600 text-white text-[11px] font-bold flex items-center justify-center shrink-0">1</span>
                <span>Pastikan link dibuka di browser <strong>Google Chrome</strong> atau <strong>Edge</strong> (bukan di dalam browser WhatsApp/Instagram).</span>
            </div>
            <div class="flex items-start gap-3 p-3 rounded-xl bg-[#f7f8fc] border border-[#eef0f6]">
                <span class="w-6 h-6 rounded-full bg-brand-600 text-white text-[11px] font-bold flex items-center justify-center shrink-0">2</span>
                <span>Ketuk ikon menu <strong>titik tiga (⋮)</strong> di pojok kanan atas browser.</span>
            </div>
            <div class="flex items-start gap-3 p-3 rounded-xl bg-[#f7f8fc] border border-[#eef0f6]">
                <span class="w-6 h-6 rounded-full bg-brand-600 text-white text-[11px] font-bold flex items-center justify-center shrink-0">3</span>
                <span>Pilih <strong>Install aplikasi</strong> atau <strong>Tambahkan ke layar utama</strong>, lalu konfirmasi <strong>Install</strong>.</span>
            </div>`;
    }

    document.getElementById('modalInstallGuide').classList.remove('hidden-view');
}

async function triggerInstallApp() {
    if (isRunningStandalone()) {
        return Swal.fire({ icon: 'info', title: 'Sudah Terinstal', text: 'Aplikasi sudah berjalan dalam mode terinstal.' });
    }

    if (deferredInstallPrompt) {
        try {
            deferredInstallPrompt.prompt();
            const { outcome } = await deferredInstallPrompt.userChoice;
            deferredInstallPrompt = null;
            updateInstallButtonsVisibility();
            if (outcome === 'accepted') {
                Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Memasang aplikasi ke layar utama...', showConfirmButton: false, timer: 2500 });
            }
            return;
        } catch (err) {
            console.warn('Install prompt error:', err);
        }
    }

    openInstallGuideModal();
}

window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    updateInstallButtonsVisibility();
});

window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    updateInstallButtonsVisibility();
    Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Aplikasi berhasil diinstal!', showConfirmButton: false, timer: 2500 });
});

if (window.matchMedia) {
    const standaloneQuery = window.matchMedia('(display-mode: standalone)');
    if (standaloneQuery.addEventListener) {
        standaloneQuery.addEventListener('change', updateInstallButtonsVisibility);
    }
}

const DONUT_PALETTE = ['#0ea5e9', '#a855f7', '#5b47fb', '#fb923c', '#e83e5e', '#10b981', '#eab308'];

// State Management
const appState = {
    isLoggedIn: false,
    user: null,
    currentView: 'dashboard',
    currentTrxType: 'Masuk',
    dataBarang: [],
    dataTransaksi: [],
    cacheMasuk: null,
    cacheKeluar: null,
    metaMasuk: { total: 0, hasMore: false },
    metaKeluar: { total: 0, hasMore: false },
    cacheDashboard: null,
    barangLoaded: false,
    charts: {},
    chartMode: 'qty',      // 'qty' | 'count'
    dashTableTab: 'top',   // 'top' | 'low'
    quickFilter: null,     // null | 'cat:Sling' | 'stock:low'
    sortBarang: { col: '', asc: true },
    sortTrx: { col: '', asc: false },
    isSubmittingLogin: false,
    isSubmittingBarang: false,
    isSubmittingTrx: false,
    isLoadingMoreTrx: false,
    // Inspeksi & Master Unit
    dataUnits: [],
    dataInspeksi: [],
    unitsLoaded: false,
    inspeksiLoaded: false,
    inspeksiWeekKey: '',
    inspeksiStatusFilter: 'ALL',
    inspeksiLocalMode: false,
    editingUnitId: null,
    activeInspeksiState: null,
    isSubmittingUnit: false,
    isSubmittingInspeksi: false
};

let editingOldKode = null;

// Elemen DOM Utama
const elLoader = document.getElementById('globalLoader');
const elLoaderText = document.getElementById('loaderText');
const elViewLogin = document.getElementById('view-login');
const elViewApp = document.getElementById('view-app');
const elPageTitle = document.getElementById('pageTitle');
const elSyncIcon = document.getElementById('syncIconHeader');

function showLoader(text = 'Memproses data...') {
    elLoaderText.textContent = text;
    elLoader.classList.remove('hidden-view');
}

function hideLoader() {
    elLoader.classList.add('hidden-view');
}

function closeModal(modalId) {
    const el = document.getElementById(modalId);
    if (el) el.classList.add('hidden-view');
}

function setBackgroundSyncIndicator(active) {
    if (!elSyncIcon) return;
    if (active) elSyncIcon.classList.add('fa-spin', 'text-brand-600');
    else elSyncIcon.classList.remove('fa-spin', 'text-brand-600');
}

function togglePasswordVisibility() {
    const passInput = document.getElementById('password');
    const icon = document.getElementById('togglePasswordIcon');
    if (passInput.type === 'password') {
        passInput.type = 'text';
        icon.classList.replace('fa-eye', 'fa-eye-slash');
    } else {
        passInput.type = 'password';
        icon.classList.replace('fa-eye-slash', 'fa-eye');
    }
}

function resetAppState() {
    appState.isLoggedIn = false;
    appState.user = null;
    appState.currentView = 'dashboard';
    appState.currentTrxType = 'Masuk';
    appState.dataBarang = [];
    appState.dataTransaksi = [];
    appState.cacheMasuk = null;
    appState.cacheKeluar = null;
    appState.metaMasuk = { total: 0, hasMore: false };
    appState.metaKeluar = { total: 0, hasMore: false };
    appState.cacheDashboard = null;
    appState.barangLoaded = false;
    appState.quickFilter = null;
    appState.dataUnits = [];
    appState.dataInspeksi = [];
    appState.unitsLoaded = false;
    appState.inspeksiLoaded = false;
    appState.inspeksiStatusFilter = 'ALL';
    appState.inspeksiLocalMode = false;
    appState.editingUnitId = null;
    appState.activeInspeksiState = null;
    editingOldKode = null;

    if (appState.charts.trend) {
        appState.charts.trend.destroy();
        appState.charts.trend = null;
    }
    if (appState.charts.ratio) {
        appState.charts.ratio.destroy();
        appState.charts.ratio = null;
    }
}

function forceBackToLogin(message) {
    if (!appState.isLoggedIn) return;
    resetAppState();
    document.getElementById('password').value = '';
    elViewApp.classList.add('hidden-view');
    elViewLogin.classList.remove('hidden-view');
    if (message) {
        Swal.fire({ icon: 'warning', title: 'Sesi Berakhir', text: message });
    }
}

ApiClient.setUnauthorizedHandler(forceBackToLogin);

// =========================================================================
// AUTENTIKASI & AUTO-LOGIN AMAN (TERVERIFIKASI SERVER)
// =========================================================================
function enterApp(name) {
    appState.isLoggedIn = true;
    appState.user = name;
    const initial = (name || 'U').charAt(0).toUpperCase();
    document.getElementById('userNameDisplay').textContent = name;
    document.getElementById('userInitial').textContent = initial;
    const headerAvatar = document.getElementById('headerAvatarInitial');
    if (headerAvatar) headerAvatar.textContent = initial;
    const profilName = document.getElementById('profilUserName');
    if (profilName) profilName.textContent = name;
    const profilAvatar = document.getElementById('profilAvatarInitial');
    if (profilAvatar) profilAvatar.textContent = initial;
    elViewLogin.classList.add('hidden-view');
    elViewApp.classList.remove('hidden-view');

    navigate('dashboard');
    prefetchAllData();
}

async function checkAutoLogin() {
    const stored = ApiClient.getStoredSession();
    if (!stored) return false;

    showLoader('Memverifikasi sesi...');
    const res = await ApiClient.callApi('validateSession');
    hideLoader();

    if (res.success && res.data && res.data.name) {
        enterApp(res.data.name);
        return true;
    }

    ApiClient.clearSession();
    return false;
}

function setButtonLoading(btn, isLoading, loadingHtml, defaultHtml) {
    if (!btn) return;
    btn.disabled = isLoading;
    if (isLoading) {
        btn.classList.add('opacity-70', 'cursor-not-allowed');
        btn.innerHTML = loadingHtml;
    } else {
        btn.classList.remove('opacity-70', 'cursor-not-allowed');
        btn.innerHTML = defaultHtml;
    }
}

document.getElementById('loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (appState.isSubmittingLogin) return;

    const u = document.getElementById('username').value.trim();
    const p = document.getElementById('password').value.trim();
    if (!u || !p) {
        return Swal.fire({ icon: 'warning', title: 'Lengkapi Data', text: 'Username dan password wajib diisi.' });
    }

    const btn = document.getElementById('btnSubmitLogin');
    const defaultHtml = '<i class="fas fa-sign-in-alt mr-2"></i> Masuk';
    appState.isSubmittingLogin = true;
    setButtonLoading(btn, true, '<i class="fas fa-circle-notch fa-spin mr-2"></i> Memverifikasi...', defaultHtml);
    showLoader('Memverifikasi...');

    try {
        const res = await ApiClient.callApi('checkLogin', { user: u, pass: p });
        if (res.success && res.token) {
            ApiClient.saveSession({
                token: res.token,
                name: res.name,
                user: res.user || u,
                expiresAt: res.expiresAt
            });
            document.getElementById('password').value = '';
            enterApp(res.name);
            Swal.fire({
                toast: true,
                position: 'top-end',
                icon: 'success',
                title: `Selamat datang, ${res.name}!`,
                showConfirmButton: false,
                timer: 2000
            });
        } else if (res.success && !res.token) {
            Swal.fire({
                icon: 'warning',
                title: 'Backend Perlu Diperbarui',
                text: 'Login diterima, namun server Google Apps Script belum mengembalikan token sesi. Salin code.gs terbaru lalu jalankan Deploy → Manage deployments → New version.'
            });
        } else {
            Swal.fire({ icon: 'error', title: 'Login Gagal', text: res.message || 'Username atau password salah.' });
        }
    } finally {
        hideLoader();
        appState.isSubmittingLogin = false;
        setButtonLoading(btn, false, '', defaultHtml);
    }
});

function logout() {
    Swal.fire({
        title: 'Logout aplikasi?',
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#e83e5e',
        cancelButtonColor: '#64748b',
        confirmButtonText: 'Ya, Logout'
    }).then(async (result) => {
        if (result.isConfirmed) {
            showLoader('Keluar...');
            await ApiClient.callApi('logout');
            ApiClient.clearSession();
            resetAppState();
            hideLoader();
            document.getElementById('password').value = '';
            elViewApp.classList.add('hidden-view');
            elViewLogin.classList.remove('hidden-view');
        }
    });
}

// =========================================================================
// NAVIGASI, QUICK FILTER & PREFETCH
// =========================================================================
function updateSidebarActiveState() {
    document.querySelectorAll('.nav-item').forEach((el) => {
        el.classList.remove('active');
        el.classList.add('text-slate-400');
    });
    document.querySelectorAll('.quick-filter-item').forEach((el) => {
        el.classList.remove('active');
        el.classList.add('text-slate-400');
    });

    if (appState.currentView === 'barang' && appState.quickFilter) {
        const qBtn = document.querySelector(`.quick-filter-item[data-quick-filter="${appState.quickFilter}"]`);
        if (qBtn) {
            qBtn.classList.add('active');
            qBtn.classList.remove('text-slate-400');
            return;
        }
    }

    const desktopNav = document.getElementById('nav-' + appState.currentView);
    if (desktopNav) {
        desktopNav.classList.add('active');
        desktopNav.classList.remove('text-slate-400');
    }
}

function updateActiveFilterBar() {
    const bar = document.getElementById('activeBarangFilterBar');
    const label = document.getElementById('activeBarangFilterLabel');
    if (!bar || !label) return;

    if (!appState.quickFilter) {
        bar.classList.add('hidden-view');
        label.textContent = '';
        return;
    }

    if (appState.quickFilter === 'stock:low') {
        label.textContent = 'Stok Kritis (< 5 unit)';
    } else if (appState.quickFilter.startsWith('cat:')) {
        label.textContent = 'Kategori: ' + appState.quickFilter.slice(4);
    }
    bar.classList.remove('hidden-view');
}

function applyQuickFilter(filterValue) {
    appState.quickFilter = filterValue || null;
    updateActiveFilterBar();
    navigate('barang', true);
}

function clearQuickFilter() {
    appState.quickFilter = null;
    updateActiveFilterBar();
    updateSidebarActiveState();
    renderFilteredBarang();
}

function navigate(viewName, preserveFilter = false) {
    appState.currentView = viewName;
    if (viewName !== 'barang' || !preserveFilter) {
        if (!preserveFilter) appState.quickFilter = null;
    }
    updateActiveFilterBar();
    updateSidebarActiveState();

    const isProfilGroup = viewName === 'profil' || viewName === 'inspeksi' || viewName === 'master-unit';
    ['dashboard', 'barang', 'masuk', 'keluar', 'profil'].forEach((v) => {
        const mNav = document.getElementById('mobile-nav-' + v);
        if (mNav) {
            const isActive = v === 'profil' ? isProfilGroup : v === viewName;
            if (isActive) {
                mNav.classList.remove('text-slate-400');
                mNav.classList.add('text-brand-500', 'font-semibold');
            } else {
                mNav.classList.remove('text-brand-500', 'font-semibold');
                mNav.classList.add('text-slate-400');
            }
        }
    });

    document.querySelectorAll('.content-section').forEach((el) => el.classList.add('hidden-view'));

    let targetId = 'content-dashboard';
    let title = 'Dashboard';
    switch (viewName) {
        case 'dashboard':
            targetId = 'content-dashboard';
            title = 'Dashboard';
            break;
        case 'barang':
            targetId = 'content-barang';
            title = 'Data Barang';
            break;
        case 'masuk':
            targetId = 'content-transaksi';
            title = 'Barang Masuk';
            appState.currentTrxType = 'Masuk';
            break;
        case 'keluar':
            targetId = 'content-transaksi';
            title = 'Barang Keluar';
            appState.currentTrxType = 'Keluar';
            break;
        case 'profil':
            targetId = 'content-profil';
            title = 'Profil';
            break;
        case 'inspeksi':
            targetId = 'content-inspeksi';
            title = 'Inspeksi';
            break;
        case 'master-unit':
            targetId = 'content-master-unit';
            title = 'Master Data';
            break;
    }
    elPageTitle.textContent = title;
    document.getElementById(targetId).classList.remove('hidden-view');
    refreshCurrentView(false);
}

function refreshCurrentView(forceServer = false) {
    if (appState.currentView === 'dashboard') loadDashboard(forceServer);
    if (appState.currentView === 'barang') loadBarang(forceServer);
    if (appState.currentView === 'masuk' || appState.currentView === 'keluar') loadTransaksi(forceServer);
    if (appState.currentView === 'profil') loadProfilSummary(forceServer);
    if (appState.currentView === 'inspeksi') loadInspeksiView(forceServer);
    if (appState.currentView === 'master-unit') loadMasterUnitView(forceServer);
}

function forceRefreshCurrentView() {
    refreshCurrentView(true);
}

async function prefetchAllData() {
    setBackgroundSyncIndicator(true);
    try {
        const [dashRes, brgRes, mskRes, klrRes] = await Promise.all([
            ApiClient.callApi('getDashboardData'),
            ApiClient.callApi('getBarang'),
            ApiClient.callApi('getTransaksi', { jenis: 'Masuk', offset: 0, limit: APP_CONFIG.TRX_PAGE_SIZE }),
            ApiClient.callApi('getTransaksi', { jenis: 'Keluar', offset: 0, limit: APP_CONFIG.TRX_PAGE_SIZE })
        ]);

        if (!appState.isLoggedIn) return;

        if (brgRes.success && Array.isArray(brgRes.data)) {
            appState.dataBarang = brgRes.data;
            appState.barangLoaded = true;
        }
        if (mskRes.success && Array.isArray(mskRes.data)) {
            appState.cacheMasuk = mskRes.data;
            appState.metaMasuk = { total: mskRes.total || mskRes.data.length, hasMore: Boolean(mskRes.hasMore) };
        }
        if (klrRes.success && Array.isArray(klrRes.data)) {
            appState.cacheKeluar = klrRes.data;
            appState.metaKeluar = { total: klrRes.total || klrRes.data.length, hasMore: Boolean(klrRes.hasMore) };
        }
        if (dashRes.success && dashRes.data) {
            appState.cacheDashboard = dashRes.data;
        }

        updateLowStockIndicators();

        if (appState.currentView === 'dashboard') {
            renderDashboardUI(appState.cacheDashboard);
        } else if (appState.currentView === 'barang') {
            renderFilteredBarang();
        } else if (appState.currentView === 'masuk' || appState.currentView === 'keluar') {
            appState.dataTransaksi = (appState.currentTrxType === 'Masuk' ? appState.cacheMasuk : appState.cacheKeluar) || [];
            populateDropdownBarang(document.getElementById('dropdownSearchInput').value || '');
            renderFilteredTransaksi();
        }
    } catch (e) {
        console.error('Prefetch error:', e);
    } finally {
        setBackgroundSyncIndicator(false);
    }
}

// =========================================================================
// NOTIFIKASI STOK KRITIS
// =========================================================================
function getCriticalStockItems() {
    return (appState.dataBarang || [])
        .filter((b) => (parseInt(b.stok, 10) || 0) < 5)
        .sort((a, b) => (parseInt(a.stok, 10) || 0) - (parseInt(b.stok, 10) || 0));
}

function updateLowStockIndicators() {
    const critical = getCriticalStockItems();
    const count = critical.length;
    const notifDot = document.getElementById('notifDot');
    const sideBadge = document.getElementById('sidebarLowStockBadge');

    if (notifDot) {
        if (count > 0) notifDot.classList.remove('hidden-view');
        else notifDot.classList.add('hidden-view');
    }
    if (sideBadge) {
        sideBadge.textContent = count;
        if (count > 0) sideBadge.classList.remove('hidden-view');
        else sideBadge.classList.add('hidden-view');
    }
}

function openModalNotifStok() {
    const listEl = document.getElementById('notifStokList');
    if (!listEl) return;
    const critical = getCriticalStockItems();

    if (critical.length === 0) {
        listEl.innerHTML = `
            <div class="text-center py-8">
                <div class="w-12 h-12 mx-auto rounded-full bg-emerald-50 text-emerald-500 flex items-center justify-center mb-3">
                    <i class="fas fa-check text-lg"></i>
                </div>
                <p class="text-sm font-semibold text-slate-700">Semua stok aman</p>
                <p class="text-xs text-slate-400 mt-1">Tidak ada peralatan dengan stok di bawah 5 unit.</p>
            </div>`;
    } else {
        listEl.innerHTML = critical.map((item) => {
            const stok = parseInt(item.stok, 10) || 0;
            const badgeClass = stok === 0
                ? 'bg-red-50 text-red-600 border-red-100'
                : 'bg-amber-50 text-amber-600 border-amber-100';
            const badgeLabel = stok === 0 ? 'HABIS' : `${stok} ${escapeHtml(item.satuan || '')}`;
            return `
                <button type="button" data-notif-kode="${escapeHtml(item.kode)}" class="w-full text-left flex items-center justify-between gap-3 p-3 rounded-xl border border-[#eef0f6] hover:border-brand-100 hover:bg-brand-50/40 transition-colors cursor-pointer">
                    <div class="min-w-0">
                        <p class="text-xs font-bold text-slate-800 truncate">${escapeHtml(item.nama)}</p>
                        <p class="text-[11px] text-slate-400 mt-0.5">${escapeHtml(item.kode)} &bull; ${escapeHtml(item.kategori || 'Lainnya')}</p>
                    </div>
                    <span class="shrink-0 px-2.5 py-1 rounded-lg border text-[11px] font-bold ${badgeClass}">${badgeLabel}</span>
                </button>`;
        }).join('');
    }

    document.getElementById('modalNotifStok').classList.remove('hidden-view');
}

// =========================================================================
// DASHBOARD (GAYA POWERPIXEL DENGAN DATA RIIL INVENTARIS)
// =========================================================================
function enrichDashboardData(serverData) {
    const base = serverData && typeof serverData === 'object' ? { ...serverData } : {};
    const barang = Array.isArray(appState.dataBarang) ? appState.dataBarang : [];

    // Hitung fallback dari dataBarang jika properti baru belum dikirim backend
    if (base.totalUnitStok === undefined || base.lowStockCount === undefined || !Array.isArray(base.categoryDistribution)) {
        let totalUnitStok = 0;
        let lowStockCount = 0;
        let outOfStockCount = 0;
        const catMap = {};
        barang.forEach((b) => {
            const stok = parseInt(b.stok, 10) || 0;
            const kat = b.kategori || 'Lainnya';
            totalUnitStok += stok;
            if (stok === 0) outOfStockCount++;
            else if (stok < 5) lowStockCount++;
            if (!catMap[kat]) catMap[kat] = { kategori: kat, count: 0, totalStok: 0 };
            catMap[kat].count++;
            catMap[kat].totalStok += stok;
        });
        if (base.totalBarang === undefined) base.totalBarang = barang.length;
        if (base.totalUnitStok === undefined) base.totalUnitStok = totalUnitStok;
        if (base.lowStockCount === undefined) base.lowStockCount = lowStockCount;
        if (base.outOfStockCount === undefined) base.outOfStockCount = outOfStockCount;
        if (!Array.isArray(base.categoryDistribution)) {
            base.categoryDistribution = Object.values(catMap).sort((a, b) => b.totalStok - a.totalStok);
        }
    }

    if (!Array.isArray(base.topTools)) {
        base.topTools = barang
            .map((b) => ({
                kode: b.kode,
                nama: b.nama,
                kategori: b.kategori || 'Lainnya',
                satuan: b.satuan || 'Pcs',
                stok: parseInt(b.stok, 10) || 0,
                totalQtyMoved: 0,
                trxCount: 0,
                lastDate: ''
            }))
            .sort((a, b) => b.stok - a.stok)
            .slice(0, 8);
    }

    if (!Array.isArray(base.trendQtyIn)) base.trendQtyIn = base.trendIn || [0, 0, 0, 0, 0, 0, 0];
    if (!Array.isArray(base.trendQtyOut)) base.trendQtyOut = base.trendOut || [0, 0, 0, 0, 0, 0, 0];
    if (base.weekInQty === undefined) base.weekInQty = base.trendQtyIn.reduce((a, b) => a + (Number(b) || 0), 0);
    if (base.weekOutQty === undefined) base.weekOutQty = base.trendQtyOut.reduce((a, b) => a + (Number(b) || 0), 0);
    if (base.weekTrxCount === undefined) {
        base.weekTrxCount = (base.trendIn || []).reduce((a, b) => a + (Number(b) || 0), 0)
            + (base.trendOut || []).reduce((a, b) => a + (Number(b) || 0), 0);
    }
    return base;
}

function formatGrowthBadge(el, curr, prev, suffix = '') {
    if (!el) return;
    if (prev > 0) {
        const pct = ((curr - prev) / prev) * 100;
        const absPct = Math.abs(pct).toFixed(1);
        if (pct >= 0) {
            el.className = 'text-xs font-semibold text-emerald-500 flex items-center gap-1';
            el.innerHTML = `<i class="fas fa-caret-up text-sm leading-none"></i> <span>${absPct}%${escapeHtml(suffix)}</span>`;
        } else {
            el.className = 'text-xs font-semibold text-brand-600 flex items-center gap-1';
            el.innerHTML = `<i class="fas fa-caret-down text-sm leading-none"></i> <span>${absPct}%${escapeHtml(suffix)}</span>`;
        }
    } else if (curr > 0) {
        el.className = 'text-xs font-semibold text-emerald-500 flex items-center gap-1';
        el.innerHTML = `<i class="fas fa-caret-up text-sm leading-none"></i> <span>${curr.toLocaleString()}${escapeHtml(suffix)}</span>`;
    } else {
        el.className = 'text-xs font-semibold text-slate-400 flex items-center gap-1';
        el.innerHTML = `<i class="fas fa-minus text-[9px]"></i> <span>Stabil</span>`;
    }
}

function setChartMode(mode) {
    appState.chartMode = mode === 'count' ? 'count' : 'qty';
    const bQty = document.getElementById('btnChartModeQty');
    const bCnt = document.getElementById('btnChartModeCount');
    if (bQty && bCnt) {
        bQty.classList.toggle('active', appState.chartMode === 'qty');
        bCnt.classList.toggle('active', appState.chartMode === 'count');
    }
    renderDashboardUI(appState.cacheDashboard);
}

function setDashTableTab(tab) {
    appState.dashTableTab = tab === 'low' ? 'low' : 'top';
    const bTop = document.getElementById('btnDashTabTop');
    const bLow = document.getElementById('btnDashTabLow');
    const titleEl = document.getElementById('dashTableTitle');
    if (bTop && bLow) {
        bTop.classList.toggle('active', appState.dashTableTab === 'top');
        bLow.classList.toggle('active', appState.dashTableTab === 'low');
    }
    if (titleEl) {
        titleEl.textContent = appState.dashTableTab === 'low' ? 'Tools Stok Menipis' : 'Tools Paling Aktif';
    }
    renderDashToolsTable(enrichDashboardData(appState.cacheDashboard));
}

function renderDashboardUI(rawServerData) {
    const data = enrichDashboardData(rawServerData);

    const totalBarang = Number(data.totalBarang) || 0;
    const totalUnit = Number(data.totalUnitStok) || 0;
    const lowCount = Number(data.lowStockCount) || 0;
    const outCount = Number(data.outOfStockCount) || 0;
    const restockTotal = lowCount + outCount;
    const net7Days = (Number(data.weekInQty) || 0) - (Number(data.weekOutQty) || 0);
    const healthyCount = Math.max(0, totalBarang - outCount);
    const healthRate = totalBarang > 0 ? (healthyCount / totalBarang) * 100 : 100;

    // KPI 1: Total Jenis Tools
    document.getElementById('stat-total-barang').textContent = totalBarang.toLocaleString();
    const elBrgDelta = document.getElementById('stat-barang-delta');
    const totalCat = (data.categoryDistribution || []).length;
    elBrgDelta.className = 'text-xs font-semibold text-emerald-500 flex items-center gap-1';
    elBrgDelta.innerHTML = `<i class="fas fa-layer-group text-[10px]"></i> <span>${totalCat} kategori aktif</span>`;

    // KPI 2: Total Unit Stok
    document.getElementById('stat-total-unit').textContent = totalUnit.toLocaleString();
    const elUnitDelta = document.getElementById('stat-unit-delta');
    if (net7Days > 0) {
        elUnitDelta.className = 'text-xs font-semibold text-emerald-500 flex items-center gap-1';
        elUnitDelta.innerHTML = `<i class="fas fa-caret-up text-sm leading-none"></i> <span>+${net7Days.toLocaleString()} unit</span>`;
    } else if (net7Days < 0) {
        elUnitDelta.className = 'text-xs font-semibold text-brand-600 flex items-center gap-1';
        elUnitDelta.innerHTML = `<i class="fas fa-caret-down text-sm leading-none"></i> <span>${net7Days.toLocaleString()} unit</span>`;
    } else {
        elUnitDelta.className = 'text-xs font-semibold text-slate-400 flex items-center gap-1';
        elUnitDelta.innerHTML = '<i class="fas fa-minus text-[9px]"></i> <span>0 unit</span>';
    }

    // KPI 3: Perlu Restock
    document.getElementById('stat-low-stock').textContent = restockTotal.toLocaleString();
    const elLowDelta = document.getElementById('stat-low-delta');
    if (outCount > 0) {
        elLowDelta.className = 'text-xs font-semibold text-brand-600 flex items-center gap-1';
        elLowDelta.innerHTML = `<i class="fas fa-exclamation-circle text-[10px]"></i> <span>${outCount} stok habis</span>`;
    } else if (lowCount > 0) {
        elLowDelta.className = 'text-xs font-semibold text-amber-500 flex items-center gap-1';
        elLowDelta.innerHTML = `<i class="fas fa-exclamation-triangle text-[10px]"></i> <span>${lowCount} menipis</span>`;
    } else {
        elLowDelta.className = 'text-xs font-semibold text-emerald-500 flex items-center gap-1';
        elLowDelta.innerHTML = '<i class="fas fa-check-circle text-[10px]"></i> <span>Semua aman</span>';
    }

    // KPI 4: Ketersediaan
    document.getElementById('stat-health-rate').textContent = `${healthRate.toFixed(1)}%`;
    formatGrowthBadge(
        document.getElementById('stat-growth-delta'),
        Number(data.weekTrxCount) || 0,
        Number(data.prevWeekTrxCount) || 0,
        data.prevWeekTrxCount > 0 ? '' : ' trx'
    );

    // Sub-header chart metrics
    const isQtyMode = appState.chartMode === 'qty';
    const seriesIn = isQtyMode ? (data.trendQtyIn || [0, 0, 0, 0, 0, 0, 0]) : (data.trendIn || [0, 0, 0, 0, 0, 0, 0]);
    const seriesOut = isQtyMode ? (data.trendQtyOut || [0, 0, 0, 0, 0, 0, 0]) : (data.trendOut || [0, 0, 0, 0, 0, 0, 0]);
    const sumIn = seriesIn.reduce((a, b) => a + (Number(b) || 0), 0);
    const sumOut = seriesOut.reduce((a, b) => a + (Number(b) || 0), 0);
    document.getElementById('chart-stat-in').textContent = sumIn.toLocaleString() + (isQtyMode ? ' unit' : ' trx');
    document.getElementById('chart-stat-out').textContent = sumOut.toLocaleString() + (isQtyMode ? ' unit' : ' trx');

    const badgeEl = document.getElementById('chart-trend-badge');
    if (badgeEl) {
        const prevRef = isQtyMode ? (Number(data.prevWeekInQty) || 0) : 0;
        if (prevRef > 0) {
            const pct = ((sumIn - prevRef) / prevRef) * 100;
            const sign = pct >= 0 ? '+' : '';
            badgeEl.textContent = `${sign}${pct.toFixed(0)}% vs mgg lalu`;
            badgeEl.className = pct >= 0
                ? 'px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-600'
                : 'px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-brand-50 text-brand-600';
        } else {
            badgeEl.textContent = `${sumIn + sumOut} total ${isQtyMode ? 'unit' : 'trx'}`;
            badgeEl.className = 'px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-600';
        }
    }

    renderDashToolsTable(data);
    try {
        renderCharts(data, seriesIn, seriesOut);
    } catch (e) {
        console.error('Chart render error:', e);
    }
    renderDonutLegend(data);
}

function renderDashToolsTable(data) {
    const tbody = document.getElementById('tableBodyDashTools');
    const emptyEl = document.getElementById('emptyStateDashTools');
    if (!tbody || !emptyEl) return;

    let rows = [];
    if (appState.dashTableTab === 'low') {
        rows = (appState.dataBarang || [])
            .filter((b) => (parseInt(b.stok, 10) || 0) < 5)
            .sort((a, b) => (parseInt(a.stok, 10) || 0) - (parseInt(b.stok, 10) || 0))
            .slice(0, 8)
            .map((b) => ({
                kode: b.kode,
                nama: b.nama,
                kategori: b.kategori || 'Lainnya',
                satuan: b.satuan || 'Pcs',
                stok: parseInt(b.stok, 10) || 0,
                totalQtyMoved: 0,
                lastDate: ''
            }));
    } else {
        rows = Array.isArray(data.topTools) ? data.topTools : [];
    }

    if (rows.length === 0) {
        tbody.innerHTML = '';
        tbody.parentElement.classList.add('hidden-view');
        emptyEl.classList.remove('hidden-view');
        emptyEl.querySelector('p').textContent = appState.dashTableTab === 'low'
            ? 'Semua stok peralatan dalam kondisi aman (>= 5 unit).'
            : 'Belum ada data peralatan untuk ditampilkan.';
        return;
    }

    tbody.parentElement.classList.remove('hidden-view');
    emptyEl.classList.add('hidden-view');

    tbody.innerHTML = rows.map((item) => {
        const stok = parseInt(item.stok, 10) || 0;
        const stokClass = stok === 0
            ? 'text-brand-600 font-bold'
            : stok < 5
                ? 'text-amber-500 font-bold'
                : 'text-slate-700 font-semibold';
        const movedText = Number(item.totalQtyMoved) > 0
            ? `${Number(item.totalQtyMoved).toLocaleString()} ${escapeHtml(item.satuan || '')}`
            : '-';
        const dateText = item.lastDate ? escapeHtml(item.lastDate) : '-';

        return `
            <tr data-kode="${escapeHtml(item.kode)}" class="hover:bg-[#fafbfe] transition-colors cursor-pointer">
                <td class="px-3 sm:px-6 py-2.5 sm:py-3.5 whitespace-normal sm:whitespace-nowrap break-words">
                    <p class="font-medium text-slate-700 leading-snug">${escapeHtml(item.nama)}</p>
                    <p class="text-[10px] sm:text-[11px] text-slate-400 mt-0.5">${escapeHtml(item.kode)}<span class="sm:hidden"> &bull; ${escapeHtml(item.kategori || 'Lainnya')}${movedText !== '-' ? ' &bull; ' + movedText : ''}</span></p>
                </td>
                <td class="hidden sm:table-cell px-4 py-3.5 whitespace-nowrap">
                    <span class="px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-600">${escapeHtml(item.kategori || 'Lainnya')}</span>
                </td>
                <td class="hidden sm:table-cell px-4 py-3.5 whitespace-nowrap text-slate-400 text-xs">${dateText}</td>
                <td class="hidden sm:table-cell px-4 py-3.5 whitespace-nowrap text-slate-600 text-xs font-medium">${movedText}</td>
                <td class="px-3 sm:px-6 py-2.5 sm:py-3.5 whitespace-nowrap text-right text-[11px] sm:text-xs ${stokClass}">
                    ${stok.toLocaleString()} <span class="text-slate-400 font-normal">${escapeHtml(item.satuan || '')}</span>
                </td>
            </tr>`;
    }).join('');
}

function renderDonutLegend(data) {
    const container = document.getElementById('donutLegendContainer');
    const valEl = document.getElementById('donut-highlight-val');
    const labelEl = document.getElementById('donut-highlight-label');
    if (!container) return;

    const dist = Array.isArray(data.categoryDistribution) ? data.categoryDistribution : [];
    const totalUnit = dist.reduce((acc, item) => acc + (Number(item.totalStok) || 0), 0);

    if (valEl) valEl.textContent = totalUnit.toLocaleString();
    if (labelEl) labelEl.textContent = 'Total Unit';

    if (dist.length === 0 || totalUnit === 0) {
        container.innerHTML = '<p class="text-xs text-slate-400 text-center py-2">Belum ada stok tercatat.</p>';
        return;
    }

    container.innerHTML = dist.slice(0, 6).map((item, idx) => {
        const color = DONUT_PALETTE[idx % DONUT_PALETTE.length];
        const qty = Number(item.totalStok) || 0;
        const pct = totalUnit > 0 ? Math.round((qty / totalUnit) * 100) : 0;
        return `
            <div class="flex items-center justify-between text-xs">
                <div class="flex items-center gap-2 min-w-0">
                    <span class="w-2.5 h-2.5 rounded-full flex-shrink-0" style="background-color: ${color};"></span>
                    <span class="text-slate-600 truncate">${escapeHtml(item.kategori)}</span>
                </div>
                <div class="flex items-center gap-2 shrink-0">
                    <span class="font-semibold text-slate-700">${qty.toLocaleString()}</span>
                    <span class="text-slate-400 w-9 text-right">${pct}%</span>
                </div>
            </div>`;
    }).join('');
}

async function loadDashboard(forceServer = false) {
    try {
        if (appState.cacheDashboard && !forceServer) {
            renderDashboardUI(appState.cacheDashboard);
            return;
        }
        setBackgroundSyncIndicator(true);
        const res = await ApiClient.callApi('getDashboardData');
        if (res.success && res.data) {
            appState.cacheDashboard = res.data;
            renderDashboardUI(res.data);
        } else if (res.code !== 'UNAUTHORIZED') {
            Swal.fire({ toast: true, position: 'top-end', icon: 'error', title: res.message || 'Gagal memuat dashboard', showConfirmButton: false, timer: 2500 });
        }
    } catch (e) {
        console.error(e);
    } finally {
        setBackgroundSyncIndicator(false);
        hideLoader();
    }
}

function renderCharts(data, seriesIn, seriesOut) {
    if (typeof Chart === 'undefined') return;
    const labels = Array.isArray(data.trendLabels) && data.trendLabels.length === 7
        ? data.trendLabels
        : ['H-6', 'H-5', 'H-4', 'H-3', 'H-2', 'Kemarin', 'Hari Ini'];

    const ctxTrend = document.getElementById('trendChart');
    if (appState.charts.trend) appState.charts.trend.destroy();

    const gCtx = ctxTrend.getContext('2d');
    const gradient = gCtx.createLinearGradient(0, 0, 0, 220);
    gradient.addColorStop(0, 'rgba(232, 62, 94, 0.14)');
    gradient.addColorStop(1, 'rgba(232, 62, 94, 0.0)');

    appState.charts.trend = new Chart(ctxTrend, {
        type: 'line',
        data: {
            labels,
            datasets: [
                {
                    label: appState.chartMode === 'qty' ? 'Unit Masuk' : 'Trx Masuk',
                    data: seriesIn,
                    borderColor: '#e83e5e',
                    backgroundColor: gradient,
                    fill: true,
                    borderWidth: 2.5,
                    tension: 0.45,
                    pointRadius: [0, 0, 0, 0, 0, 0, 5],
                    pointHoverRadius: 6,
                    pointBackgroundColor: '#e83e5e',
                    pointBorderColor: '#ffffff',
                    pointBorderWidth: 2
                },
                {
                    label: appState.chartMode === 'qty' ? 'Unit Keluar' : 'Trx Keluar',
                    data: seriesOut,
                    borderColor: '#cbd5e1',
                    backgroundColor: 'transparent',
                    borderWidth: 2,
                    borderDash: [4, 4],
                    tension: 0.45,
                    pointRadius: 0,
                    pointHoverRadius: 5,
                    pointBackgroundColor: '#94a3b8',
                    pointBorderColor: '#ffffff',
                    pointBorderWidth: 2
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: { mode: 'index', intersect: false },
            plugins: {
                legend: { display: false },
                tooltip: {
                    backgroundColor: '#ffffff',
                    titleColor: '#64748b',
                    bodyColor: '#1e293b',
                    borderColor: '#e6e9f2',
                    borderWidth: 1,
                    padding: 10,
                    boxPadding: 5,
                    usePointStyle: true,
                    titleFont: { family: 'Inter', size: 11, weight: '500' },
                    bodyFont: { family: 'Inter', size: 12, weight: '600' }
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    border: { display: false },
                    grid: { color: '#f1f3f8' },
                    ticks: {
                        color: '#94a3b8',
                        font: { family: 'Inter', size: 11 },
                        precision: 0
                    }
                },
                x: {
                    border: { display: false },
                    grid: { display: false },
                    ticks: {
                        color: (ctx) => (ctx.index === labels.length - 1 ? '#e83e5e' : '#94a3b8'),
                        font: (ctx) => ({
                            family: 'Inter',
                            size: 11,
                            weight: ctx.index === labels.length - 1 ? '700' : '500'
                        })
                    }
                }
            }
        }
    });

    const ctxRatio = document.getElementById('ratioChart');
    if (appState.charts.ratio) appState.charts.ratio.destroy();

    const dist = Array.isArray(data.categoryDistribution) ? data.categoryDistribution.filter((c) => Number(c.totalStok) > 0) : [];
    const hasData = dist.length > 0;
    const totalUnit = dist.reduce((acc, c) => acc + (Number(c.totalStok) || 0), 0);

    appState.charts.ratio = new Chart(ctxRatio, {
        type: 'doughnut',
        data: {
            labels: hasData ? dist.map((c) => c.kategori) : ['Kosong'],
            datasets: [{
                data: hasData ? dist.map((c) => Number(c.totalStok) || 0) : [1],
                backgroundColor: hasData ? dist.map((_, i) => DONUT_PALETTE[i % DONUT_PALETTE.length]) : ['#e2e8f0'],
                borderWidth: 0,
                hoverOffset: hasData ? 8 : 0
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '64%',
            onHover: (evt, activeEls) => {
                const valEl = document.getElementById('donut-highlight-val');
                const labelEl = document.getElementById('donut-highlight-label');
                if (!valEl || !labelEl || !hasData) return;
                if (activeEls && activeEls.length > 0) {
                    const idx = activeEls[0].index;
                    const item = dist[idx];
                    valEl.textContent = (Number(item.totalStok) || 0).toLocaleString();
                    labelEl.textContent = item.kategori;
                } else {
                    valEl.textContent = totalUnit.toLocaleString();
                    labelEl.textContent = 'Total Unit';
                }
            },
            plugins: {
                legend: { display: false },
                tooltip: {
                    enabled: hasData,
                    backgroundColor: '#ffffff',
                    titleColor: '#64748b',
                    bodyColor: '#1e293b',
                    borderColor: '#e6e9f2',
                    borderWidth: 1,
                    padding: 10,
                    callbacks: {
                        label: (ctx) => {
                            const val = Number(ctx.raw) || 0;
                            const pct = totalUnit > 0 ? Math.round((val / totalUnit) * 100) : 0;
                            return ` ${val.toLocaleString()} unit (${pct}%)`;
                        }
                    }
                }
            }
        }
    });
}

// =========================================================================
// MASTER BARANG (FILTER + QUICK FILTER + SORT + CRUD AMAN XSS)
// =========================================================================
function getFilteredSortedBarang() {
    const query = (document.getElementById('searchBarang').value || '').toLowerCase().trim();
    const list = (appState.dataBarang || []).filter((item) => {
        if (appState.quickFilter) {
            if (appState.quickFilter === 'stock:low' && (parseInt(item.stok, 10) || 0) >= 5) {
                return false;
            }
            if (appState.quickFilter.startsWith('cat:')) {
                const targetCat = appState.quickFilter.slice(4).toLowerCase();
                if (String(item.kategori || '').toLowerCase() !== targetCat) {
                    return false;
                }
            }
        }

        if (!query) return true;
        return (
            String(item.kode || '').toLowerCase().includes(query) ||
            String(item.nama || '').toLowerCase().includes(query) ||
            String(item.kategori || '').toLowerCase().includes(query)
        );
    });

    const { col, asc } = appState.sortBarang;
    if (col) {
        list.sort((a, b) => {
            const vA = col === 'stok' ? Number(a[col]) || 0 : String(a[col] || '').toLowerCase();
            const vB = col === 'stok' ? Number(b[col]) || 0 : String(b[col] || '').toLowerCase();
            if (vA < vB) return asc ? -1 : 1;
            if (vA > vB) return asc ? 1 : -1;
            return 0;
        });
    }
    return list;
}

function renderFilteredBarang() {
    renderTableBarang(getFilteredSortedBarang());
    updateLowStockIndicators();
}

async function loadBarang(forceServer = false) {
    try {
        if (appState.barangLoaded && !forceServer) {
            renderFilteredBarang();
            return;
        }
        renderFilteredBarang();
        setBackgroundSyncIndicator(true);

        const res = await ApiClient.callApi('getBarang');
        if (res.success && Array.isArray(res.data)) {
            appState.dataBarang = res.data;
            appState.barangLoaded = true;
            renderFilteredBarang();
        } else if (res.code !== 'UNAUTHORIZED') {
            Swal.fire({ icon: 'error', title: 'Gagal Memuat Data', text: res.message || 'Terjadi kesalahan saat mengambil data barang.' });
        }
    } catch (e) {
        console.error(e);
    } finally {
        setBackgroundSyncIndicator(false);
        hideLoader();
    }
}

function renderTableBarang(data) {
    const tbody = document.getElementById('tableBodyBarang');
    const emptyState = document.getElementById('emptyStateBarang');
    tbody.innerHTML = '';

    const list = Array.isArray(data) ? data : [];
    if (list.length === 0) {
        tbody.parentElement.classList.add('hidden-view');
        emptyState.classList.remove('hidden-view');
        document.getElementById('footTotalJenis').textContent = '0 Jenis';
        document.getElementById('footTotalStok').textContent = '0';
        document.getElementById('summaryGrandTotal').textContent = '0 Tools';
        document.getElementById('summaryTotalTipe').textContent = '(0 Jenis)';
        return;
    }

    tbody.parentElement.classList.remove('hidden-view');
    emptyState.classList.add('hidden-view');

    let totalStokAll = 0;

    list.forEach((item) => {
        const stokNum = parseInt(item.stok, 10) || 0;
        totalStokAll += stokNum;
        const kat = item.kategori || 'Lainnya';

        let stockClass = 'text-slate-800';
        let stockIcon = '';
        if (stokNum === 0) {
            stockClass = 'text-brand-600';
            stockIcon = '<i class="fas fa-exclamation-circle text-brand-600 mr-1 text-xs"></i>';
        } else if (stokNum < 5) {
            stockClass = 'text-amber-500';
        }

        const safeKode = escapeHtml(item.kode);
        const safeNama = escapeHtml(item.nama);
        const safeKat = escapeHtml(kat);
        const safeSatuan = escapeHtml(item.satuan);

        const tr = document.createElement('tr');
        tr.className = 'bg-white hover:bg-[#fafbfe] transition-colors';
        tr.innerHTML = `
            <td class="px-2 sm:px-5 py-2.5 sm:py-3.5 whitespace-nowrap text-[10px] sm:text-xs font-semibold text-brand-600">
                <button type="button" data-action="detail" data-kode="${safeKode}" class="font-bold text-brand-600 hover:text-brand-700 hover:underline cursor-pointer text-left truncate max-w-full">
                    ${safeKode}
                </button>
            </td>
            <td class="px-2 sm:px-5 py-2.5 sm:py-3.5 whitespace-normal md:whitespace-nowrap break-words leading-snug text-[10px] sm:text-xs font-medium text-slate-700">${safeNama}</td>
            <td class="hidden md:table-cell px-5 py-3.5 whitespace-nowrap text-xs text-slate-500"><span class="px-2.5 py-0.5 inline-flex text-[11px] leading-4 font-medium rounded-full bg-slate-100 text-slate-600">${safeKat}</span></td>
            <td class="px-2 sm:px-5 py-2.5 sm:py-3.5 whitespace-nowrap text-center md:text-left ${stockClass}">
                <span class="text-[13px] sm:text-[17px] font-bold tracking-tight inline-flex items-center justify-center md:justify-start gap-0.5 sm:gap-1">${stockIcon} ${stokNum}</span>
            </td>
            <td class="hidden md:table-cell px-5 py-3.5 whitespace-nowrap text-xs text-slate-400">${safeSatuan}</td>
            <td class="hidden md:table-cell px-5 py-3.5 whitespace-nowrap text-xs text-center">
                <div class="flex justify-center gap-1.5">
                    <button type="button" data-action="edit" data-kode="${safeKode}" class="text-slate-500 hover:text-brand-600 bg-slate-100 hover:bg-brand-50 w-7 h-7 rounded-lg cursor-pointer flex items-center justify-center transition-colors" title="Edit Data"><i class="fas fa-edit text-xs pointer-events-none"></i></button>
                    <button type="button" data-action="delete" data-kode="${safeKode}" class="text-slate-500 hover:text-red-600 bg-slate-100 hover:bg-red-50 w-7 h-7 rounded-lg cursor-pointer flex items-center justify-center transition-colors" title="Hapus Data"><i class="fas fa-trash text-xs pointer-events-none"></i></button>
                </div>
            </td>`;
        tbody.appendChild(tr);
    });

    document.getElementById('footTotalJenis').textContent = `${list.length} Jenis`;
    document.getElementById('footTotalStok').textContent = totalStokAll.toLocaleString();
    document.getElementById('summaryGrandTotal').textContent = `${totalStokAll.toLocaleString()} Tools`;
    document.getElementById('summaryTotalTipe').textContent = `(${list.length} Jenis Tipe)`;
}

function showDetailBarang(kode) {
    const item = appState.dataBarang.find((b) => b.kode === kode);
    if (!item) return;

    document.getElementById('detKode').textContent = item.kode;
    document.getElementById('detNama').textContent = item.nama;
    document.getElementById('detKategori').textContent = item.kategori || '-';
    document.getElementById('detSatuan').textContent = item.satuan || '-';
    document.getElementById('detStok').textContent = item.stok;

    const stokNum = parseInt(item.stok, 10) || 0;
    const detStokBadge = document.getElementById('detStokBadge');
    if (stokNum === 0) {
        detStokBadge.className = 'px-2.5 py-1 text-xs font-semibold rounded-full bg-brand-50 text-brand-600';
        detStokBadge.textContent = 'Stok Habis';
    } else if (stokNum < 5) {
        detStokBadge.className = 'px-2.5 py-1 text-xs font-semibold rounded-full bg-amber-50 text-amber-600';
        detStokBadge.textContent = 'Stok Menipis';
    } else {
        detStokBadge.className = 'px-2.5 py-1 text-xs font-semibold rounded-full bg-emerald-50 text-emerald-600';
        detStokBadge.textContent = 'Tersedia';
    }

    document.getElementById('btnDetailEdit').onclick = () => {
        closeModal('modalDetailBarang');
        editBarang(item.kode);
    };
    document.getElementById('btnDetailHapus').onclick = () => {
        closeModal('modalDetailBarang');
        hapusBarang(item.kode);
    };

    document.getElementById('modalDetailBarang').classList.remove('hidden-view');
}

function generateNextKodeBarang() {
    const prefix = 'TL-';
    let maxNum = 0;
    if (appState.dataBarang && appState.dataBarang.length > 0) {
        appState.dataBarang.forEach((item) => {
            const kode = String(item.kode || '');
            const match = kode.match(/-(\d+)$/);
            if (match && kode.toUpperCase().startsWith(prefix)) {
                const num = parseInt(match[1], 10);
                if (num > maxNum) maxNum = num;
            }
        });
    }
    return `${prefix}${String(maxNum + 1).padStart(3, '0')}`;
}

function openModalBarang() {
    editingOldKode = null;
    document.getElementById('formBarang').reset();
    const kodeInput = document.getElementById('fKode');
    kodeInput.readOnly = false;
    kodeInput.classList.remove('bg-slate-100', 'cursor-not-allowed');
    document.getElementById('modalTitleBarang').textContent = 'Tambah Data Barang';
    kodeInput.value = generateNextKodeBarang();
    document.getElementById('modalBarang').classList.remove('hidden-view');
}

function editBarang(kode) {
    const item = appState.dataBarang.find((b) => b.kode === kode);
    if (!item) return;
    editingOldKode = item.kode;
    const kodeInput = document.getElementById('fKode');
    kodeInput.value = item.kode;
    kodeInput.readOnly = false;
    kodeInput.classList.remove('bg-slate-100', 'cursor-not-allowed');
    document.getElementById('fNama').value = item.nama;
    document.getElementById('fKategori').value = item.kategori;
    document.getElementById('fSatuan').value = item.satuan;
    document.getElementById('fStok').value = item.stok;
    document.getElementById('modalTitleBarang').textContent = 'Edit Data Barang';
    document.getElementById('modalBarang').classList.remove('hidden-view');
}

async function hapusBarang(kode) {
    const item = appState.dataBarang.find((b) => b.kode === kode);
    const stok = item ? parseInt(item.stok, 10) || 0 : 0;
    const warningHtml = stok > 0
        ? `Yakin ingin menghapus <b>${escapeHtml(kode)}</b>?<br><br><span class="text-xs text-red-600 font-semibold"><i class="fas fa-exclamation-triangle mr-1"></i>Perhatian: Barang ini masih memiliki stok ${stok} ${escapeHtml(item ? item.satuan : '')}.</span>`
        : `Yakin ingin menghapus <b>${escapeHtml(kode)}</b>?`;

    const result = await Swal.fire({
        title: 'Hapus Barang?',
        html: warningHtml,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#e83e5e',
        confirmButtonText: 'Ya, Hapus!'
    });
    if (!result.isConfirmed) return;

    const backup = [...appState.dataBarang];
    appState.dataBarang = appState.dataBarang.filter((b) => b.kode !== kode);
    renderFilteredBarang();
    setBackgroundSyncIndicator(true);

    const res = await ApiClient.callApi('deleteBarang', { kode, force: stok > 0 });
    setBackgroundSyncIndicator(false);

    if (res.success) {
        appState.cacheDashboard = null;
        Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Data berhasil dihapus!', timer: 1500, showConfirmButton: false });
    } else {
        appState.dataBarang = backup;
        renderFilteredBarang();
        if (res.code !== 'UNAUTHORIZED') {
            Swal.fire({ icon: 'error', title: 'Gagal', text: res.message || 'Gagal menghapus data.' });
        }
    }
}

async function submitBarang() {
    if (appState.isSubmittingBarang) return;

    const f = document.getElementById('formBarang');
    if (!f.checkValidity()) {
        f.reportValidity();
        return;
    }

    const k = document.getElementById('fKode').value.trim().toUpperCase();
    const n = document.getElementById('fNama').value.trim();
    const kat = document.getElementById('fKategori').value;
    const sat = document.getElementById('fSatuan').value.trim();
    const stk = parseInt(document.getElementById('fStok').value, 10);
    const oldKode = editingOldKode;
    const isEdit = Boolean(oldKode);

    if (!Number.isInteger(stk) || stk < 0) {
        return Swal.fire({ icon: 'warning', title: 'Stok Tidak Valid', text: 'Stok harus berupa bilangan bulat 0 atau lebih.' });
    }

    const btn = document.getElementById('btnSubmitBarang');
    const defaultHtml = 'Simpan Data';
    appState.isSubmittingBarang = true;
    setButtonLoading(btn, true, '<i class="fas fa-circle-notch fa-spin mr-1"></i> Menyimpan...', defaultHtml);
    setBackgroundSyncIndicator(true);

    try {
        const res = await ApiClient.callApi('addBarang', {
            kode: k,
            oldKode: oldKode || k,
            nama: n,
            kat,
            sat,
            stok: stk,
            isEdit
        });

        if (res.success) {
            const saved = res.data || { kode: k, nama: n, kategori: kat, satuan: sat, stok: stk };
            if (isEdit) {
                const idx = appState.dataBarang.findIndex((b) => b.kode === oldKode);
                if (idx !== -1) appState.dataBarang[idx] = saved;
                else appState.dataBarang.push(saved);

                if (oldKode !== saved.kode) {
                    if (Array.isArray(appState.cacheMasuk)) {
                        appState.cacheMasuk.forEach((t) => { if (t.kode === oldKode) t.kode = saved.kode; });
                    }
                    if (Array.isArray(appState.cacheKeluar)) {
                        appState.cacheKeluar.forEach((t) => { if (t.kode === oldKode) t.kode = saved.kode; });
                    }
                }
            } else {
                appState.dataBarang.push(saved);
            }

            appState.cacheDashboard = null;
            editingOldKode = null;
            closeModal('modalBarang');
            renderFilteredBarang();
            Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: res.message || 'Data barang tersimpan', timer: 1500, showConfirmButton: false });
        } else if (res.code !== 'UNAUTHORIZED') {
            Swal.fire({ icon: 'error', title: 'Gagal Menyimpan', text: res.message || 'Terjadi kesalahan saat menyimpan data.' });
        }
    } finally {
        setBackgroundSyncIndicator(false);
        appState.isSubmittingBarang = false;
        setButtonLoading(btn, false, '', defaultHtml);
    }
}

function downloadDataCSV() {
    if (!appState.dataBarang || appState.dataBarang.length === 0) {
        return Swal.fire({ icon: 'info', title: 'Kosong', text: 'Belum ada data barang untuk diekspor.' });
    }
    const headers = ['Kode', 'Nama Barang', 'Kategori', 'Stok', 'Satuan'];
    const csvRows = [headers.map(escapeCsvCell).join(',')];
    appState.dataBarang.forEach((r) => {
        csvRows.push([
            escapeCsvCell(r.kode),
            escapeCsvCell(r.nama),
            escapeCsvCell(r.kategori),
            escapeCsvCell(r.stok),
            escapeCsvCell(r.satuan)
        ].join(','));
    });

    const blob = new Blob(['\uFEFF' + csvRows.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Master_Barang_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => window.URL.revokeObjectURL(url), 1000);
}

// =========================================================================
// SEARCHABLE DROPDOWN UNTUK FORM TRANSAKSI
// =========================================================================
function toggleSearchableDropdown() {
    const menu = document.getElementById('dropdownMenu');
    if (!menu) return;
    if (menu.classList.contains('hidden')) openSearchableDropdown();
    else closeSearchableDropdown();
}

function openSearchableDropdown() {
    const menu = document.getElementById('dropdownMenu');
    const chevron = document.getElementById('dropdownChevron');
    const searchInput = document.getElementById('dropdownSearchInput');
    if (!menu) return;
    menu.classList.remove('hidden');
    if (chevron) chevron.classList.add('rotate-180');
    populateDropdownBarang(searchInput.value || '');
    setTimeout(() => {
        if (searchInput) searchInput.focus();
    }, 60);
}

function closeSearchableDropdown() {
    const menu = document.getElementById('dropdownMenu');
    const chevron = document.getElementById('dropdownChevron');
    if (!menu) return;
    menu.classList.add('hidden');
    if (chevron) chevron.classList.remove('rotate-180');
}

function clearSearchDropdown() {
    const searchInput = document.getElementById('dropdownSearchInput');
    const clearBtn = document.getElementById('clearDropdownSearch');
    if (searchInput) {
        searchInput.value = '';
        searchInput.focus();
    }
    if (clearBtn) clearBtn.classList.add('hidden');
    populateDropdownBarang('');
}

function selectBarangInDropdown(kode) {
    const item = appState.dataBarang.find((b) => b.kode === kode);
    const hiddenInput = document.getElementById('tKode');
    const btnText = document.getElementById('dropdownBtnText');
    const infoEl = document.getElementById('tStokInfo');

    if (item) {
        hiddenInput.value = item.kode;
        btnText.innerHTML = `<span class="font-bold text-brand-600">${escapeHtml(item.kode)}</span> - <span class="font-medium text-slate-800">${escapeHtml(item.nama)}</span>`;
        infoEl.innerHTML = `Sisa Stok: <strong class="${item.stok == 0 ? 'text-brand-600' : 'text-emerald-600'}">${escapeHtml(item.stok)} ${escapeHtml(item.satuan)}</strong>`;
        if (appState.currentTrxType === 'Keluar') {
            document.getElementById('tJumlah').setAttribute('max', item.stok);
        } else {
            document.getElementById('tJumlah').removeAttribute('max');
        }
    } else {
        hiddenInput.value = '';
        btnText.innerHTML = '<span class="text-slate-400">-- Pilih Barang --</span>';
        infoEl.textContent = '';
    }
    closeSearchableDropdown();
}

function resetSearchableDropdown() {
    const hiddenInput = document.getElementById('tKode');
    if (hiddenInput) hiddenInput.value = '';
    const btnText = document.getElementById('dropdownBtnText');
    if (btnText) btnText.innerHTML = '<span class="text-slate-400">-- Pilih Barang --</span>';
    const searchInput = document.getElementById('dropdownSearchInput');
    if (searchInput) searchInput.value = '';
    const clearBtn = document.getElementById('clearDropdownSearch');
    if (clearBtn) clearBtn.classList.add('hidden');
    const infoEl = document.getElementById('tStokInfo');
    if (infoEl) infoEl.textContent = '';
    closeSearchableDropdown();
}

function populateDropdownBarang(filterKeyword = '') {
    const listEl = document.getElementById('dropdownOptionsList');
    const noResultEl = document.getElementById('dropdownNoResult');
    const clearBtn = document.getElementById('clearDropdownSearch');
    if (!listEl) return;

    if (clearBtn) {
        if (filterKeyword) clearBtn.classList.remove('hidden');
        else clearBtn.classList.add('hidden');
    }

    listEl.innerHTML = '';
    const kw = filterKeyword.toLowerCase().trim();
    const filtered = (appState.dataBarang || []).filter((b) => {
        if (!kw) return true;
        return (
            String(b.kode || '').toLowerCase().includes(kw) ||
            String(b.nama || '').toLowerCase().includes(kw) ||
            String(b.kategori || '').toLowerCase().includes(kw)
        );
    });

    if (filtered.length === 0) {
        listEl.classList.add('hidden');
        if (noResultEl) noResultEl.classList.remove('hidden');
        return;
    }

    listEl.classList.remove('hidden');
    if (noResultEl) noResultEl.classList.add('hidden');

    const currentKode = document.getElementById('tKode') ? document.getElementById('tKode').value : '';

    filtered.forEach((b) => {
        const isSelected = b.kode === currentKode;
        const li = document.createElement('li');
        li.className = `px-3 py-2 cursor-pointer transition-colors flex items-center justify-between gap-2 hover:bg-brand-50/50 ${isSelected ? 'bg-brand-50 font-bold' : ''}`;
        const stockBadge = `<span class="text-[11px] ${b.stok == 0 ? 'text-brand-600 font-bold' : 'text-slate-400'}">Stok: ${escapeHtml(b.stok)} ${escapeHtml(b.satuan || '')}</span>`;

        li.innerHTML = `
            <div class="flex flex-col min-w-0 pr-2">
                <div class="flex items-center gap-1.5 truncate">
                    <span class="text-xs font-bold text-brand-600">${escapeHtml(b.kode)}</span>
                    <span class="text-xs text-slate-700 truncate">${escapeHtml(b.nama)}</span>
                </div>
            </div>
            <div class="shrink-0 flex items-center gap-1.5">
                ${stockBadge}
                ${isSelected ? '<i class="fas fa-check text-brand-600 text-xs"></i>' : ''}
            </div>`;
        li.addEventListener('click', () => selectBarangInDropdown(b.kode));
        listEl.appendChild(li);
    });
}

// =========================================================================
// TRANSAKSI (PAGINASI + FILTER + SORT + ANTI DOUBLE SUBMIT)
// =========================================================================
function getTrxDefaultButtonHtml() {
    return appState.currentTrxType === 'Masuk'
        ? '<i class="fas fa-plus"></i> Tambah Stok'
        : '<i class="fas fa-minus"></i> Kurangi Stok';
}

function getCurrentTrxMeta() {
    return appState.currentTrxType === 'Masuk' ? appState.metaMasuk : appState.metaKeluar;
}

function updateTrxFooterInfo() {
    const infoEl = document.getElementById('trxPaginationInfo');
    const btnMore = document.getElementById('btnLoadMoreTrx');
    if (!infoEl || !btnMore) return;

    const loaded = (appState.dataTransaksi || []).length;
    const meta = getCurrentTrxMeta();
    const total = Math.max(meta.total || 0, loaded);

    if (total === 0) {
        infoEl.textContent = '';
        btnMore.classList.add('hidden-view');
        return;
    }

    infoEl.textContent = `Menampilkan ${loaded} dari ${total} transaksi`;
    if (meta.hasMore) btnMore.classList.remove('hidden-view');
    else btnMore.classList.add('hidden-view');
}

function getFilteredSortedTransaksi() {
    const query = (document.getElementById('searchTransaksi').value || '').toLowerCase().trim();
    const list = (appState.dataTransaksi || []).filter((i) => {
        if (!query) return true;
        return (
            String(i.kode || '').toLowerCase().includes(query) ||
            String(i.nama || '').toLowerCase().includes(query) ||
            String(i.keterangan || '').toLowerCase().includes(query) ||
            String(i.tanggal || '').toLowerCase().includes(query)
        );
    });

    const { col, asc } = appState.sortTrx;
    if (col) {
        list.sort((a, b) => {
            let vA = a[col];
            let vB = b[col];
            if (col === 'jumlah') {
                vA = Number(vA) || 0;
                vB = Number(vB) || 0;
            } else if (col === 'tanggal') {
                vA = parseTrxDate(String(vA || ''));
                vB = parseTrxDate(String(vB || ''));
            } else {
                vA = String(vA || '').toLowerCase();
                vB = String(vB || '').toLowerCase();
            }
            if (vA < vB) return asc ? -1 : 1;
            if (vA > vB) return asc ? 1 : -1;
            return 0;
        });
    }
    return list;
}

function renderFilteredTransaksi() {
    renderTableTransaksi(getFilteredSortedTransaksi());
    updateTrxFooterInfo();
}

async function loadTransaksi(forceServer = false) {
    try {
        const isMasuk = appState.currentTrxType === 'Masuk';
        const titleEl = document.getElementById('trxFormTitle');
        const btnEl = document.getElementById('btnSubmitTrx');

        if (isMasuk) {
            titleEl.innerHTML = '<i class="fas fa-arrow-down text-emerald-500"></i> Form Barang Masuk';
            btnEl.className = 'bg-emerald-500 hover:bg-emerald-600 text-white px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-colors flex items-center justify-center gap-2 shadow-sm w-full sm:w-auto cursor-pointer';
        } else {
            titleEl.innerHTML = '<i class="fas fa-arrow-up text-brand-600"></i> Form Barang Keluar';
            btnEl.className = 'bg-brand-600 hover:bg-brand-700 text-white px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-colors flex items-center justify-center gap-2 shadow-sm w-full sm:w-auto cursor-pointer';
        }
        btnEl.innerHTML = getTrxDefaultButtonHtml();

        document.getElementById('tStokInfo').textContent = '';
        document.getElementById('formTransaksi').reset();
        resetSearchableDropdown();

        const cachedTrx = isMasuk ? appState.cacheMasuk : appState.cacheKeluar;
        if (appState.barangLoaded && cachedTrx !== null && !forceServer) {
            appState.dataTransaksi = cachedTrx;
            populateDropdownBarang();
            renderFilteredTransaksi();
            return;
        }

        appState.dataTransaksi = cachedTrx || [];
        populateDropdownBarang();
        renderFilteredTransaksi();
        setBackgroundSyncIndicator(true);

        const [brgRes, trxRes] = await Promise.all([
            appState.barangLoaded && !forceServer
                ? Promise.resolve({ success: true, data: appState.dataBarang })
                : ApiClient.callApi('getBarang'),
            ApiClient.callApi('getTransaksi', {
                jenis: appState.currentTrxType,
                offset: 0,
                limit: APP_CONFIG.TRX_PAGE_SIZE
            })
        ]);

        if (brgRes.success && Array.isArray(brgRes.data)) {
            appState.dataBarang = brgRes.data;
            appState.barangLoaded = true;
            updateLowStockIndicators();
        }
        if (trxRes.success && Array.isArray(trxRes.data)) {
            appState.dataTransaksi = trxRes.data;
            const meta = { total: trxRes.total || trxRes.data.length, hasMore: Boolean(trxRes.hasMore) };
            if (isMasuk) {
                appState.cacheMasuk = trxRes.data;
                appState.metaMasuk = meta;
            } else {
                appState.cacheKeluar = trxRes.data;
                appState.metaKeluar = meta;
            }
        } else if (trxRes.code !== 'UNAUTHORIZED') {
            Swal.fire({ icon: 'error', title: 'Gagal Memuat Transaksi', text: trxRes.message || 'Terjadi kesalahan.' });
        }

        populateDropdownBarang();
        renderFilteredTransaksi();
    } catch (e) {
        console.error(e);
    } finally {
        setBackgroundSyncIndicator(false);
        hideLoader();
    }
}

async function loadMoreTransaksi() {
    if (appState.isLoadingMoreTrx) return;
    const isMasuk = appState.currentTrxType === 'Masuk';
    const meta = getCurrentTrxMeta();
    if (!meta.hasMore) return;

    const btn = document.getElementById('btnLoadMoreTrx');
    const defaultHtml = '<i class="fas fa-chevron-down mr-1"></i> Muat Lebih Banyak';
    appState.isLoadingMoreTrx = true;
    setButtonLoading(btn, true, '<i class="fas fa-circle-notch fa-spin mr-1"></i> Memuat...', defaultHtml);

    try {
        const offset = appState.dataTransaksi.length;
        const res = await ApiClient.callApi('getTransaksi', {
            jenis: appState.currentTrxType,
            offset,
            limit: APP_CONFIG.TRX_PAGE_SIZE
        });

        if (res.success && Array.isArray(res.data)) {
            const existingIds = new Set(appState.dataTransaksi.map((t) => t.trxId));
            const newRows = res.data.filter((t) => !existingIds.has(t.trxId));
            appState.dataTransaksi = appState.dataTransaksi.concat(newRows);
            const newMeta = { total: res.total || appState.dataTransaksi.length, hasMore: Boolean(res.hasMore) };
            if (isMasuk) {
                appState.cacheMasuk = appState.dataTransaksi;
                appState.metaMasuk = newMeta;
            } else {
                appState.cacheKeluar = appState.dataTransaksi;
                appState.metaKeluar = newMeta;
            }
            renderFilteredTransaksi();
        } else if (res.code !== 'UNAUTHORIZED') {
            Swal.fire({ icon: 'error', title: 'Gagal', text: res.message || 'Gagal memuat riwayat tambahan.' });
        }
    } finally {
        appState.isLoadingMoreTrx = false;
        setButtonLoading(btn, false, '', defaultHtml);
    }
}

function renderTableTransaksi(data) {
    const tbody = document.getElementById('tableBodyTransaksi');
    const emptyState = document.getElementById('emptyStateTransaksi');
    tbody.innerHTML = '';

    const list = Array.isArray(data) ? data : [];
    if (list.length === 0) {
        tbody.parentElement.classList.add('hidden-view');
        emptyState.classList.remove('hidden-view');
        return;
    }
    tbody.parentElement.classList.remove('hidden-view');
    emptyState.classList.add('hidden-view');

    const isMasuk = appState.currentTrxType === 'Masuk';
    const colorClass = isMasuk ? 'text-emerald-600 bg-emerald-50' : 'text-brand-600 bg-brand-50';

    list.forEach((item) => {
        const safeTrxId = escapeHtml(item.trxId);
        const safeTanggal = escapeHtml(item.tanggal);
        const safeKode = escapeHtml(item.kode);
        const safeNama = escapeHtml(item.nama);
        const safeKet = escapeHtml(item.keterangan);
        const validImg = sanitizeImageUrl(item.bukti);

        let btnBukti = '<span class="text-slate-300">-</span>';
        if (validImg) {
            btnBukti = `<button type="button" data-action="view-bukti" data-trx-id="${safeTrxId}" class="text-brand-600 hover:text-brand-700 bg-brand-50 px-1.5 sm:px-2.5 py-1 rounded-lg text-[10px] sm:text-xs border border-brand-100 cursor-pointer"><i class="fas fa-image pointer-events-none sm:mr-1"></i><span class="hidden sm:inline">Lihat</span></button>`;
        }

        const tr = document.createElement('tr');
        tr.className = 'bg-white hover:bg-[#fafbfe] transition-colors';
        tr.innerHTML = `
            <td class="px-2 sm:px-5 py-2.5 sm:py-3.5 whitespace-normal sm:whitespace-nowrap text-[9.5px] sm:text-xs text-slate-400 leading-tight">${safeTanggal}</td>
            <td class="px-2 sm:px-5 py-2.5 sm:py-3.5 whitespace-normal md:whitespace-nowrap break-words text-[10px] sm:text-xs text-slate-700 leading-snug">
                <div><span class="font-semibold text-brand-600">${safeKode}</span> - <span class="font-medium">${safeNama}</span></div>
                <div class="md:hidden text-[9.5px] text-slate-400 mt-0.5 truncate">${safeKet}</div>
            </td>
            <td class="px-1.5 sm:px-5 py-2.5 sm:py-3.5 whitespace-nowrap text-[10px] sm:text-xs font-bold text-center"><span class="px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-lg ${colorClass}">${isMasuk ? '+' : '-'}${Number(item.jumlah) || 0}</span></td>
            <td class="hidden md:table-cell px-5 py-3.5 whitespace-nowrap text-xs text-slate-500">${safeKet}</td>
            <td class="px-1 sm:px-5 py-2.5 sm:py-3.5 whitespace-nowrap text-center">${btnBukti}</td>
            <td class="px-1 sm:px-5 py-2.5 sm:py-3.5 whitespace-nowrap text-center">
                <button type="button" data-action="delete-trx" data-trx-id="${safeTrxId}" class="text-slate-400 hover:text-red-600 bg-slate-100 hover:bg-red-50 w-6 h-6 sm:w-7 sm:h-7 rounded-lg inline-flex items-center justify-center cursor-pointer transition-colors" title="Hapus &amp; Kembalikan Stok"><i class="fas fa-trash text-[10px] sm:text-xs pointer-events-none"></i></button>
            </td>`;
        tbody.appendChild(tr);
    });
}

async function hapusTransaksi(trxId) {
    const item = appState.dataTransaksi.find((t) => String(t.trxId) === String(trxId));
    if (!item) return;

    const result = await Swal.fire({
        title: 'Hapus Transaksi?',
        html: `Hapus transaksi <b>${escapeHtml(item.kode)}</b> sebanyak <b>${Number(item.jumlah) || 0}</b>?<br><br><span class="text-xs text-red-500">*Stok master akan disesuaikan otomatis.</span>`,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#e83e5e',
        confirmButtonText: 'Ya, Hapus!'
    });
    if (!result.isConfirmed) return;

    setBackgroundSyncIndicator(true);
    const res = await ApiClient.callApi('deleteTransaksi', {
        jenis: appState.currentTrxType,
        trxId: item.trxId
    });
    setBackgroundSyncIndicator(false);

    if (res.success) {
        Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Transaksi dihapus!', timer: 1500, showConfirmButton: false });
        appState.barangLoaded = false;
        appState.cacheDashboard = null;
        loadTransaksi(true);
    } else if (res.code !== 'UNAUTHORIZED') {
        Swal.fire({ icon: 'error', title: 'Gagal', text: res.message || 'Gagal menghapus transaksi.' });
    }
}

document.getElementById('formTransaksi').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (appState.isSubmittingTrx) return;

    const k = document.getElementById('tKode').value;
    const j = parseInt(document.getElementById('tJumlah').value, 10);
    const ket = document.getElementById('tKeterangan').value.trim();
    const fileInput = document.getElementById('tBukti').files[0];

    if (!k) {
        return Swal.fire({ icon: 'warning', title: 'Pilih Barang', text: 'Silakan pilih barang terlebih dahulu.' });
    }
    if (!Number.isInteger(j) || j <= 0) {
        return Swal.fire({ icon: 'warning', title: 'Jumlah Tidak Valid', text: 'Jumlah harus berupa bilangan bulat lebih dari 0.' });
    }
    if (!ket) {
        return Swal.fire({ icon: 'warning', title: 'Keterangan Kosong', text: 'Silakan isi keterangan atau tujuan transaksi.' });
    }

    const itemData = appState.dataBarang.find((b) => b.kode === k);
    if (appState.currentTrxType === 'Keluar' && itemData && j > parseInt(itemData.stok, 10)) {
        return Swal.fire({ icon: 'warning', title: 'Stok Kurang', text: `Stok sisa ${itemData.stok}.` });
    }

    const btn = document.getElementById('btnSubmitTrx');
    const defaultHtml = getTrxDefaultButtonHtml();
    appState.isSubmittingTrx = true;
    setButtonLoading(btn, true, '<i class="fas fa-circle-notch fa-spin"></i> Menyimpan...', defaultHtml);
    setBackgroundSyncIndicator(true);

    try {
        let base64Bukti = '';
        if (fileInput) {
            base64Bukti = await compressImage(fileInput);
        }

        const res = await ApiClient.callApi('prosesTransaksi', {
            jenis: appState.currentTrxType,
            kode: k,
            jumlah: j,
            keterangan: ket,
            bukti: base64Bukti
        });

        if (res.success) {
            Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Transaksi berhasil disimpan', timer: 1500, showConfirmButton: false });
            resetSearchableDropdown();
            appState.barangLoaded = false;
            appState.cacheDashboard = null;
            await loadTransaksi(true);
        } else if (res.code !== 'UNAUTHORIZED') {
            Swal.fire({ icon: 'error', title: 'Gagal', text: res.message || 'Transaksi gagal disimpan.' });
        }
    } catch (err) {
        Swal.fire({ icon: 'error', title: 'Gagal Memproses Gambar', text: err.message || 'File bukti tidak dapat diproses.' });
    } finally {
        setBackgroundSyncIndicator(false);
        appState.isSubmittingTrx = false;
        setButtonLoading(btn, false, '', getTrxDefaultButtonHtml());
    }
});

function viewImage(src) {
    const valid = sanitizeImageUrl(src);
    if (!valid) {
        return Swal.fire({ icon: 'warning', title: 'Gambar Tidak Valid', text: 'URL bukti gambar tidak dapat ditampilkan.' });
    }
    document.getElementById('previewImageEl').src = valid;
    document.getElementById('modalImage').classList.remove('hidden-view');
}

// =========================================================================
// SORTING (MEMPERTAHANKAN FILTER PENCARIAN AKTIF)
// =========================================================================
function sortBarang(col) {
    appState.sortBarang.asc = appState.sortBarang.col === col ? !appState.sortBarang.asc : true;
    appState.sortBarang.col = col;
    document.querySelectorAll('.sort-icon').forEach((el) => {
        el.className = 'fas fa-sort text-slate-300 group-hover:text-slate-500 sort-icon';
    });
    const icon = document.getElementById(`sortIcon-${col}`);
    if (icon) {
        icon.className = appState.sortBarang.asc
            ? 'fas fa-sort-up text-brand-600 sort-icon'
            : 'fas fa-sort-down text-brand-600 sort-icon';
    }
    renderFilteredBarang();
}

function sortTransaksi(col) {
    appState.sortTrx.asc = appState.sortTrx.col === col ? !appState.sortTrx.asc : true;
    appState.sortTrx.col = col;
    document.querySelectorAll('.sort-icon-trx').forEach((el) => {
        el.className = 'fas fa-sort text-slate-300 group-hover:text-slate-500 sort-icon-trx';
    });
    const icon = document.getElementById(`sortIconTrx-${col}`);
    if (icon) {
        icon.className = appState.sortTrx.asc
            ? 'fas fa-sort-up text-brand-600 sort-icon-trx'
            : 'fas fa-sort-down text-brand-600 sort-icon-trx';
    }
    renderFilteredTransaksi();
}

// =========================================================================
// INSPEKSI MINGGUAN & MASTER DATA UNIT
// =========================================================================
function getIsoWeekInfo(offsetWeeks = 0) {
    const now = new Date();
    const base = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offsetWeeks * 7);
    const day = base.getDay() || 7; // Senin = 1 .. Minggu = 7
    const monday = new Date(base.getFullYear(), base.getMonth(), base.getDate() - (day - 1));
    const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6, 23, 59, 59, 999);

    const utc = new Date(Date.UTC(base.getFullYear(), base.getMonth(), base.getDate()));
    const utcDay = utc.getUTCDay() || 7;
    utc.setUTCDate(utc.getUTCDate() + 4 - utcDay);
    const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
    const weekNo = Math.ceil((((utc - yearStart) / 86400000) + 1) / 7);
    const weekKey = `${utc.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;

    const fmtShort = (d) => d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' });
    const rangeText = `${fmtShort(monday)} – ${fmtShort(sunday)} ${sunday.getFullYear()}`;
    const label = offsetWeeks === 0
        ? `Minggu Ini (${weekKey})`
        : offsetWeeks === -1
            ? `Minggu Lalu (${weekKey})`
            : `${Math.abs(offsetWeeks)} Minggu Lalu (${weekKey})`;

    const daysLeft = offsetWeeks === 0
        ? Math.max(0, Math.ceil((sunday.getTime() - now.getTime()) / 86400000))
        : 0;

    return { weekKey, startDate: monday, endDate: sunday, rangeText, label, daysLeft };
}

function populateInspeksiWeekSelect() {
    const select = document.getElementById('inspeksiWeekSelect');
    if (!select) return;
    const weeks = [getIsoWeekInfo(0), getIsoWeekInfo(-1), getIsoWeekInfo(-2)];
    if (!appState.inspeksiWeekKey) appState.inspeksiWeekKey = weeks[0].weekKey;

    select.innerHTML = weeks
        .map((w) => `<option value="${escapeHtml(w.weekKey)}" ${w.weekKey === appState.inspeksiWeekKey ? 'selected' : ''}>${escapeHtml(w.label)}</option>`)
        .join('');

    const active = weeks.find((w) => w.weekKey === appState.inspeksiWeekKey) || weeks[0];
    const rangeEl = document.getElementById('inspeksiWeekRangeText');
    if (rangeEl) rangeEl.textContent = active.rangeText;
}

function onChangeInspeksiWeek() {
    const select = document.getElementById('inspeksiWeekSelect');
    if (!select) return;
    appState.inspeksiWeekKey = select.value;
    populateInspeksiWeekSelect();
    renderInspeksiList();
}

function getUnitInspectionStatus(unit, selectedWeekKey) {
    const currWeek = getIsoWeekInfo(0);
    const prevWeek = getIsoWeekInfo(-1);
    const logs = appState.dataInspeksi || [];

    const selectedLog = logs.find((l) => l.unitId === unit.unitId && l.weekKey === selectedWeekKey && l.status === 'Close');
    if (selectedLog) {
        return { status: 'Close', log: selectedLog, hint: `Selesai: ${selectedLog.tanggal}` };
    }

    if (selectedWeekKey < currWeek.weekKey) {
        return { status: 'Unfinished', log: null, hint: 'Melewati batas minggu' };
    }

    // Minggu ini: jika unit sudah ada sebelum minggu ini & minggu lalu belum Close -> Unfinished
    const createdTs = unit.createdAt ? Date.parse(unit.createdAt) : 0;
    const prevLog = logs.find((l) => l.unitId === unit.unitId && l.weekKey === prevWeek.weekKey && l.status === 'Close');
    if (createdTs && createdTs < currWeek.startDate.getTime() && !prevLog) {
        return { status: 'Unfinished', log: null, hint: 'Inspeksi minggu lalu belum selesai' };
    }

    const leftText = currWeek.daysLeft <= 1 ? 'Batas hari ini' : `Sisa ${currWeek.daysLeft} hari`;
    return { status: 'Open', log: null, hint: leftText };
}

async function fetchInspectionData(forceServer = false) {
    if (appState.unitsLoaded && appState.inspeksiLoaded && !forceServer) {
        return;
    }
    setBackgroundSyncIndicator(true);
    try {
        const [unitRes, inspRes] = await Promise.all([
            ApiClient.callApi('getUnits'),
            ApiClient.callApi('getInspeksi')
        ]);

        if (unitRes.success && Array.isArray(unitRes.data)) {
            appState.dataUnits = unitRes.data;
            appState.unitsLoaded = true;
            appState.inspeksiLocalMode = Boolean(unitRes.localFallback);
        }
        if (inspRes.success && Array.isArray(inspRes.data)) {
            appState.dataInspeksi = inspRes.data;
            appState.inspeksiLoaded = true;
            if (inspRes.localFallback) appState.inspeksiLocalMode = true;
        }
    } catch (e) {
        console.error('Fetch inspection data error:', e);
    } finally {
        setBackgroundSyncIndicator(false);
    }
}

function updateProfilCounters() {
    const units = appState.dataUnits || [];
    const currWeek = getIsoWeekInfo(0).weekKey;
    let pendingCount = 0;
    units.forEach((u) => {
        const st = getUnitInspectionStatus(u, currWeek).status;
        if (st !== 'Close') pendingCount++;
    });

    const elUnit = document.getElementById('profilUnitCount');
    if (elUnit) elUnit.textContent = `${units.length} Unit`;

    const elInsp = document.getElementById('profilInspeksiSummary');
    if (elInsp) {
        if (units.length === 0) {
            elInsp.className = 'px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-500';
            elInsp.textContent = '0 Unit';
        } else if (pendingCount === 0) {
            elInsp.className = 'px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-600';
            elInsp.textContent = 'Semua Close';
        } else {
            elInsp.className = 'px-2 py-0.5 rounded-full text-[10px] font-bold bg-brand-50 text-brand-600';
            elInsp.textContent = `${pendingCount} Pending`;
        }
    }
}

async function loadProfilSummary(forceServer = false) {
    await fetchInspectionData(forceServer);
    updateProfilCounters();
}

async function loadInspeksiView(forceServer = false) {
    populateInspeksiWeekSelect();
    await fetchInspectionData(forceServer);
    updateProfilCounters();
    renderInspeksiList();
}

function renderInspeksiList() {
    const listEl = document.getElementById('inspeksiUnitList');
    const emptyEl = document.getElementById('emptyStateInspeksi');
    const noticeEl = document.getElementById('inspeksiLocalNotice');
    if (!listEl || !emptyEl) return;

    if (noticeEl) {
        if (appState.inspeksiLocalMode) noticeEl.classList.remove('hidden-view');
        else noticeEl.classList.add('hidden-view');
    }

    const weekKey = appState.inspeksiWeekKey || getIsoWeekInfo(0).weekKey;
    const units = appState.dataUnits || [];
    let cntOpen = 0;
    let cntClose = 0;
    let cntUnfinished = 0;

    const enriched = units.map((u) => {
        const info = getUnitInspectionStatus(u, weekKey);
        if (info.status === 'Close') cntClose++;
        else if (info.status === 'Unfinished') cntUnfinished++;
        else cntOpen++;
        return { unit: u, ...info };
    });

    document.getElementById('statInspeksiOpen').textContent = cntOpen;
    document.getElementById('statInspeksiClose').textContent = cntClose;
    document.getElementById('statInspeksiUnfinished').textContent = cntUnfinished;

    document.querySelectorAll('.insp-filter-card').forEach((card) => {
        const f = card.getAttribute('data-insp-filter');
        const active = appState.inspeksiStatusFilter === f;
        card.classList.toggle('ring-2', active);
        card.classList.toggle('ring-brand-600/30', active && f === 'Unfinished');
        card.classList.toggle('ring-emerald-500/30', active && f === 'Close');
        card.classList.toggle('ring-slate-400/40', active && f === 'Open');
    });

    const filtered = appState.inspeksiStatusFilter === 'ALL'
        ? enriched
        : enriched.filter((e) => e.status === appState.inspeksiStatusFilter);

    if (filtered.length === 0) {
        listEl.innerHTML = '';
        listEl.classList.add('hidden-view');
        emptyEl.classList.remove('hidden-view');
        return;
    }

    listEl.classList.remove('hidden-view');
    emptyEl.classList.add('hidden-view');

    listEl.innerHTML = filtered.map(({ unit, status, log, hint }) => {
        const toolCount = Array.isArray(unit.tools) ? unit.tools.length : 0;
        let badgeHtml = '';
        let actionHint = '';

        if (status === 'Close') {
            badgeHtml = '<span class="px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-600 border border-emerald-200 inline-flex items-center gap-1"><i class="fas fa-check-circle text-[10px]"></i>Close</span>';
            const sum = (log && log.summary) || { bagus: 0, rusak: 0, hilang: 0 };
            actionHint = `<span class="text-emerald-600">${sum.bagus || 0} Bagus</span> &bull; <span class="${sum.rusak > 0 ? 'text-amber-600 font-semibold' : 'text-slate-400'}">${sum.rusak || 0} Rusak</span> &bull; <span class="${sum.hilang > 0 ? 'text-brand-600 font-semibold' : 'text-slate-400'}">${sum.hilang || 0} Hilang</span>`;
        } else if (status === 'Unfinished') {
            badgeHtml = '<span class="px-2.5 py-1 rounded-full text-[11px] font-bold bg-brand-50 text-brand-600 border border-brand-200 inline-flex items-center gap-1"><i class="fas fa-exclamation-circle text-[10px]"></i>Unfinished</span>';
            actionHint = `<span class="text-brand-600 font-medium">${escapeHtml(hint)}</span>`;
        } else {
            badgeHtml = '<span class="px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 text-slate-600 border border-slate-200 inline-flex items-center gap-1"><i class="far fa-clock text-[10px]"></i>Open</span>';
            actionHint = `<span class="text-slate-400">${escapeHtml(hint)}</span>`;
        }

        const isLockedUnfinished = status === 'Unfinished';
        const ctaHtml = status === 'Close'
            ? `<span>${toolCount} Tools</span><span class="text-slate-300">&bull;</span><span>Lihat / Edit</span><i class="fas fa-chevron-right text-[9px]"></i>`
            : isLockedUnfinished
                ? `<span>${toolCount} Tools</span><span class="text-slate-300">&bull;</span><span class="inline-flex items-center gap-1"><i class="fas fa-lock text-[9px]"></i>Terkunci</span>`
                : `<span>${toolCount} Tools</span><span class="text-slate-300">&bull;</span><span>Mulai Inspeksi</span><i class="fas fa-chevron-right text-[9px]"></i>`;
        const ctaClass = status === 'Close'
            ? 'text-emerald-600'
            : isLockedUnfinished
                ? 'text-slate-400'
                : 'text-slate-600';
        const cardStyle = isLockedUnfinished
            ? 'pp-card p-4 text-left bg-slate-50/80 opacity-85 cursor-not-allowed flex flex-col justify-between gap-3'
            : 'pp-card p-4 text-left hover:border-slate-300 transition-all cursor-pointer flex flex-col justify-between gap-3';

        return `
            <button type="button" data-action="open-insp" data-unit-id="${escapeHtml(unit.unitId)}" class="${cardStyle}">
                <div class="flex items-start justify-between gap-2.5 w-full">
                    <div class="min-w-0">
                        <p class="text-[11px] font-bold text-brand-600 tracking-wide">${escapeHtml(unit.kodeUnit)}</p>
                        <h3 class="text-sm font-bold text-slate-800 truncate mt-0.5">${escapeHtml(unit.namaUnit)}</h3>
                        <p class="text-[11px] text-slate-400 truncate mt-0.5"><i class="fas fa-map-marker-alt mr-1 text-slate-300"></i>${escapeHtml(unit.lokasi || 'Lokasi belum diisi')}</p>
                    </div>
                    <div class="shrink-0">${badgeHtml}</div>
                </div>
                <div class="pt-2.5 border-t border-[#f1f3f8] flex items-center justify-between gap-2 w-full text-[11px]">
                    <div class="truncate">${actionHint}</div>
                    <span class="shrink-0 font-semibold ${ctaClass} inline-flex items-center gap-1">${ctaHtml}</span>
                </div>
            </button>`;
    }).join('');
}

function openInspeksiForUnit(unitId) {
    const unit = (appState.dataUnits || []).find((u) => u.unitId === unitId);
    if (!unit) return;
    const weekKey = appState.inspeksiWeekKey || getIsoWeekInfo(0).weekKey;
    const info = getUnitInspectionStatus(unit, weekKey);

    if (info.status === 'Close' && info.log) {
        openInspeksiDetailModal(unit, info.log);
        return;
    }
    if (info.status === 'Unfinished') {
        Swal.fire({
            icon: 'warning',
            title: 'Inspeksi Terkunci',
            text: `Inspeksi unit ${unit.kodeUnit} berstatus Unfinished sehingga tidak dapat diedit lagi.`
        });
        return;
    }
    openInspeksiFormModal(unit, weekKey, null);
}

function openInspeksiFormModal(unit, weekKey, prefillLog) {
    const tools = Array.isArray(unit.tools) ? unit.tools : [];
    const isEditing = Boolean(prefillLog);
    appState.activeInspeksiState = {
        unitId: unit.unitId,
        kodeUnit: unit.kodeUnit,
        namaUnit: unit.namaUnit,
        weekKey,
        isEditing,
        items: tools.map((t, idx) => {
            const prev = prefillLog && Array.isArray(prefillLog.items)
                ? prefillLog.items.find((x) => x.id === t.id || x.nama === t.nama)
                : null;
            return {
                id: t.id || `T${idx + 1}`,
                nama: t.nama || `Tool ${idx + 1}`,
                spesifikasi: t.spesifikasi || '',
                status: prev ? prev.status : '',
                foto: prev ? (prev.foto || '') : '',
                keterangan: prev ? (prev.keterangan || '') : ''
            };
        })
    };

    document.getElementById('inspModalUnitName').textContent = `${unit.kodeUnit} - ${unit.namaUnit}`;
    document.getElementById('inspModalUnitMeta').textContent = `${isEditing ? 'Edit Laporan • ' : ''}Periode ${weekKey} • ${unit.lokasi || '-'}`;
    const btnSubmit = document.getElementById('btnSubmitInspeksi');
    if (btnSubmit) {
        btnSubmit.innerHTML = isEditing
            ? '<i class="fas fa-save mr-1"></i> Simpan Perubahan'
            : '<i class="fas fa-check-circle mr-1"></i> Simpan &amp; Close';
    }
    renderInspeksiChecklist();
    document.getElementById('modalInspeksiForm').classList.remove('hidden-view');
}

function renderInspeksiChecklist() {
    const state = appState.activeInspeksiState;
    const container = document.getElementById('inspChecklistContainer');
    const progEl = document.getElementById('inspProgressText');
    if (!state || !container) return;

    const doneCount = state.items.filter((i) => ['Bagus', 'Rusak', 'Hilang'].includes(i.status)).length;
    if (progEl) progEl.textContent = `${doneCount}/${state.items.length} Dicek`;

    container.innerHTML = state.items.map((item, idx) => {
        const isBagus = item.status === 'Bagus';
        const isRusak = item.status === 'Rusak';
        const isHilang = item.status === 'Hilang';
        const safeImg = sanitizeImageUrl(item.foto);

        let extraHtml = '';
        if (isRusak) {
            extraHtml = `
                <div class="mt-3 p-3 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2">
                    <label class="block text-[11px] font-semibold text-amber-800"><i class="fas fa-camera mr-1"></i>Bukti Foto Kerusakan (Wajib)</label>
                    <input type="file" accept="image/*" capture="environment" data-insp-photo="${idx}" class="w-full text-[11px] file:mr-2 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:text-[11px] file:font-semibold file:bg-amber-600 file:text-white cursor-pointer">
                    ${safeImg ? `
                        <div class="flex items-center gap-2.5 pt-1">
                            <img src="${safeImg}" alt="Bukti kerusakan" class="w-14 h-14 object-cover rounded-lg border border-amber-200 bg-white">
                            <span class="text-[11px] text-emerald-600 font-semibold"><i class="fas fa-check-circle mr-1"></i>Foto siap dikirim</span>
                        </div>` : '<p class="text-[10px] text-amber-700">Lampirkan foto bagian yang rusak agar laporan dapat disimpan.</p>'}
                </div>`;
        } else if (isHilang) {
            extraHtml = `
                <div class="mt-3 p-3 rounded-xl bg-brand-50/70 border border-brand-200 space-y-1.5">
                    <label class="block text-[11px] font-semibold text-brand-700"><i class="fas fa-comment-alt mr-1"></i>Keterangan Kehilangan (Wajib)</label>
                    <textarea rows="2" data-insp-note="${idx}" placeholder="Contoh: Hilang saat pekerjaan rigging area Workshop B..." class="w-full px-3 py-2 text-xs bg-white border border-brand-200 rounded-xl outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600">${escapeHtml(item.keterangan || '')}</textarea>
                </div>`;
        }

        return `
            <div class="p-3.5 rounded-xl border border-[#eef0f6] bg-white">
                <div class="flex items-start justify-between gap-2">
                    <div class="min-w-0">
                        <p class="text-xs font-bold text-slate-800">${idx + 1}. ${escapeHtml(item.nama)}</p>
                        ${item.spesifikasi ? `<p class="text-[11px] text-slate-400 mt-0.5">${escapeHtml(item.spesifikasi)}</p>` : ''}
                    </div>
                </div>
                <div class="grid grid-cols-3 gap-2 mt-3">
                    <button type="button" data-insp-status="Bagus" data-tool-idx="${idx}" class="py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${isBagus ? 'bg-emerald-500 text-white border-emerald-500 shadow-sm' : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-emerald-50'}">
                        <i class="fas fa-check mr-1 text-[10px]"></i>Bagus
                    </button>
                    <button type="button" data-insp-status="Rusak" data-tool-idx="${idx}" class="py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${isRusak ? 'bg-amber-500 text-white border-amber-500 shadow-sm' : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-amber-50'}">
                        <i class="fas fa-tools mr-1 text-[10px]"></i>Rusak
                    </button>
                    <button type="button" data-insp-status="Hilang" data-tool-idx="${idx}" class="py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${isHilang ? 'bg-brand-600 text-white border-brand-600 shadow-sm' : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-brand-50'}">
                        <i class="fas fa-times mr-1 text-[10px]"></i>Hilang
                    </button>
                </div>
                ${extraHtml}
            </div>`;
    }).join('');
}

async function submitInspeksi() {
    if (appState.isSubmittingInspeksi || !appState.activeInspeksiState) return;
    const state = appState.activeInspeksiState;

    for (let i = 0; i < state.items.length; i++) {
        const it = state.items[i];
        if (!['Bagus', 'Rusak', 'Hilang'].includes(it.status)) {
            return Swal.fire({ icon: 'warning', title: 'Belum Lengkap', text: `Pilih kondisi untuk tool "${it.nama}".` });
        }
        if (it.status === 'Rusak' && !it.foto) {
            return Swal.fire({ icon: 'warning', title: 'Bukti Foto Wajib', text: `Tool "${it.nama}" berstatus Rusak. Harap lampirkan bukti foto.` });
        }
        if (it.status === 'Hilang' && !String(it.keterangan || '').trim()) {
            return Swal.fire({ icon: 'warning', title: 'Keterangan Wajib', text: `Tool "${it.nama}" berstatus Hilang. Harap isi keterangan.` });
        }
    }

    const btn = document.getElementById('btnSubmitInspeksi');
    const isEditing = Boolean(state.isEditing);
    const defaultHtml = isEditing
        ? '<i class="fas fa-save mr-1"></i> Simpan Perubahan'
        : '<i class="fas fa-check-circle mr-1"></i> Simpan &amp; Close';
    appState.isSubmittingInspeksi = true;
    setButtonLoading(btn, true, '<i class="fas fa-circle-notch fa-spin mr-1"></i> Menyimpan...', defaultHtml);
    setBackgroundSyncIndicator(true);

    try {
        const res = await ApiClient.callApi('saveInspeksi', {
            unitId: state.unitId,
            weekKey: state.weekKey,
            items: state.items
        });

        if (res.success) {
            if (res.localFallback) appState.inspeksiLocalMode = true;
            closeModal('modalInspeksiForm');
            appState.activeInspeksiState = null;
            appState.inspeksiLoaded = false;
            await fetchInspectionData(true);
            updateProfilCounters();
            renderInspeksiList();
            Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: isEditing ? 'Perubahan inspeksi tersimpan!' : 'Inspeksi selesai! Status: Close', timer: 2000, showConfirmButton: false });
        } else if (res.code !== 'UNAUTHORIZED') {
            Swal.fire({ icon: 'error', title: 'Gagal Menyimpan', text: res.message || 'Terjadi kesalahan.' });
        }
    } finally {
        setBackgroundSyncIndicator(false);
        appState.isSubmittingInspeksi = false;
        setButtonLoading(btn, false, '', defaultHtml);
    }
}

function openInspeksiDetailModal(unit, log) {
    document.getElementById('inspDetTitle').textContent = `${unit.kodeUnit} - ${unit.namaUnit}`;
    document.getElementById('inspDetMeta').textContent = `Diperiksa oleh ${log.inspector || '-'} • ${log.tanggal || '-'}`;

    const sum = log.summary || { bagus: 0, rusak: 0, hilang: 0 };
    document.getElementById('inspDetSummary').innerHTML = `
        <span class="px-2.5 py-0.5 rounded-full bg-emerald-500 text-white font-bold text-[11px]">Status: Close</span>
        <div class="flex items-center gap-3 text-[11px] font-semibold">
            <span class="text-emerald-600">${sum.bagus || 0} Bagus</span>
            <span class="text-amber-600">${sum.rusak || 0} Rusak</span>
            <span class="text-brand-600">${sum.hilang || 0} Hilang</span>
        </div>`;

    const itemsContainer = document.getElementById('inspDetItemsContainer');
    const items = Array.isArray(log.items) ? log.items : [];
    itemsContainer.innerHTML = items.map((it, idx) => {
        let badge = '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-600">Bagus</span>';
        let detailExtra = '';
        if (it.status === 'Rusak') {
            badge = '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-600">Rusak</span>';
            const imgUrl = sanitizeImageUrl(it.foto);
            if (imgUrl) {
                detailExtra = `<button type="button" data-det-foto-idx="${idx}" class="mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-700 text-[11px] font-semibold cursor-pointer"><i class="fas fa-image"></i> Lihat Bukti Foto</button>`;
            }
        } else if (it.status === 'Hilang') {
            badge = '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-brand-50 text-brand-600">Hilang</span>';
            detailExtra = `<p class="mt-1.5 text-[11px] text-slate-600 bg-brand-50/60 border border-brand-100 rounded-lg px-2.5 py-1.5"><strong>Ket:</strong> ${escapeHtml(it.keterangan || '-')}</p>`;
        }

        return `
            <div class="p-3 rounded-xl border border-[#eef0f6] bg-white">
                <div class="flex items-start justify-between gap-2">
                    <div class="min-w-0">
                        <p class="text-xs font-semibold text-slate-800">${idx + 1}. ${escapeHtml(it.nama)}</p>
                        ${it.spesifikasi ? `<p class="text-[10.5px] text-slate-400">${escapeHtml(it.spesifikasi)}</p>` : ''}
                    </div>
                    <div class="shrink-0">${badge}</div>
                </div>
                ${detailExtra}
            </div>`;
    }).join('');

    itemsContainer.onclick = (e) => {
        const btn = e.target.closest('button[data-det-foto-idx]');
        if (!btn) return;
        const it = items[parseInt(btn.getAttribute('data-det-foto-idx'), 10)];
        if (it && it.foto) viewImage(it.foto);
    };

    document.getElementById('btnReinspectUnit').onclick = () => {
        closeModal('modalInspeksiDetail');
        openInspeksiFormModal(unit, log.weekKey, log);
    };

    document.getElementById('modalInspeksiDetail').classList.remove('hidden-view');
}

// =========================================================================
// MASTER DATA UNIT (CRUD)
// =========================================================================
async function loadMasterUnitView(forceServer = false) {
    await fetchInspectionData(forceServer);
    updateProfilCounters();
    renderMasterUnitList();
}

function renderMasterUnitList() {
    const listEl = document.getElementById('masterUnitList');
    const emptyEl = document.getElementById('emptyStateUnit');
    const searchEl = document.getElementById('searchUnit');
    if (!listEl || !emptyEl) return;

    const kw = (searchEl ? searchEl.value : '').toLowerCase().trim();
    const list = (appState.dataUnits || []).filter((u) => {
        if (!kw) return true;
        return (
            String(u.kodeUnit || '').toLowerCase().includes(kw) ||
            String(u.namaUnit || '').toLowerCase().includes(kw) ||
            String(u.lokasi || '').toLowerCase().includes(kw)
        );
    });

    if (list.length === 0) {
        listEl.innerHTML = '';
        listEl.classList.add('hidden-view');
        emptyEl.classList.remove('hidden-view');
        return;
    }

    listEl.classList.remove('hidden-view');
    emptyEl.classList.add('hidden-view');

    listEl.innerHTML = list.map((u) => {
        const tools = Array.isArray(u.tools) ? u.tools : [];
        const chips = tools.slice(0, 5).map((t) => `<span class="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-600 text-[10.5px] font-medium truncate max-w-full">${escapeHtml(t.nama)}</span>`).join('');
        const extra = tools.length > 5 ? `<span class="px-2 py-0.5 rounded-lg bg-brand-50 text-brand-600 text-[10.5px] font-semibold">+${tools.length - 5} lagi</span>` : '';

        return `
            <div class="pp-card p-4 flex flex-col justify-between gap-3">
                <div class="flex items-start justify-between gap-2">
                    <div class="min-w-0">
                        <p class="text-[11px] font-bold text-brand-600 tracking-wide">${escapeHtml(u.kodeUnit)}</p>
                        <h3 class="text-sm font-bold text-slate-800 truncate mt-0.5">${escapeHtml(u.namaUnit)}</h3>
                        <p class="text-[11px] text-slate-400 truncate mt-0.5"><i class="fas fa-map-marker-alt mr-1 text-slate-300"></i>${escapeHtml(u.lokasi || 'Lokasi belum diisi')}</p>
                    </div>
                    <div class="flex items-center gap-1 shrink-0">
                        <button type="button" data-unit-action="edit" data-unit-id="${escapeHtml(u.unitId)}" class="w-7 h-7 rounded-lg bg-slate-100 hover:bg-brand-50 text-slate-500 hover:text-brand-600 flex items-center justify-center cursor-pointer transition-colors" title="Edit Unit">
                            <i class="fas fa-edit text-xs pointer-events-none"></i>
                        </button>
                        <button type="button" data-unit-action="delete" data-unit-id="${escapeHtml(u.unitId)}" class="w-7 h-7 rounded-lg bg-slate-100 hover:bg-red-50 text-slate-500 hover:text-red-600 flex items-center justify-center cursor-pointer transition-colors" title="Hapus Unit">
                            <i class="fas fa-trash text-xs pointer-events-none"></i>
                        </button>
                    </div>
                </div>
                <div class="pt-2.5 border-t border-[#f1f3f8] space-y-1.5">
                    <p class="text-[10.5px] font-semibold text-slate-400 uppercase tracking-wider">${tools.length} Tools Terpasang</p>
                    <div class="flex flex-wrap gap-1.5">${chips}${extra}</div>
                </div>
            </div>`;
    }).join('');
}

function closeAllUnitToolSuggestions() {
    document.querySelectorAll('#unitToolsEditorList .unit-tool-suggestions').forEach((ul) => {
        ul.classList.add('hidden');
    });
}

function renderUnitToolSuggestions(inputEl) {
    const wrap = inputEl.closest('.unit-tool-combo');
    if (!wrap) return;
    const ul = wrap.querySelector('.unit-tool-suggestions');
    if (!ul) return;

    const kw = (inputEl.value || '').toLowerCase().trim();
    const list = (appState.dataBarang || []).filter((b) => {
        if (!kw) return true;
        return (
            String(b.kode || '').toLowerCase().includes(kw) ||
            String(b.nama || '').toLowerCase().includes(kw) ||
            String(b.kategori || '').toLowerCase().includes(kw)
        );
    });

    if (list.length === 0) {
        ul.innerHTML = '<li class="px-3 py-2.5 text-[11px] text-slate-400 text-center">Barang tidak ditemukan di Data Barang</li>';
        ul.classList.remove('hidden');
        return;
    }

    ul.innerHTML = list.slice(0, 40).map((b) => `
        <li data-pick-kode="${escapeHtml(b.kode)}" data-pick-nama="${escapeHtml(b.nama)}" class="px-3 py-2 hover:bg-brand-50 cursor-pointer flex items-center justify-between gap-2 transition-colors">
            <div class="min-w-0 truncate">
                <span class="font-bold text-brand-600">${escapeHtml(b.kode)}</span>
                <span class="text-slate-700 ml-1">${escapeHtml(b.nama)}</span>
            </div>
            <span class="shrink-0 text-[10px] text-slate-400">${Number(b.stok) || 0} ${escapeHtml(b.satuan || '')}</span>
        </li>`).join('');
    ul.classList.remove('hidden');
}

function addUnitToolRow(tool = { id: '', nama: '', spesifikasi: '' }) {
    const container = document.getElementById('unitToolsEditorList');
    if (!container) return;
    const row = document.createElement('div');
    row.className = 'unit-tool-row flex items-center gap-2';
    row.innerHTML = `
        <div class="unit-tool-combo relative flex-1 min-w-0">
            <input type="text" data-tool-field="nama" data-tool-kode="${escapeHtml(tool.id || '')}" value="${escapeHtml(tool.nama || '')}" placeholder="Ketik kode atau nama barang..." autocomplete="off" class="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-500/15">
            <ul class="unit-tool-suggestions hidden absolute left-0 right-0 top-full mt-1 bg-white border border-[#e6e9f2] rounded-xl shadow-xl z-[80] max-h-44 overflow-y-auto divide-y divide-slate-50 text-xs"></ul>
        </div>
        <button type="button" data-remove-tool-row class="w-8 h-8 rounded-lg bg-red-50 hover:bg-red-100 text-red-500 flex items-center justify-center cursor-pointer shrink-0" title="Hapus Tool">
            <i class="fas fa-times text-xs pointer-events-none"></i>
        </button>`;
    container.appendChild(row);
}

async function openModalUnit(unitId = null) {
    if (!appState.barangLoaded) {
        setBackgroundSyncIndicator(true);
        const brgRes = await ApiClient.callApi('getBarang');
        setBackgroundSyncIndicator(false);
        if (brgRes.success && Array.isArray(brgRes.data)) {
            appState.dataBarang = brgRes.data;
            appState.barangLoaded = true;
            updateLowStockIndicators();
        }
    }

    const container = document.getElementById('unitToolsEditorList');
    container.innerHTML = '';

    if (unitId) {
        const unit = (appState.dataUnits || []).find((u) => u.unitId === unitId);
        if (!unit) return;
        appState.editingUnitId = unit.unitId;
        document.getElementById('modalTitleUnit').textContent = 'Edit Unit Inspeksi';
        document.getElementById('uKode').value = unit.kodeUnit || '';
        document.getElementById('uNama').value = unit.namaUnit || '';
        document.getElementById('uLokasi').value = unit.lokasi || '';
        (unit.tools || []).forEach((t) => addUnitToolRow(t));
    } else {
        appState.editingUnitId = null;
        document.getElementById('modalTitleUnit').textContent = 'Tambah Unit Inspeksi';
        document.getElementById('formUnit').reset();
        addUnitToolRow();
    }

    closeAllUnitToolSuggestions();
    document.getElementById('modalUnit').classList.remove('hidden-view');
}

async function submitUnit() {
    if (appState.isSubmittingUnit) return;
    const kodeUnit = document.getElementById('uKode').value.trim().toUpperCase();
    const namaUnit = document.getElementById('uNama').value.trim();
    const lokasi = document.getElementById('uLokasi').value.trim();
    const rows = document.querySelectorAll('#unitToolsEditorList .unit-tool-row');
    const masterList = appState.dataBarang || [];

    const tools = [];
    for (let idx = 0; idx < rows.length; idx++) {
        const inputEl = rows[idx].querySelector('[data-tool-field="nama"]');
        const rawNama = inputEl.value.trim();
        const rawKode = (inputEl.getAttribute('data-tool-kode') || '').trim().toUpperCase();
        if (!rawNama) continue;

        if (masterList.length > 0) {
            const matched = masterList.find((b) =>
                (rawKode && String(b.kode || '').toUpperCase() === rawKode && String(b.nama || '').toLowerCase() === rawNama.toLowerCase()) ||
                String(b.nama || '').toLowerCase() === rawNama.toLowerCase() ||
                String(b.kode || '').toUpperCase() === rawNama.toUpperCase()
            );
            if (!matched) {
                return Swal.fire({
                    icon: 'warning',
                    title: 'Barang Tidak Terdaftar',
                    text: `"${rawNama}" belum ada di Data Barang. Ketik lalu pilih tools dari daftar yang muncul.`
                });
            }
            tools.push({ id: matched.kode, nama: matched.nama, spesifikasi: '' });
        } else {
            tools.push({ id: rawKode || `T${idx + 1}`, nama: rawNama, spesifikasi: '' });
        }
    }

    if (!kodeUnit || !namaUnit) {
        return Swal.fire({ icon: 'warning', title: 'Lengkapi Data', text: 'Kode unit dan nama unit wajib diisi.' });
    }
    if (tools.length === 0) {
        return Swal.fire({ icon: 'warning', title: 'Tools Kosong', text: 'Tambahkan minimal 1 item tool dari Data Barang.' });
    }

    const btn = document.getElementById('btnSubmitUnit');
    const defaultHtml = 'Simpan Unit';
    appState.isSubmittingUnit = true;
    setButtonLoading(btn, true, '<i class="fas fa-circle-notch fa-spin mr-1"></i> Menyimpan...', defaultHtml);
    setBackgroundSyncIndicator(true);

    try {
        const res = await ApiClient.callApi('saveUnit', {
            unitId: appState.editingUnitId || '',
            kodeUnit,
            namaUnit,
            lokasi,
            tools
        });

        if (res.success) {
            closeModal('modalUnit');
            appState.unitsLoaded = false;
            await fetchInspectionData(true);
            updateProfilCounters();
            renderMasterUnitList();
            Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: res.message || 'Unit tersimpan', timer: 1500, showConfirmButton: false });
        } else if (res.code !== 'UNAUTHORIZED') {
            Swal.fire({ icon: 'error', title: 'Gagal', text: res.message || 'Gagal menyimpan unit.' });
        }
    } finally {
        setBackgroundSyncIndicator(false);
        appState.isSubmittingUnit = false;
        setButtonLoading(btn, false, '', defaultHtml);
    }
}

async function hapusUnit(unitId) {
    const unit = (appState.dataUnits || []).find((u) => u.unitId === unitId);
    if (!unit) return;
    const result = await Swal.fire({
        title: 'Hapus Unit?',
        html: `Hapus unit <b>${escapeHtml(unit.kodeUnit)}</b> (${escapeHtml(unit.namaUnit)}) dari daftar inspeksi?`,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#e83e5e',
        confirmButtonText: 'Ya, Hapus!'
    });
    if (!result.isConfirmed) return;

    setBackgroundSyncIndicator(true);
    const res = await ApiClient.callApi('deleteUnit', { unitId });
    setBackgroundSyncIndicator(false);

    if (res.success) {
        appState.unitsLoaded = false;
        await fetchInspectionData(true);
        updateProfilCounters();
        renderMasterUnitList();
        Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Unit dihapus!', timer: 1500, showConfirmButton: false });
    } else if (res.code !== 'UNAUTHORIZED') {
        Swal.fire({ icon: 'error', title: 'Gagal', text: res.message || 'Gagal menghapus unit.' });
    }
}

// =========================================================================
// EVENT DELEGATION & INISIALISASI DOM
// =========================================================================
document.addEventListener('DOMContentLoaded', () => {
    // Quick filter di sidebar
    document.querySelectorAll('.quick-filter-item').forEach((btn) => {
        btn.addEventListener('click', () => {
            const filter = btn.getAttribute('data-quick-filter');
            applyQuickFilter(filter);
        });
    });

    // Klik baris tabel Dashboard Tools Paling Aktif / Stok Menipis
    document.getElementById('tableBodyDashTools').addEventListener('click', (e) => {
        const row = e.target.closest('tr[data-kode]');
        if (!row) return;
        showDetailBarang(row.getAttribute('data-kode'));
    });

    // Klik item di modal Notifikasi Stok Kritis
    document.getElementById('notifStokList').addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-notif-kode]');
        if (!btn) return;
        closeModal('modalNotifStok');
        showDetailBarang(btn.getAttribute('data-notif-kode'));
    });

    // Event delegation tabel barang
    document.getElementById('tableBodyBarang').addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-action]');
        if (!btn) return;
        const action = btn.getAttribute('data-action');
        const kode = btn.getAttribute('data-kode');
        if (action === 'detail') showDetailBarang(kode);
        else if (action === 'edit') editBarang(kode);
        else if (action === 'delete') hapusBarang(kode);
    });

    // Event delegation tabel transaksi
    document.getElementById('tableBodyTransaksi').addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-action]');
        if (!btn) return;
        const action = btn.getAttribute('data-action');
        const trxId = btn.getAttribute('data-trx-id');
        if (action === 'delete-trx') {
            hapusTransaksi(trxId);
        } else if (action === 'view-bukti') {
            const item = appState.dataTransaksi.find((t) => String(t.trxId) === String(trxId));
            if (item && item.bukti) viewImage(item.bukti);
        }
    });

    // Filter pencarian barang & transaksi
    document.getElementById('searchBarang').addEventListener('input', renderFilteredBarang);
    document.getElementById('searchTransaksi').addEventListener('input', renderFilteredTransaksi);
    document.getElementById('searchUnit').addEventListener('input', renderMasterUnitList);

    // Filter status inspeksi (Open / Close / Unfinished)
    document.querySelectorAll('.insp-filter-card').forEach((card) => {
        card.addEventListener('click', () => {
            const targetFilter = card.getAttribute('data-insp-filter');
            appState.inspeksiStatusFilter = appState.inspeksiStatusFilter === targetFilter ? 'ALL' : targetFilter;
            renderInspeksiList();
        });
    });

    // Klik kartu unit pada daftar Inspeksi
    document.getElementById('inspeksiUnitList').addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-action="open-insp"]');
        if (!btn) return;
        openInspeksiForUnit(btn.getAttribute('data-unit-id'));
    });

    // Edit/Hapus unit pada Master Data Unit
    document.getElementById('masterUnitList').addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-unit-action]');
        if (!btn) return;
        const act = btn.getAttribute('data-unit-action');
        const uid = btn.getAttribute('data-unit-id');
        if (act === 'edit') openModalUnit(uid);
        else if (act === 'delete') hapusUnit(uid);
    });

    // Interaksi baris tool (autocomplete dari Data Barang & hapus baris) di modal form unit
    const unitToolsEl = document.getElementById('unitToolsEditorList');
    unitToolsEl.addEventListener('click', (e) => {
        const pickItem = e.target.closest('li[data-pick-nama]');
        if (pickItem) {
            const wrap = pickItem.closest('.unit-tool-combo');
            const input = wrap ? wrap.querySelector('[data-tool-field="nama"]') : null;
            if (input) {
                input.value = pickItem.getAttribute('data-pick-nama') || '';
                input.setAttribute('data-tool-kode', pickItem.getAttribute('data-pick-kode') || '');
            }
            closeAllUnitToolSuggestions();
            return;
        }

        const btn = e.target.closest('button[data-remove-tool-row]');
        if (!btn) return;
        if (unitToolsEl.querySelectorAll('.unit-tool-row').length <= 1) {
            return Swal.fire({ toast: true, position: 'top-end', icon: 'info', title: 'Minimal 1 item tool', timer: 1500, showConfirmButton: false });
        }
        btn.closest('.unit-tool-row').remove();
    });

    unitToolsEl.addEventListener('focusin', (e) => {
        const input = e.target.closest('[data-tool-field="nama"]');
        if (!input) return;
        closeAllUnitToolSuggestions();
        renderUnitToolSuggestions(input);
    });

    unitToolsEl.addEventListener('input', (e) => {
        const input = e.target.closest('[data-tool-field="nama"]');
        if (!input) return;
        input.setAttribute('data-tool-kode', '');
        renderUnitToolSuggestions(input);
    });

    unitToolsEl.addEventListener('keydown', (e) => {
        const input = e.target.closest('[data-tool-field="nama"]');
        if (!input) return;
        if (e.key === 'Escape') {
            closeAllUnitToolSuggestions();
        } else if (e.key === 'Enter') {
            const wrap = input.closest('.unit-tool-combo');
            const firstOption = wrap ? wrap.querySelector('.unit-tool-suggestions:not(.hidden) li[data-pick-nama]') : null;
            if (firstOption) {
                e.preventDefault();
                firstOption.click();
            }
        }
    });

    document.addEventListener('click', (e) => {
        if (!e.target.closest('#unitToolsEditorList')) {
            closeAllUnitToolSuggestions();
        }
    });

    // Interaksi checklist inspeksi (Bagus / Rusak / Hilang, foto bukti, keterangan)
    const inspContainer = document.getElementById('inspChecklistContainer');
    inspContainer.addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-insp-status]');
        if (!btn || !appState.activeInspeksiState) return;
        const idx = parseInt(btn.getAttribute('data-tool-idx'), 10);
        const status = btn.getAttribute('data-insp-status');
        const item = appState.activeInspeksiState.items[idx];
        if (!item) return;
        item.status = status;
        renderInspeksiChecklist();
    });

    inspContainer.addEventListener('change', async (e) => {
        const input = e.target.closest('input[data-insp-photo]');
        if (!input || !appState.activeInspeksiState) return;
        const idx = parseInt(input.getAttribute('data-insp-photo'), 10);
        const file = input.files && input.files[0];
        if (!file) return;
        try {
            const compressed = await compressImage(file);
            appState.activeInspeksiState.items[idx].foto = compressed;
            renderInspeksiChecklist();
        } catch (err) {
            Swal.fire({ icon: 'error', title: 'Foto Tidak Valid', text: err.message || 'Gagal memproses foto bukti.' });
        }
    });

    inspContainer.addEventListener('input', (e) => {
        const ta = e.target.closest('textarea[data-insp-note]');
        if (!ta || !appState.activeInspeksiState) return;
        const idx = parseInt(ta.getAttribute('data-insp-note'), 10);
        appState.activeInspeksiState.items[idx].keterangan = ta.value;
    });

    // Searchable dropdown input & outside click
    const searchInput = document.getElementById('dropdownSearchInput');
    if (searchInput) {
        searchInput.addEventListener('input', (e) => populateDropdownBarang(e.target.value));
        searchInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                const firstItem = document.querySelector('#dropdownOptionsList li');
                if (firstItem) firstItem.click();
            } else if (e.key === 'Escape') {
                closeSearchableDropdown();
            }
        });
    }

    document.addEventListener('click', (e) => {
        const wrapper = document.getElementById('searchableDropdownWrapper');
        if (wrapper && !wrapper.contains(e.target)) {
            closeSearchableDropdown();
        }
    });

    // Tampilkan tombol install jika belum berjalan sebagai aplikasi terinstal
    updateInstallButtonsVisibility();

    // Jalankan verifikasi auto-login saat halaman siap
    checkAutoLogin();
});
