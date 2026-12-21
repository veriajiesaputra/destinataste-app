// ======================================================================
// Foto & video ASLI destinasi / kuliner Tegal (pengganti foto stok yang tidak relevan)
//
// Sumber:
//  - Foto berlisensi bebas dari Wikimedia Commons (CC0 / CC BY / CC BY-SA) -> wajib cantumkan
//    nama fotografer + lisensi (ditampilkan otomatis di halaman Detail).
//  - Jika belum ada foto bebas lokasi persisnya, sampul memakai FOTO ILUSTRASI profesional
//    (bersih, tanpa teks/orang) dari Commons, sedangkan video ASLI tempat tersebut tetap
//    diputar lewat embed resmi YouTube (kredit ke channel pembuat).
//    Sebaiknya ganti dengan foto milik sendiri bila sempat berkunjung.
// ======================================================================

const commons = (file, width = 1920) =>
  `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(file)}?width=${width}`;
const commonsPage = (file) => `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(file.replace(/ /g, '_'))}`;
const yt = (id) => `https://www.youtube.com/watch?v=${id}`;

function fromCommons(file, author, license, videoId, videoChannel) {
  return {
    image: commons(file),
    videoUrl: videoId ? yt(videoId) : null,
    credit: {
      type: 'commons',
      text: `Foto: ${author} / ${license} via Wikimedia Commons`,
      url: commonsPage(file),
    },
    videoCredit: videoId ? { channel: videoChannel, url: yt(videoId) } : null,
  };
}

// Foto ilustrasi profesional (bukan lokasi persis) + video asli tempat tersebut di YouTube
function illustration(file, author, license, videoId, videoChannel) {
  const m = fromCommons(file, author, license, videoId, videoChannel);
  m.credit.text = `Foto ilustrasi: ${author} / ${license} via Wikimedia Commons`;
  return m;
}

// key = id destinasi seed (lihat INITIAL_DESTINATIONS di scripts/initDb.js)
export const TEGAL_MEDIA = {
  1: fromCommons('Pine forest morning view at guci forest park and natural hot spring.jpg', 'Peanut.id', 'CC BY-SA 4.0', 'k-PaQdFM5P0', 'Pikiran Rakyat Pantura'),
  2: illustration('Senja di dermaga cinta.jpg', 'Saipul bakrie', 'CC BY-SA 4.0', '0UpWmXsAvkw', 'Aneka Wisata'),
  3: fromCommons('Sate Kambing Muda tanpa lemak.jpg', 'FathanMuh', 'CC BY-SA 4.0', 'sB4GMH4nA3M', 'Dap Dap Channel'),
  4: fromCommons('Tahu aci.jpg', 'M.akbar.raf', 'CC BY-SA 4.0', 'k5tbNPVtAsQ', 'Tribun Jateng'),
  5: illustration('Lontong sayur without spoon.JPG', 'Gunawan Kartapranata', 'CC BY-SA 4.0', '1IY6OgGFo6o', 'Nelson Hasoloan'),
  6: fromCommons('Panoramio-Waduk-cacaban.jpg', 'Ronald Sumardi', 'CC BY 4.0', 'WSHpLDBowpU', 'Official iNews'),
  7: fromCommons('Teh Poci Gula Batu.jpg', 'Gunawan Kartapranata', 'CC BY-SA 4.0', 'xVNHD3Pna_g', 'Prodi Ilmu Perpustakaan Universitas Diponegoro'),
  8: illustration('Curug Sikarim, Wonosobo, Jawa Tengah, Indonesia.jpg', 'Noursdlly', 'CC BY-SA 4.0', 'mIQSUUGyZz0', 'Jejak kang Dolan'),
  9: fromCommons('Museum semedo.png', 'Fahmiafrizal1998', 'CC0', 'zhee0_tSUSo', 'Zeca Candra'),
  10: illustration('Obyek Wisata Pantai Widuri.jpg', 'Rastafara uye', 'CC BY-SA 4.0', 'VQ7_P7v_0XI', 'Uri Wong desa'),
  11: fromCommons('Sudut Alun-alun Pancasila Tegal.jpg', 'Casiyem', 'CC BY 4.0', 'LdlMOXr1Qrk', 'Mulya Yanza'),
  12: illustration('Grenjengan Kembar waterfall in Magelang Regency, Indonesia.jpg', 'Petrusarif', 'CC BY-SA 4.0', 'u6U-EAtfqrc', 'Yoi Studio production'),
  13: illustration('Kielce, Kadzielnia, KsP 02.jpg', 'Krzysztof Popławski', 'CC BY 4.0', '7qC6y8tKnoY', 'Ortega (Orang Tegal Asli)'),
  14: illustration('Bianglala.jpg', 'LonNyoe', 'CC BY-SA 4.0', '4WTG7J7UhVw', 'Tribun Jambi'),
  15: illustration('Pinusan.jpg', 'Arizka_Dea', 'CC BY-SA 4.0', 'VkPGJNDdhB8', 'ROSA Collection'),
  16: fromCommons('Sauto di Tegal.jpg', 'Midori', 'CC BY-SA 3.0', 'HTA1MW9oPzs', 'Mayumi ngapak'),
  17: illustration('Sate ayam madura.jpg', 'Icfam90', 'CC BY-SA 4.0', 'K77vK3b6N3Y', 'Ludia Annisa'),
  18: fromCommons('Nasi lengko.jpg', 'Risanprasetyo/Febri Ady Prasetyo', 'CC BY-SA 4.0', 'bnzALbp3TSM', 'Rumah Solar Jogja'),
  19: fromCommons('Ketupat bongkok di Tegal.jpg', 'Midori', 'CC BY 3.0', 'ayAv_tvlrgo', 'Tribun Jateng'),
  20: fromCommons('Pia Raja ~ Tegal (29849185292).jpg', 'Prayitno', 'CC BY 2.0', 'eFgocA8mv2E', 'TRANS7 OFFICIAL'),
  21: illustration('Salt Roasted Peanut.jpg', 'Gspco', 'CC BY-SA 4.0', 'zV_17O-uoC0', 'UMKM Central Artha'),
  22: illustration('Es Dawet Durian.jpg', 'Aqilla Rahmi', 'CC BY 4.0', 'ILTzElDnNA0', 'KIEJOS food'),
  23: illustration('Tahu digoreng.JPG', 'Sakurai Midori', 'CC BY 3.0', '4XYIxRbp3tY', 'Ortega (Orang Tegal Asli)'),
  24: fromCommons('Warung Tegal di Kota Tegal.JPG', 'Midori', 'CC BY-SA 3.0', 'IuTLaaPiK4g', 'CNN Indonesia'),
};

// GALERI FOTO TAMBAHAN per destinasi (tampil di halaman Detail)
const ytFrame = (id, frame, caption, channel, featured = false) => ({
  ...(featured ? { featured: true } : {}),
  url: `https://i.ytimg.com/vi/${id}/${frame}.jpg`,
  caption,
  credit: { text: `Cuplikan video YouTube: ${channel}`, url: yt(id) },
});
const commonsPhoto = (file, caption, author, license) => ({
  url: commons(file, 1600),
  caption,
  credit: { text: `Foto: ${author} / ${license} via Wikimedia Commons`, url: commonsPage(file) },
});

const GUCI_COMMONS_GALLERY = [
  commonsPhoto('Guci Hotspring - panoramio.jpg', 'Pancuran air panas alami Guci', 'el legowo', 'CC BY-SA 3.0'),
  commonsPhoto('Air Terjun Guci - panoramio.jpg', 'Air terjun di kawasan Guci', 'wowo_s', 'CC BY 3.0'),
  commonsPhoto('Slamet Mountain Seen From Guci (65420575).jpeg', 'Gunung Slamet dilihat dari Guci', 'Tegar Cakra Kanigara', 'CC BY 3.0'),
];

export const TEGAL_GALLERY = {
  1: [
    ytFrame('OOfZmh0IP_4', 'maxres3', 'Pancuran 13 setelah diresmikan kembali, dengan ikon teko poci (19 Des 2026)', 'wisata guci tegal', true),
    ytFrame('yft9YI_NeTk', 'maxres3', 'Kolam baru di kawasan Pancuran 13 (Des 2026)', 'wisata guci tegal', true),
    ytFrame('OOfZmh0IP_4', 'maxres2', 'Wisatawan menikmati Pancuran 13 yang baru (19 Des 2026)', 'wisata guci tegal'),
    ytFrame('yft9YI_NeTk', 'maxres2', 'Jalur dan pancuran baru di Pancuran 13 (Des 2026)', 'wisata guci tegal'),
    ...GUCI_COMMONS_GALLERY,
  ],
  2: [
    ytFrame('JJqmlxEweLM', 'maxres2', 'Jalur pejalan kaki tepi Pantai Alam Indah (Des 2026)', 'Cahyo Pranata', true),
    ytFrame('d18vjGQLuk4', 'maxres2', 'Perahu wisata nelayan di Pantai Alam Indah (2026)', 'Bang Fairuz Channel', true),
  ],
};

// Galeri Guci versi sebelumnya (frame video 2025), dipakai migrasi untuk mengenali data otomatis lama
const PREVIOUS_GUCI_GALLERY = [
  ytFrame('yg9m_HqMGvQ', 'maxres2', 'Jalur & jembatan baru menuju Pancuran 13 (malam hari)', 'Jalan Jalan ID', true),
  ytFrame('yg9m_HqMGvQ', 'maxres3', 'Kolam air panas Pancuran 13 dengan ikon teko poci', 'Jalan Jalan ID', true),
  ytFrame('Yte5ut_3mCI', 'maxres2', 'Kawasan Pancuran 13 setelah perbaikan, ramai wisatawan', 'Reynaa Pambudi'),
  ...GUCI_COMMONS_GALLERY,
];

// Versi galeri otomatis sebelumnya (tanpa tanda featured) agar bisa diperbarui saat migrasi
export const LEGACY_AUTO_GALLERIES = (() => {
  const plain = JSON.stringify(PREVIOUS_GUCI_GALLERY.map(({ featured, ...rest }) => (void featured, rest)));
  return {
    1: [JSON.stringify(PREVIOUS_GUCI_GALLERY), plain, plain.replace(/Reynaa Pambudi/g, 'Reynon Pambudi')],
  };
})();

// Sampul otomatis versi lama (boleh ditimpa saat migrasi karena bukan editan admin)
export const LEGACY_AUTO_IMAGES = [commons('Menara Air - panoramio.jpg'), commons('Taman Wisata Air Panas Guci - panoramio.jpg')];

// Video otomatis versi lama (boleh diganti saat migrasi)
export const LEGACY_AUTO_VIDEOS = [yt('THu11WgTrhM')];

// Foto tambahan Tegal (untuk slide / ilustrasi)
export const TEGAL_EXTRA_PHOTOS = [
  fromCommons('Taman Wisata Air Panas Guci - panoramio.jpg', 'wowo_s', 'CC BY 3.0'),
  fromCommons('Menara Air - panoramio.jpg', 'Kiageng Jimboen', 'CC BY-SA 3.0'),
  fromCommons('Tugu Poci Kota Slawi - panoramio.jpg', 'wowo_s', 'CC BY 3.0'),
  fromCommons('Masjid Agung Tegal - panoramio.jpg', 'Kiageng Jimboen', 'CC BY-SA 3.0'),
];

// Cari kredit berdasarkan URL gambar (agar kredit tetap muncul walau admin memindah urutan)
const creditByImage = new Map(
  [...Object.values(TEGAL_MEDIA), ...TEGAL_EXTRA_PHOTOS].map((m) => [m.image, m])
);

export function getMediaCredit(imageUrl, videoUrl) {
  const m = imageUrl ? creditByImage.get(imageUrl) : null;
  const videoMeta = videoUrl
    ? Object.values(TEGAL_MEDIA).find((x) => x.videoUrl === videoUrl)?.videoCredit || null
    : null;
  return { imageCredit: m?.credit || null, videoCredit: videoMeta };
}
