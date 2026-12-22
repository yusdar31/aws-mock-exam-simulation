# PRD: Pengalaman peserta SAA-C03 di AWS Exam Studio

Versi 1.1 | 22 Desember 2026 | Implementasi dan tes otomatis selesai. Rilis menunggu pemeriksaan manual.

Dokumen ini menjadi acuan perilaku produk dan pengujian saat implementasi. [Laporan audit](UI-UX-AUDIT-IMPLEMENTATION-PLAN.md) memuat pengukuran awal, indeks screenshot, dan batasan bukti. ID AUD merujuk ke laporan tersebut. Kriteria di bawah adalah target, bukan hasil pengujian.

## 1. Tujuan dan batas perubahan

Peserta baru harus bisa memilih SAA-C03 tanpa memulai latihan CLF-C02 secara tidak sengaja. Peserta yang kembali harus bisa melanjutkan sesi tanpa kehilangan waktu atau jawaban. Di layar kecil, peserta harus bisa membaca dan memilih opsi terakhir, termasuk pada soal dengan beberapa jawaban benar.

Fokus rilis: alur tamu, konfigurasi, simulasi, review, dan hasil. Pertahankan React, TypeScript, Vite, bank soal, blueprint, scoring, serta format data sesi. Migrasi framework, perubahan backend, prediksi kelulusan, dan redesign area pengajar di luar cakupan. Uji jalur kelas dan sertifikasi lain jika komponen bersama berubah.

## 2. Keputusan alur

| Kondisi saat masuk | Tindakan peserta | Perilaku yang diharapkan |
| --- | --- | --- |
| Tamu baru tanpa pilihan tersimpan | Coba 10 soal tanpa akun | Tampilkan pilihan sertifikasi lebih dulu. Setelah memilih SAA-C03, pertahankan preset latihan 10 soal. |
| Pengguna kembali tanpa sesi aktif | Periksa pilihan terakhir | Tampilkan nama dan kode yang masih valid, dengan aksi Ganti. Jika pilihan tidak tersedia, minta pilihan baru. |
| Ada sesi aktif | Lanjutkan sesi | Buka sesi lama dengan jawaban, flag, dan deadline semula. Jika waktu habis, gunakan proses expiry yang ada. |
| Ada sesi aktif | Buat sesi baru | Pertahankan perlindungan penggantian sesi. Batal di langkah mana pun tidak menghapus progres lama. |
| Latihan valid | Mulai latihan | Mulai langsung tanpa dialog simulasi. |
| Simulasi valid | Tinjau simulasi | Tampilkan ringkasan. Hanya konfirmasi final yang boleh membuat sesi dan memulai timer. |
| Bank tidak memenuhi syarat | Periksa alasan | Jelaskan penyebab dan pilihan yang tersedia. Jangan diam-diam mengganti sertifikasi atau mode. |

Contoh ringkasan sebelum mulai, dengan nilai dari konfigurasi aktual:

> **Mulai simulasi SAA-C03?**
>
> 65 soal dalam Bahasa Indonesia. Waktu pengerjaan 130 menit.
> Waktu tetap berjalan jika Anda keluar atau menutup halaman.
>
> Kembali | Mulai simulasi

## 3. Kebutuhan dan kriteria penerimaan

P1 wajib lulus sebelum rilis. P2 masuk paket utama kecuali ada keputusan penundaan tertulis. P3 dikerjakan jika hasil pengujian mendukung perubahan. Prioritas produk dapat berbeda dari tingkat risiko temuan audit.

| ID | Prioritas dan sumber | Kriteria yang dapat diuji |
| --- | --- | --- |
| FR-01 | P1, AUD-02 | Pada profil kosong, pemilih sertifikasi mendahului statistik. Tidak ada sesi yang dapat dimulai sebelum memilih. Pilihan SAA-C03 terlihat tanpa scroll di 375 x 667 pada ukuran teks normal. Uji juga shortcut latihan dan simulasi. |
| FR-02 | P3, AUD-07 | Satu aksi tamu utama. Login dan gabung kelas tetap bisa diakses. Preset 10 soal hanya berubah atas pilihan peserta atau jika peserta menyetujui alternatif yang tersedia. |
| FR-03 | P2, AUD-03 | Sertifikasi, mode, bahasa soal, parameter wajib dan tombol mulai dapat digunakan tanpa membuka statistik, rekomendasi, atau detail bank. Kesalahan jumlah dan kapasitas tetap terlihat di dekat kontrol terkait. |
| FR-04 | P1, AUD-04 | Desktop dan mobile menampilkan ringkasan yang sama. Batal atau Escape mengembalikan fokus tanpa membuat attempt. Klik ganda menghasilkan satu attempt. Jika validasi gagal saat konfirmasi, jangan mulai timer atau hapus sesi lama. |
| FR-05 | P1, AUD-01 | Setelah scroll maksimal, bagian bawah opsi terakhir berjarak minimal 16 CSS px dari navigasi. Jika opsi lebih tinggi dari area baca, seluruh teks tetap bisa dibaca bertahap. Tap pada label memilih jawaban tanpa memicu Berikutnya. |
| FR-06 | P1, regresi | Jawaban dan flag tetap ada setelah maju, kembali, memakai navigator dan reload. Navigator membedakan soal aktif, kosong, terjawab dan ditandai tanpa bergantung pada warna. Simulasi tidak membocorkan kunci. |
| FR-07 | P3, AUD-08 | Jika toolbar diringkas, peserta tetap dapat memilih teks, menyorot dan menghapus sorotan dengan keyboard maupun sentuhan. Membuka toolbar tidak mengubah jawaban. |
| FR-08 | P2, AUD-05 | Saat sync gagal dan soal lokal cukup, tampilkan jumlah aktual dan izinkan mulai. Jika kurang, tampilkan alasan serta tindakan pemulihan. Jangan menjanjikan versi terbaru tanpa metadata. |
| FR-09 | P2, AUD-06 | Setup dan hasil menyebut target latihan internal secara konsisten, membedakannya dari skor resmi AWS. Tampilkan akurasi dan rincian domain sesuai data percobaan, tanpa prediksi lulus. |
| FR-10 | P1, regresi | Review menampilkan jumlah terjawab dan kosong yang totalnya sama dengan jumlah soal. Flag dihitung terpisah. Kembali ke soal tidak menghapus pilihan. Konfirmasi menjelaskan jawaban kosong. Submit bersamaan dengan expiry hanya menghasilkan satu hasil dan satu entri riwayat. |

## 4. Desain dan batas teknis

Gunakan [arahan desain minimal](MINIMAL-DESIGN-2026-10-18.md) dan pola produk yang masih berlaku. Di lobby, tampilkan keputusan berikutnya sebelum statistik. Di ruang ujian, prioritaskan skenario, pilihan, waktu dan posisi soal. Hindari kartu berulang, dekorasi yang bersaing dengan teks, dan pergeseran layout saat detik berubah.

- Target WCAG 2.2 AA pada alur yang berubah. Kontrol utama minimal 44 x 44 CSS px. Kontras teks normal minimal 4,5:1. Focus terlihat dan tidak terhalang sticky bar. Dialog punya nama, menahan fokus saat terbuka dan mengembalikannya saat tutup.
- Uji pembesaran teks 200%, reduced motion, dan pengaturan baca. Timer tidak diumumkan setiap detik oleh screen reader. Mengganti bahasa UI tidak mengubah bahasa soal.
- Pertahankan IndexedDB, mode tamu lokal, cross-tab lock, deadline absolut, catatan, bookmark dan riwayat. Jangan membuat mekanisme timer kedua. Profilkan render sebelum mengoptimalkan React.
- Gunakan `frontend-design` Anthropic untuk membandingkan dua wireframe berbasis soal nyata. Gunakan `ui-ux-pro-max` bila perlu untuk pertanyaan interaksi spesifik. Saat review, gunakan `web-design-guidelines` dan `vercel-react-best-practices` untuk React/Vite. Catat versi, temuan `file:line` serta tindak lanjut. Jika skill tidak tersedia, laporkan keterbatasannya.

## 5. Urutan eksekusi

Tandai tahap selesai hanya setelah bukti tersedia. Simpan status per FR sebagai lulus, gagal, belum diuji atau ditunda beserta alasan dan lokasi bukti.

- [x] 0. Baseline: uji scroll dan hit target dengan soal `curated-saa-id-67` pada enam viewport. Opsi terakhir dapat ditekan setelah scroll, sehingga footer tidak perlu diubah.
- [x] 1. Rancangan: pertahankan satu lobby agar peserta bisa mengganti sertifikasi tanpa pindah halaman. Desktop menampilkan ringkasan di samping konfigurasi, mobile mempertahankan tombol bawah. Statistik dapat dibuka saat diperlukan.
- [x] 2. Entry dan setup: FR-01 sampai FR-04 dan FR-08. Kedua tombol memakai satu dialog simulasi; resume tidak melalui dialog tersebut.
- [x] 3. Ruang ujian: FR-05 sampai FR-07. Tambahkan penanda status navigator dan regression test. Pertahankan toolbar anotasi yang lulus uji keyboard dan sentuhan.
- [x] 4. Review dan hasil: FR-09 dan FR-10. Tambahkan ringkasan status soal, peringatan jawaban kosong dan tata letak hasil mobile yang lebih ringkas.
- [ ] 5. Verifikasi akhir: lakukan review guideline, periksa screenshot sebelum/sesudah secara visual dan lampirkan hasil test per FR beserta masalah tersisa.

### Hasil eksekusi 22 Desember 2026

Build dan lint lulus. `npm test`: 72/72. `npm run test:browser`: 17/17 skrip pada production preview lokal, termasuk reading settings dan dua skrip SAA. Vite memberi peringatan chunk di atas 500 kB.

| FR | Hasil dan batas verifikasi |
| --- | --- |
| 01, 02, 03 | Tamu memilih sertifikasi sebelum mulai. Di 375 x 667, kartu SAA berada pada y 400 sampai 480 px tanpa scroll. Preset 10 soal bertahan. |
| 04 | Escape dan Batal mengembalikan fokus tanpa membuat sesi. Konfirmasi ganda memulai satu simulasi 65 soal. |
| 05 | Jarak minimum setelah scroll 36,59 px. Tap memilih jawaban tanpa berpindah soal. Sampel empat opsi; opsi E dan opsi lebih tinggi dari area baca belum diverifikasi. |
| 06, 07 | Jawaban, flag dan deadline bertahan setelah reload. Sorot dengan keyboard dan hapus lewat sentuhan lulus. |
| 08 | Bank lokal tetap berfungsi saat API approved tidak terhubung. Belum memverifikasi API live atau kekurangan kapasitas SAA secara khusus. |
| 09 | Akurasi dan rincian domain dibandingkan dengan IndexedDB. Tes hasil mobile menghasilkan tinggi 3.637 px dari batas 4.000 px. |
| 10 | Review 1 terjawab, 64 kosong, 1 ditandai. Submit bersamaan dengan expiry menyimpan satu hasil dan menghapus sesi aktif. |

Bukti lokal: `artifacts/browser/saa-1797913004677-OYawdG/`, baseline `C:/Users/LENOVO/AppData/Local/Temp/saa-layout-Rq0BnX/`, layout akhir `C:/Users/LENOVO/AppData/Local/Temp/saa-layout-93qrWp/`. Run DEV mencatat 16 scan axe tanpa pelanggaran. Bukti lokal dapat terhapus saat pembersihan Temp atau artifacts.

Sebelum rilis: periksa screenshot manual, zoom 200%, screen reader, opsi E dan kasus bank SAA kurang. Review lengkap dengan skill Vercel belum dijalankan karena paket terpisah tidak tersedia. Pemeriksaan otomatis tidak membuktikan kepatuhan WCAG penuh.

## 6. Bukti dan syarat rilis

| Skenario | Bukti minimum |
| --- | --- |
| Tamu baru memilih SAA, latihan dan simulasi | Playwright 375 x 667 dan 1366 x 768, termasuk batal, klik ganda, dan pilihan bank tidak cukup |
| Opsi panjang dan multiple-response sampai E | Screenshot sebelum dan setelah scroll, hasil hit testing serta pilihan aktual pada 360 x 640, 375 x 667, 390 x 844, landscape, tablet dan desktop |
| Sesi aktif dan kedaluwarsa | Bandingkan ID sesi, deadline, pilihan dan flag sebelum/sesudah reload, Back, buka tab kedua, batal mengganti sesi dan expiry |
| Review dan hasil | Satu alur SAA 65 soal sampai hasil, termasuk soal kosong, flag pada jawaban terisi, kembali ke soal, submit dan riwayat |
| Komponen bersama | Smoke test CLF, ACE, CCNA dan kelas; cek bahasa, pengaturan baca, keyboard, axe dan screen reader terarah |

Jalankan `npm test`, `npm run lint`, `npm run build` dan `npm run test:browser`. Periksa apakah `tests/reading-browser.mjs` sudah masuk runner. Jika belum, jalankan terpisah sesuai konfigurasi server test. Periksa diff hasil regenerasi bank oleh build.

Gunakan folder bukti unik per run. Catat revisi kode, browser, viewport, bahasa, ID soal dan langkah reproduksi. Jangan menimpa baseline. Hasil axe tidak menggantikan pemeriksaan manual.

Rilis ditahan jika P1 belum lulus, progres hilang, deadline berubah, submit ganda, ada temuan axe critical/serious yang belum ditangani, suite gagal, atau bukti visual belum diperiksa. Catat penundaan P2/P3 beserta dampak dan alasan.
