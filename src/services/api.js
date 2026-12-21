const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

const API_ORIGIN = API_BASE_URL.startsWith('http')
  ? new URL(API_BASE_URL).origin
  : '';

export function resolveImageUrl(url) {
  if (!url) return '';
  if (
    url.startsWith('http://') ||
    url.startsWith('https://') ||
    url.startsWith('data:') ||
    url.startsWith('blob:')
  ) {
    return url;
  }
  if (url.startsWith('/uploads/') || url.startsWith('/api/')) {
    return API_ORIGIN ? `${API_ORIGIN}${url}` : url;
  }
  return url;
}

// Helper headers dengan Authorization jika token tersedia
function getHeaders(token) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}

// =================== AUTHENTICATION ===================

export async function loginUser(email, password) {
  const res = await fetch(`${API_BASE_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'Gagal login');
  return data;
}

export async function registerUser(name, email, password) {
  const res = await fetch(`${API_BASE_URL}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, email, password }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'Gagal registrasi');
  return data;
}

export async function getMe(token) {
  const res = await fetch(`${API_BASE_URL}/auth/me`, {
    headers: getHeaders(token),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'Sesi berakhir');
  return data.user;
}

export async function updateUserProfile(profileData, token) {
  const res = await fetch(`${API_BASE_URL}/auth/profile`, {
    method: 'PUT',
    headers: getHeaders(token),
    body: JSON.stringify(profileData),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'Gagal memperbarui profil');
  return data;
}

export async function fetchAllUsers(token) {
  const res = await fetch(`${API_BASE_URL}/auth/users`, {
    headers: getHeaders(token),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'Gagal mengambil data pengguna');
  return data.data;
}

export async function createUserAdmin(userData, token) {
  const res = await fetch(`${API_BASE_URL}/auth/users`, {
    method: 'POST',
    headers: getHeaders(token),
    body: JSON.stringify(userData),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'Gagal menambahkan pengguna');
  return data;
}

export async function updateUserAdmin(id, userData, token) {
  const res = await fetch(`${API_BASE_URL}/auth/users/${id}`, {
    method: 'PUT',
    headers: getHeaders(token),
    body: JSON.stringify(userData),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'Gagal memperbarui pengguna');
  return data;
}

export async function deleteUserAdmin(id, token) {
  const res = await fetch(`${API_BASE_URL}/auth/users/${id}`, {
    method: 'DELETE',
    headers: getHeaders(token),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'Gagal menghapus pengguna');
  return data;
}

// =================== DESTINATIONS ===================

export async function fetchDestinations(options = {}) {
  const query = new URLSearchParams();
  if (options.search) query.append('search', options.search);
  if (options.category && options.category !== 'Semua') query.append('category', options.category);
  if (options.type && options.type !== 'Semua') query.append('type', options.type);
  if (options.featured !== undefined) query.append('featured', options.featured ? 'true' : 'false');

  const queryString = query.toString();
  const url = `${API_BASE_URL}/destinations${queryString ? `?${queryString}` : ''}`;

  const response = await fetch(url);
  if (!response.ok) throw new Error(`Gagal mengambil destinasi: ${response.statusText}`);
  const result = await response.json();
  return result.data || [];
}

export async function fetchDestinationById(id) {
  const response = await fetch(`${API_BASE_URL}/destinations/${id}`);
  if (!response.ok) throw new Error(`Gagal mengambil detail destinasi ID ${id}`);
  const result = await response.json();
  return result.data;
}

export async function createDestination(destData, token) {
  const res = await fetch(`${API_BASE_URL}/destinations`, {
    method: 'POST',
    headers: getHeaders(token),
    body: JSON.stringify(destData),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'Gagal menambah destinasi');
  return data;
}

export async function updateDestination(id, destData, token) {
  const res = await fetch(`${API_BASE_URL}/destinations/${id}`, {
    method: 'PUT',
    headers: getHeaders(token),
    body: JSON.stringify(destData),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'Gagal memperbarui destinasi');
  return data;
}

export async function updateDestinationStatus(id, statusData, token) {
  const res = await fetch(`${API_BASE_URL}/destinations/${id}/status`, {
    method: 'PATCH',
    headers: getHeaders(token),
    body: JSON.stringify(statusData),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'Gagal memperbarui status kondisi');
  return data;
}

// Helper seragam status kondisi kunjungan real-time
export function getVisitStatusMeta(status) {
  switch (status) {
    case 'waspada':
      return {
        key: 'waspada',
        label: 'Waspada / Cuaca',
        shortLabel: 'Waspada',
        icon: '⚠️',
        description: 'Bisa dikunjungi dengan kewaspadaan ekstra',
        badgeClass: 'bg-amber-100 text-amber-800 border-amber-300',
        bannerClass: 'bg-amber-50 border-amber-200 text-amber-950',
        dotClass: 'bg-amber-500',
      };
    case 'tutup':
      return {
        key: 'tutup',
        label: 'Tutup Sementara',
        shortLabel: 'Tutup',
        icon: '🚫',
        description: 'Tidak disarankan dikunjungi saat ini (banjir / kendala lapangan)',
        badgeClass: 'bg-rose-100 text-rose-800 border-rose-300',
        bannerClass: 'bg-rose-50 border-rose-200 text-rose-950',
        dotClass: 'bg-rose-500',
      };
    case 'buka':
    default:
      return {
        key: 'buka',
        label: 'Buka & Aman Dikunjungi',
        shortLabel: 'Buka',
        icon: '✅',
        description: 'Kondisi normal dan siap menerima wisatawan',
        badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-300',
        bannerClass: 'bg-emerald-50 border-emerald-200 text-emerald-950',
        dotClass: 'bg-emerald-500',
      };
  }
}

// Cuaca real-time gratis via Open-Meteo berdasarkan koordinat destinasi
function mapWmoCodeToIndonesian(code) {
  if (code === 0) return { label: 'Cerah', icon: '☀️', isBadWeather: false };
  if (code >= 1 && code <= 3) return { label: 'Berawan', icon: '⛅', isBadWeather: false };
  if (code === 45 || code === 48) return { label: 'Berkabut', icon: '🌫️', isBadWeather: false };
  if (code >= 51 && code <= 57) return { label: 'Gerimis', icon: '🌦️', isBadWeather: false };
  if (code >= 61 && code <= 67) return { label: 'Hujan', icon: '🌧️', isBadWeather: true };
  if (code >= 80 && code <= 82) return { label: 'Hujan Deras', icon: '⛈️', isBadWeather: true };
  if (code >= 95) return { label: 'Hujan Petir', icon: '🌩️', isBadWeather: true };
  return { label: 'Cerah Berawan', icon: '🌤️', isBadWeather: false };
}

export async function fetchLiveWeather(latitude, longitude) {
  const lat = parseFloat(latitude);
  const lon = parseFloat(longitude);
  if (Number.isNaN(lat) || Number.isNaN(lon)) return null;

  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m&timezone=Asia%2FJakarta`;
  const res = await fetch(url);
  if (!res.ok) return null;

  const data = await res.json();
  const current = data?.current;
  if (!current) return null;

  const weatherMeta = mapWmoCodeToIndonesian(current.weather_code);
  return {
    temperature: current.temperature_2m,
    humidity: current.relative_humidity_2m,
    windSpeed: current.wind_speed_10m,
    time: current.time,
    ...weatherMeta,
  };
}

// =================== INFO REAL-TIME (cuaca, banjir, gempa BMKG, status buka) ===================
// Ringkasan real-time semua destinasi (cuaca + peringatan dini + status pengelola)
export async function fetchRealtimeOverview() {
  const res = await fetch(`${API_BASE_URL}/realtime/overview`, { cache: 'no-store' });
  if (!res.ok) throw new Error('Gagal memuat info real-time');
  return res.json();
}

// Info real-time satu destinasi (dipakai halaman Detail, diperbarui otomatis berkala)
export async function fetchRealtimeDestination(id) {
  const res = await fetch(`${API_BASE_URL}/realtime/destinations/${id}`, { cache: 'no-store' });
  if (!res.ok) throw new Error('Gagal memuat info real-time destinasi');
  return res.json();
}

export async function deleteDestination(id, token) {
  const res = await fetch(`${API_BASE_URL}/destinations/${id}`, {
    method: 'DELETE',
    headers: getHeaders(token),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'Gagal menghapus destinasi');
  return data;
}

// =================== CATEGORIES ===================

export async function fetchCategories(type) {
  const query = new URLSearchParams();
  if (type && type !== 'Semua') query.append('type', type);

  const queryString = query.toString();
  const url = `${API_BASE_URL}/categories${queryString ? `?${queryString}` : ''}`;

  const response = await fetch(url);
  if (!response.ok) throw new Error(`Gagal mengambil kategori: ${response.statusText}`);
  const result = await response.json();
  return result.data || [];
}

// =================== REVIEWS ===================

export async function fetchReviews(destinationId) {
  const res = await fetch(`${API_BASE_URL}/destinations/${destinationId}/reviews`);
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'Gagal mengambil ulasan');
  return data.data || [];
}

export async function submitReview(destinationId, reviewData, token) {
  const res = await fetch(`${API_BASE_URL}/destinations/${destinationId}/reviews`, {
    method: 'POST',
    headers: getHeaders(token),
    body: JSON.stringify(reviewData),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'Gagal mengirim ulasan');
  return data;
}

export async function deleteReview(reviewId, token) {
  const res = await fetch(`${API_BASE_URL}/reviews/${reviewId}`, {
    method: 'DELETE',
    headers: getHeaders(token),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'Gagal menghapus ulasan');
  return data;
}

// =================== ADMIN ===================

export async function fetchAdminStats(token) {
  const res = await fetch(`${API_BASE_URL}/admin/stats`, {
    headers: getHeaders(token),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'Gagal mengambil data statistik');
  return data;
}

// =================== FAVORITES (WISHLIST) ===================

export async function fetchFavorites(token) {
  const res = await fetch(`${API_BASE_URL}/favorites`, {
    headers: getHeaders(token),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'Gagal mengambil data favorit');
  return data.data || [];
}

export async function fetchFavoriteIds(token) {
  if (!token) return [];
  try {
    const res = await fetch(`${API_BASE_URL}/favorites/ids`, {
      headers: getHeaders(token),
    });
    const data = await res.json();
    return data.ids || [];
  } catch {
    return [];
  }
}

export async function toggleFavorite(destinationId, token) {
  const res = await fetch(`${API_BASE_URL}/favorites/${destinationId}`, {
    method: 'POST',
    headers: getHeaders(token),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'Gagal mengubah status favorit');
  return data;
}

// =================== AI ITINERARY GENERATOR ===================

export async function generateAIItinerary(planData, token) {
  const res = await fetch(`${API_BASE_URL}/chat/itinerary`, {
    method: 'POST',
    headers: getHeaders(token),
    body: JSON.stringify(planData),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'Gagal membuat rencana perjalanan AI');
  return data;
}

// =================== ADMIN & EXPORT ===================

export async function fetchAllReviewsAdmin(token) {
  const res = await fetch(`${API_BASE_URL}/reviews`, {
    headers: getHeaders(token),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'Gagal mengambil ulasan untuk admin');
  return data.data || [];
}

export async function downloadDestinationsCSV(token) {
  const res = await fetch(`${API_BASE_URL}/admin/export/destinations`, {
    headers: getHeaders(token),
  });
  if (!res.ok) throw new Error('Gagal mengekspor data destinasi');
  const blob = await res.blob();
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `destinataste_destinasi_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export async function downloadReviewsCSV(token) {
  const res = await fetch(`${API_BASE_URL}/admin/export/reviews`, {
    headers: getHeaders(token),
  });
  if (!res.ok) throw new Error('Gagal mengekspor data ulasan');
  const blob = await res.blob();
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `destinataste_ulasan_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

// =================== AI CHATBOT ===================

export async function sendMessageToAI(message, history = [], token = '') {
  const headers = getHeaders(token);

  const res = await fetch(`${API_BASE_URL}/chat`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ message, history }),
  });

  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'Gagal menghubungi asisten AI');
  return data;
}

// =================== FILE UPLOAD ===================

export async function uploadImage(file, token) {
  const formData = new FormData();
  formData.append('image', file);

  const headers = {};
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE_URL}/upload`, {
    method: 'POST',
    headers,
    body: formData,
  });

  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'Gagal mengunggah gambar');
  return data;
}
