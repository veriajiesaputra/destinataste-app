import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';

dotenv.config();

const DB_CONFIG = {
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  port: Number(process.env.DB_PORT) || 3306,
};

if (process.env.DB_SSL === 'true' || Number(process.env.DB_PORT) === 4000) {
  DB_CONFIG.ssl = {
    minVersion: 'TLSv1.2',
    rejectUnauthorized: true,
  };
}

const DB_NAME = process.env.DB_NAME || 'destinataste_db';

export const INITIAL_CATEGORIES = [
  { slug: 'alam', name: 'Wisata Alam', icon: '🌲', sub: 'Guci, Curug & Danau', type: 'Wisata' },
  { slug: 'bahari', name: 'Wisata Bahari', icon: '🌊', sub: 'Pantai & Pesisir', type: 'Wisata' },
  { slug: 'kuliner', name: 'Kuliner Tradisional', icon: '🍲', sub: 'Sate, Sauto & Glabed', type: 'Kuliner' },
  { slug: 'sejarah', name: 'Wisata Sejarah', icon: '🏛️', sub: 'Situs & Museum', type: 'Wisata' },
  { slug: 'hiburan', name: 'Taman & Hiburan', icon: '🎡', sub: 'Wahana & Rekreasi', type: 'Wisata' },
  { slug: 'oleholeh', name: 'Oleh-Oleh Khas', icon: '🫖', sub: 'Tahu Aci & Latopia', type: 'Kuliner' },
  { slug: 'cafe', name: 'Cafe & Resto', icon: '☕', sub: 'Tempat Santai', type: 'Kuliner' },
];

export const INITIAL_DESTINATIONS = [
  // --- 1. WISATA ALAM & BAHARI & SEJARAH ---
  {
    id: 1,
    title: 'Pemandian Air Panas Guci',
    type: 'Wisata',
    category: 'Wisata Alam',
    rating: 4.8,
    reviews_count: 1420,
    price: 'Rp 15.000 (Weekday) / Rp 20.000 (Weekend) • Spot Kolam Rp 15.000 - Rp 35.000',
    location: 'Desa Guci, Kec. Bumijawa, Kab. Tegal',
    open_hours: "Senin - Jumat: 07.00 - 20.00 WIB\nSabtu - Minggu & Hari Libur: 07.00 - 20.00 WIB\n(Kawasan wisata & beberapa kolam resor buka lebih malam)",
    latitude: -7.1975000,
    longitude: 109.1642000,
    image: 'https://commons.wikimedia.org/wiki/Special:FilePath/Tegal_Guci_OW.jpg?width=1200',
    description: 'Pemandian mata air panas alami dengan udara sejuk pegunungan di lereng Gunung Slamet pada ketinggian 1.050 mdpl. Air panas alami yang jernih dipercaya berkhasiat untuk relaksasi dan kesehatan kulit.',
    facilities: JSON.stringify(['Kolam Rendam Hangat Alami', 'Area Parkir Luas', 'Penginapan & Villa', 'Warung Makan Khas', 'Pancuran 13 & Pancuran 7']),
    is_featured: 1,
  },
  {
    id: 2,
    title: 'Pantai Alam Indah (PAI)',
    type: 'Wisata',
    category: 'Wisata Bahari',
    rating: 4.6,
    reviews_count: 980,
    price: 'Rp 4.000 - Rp 10.000 / orang (Parkir Motor Rp 2.000 - Rp 3.000, Mobil Rp 5.000)',
    location: 'Mintaragen, Kec. Tegal Timur, Kota Tegal',
    open_hours: "Senin - Minggu: 05.30 - 21.00 WIB (Loket & wahana)\nArea Pantai: Terbuka 24 Jam",
    latitude: -6.8476370,
    longitude: 109.1418730,
    image: 'https://commons.wikimedia.org/wiki/Special:FilePath/Monumen_Bahari_Tegal.jpg?width=1200',
    description: 'Pantai pesisir utara dengan pemandangan ombak tenang dan hutan mangrove, jembatan kayu estetik, serta Monumen Bahari yang edukatif untuk wisata keluarga.',
    facilities: JSON.stringify(['Monumen Bahari', 'Taman Bermain Anak', 'Spot Foto Sunset', 'Gazebo Santai', 'Warung Kuliner Seafood']),
    is_featured: 1,
  },
  {
    id: 6,
    title: 'Waduk Cacaban',
    type: 'Wisata',
    category: 'Wisata Alam',
    rating: 4.5,
    reviews_count: 510,
    price: 'Rp 4.000 - Rp 10.000 / orang (Perahu Wisata ± Rp 15.000 / orang)',
    location: 'Desa Penujah, Kec. Kedungbanteng, Kab. Tegal',
    open_hours: "Senin - Jumat: 06.00 - 18.00 WIB\nSabtu - Minggu & Hari Libur: 06.00 - 18.00 WIB\n(Area pujasera tepi waduk buka hingga ± 21.00 WIB)",
    latitude: -7.0064500,
    longitude: 109.1861890,
    image: 'https://commons.wikimedia.org/wiki/Special:FilePath/Panoramio-Waduk-cacaban.jpg?width=1200',
    description: 'Pemandangan danau buatan dengan latar bukit hijau asri, perahu wisata keliling pulau-pulau kecil, spot memancing, dan gardu pandang modern instagramable.',
    facilities: JSON.stringify(['Sewa Perahu Wisata', 'Gardu Pandang', 'Warung Ikan Bakar', 'Taman Bermain', 'Spot Mancing']),
    is_featured: 0,
  },
  {
    id: 8,
    title: 'Curug Cantel Bumijawa',
    type: 'Wisata',
    category: 'Wisata Alam',
    rating: 4.7,
    reviews_count: 430,
    price: 'Rp 5.000 - Rp 10.000 / orang (Parkir ± Rp 5.000)',
    location: 'Desa Sigedong, Kec. Bumijawa, Kab. Tegal',
    open_hours: "Senin - Jumat: 08.00 - 17.00 WIB\nSabtu - Minggu: 07.30 - 17.00 WIB",
    latitude: -7.2262190,
    longitude: 109.1291280,
    image: 'https://commons.wikimedia.org/wiki/Special:FilePath/Curug_Cipendok_Waterfall.jpg?width=1200',
    description: 'Air terjun alami tersembunyi dengan ketinggian sekitar 60 meter, dikelilingi tebing hijau rimbun dan gemericik air jernih pegunungan yang sangat dingin dan menyegarkan.',
    facilities: JSON.stringify(['Jalur Tracking Alami', 'Spot Foto Selfie', 'Toilet & Mushola', 'Warung Kopi Hangat']),
    is_featured: 0,
  },
  {
    id: 9,
    title: 'Museum Purbakala Semedo',
    type: 'Wisata',
    category: 'Wisata Sejarah',
    rating: 4.8,
    reviews_count: 540,
    price: 'Anak Rp 3.000 • Dewasa Rp 8.000 • WNA Rp 20.000 (Non-tunai)',
    location: 'Desa Semedo, Kec. Kedungbanteng, Kab. Tegal',
    open_hours: "Senin: Tutup\nSelasa - Minggu: 08.00 - 15.30 WIB\nHari Libur Nasional: Tutup",
    latitude: -6.9605000,
    longitude: 109.2911000,
    image: 'https://commons.wikimedia.org/wiki/Special:FilePath/Museum_semedo.png?width=1200',
    description: 'Museum cagar budaya purbakala kelas dunia yang memamerkan fosil manusia purba Homo erectus Semedo, gajah purba Stegodon, kudanil purba, dan koleksi kapak batu berumur lebih dari 1,5 juta tahun.',
    facilities: JSON.stringify(['Ruang Diorama Interaktif', 'Bioskop Mini Edukasi', 'Area Parkir Luas', 'Mushola & Toilet', 'Pemandu Khusus']),
    is_featured: 0,
  },
  {
    id: 10,
    title: 'Pantai Muarareja Indah',
    type: 'Wisata',
    category: 'Wisata Bahari',
    rating: 4.6,
    reviews_count: 820,
    price: 'Rp 5.000 - Rp 6.000 / orang (Parkir Motor Rp 2.000 - Rp 3.000, Mobil Rp 10.000)',
    location: 'Kel. Muarareja, Kec. Tegal Barat, Kota Tegal',
    open_hours: "Senin - Minggu: 06.00 - 17.00 WIB (Loket utama)\n(Warung pesisir tetap buka hingga menjelang petang)",
    latitude: -6.8493000,
    longitude: 109.1128000,
    image: 'https://commons.wikimedia.org/wiki/Special:FilePath/Monumen_Bahari.JPG?width=1200',
    description: 'Pantai asri berpasir hitam halus dengan deretan pohon cemara laut rindang dan hutan mangrove. Sentra kuliner olahan ikan bakar pesisir serta spot menikmati sunset mempesona.',
    facilities: JSON.stringify(['Gazebo Tepi Pantai', 'Sentra Ikan Bakar Pesisir', 'Dermaga Kayu Estetik', 'Perahu Wisata Nelayan']),
    is_featured: 0,
  },
  {
    id: 11,
    title: 'Alun-Alun Kota Tegal',
    type: 'Wisata',
    category: 'Wisata Sejarah',
    rating: 4.8,
    reviews_count: 1650,
    price: 'Gratis / Bebas Biaya (Parkir standar kota)',
    location: 'Jl. Pancasila, Mangkukusuman, Kec. Tegal Timur, Kota Tegal',
    open_hours: "Senin - Minggu: Buka 24 Jam\nKuliner Malam & Air Mancur: 17.00 - 23.00 WIB",
    latitude: -6.8694000,
    longitude: 109.1402000,
    image: 'https://commons.wikimedia.org/wiki/Special:FilePath/Masjid_Agung_Tegal_-_panoramio.jpg?width=1200',
    description: 'Landmark jantung kota Tegal dengan hamparan rumput sintetis, atraksi air mancur menari, megahnya Masjid Agung Kota Tegal, dan Menara Air Kolonial (Waterleiding) peninggalan Belanda tahun 1931.',
    facilities: JSON.stringify(['Rumput Sintetis Luas', 'Air Mancur Menari', 'Masjid Agung Kota Tegal', 'Pusat Wisata Kuliner Malam']),
    is_featured: 1,
  },
  {
    id: 12,
    title: 'Curug Putri Bumijawa',
    type: 'Wisata',
    category: 'Wisata Alam',
    rating: 4.7,
    reviews_count: 390,
    price: 'Rp 3.000 - Rp 5.000 / orang (Belum termasuk parkir)',
    location: 'Dukuh Benda, Desa Benda, Kec. Bumijawa, Kab. Tegal',
    open_hours: "Senin - Minggu: 07.30 - 16.30 WIB",
    latitude: -7.2115,
    longitude: 109.1550,
    image: 'https://commons.wikimedia.org/wiki/Special:FilePath/Curug_Sikarim,_Wonosobo,_Jawa_Tengah,_Indonesia.jpg?width=1200',
    description: 'Air terjun alami setinggi 35 meter dengan formasi tebing batu andesit bertingkat eksotis. Berhawa sejuk lereng Gunung Slamet dengan kolam air bening alami untuk berendam.',
    facilities: JSON.stringify(['Jalur Tracking Bambu', 'Kolam Renang Alami', 'Warung Mendoan Panas', 'Spot Foto Estetik']),
    is_featured: 0,
  },
  {
    id: 13,
    title: 'Danau Beko Margasari',
    type: 'Wisata',
    category: 'Wisata Alam',
    rating: 4.5,
    reviews_count: 670,
    price: 'Rp 5.000 - Rp 10.000 / orang (Parkir Motor Rp 2.000, Mobil Rp 5.000)',
    location: 'Desa Jatilaba, Kec. Margasari, Kab. Tegal',
    open_hours: "Senin - Minggu: 06.00 - 18.00 WIB",
    latitude: -7.0582140,
    longitude: 109.0228350,
    image: 'https://commons.wikimedia.org/wiki/Special:FilePath/Panoramio-Waduk-cacaban.jpg?width=1200',
    description: 'Danau alami berwarna hijau toska eksotis di tengah perbukitan karst kapur putih kapur. Destinasi favorit bagi pecinta fotografi lansekap dan petualangan alam terbuka.',
    facilities: JSON.stringify(['Spot Foto Tebing Karst', 'Area Parkir', 'Warung Kelapa Muda Segar']),
    is_featured: 0,
  },
  {
    id: 15,
    title: 'Wana Wisata Prabalintang Danasari',
    type: 'Wisata',
    category: 'Wisata Alam',
    rating: 4.7,
    reviews_count: 760,
    price: 'Rp 7.500 (Weekday) / Rp 10.000 (Weekend) • Parkir Rp 2.000 - Rp 5.000',
    location: 'Desa Danasari, Kec. Bojong, Kab. Tegal',
    open_hours: "Senin - Minggu: 07.00 - 17.00 WIB",
    latitude: -7.1385946,
    longitude: 109.1613365,
    image: 'https://commons.wikimedia.org/wiki/Special:FilePath/Pine_forest_morning_view_at_guci_forest_park_and_natural_hot_spring.jpg?width=1200',
    description: 'Hutan pinus rindang nan sejuk dengan jembatan gantung kanopi pepohonan, hammock bertingkat warna-warni, ayunan langit, dan area perkemahan (camping ground) di dataran tinggi.',
    facilities: JSON.stringify(['Jembatan Gantung Pinus', 'Camping Ground', 'Wahana Flying Fox', 'Penyewaan Hammock', 'Warung Kopi & Makanan']),
    is_featured: 0,
  },

  // --- 2. KULINER KHAS TEGAL (YANG TERVERIFIKASI DI GOOGLE MAPS) ---
  {
    id: 5,
    title: 'Kupat Glabed Ibu Wartini',
    type: 'Kuliner',
    category: 'Kuliner Tradisional',
    rating: 4.7,
    reviews_count: 620,
    price: 'Rp 9.000 - Rp 22.000 / porsi (tergantung tambahan sate)',
    location: 'Jl. Ayam No.1, Randugunting, Kec. Tegal Selatan, Kota Tegal',
    open_hours: "Senin - Minggu: 16.00 - 22.30 WIB",
    latitude: -6.8742,
    longitude: 109.1355,
    image: 'https://commons.wikimedia.org/wiki/Special:FilePath/Ketupat2.jpg?width=1200',
    description: 'Kupat berkuah kental kuning gurih ("glabed-glabed") dengan taburan kerupuk mi kenyol, disajikan lengkap dengan sate kerang manis pedas atau sate kikil khas.',
    facilities: JSON.stringify(['Meja Lesehan', 'Sate Kerang & Sate Kikil', 'Kerupuk Mi']),
    is_featured: 1,
  },
  {
    id: 16,
    title: 'Sauto Tegal Tauco Sedap Malam',
    type: 'Kuliner',
    category: 'Kuliner Tradisional',
    rating: 4.9,
    reviews_count: 3100,
    price: 'Rp 17.000 - Rp 30.000 / porsi (tergantung pilihan daging/babat/ayam)',
    location: 'Jl. Raya Talang No.320, Talang, Kab. Tegal',
    open_hours: "Senin - Minggu: 08.30 - 22.00 WIB\nHari Libur / Tanggal Merah: Tetap Buka",
    latitude: -6.9150,
    longitude: 109.1320,
    image: 'https://commons.wikimedia.org/wiki/Special:FilePath/Sauto_di_Tegal.jpg?width=1200',
    description: 'Soto khas Tegal ("Sauto") dengan bumbu tauco manis asam gurih aromatik, potongan daging sapi empuk, babat goreng kering kriuk, tauge segar, dan taburan kerupuk mi kuning.',
    facilities: JSON.stringify(['Pilihan Daging / Babat / Ayam', 'Kerupuk Antor & Usus Krispi', 'Ruang Makan Bersih', 'Area Parkir Luas']),
    is_featured: 1,
  },
  {
    id: 18,
    title: "Warung Makan Pi'an (Nasi Lengko)",
    type: 'Kuliner',
    category: 'Kuliner Tradisional',
    rating: 4.9,
    reviews_count: 2850,
    price: 'Nasi Lengko Rp 12.000 - Rp 15.000 • Menu Sate/Gulai Rp 25.000+',
    location: 'Jl. Kolonel Sudiarto, Panggung, Kec. Tegal Timur, Kota Tegal',
    open_hours: "Senin - Minggu: 06.00 - 16.00 WIB",
    latitude: -6.8665000,
    longitude: 109.1422000,
    image: 'https://commons.wikimedia.org/wiki/Special:FilePath/Sega_Lengko.jpg?width=1200',
    description: 'Kuliner legendaris Tegal sejak 1926. Nasi hangat beralas daun pisang dengan irisan tahu tempe goreng renyah, tauge rebus, timun, daun kucai segar, dan siraman bumbu kacang pekat harum.',
    facilities: JSON.stringify(['Sate Kambing Pendamping', 'Tahu Pletok Renyah', 'Nuansa Kedai Tempo Dulu', 'Dekat Stasiun Kereta Api']),
    is_featured: 1,
  },
  {
    id: 22,
    title: 'Es Lontrong Slawi',
    type: 'Kuliner',
    category: 'Kuliner Tradisional',
    rating: 4.9,
    reviews_count: 1530,
    price: 'Rp 5.000 - Rp 9.000 / porsi (Tambahan roti ± Rp 2.000)',
    location: 'Jl. Letjen Suprapto No.26, Slawi Wetan, Kec. Slawi, Kab. Tegal',
    open_hours: "Senin - Minggu: 08.00 - 16.30 WIB\n(Tutup pada hari besar keagamaan tertentu)",
    latitude: -6.9873000,
    longitude: 109.1440000,
    image: 'https://commons.wikimedia.org/wiki/Special:FilePath/Es_Cincau.JPG?width=1200',
    description: 'Minuman es legendaris di gang sempit (lontrong) kota Slawi sejak 1970-an. Berisi cincau hijau alami kenyal, bubur kacang hijau empuk, santan gurih, es serut, dan sirup merah gula asli.',
    facilities: JSON.stringify(['Resep Warisan Sejak 1970-an', 'Es Serut Dingin Segar', 'Camilan Gorengan & Kerupuk']),
    is_featured: 0,
  },
];

export async function initializeDatabase(forceRefresh = false) {
  let connection;
  try {
    console.log('🔄 Menghubungkan ke MySQL Server...');
    connection = await mysql.createConnection(DB_CONFIG);

    console.log(`📦 Memastikan database "${DB_NAME}" siap...`);
    await connection.query(`CREATE DATABASE IF NOT EXISTS \`${DB_NAME}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`);
    await connection.query(`USE \`${DB_NAME}\`;`);

    // 1. TABEL USERS
    console.log('📋 Menyiapkan tabel `users`...');
    await connection.query(`
      CREATE TABLE IF NOT EXISTS \`users\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`name\` VARCHAR(100) NOT NULL,
        \`email\` VARCHAR(100) NOT NULL UNIQUE,
        \`password\` VARCHAR(255) NOT NULL,
        \`role\` ENUM('pengguna', 'admin') NOT NULL DEFAULT 'pengguna',
        \`avatar\` TEXT DEFAULT NULL,
        \`created_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // 2. TABEL CATEGORIES
    console.log('📋 Menyiapkan tabel `categories`...');
    await connection.query(`
      CREATE TABLE IF NOT EXISTS \`categories\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`slug\` VARCHAR(50) NOT NULL UNIQUE,
        \`name\` VARCHAR(100) NOT NULL,
        \`icon\` VARCHAR(20) NOT NULL,
        \`sub\` VARCHAR(100) NOT NULL,
        \`type\` ENUM('Wisata', 'Kuliner') NOT NULL,
        \`created_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // 3. TABEL DESTINATIONS (Dengan koordinat latitude & longitude untuk peta)
    console.log('📋 Menyiapkan tabel `destinations`...');
    await connection.query(`
      CREATE TABLE IF NOT EXISTS \`destinations\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`title\` VARCHAR(255) NOT NULL,
        \`type\` ENUM('Wisata', 'Kuliner') NOT NULL,
        \`category\` VARCHAR(100) NOT NULL,
        \`rating\` DECIMAL(2,1) NOT NULL DEFAULT 4.5,
        \`reviews_count\` INT NOT NULL DEFAULT 0,
        \`price\` VARCHAR(255) NOT NULL,
        \`location\` VARCHAR(255) NOT NULL,
        \`open_hours\` TEXT DEFAULT NULL,
        \`latitude\` DECIMAL(10, 7) DEFAULT NULL,
        \`longitude\` DECIMAL(10, 7) DEFAULT NULL,
        \`image\` TEXT NOT NULL,
        \`description\` TEXT NOT NULL,
        \`facilities\` JSON DEFAULT NULL,
        \`is_featured\` BOOLEAN NOT NULL DEFAULT 0,
        \`created_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // Pastikan kolom latitude, longitude, price, dan open_hours sesuai ukuran terbaru
    try {
      await connection.query('ALTER TABLE `destinations` ADD COLUMN `latitude` DECIMAL(10, 7) DEFAULT NULL AFTER `open_hours`');
    } catch (_) { }
    try {
      await connection.query('ALTER TABLE `destinations` ADD COLUMN `longitude` DECIMAL(10, 7) DEFAULT NULL AFTER `latitude`');
    } catch (_) { }
    try {
      await connection.query('ALTER TABLE `destinations` MODIFY COLUMN `price` VARCHAR(255) NOT NULL');
    } catch (_) { }
    try {
      await connection.query('ALTER TABLE `destinations` MODIFY COLUMN `open_hours` TEXT DEFAULT NULL');
    } catch (_) { }

    // 4. TABEL REVIEWS (Dengan photo_url)
    console.log('📋 Menyiapkan tabel `reviews`...');
    await connection.query(`
      CREATE TABLE IF NOT EXISTS \`reviews\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`destination_id\` INT NOT NULL,
        \`user_id\` INT NOT NULL,
        \`rating\` INT NOT NULL,
        \`comment\` TEXT NOT NULL,
        \`photo_url\` TEXT DEFAULT NULL,
        \`created_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT \`fk_reviews_destination\` FOREIGN KEY (\`destination_id\`) REFERENCES \`destinations\`(\`id\`) ON DELETE CASCADE,
        CONSTRAINT \`fk_reviews_user\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\`(\`id\`) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    try {
      await connection.query('ALTER TABLE `reviews` ADD COLUMN `photo_url` TEXT DEFAULT NULL AFTER `comment`');
    } catch (_) { }

    // 5. TABEL FAVORITES (Fitur Wishlist Pengguna)
    console.log('📋 Menyiapkan tabel `favorites`...');
    await connection.query(`
      CREATE TABLE IF NOT EXISTS \`favorites\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`user_id\` INT NOT NULL,
        \`destination_id\` INT NOT NULL,
        \`created_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY \`uq_user_destination\` (\`user_id\`, \`destination_id\`),
        CONSTRAINT \`fk_favorites_user\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\`(\`id\`) ON DELETE CASCADE,
        CONSTRAINT \`fk_favorites_destination\` FOREIGN KEY (\`destination_id\`) REFERENCES \`destinations\`(\`id\`) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // SEED DEFAULT USERS (Admin & Pengguna)
    console.log('🌱 Menyinkronkan data akun default...');
    const hashedAdminPassword = await bcrypt.hash('admin123', 10);
    const hashedUserPassword = await bcrypt.hash('user123', 10);

    // Akun Admin
    await connection.query(`
      INSERT INTO \`users\` (\`name\`, \`email\`, \`password\`, \`role\`, \`avatar\`) 
      VALUES (?, ?, ?, 'admin', ?)
      ON DUPLICATE KEY UPDATE \`name\` = VALUES(\`name\`), \`role\` = 'admin'
    `, ['Admin DestinaTaste', 'admin@destinataste.com', hashedAdminPassword, 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80']);

    // Akun Pengguna 1
    await connection.query(`
      INSERT INTO \`users\` (\`name\`, \`email\`, \`password\`, \`role\`, \`avatar\`) 
      VALUES (?, ?, ?, 'pengguna', ?)
      ON DUPLICATE KEY UPDATE \`name\` = VALUES(\`name\`), \`role\` = 'pengguna'
    `, ['Budi Santoso', 'budi@gmail.com', hashedUserPassword, 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80']);

    // Akun Pengguna 2
    await connection.query(`
      INSERT INTO \`users\` (\`name\`, \`email\`, \`password\`, \`role\`, \`avatar\`) 
      VALUES (?, ?, ?, 'pengguna', ?)
      ON DUPLICATE KEY UPDATE \`name\` = VALUES(\`name\`), \`role\` = 'pengguna'
    `, ['Siti Rahma', 'siti@gmail.com', hashedUserPassword, 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=200&q=80']);

    // SEED CATEGORIES
    console.log('🌱 Menyinkronkan data kategori...');
    for (const cat of INITIAL_CATEGORIES) {
      await connection.query(
        `INSERT INTO \`categories\` (\`slug\`, \`name\`, \`icon\`, \`sub\`, \`type\`) 
         VALUES (?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE \`name\` = VALUES(\`name\`), \`icon\` = VALUES(\`icon\`), \`sub\` = VALUES(\`sub\`), \`type\` = VALUES(\`type\`)`,
        [cat.slug, cat.name, cat.icon, cat.sub, cat.type]
      );
    }

    // HAPUS DESTINASI GENERIK / TIDAK TERVERIFIKASI / DIHAPUS PENGGUNA
    await connection.query(
      'DELETE FROM `destinations` WHERE `id` IN (3, 4, 7, 14, 17, 19, 20, 21, 23, 24)'
    );

    // SEED DESTINATIONS (Termasuk latitude & longitude terverifikasi)
    console.log('🌱 Menyinkronkan data 14 destinasi wisata & kuliner terverifikasi Tegal...');
    for (const dest of INITIAL_DESTINATIONS) {
      await connection.query(
        `INSERT INTO \`destinations\` 
          (\`id\`, \`title\`, \`type\`, \`category\`, \`rating\`, \`reviews_count\`, \`price\`, \`location\`, \`open_hours\`, \`latitude\`, \`longitude\`, \`image\`, \`description\`, \`facilities\`, \`is_featured\`) 
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE 
          \`title\` = VALUES(\`title\`),
          \`type\` = VALUES(\`type\`),
          \`category\` = VALUES(\`category\`),
          \`rating\` = VALUES(\`rating\`),
          \`reviews_count\` = VALUES(\`reviews_count\`),
          \`price\` = VALUES(\`price\`),
          \`location\` = VALUES(\`location\`),
          \`open_hours\` = VALUES(\`open_hours\`),
          \`latitude\` = VALUES(\`latitude\`),
          \`longitude\` = VALUES(\`longitude\`),
          \`image\` = VALUES(\`image\`),
          \`description\` = VALUES(\`description\`),
          \`facilities\` = VALUES(\`facilities\`),
          \`is_featured\` = VALUES(\`is_featured\`)`,
        [
          dest.id,
          dest.title,
          dest.type,
          dest.category,
          dest.rating,
          dest.reviews_count,
          dest.price,
          dest.location,
          dest.open_hours,
          dest.latitude,
          dest.longitude,
          dest.image,
          dest.description,
          dest.facilities,
          dest.is_featured,
        ]
      );
    }

    // SEED SAMPLE REVIEWS DENGAN FOTO
    const [existingReviews] = await connection.query('SELECT COUNT(*) as count FROM `reviews`');
    if (existingReviews[0].count === 0) {
      console.log('🌱 Melakukan seeding ulasan awal dari pengguna...');
      const [users] = await connection.query('SELECT id, email FROM users');
      const budi = users.find(u => u.email === 'budi@gmail.com');
      const siti = users.find(u => u.email === 'siti@gmail.com');

      if (budi && siti) {
        const sampleReviews = [
          { destId: 1, userId: budi.id, rating: 5, comment: 'Air panasnya alami banget dan udara lereng Gunung Slamet sejuk menyegarkan. Wajib ke Pancuran 13!', photoUrl: 'https://commons.wikimedia.org/wiki/Special:FilePath/Tegal_Guci_OW.jpg?width=600' },
          { destId: 1, userId: siti.id, rating: 5, comment: 'Sangat cocok untuk liburan keluarga, pemandian air hangatnya bikin rileks pegal-pegal langsung hilang.', photoUrl: null },
          { destId: 2, userId: budi.id, rating: 5, comment: 'Pantai Alam Indah cocok banget buat menikmati angin laut dan melihat Monumen Bahari bersama keluarga.', photoUrl: 'https://commons.wikimedia.org/wiki/Special:FilePath/Monumen_Bahari_Tegal.jpg?width=600' },
          { destId: 18, userId: siti.id, rating: 5, comment: 'Nasi Lengko Pi\'an rasanya legendaris banget sejak 1926, bumbu kacangnya gurih dan lokasinya dekat Stasiun Tegal.', photoUrl: 'https://commons.wikimedia.org/wiki/Special:FilePath/Sega_Lengko.jpg?width=600' },
          { destId: 16, userId: budi.id, rating: 5, comment: 'Sauto Tegal dengan tauco sedap malam ini cita rasanya otentik. Babat gorengnya garing dan gurih pol!', photoUrl: null },
        ];

        for (const rev of sampleReviews) {
          await connection.query(
            'INSERT INTO `reviews` (`destination_id`, `user_id`, `rating`, `comment`, `photo_url`) VALUES (?, ?, ?, ?, ?)',
            [rev.destId, rev.userId, rev.rating, rev.comment, rev.photoUrl]
          );
        }
      }
    }

    // SEED SAMPLE FAVORITES UNTUK BUDI
    const [existingFavs] = await connection.query('SELECT COUNT(*) as count FROM `favorites`');
    if (existingFavs[0].count === 0) {
      const [users] = await connection.query('SELECT id, email FROM users');
      const budi = users.find(u => u.email === 'budi@gmail.com');
      if (budi) {
        await connection.query('INSERT IGNORE INTO `favorites` (`user_id`, `destination_id`) VALUES (?, 1), (?, 2), (?, 18)', [budi.id, budi.id, budi.id]);
      }
    }

    console.log('🎉 Database DestinaTaste siap dengan seluruh fitur lanjutan!');
  } catch (error) {
    console.error('❌ Gagal menginisialisasi database:', error);
    throw error;
  } finally {
    if (connection) await connection.end();
  }
}

// Jalankan jika dipanggil dari terminal
if (process.argv[1]?.endsWith('initDb.js')) {
  initializeDatabase(true)
    .then(() => process.exit(0))
    .catch(() => process.exit(1));
}
