// =========================================================================
// UTILITAS KEAMANAN, FORMAT, CSV & KOMPRESI GAMBAR
// =========================================================================

/**
 * Escape karakter berbahaya HTML untuk mencegah XSS
 */
function escapeHtml(value) {
    if (value === null || value === undefined) return '';
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

/**
 * Validasi URL gambar agar hanya mengizinkan data:image/* atau https://
 */
function sanitizeImageUrl(url) {
    if (!url || typeof url !== 'string') return '';
    const trimmed = url.trim();
    if (/^data:image\/(jpeg|jpg|png|webp|gif);base64,/i.test(trimmed)) {
        return trimmed;
    }
    if (/^https:\/\//i.test(trimmed)) {
        return trimmed;
    }
    return '';
}

/**
 * Escape sel CSV dan netralisasi CSV Formula Injection
 */
function escapeCsvCell(value) {
    let str = value === null || value === undefined ? '' : String(value);
    if (/^[=+\-@\t\r]/.test(str)) {
        str = "'" + str;
    }
    return '"' + str.replace(/"/g, '""') + '"';
}

/**
 * Parser tanggal transaksi format "dd/MM/yyyy HH:mm" yang aman (tidak mengembalikan NaN)
 */
function parseTrxDate(str) {
    if (!str || typeof str !== 'string') return 0;
    const match = str.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{1,2}))?/);
    if (match) {
        const day = parseInt(match[1], 10);
        const month = parseInt(match[2], 10) - 1;
        const year = parseInt(match[3], 10);
        const hour = match[4] ? parseInt(match[4], 10) : 0;
        const minute = match[5] ? parseInt(match[5], 10) : 0;
        const dt = new Date(year, month, day, hour, minute).getTime();
        return Number.isNaN(dt) ? 0 : dt;
    }
    const fallback = Date.parse(str);
    return Number.isNaN(fallback) ? 0 : fallback;
}

/**
 * Kompresi gambar dengan validasi tipe MIME dan penanganan error lengkap.
 * Otomatis menyesuaikan resolusi dan kualitas agar efisien untuk Google Drive.
 */
function compressImage(file) {
    return new Promise((resolve, reject) => {
        if (!file) return resolve('');
        if (!file.type || !file.type.startsWith('image/')) {
            return reject(new Error('File yang dipilih bukan gambar yang valid.'));
        }

        const reader = new FileReader();
        reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
        reader.onload = (e) => {
            const img = new Image();
            img.onerror = () => reject(new Error('Format gambar tidak didukung atau file rusak.'));
            img.onload = () => {
                try {
                    const attemptSizes = [
                        { maxSize: 800, quality: 0.65 },
                        { maxSize: 600, quality: 0.5 },
                        { maxSize: 480, quality: 0.4 }
                    ];

                    let dataUrl = '';
                    for (let i = 0; i < attemptSizes.length; i++) {
                        const { maxSize, quality } = attemptSizes[i];
                        let w = img.width;
                        let h = img.height;
                        if (w > h && w > maxSize) {
                            h = Math.round(h * (maxSize / w));
                            w = maxSize;
                        } else if (h >= w && h > maxSize) {
                            w = Math.round(w * (maxSize / h));
                            h = maxSize;
                        }

                        const canvas = document.createElement('canvas');
                        canvas.width = w;
                        canvas.height = h;
                        const ctx = canvas.getContext('2d');
                        ctx.drawImage(img, 0, 0, w, h);
                        dataUrl = canvas.toDataURL('image/jpeg', quality);
                        // Target ukuran wajar (~250 KB base64 untuk Drive, atau lebih kecil jika perlu fallback)
                        if (dataUrl.length <= 250000) break;
                    }
                    resolve(dataUrl);
                } catch (err) {
                    reject(new Error('Gagal memproses kompresi gambar: ' + err.message));
                }
            };
            img.src = e.target.result;
        };
        reader.readAsDataURL(file);
    });
}
