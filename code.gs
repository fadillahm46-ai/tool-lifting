// ============================================================================
// BACKEND GOOGLE APPS SCRIPT - INVENTARIS TOOLS LIFTING SE
// Simpan kode ini pada editor Apps Script Spreadsheet Anda, lalu Deploy ulang
// (New version) dan berikan izin DriveApp saat diminta.
// ============================================================================

// ID Google Spreadsheet database utama
const SPREADSHEET_ID = '1AG-d3x02q4WYA4yHMcusmGT-6lfMW_uIXdKO49SNV5g';

const SHEET_USERS = 'Users';
const SHEET_BARANG = 'MasterBarang';
const SHEET_MASUK = 'TransaksiMasuk';
const SHEET_KELUAR = 'TransaksiKeluar';
const SHEET_UNITS = 'MasterUnit';
const SHEET_INSPEKSI = 'InspeksiLog';

const DRIVE_FOLDER_NAME = 'Tools_Lifting_SE_Bukti';
const SESSION_PREFIX = 'SESS_';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 hari
const LOCK_TIMEOUT_MS = 15000;
const MAX_CELL_BASE64_LEN = 45000; // Batas aman di bawah limit 50.000 char Google Sheets

const PUBLIC_ACTIONS = ['checkLogin', 'logout'];

/**
 * Menjalankan fungsi di dalam Script Lock untuk mencegah race condition
 */
function withScriptLock(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(LOCK_TIMEOUT_MS);
  try {
    return fn();
  } finally {
    lock.releaseLock();
  }
}

/**
 * Helper untuk mengambil Spreadsheet aktif atau berdasarkan SPREADSHEET_ID
 */
function getSpreadsheet() {
  let ss = null;
  try {
    if (SPREADSHEET_ID && SPREADSHEET_ID.trim() !== '') {
      ss = SpreadsheetApp.openById(SPREADSHEET_ID.trim());
    } else {
      ss = SpreadsheetApp.getActiveSpreadsheet();
    }
  } catch (err) {
    ss = SpreadsheetApp.getActiveSpreadsheet();
  }

  if (!ss) {
    throw new Error('Spreadsheet tidak terdeteksi. Pastikan SPREADSHEET_ID valid atau script terikat ke Spreadsheet.');
  }
  return ss;
}

/**
 * Helper untuk mengambil Sheet atau membuat sheet & header otomatis jika belum ada.
 * Menjaga kompatibilitas mundur dengan menambahkan header TrxID di kolom 7 jika belum ada.
 */
function getDbSheet(sheetName) {
  const ss = getSpreadsheet();
  let sheet = ss.getSheetByName(sheetName);

  if (!sheet) {
    sheet = ss.insertSheet(sheetName);
    if (sheetName === SHEET_USERS) {
      sheet.appendRow(['Username', 'Password', 'Name']);
    } else if (sheetName === SHEET_BARANG) {
      sheet.appendRow(['Kode', 'Nama', 'Kategori', 'Satuan', 'Stok']);
    } else if (sheetName === SHEET_MASUK || sheetName === SHEET_KELUAR) {
      sheet.appendRow(['Timestamp', 'Kode', 'Nama', 'Jumlah', 'Keterangan', 'Bukti', 'TrxID']);
    } else if (sheetName === SHEET_UNITS) {
      sheet.appendRow(['UnitID', 'KodeUnit', 'NamaUnit', 'Lokasi', 'ToolsJSON', 'CreatedAt']);
    } else if (sheetName === SHEET_INSPEKSI) {
      sheet.appendRow(['InspeksiID', 'WeekKey', 'UnitID', 'KodeUnit', 'NamaUnit', 'Inspector', 'Tanggal', 'Status', 'Summary', 'ItemsJSON']);
    }
    return sheet;
  }

  // Migrasi header otomatis untuk sheet transaksi lama (tambah kolom TrxID di G1)
  if (sheetName === SHEET_MASUK || sheetName === SHEET_KELUAR) {
    const headerG = String(sheet.getRange(1, 7).getValue() || '').trim();
    if (!headerG) {
      sheet.getRange(1, 7).setValue('TrxID');
    }
  }
  return sheet;
}

/**
 * Helper konversi byte array ke string hex
 */
function bytesToHex(bytes) {
  return bytes
    .map(function (b) {
      const v = (b < 0 ? b + 256 : b).toString(16);
      return v.length === 1 ? '0' + v : v;
    })
    .join('');
}

/**
 * Hashing password menggunakan SHA-256 + salt acak
 * Format tersimpan: sha256$<salt>$<hex>
 */
function hashPassword(password, salt) {
  const actualSalt = salt || Utilities.getUuid().replace(/-/g, '').slice(0, 16);
  const digest = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    actualSalt + ':' + String(password),
    Utilities.Charset.UTF_8
  );
  return 'sha256$' + actualSalt + '$' + bytesToHex(digest);
}

/**
 * Perbandingan string konstan-waktu sederhana
 */
function timingSafeEqual(a, b) {
  const sA = String(a || '');
  const sB = String(b || '');
  if (sA.length !== sB.length) return false;
  let diff = 0;
  for (let i = 0; i < sA.length; i++) {
    diff |= sA.charCodeAt(i) ^ sB.charCodeAt(i);
  }
  return diff === 0;
}

/**
 * Verifikasi password (mendukung format sha256$ dan migrasi plaintext lama)
 */
function verifyPassword(plainPassword, storedValue) {
  const stored = String(storedValue || '').trim();
  const input = String(plainPassword || '');
  if (stored.indexOf('sha256$') === 0) {
    const parts = stored.split('$');
    if (parts.length !== 3) return { match: false, needsUpgrade: false };
    const computed = hashPassword(input, parts[1]);
    return { match: timingSafeEqual(computed, stored), needsUpgrade: false };
  }
  // Kompatibilitas mundur untuk password plaintext lama -> auto-upgrade setelah cocok
  const match = timingSafeEqual(input, stored);
  return { match: match, needsUpgrade: match };
}

/**
 * Normalisasi kode barang
 */
function normalizeKode(kode) {
  return String(kode || '').trim().toUpperCase();
}

/**
 * Parsing integer ketat (mengembalikan null jika bukan bilangan bulat valid)
 */
function parseStrictInt(value) {
  if (typeof value === 'number') {
    return Number.isInteger(value) ? value : null;
  }
  const s = String(value === undefined || value === null ? '' : value).trim();
  if (!/^-?\d+$/.test(s)) return null;
  const n = parseInt(s, 10);
  return isNaN(n) ? null : n;
}

/**
 * Validasi jenis transaksi
 */
function isValidJenis(jenis) {
  return jenis === 'Masuk' || jenis === 'Keluar';
}

// ============================================================================
// MANAJEMEN SESI (TOKEN-BASED)
// ============================================================================

function cleanupExpiredSessions() {
  try {
    const props = PropertiesService.getScriptProperties();
    const all = props.getProperties();
    const now = Date.now();
    Object.keys(all).forEach(function (key) {
      if (key.indexOf(SESSION_PREFIX) !== 0) return;
      try {
        const data = JSON.parse(all[key]);
        if (!data || !data.expiresAt || now > data.expiresAt) {
          props.deleteProperty(key);
        }
      } catch (e) {
        props.deleteProperty(key);
      }
    });
  } catch (e) {
    // Abaikan error pembersihan agar tidak mengganggu proses login
  }
}

function createSession(username, name) {
  cleanupExpiredSessions();
  const token = Utilities.getUuid() + '-' + Utilities.getUuid();
  const expiresAt = Date.now() + SESSION_TTL_MS;
  const payload = {
    user: String(username),
    name: String(name || 'User'),
    expiresAt: expiresAt
  };
  PropertiesService.getScriptProperties().setProperty(SESSION_PREFIX + token, JSON.stringify(payload));
  return { token: token, expiresAt: expiresAt, name: payload.name, user: payload.user };
}

function validateToken(token) {
  if (!token || typeof token !== 'string' || token.trim().length < 20) {
    return null;
  }
  const props = PropertiesService.getScriptProperties();
  const key = SESSION_PREFIX + token.trim();
  const raw = props.getProperty(key);
  if (!raw) return null;
  try {
    const session = JSON.parse(raw);
    if (!session || !session.expiresAt || Date.now() > session.expiresAt) {
      props.deleteProperty(key);
      return null;
    }
    return session;
  } catch (e) {
    props.deleteProperty(key);
    return null;
  }
}

function revokeSession(token) {
  try {
    if (token && typeof token === 'string') {
      PropertiesService.getScriptProperties().deleteProperty(SESSION_PREFIX + token.trim());
    }
    return { success: true, message: 'Logout berhasil.' };
  } catch (e) {
    return { success: true, message: 'Logout selesai.' };
  }
}

// ============================================================================
// PENYIMPANAN BUKTI FOTO KE GOOGLE DRIVE
// ============================================================================

function getOrCreateBuktiFolder() {
  const folders = DriveApp.getFoldersByName(DRIVE_FOLDER_NAME);
  if (folders.hasNext()) {
    return folders.next();
  }
  return DriveApp.createFolder(DRIVE_FOLDER_NAME);
}

function saveBuktiToDrive(base64DataUrl, jenis, kode) {
  if (!base64DataUrl) return '';
  const str = String(base64DataUrl).trim();
  if (!str) return '';

  // Jika sudah berupa URL https (misal dari unggahan sebelumnya)
  if (str.indexOf('https://') === 0) return str;

  const match = str.match(/^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=\s]+)$/i);
  if (!match) {
    throw new Error('Format gambar bukti tidak didukung. Gunakan JPEG, PNG, atau WebP.');
  }

  const ext = match[1].toLowerCase() === 'jpeg' ? 'jpg' : match[1].toLowerCase();
  const mimeType = 'image/' + (ext === 'jpg' ? 'jpeg' : ext);
  const rawBase64 = match[2].replace(/\s+/g, '');

  try {
    const bytes = Utilities.base64Decode(rawBase64);
    const safeKode = normalizeKode(kode).replace(/[^A-Z0-9_-]/g, '_') || 'ITEM';
    const fileName = jenis + '_' + safeKode + '_' + Date.now() + '.' + ext;
    const blob = Utilities.newBlob(bytes, mimeType, fileName);
    const folder = getOrCreateBuktiFolder();
    const file = folder.createFile(blob);
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    return 'https://drive.google.com/thumbnail?id=' + file.getId() + '&sz=w1200';
  } catch (driveErr) {
    // Fallback aman ke Base64 hanya jika ukuran masih di bawah batas sel Sheets
    if (str.length <= MAX_CELL_BASE64_LEN) {
      return str;
    }
    throw new Error(
      'Gagal mengunggah foto ke Google Drive dan ukuran foto terlalu besar untuk sel Sheets. Pastikan izin DriveApp telah diotorisasi di Apps Script.'
    );
  }
}

function trashDriveFileFromUrl(url) {
  try {
    if (!url || typeof url !== 'string') return;
    if (url.indexOf('drive.google.com') === -1) return;
    const match = url.match(/[?&]id=([a-zA-Z0-9_-]+)/);
    if (match && match[1]) {
      DriveApp.getFileById(match[1]).setTrashed(true);
    }
  } catch (e) {
    // Best-effort: jangan gagalkan penghapusan transaksi jika file sudah hilang
  }
}

// ============================================================================
// UNIFIED REQUEST DISPATCHER (doPost, doGet API, dan google.script.run)
// ============================================================================

function handleClientRequest(request) {
  try {
    const req = request || {};
    const action = String(req.action || '').trim();
    if (!action) {
      return { success: false, message: 'Action wajib diisi.' };
    }

    // Validasi autentikasi untuk semua aksi selain checkLogin dan logout
    let session = null;
    if (PUBLIC_ACTIONS.indexOf(action) === -1) {
      session = validateToken(req.token);
      if (!session) {
        return {
          success: false,
          code: 'UNAUTHORIZED',
          message: 'Sesi tidak valid atau telah berakhir. Silakan login kembali.'
        };
      }
    }

    switch (action) {
      case 'checkLogin':
        return checkLogin(req.user, req.pass);
      case 'validateSession':
        return {
          success: true,
          data: {
            user: session.user,
            name: session.name,
            expiresAt: session.expiresAt
          }
        };
      case 'logout':
        return revokeSession(req.token);
      case 'getDashboardData':
        return getDashboardData();
      case 'getBarang':
        return getBarang();
      case 'addBarang':
        return addBarang(
          req.kode,
          req.oldKode,
          req.nama,
          req.kat !== undefined ? req.kat : req.kategori,
          req.sat !== undefined ? req.sat : req.satuan,
          req.stok,
          Boolean(req.isEdit)
        );
      case 'deleteBarang':
        return deleteBarang(req.kode, Boolean(req.force));
      case 'getTransaksi':
        return getTransaksi(req.jenis, req.offset, req.limit);
      case 'prosesTransaksi':
        return prosesTransaksi(
          req.jenis,
          req.kode,
          req.jumlah,
          req.keterangan !== undefined ? req.keterangan : req.ket,
          req.bukti
        );
      case 'deleteTransaksi':
        return deleteTransaksi(req.jenis, req.trxId);
      case 'getUnits':
        return getUnits();
      case 'saveUnit':
        return saveUnit(req.unitId, req.kodeUnit, req.namaUnit, req.lokasi, req.tools);
      case 'deleteUnit':
        return deleteUnit(req.unitId);
      case 'getInspeksi':
        return getInspeksi(req.weekKey);
      case 'saveInspeksi':
        return saveInspeksi(req.unitId, req.weekKey, req.items, session.name);
      default:
        return { success: false, message: 'Action tidak dikenal: ' + action };
    }
  } catch (err) {
    return { success: false, message: 'Terjadi kesalahan server: ' + err.toString() };
  }
}

/**
 * Menangani permintaan GET dari browser / API
 */
function doGet(e) {
  try {
    if (e && e.parameter && e.parameter.action) {
      const res = handleClientRequest(e.parameter);
      return ContentService.createTextOutput(JSON.stringify(res)).setMimeType(ContentService.MimeType.JSON);
    }

    return HtmlService.createHtmlOutputFromFile('index')
      .setTitle('Inventaris Tools Lifting SE')
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
      .addMetaTag('viewport', 'width=device-width, initial-scale=1');
  } catch (err) {
    return ContentService.createTextOutput(
      JSON.stringify({
        status: 'online',
        message: 'Backend API Tools Lifting SE aktif dan siap digunakan.'
      })
    ).setMimeType(ContentService.MimeType.JSON);
  }
}

/**
 * Menangani permintaan POST (API) dari frontend / Vercel
 */
function doPost(e) {
  try {
    let request = {};
    if (e && e.postData && e.postData.contents) {
      request = JSON.parse(e.postData.contents);
    }
    const responseData = handleClientRequest(request);
    return ContentService.createTextOutput(JSON.stringify(responseData)).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(
      JSON.stringify({ success: false, message: 'Format request tidak valid: ' + err.toString() })
    ).setMimeType(ContentService.MimeType.JSON);
  }
}

// ============================================================================
// AUTENTIKASI
// ============================================================================

function checkLogin(user, pass) {
  try {
    const cleanUser = String(user || '').trim();
    const cleanPass = String(pass || '').trim();
    if (!cleanUser || !cleanPass) {
      return { success: false, message: 'Username dan password wajib diisi.' };
    }

    return withScriptLock(function () {
      const sheet = getDbSheet(SHEET_USERS);
      const data = sheet.getDataRange().getValues();

      // Seed akun default ter-hash hanya jika sheet Users masih kosong
      if (data.length <= 1) {
        const defaultHash = hashPassword('admin123');
        sheet.appendRow(['admin', defaultHash, 'Admin Pusat']);
        if (cleanUser === 'admin' && cleanPass === 'admin123') {
          const sess = createSession('admin', 'Admin Pusat');
          return {
            success: true,
            name: sess.name,
            user: sess.user,
            token: sess.token,
            expiresAt: sess.expiresAt
          };
        }
        return { success: false, message: 'Username atau password salah!' };
      }

      for (let i = 1; i < data.length; i++) {
        const rowUser = String(data[i][0] || '').trim();
        const rowPass = data[i][1];
        const rowName = String(data[i][2] || 'User').trim() || 'User';

        if (rowUser === cleanUser) {
          const check = verifyPassword(cleanPass, rowPass);
          if (check.match) {
            // Auto-upgrade password plaintext lama menjadi SHA-256 + salt
            if (check.needsUpgrade) {
              sheet.getRange(i + 1, 2).setValue(hashPassword(cleanPass));
            }
            const sess = createSession(rowUser, rowName);
            return {
              success: true,
              name: sess.name,
              user: sess.user,
              token: sess.token,
              expiresAt: sess.expiresAt
            };
          }
          return { success: false, message: 'Username atau password salah!' };
        }
      }

      return { success: false, message: 'Username atau password salah!' };
    });
  } catch (e) {
    return { success: false, message: 'Terjadi kesalahan sistem: ' + e.toString() };
  }
}

// ============================================================================
// MASTER BARANG
// ============================================================================

function getBarang() {
  try {
    const sheet = getDbSheet(SHEET_BARANG);
    const lastRow = sheet.getLastRow();
    if (lastRow <= 1) return { success: true, data: [] };

    const data = sheet.getRange(2, 1, lastRow - 1, 5).getValues();
    const result = [];

    for (let i = 0; i < data.length; i++) {
      const kode = normalizeKode(data[i][0]);
      if (!kode) continue;
      result.push({
        kode: kode,
        nama: String(data[i][1] || '').trim(),
        kategori: String(data[i][2] || 'Lainnya').trim(),
        satuan: String(data[i][3] || 'Pcs').trim(),
        stok: Number(data[i][4]) || 0
      });
    }
    return { success: true, data: result };
  } catch (e) {
    return { success: false, message: 'Gagal memuat data barang: ' + e.toString() };
  }
}

function cascadeUpdateKodeTransaksi(sheetName, oldKode, newKode) {
  const sheet = getDbSheet(sheetName);
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return;

  const kodeRange = sheet.getRange(2, 2, lastRow - 1, 1);
  const values = kodeRange.getValues();
  let changed = false;

  for (let i = 0; i < values.length; i++) {
    if (normalizeKode(values[i][0]) === oldKode) {
      values[i][0] = newKode;
      changed = true;
    }
  }
  if (changed) {
    kodeRange.setValues(values);
  }
}

function addBarang(kode, oldKode, nama, kat, sat, stok, isEdit) {
  try {
    const cleanKode = normalizeKode(kode);
    const cleanOldKode = normalizeKode(oldKode || kode);
    const cleanNama = String(nama || '').trim();
    const cleanKat = String(kat || '').trim();
    const cleanSat = String(sat || '').trim();
    const numericStok = parseStrictInt(stok);

    if (!cleanKode || !cleanNama || !cleanKat || !cleanSat) {
      return { success: false, message: 'Kode, nama, kategori, dan satuan wajib diisi.' };
    }
    if (numericStok === null || numericStok < 0) {
      return { success: false, message: 'Stok harus berupa bilangan bulat 0 atau lebih.' };
    }

    return withScriptLock(function () {
      const sheet = getDbSheet(SHEET_BARANG);
      const lastRow = sheet.getLastRow();
      const kodeList = lastRow > 1 ? sheet.getRange(2, 1, lastRow - 1, 1).getValues() : [];

      if (isEdit) {
        let targetRowIndex = -1;
        let conflict = false;

        for (let i = 0; i < kodeList.length; i++) {
          const rowKode = normalizeKode(kodeList[i][0]);
          if (rowKode === cleanOldKode && targetRowIndex === -1) {
            targetRowIndex = i + 2;
          } else if (cleanKode !== cleanOldKode && rowKode === cleanKode) {
            conflict = true;
          }
        }

        if (targetRowIndex === -1) {
          return { success: false, message: 'Barang dengan kode "' + cleanOldKode + '" tidak ditemukan.' };
        }
        if (conflict) {
          return {
            success: false,
            code: 'DUPLICATE_CODE',
            message: 'Kode barang "' + cleanKode + '" sudah digunakan barang lain.'
          };
        }

        sheet.getRange(targetRowIndex, 1, 1, 5).setValues([[cleanKode, cleanNama, cleanKat, cleanSat, numericStok]]);

        if (cleanKode !== cleanOldKode) {
          cascadeUpdateKodeTransaksi(SHEET_MASUK, cleanOldKode, cleanKode);
          cascadeUpdateKodeTransaksi(SHEET_KELUAR, cleanOldKode, cleanKode);
        }

        return {
          success: true,
          message: 'Data barang berhasil diperbarui.',
          data: { kode: cleanKode, nama: cleanNama, kategori: cleanKat, satuan: cleanSat, stok: numericStok }
        };
      }

      // Mode Tambah Baru: tolak jika kode sudah ada
      for (let i = 0; i < kodeList.length; i++) {
        if (normalizeKode(kodeList[i][0]) === cleanKode) {
          return {
            success: false,
            code: 'DUPLICATE_CODE',
            message: 'Kode barang "' + cleanKode + '" sudah terdaftar. Gunakan kode lain atau menu Edit.'
          };
        }
      }

      sheet.appendRow([cleanKode, cleanNama, cleanKat, cleanSat, numericStok]);
      return {
        success: true,
        message: 'Data barang berhasil ditambahkan.',
        data: { kode: cleanKode, nama: cleanNama, kategori: cleanKat, satuan: cleanSat, stok: numericStok }
      };
    });
  } catch (e) {
    return { success: false, message: 'Gagal menyimpan data barang: ' + e.toString() };
  }
}

function deleteBarang(kode, force) {
  try {
    const cleanKode = normalizeKode(kode);
    if (!cleanKode) {
      return { success: false, message: 'Kode barang tidak valid.' };
    }

    return withScriptLock(function () {
      const sheet = getDbSheet(SHEET_BARANG);
      const lastRow = sheet.getLastRow();
      if (lastRow <= 1) {
        return { success: false, message: 'Barang tidak ditemukan.' };
      }

      const data = sheet.getRange(2, 1, lastRow - 1, 5).getValues();
      for (let i = 0; i < data.length; i++) {
        if (normalizeKode(data[i][0]) === cleanKode) {
          const stok = Number(data[i][4]) || 0;
          if (stok > 0 && !force) {
            return {
              success: false,
              code: 'HAS_STOCK',
              message: 'Barang "' + cleanKode + '" masih memiliki stok ' + stok + '. Konfirmasi ulang untuk tetap menghapus.'
            };
          }
          sheet.deleteRow(i + 2);
          return { success: true, message: 'Data barang berhasil dihapus.' };
        }
      }
      return { success: false, message: 'Barang tidak ditemukan.' };
    });
  } catch (e) {
    return { success: false, message: 'Gagal menghapus barang: ' + e.toString() };
  }
}

// ============================================================================
// TRANSAKSI (DENGAN TrxID UNIK & PAGINASI)
// ============================================================================

function getTransaksi(jenis, offset, limit) {
  try {
    if (!isValidJenis(jenis)) {
      return { success: false, message: 'Jenis transaksi harus Masuk atau Keluar.' };
    }

    const parsedOffset = parseStrictInt(offset);
    const parsedLimit = parseStrictInt(limit);
    const safeOffset = parsedOffset !== null && parsedOffset >= 0 ? parsedOffset : 0;
    const safeLimit = parsedLimit !== null ? Math.min(200, Math.max(1, parsedLimit)) : 50;

    return withScriptLock(function () {
      const sheetName = jenis === 'Masuk' ? SHEET_MASUK : SHEET_KELUAR;
      const sheet = getDbSheet(sheetName);
      const lastRow = sheet.getLastRow();
      if (lastRow <= 1) {
        return { success: true, data: [], total: 0, offset: safeOffset, limit: safeLimit, hasMore: false };
      }

      const raw = sheet.getRange(2, 1, lastRow - 1, 7).getValues();
      const tz = Session.getScriptTimeZone();
      const validRows = [];

      for (let i = 0; i < raw.length; i++) {
        if (!normalizeKode(raw[i][1])) continue;
        validRows.push({ sheetRow: i + 2, row: raw[i] });
      }

      // Urutkan terbaru di atas
      validRows.reverse();
      const total = validRows.length;
      const slice = validRows.slice(safeOffset, safeOffset + safeLimit);
      const result = [];

      for (let i = 0; i < slice.length; i++) {
        const entry = slice[i];
        const r = entry.row;
        let trxId = String(r[6] || '').trim();
        if (!trxId) {
          trxId = Utilities.getUuid();
          sheet.getRange(entry.sheetRow, 7).setValue(trxId);
        }

        let ts = r[0];
        if (ts instanceof Date) {
          ts = Utilities.formatDate(ts, tz, 'dd/MM/yyyy HH:mm');
        }

        result.push({
          trxId: trxId,
          tanggal: String(ts || ''),
          kode: normalizeKode(r[1]),
          nama: String(r[2] || ''),
          jumlah: Number(r[3]) || 0,
          keterangan: String(r[4] || ''),
          bukti: String(r[5] || '')
        });
      }

      return {
        success: true,
        data: result,
        total: total,
        offset: safeOffset,
        limit: safeLimit,
        hasMore: safeOffset + result.length < total
      };
    });
  } catch (e) {
    return { success: false, message: 'Gagal memuat riwayat transaksi: ' + e.toString() };
  }
}

function prosesTransaksi(jenis, kode, jumlah, ket, bukti) {
  try {
    if (!isValidJenis(jenis)) {
      return { success: false, message: 'Jenis transaksi tidak valid.' };
    }
    const cleanKode = normalizeKode(kode);
    const cleanKet = String(ket || '').trim();
    const numJumlah = parseStrictInt(jumlah);

    if (!cleanKode) {
      return { success: false, message: 'Kode barang wajib dipilih.' };
    }
    if (!cleanKet) {
      return { success: false, message: 'Keterangan / tujuan transaksi wajib diisi.' };
    }
    if (numJumlah === null || numJumlah <= 0) {
      return { success: false, message: 'Jumlah transaksi harus berupa bilangan bulat lebih dari 0.' };
    }

    // Upload foto ke Drive sebelum mengunci spreadsheet agar durasi lock singkat
    let buktiUrl = '';
    if (bukti) {
      buktiUrl = saveBuktiToDrive(bukti, jenis, cleanKode);
    }

    return withScriptLock(function () {
      const sheetName = jenis === 'Masuk' ? SHEET_MASUK : SHEET_KELUAR;
      const sheetTrx = getDbSheet(sheetName);
      const sheetBrg = getDbSheet(SHEET_BARANG);

      const dataBrg = sheetBrg.getDataRange().getValues();
      let namaBarang = '';
      let stokLama = 0;
      let rowIndex = -1;

      for (let i = 1; i < dataBrg.length; i++) {
        if (normalizeKode(dataBrg[i][0]) === cleanKode) {
          namaBarang = String(dataBrg[i][1] || '');
          stokLama = parseStrictInt(dataBrg[i][4]);
          if (stokLama === null) stokLama = 0;
          rowIndex = i + 1;
          break;
        }
      }

      if (rowIndex === -1) {
        if (buktiUrl) trashDriveFileFromUrl(buktiUrl);
        return { success: false, message: 'Barang tidak ditemukan di database.' };
      }

      let stokBaru = stokLama;
      if (jenis === 'Masuk') {
        stokBaru += numJumlah;
      } else {
        if (stokLama < numJumlah) {
          if (buktiUrl) trashDriveFileFromUrl(buktiUrl);
          return { success: false, message: 'Stok tidak mencukupi! Sisa stok saat ini: ' + stokLama };
        }
        stokBaru -= numJumlah;
      }

      const trxId = Utilities.getUuid();
      const timestamp = new Date();
      sheetBrg.getRange(rowIndex, 5).setValue(stokBaru);
      sheetTrx.appendRow([timestamp, cleanKode, namaBarang, numJumlah, cleanKet, buktiUrl, trxId]);

      return {
        success: true,
        message: 'Transaksi berhasil disimpan.',
        data: { trxId: trxId, kode: cleanKode, stokBaru: stokBaru, bukti: buktiUrl }
      };
    });
  } catch (e) {
    return { success: false, message: 'Gagal memproses transaksi: ' + e.toString() };
  }
}

function deleteTransaksi(jenis, trxId) {
  try {
    if (!isValidJenis(jenis)) {
      return { success: false, message: 'Jenis transaksi tidak valid.' };
    }
    const cleanTrxId = String(trxId || '').trim();
    if (!cleanTrxId) {
      return { success: false, message: 'ID transaksi tidak valid.' };
    }

    let buktiToTrash = '';

    const result = withScriptLock(function () {
      const sheetName = jenis === 'Masuk' ? SHEET_MASUK : SHEET_KELUAR;
      const sheetTrx = getDbSheet(sheetName);
      const sheetBrg = getDbSheet(SHEET_BARANG);
      const lastRow = sheetTrx.getLastRow();
      if (lastRow <= 1) {
        return { success: false, message: 'Data transaksi tidak ditemukan.' };
      }

      const trxRows = sheetTrx.getRange(2, 1, lastRow - 1, 7).getValues();
      let foundIdx = -1;
      for (let i = trxRows.length - 1; i >= 0; i--) {
        if (String(trxRows[i][6] || '').trim() === cleanTrxId) {
          foundIdx = i;
          break;
        }
      }

      if (foundIdx === -1) {
        return { success: false, message: 'Data transaksi tidak ditemukan (mungkin sudah dihapus).' };
      }

      const row = trxRows[foundIdx];
      const targetSheetRow = foundIdx + 2;
      const kode = normalizeKode(row[1]);
      const jumlah = parseStrictInt(row[3]) || 0;
      buktiToTrash = String(row[5] || '');

      // Kembalikan stok master jika barang masih ada
      const dataBrg = sheetBrg.getDataRange().getValues();
      for (let i = 1; i < dataBrg.length; i++) {
        if (normalizeKode(dataBrg[i][0]) === kode) {
          const stokLama = parseStrictInt(dataBrg[i][4]) || 0;
          let stokBaru = jenis === 'Masuk' ? stokLama - jumlah : stokLama + jumlah;
          if (stokBaru < 0) stokBaru = 0;
          sheetBrg.getRange(i + 1, 5).setValue(stokBaru);
          break;
        }
      }

      sheetTrx.deleteRow(targetSheetRow);
      return { success: true, message: 'Transaksi berhasil dihapus dan stok telah disesuaikan.' };
    });

    if (result.success && buktiToTrash) {
      trashDriveFileFromUrl(buktiToTrash);
    }
    return result;
  } catch (e) {
    return { success: false, message: 'Gagal menghapus transaksi: ' + e.toString() };
  }
}

// ============================================================================
// DASHBOARD & TREN 7 HARI TERAKHIR (AKURAT PER TIMEZONE SCRIPT)
// ============================================================================

function parseSheetDate(val) {
  if (!val) return null;
  if (val instanceof Date && !isNaN(val.getTime())) return val;
  const s = String(val).trim();
  const match = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (match) {
    const d = new Date(parseInt(match[3], 10), parseInt(match[2], 10) - 1, parseInt(match[1], 10));
    return isNaN(d.getTime()) ? null : d;
  }
  const parsed = new Date(s);
  return isNaN(parsed.getTime()) ? null : parsed;
}

function getDashboardData() {
  try {
    const sheetBrg = getDbSheet(SHEET_BARANG);
    const sheetMsk = getDbSheet(SHEET_MASUK);
    const sheetKlr = getDbSheet(SHEET_KELUAR);

    const tz = Session.getScriptTimeZone();
    const today = new Date();
    const daysId = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
    const trendLabels = [];
    const trendDates = [];
    const dayIndexMap = {};
    const prevWeekSet = {};

    for (let i = 13; i >= 7; i--) {
      const pd = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
      prevWeekSet[Utilities.formatDate(pd, tz, 'yyyy-MM-dd')] = true;
    }

    for (let i = 6; i >= 0; i--) {
      const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
      const key = Utilities.formatDate(d, tz, 'yyyy-MM-dd');
      dayIndexMap[key] = 6 - i;
      trendDates.push(Utilities.formatDate(d, tz, 'dd/MM'));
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

    let totalBarang = 0;
    let totalUnitStok = 0;
    let lowStockCount = 0;
    let outOfStockCount = 0;
    const categoryMap = {};
    const toolMap = {};

    const lastBrg = sheetBrg.getLastRow();
    if (lastBrg > 1) {
      const brgRows = sheetBrg.getRange(2, 1, lastBrg - 1, 5).getValues();
      for (let i = 0; i < brgRows.length; i++) {
        const kode = normalizeKode(brgRows[i][0]);
        if (!kode) continue;
        const nama = String(brgRows[i][1] || '').trim();
        const kat = String(brgRows[i][2] || 'Lainnya').trim() || 'Lainnya';
        const sat = String(brgRows[i][3] || 'Pcs').trim() || 'Pcs';
        const stok = Number(brgRows[i][4]) || 0;

        totalBarang++;
        totalUnitStok += stok;
        if (stok === 0) outOfStockCount++;
        else if (stok < 5) lowStockCount++;

        if (!categoryMap[kat]) {
          categoryMap[kat] = { kategori: kat, count: 0, totalStok: 0 };
        }
        categoryMap[kat].count++;
        categoryMap[kat].totalStok += stok;

        toolMap[kode] = {
          kode: kode,
          nama: nama,
          kategori: kat,
          satuan: sat,
          stok: stok,
          totalQtyMoved: 0,
          trxCount: 0,
          lastDate: '',
          lastDateTs: 0
        };
      }
    }

    const processTrxSheet = function (sheet, isMasuk) {
      let count = 0;
      const lastRow = sheet.getLastRow();
      if (lastRow <= 1) return 0;
      const rows = sheet.getRange(2, 1, lastRow - 1, 4).getValues();
      for (let i = 0; i < rows.length; i++) {
        const kode = normalizeKode(rows[i][1]);
        if (!kode) continue;
        count++;
        const qty = Number(rows[i][3]) || 0;
        const dt = parseSheetDate(rows[i][0]);

        if (dt) {
          const key = Utilities.formatDate(dt, tz, 'yyyy-MM-dd');
          const idx = dayIndexMap[key];
          if (idx !== undefined) {
            weekTrxCount++;
            if (isMasuk) {
              trendIn[idx]++;
              trendQtyIn[idx] += qty;
              weekInQty += qty;
            } else {
              trendOut[idx]++;
              trendQtyOut[idx] += qty;
              weekOutQty += qty;
            }
          } else if (prevWeekSet[key]) {
            prevWeekTrxCount++;
            if (isMasuk) prevWeekInQty += qty;
            else prevWeekOutQty += qty;
          }
        }

        if (toolMap[kode]) {
          toolMap[kode].totalQtyMoved += qty;
          toolMap[kode].trxCount++;
          const ts = dt ? dt.getTime() : 0;
          if (ts >= toolMap[kode].lastDateTs && dt) {
            toolMap[kode].lastDateTs = ts;
            toolMap[kode].lastDate = Utilities.formatDate(dt, tz, 'dd MMM yyyy');
          }
        }
      }
      return count;
    };

    const totalMasuk = processTrxSheet(sheetMsk, true);
    const totalKeluar = processTrxSheet(sheetKlr, false);

    const categoryDistribution = Object.keys(categoryMap)
      .map(function (k) { return categoryMap[k]; })
      .sort(function (a, b) { return b.totalStok - a.totalStok; });

    const topTools = Object.keys(toolMap)
      .map(function (k) {
        const t = toolMap[k];
        return {
          kode: t.kode,
          nama: t.nama,
          kategori: t.kategori,
          satuan: t.satuan,
          stok: t.stok,
          totalQtyMoved: t.totalQtyMoved,
          trxCount: t.trxCount,
          lastDate: t.lastDate
        };
      })
      .sort(function (a, b) {
        if (b.totalQtyMoved !== a.totalQtyMoved) return b.totalQtyMoved - a.totalQtyMoved;
        return b.stok - a.stok;
      })
      .slice(0, 8);

    return {
      success: true,
      data: {
        totalBarang: totalBarang,
        totalUnitStok: totalUnitStok,
        lowStockCount: lowStockCount,
        outOfStockCount: outOfStockCount,
        totalMasuk: totalMasuk,
        totalKeluar: totalKeluar,
        trendLabels: trendLabels,
        trendDates: trendDates,
        trendIn: trendIn,
        trendOut: trendOut,
        trendQtyIn: trendQtyIn,
        trendQtyOut: trendQtyOut,
        weekInQty: weekInQty,
        prevWeekInQty: prevWeekInQty,
        weekOutQty: weekOutQty,
        prevWeekOutQty: prevWeekOutQty,
        weekTrxCount: weekTrxCount,
        prevWeekTrxCount: prevWeekTrxCount,
        categoryDistribution: categoryDistribution,
        topTools: topTools
      }
    };
  } catch (e) {
    return {
      success: false,
      message: 'Gagal memuat data dashboard: ' + e.toString()
    };
  }
}

// ============================================================================
// MASTER UNIT & INSPEKSI MINGGUAN
// ============================================================================

function getDefaultDummyUnits() {
  const now = new Date();
  const twoWeeksAgo = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);
  const nowIso = now.toISOString();
  const oldIso = twoWeeksAgo.toISOString();
  const dummyTools5 = [
    { id: 'T1', nama: 'Webbing Sling 3 Ton x 4M', spesifikasi: '3 Ton / 4 Meter' },
    { id: 'T2', nama: 'Shackle Omega 4.75 Ton', spesifikasi: 'Crosby 3/4"' },
    { id: 'T3', nama: 'Hook Rantai 8 Ton', spesifikasi: 'Alloy Grade 80' },
    { id: 'T4', nama: 'Wire Rope Sling 12mm x 6M', spesifikasi: '6x37 IWRC' },
    { id: 'T5', nama: 'Tagline Rope 10 Meter', spesifikasi: 'PP Monofilament' }
  ];
  return [
    {
      unitId: 'UNIT-CRANE-25T',
      kodeUnit: 'CRANE-25T',
      namaUnit: 'Mobile Crane 25 Ton',
      lokasi: 'Area Yard A',
      tools: dummyTools5,
      createdAt: nowIso
    },
    {
      unitId: 'UNIT-FORKLIFT-05',
      kodeUnit: 'FORKLIFT-05',
      namaUnit: 'Forklift 5 Ton',
      lokasi: 'Workshop Utama',
      tools: dummyTools5,
      createdAt: nowIso
    },
    {
      unitId: 'UNIT-TMC-10T',
      kodeUnit: 'TMC-10T',
      namaUnit: 'Truck Mounted Crane 10 Ton',
      lokasi: 'Area Loading / Dermaga',
      tools: dummyTools5,
      createdAt: oldIso
    }
  ];
}

function safeParseJsonArray(raw) {
  try {
    const parsed = JSON.parse(String(raw || '[]'));
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    return [];
  }
}

function getUnits() {
  try {
    return withScriptLock(function () {
      const sheet = getDbSheet(SHEET_UNITS);
      let lastRow = sheet.getLastRow();

      if (lastRow <= 1) {
        const defaults = getDefaultDummyUnits();
        defaults.forEach(function (u) {
          sheet.appendRow([u.unitId, u.kodeUnit, u.namaUnit, u.lokasi, JSON.stringify(u.tools), u.createdAt]);
        });
        lastRow = sheet.getLastRow();
      }

      const rows = sheet.getRange(2, 1, lastRow - 1, 6).getValues();
      const result = [];
      for (let i = 0; i < rows.length; i++) {
        const unitId = String(rows[i][0] || '').trim();
        if (!unitId) continue;
        result.push({
          unitId: unitId,
          kodeUnit: String(rows[i][1] || '').trim(),
          namaUnit: String(rows[i][2] || '').trim(),
          lokasi: String(rows[i][3] || '').trim(),
          tools: safeParseJsonArray(rows[i][4]),
          createdAt: rows[i][5] instanceof Date ? rows[i][5].toISOString() : String(rows[i][5] || '')
        });
      }
      return { success: true, data: result };
    });
  } catch (e) {
    return { success: false, message: 'Gagal memuat master unit: ' + e.toString() };
  }
}

function saveUnit(unitId, kodeUnit, namaUnit, lokasi, tools) {
  try {
    const cleanKode = normalizeKode(kodeUnit);
    const cleanNama = String(namaUnit || '').trim();
    const cleanLokasi = String(lokasi || '').trim();
    const cleanTools = Array.isArray(tools)
      ? tools
          .map(function (t, idx) {
            return {
              id: String((t && t.id) || 'T' + (idx + 1)).trim(),
              nama: String((t && t.nama) || '').trim(),
              spesifikasi: String((t && t.spesifikasi) || '').trim()
            };
          })
          .filter(function (t) { return t.nama.length > 0; })
      : [];

    if (!cleanKode || !cleanNama) {
      return { success: false, message: 'Kode unit dan nama unit wajib diisi.' };
    }
    if (cleanTools.length === 0) {
      return { success: false, message: 'Tambahkan minimal 1 item tool pada unit ini.' };
    }

    return withScriptLock(function () {
      const sheet = getDbSheet(SHEET_UNITS);
      const lastRow = sheet.getLastRow();
      const targetId = String(unitId || '').trim();

      if (lastRow > 1 && targetId) {
        const ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
        for (let i = 0; i < ids.length; i++) {
          if (String(ids[i][0] || '').trim() === targetId) {
            const existingCreated = sheet.getRange(i + 2, 6).getValue();
            const createdVal = existingCreated || new Date().toISOString();
            sheet.getRange(i + 2, 1, 1, 6).setValues([
              [targetId, cleanKode, cleanNama, cleanLokasi, JSON.stringify(cleanTools), createdVal]
            ]);
            return {
              success: true,
              message: 'Data unit berhasil diperbarui.',
              data: {
                unitId: targetId,
                kodeUnit: cleanKode,
                namaUnit: cleanNama,
                lokasi: cleanLokasi,
                tools: cleanTools,
                createdAt: createdVal instanceof Date ? createdVal.toISOString() : String(createdVal)
              }
            };
          }
        }
      }

      const newId = targetId || ('UNIT-' + Utilities.getUuid().slice(0, 8).toUpperCase());
      const createdAt = new Date().toISOString();
      sheet.appendRow([newId, cleanKode, cleanNama, cleanLokasi, JSON.stringify(cleanTools), createdAt]);
      return {
        success: true,
        message: 'Unit baru berhasil ditambahkan.',
        data: {
          unitId: newId,
          kodeUnit: cleanKode,
          namaUnit: cleanNama,
          lokasi: cleanLokasi,
          tools: cleanTools,
          createdAt: createdAt
        }
      };
    });
  } catch (e) {
    return { success: false, message: 'Gagal menyimpan unit: ' + e.toString() };
  }
}

function deleteUnit(unitId) {
  try {
    const cleanId = String(unitId || '').trim();
    if (!cleanId) return { success: false, message: 'UnitID tidak valid.' };

    return withScriptLock(function () {
      const sheet = getDbSheet(SHEET_UNITS);
      const lastRow = sheet.getLastRow();
      if (lastRow <= 1) return { success: false, message: 'Unit tidak ditemukan.' };

      const ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
      for (let i = 0; i < ids.length; i++) {
        if (String(ids[i][0] || '').trim() === cleanId) {
          sheet.deleteRow(i + 2);
          return { success: true, message: 'Unit berhasil dihapus.' };
        }
      }
      return { success: false, message: 'Unit tidak ditemukan.' };
    });
  } catch (e) {
    return { success: false, message: 'Gagal menghapus unit: ' + e.toString() };
  }
}

function getInspeksi(weekKey) {
  try {
    const sheet = getDbSheet(SHEET_INSPEKSI);
    const lastRow = sheet.getLastRow();
    if (lastRow <= 1) return { success: true, data: [] };

    const filterWeek = String(weekKey || '').trim();
    const tz = Session.getScriptTimeZone();
    const rows = sheet.getRange(2, 1, lastRow - 1, 10).getValues();
    const result = [];

    for (let i = rows.length - 1; i >= 0; i--) {
      const r = rows[i];
      const inspId = String(r[0] || '').trim();
      if (!inspId) continue;
      const rWeek = String(r[1] || '').trim();
      if (filterWeek && rWeek !== filterWeek) continue;

      let tgl = r[6];
      if (tgl instanceof Date) {
        tgl = Utilities.formatDate(tgl, tz, 'dd/MM/yyyy HH:mm');
      }

      let summary = { bagus: 0, rusak: 0, hilang: 0 };
      try {
        const parsedSum = JSON.parse(String(r[8] || '{}'));
        if (parsedSum && typeof parsedSum === 'object') summary = parsedSum;
      } catch (e) {}

      result.push({
        inspeksiId: inspId,
        weekKey: rWeek,
        unitId: String(r[2] || '').trim(),
        kodeUnit: String(r[3] || '').trim(),
        namaUnit: String(r[4] || '').trim(),
        inspector: String(r[5] || '').trim(),
        tanggal: String(tgl || ''),
        status: String(r[7] || 'Close').trim(),
        summary: summary,
        items: safeParseJsonArray(r[9])
      });
    }

    return { success: true, data: result };
  } catch (e) {
    return { success: false, message: 'Gagal memuat riwayat inspeksi: ' + e.toString() };
  }
}

function saveInspeksi(unitId, weekKey, items, inspectorName) {
  try {
    const cleanUnitId = String(unitId || '').trim();
    const cleanWeekKey = String(weekKey || '').trim();
    if (!cleanUnitId || !cleanWeekKey) {
      return { success: false, message: 'Unit dan periode minggu wajib diisi.' };
    }
    if (!Array.isArray(items) || items.length === 0) {
      return { success: false, message: 'Daftar hasil inspeksi tools tidak boleh kosong.' };
    }

    // Validasi setiap item & upload foto untuk item berstatus Rusak
    const validStatuses = ['Bagus', 'Rusak', 'Hilang'];
    const summary = { bagus: 0, rusak: 0, hilang: 0 };
    const processedItems = [];

    for (let i = 0; i < items.length; i++) {
      const it = items[i] || {};
      const status = String(it.status || '').trim();
      const nama = String(it.nama || '').trim() || ('Tool ' + (i + 1));
      const spesifikasi = String(it.spesifikasi || '').trim();
      const ket = String(it.keterangan || '').trim();
      const fotoRaw = String(it.foto || '').trim();

      if (validStatuses.indexOf(status) === -1) {
        return { success: false, message: 'Status tool "' + nama + '" wajib dipilih (Bagus / Rusak / Hilang).' };
      }

      let fotoUrl = '';
      if (status === 'Rusak') {
        if (!fotoRaw) {
          return { success: false, message: 'Tool "' + nama + '" berstatus Rusak wajib melampirkan bukti foto.' };
        }
        fotoUrl = saveBuktiToDrive(fotoRaw, 'InspeksiRusak', cleanUnitId + '_' + (i + 1));
        summary.rusak++;
      } else if (status === 'Hilang') {
        if (!ket) {
          return { success: false, message: 'Tool "' + nama + '" berstatus Hilang wajib mengisi keterangan.' };
        }
        summary.hilang++;
      } else {
        summary.bagus++;
      }

      processedItems.push({
        id: String(it.id || 'T' + (i + 1)).trim(),
        nama: nama,
        spesifikasi: spesifikasi,
        status: status,
        foto: fotoUrl,
        keterangan: status === 'Hilang' ? ket : ''
      });
    }

    return withScriptLock(function () {
      const sheetUnit = getDbSheet(SHEET_UNITS);
      const lastUnit = sheetUnit.getLastRow();
      let kodeUnit = cleanUnitId;
      let namaUnit = cleanUnitId;
      let createdAtRaw = '';

      if (lastUnit > 1) {
        const uRows = sheetUnit.getRange(2, 1, lastUnit - 1, 6).getValues();
        for (let i = 0; i < uRows.length; i++) {
          if (String(uRows[i][0] || '').trim() === cleanUnitId) {
            kodeUnit = String(uRows[i][1] || '').trim();
            namaUnit = String(uRows[i][2] || '').trim();
            createdAtRaw = uRows[i][5];
            break;
          }
        }
      }

      const sheetInsp = getDbSheet(SHEET_INSPEKSI);
      const lastInsp = sheetInsp.getLastRow();
      const tz = Session.getScriptTimeZone();
      const now = new Date();
      const formattedDate = Utilities.formatDate(now, tz, 'dd/MM/yyyy HH:mm');
      const inspector = String(inspectorName || 'Inspektor').trim();

      // Helper ISO Week Key (Senin-Minggu)
      const getWeekKey = function (dateObj) {
        const utc = new Date(Date.UTC(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate()));
        const utcDay = utc.getUTCDay() || 7;
        utc.setUTCDate(utc.getUTCDate() + 4 - utcDay);
        const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
        const weekNo = Math.ceil((((utc - yearStart) / 86400000) + 1) / 7);
        return utc.getUTCFullYear() + '-W' + String(weekNo).padStart(2, '0');
      };
      const currWeekKey = getWeekKey(now);
      const prevWeekDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 7);
      const prevWeekKey = getWeekKey(prevWeekDate);
      const dayOfWeek = now.getDay() || 7;
      const currWeekStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (dayOfWeek - 1)).getTime();

      let hasPrevWeekClose = false;

      // Update bila sudah ada inspeksi Close untuk unit + minggu yang sama (status Close boleh diedit)
      if (lastInsp > 1) {
        const existing = sheetInsp.getRange(2, 1, lastInsp - 1, 8).getValues();
        for (let i = 0; i < existing.length; i++) {
          const rWeek = String(existing[i][1] || '').trim();
          const rUnit = String(existing[i][2] || '').trim();
          const rStatus = String(existing[i][7] || 'Close').trim();
          if (rUnit === cleanUnitId && rWeek === prevWeekKey && rStatus === 'Close') {
            hasPrevWeekClose = true;
          }
          if (rWeek === cleanWeekKey && rUnit === cleanUnitId) {
            const inspId = String(existing[i][0] || '').trim() || ('INSP-' + Utilities.getUuid().slice(0, 8).toUpperCase());
            sheetInsp.getRange(i + 2, 1, 1, 10).setValues([
              [inspId, cleanWeekKey, cleanUnitId, kodeUnit, namaUnit, inspector, now, 'Close', JSON.stringify(summary), JSON.stringify(processedItems)]
            ]);
            return {
              success: true,
              message: 'Inspeksi berhasil diperbarui (Status: Close).',
              data: {
                inspeksiId: inspId,
                weekKey: cleanWeekKey,
                unitId: cleanUnitId,
                kodeUnit: kodeUnit,
                namaUnit: namaUnit,
                inspector: inspector,
                tanggal: formattedDate,
                status: 'Close',
                summary: summary,
                items: processedItems
              }
            };
          }
        }
      }

      // Tolak bila belum pernah Close dan sudah berstatus Unfinished (terkunci)
      const createdTs = createdAtRaw instanceof Date
        ? createdAtRaw.getTime()
        : (createdAtRaw ? Date.parse(String(createdAtRaw)) : 0);
      const isPastWeek = cleanWeekKey < currWeekKey;
      const isMissedPrevWeek = cleanWeekKey === currWeekKey && createdTs && createdTs < currWeekStart && !hasPrevWeekClose;
      if (isPastWeek || isMissedPrevWeek) {
        return {
          success: false,
          code: 'LOCKED_UNFINISHED',
          message: 'Inspeksi berstatus Unfinished sudah terkunci dan tidak dapat diedit lagi.'
        };
      }

      const newInspId = 'INSP-' + Utilities.getUuid().slice(0, 8).toUpperCase();
      sheetInsp.appendRow([
        newInspId,
        cleanWeekKey,
        cleanUnitId,
        kodeUnit,
        namaUnit,
        inspector,
        now,
        'Close',
        JSON.stringify(summary),
        JSON.stringify(processedItems)
      ]);

      return {
        success: true,
        message: 'Inspeksi berhasil disimpan (Status: Close).',
        data: {
          inspeksiId: newInspId,
          weekKey: cleanWeekKey,
          unitId: cleanUnitId,
          kodeUnit: kodeUnit,
          namaUnit: namaUnit,
          inspector: inspector,
          tanggal: formattedDate,
          status: 'Close',
          summary: summary,
          items: processedItems
        }
      };
    });
  } catch (e) {
    return { success: false, message: 'Gagal menyimpan inspeksi: ' + e.toString() };
  }
}
