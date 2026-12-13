import React, { useState, useRef } from 'react';
import { uploadImage, resolveImageUrl } from '../services/api';

const MAX_DIMENSION = 2560;
const SKIP_COMPRESS_BYTES = 4.8 * 1024 * 1024;
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

function compressImageFile(file) {
  if (
    !file ||
    file.type === 'image/gif' ||
    file.type === 'image/svg+xml' ||
    file.size <= SKIP_COMPRESS_BYTES
  ) {
    return Promise.resolve(file);
  }

  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      try {
        let { width, height } = img;
        if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
          if (width >= height) {
            height = Math.round((height * MAX_DIMENSION) / width);
            width = MAX_DIMENSION;
          } else {
            width = Math.round((width * MAX_DIMENSION) / height);
            height = MAX_DIMENSION;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(file);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);

        const targetMime = file.type === 'image/png' ? 'image/webp' : 'image/jpeg';
        const ext = targetMime === 'image/webp' ? '.webp' : '.jpg';
        const baseName = file.name.replace(/\.[^/.]+$/, '') || 'image';

        canvas.toBlob(
          (blob) => {
            if (!blob || blob.size >= file.size) {
              resolve(file);
              return;
            }
            resolve(new File([blob], `${baseName}${ext}`, { type: targetMime }));
          },
          targetMime,
          0.92
        );
      } catch {
        resolve(file);
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };

    img.src = objectUrl;
  });
}

/**
 * ImageUploadInput Component
 * Memberikan 2 opsi fleksibel:
 * 1. Unggah berkas asli (JPG, PNG, WebP, GIF, SVG) langsung dari komputer/HP
 * 2. Menggunakan URL gambar online (Unsplash, link eksternal)
 */
export default function ImageUploadInput({
  label = 'Foto',
  sublabel = '',
  value = '',
  onChange,
  token = '',
  aspect = 'landscape', // 'landscape' | 'square' | 'circle'
  required = false,
  placeholder = 'https://images.unsplash.com/...',
  presetAvatars = null,
}) {
  // Mode aktif: jika value mengandung '/uploads/', default ke 'file'
  const isLocalUpload = value && value.includes('/uploads/');
  const [mode, setMode] = useState(isLocalUpload ? 'file' : 'file');
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef(null);

  // Proses upload file ke backend (kompres otomatis terlebih dahulu)
  const handleFileUpload = async (file) => {
    if (!file) return;

    // Validasi tipe berkas
    if (!file.type.startsWith('image/')) {
      setUploadError('Berkas yang dipilih harus berupa gambar (JPG, PNG, WebP, GIF, SVG)!');
      return;
    }

    // Validasi ukuran sebelum kompresi (maks 15MB, setelah kompresi maks 5MB; GIF tidak dikompresi agar animasi tetap jalan)
    if (file.type === 'image/gif' && file.size > MAX_UPLOAD_BYTES) {
      setUploadError('Ukuran GIF animasi melebihi batas maksimal 5 MB!');
      return;
    }

    if (file.size > 15 * 1024 * 1024) {
      setUploadError('Ukuran gambar melebihi batas maksimal 15 MB!');
      return;
    }

    setUploadError('');
    setIsUploading(true);

    try {
      const fileToUpload = await compressImageFile(file);
      if (fileToUpload.size > MAX_UPLOAD_BYTES) {
        throw new Error('Ukuran gambar setelah optimasi masih melebihi 5 MB. Gunakan gambar/GIF di bawah 5 MB.');
      }
      const res = await uploadImage(fileToUpload, token);
      if (res.success && res.url) {
        onChange(res.url);
      } else {
        throw new Error(res.message || 'Gagal mengunggah gambar');
      }
    } catch (err) {
      setUploadError(err.message || 'Gagal mengunggah gambar. Silakan coba lagi.');
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      handleFileUpload(file);
    }
  };

  // Drag & drop handlers
  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileUpload(e.dataTransfer.files[0]);
    }
  };

  const handleClear = () => {
    onChange('');
    setUploadError('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-2">
      {/* HEADER: LABEL & TAB OPSI */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
        <div>
          <label className="block text-xs font-bold text-slate-700">
            {label} {required && <span className="text-rose-500">*</span>}
          </label>
          {sublabel && <p className="text-[10px] text-slate-400">{sublabel}</p>}
        </div>

        {/* TAB PILIHAN MODE: UPLOAD vs URL */}
        <div className="inline-flex items-center bg-slate-100 p-0.5 rounded-lg text-[10px] font-bold self-start sm:self-auto border border-slate-200/60">
          <button
            type="button"
            onClick={() => setMode('file')}
            className={`px-2.5 py-1 rounded-md transition cursor-pointer flex items-center gap-1 ${
              mode === 'file'
                ? 'bg-white text-emerald-700 shadow-xs'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <span>📁</span>
            <span>Unggah Berkas</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('url')}
            className={`px-2.5 py-1 rounded-md transition cursor-pointer flex items-center gap-1 ${
              mode === 'url'
                ? 'bg-white text-emerald-700 shadow-xs'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <span>🔗</span>
            <span>Link URL</span>
          </button>
        </div>
      </div>

      {/* ERROR ALERT */}
      {uploadError && (
        <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-[11px] flex items-center justify-between">
          <span>⚠️ {uploadError}</span>
          <button
            type="button"
            onClick={() => setUploadError('')}
            className="text-rose-400 hover:text-rose-700 font-bold ml-2"
          >
            ✕
          </button>
        </div>
      )}

      {/* MODE 1: UNGGAH BERKAS ASLI (FILE PICKER / DRAG & DROP) */}
      {mode === 'file' && (
        <div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png, image/jpeg, image/jpg, image/webp, image/gif, image/svg+xml"
            onChange={handleFileChange}
            className="hidden"
            id={`file-upload-${label.replace(/\s+/g, '-').toLowerCase()}`}
          />

          <div
            onDragEnter={handleDrag}
            onDragLeave={handleDrag}
            onDragOver={handleDrag}
            onDrop={handleDrop}
            onClick={() => !isUploading && fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-2xl p-4 text-center transition cursor-pointer flex flex-col items-center justify-center gap-2 ${
              dragActive
                ? 'border-emerald-500 bg-emerald-50/70 scale-[0.99]'
                : isUploading
                ? 'border-emerald-300 bg-emerald-50/30 cursor-wait'
                : 'border-slate-300 hover:border-emerald-500 bg-slate-50/60 hover:bg-emerald-50/20'
            }`}
          >
            {isUploading ? (
              <div className="py-2 flex flex-col items-center gap-2">
                <div className="w-6 h-6 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin"></div>
                <span className="text-xs font-semibold text-emerald-700">
                  Mengunggah berkas gambar ke server...
                </span>
              </div>
            ) : (
              <>
                <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center text-lg">
                  📷
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-800">
                    Klik untuk pilih berkas <span className="font-normal text-slate-500">atau seret foto ke sini</span>
                  </p>
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    Mendukung foto HD &amp; GIF bergerak: JPG, PNG, WebP, GIF, SVG (Maks 5 MB)
                  </p>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* MODE 2: MASUKKAN LINK URL */}
      {mode === 'url' && (
        <div className="space-y-1">
          <input
            type="url"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-emerald-600 bg-white"
          />
          <p className="text-[10px] text-slate-400">
            Tempel URL gambar langsung (misal dari Unsplash, Cloudinary, atau web lain).
          </p>
        </div>
      )}

      {/* PRESET AVATARS (Jika Disediakan, misal di Halaman Profil) */}
      {presetAvatars && presetAvatars.length > 0 && (
        <div className="pt-1">
          <span className="text-[10px] text-slate-400 block mb-1.5 font-medium">
            Atau pilih karakter avatar cepat:
          </span>
          <div className="flex items-center gap-2 flex-wrap">
            {presetAvatars.map((preset, idx) => (
              <button
                type="button"
                key={idx}
                onClick={() => onChange(preset)}
                className={`w-8 h-8 rounded-full border-2 overflow-hidden transition cursor-pointer hover:scale-110 ${
                  value === preset
                    ? 'border-emerald-600 ring-2 ring-emerald-300'
                    : 'border-slate-200 hover:border-slate-400'
                }`}
                title={`Pilih Avatar ${idx + 1}`}
              >
                <img src={preset} alt={`avatar-${idx}`} className="w-full h-full object-cover" />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* PREVIEW GAMBAR TERPILIH */}
      {value && (
        <div className="mt-2 p-2.5 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`shrink-0 overflow-hidden border border-slate-200 bg-white shadow-xs ${
                aspect === 'circle'
                  ? 'w-12 h-12 rounded-full'
                  : aspect === 'square'
                  ? 'w-12 h-12 rounded-xl'
                  : 'w-20 h-14 rounded-xl'
              }`}
            >
              <img
                src={resolveImageUrl(value)}
                alt="Pratinjau Foto"
                className="w-full h-full object-cover"
                onError={(e) => {
                  e.target.src =
                    'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=200&q=80';
                }}
              />
            </div>
            <div className="min-w-0 text-left">
              <span className="text-xs font-bold text-slate-800 block truncate">
                {value.includes('/uploads/')
                  ? '📁 ' + value.split('/uploads/').pop()
                  : '🔗 Link Gambar'}
              </span>
              <span className="inline-block text-[9px] font-semibold text-emerald-700 bg-emerald-100/70 px-2 py-0.2 rounded-full mt-0.5">
                {value.toLowerCase().includes('.gif')
                  ? 'GIF Bergerak Aktif'
                  : value.includes('/uploads/')
                  ? 'Berkas HD Terunggah'
                  : 'URL Eksternal'}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClear}
            className="text-slate-400 hover:text-rose-600 text-xs font-bold p-1 rounded-lg hover:bg-rose-50 transition cursor-pointer shrink-0"
            title="Hapus foto ini"
          >
            ✕ Hapus
          </button>
        </div>
      )}
    </div>
  );
}
