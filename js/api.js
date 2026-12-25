// =========================================================================
// CLIENT API & MANAJEMEN SESI (VERCEL FETCH, GAS DIRECT, & MOCK FALLBACK)
// =========================================================================

const ApiClient = (function () {
    const isGASDirect = typeof google !== 'undefined' && google.script && google.script.run;
    let unauthorizedHandler = null;

    // Mock Database untuk pratinjau lokal jika GAS_API_URL dikosongkan
    const mockDB = {
        users: [{ user: 'admin', pass: 'admin123', name: 'Admin Pusat' }],
        sessions: {},
        barang: [
            { kode: 'TL-001', nama: 'Webbing Sling 3 Ton x 4 Meter', kategori: 'Sling', satuan: 'Pcs', stok: 15 },
            { kode: 'TL-002', nama: 'Shackle Omega Crosby 4.75 Ton', kategori: 'Shackle', satuan: 'Pcs', stok: 24 },
            { kode: 'TL-003', nama: 'Chain Block Vital 2 Ton x 5M', kategori: 'Lainnya', satuan: 'Unit', stok: 4 },
            { kode: 'TL-004', nama: 'Wire Rope Sling 12mm x 6M', kategori: 'Sling', satuan: 'Pcs', stok: 8 },
            { kode: 'TL-005', nama: 'Full Body Harness Double Lanyard', kategori: 'PPE', satuan: 'Set', stok: 12 },
            { kode: 'TL-006', nama: 'Lever Block 1.5 Ton x 1.5M', kategori: 'Lainnya', satuan: 'Unit', stok: 0 }
        ],
        masuk: [
            { trxId: 'mock-in-1', tanggal: '20/10/2026 09:15', kode: 'TL-001', nama: 'Webbing Sling 3 Ton x 4 Meter', jumlah: 10, keterangan: 'Pengadaan PO#2026-01', bukti: '' },
            { trxId: 'mock-in-2', tanggal: '21/10/2026 14:30', kode: 'TL-002', nama: 'Shackle Omega Crosby 4.75 Ton', jumlah: 14, keterangan: 'Restock Gudang Utama', bukti: '' }
        ],
        keluar: [
            { trxId: 'mock-out-1', tanggal: '21/10/2026 10:20', kode: 'TL-001', nama: 'Webbing Sling 3 Ton x 4 Meter', jumlah: 3, keterangan: 'Pemakaian Area Workshop B', bukti: '' },
            { trxId: 'mock-out-2', tanggal: '22/10/2026 11:45', kode: 'TL-004', nama: 'Wire Rope Sling 12mm x 6M', jumlah: 2, keterangan: 'Rigging Crane 25T', bukti: '' }
        ]
    };

    function getStoredSession() {
        try {
            const raw = localStorage.getItem(APP_CONFIG.SESSION_KEY);
            if (!raw) return null;
            const parsed = JSON.parse(raw);
            if (!parsed || typeof parsed !== 'object') return null;
            if (!parsed.token || !parsed.expiresAt || Date.now() > Number(parsed.expiresAt)) {
                clearSession();
                return null;
            }
            return parsed;
        } catch (e) {
            clearSession();
            return null;
        }
    }

    function saveSession(sessionData) {
        try {
            localStorage.setItem(APP_CONFIG.SESSION_KEY, JSON.stringify({
                token: sessionData.token,
                name: sessionData.name,
                user: sessionData.user || '',
                expiresAt: sessionData.expiresAt
            }));
        } catch (e) {
            console.warn('Gagal menyimpan sesi ke localStorage:', e);
        }
    }

    function clearSession() {
        try {
            localStorage.removeItem(APP_CONFIG.SESSION_KEY);
        } catch (e) {
            // Abaikan error storage
        }
    }

    function setUnauthorizedHandler(fn) {
        unauthorizedHandler = typeof fn === 'function' ? fn : null;
    }

    function normalizeKode(k) {
        return String(k || '').trim().toUpperCase();
    }

    function handleMockApi(action, request) {
        const publicActions = ['checkLogin', 'logout'];
        if (!publicActions.includes(action)) {
            const sess = mockDB.sessions[request.token];
            if (!sess || Date.now() > sess.expiresAt) {
                return {
                    success: false,
                    code: 'UNAUTHORIZED',
                    message: 'Sesi tidak valid atau telah berakhir. Silakan login kembali.'
                };
            }
        }

        if (action === 'checkLogin') {
            const found = mockDB.users.find(
                (u) => u.user === String(request.user || '').trim() && u.pass === String(request.pass || '').trim()
            );
            if (!found) {
                return { success: false, message: 'Username atau password salah!' };
            }
            const token = 'mock-' + Date.now() + '-' + Math.random().toString(36).slice(2);
            const expiresAt = Date.now() + 7 * 24 * 60 * 60 * 1000;
            mockDB.sessions[token] = { user: found.user, name: found.name, expiresAt };
            return { success: true, user: found.user, name: found.name, token, expiresAt };
        }

        if (action === 'validateSession') {
            const sess = mockDB.sessions[request.token];
            return { success: true, data: { user: sess.user, name: sess.name, expiresAt: sess.expiresAt } };
        }

        if (action === 'logout') {
            if (request.token) delete mockDB.sessions[request.token];
            return { success: true, message: 'Logout berhasil.' };
        }

        if (action === 'getDashboardData') {
            const today = new Date();
            const daysId = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
            const trendLabels = [];
            const trendDates = [];
            const dayIndexMap = {};
            const prevWeekSet = {};
            const fmtKey = (dt) => `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;

            for (let i = 13; i >= 7; i--) {
                const pd = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
                prevWeekSet[fmtKey(pd)] = true;
            }
            for (let i = 6; i >= 0; i--) {
                const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
                dayIndexMap[fmtKey(d)] = 6 - i;
                trendDates.push(`${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`);
                trendLabels.push(i === 0 ? 'Hari Ini' : daysId[d.getDay()]);
            }

            const trendIn = [0, 0, 0, 0, 0, 0, 0];
            const trendOut = [0, 0, 0, 0, 0, 0, 0];
            const trendQtyIn = [0, 0, 0, 0, 0, 0, 0];
            const trendQtyOut = [0, 0, 0, 0, 0, 0, 0];
            let weekInQty = 0;
            let prevWeekInQty = 0;
            let weekOutQty = 0;
            let prevWeekOutQty = 0;
            let weekTrxCount = 0;
            let prevWeekTrxCount = 0;

            let totalUnitStok = 0;
            let lowStockCount = 0;
            let outOfStockCount = 0;
            const categoryMap = {};
            const toolMap = {};

            mockDB.barang.forEach((b) => {
                const stok = Number(b.stok) || 0;
                const kat = b.kategori || 'Lainnya';
                totalUnitStok += stok;
                if (stok === 0) outOfStockCount++;
                else if (stok < 5) lowStockCount++;
                if (!categoryMap[kat]) categoryMap[kat] = { kategori: kat, count: 0, totalStok: 0 };
                categoryMap[kat].count++;
                categoryMap[kat].totalStok += stok;
                toolMap[normalizeKode(b.kode)] = {
                    kode: b.kode,
                    nama: b.nama,
                    kategori: kat,
                    satuan: b.satuan || 'Pcs',
                    stok,
                    totalQtyMoved: 0,
                    trxCount: 0,
                    lastDate: '',
                    lastDateTs: 0
                };
            });

            const processList = (list, isMasuk) => {
                list.forEach((t) => {
                    const qty = Number(t.jumlah) || 0;
                    const ts = typeof parseTrxDate === 'function' ? parseTrxDate(t.tanggal) : 0;
                    if (ts) {
                        const dt = new Date(ts);
                        const key = fmtKey(dt);
                        const idx = dayIndexMap[key];
                        if (idx !== undefined) {
                            weekTrxCount++;
                            if (isMasuk) { trendIn[idx]++; trendQtyIn[idx] += qty; weekInQty += qty; }
                            else { trendOut[idx]++; trendQtyOut[idx] += qty; weekOutQty += qty; }
                        } else if (prevWeekSet[key]) {
                            prevWeekTrxCount++;
                            if (isMasuk) prevWeekInQty += qty;
                            else prevWeekOutQty += qty;
                        }
                    }
                    const ref = toolMap[normalizeKode(t.kode)];
                    if (ref) {
                        ref.totalQtyMoved += qty;
                        ref.trxCount++;
                        if (ts >= ref.lastDateTs && ts) {
                            ref.lastDateTs = ts;
                            ref.lastDate = new Date(ts).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
                        }
                    }
                });
            };

            processList(mockDB.masuk, true);
            processList(mockDB.keluar, false);

            // Jika seluruh mock transaksi berada di luar 7 hari terakhir, beri pola demo realistis agar grafik tetap hidup
            const hasRecent = weekTrxCount > 0;
            const categoryDistribution = Object.values(categoryMap).sort((a, b) => b.totalStok - a.totalStok);
            const topTools = Object.values(toolMap)
                .map(({ lastDateTs, ...rest }) => rest)
                .sort((a, b) => (b.totalQtyMoved - a.totalQtyMoved) || (b.stok - a.stok))
                .slice(0, 8);

            return {
                success: true,
                data: {
                    totalBarang: mockDB.barang.length,
                    totalUnitStok,
                    lowStockCount,
                    outOfStockCount,
                    totalMasuk: mockDB.masuk.length,
                    totalKeluar: mockDB.keluar.length,
                    trendLabels,
                    trendDates,
                    trendIn: hasRecent ? trendIn : [1, 2, 1, 3, 2, 1, 3],
                    trendOut: hasRecent ? trendOut : [1, 1, 2, 1, 2, 1, 2],
                    trendQtyIn: hasRecent ? trendQtyIn : [4, 10, 6, 14, 8, 5, 12],
                    trendQtyOut: hasRecent ? trendQtyOut : [2, 6, 5, 9, 4, 3, 7],
                    weekInQty: hasRecent ? weekInQty : 59,
                    prevWeekInQty: hasRecent ? prevWeekInQty : 44,
                    weekOutQty: hasRecent ? weekOutQty : 36,
                    prevWeekOutQty: hasRecent ? prevWeekOutQty : 32,
                    weekTrxCount: hasRecent ? weekTrxCount : 22,
                    prevWeekTrxCount: hasRecent ? prevWeekTrxCount : 18,
                    categoryDistribution,
                    topTools
                }
            };
        }

        if (action === 'getBarang') {
            return { success: true, data: mockDB.barang.map((b) => ({ ...b })) };
        }

        if (action === 'addBarang') {
            const kode = normalizeKode(request.kode);
            const oldKode = normalizeKode(request.oldKode || request.kode);
            const nama = String(request.nama || '').trim();
            const kat = String(request.kat || request.kategori || '').trim();
            const sat = String(request.sat || request.satuan || '').trim();
            const stok = parseInt(request.stok, 10);

            if (!kode || !nama || !kat || !sat) {
                return { success: false, message: 'Kode, nama, kategori, dan satuan wajib diisi.' };
            }
            if (!Number.isInteger(stok) || stok < 0) {
                return { success: false, message: 'Stok harus berupa bilangan bulat 0 atau lebih.' };
            }

            if (request.isEdit) {
                const targetIdx = mockDB.barang.findIndex((b) => normalizeKode(b.kode) === oldKode);
                if (targetIdx === -1) {
                    return { success: false, message: `Barang dengan kode "${oldKode}" tidak ditemukan.` };
                }
                if (kode !== oldKode && mockDB.barang.some((b) => normalizeKode(b.kode) === kode)) {
                    return { success: false, code: 'DUPLICATE_CODE', message: `Kode barang "${kode}" sudah digunakan barang lain.` };
                }
                mockDB.barang[targetIdx] = { kode, nama, kategori: kat, satuan: sat, stok };
                if (kode !== oldKode) {
                    mockDB.masuk.forEach((t) => { if (normalizeKode(t.kode) === oldKode) t.kode = kode; });
                    mockDB.keluar.forEach((t) => { if (normalizeKode(t.kode) === oldKode) t.kode = kode; });
                }
                return { success: true, message: 'Data barang berhasil diperbarui.', data: mockDB.barang[targetIdx] };
            }

            if (mockDB.barang.some((b) => normalizeKode(b.kode) === kode)) {
                return { success: false, code: 'DUPLICATE_CODE', message: `Kode barang "${kode}" sudah terdaftar.` };
            }
            const newItem = { kode, nama, kategori: kat, satuan: sat, stok };
            mockDB.barang.push(newItem);
            return { success: true, message: 'Data barang berhasil ditambahkan.', data: newItem };
        }

        if (action === 'deleteBarang') {
            const kode = normalizeKode(request.kode);
            const idx = mockDB.barang.findIndex((b) => normalizeKode(b.kode) === kode);
            if (idx === -1) return { success: false, message: 'Barang tidak ditemukan.' };
            if (mockDB.barang[idx].stok > 0 && !request.force) {
                return {
                    success: false,
                    code: 'HAS_STOCK',
                    message: `Barang "${kode}" masih memiliki stok ${mockDB.barang[idx].stok}. Konfirmasi ulang untuk tetap menghapus.`
                };
            }
            mockDB.barang.splice(idx, 1);
            return { success: true, message: 'Data barang berhasil dihapus.' };
        }

        if (action === 'getTransaksi') {
            const list = request.jenis === 'Masuk' ? mockDB.masuk : mockDB.keluar;
            const reversed = [...list].reverse();
            const offset = Math.max(0, parseInt(request.offset, 10) || 0);
            const limit = Math.min(200, Math.max(1, parseInt(request.limit, 10) || APP_CONFIG.TRX_PAGE_SIZE));
            const data = reversed.slice(offset, offset + limit);
            return {
                success: true,
                data,
                total: reversed.length,
                offset,
                limit,
                hasMore: offset + data.length < reversed.length
            };
        }

        if (action === 'prosesTransaksi') {
            const kode = normalizeKode(request.kode);
            const ket = String(request.keterangan !== undefined ? request.keterangan : request.ket || '').trim();
            const qty = parseInt(request.jumlah, 10);
            if (!Number.isInteger(qty) || qty <= 0) {
                return { success: false, message: 'Jumlah transaksi harus berupa bilangan bulat lebih dari 0.' };
            }
            if (!ket) {
                return { success: false, message: 'Keterangan / tujuan transaksi wajib diisi.' };
            }
            const item = mockDB.barang.find((b) => normalizeKode(b.kode) === kode);
            if (!item) return { success: false, message: 'Barang tidak ditemukan.' };

            const now = new Date();
            const dStr = `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
            const trxId = 'mock-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7);

            if (request.jenis === 'Masuk') {
                item.stok += qty;
                mockDB.masuk.push({ trxId, tanggal: dStr, kode: item.kode, nama: item.nama, jumlah: qty, keterangan: ket, bukti: request.bukti || '' });
            } else {
                if (item.stok < qty) return { success: false, message: `Stok tidak mencukupi! Sisa stok saat ini: ${item.stok}` };
                item.stok -= qty;
                mockDB.keluar.push({ trxId, tanggal: dStr, kode: item.kode, nama: item.nama, jumlah: qty, keterangan: ket, bukti: request.bukti || '' });
            }
            return { success: true, message: 'Transaksi berhasil disimpan.', data: { trxId, kode: item.kode, stokBaru: item.stok } };
        }

        if (action === 'deleteTransaksi') {
            const list = request.jenis === 'Masuk' ? mockDB.masuk : mockDB.keluar;
            const idx = list.findIndex((t) => String(t.trxId) === String(request.trxId));
            if (idx === -1) return { success: false, message: 'Transaksi tidak ditemukan.' };
            const trx = list[idx];
            const item = mockDB.barang.find((b) => normalizeKode(b.kode) === normalizeKode(trx.kode));
            if (item) {
                if (request.jenis === 'Masuk') item.stok = Math.max(0, item.stok - trx.jumlah);
                else item.stok += trx.jumlah;
            }
            list.splice(idx, 1);
            return { success: true, message: 'Transaksi berhasil dihapus dan stok telah disesuaikan.' };
        }

        if (INSP_ACTIONS.includes(action)) {
            return handleLocalInspectionApi(action, request);
        }

        return { success: false, message: 'Operasi tidak didukung.' };
    }

    // =========================================================================
    // PENYIMPANAN LOKAL (DUMMY SEED + FALLBACK TRANSISI INSPEKSI & MASTER UNIT)
    // =========================================================================
    const INSP_STORAGE_KEY = 'tools_lifting_inspection_local_v1';
    const INSP_ACTIONS = ['getUnits', 'saveUnit', 'deleteUnit', 'getInspeksi', 'saveInspeksi'];

    function getLocalIsoWeekKey(dateObj) {
        const d = new Date(Date.UTC(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate()));
        const dayNum = d.getUTCDay() || 7;
        d.setUTCDate(d.getUTCDate() + 4 - dayNum);
        const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
        const weekNo = Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
        return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
    }

    function createSeedInspectionStore() {
        const now = new Date();
        const twoWeeksAgo = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);
        const dummyTools5 = [
            { id: 'T1', nama: 'Webbing Sling 3 Ton x 4M', spesifikasi: '3 Ton / 4 Meter' },
            { id: 'T2', nama: 'Shackle Omega 4.75 Ton', spesifikasi: 'Crosby 3/4"' },
            { id: 'T3', nama: 'Hook Rantai 8 Ton', spesifikasi: 'Alloy Grade 80' },
            { id: 'T4', nama: 'Wire Rope Sling 12mm x 6M', spesifikasi: '6x37 IWRC' },
            { id: 'T5', nama: 'Tagline Rope 10 Meter', spesifikasi: 'PP Monofilament' }
        ];
        const currWeek = getLocalIsoWeekKey(now);
        const fmtNow = `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

        return {
            units: [
                { unitId: 'UNIT-CRANE-25T', kodeUnit: 'CRANE-25T', namaUnit: 'Mobile Crane 25 Ton', lokasi: 'Area Yard A', tools: dummyTools5.map((t) => ({ ...t })), createdAt: now.toISOString() },
                { unitId: 'UNIT-FORKLIFT-05', kodeUnit: 'FORKLIFT-05', namaUnit: 'Forklift 5 Ton', lokasi: 'Workshop Utama', tools: dummyTools5.map((t) => ({ ...t })), createdAt: now.toISOString() },
                { unitId: 'UNIT-TMC-10T', kodeUnit: 'TMC-10T', namaUnit: 'Truck Mounted Crane 10 Ton', lokasi: 'Area Loading / Dermaga', tools: dummyTools5.map((t) => ({ ...t })), createdAt: twoWeeksAgo.toISOString() }
            ],
            inspeksi: [
                {
                    inspeksiId: 'INSP-SEED-01',
                    weekKey: currWeek,
                    unitId: 'UNIT-FORKLIFT-05',
                    kodeUnit: 'FORKLIFT-05',
                    namaUnit: 'Forklift 5 Ton',
                    inspector: 'Admin Pusat',
                    tanggal: fmtNow,
                    status: 'Close',
                    summary: { bagus: 5, rusak: 0, hilang: 0 },
                    items: dummyTools5.map((t) => ({ ...t, status: 'Bagus', foto: '', keterangan: '' }))
                }
            ]
        };
    }

    function readLocalInspectionStore() {
        try {
            const raw = localStorage.getItem(INSP_STORAGE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && Array.isArray(parsed.units) && Array.isArray(parsed.inspeksi)) {
                    return parsed;
                }
            }
        } catch (e) {}
        const seeded = createSeedInspectionStore();
        saveLocalInspectionStore(seeded);
        return seeded;
    }

    function saveLocalInspectionStore(store) {
        try {
            localStorage.setItem(INSP_STORAGE_KEY, JSON.stringify(store));
        } catch (e) {
            console.warn('Gagal menyimpan data inspeksi lokal:', e);
        }
    }

    function handleLocalInspectionApi(action, request) {
        const store = readLocalInspectionStore();

        if (action === 'getUnits') {
            return { success: true, data: store.units.map((u) => ({ ...u, tools: (u.tools || []).map((t) => ({ ...t })) })), localFallback: true };
        }

        if (action === 'saveUnit') {
            const cleanKode = normalizeKode(request.kodeUnit);
            const cleanNama = String(request.namaUnit || '').trim();
            const cleanLokasi = String(request.lokasi || '').trim();
            const cleanTools = Array.isArray(request.tools)
                ? request.tools
                    .map((t, idx) => ({ id: String((t && t.id) || `T${idx + 1}`).trim(), nama: String((t && t.nama) || '').trim(), spesifikasi: String((t && t.spesifikasi) || '').trim() }))
                    .filter((t) => t.nama.length > 0)
                : [];
            if (!cleanKode || !cleanNama) return { success: false, message: 'Kode unit dan nama unit wajib diisi.' };
            if (cleanTools.length === 0) return { success: false, message: 'Tambahkan minimal 1 item tool pada unit ini.' };

            const targetId = String(request.unitId || '').trim();
            if (targetId) {
                const idx = store.units.findIndex((u) => u.unitId === targetId);
                if (idx !== -1) {
                    store.units[idx] = { ...store.units[idx], kodeUnit: cleanKode, namaUnit: cleanNama, lokasi: cleanLokasi, tools: cleanTools };
                    saveLocalInspectionStore(store);
                    return { success: true, message: 'Data unit berhasil diperbarui.', data: store.units[idx], localFallback: true };
                }
            }
            const newUnit = { unitId: targetId || `UNIT-${Date.now()}`, kodeUnit: cleanKode, namaUnit: cleanNama, lokasi: cleanLokasi, tools: cleanTools, createdAt: new Date().toISOString() };
            store.units.push(newUnit);
            saveLocalInspectionStore(store);
            return { success: true, message: 'Unit baru berhasil ditambahkan.', data: newUnit, localFallback: true };
        }

        if (action === 'deleteUnit') {
            const idx = store.units.findIndex((u) => u.unitId === String(request.unitId || '').trim());
            if (idx === -1) return { success: false, message: 'Unit tidak ditemukan.' };
            store.units.splice(idx, 1);
            saveLocalInspectionStore(store);
            return { success: true, message: 'Unit berhasil dihapus.', localFallback: true };
        }

        if (action === 'getInspeksi') {
            const filterWeek = String(request.weekKey || '').trim();
            const list = filterWeek ? store.inspeksi.filter((i) => i.weekKey === filterWeek) : [...store.inspeksi];
            return { success: true, data: list, localFallback: true };
        }

        if (action === 'saveInspeksi') {
            const unitId = String(request.unitId || '').trim();
            const weekKey = String(request.weekKey || '').trim();
            const items = Array.isArray(request.items) ? request.items : [];
            if (!unitId || !weekKey || items.length === 0) return { success: false, message: 'Data inspeksi tidak lengkap.' };

            const summary = { bagus: 0, rusak: 0, hilang: 0 };
            const processed = [];
            for (let i = 0; i < items.length; i++) {
                const it = items[i] || {};
                const status = String(it.status || '').trim();
                const nama = String(it.nama || '').trim() || `Tool ${i + 1}`;
                const ket = String(it.keterangan || '').trim();
                const foto = String(it.foto || '').trim();
                if (!['Bagus', 'Rusak', 'Hilang'].includes(status)) return { success: false, message: `Status tool "${nama}" wajib dipilih.` };
                if (status === 'Rusak') {
                    if (!foto) return { success: false, message: `Tool "${nama}" berstatus Rusak wajib melampirkan bukti foto.` };
                    summary.rusak++;
                } else if (status === 'Hilang') {
                    if (!ket) return { success: false, message: `Tool "${nama}" berstatus Hilang wajib mengisi keterangan.` };
                    summary.hilang++;
                } else {
                    summary.bagus++;
                }
                processed.push({ id: String(it.id || `T${i + 1}`), nama, spesifikasi: String(it.spesifikasi || '').trim(), status, foto: status === 'Rusak' ? foto : '', keterangan: status === 'Hilang' ? ket : '' });
            }

            const unit = store.units.find((u) => u.unitId === unitId);
            const now = new Date();
            const tgl = `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
            const session = getStoredSession();
            const inspector = (session && session.name) || 'Inspektor';
            const record = {
                inspeksiId: `INSP-${Date.now()}`,
                weekKey,
                unitId,
                kodeUnit: unit ? unit.kodeUnit : unitId,
                namaUnit: unit ? unit.namaUnit : unitId,
                inspector,
                tanggal: tgl,
                status: 'Close',
                summary,
                items: processed
            };

            const existingIdx = store.inspeksi.findIndex((x) => x.unitId === unitId && x.weekKey === weekKey);
            if (existingIdx !== -1) {
                record.inspeksiId = store.inspeksi[existingIdx].inspeksiId;
                store.inspeksi[existingIdx] = record;
            } else {
                const currWeekKey = getLocalIsoWeekKey(now);
                const prevWeekKey = getLocalIsoWeekKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 7));
                const dayOfWeek = now.getDay() || 7;
                const currWeekStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (dayOfWeek - 1)).getTime();
                const createdTs = unit && unit.createdAt ? Date.parse(unit.createdAt) : 0;
                const hasPrevClose = store.inspeksi.some((x) => x.unitId === unitId && x.weekKey === prevWeekKey && x.status === 'Close');
                if (weekKey < currWeekKey || (weekKey === currWeekKey && createdTs && createdTs < currWeekStart && !hasPrevClose)) {
                    return {
                        success: false,
                        code: 'LOCKED_UNFINISHED',
                        message: 'Inspeksi berstatus Unfinished sudah terkunci dan tidak dapat diedit lagi.'
                    };
                }
                store.inspeksi.unshift(record);
            }
            saveLocalInspectionStore(store);
            return { success: true, message: 'Inspeksi berhasil disimpan (Status: Close).', data: record, localFallback: true };
        }

        return { success: false, message: 'Operasi inspeksi tidak didukung.' };
    }

    async function callApi(action, payload = {}) {
        const session = getStoredSession();
        const request = { action, ...payload };

        if (action !== 'checkLogin' && session && session.token) {
            request.token = session.token;
        }

        let result = null;

        // Mode 1: Hosting eksternal (Vercel) -> fetch POST ke GAS Web App
        if (APP_CONFIG.GAS_API_URL && APP_CONFIG.GAS_API_URL.trim() !== '') {
            try {
                const response = await fetch(APP_CONFIG.GAS_API_URL, {
                    method: 'POST',
                    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                    body: JSON.stringify(request)
                });
                if (!response.ok) {
                    return { success: false, message: `Server merespons status HTTP ${response.status}.` };
                }
                const text = await response.text();
                try {
                    result = JSON.parse(text);
                } catch (parseErr) {
                    console.error('Invalid JSON from Apps Script:', text.slice(0, 300));
                    return { success: false, message: 'Respons server tidak valid. Pastikan Web App Apps Script sudah di-deploy ulang.' };
                }
            } catch (err) {
                console.error('Fetch Apps Script Error:', err);
                return { success: false, message: 'Gagal terhubung ke server: ' + err.message };
            }
        } else if (isGASDirect) {
            // Mode 2: Terbuka langsung dalam Apps Script (HtmlService)
            result = await new Promise((resolve) => {
                google.script.run
                    .withSuccessHandler(resolve)
                    .withFailureHandler((err) => resolve({ success: false, message: err.message || String(err) }))
                    .handleClientRequest(request);
            });
        } else {
            // Mode 3: Fallback pratinjau lokal
            result = handleMockApi(action, request);
        }

        if (!result || typeof result !== 'object') {
            return { success: false, message: 'Respons server kosong atau tidak dikenali.' };
        }

        // Auto-fallback penyimpanan lokal jika backend Apps Script belum di-deploy ulang untuk aksi Inspeksi/Unit
        if (
            !result.success &&
            INSP_ACTIONS.includes(action) &&
            typeof result.message === 'string' &&
            /action tidak dikenal/i.test(result.message)
        ) {
            return handleLocalInspectionApi(action, request);
        }

        if (result.code === 'UNAUTHORIZED' && action !== 'checkLogin' && action !== 'logout') {
            clearSession();
            if (unauthorizedHandler) unauthorizedHandler(result.message);
        }

        return result;
    }

    return {
        callApi,
        getStoredSession,
        saveSession,
        clearSession,
        setUnauthorizedHandler
    };
})();
