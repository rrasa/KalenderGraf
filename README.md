# KalenderGraf

**Final Project Mata Kuliah Matematika Diskrit** · [Buka aplikasi](https://jadwalgraf-its.vercel.app/)

Seorang mahasiswa punya waktu 30 menit setelah kelas daring di kos. Bisakah ia mengantar dokumen ke kafe sebelum deadline? KalenderGraf memeriksa jadwal **dan** perjalanan. Pada data contoh, rute tercepat memerlukan 35 menit. Bahkan sebelum durasi tugas dihitung, celah tersebut sudah terlalu pendek.

KalenderGraf mempertahankan jam kuliah, kerja, makan, dan tidur, lalu mencari blok utuh untuk kegiatan fleksibel. Setiap hasil bisa ditelusuri melalui agenda, alasan penolakan, dan graf konflik. Aplikasi menggunakan HTML, CSS, dan JavaScript yang berjalan langsung di browser.

## Coba saat presentasi

1. Pilih **Buka kalender demo mahasiswa**. Buka agenda Senin untuk melihat **Matematika Diskrit** berlabel *Wajib · jam tetap* dan **Latihan presentasi** berlabel *Fleksibel · otomatis*.
2. Buka **Lihat graf**. Pilih Senin, periksa kandidat **Kuis sebelum kelas**, lalu cocokkan konfliknya dengan tabel derajat dan jumlah sisi.
3. Keluar, lalu pilih **Masuk admin demo → Pusat konflik**. Pada **Antar dokumen ke kafe**, tekan **Coba perubahan** dan ubah deadline menjadi Senin pukul 21.00. Bandingkan hasil sebelum dan sesudah. Simulasi memakai salinan jadwal.
4. Buka **Laporan mingguan** untuk mencetak hasil penjadwalan dan graf per hari atau menyimpannya sebagai PDF.

## Menjalankan

Dari folder yang memuat README ini, jalankan `python -m http.server 4183 --bind 127.0.0.1 --directory public`, lalu buka http://127.0.0.1:4183. Gunakan localhost atau HTTPS agar Web Crypto tersedia. Untuk hosting Vercel gunakan folder ini sebagai root, preset Other, tanpa build command, dan output directory `public`.

Untuk membuat kalender sendiri, daftar dengan username dan password pilihanmu. Ikuti tiga langkah pengaturan atau tekan **Muat contoh**. Pilihan ini mengganti data akun aktif setelah konfirmasi. Pengaturan yang belum selesai akan dibuka kembali pada tahap terakhir. Akun yang sudah selesai langsung membuka kalender.

## Struktur file

| Berkas | Isi |
|---|---|
| public/index.html | Kerangka halaman dan dialog |
| public/style.css | Desain responsif, warna kategori, kalender, graf |
| public/model.js | Model waktu, graf, penjadwal dan data uji |
| public/app.js | Akun, validasi JSON, onboarding, formulir, kalender dan visualisasi |
| public/admin-tools.js | Filter konflik, simulasi perubahan, dan laporan mingguan siap cetak |
| vercel.json | Konfigurasi hosting statis |

## Penyimpanan akun

Setiap username mempunyai kunci localStorage tersendiri dengan prefiks `kalendergraf.account.`. Di dalamnya terdapat salt acak, hash SHA-256 dari salt dan password (Web Crypto), serta JSON profil, kategori, lokasi, ruas, kewajiban, dan tugas fleksibel. sessionStorage hanya menyimpan nama akun yang sedang dibuka di tab. Tombol Keluar mengakhiri sesi tab. Ekspor hanya berisi data perencanaan. Impor memvalidasi format, nilai, referensi lokasi, dan ID sebelum mengganti data akun aktif. Ini simulasi akun lokal pada browser dan origin yang sama, bukan layanan autentikasi lintas perangkat.

## Pemetaan fitur ke materi

| Fitur | Konsep dan implementasi |
|---|---|
| Lokasi dan ruas langsung | Graf tak-berarah berbobot. Satu input A–B mengisi dua arah dengan bobot menit yang sama. |
| Tabel tempuh dan rute | Floyd–Warshall menghitung jarak semua pasangan. Matriks simpul berikutnya merekonstruksi jalur terpilih. ∞ menunjukkan tujuan tidak tercapai. |
| Graf konflik | Dua kegiatan pada hari yang sama bertetangga jika intervalnya tumpang tindih atau jedanya kurang dari kebutuhan perjalanan dan transisi. Batas interval akhir bersifat eksklusif. |
| Penempatan blok | Adaptasi greedy dari ide pewarnaan Welsh–Powell. Urutan mengikuti prioritas, deadline, lalu jumlah posisi yang layak terhadap kegiatan terkunci. Posisi awal adalah warna waktu; blok panjang menggunakan seluruh slot berurutan. Urutan ini sengaja mengikuti spesifikasi tugas, bukan urutan derajat pada Welsh–Powell klasik. |
| Waktu harapan | Setiap langkah 30 menit di dalam blok harus tercakup oleh gabungan periode pilihan. Penjadwal mencoba posisi yang sesuai lebih dahulu, kemudian alternatif secara kronologis. Keputusan yang sudah dibuat tidak ditarik kembali. |
| Derajat dan Lemma Jabat Tangan | Setiap konflik dihitung satu kali. Kedua derajat ditambah satu, lalu ditampilkan Σdeg(v) = 2 kali jumlah sisi. |
| Peringatan nonstop | Durasi kegiatan yang berakhir tepat saat kegiatan berikutnya dimulai dijumlahkan. Jeda, tidur, atau makan memutus rangkaian. Pelanggaran hanya menghasilkan peringatan. |

Hanya Floyd–Warshall yang diperlukan untuk jalur terpendek karena aplikasi menampilkan semua pasangan. Greedy tidak menjamin semua tugas yang mungkin secara global akan berhasil ditempatkan.

## Ketentuan waktu

- Satu simulasi mencakup Senin–Minggu. Tugas fleksibel terikat pada minggu tempat ia ditambahkan dan tidak diulang ketika pindah minggu. Kegiatan wajib dapat berulang mingguan atau berlaku pada satu tanggal.
- Batas bangun, tidur, serta makan harian memakai kelipatan 30 menit. Makan dan tidur dibuat otomatis setiap hari dan tetap terkunci. Tidur tampak sebagai interval sebelum bangun dan setelah jam tidur. Model menggunakan hari lokal, dengan jam bangun lebih awal daripada jam tidur.
- Kegiatan wajib mempertahankan jam mulai. Durasi untuk pemakaian slot dibulatkan ke atas. Durasi fleksibel wajib kelipatan 30 menit dan selalu satu blok utuh.
- Kebutuhan jeda adalah 30 × ceil((jarak terpendek + transisi) / 30). Kalender menggambar jeda yang diperlukan di ujung celah sebelum kegiatan berikutnya. Lokasi yang tidak terhubung tidak dianggap berjarak nol.
- Pemeriksaan wajib mencakup minggu tampilan dan minggu setiap kegiatan bertanggal. Selama ada bentrok, pengguna harus mengubah atau menghapus detailnya untuk menyelesaikan pengaturan.
- Penolakan menyebut penghalang yang ditemukan selama percobaan. Graf per hari menyertakan kegiatan terpasang serta satu kandidat representatif untuk setiap penolakan yang punya kandidat. Di HP, Agenda harian menampilkan kartu terpisah untuk semua blok yang bertumpang tindih. Kandidat ditolak memiliki garis putus-putus serta keterangan penyebab. Ketuk kartu untuk melihat konflik pada waktunya. Di kisi mingguan, blok yang bertumpang tindih mendapat lajur terpisah. Kegiatan tanpa kandidat sebelum deadline tercantum pada daftar penolakan.

## Data uji

Pada contoh awal, tiga tugas fleksibel terpasang (dua sesuai harapan dan satu alternatif) dan dua ditolak. **Muat contoh** berisi 4 lokasi, 8 kegiatan wajib kuliah/kerja, dan 5 tugas fleksibel. Titik awalnya Senin pada minggu yang sedang dibuka.

| Kasus | Hasil yang diharapkan |
|---|---|
| Baca referensi | Terpasang sesuai waktu harapan |
| Susun laporan | Terpasang sesuai waktu harapan |
| Latihan presentasi | Alternatif Senin 12.30–14.00 karena waktu malam melewati deadline |
| Kuis sebelum kelas | Ditolak. Satu-satunya blok sebelum 08.00 bertabrakan dengan Kelas daring. |
| Antar dokumen ke kafe | Ditolak. Sesudah kelas pukul 08.00, celah sebelum deadline 08.30 tidak cukup untuk perjalanan dan pengerjaan. |
| Kos ke Kafe | Jalur Kos–Kampus–Kafe memerlukan 35 menit, lebih pendek daripada ruas langsung 50 menit. Kebutuhan slot perjalanan menjadi 60 menit. |

Untuk memeriksa konflik wajib, tambahkan kelas yang bertumpang tindih dengan Kelas daring pada Senin. Untuk memeriksa graf lokasi terputus, tambahkan lokasi tanpa ruas lalu tekan **Hitung tabel tempuh**.


Di tab Lihat graf, cari kegiatan berdasarkan nama atau aktifkan Hanya yang berkonflik. Buka kartu untuk membaca seluruh tetangga, jam, lokasi, dan penyebab setiap sisi. Diagram, tabel derajat, dan matriks lokasi dapat dibuka terpisah pada layar kecil.

## POV admin lokal

Pilih **Admin lokal** dari layar masuk. Pada penggunaan pertama, tetapkan password untuk username khusus `admin`. Jika akun itu sudah ada, gunakan password sebelumnya. Admin dapat meninjau daftar akun pada browser ini, memilih pengguna dan minggu, serta melihat jadwal, penolakan, dan peringatan secara hanya-baca. Contoh mahasiswa bisa dipratinjau tanpa mengubah akun. **Kalender saya** membuka kalender pribadi admin, dan **Menu akun → Panel admin** kembali ke dasbor.

Untuk presentasi, masuk lewat formulir biasa dengan username `admin@demo` dan password `GrafBiru2026!`. Akun demo langsung membuka panel admin dengan contoh mahasiswa dan hanya dapat meninjau data demo.
Pada halaman masuk, pilih **Buka kalender demo mahasiswa** atau gunakan `mahasiswa@demo` dan password `JadwalBiru2026!`. Kalender langsung menampilkan delapan kegiatan wajib dan lima tugas fleksibel. Perubahan tersimpan pada browser masing-masing. Di panel admin, buka **Pusat konflik** untuk menyaring penolakan dan mencoba perubahan deadline atau waktu tempuh pada salinan. **Laporan mingguan** dapat dicetak atau disimpan sebagai PDF.
